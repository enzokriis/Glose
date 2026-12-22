/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose — transcription locale : la file. Une tâche = un entretien (un ou plusieurs enregistrements mis bout à bout).
   Étapes : préparation (son en 16 kHz), voix, transcription bloc par bloc. Tout est écrit au fur et à mesure dans
   transcription/taches/<id> : une fermeture ou une panne ne fait perdre que le bloc en cours. */
'use strict';
const { app, utilityProcess, powerSaveBlocker, powerMonitor } = require('electron');
const fs = require('fs'), fsp = fs.promises, path = require('path'), os = require('os');
const MODELES = require('./modeles.js'), SON = require('./son.js'), TEXTE = require('./texte.js'), WHISPER = require('./whisper.js'), REGLAGES = require('./reglages.js');
const { convertir } = require('./convertir.js');
const { erreur } = MODELES;

const REP = () => path.join(MODELES.base(), 'taches');
const ID_OK = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(id);
const LOT = 40;                       // blocs par lancement de Whisper : la mémoire est rendue de temps en temps
let dire = () => { }, autoriser = p => p, T = null, marche = null, blocage = null, suivante = 0;
const rep = id => path.join(REP(), id);
const ecrire = async (p, o) => { const t = p + '.tmp'; await fsp.writeFile(t, JSON.stringify(o)); await fsp.rename(t, p); };
const lireJson = async p => { try { return JSON.parse(await fsp.readFile(p, 'utf8')); } catch { return null; } };
const vue = t => ({ id: t.id, nom: t.nom, phase: t.phase, fait: Math.round((t.fait || 0) * 10) / 10, total: Math.round((t.total || 0) * 10) / 10, reste: t.reste ?? null, code: t.code || null, message: t.message || '', plage: t.plage || null, seulement: t.seulement || null, modele: t.modele || null, partie: t.partie || 0 });
const emettre = (t, segments) => dire({ ...vue(t), ...(segments ? { segments } : {}) });
const garder = t => ecrire(path.join(rep(t.id), 'tache.json'), t);
async function changer(t, x, segments) { Object.assign(t, x); if (T.has(t.id)) await garder(t); emettre(t, segments); }

async function charger() {
  if (T) return T; const M = new Map();
  for (const e of await fsp.readdir(REP()).catch(() => [])) {
    const t = ID_OK(e) && await lireJson(path.join(REP(), e, 'tache.json'));
    if (!t || t.id !== e) { if (ID_OK(e)) await fsp.rm(rep(e), { recursive: true, force: true }).catch(() => { }); continue; }
    if (['preparation', 'voix', 'transcription'].includes(t.phase)) { t.phase = 'attente'; t.reste = null; }      // reprise après une fermeture ou une panne
    t.reglages = REGLAGES.ecarts(t.reglages);                    // le fichier a pu être modifié : même contrôle qu'à la réception
    M.set(e, t);
  }
  suivante = Math.max(0, ...[...M.values()].map(t => t.rang || 0)) + 1;
  return T = T || M;
}
const ordre = () => [...T.values()].filter(t => t.phase === 'attente').sort((a, b) => !!b.plage - !!a.plage || a.rang - b.rang);

async function ajouter(o) {
  await charger();
  if (!o || !ID_OK(o.id) || T.has(o.id)) throw new Error('tâche refusée');
  const parties = (Array.isArray(o.parties) ? o.parties : []).slice(0, 50).map(p => ({ chemin: autoriser(String(p.chemin)), debut: Number.isFinite(p.debut) ? p.debut : null }));
  if (!parties.length) throw new Error('aucun enregistrement');
  const v = o.voix === 'auto' || (Number.isInteger(o.voix) && o.voix >= 2 && o.voix <= 8) ? o.voix : null;
  const pl = o.plage && Number.isFinite(o.plage.debut) && o.plage.fin > o.plage.debut ? { debut: Math.max(0, o.plage.debut), fin: o.plage.fin } : null;
  const t = { id: o.id, nom: String(o.nom || '').slice(0, 200), parties, langue: /^([a-z]{2,3}|auto)$/.test(o.langue || '') ? o.langue : 'fr', modele: ['large', 'turbo'].includes(o.modele) ? o.modele : null, voix: o.seulement === 'voix' ? v || 'auto' : v,
    seulement: o.seulement === 'voix' ? 'voix' : null, vocabulaire: String(o.vocabulaire || '').replace(/\s+/g, ' ').trim().slice(0, 600), reglages: REGLAGES.ecarts(o.reglages), plage: pl, phase: 'attente', fait: 0, total: 0, rang: suivante++, cree: Date.now() };
  await fsp.mkdir(rep(t.id), { recursive: true }); await garder(t); T.set(t.id, t); emettre(t);
  if (pl && marche && !marche.t.plage) marche.ctl.abort('attente');                    // un passage à refaire n'attend pas la fin d'un entretien
  tourner(); return vue(t);
}
const poursuivre = async id => { const t = (await charger()).get(id); if (t && ['pause', 'erreur'].includes(t.phase)) { await changer(t, { phase: 'attente', code: null, message: '' }); tourner(); } return t ? vue(t) : null; };
async function suspendre(id) {
  const t = (await charger()).get(id); if (!t) return null;
  if (marche?.t === t) { marche.ctl.abort('pause'); await marche.p; } else if (t.phase === 'attente') await changer(t, { phase: 'pause', reste: null });
  return vue(t);
}
async function oublier(id) {
  const t = (await charger()).get(id); if (!t) return false;
  T.delete(id); if (marche?.t === t) { marche.ctl.abort('oubli'); await marche.p; }
  await fsp.rm(rep(id), { recursive: true, force: true }); return true;
}
async function resultat(id) {
  const t = (await charger()).get(id); if (!t) return null;
  const e = await lireJson(path.join(rep(id), 'travail.json')) || {}, fini = t.phase === 'fini', parties = e.parties?.map(p => ({ chemin: p.chemin, debut: p.debut, duree: p.duree })) || null;
  if (t.seulement === 'voix') return { complet: fini, duree: e.duree || 0, parties, tours: fini ? toursAbs(e) : [] };
  const blocs = await blocsDe(t, e), tours = toursAbs(e);      // blocs et tours : l'interface refait l'assemblage avec sa propre règle, qu'un correctif peut améliorer
  return { complet: fini, language: t.langue, modele: t.modele, reglages: t.reglages, duree: e.duree || 0, parties, blocs, segments: TEXTE.assembler(blocs, tours, attribuer), ...(e.tours ? { tours } : {}) };
}

/* le son des parties est mis bout à bout (temps « du son ») ; le minutage de l'entretien peut, lui, avoir des trous entre les parties */
const abs = (e, s) => { const P = e.parties; let k = 0; while (k + 1 < P.length && s >= P[k + 1].pos) k++; return P[k].debut + s - P[k].pos; };
const toursAbs = e => (e.tours || []).map(x => ({ ...x, start: Math.round(abs(e, x.start) * 100) / 100, end: Math.round((abs(e, x.start) + x.end - x.start) * 100) / 100 }));

/* avec Metal, le processeur ne fait presque rien ; sans carte graphique, tout repose sur lui : la moitié des fils, donc les vrais cœurs, sauf sur batterie */
function filsLibres(processeurSeul) {
  const n = os.cpus().length || 2, b = (() => { try { return powerMonitor.isOnBatteryPower(); } catch { return false; } })();
  return Math.max(1, Math.min(b ? 3 : processeurSeul ? 8 : 4, n > 4 ? Math.floor(n / 2) : n - 1));
}

/* ---------- étapes ---------- */
async function preparer(t, e, signal) {
  if (e.parties && await fsp.stat(path.join(rep(t.id), 'son.wav')).catch(() => null)) return;
  await changer(t, { phase: 'preparation', reste: null });
  const P = [], wav = path.join(rep(t.id), 'son.wav'), sortie = await fsp.open(wav + '.tmp', 'w'); let pos = 0, octets = 0, debut = 0;
  try {
    await sortie.write(SON.enteteWav(0));
    for (const [k, p] of t.parties.entries()) {
      t.partie = k; emettre(t);
      if (!await fsp.access(p.chemin, fs.constants.R_OK).then(() => true, () => false)) throw erreur('son-introuvable', `L’enregistrement « ${path.basename(p.chemin)} » est introuvable.`);
      const tmp = path.join(rep(t.id), 'partie.wav'); let d = 0;
      try { d = await convertir(p.chemin, tmp, signal); } catch (x) { if (signal.aborted) throw x; if (x.code === 'ENOSPC') throw x; throw x.code === 'memoire' ? erreur('memoire', 'Mémoire insuffisante pour lire cet enregistrement. Fermez d’autres applications, puis reprenez.') : erreur('son-illisible', `Glose n’arrive pas à lire « ${path.basename(p.chemin)} ».`); }
      if (!d) throw erreur('son-vide', `« ${path.basename(p.chemin)} » ne contient pas de son.`);
      const w = await SON.ouvrirWav(tmp); try { for (let i = 0; i < w.n; i += 960000) { const b = await SON.lire(w, i, i + 960000); await sortie.write(b); octets += b.length; } } finally { await w.f.close(); }
      await fsp.rm(tmp, { force: true });
      if (p.debut != null) debut = p.debut; P.push({ chemin: p.chemin, debut, duree: Math.round(d * 100) / 100, pos }); pos = octets / 2 / SON.HZ; debut += d;
    }
    await sortie.write(SON.enteteWav(octets), 0, 44, 0); await sortie.sync();
  } finally { await sortie.close(); }
  await fsp.rename(wav + '.tmp', wav);
  const w = await SON.ouvrirWav(wav); try { const V = SON.parole(await SON.energie(w)); if (SON.secondesParlees(V, 0, w.duree) < .3) throw erreur('son-vide', 'Aucune parole n’a été entendue dans cet enregistrement.'); } finally { await w.f.close(); }
  Object.assign(e, { parties: P, duree: Math.round(debut * 100) / 100, son: pos }); await ecrire(path.join(rep(t.id), 'travail.json'), e);
}
function separer(t, e, signal) {
  return new Promise((ok, non) => {
    const p = utilityProcess.fork(path.join(__dirname, 'voix-processus.js'), [], { serviceName: 'Glose : séparation des voix', stdio: 'ignore' }); let rendu = false, der = 0; const t0 = Date.now();
    const arret = () => { try { p.postMessage({ t: 'arret' }); } catch { } setTimeout(() => p.kill(), 500); }; signal.addEventListener('abort', arret, { once: true });
    const clore = (f, x) => { if (rendu) return; rendu = true; signal.removeEventListener('abort', arret); p.kill(); f(x); };
    p.on('message', m => {
      if (m.t === 'avance' && Date.now() - der > 300) { der = Date.now(); const x = Math.min(1, Math.max(0, m.x)), s = (der - t0) / 1000; t.fait = x * e.son; t.reste = s > 10 && x > .02 ? Math.round(s * (1 - x) / x) : null; emettre(t); }
      if (m.t === 'fini') clore(ok, m.tours); if (m.t === 'erreur') clore(non, new Error(m.message));
    });
    p.on('exit', () => clore(non, new Error('voix arrêtées')));
    p.postMessage({ t: 'tours', o: { son: path.join(rep(t.id), 'son.wav'), nombre: t.voix === 'auto' ? null : t.voix, modeles: path.join(MODELES.dir(), 'voix'), ortDir: path.join(MODELES.dir(), 'voix'), fils: filsLibres(true), reglages: t.reglages } });
  });
}
/* blocs à transcrire, coupés partie par partie */
async function planifier(t, e) {
  if (e.blocs) return;
  const Z = REGLAGES.valider(t.reglages);
  const w = await SON.ouvrirWav(path.join(rep(t.id), 'son.wav')), B = [];
  try {
    const V = SON.parole(await SON.energie(w), Z.parole);
    for (const p of e.parties) {
      let a = p.pos, b = p.pos + p.duree;
      if (t.plage) { a = Math.max(a, p.pos + t.plage.debut - p.debut); b = Math.min(b, p.pos + t.plage.fin - p.debut); }
      if (b > a) for (const x of SON.decouper(V, { a, b, tours: e.tours || [], max: Z.blocMax, min: Z.blocMin })) B.push({ ...x, n: B.length, parle: SON.secondesParlees(V, x.a, x.b) });
    }
  } finally { await w.f.close(); }
  if (!B.length) throw erreur('son-vide', 'Aucune parole n’a été entendue dans cet enregistrement.');
  e.blocs = B; await ecrire(path.join(rep(t.id), 'travail.json'), e);
}
const nomBloc = n => String(n).replace('.', '_').padStart(5, '0') + '.wav';
async function transcrire(t, e, signal) {
  const E = await MODELES.lire(); if (!E.modele || (t.modele && !E.modeles[t.modele].installe && !Object.values(E.modeles).some(m => m.installe))) throw erreur('modele-absent', 'Installez d’abord un modèle de transcription.');
  if (!t.modele || !E.modeles[t.modele].installe) t.modele = E.modele;
  await planifier(t, e); const Z = REGLAGES.valider(t.reglages);
  const D = rep(t.id), R = path.join(D, 'blocs'), W = path.join(D, 'mots'); await fsp.rm(R, { recursive: true, force: true }); await fsp.mkdir(R, { recursive: true }); await fsp.mkdir(W, { recursive: true });
  const faits = new Set((await fsp.readdir(W)).filter(f => f.endsWith('.json')).map(f => +f.slice(0, -5))), total = e.blocs.reduce((s, b) => s + b.b - b.a, 0);
  let fait = e.blocs.filter(b => faits.has(b.n)).reduce((s, b) => s + b.b - b.a, 0);
  const montre = require('./reste.js')(), heure = () => Date.now() / 1000;
  await changer(t, { phase: 'transcription', fait, total, reste: null, demarre: t.demarre || Date.now() });
  const w = await SON.ouvrirWav(path.join(D, 'son.wav')); let gpu = !e.sansGpu, pannes = 0;
  const M = path.join(MODELES.dir(), 'moteur', 'whisper-cli' + (process.platform === 'win32' ? '.exe' : '')), modele = path.join(MODELES.dir(), t.modele, 'modele.bin'), dtw = t.modele === 'large' ? 'large.v3' : 'large.v3.turbo';
  const base = { moteur: M, modele, dtw, rep: R, langue: t.langue, vocabulaire: t.vocabulaire, reglages: Z, signal };
  /* passe une liste de morceaux [{ a, b, cle }] dans Whisper ; surMots(morceau, mots) */
  const passer = async (L, surMots) => {
    let reste = [...L];
    while (reste.length) {
      const lot = reste.slice(0, LOT), par = new Map(); for (const x of lot) { const n = nomBloc(x.cle); par.set(n, x); await SON.extraire(w, x.a, x.b, path.join(R, n)); }
      const r = await WHISPER.lancer({ ...base, fils: filsLibres(!gpu || process.platform !== 'darwin'), sansGpu: !gpu, noms: [...par.keys()], surBloc: async (n, json) => {
        const x = par.get(n);
        reste = reste.filter(y => y !== x); await surMots(x, TEXTE.motsDuBloc(json, x.a, x.b)); await fsp.rm(path.join(R, n), { force: true });
      } });
      if (signal.aborted) throw new Error('arrêt');
      if (r.faits < lot.length) {
        if (r.faits) { pannes = 0; continue; }
        if (gpu && ++pannes >= 2) { gpu = false; e.sansGpu = true; pannes = 0; continue; }                      // carte graphique en échec : on finit au processeur
        if (!gpu && ++pannes >= 2) { if (/alloc|memory|mémoire/i.test(r.erreur)) throw erreur('memoire', 'Mémoire insuffisante pour ce modèle. Fermez d’autres applications ou choisissez le modèle léger.'); throw erreur('moteur-arrete', 'Le moteur de transcription s’est arrêté. Ce qui est déjà transcrit est gardé.'); }
      }
    }
  };
  const poser = async (b, mots) => {
    await ecrire(path.join(W, b.n + '.json'), mots); fait += b.b - b.a;
    await changer(t, { fait, reste: montre.pose(b.b - b.a, total - fait, heure()), partie: e.parties.findLastIndex(p => b.a >= p.pos) }, segmentsDe(e, mots));
  };
  montre.depart(heure());
  try {
    const A = e.blocs.filter(b => !faits.has(b.n)); let V = null;
    for (let i = 0; i < A.length; i += LOT) {
      const rates = [];
      await passer(A.slice(i, i + LOT).map(b => ({ a: b.a, b: b.b, cle: b.n, bloc: b })), async (x, mots) => { const d = TEXTE.defaut(mots, x.bloc.parle, Z); if (d) rates.push({ b: x.bloc, mots, cause: d.cause }); else await poser(x.bloc, { mots }); });
      // blocs ratés : refaits en morceaux plus courts ; ce qui boucle encore devient un passage perdu, signalé comme tel
      if (rates.length) {
        V ||= SON.parole(await SON.energie(w), Z.parole); const L = [];
        for (const r of rates) { r.m = SON.decouper(V, { a: r.b.a, b: r.b.b, max: Z.petitMax, min: Z.petitMin }).map((x, k) => ({ ...x, cle: r.b.n + '.' + k, parle: SON.secondesParlees(V, x.a, x.b) })); L.push(...r.m); }
        await passer(L, async (x, mots) => { x.mots = mots; x.d = TEXTE.defaut(mots, x.parle, Z)?.cause; });
        for (const r of rates) {
          const neufs = r.m.flatMap(x => ['boucle', 'vide'].includes(x.d) ? [] : x.mots || []), perdus = r.m.filter(x => ['boucle', 'vide'].includes(x.d)).map(x => [x.a, x.b]);
          const mieux = ['boucle', 'vide'].includes(r.cause) || neufs.length > r.mots.length * 1.15 || (r.cause === 'incertain' && conf(neufs) > conf(r.mots));
          await poser(r.b, mieux ? { mots: neufs, perdus, refait: r.cause } : { mots: r.mots, refait: r.cause });
        }
      }
    }
  } finally { await w.f.close(); await fsp.rm(R, { recursive: true, force: true }).catch(() => { }); }
}
const conf = M => M.length ? M.reduce((s, m) => s + Math.log(Math.max(1e-4, m.probability)), 0) / M.length : -9;
const surEntretien = (e, mots) => mots.map(m => ({ ...m, start: abs(e, m.start), end: abs(e, m.start) + m.end - m.start }));
const { attribuer } = require('./attribuer.js'), blocAbs = (e, { mots, perdus }) => ({ mots: surEntretien(e, mots), perdus: (perdus || []).map(([a, b]) => [abs(e, a), abs(e, a) + b - a]) });
/* au fil de l'eau : le bloc seul. Le résultat, lui, attribue les voix sur tout l'entretien, d'un bloc à l'autre */
const segmentsDe = (e, x) => TEXTE.assembler([blocAbs(e, x)], toursAbs(e), attribuer);
async function blocsDe(t, e) {
  const B = []; for (const b of e.blocs || []) { const x = await lireJson(path.join(rep(t.id), 'mots', b.n + '.json')); if (x) B.push(blocAbs(e, x)); }
  return B;
}

/* ---------- la boucle ---------- */
async function executer(t, signal) {
  const e = await lireJson(path.join(rep(t.id), 'travail.json')) || {};
  await preparer(t, e, signal);
  if (t.voix && !e.tours) {
    const E = await MODELES.lire();
    if (E.voix) { await changer(t, { phase: 'voix', fait: 0, total: e.son, reste: null }); try { e.tours = await separer(t, e, signal); } catch (x) { if (signal.aborted || t.seulement) throw x; e.tours = []; e.voixRatees = true; } }
    else if (t.seulement) throw erreur('modele-absent', 'Installez d’abord la séparation des voix.'); else e.tours = [];                                          // la transcription vaut sans les voix
    if (signal.aborted) throw new Error('arrêt'); await ecrire(path.join(rep(t.id), 'travail.json'), e);
  }
  if (t.seulement !== 'voix') await transcrire(t, e, signal);
}
function tourner() {
  if (marche) return; const t = ordre()[0];
  if (!t) { if (blocage != null) { powerSaveBlocker.stop(blocage); blocage = null; } return; }
  if (blocage == null) blocage = powerSaveBlocker.start('prevent-app-suspension');       // l'ordinateur ne s'endort pas tant que la file travaille
  const ctl = new AbortController(), m = marche = { t, ctl };
  m.p = (async () => {
    try { await executer(t, ctl.signal); await changer(t, { phase: 'fini', fait: t.total, reste: 0, termine: Date.now() }); await fsp.rm(path.join(rep(t.id), 'son.wav'), { force: true }); }
    catch (x) {
      if (ctl.signal.aborted) { if (ctl.signal.reason !== 'oubli') await changer(t, { phase: ctl.signal.reason === 'pause' ? 'pause' : 'attente', reste: null }).catch(() => { }); }
      else { const y = x.code === 'ENOSPC' ? erreur('disque-plein', 'Il n’y a plus assez de place sur le disque.') : x.code && /^[a-z]+-?[a-z]+$/.test(x.code) ? x : erreur('moteur-arrete', 'La transcription s’est arrêtée. Ce qui est déjà fait est gardé.'); if (y !== x) console.error('transcription :', x); await changer(t, { phase: 'erreur', code: y.code, message: y.message, reste: null }).catch(() => { }); }
    }
  })().finally(() => { marche = null; if (!m.quitter) tourner(); });
}
/* arrêt de Glose : le processus de calcul est tué, l'état sur disque suffit à reprendre */
function quitter() { if (marche) { marche.quitter = true; marche.ctl.abort('attente'); } }
/* ce qui serait interrompu si l'on quittait maintenant ; rien pour une file vide ou en pause */
const enCours = () => marche && !marche.ctl.signal.aborted ? { phase: marche.t.phase, reste: marche.t.reste ?? null, suivants: ordre().filter(t => t !== marche.t).length } : null;
module.exports = { ajouter, enCours, charger, vue, suspendre, poursuivre, oublier, resultat, tourner, quitter, occupe: m => !!marche && (!m || marche.t.modele === m), configurer: o => { dire = o.dire; autoriser = o.autoriser; } };
