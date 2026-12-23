/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ---------- « c'est prêt » : un petit son, et une notification du système si Glose est à l'arrière-plan ----------
   Une seule fois, quand toute la file de transcription est finie, et seulement si au moins un entretien est prêt.
   Aucun son pendant une écoute dans Glose : il se mêlerait à la voix de la personne interrogée.
   La notification compte les entretiens sans les nommer : un nom de source peut désigner quelqu'un, et elle s'affiche écran verrouillé.
   Le son est calculé ici : ni fichier, ni licence. */
const PRET = { prets: 0, arrets: 0 };
const pretOubli = () => { PRET.prets = PRET.arrets = 0; };
/* reste-t-il quelque chose à attendre ? (file du moteur, modèle en téléchargement, texte en train d'être posé) */
const pretEncore = () => TR.fin.size > 0 || [...TR.taches.values()].some(t => !t.plage && TR_ACTIF.has(t.phase)) || trDocs().some(d => ['attente', 'modele'].includes(trPhase(d)));      // TR.fin : texte en train d'être posé, nettoyé ou enregistré
const pretBilan = debounce(() => {
  const { prets: n, arrets: k } = PRET; if (!n && !k || pretEncore()) return; pretOubli();
  if (n && prefs().sonPret !== false && ![...MEDIA.values()].some(m => !m.paused)) pretJouer();
  const corps = [n && (n > 1 ? `${n} entretiens sont transcrits.` : 'L’entretien est transcrit.'), k && (k > 1 ? `${k} transcriptions se sont arrêtées.` : 'Une transcription s’est arrêtée.')].filter(Boolean).join(' ');
  NATIVE?.prevenir?.({ titre: n ? 'C’est prêt' : 'Transcription arrêtée', corps })?.catch(() => { });      // la coquille ne montre rien si la fenêtre est au premier plan
}, 700);
function pretDire(quoi) { PRET[quoi]++; pretBilan(); }

/* « À table ! » : les trois notes de l'appel (mi, sol, mi), sur un timbre de lame de bois un peu chantée */
function pretSon(sr) {
  const S = new Float32Array(Math.round(sr * 1.7));
  const note = (t0, f, v, tenue) => {
    for (let i = Math.round(t0 * sr), j = 0; i < S.length; i++, j++) {
      const t = j / sr, a = Math.min(1, t / .004), w = 2 * Math.PI * f * t;
      const bois = Math.sin(w) * Math.exp(-t / .16) + .22 * Math.sin(3.93 * w) * Math.exp(-t / .045) + .06 * Math.sin(9.2 * w) * Math.exp(-t / .014);
      const voix = (1 - Math.exp(-t / .03)) * Math.exp(-t / tenue) * (Math.sin(w) + .3 * Math.sin(2 * w) + .1 * Math.sin(3 * w));
      S[i] += v * a * (.6 * bois + .4 * voix);
    }
  };
  note(0, 659.26, .5, .1); note(.15, 783.99, 1, .22); note(.45, 659.26, .85, .38);
  const n = S.length, fin = Math.round(sr * .15); for (let i = 0; i < fin; i++) S[n - 1 - i] *= i / fin;
  let max = 0; for (const x of S) max = Math.max(max, Math.abs(x)); for (let i = 0; i < n; i++) S[i] *= .16 / max;      // −16 dB : présent dans une pièce calme, jamais surprenant
  return S;
}
function pretJouer() {
  try {
    const c = new AudioContext(), S = pretSon(c.sampleRate), b = c.createBuffer(1, S.length, c.sampleRate), s = c.createBufferSource();
    b.copyToChannel(S, 0); s.buffer = b; s.connect(c.destination); s.onended = () => c.close(); s.start();
  } catch (e) { console.warn('son de fin', e); }                         // pas de sortie audio : tant pis, la notification et le texte sont là
}

/* Mac : la demande d'autorisation du système arrive à la première transcription lancée, avec sa raison ; à la fin, personne ne serait là pour répondre */
async function pretAutoriser() {
  if (!NATIVE?.avisAutoriser || prefs().avisDemande) return;
  try { if (await NATIVE.avisAutoriser()) { savePref('avisDemande', true); toast('Autorisez les notifications si macOS vous le demande : Glose vous préviendra quand la transcription sera prête.', '', 10000); } } catch (e) { console.warn('notifications', e); }
}

/* Réglages › Transcription */
const pretReglages = () => stGroup('Quand c’est prêt', 'pc', stRow('Petit son', 'Une seule fois, quand toute la file est finie. Jamais pendant que vous écoutez un enregistrement dans Glose.', `<button class="btn sm ghost" id="stSonEssai">Écouter</button>${stSwitch('stSonPret', prefs().sonPret !== false)}`) +
  (NATIVE?.avisReglages ? stRow('Notification', `Si Glose est à l’arrière-plan, ${NATIVE.platform === 'win32' ? 'Windows' : 'macOS'} vous prévient. Rien ne s’affiche ? Autorisez Glose dans les réglages de votre ordinateur.`, '<button class="btn sm" id="stAvis">Ouvrir…</button>') : ''));
document.addEventListener('click', e => { if (e.target.closest('#stSonEssai')) pretJouer(); if (e.target.closest('#stAvis')) NATIVE.avisReglages().catch(err => toast(trMsg(err), 'err')); });
document.addEventListener('change', e => { if (e.target.id === 'stSonPret') savePref('sonPret', e.target.checked); });
