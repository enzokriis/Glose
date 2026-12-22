// Moteur de transcription simulé, posé dans la page à la place de window.gloseNative.tr : mêmes appels, mêmes événements que le vrai
// (contrat dans desktop/transcription), mais c'est le test qui le fait avancer. Il garde sa file dans localStorage, comme le vrai sur le disque.
module.exports = () => {
  const lire = () => JSON.parse(localStorage.getItem('sim:tr') || '{"taches":{},"installe":[],"appels":[]}'), S = lire(), garder = () => localStorage.setItem('sim:tr', JSON.stringify(S));
  let cbE = () => { }, cbT = () => { }, dl = null; const O = { large: 1080e6, turbo: 574e6 };
  const etat = () => ({ phase: S.erreur ? 'erreur' : dl ? 'telechargement' : S.installe.length ? 'pret' : 'absent', modele: S.installe[0] || null, modeles: Object.fromEntries(Object.keys(O).map(k => [k, { octets: O[k], installe: S.installe.includes(k) }])), voix: !!S.installe.length, voixPrevue: true, conseil: S.conseil, recu: dl?.recu || 0, total: dl?.total || 0, message: S.erreur || '' });
  const pub = ({ segs, ...t }) => ({ ...t }), dire = t => { garder(); cbT(pub(t)); };
  const M = {
    etat: async () => etat(), onEtat: f => { cbE = f; }, onTache: f => { cbT = f; }, file: async () => Object.values(S.taches).map(pub),
    installer: async m => { S.appels.push('installer ' + m); S.erreur = ''; dl = { m, recu: 0, total: O[m] }; cbE(etat()); return etat(); }, annulerInstallation: async () => { dl = null; cbE(etat()); },
    supprimer: async m => { S.installe = S.installe.filter(x => x !== m); garder(); cbE(etat()); },
    ajouter: async o => { if (S.taches[o.id]) throw new Error('déjà là'); const t = S.taches[o.id] = { ...o, phase: 'attente', fait: 0, total: 0, reste: null, segs: [] }; S.appels.push(JSON.stringify(o)); garder(); return pub(t); },
    pause: async id => { const t = S.taches[id]; t.phase = 'pause'; dire(t); }, reprendre: async id => { const t = S.taches[id]; t.phase = 'attente'; t.code = t.message = ''; dire(t); },
    annuler: async id => { S.appels.push('annuler ' + id); delete S.taches[id]; garder(); }, oublier: async id => { S.appels.push('oublier ' + id); delete S.taches[id]; garder(); },
    resultat: async id => { const t = S.taches[id]; return { complet: t.phase === 'fini', language: t.langue, modele: t.modele, duree: t.total, segments: t.segs, ...(t.tours ? { tours: t.tours } : {}) }; },
  };
  window.SIM = {
    S, telecharge: f => { dl.recu = dl.total * f; if (f >= 1) { S.installe.push(dl.m); dl = null; garder(); } cbE(etat()); }, coupe: msg => { dl = null; S.erreur = msg; cbE(etat()); },
    va: (id, x, segs) => { const t = S.taches[id]; Object.assign(t, x); if (segs) t.segs.push(...segs); dire(t); },
  };
  trPont = M; trBrancher(); if (P) return trOuvrir();
};
