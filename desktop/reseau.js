/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
// Réseau de Glose (4.2).
// - L'interface (la fenêtre, ses correctifs) n'a aucun accès au réseau : toute requête http, https, ws ou ftp qu'elle
//   ferait est annulée, et un mandataire inexistant ferme les autres voies (WebRTC). Même un correctif d'interface
//   compromis n'aurait donc pas de voie directe vers Internet (les liens vers d'autres sites demandent confirmation,
//   voir openOut dans main.js).
// - Seule l'enveloppe télécharge, et seulement des fichiers publics de Glose : fiche des versions, correctifs, version
//   complète, modèle d'assistance. Elle passe par une session à part, en mémoire, sans cookies gardés.
// - Les adresses file:// vers un autre ordinateur (partage réseau) sont refusées hors des dossiers ouverts dans Glose.
'use strict';
const { app, session } = require('electron');
const crypto = require('crypto');
const fsp = require('fs').promises;

let ses = null;
const reseau = () => ses || (ses = session.fromPartition('glose-reseau'));
function fetch(url, o = {}) {
  return reseau().fetch(url, { cache: 'no-store', ...o, headers: { 'User-Agent': 'Glose/' + app.getVersion(), ...(o.headers || {}) } });
}

/* adresse d'un fichier publié par le dépôt de Glose, une fois « .. » et autres détours résolus */
function duDepot(u, sous = '') {
  try { const x = new URL(u); return x.protocol === 'https:' && x.hostname === 'github.com' && !x.port && !x.username && !x.password && x.pathname.toLowerCase().startsWith('/enzokriis/glose/' + sous); } catch { return false; }
}

/* seule exception côté interface : les dictionnaires du correcteur orthographique (Windows, Linux), fichiers publics de
   Google ; la requête ne contient que le nom de la langue */
const DICO = u => { try { const x = new URL(u); return x.protocol === 'https:' && /(^|\.)gvt1\.com$/i.test(x.hostname) && x.pathname.startsWith('/edgedl/chrome/dict/'); } catch { return false; } };
/* fileOk(url) : décide des adresses file:// (un seul écouteur par session : tout passe ici) */
async function couperInterface(s, fileOk = () => true) {
  s.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*', 'ftp://*/*', 'file://*/*'] }, (d, cb) => {
    if (/^file:/i.test(d.url)) { let ok = false; try { ok = !!fileOk(d.url); } catch { } return cb({ cancel: !ok }); }
    cb({ cancel: !DICO(d.url) });
  });
  // le port 9 (« discard ») de l'ordinateur lui-même : connexion refusée tout de suite
  await s.setProxy({ mode: 'fixed_servers', proxyRules: '127.0.0.1:9', proxyBypassRules: '*.gvt1.com' });
}
/* à poser sur chaque fenêtre : WebRTC ne passe plus que par le mandataire (donc nulle part) */
function couperWebRTC(wc) { try { wc.setWebRTCIPHandlingPolicy('disable_non_proxied_udp'); } catch { } }

/* téléchargement en flux : plafond de taille, taille attendue, délai sans données, progression, annulation.
   En mémoire (data) ou dans un fichier (toFile). Rend aussi l'empreinte SHA-256 de ce qui a été reçu. */
async function download(url, { max, expect, toFile, onBytes, signal, stall = 60000 } = {}) {
  const ctl = new AbortController(); let why = null, t = null;
  const stop = m => { if (!why) why = m; ctl.abort(); };
  const arm = () => { clearTimeout(t); t = setTimeout(() => stop('le téléchargement ne progresse plus (connexion ?)'), stall); };
  const onAbort = () => stop('téléchargement annulé');
  if (signal) { if (signal.aborted) throw new Error('téléchargement annulé'); signal.addEventListener('abort', onAbort, { once: true }); }
  const h = crypto.createHash('sha256'); const parts = []; let n = 0, fh = null;
  arm();
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok || !r.body) throw new Error('téléchargement refusé (' + r.status + ')');
    const len = Number(r.headers.get('content-length')) || 0;
    if (len && (len > max || (expect && len !== expect))) throw new Error('le fichier proposé n’a pas la taille annoncée');
    if (toFile) fh = await fsp.open(toFile, 'w');
    const rd = r.body.getReader();
    for (;;) {
      const { done, value } = await rd.read(); if (done) break;
      arm(); n += value.length;
      if (n > max || (expect && n > expect)) { stop('le fichier reçu est plus gros qu’annoncé'); throw new Error(why); }
      h.update(value);
      if (fh) await fh.write(value); else parts.push(Buffer.from(value));
      if (onBytes) onBytes(n, expect || len);
    }
    if (fh) await fh.sync();
    return { data: fh ? null : Buffer.concat(parts), size: n, sha256: h.digest('hex') };
  } catch (e) {
    if (why) throw new Error(why);
    if (e && e.code === 'ENOSPC') throw new Error('espace disque insuffisant pour enregistrer le téléchargement');
    if (e && ['EACCES', 'EPERM', 'EROFS'].includes(e.code)) throw new Error('écriture refusée dans le dossier temporaire (' + e.code + ')');
    throw e;
  } finally {
    clearTimeout(t); if (signal) signal.removeEventListener('abort', onAbort);
    if (fh) await fh.close().catch(() => { });
  }
}

module.exports = { duDepot, fetch, download, couperInterface, couperWebRTC };
