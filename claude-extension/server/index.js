#!/usr/bin/env node
/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* Glose pour Claude — serveur MCP local (stdio), sans dépendance.
   Il ne lit QUE le dossier d'échange tenu à jour par l'application Glose, qui contient une vue
   déjà filtrée du projet ouvert (sources exclues retirées, passages non citables masqués,
   pseudonymisation appliquée). Il ne lit jamais les fichiers du projet eux-mêmes.
   Il n'écrit que des suggestions (que le chercheur valide dans Glose), un journal des accès et sa propre version
   (extension.json : Glose propose de mettre l'extension à jour quand elle est plus ancienne que l'application). */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');

const VERSION = '4.2.95';
function bridgeDir() {
  if (process.env.GLOSE_BRIDGE) return process.env.GLOSE_BRIDGE;
  const h = os.homedir();
  if (process.platform === 'darwin') return path.join(h, 'Library', 'Application Support', 'Glose', 'claude');
  if (process.platform === 'win32') return path.join(process.env.APPDATA || path.join(h, 'AppData', 'Roaming'), 'Glose', 'claude');
  return path.join(process.env.XDG_CONFIG_HOME || path.join(h, '.config'), 'Glose', 'claude');
}
const DIR = bridgeDir();
const readJson = f => { try { return JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')); } catch { return null; } };
function marquerVersion() {
  try { if (!fs.existsSync(DIR)) return; const t = path.join(DIR, 'extension.json.tmp'); fs.writeFileSync(t, JSON.stringify({ version: VERSION, vu: new Date().toISOString() })); fs.renameSync(t, path.join(DIR, 'extension.json')); } catch { }
}
let cache = { mtime: 0, ctx: null };
function context() {
  const st = readJson('etat.json');
  if (!st) throw new Error("Glose n'a pas encore été lancé sur cet ordinateur, ou l'extension ne trouve pas son dossier d'échange (" + DIR + ').');
  if (!st.open) throw new Error("Aucun projet n'est ouvert dans Glose. Ouvrez un projet dans Glose, puis réessayez.");
  if (!st.enabled) throw new Error("Claude est désactivé dans Glose pour ce projet (interrupteur « Claude » en haut de la fenêtre). Le chercheur peut l'activer s'il le souhaite ; ne lui demandez pas de contourner ce réglage.");
  const p = path.join(DIR, 'contexte.json');
  let m = 0; try { m = fs.statSync(p).mtimeMs; } catch { throw new Error('Le projet est en cours de préparation dans Glose ; réessayez dans quelques secondes.'); }
  if (m !== cache.mtime) { cache = { mtime: m, ctx: JSON.parse(fs.readFileSync(p, 'utf8')) }; }
  if (st.projet && cache.ctx.projet.id !== st.projet.id) throw new Error('Le projet est en cours de préparation dans Glose ; réessayez dans quelques secondes.');
  return cache.ctx;
}
function journal(ctx, outil, resume, args) {
  try { fs.appendFileSync(path.join(DIR, 'acces.jsonl'), JSON.stringify({ t: new Date().toISOString(), projet: ctx?.projet?.id, outil, resume, args }) + '\n'); } catch { }
}
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘ʼ]/g, "'").replace(/[  ]/g, ' ').toLowerCase();
function findSource(ctx, ref) {
  if (ref == null || ref === '') return null;
  const s = String(ref).trim(); const f = fold(s);
  return ctx.sources.find(x => x.id === s) || ctx.sources.find(x => fold(x.nom) === f) || ctx.sources.find(x => fold(x.nom).includes(f))
    || (/^\d+$/.test(s) ? ctx.sources[+s - 1] : null) || null;
}
function findCode(ctx, ref) {
  if (!ref) return null; const s = String(ref).trim(); const f = fold(s);
  return ctx.codes.find(c => c.id === s) || ctx.codes.find(c => fold(c.chemin) === f) || ctx.codes.find(c => fold(c.nom) === f) || ctx.codes.find(c => fold(c.nom).includes(f)) || null;
}
const attrs = a => Object.entries(a || {}).map(([k, v]) => `${k} : ${v}`).join(' · ');
const MAXC = 60000;

/* ---------- outils ---------- */
const TOOLS = [
  { name: 'glose_etat', description: "Résumé du projet ouvert dans Glose (nom, nombre de sources, de codes, de passages codés) et règles de confidentialité à respecter. À appeler en premier.", inputSchema: { type: 'object', properties: {} }, ro: true },
  { name: 'glose_sources', description: "Liste des sources (entretiens, archives, notes) que le chercheur a autorisé Claude à lire, avec leurs attributs, leur statut (à traiter, en cours, traitée) et leur taille.", inputSchema: { type: 'object', properties: {} }, ro: true },
  { name: 'glose_lire_source', description: "Lit le texte d'une source, paragraphe par paragraphe (numérotés § 1, § 2…). Les longues sources sont renvoyées par tranches : utilisez 'debut' et 'fin' pour lire la suite.", inputSchema: { type: 'object', properties: { source: { type: 'string', description: "Identifiant, nom ou numéro d'ordre de la source" }, debut: { type: 'integer', description: 'Premier paragraphe (défaut 1)' }, fin: { type: 'integer', description: 'Dernier paragraphe (défaut : jusqu’à la limite de taille)' } }, required: ['source'] }, ro: true },
  { name: 'glose_codes', description: "Arbre des codes du projet, avec la définition, les critères d'inclusion et d'exclusion de chaque code et le nombre de passages codés.", inputSchema: { type: 'object', properties: {} }, ro: true },
  { name: 'glose_passages_code', description: "Passages déjà codés avec un code donné (et ses sous-codes), avec la source et les paragraphes.", inputSchema: { type: 'object', properties: { code: { type: 'string', description: 'Identifiant, nom ou chemin du code (ex. « Régime disciplinaire › Censure »)' }, sous_codes: { type: 'boolean', description: 'Inclure les sous-codes (défaut : oui)' }, limite: { type: 'integer', description: 'Nombre maximal de passages (défaut 60)' } }, required: ['code'] }, ro: true },
  { name: 'glose_rechercher', description: "Recherche plein texte (sans tenir compte des accents ni des majuscules) dans les sources lisibles. Renvoie les paragraphes contenant l'expression.", inputSchema: { type: 'object', properties: { texte: { type: 'string' }, source: { type: 'string', description: 'Limiter à une source (facultatif)' }, limite: { type: 'integer', description: 'Nombre maximal de résultats (défaut 40)' } }, required: ['texte'] }, ro: true },
  { name: 'glose_rechercher_sens', description: "Recherche par le sens, et non par les mots, dans les sources lisibles : trouve les paragraphes qui parlent de la même chose qu'une idée ou une question, même formulée autrement (synonymes, périphrases). Le calcul est fait sur l'ordinateur du chercheur par l'assistance locale de Glose. Complète glose_rechercher (mots exacts).", inputSchema: { type: 'object', properties: { texte: { type: 'string', description: "L'idée à retrouver, en une phrase (ex. : « le sentiment d'avoir été traité injustement »)." }, limite: { type: 'integer', description: 'Nombre de paragraphes (15 par défaut, 40 au plus).' } }, required: ['texte'] }, ro: true },
  { name: 'glose_selection', description: "Ce que le chercheur regarde en ce moment dans Glose : la source ouverte et le passage sélectionné. Utile quand il dit « ce passage », « ma sélection », « cet entretien ».", inputSchema: { type: 'object', properties: {} }, ro: true },
  { name: 'glose_memos', description: "Mémos analytiques du projet (seulement si le chercheur a choisi de les partager).", inputSchema: { type: 'object', properties: {} }, ro: true },
  { name: 'glose_proposer_codages', description: "Propose au chercheur de coder des passages. Rien n'est modifié : les propositions apparaissent dans Glose, où il les accepte ou les refuse. Citez le passage EXACTEMENT tel qu'il figure dans la source (copie littérale, sans reformulation), avec le numéro de paragraphe. Préférez les codes existants ; un code inexistant sera proposé comme nouveau code.", inputSchema: { type: 'object', properties: { propositions: { type: 'array', minItems: 1, maxItems: 50, items: { type: 'object', properties: { source: { type: 'string', description: 'Identifiant ou nom de la source' }, paragraphe: { type: 'integer', description: 'Numéro du paragraphe (§)' }, citation: { type: 'string', description: 'Passage exact à coder (une phrase à quelques phrases)' }, code: { type: 'string', description: 'Identifiant, nom ou chemin du code' }, parent: { type: 'string', description: 'Pour un nouveau code : code parent (facultatif)' }, justification: { type: 'string', description: 'Pourquoi ce code (une phrase)' } }, required: ['source', 'citation', 'code'] } } }, required: ['propositions'] } },
  { name: 'glose_correspondances', description: "Correspondances déjà établies par le chercheur entre passages de sources différentes (confirme, contredit, précise, même événement, même formule…), et classement des sources en dossiers.", inputSchema: { type: 'object', properties: {} }, ro: true },
  { name: 'glose_proposer_correspondances', description: "Propose de relier deux passages de sources différentes (ou de la même source) qui se répondent : l'un confirme, contredit ou précise l'autre, ils racontent le même événement, ou ils emploient la même formule. Rien n'est modifié : le chercheur accepte ou refuse dans Glose. Citez chaque passage EXACTEMENT (copie littérale), avec son numéro de paragraphe.", inputSchema: { type: 'object', properties: { propositions: { type: 'array', minItems: 1, maxItems: 30, items: { type: 'object', properties: { source_a: { type: 'string', description: 'Identifiant ou nom de la première source' }, paragraphe_a: { type: 'integer' }, citation_a: { type: 'string', description: 'Passage exact de la première source' }, source_b: { type: 'string' }, paragraphe_b: { type: 'integer' }, citation_b: { type: 'string' }, type: { type: 'string', enum: ['confirme', 'contredit', 'precise', 'evenement', 'formule', 'autre'], description: 'confirme · contredit · precise (apporte une précision) · evenement (même événement raconté) · formule (même expression employée) · autre' }, justification: { type: 'string', description: 'En quoi ces passages se répondent (une phrase)' } }, required: ['source_a', 'citation_a', 'source_b', 'citation_b', 'type'] } } }, required: ['propositions'] } },
  { name: 'glose_a_nettoyer', description: "À appeler en premier quand le chercheur demande de nettoyer, corriger ou relire une transcription (« nettoie les nouveaux entretiens »). Liste les entretiens transcrits automatiquement (Whisper) qui n'ont pas encore été relus, avec les règles de nettoyage à suivre et les noms propres connus du projet.", inputSchema: { type: 'object', properties: {} }, ro: true },
  { name: 'glose_proposer_corrections', description: "Propose de corriger des erreurs de transcription automatique (mots mal entendus, homophones, noms propres, phrases inventées par Whisper) et de rendre le texte lisible sans changer les mots (hésitations, répétitions, ponctuation). Rien n'est modifié : le chercheur voit chaque correction dans le texte et l'accepte ou la refuse. Suivez les règles données par glose_a_nettoyer. « avant » est la copie EXACTE des quelques mots à remplacer, présente une seule fois dans le paragraphe (ajoutez un mot voisin s'il le faut) ; « apres » est ce qui les remplace (vide pour supprimer). Un appel par tranche de lecture ; les corrections refusées par l'outil sont signalées pour que vous les renvoyiez.", inputSchema: { type: 'object', properties: { source: { type: 'string', description: 'Identifiant ou nom de la source' }, corrections: { type: 'array', minItems: 1, maxItems: 300, items: { type: 'object', properties: { paragraphe: { type: 'integer', description: 'Numéro du paragraphe (§)' }, avant: { type: 'string', description: 'Mots exacts à remplacer' }, apres: { type: 'string', description: 'Texte de remplacement (vide pour supprimer)' }, raison: { type: 'string', description: 'Pourquoi, en quelques mots, si ce n’est pas évident' }, a_verifier: { type: 'boolean', description: 'Vrai si le passage est douteux et que seul l’enregistrement peut trancher : laissez alors « apres » identique à « avant »' } }, required: ['paragraphe', 'avant', 'apres'] } } }, required: ['source', 'corrections'] } },
  { name: 'glose_proposer_locuteurs', description: "Propose les tours de parole d'une transcription qui n'en a pas (ou en a de faux). Donnez un tour à CHAQUE changement de personne, du début à la fin : le paragraphe et, si la personne se met à parler au milieu du paragraphe, « debut » = les premiers mots exacts de son intervention (Glose coupera le paragraphe à cet endroit). Rien n'est modifié : le chercheur accepte ou refuse.", inputSchema: { type: 'object', properties: { source: { type: 'string', description: 'Identifiant ou nom de la source' }, locuteurs: { type: 'array', minItems: 1, maxItems: 9, items: { type: 'object', properties: { nom: { type: 'string', description: 'Libellé court, avec une majuscule (« Enquêtrice », « Enquêté »…). Reprenez les libellés déjà présents dans la source.' }, role: { type: 'string', enum: ['enqueteur', 'enquete', 'autre'] } }, required: ['nom', 'role'] } }, tours: { type: 'array', minItems: 1, maxItems: 600, items: { type: 'object', properties: { paragraphe: { type: 'integer', description: 'Numéro du paragraphe (§)' }, locuteur: { type: 'string', description: 'Un des noms de « locuteurs »' }, debut: { type: 'string', description: 'Premiers mots exacts du tour (4 à 8 mots), seulement s’il commence au milieu du paragraphe' } }, required: ['paragraphe', 'locuteur'] } } }, required: ['source', 'locuteurs', 'tours'] } },
  { name: 'glose_proposer_memo', description: "Propose un mémo analytique (synthèse, hypothèse, comparaison). Le chercheur le valide dans Glose avant qu'il ne soit ajouté.", inputSchema: { type: 'object', properties: { titre: { type: 'string' }, texte: { type: 'string' }, liens: { type: 'array', items: { type: 'string' }, description: 'Codes ou sources concernés (facultatif)' } }, required: ['titre', 'texte'] } },
  { name: 'glose_proposer_definition', description: "Propose une définition opératoire pour un code, avec critères d'inclusion et d'exclusion. Le chercheur la valide dans Glose.", inputSchema: { type: 'object', properties: { code: { type: 'string' }, definition: { type: 'string' }, inclusion: { type: 'string' }, exclusion: { type: 'string' } }, required: ['code', 'definition'] } },
];

const REGLES_NETTOYAGE = [
  "Le but : un texte lisible et citable, avec les mots exacts de la personne. Ne reformulez pas, ne résumez pas, ne remplacez aucun mot par un synonyme et n'en ajoutez pas : « j'sais pas » ne devient pas « je ne sais pas », une faute d'accord ou une négation sans « ne » reste.",
  "Retirez ce qui gêne la lecture sans rien dire : hésitations (« euh », « heu », « hum »), mots ou débuts de phrase répétés ou aussitôt repris (« c'était, c'était une » → « c'était une » ; « il a, enfin, il avait » → « il avait »). Ajoutez la ponctuation et les majuscules qui manquent, en rétablissant la majuscule après un « Euh, » retiré.",
  "Gardez ce qui porte un sens : « ben », « voilà », « du coup », « enfin », « en fait », « quoi », les répétitions d'insistance (« non, non, jamais »), les phrases laissées en suspens, les rires et silences notés. Une reprise qui change ce que la personne dit (« ils étaient dix, non, douze ») reste entière.",
  "Corrigez ce que Whisper a mal entendu ou mal écrit : mots incohérents dans la phrase, homophones, noms propres et sigles, mots collés ou coupés.",
  "Supprimez les phrases que Whisper invente dans les silences (« Sous-titres réalisés par… », « Merci d'avoir regardé cette vidéo »).",
  "Laissez en place « [passage non transcrit par Whisper : …] » : des paroles y manquent, seule une réécoute peut les rendre. Une suite de phrases absurdes au milieu d'un échange cohérent est aussi une perte : signalez-la entière avec a_verifier, ne la supprimez pas et ne la réécrivez pas. N'inventez jamais ce qui a pu être dit.",
  "Dans le doute, ne devinez pas : signalez le passage avec a_verifier, le chercheur le réécoutera.",
  "Une correction = le plus petit morceau de texte possible. Ne touchez ni aux horodatages [00:12:34] ni aux passages « [passage non communiqué] ».",
  "Tours de parole : Whisper ne sépare pas les voix. Déduisez-les du dialogue (questions, relances et acquiescements de l'enquêteur, récit de l'enquêté) et placez un tour à chaque changement, même au milieu d'un paragraphe. Si la source a déjà ses tours, ne les refaites pas.",
];
/* transcription non relue : l'état affiché par glose_sources */
const etatTr = s => !s.transcription ? '' : s.transcription.relue ? 'transcription relue' : s.transcription.propositions ? `transcription non relue, ${s.transcription.propositions} proposition(s) déjà en attente` : s.transcription.nettoyee ? 'transcription non relue, déjà nettoyée' : 'transcription brute, à nettoyer';
function nettoyable(ctx, ref) {
  if (!ctx.nettoyage) throw new Error("Cette version de Glose ne sait pas recevoir de corrections. Demandez au chercheur de mettre Glose à jour.");
  const s = findSource(ctx, ref); if (!s) throw new Error(`Source introuvable : « ${ref} ». Utilisez glose_a_nettoyer ou glose_sources pour la liste.`);
  return s;
}
/* position d'un extrait dans un paragraphe : exact, une seule fois. Les apostrophes et les espaces insécables sont confondues (même longueur). */
const plat = t => String(t || '').replace(/[’‘ʼ]/g, "'").replace(/[\u00a0\u202f]/g, ' ');
function situer(par, extrait) {
  const h = plat(par), q = plat(extrait); if (!q.trim()) return { err: 'extrait vide' };
  const at = h.indexOf(q); if (at < 0) return { err: 'mots introuvables dans ce paragraphe' };
  return h.indexOf(q, at + 1) >= 0 ? { err: 'mots présents plusieurs fois : ajoutez un mot voisin' } : { at };
}
const bilan = refus => refus.length ? `\n${refus.length} refusée(s) par l'outil, à renvoyer corrigée(s) :\n${refus.slice(0, 40).map(r => '- ' + r).join('\n')}${refus.length > 40 ? '\n- …' : ''}` : '';

function suggest(ctx, type, items) {
  const dir = path.join(DIR, 'suggestions'); fs.mkdirSync(dir, { recursive: true });
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const tmp = path.join(dir, id + '.tmp'); fs.writeFileSync(tmp, JSON.stringify({ id, date: new Date().toISOString(), projet: ctx.projet.id, type, items }, null, 1)); fs.renameSync(tmp, path.join(dir, id + '.json'));
}
function paraBlock(src, a, b) {
  let out = '', i = a;
  for (; i <= b && i <= src.paragraphes.length; i++) { const line = `§ ${i} — ${src.paragraphes[i - 1]}\n`; if (out.length + line.length > MAXC && out) break; out += line; }
  return { out, last: i - 1 };
}

function call(name, a = {}) {
  const ctx = context();
  switch (name) {
    case 'glose_etat': {
      journal(ctx, name, 'a consulté le résumé du projet', {});
      return `Projet Glose : « ${ctx.projet.nom} »\n${ctx.sources.length} source(s) lisible(s)${ctx.sources_non_communiquees ? ` (${ctx.sources_non_communiquees} autre(s) non communiquée(s) par choix du chercheur)` : ''}, ${ctx.codes.length} code(s), ${ctx.codages.length} passage(s) codé(s)${ctx.memos ? `, ${ctx.memos.length} mémo(s)` : ''}.\n\nRègles :\n- ${ctx.regles.join('\n- ')}`;
    }
    case 'glose_sources': {
      journal(ctx, name, 'a consulté la liste des sources', {});
      if (!ctx.sources.length) return 'Aucune source lisible.';
      return ctx.sources.map((s, i) => { const w = s.paragraphes.join(' ').split(/\s+/).length; return `${i + 1}. ${s.nom} [id ${s.id}] — ${s.statut}${s.transcription ? ' — ' + etatTr(s) : ''} — ${s.paragraphes.length} § · ${w} mots${attrs(s.attributs) ? '\n   ' + attrs(s.attributs) : ''}${s.locuteurs.length ? '\n   Locuteurs : ' + s.locuteurs.map(l => l.nom + (l.role ? ' (' + l.role + ')' : '')).join(', ') : ''}`; }).join('\n');
    }
    case 'glose_lire_source': {
      const s = findSource(ctx, a.source); if (!s) throw new Error(`Source introuvable : « ${a.source} ». Utilisez glose_sources pour la liste.`);
      const deb = Math.max(1, a.debut || 1), fin = Math.min(s.paragraphes.length, a.fin || s.paragraphes.length);
      const { out, last } = paraBlock(s, deb, fin);
      journal(ctx, name, `a lu « ${s.nom} », § ${deb}–${last}`, { source: s.id, debut: deb, fin: last });
      return `${s.nom}${attrs(s.attributs) ? ' — ' + attrs(s.attributs) : ''}\n\n${out}${last < fin ? `\n[… suite : appelez glose_lire_source avec debut=${last + 1}]` : ''}`;
    }
    case 'glose_codes': {
      journal(ctx, name, 'a consulté l’arbre des codes', {});
      if (!ctx.codes.length) return 'Aucun code pour l’instant.';
      const depth = c => { let d = 0, p = c.parent; while (p) { d++; p = ctx.codes.find(x => x.id === p)?.parent; } return d; };
      return ctx.codes.map(c => `${'  '.repeat(depth(c))}- ${c.nom} [id ${c.id}] (${c.passages} passage(s))${c.definition ? '\n' + '  '.repeat(depth(c) + 1) + 'Définition : ' + c.definition : ''}${c.inclusion ? '\n' + '  '.repeat(depth(c) + 1) + 'Inclusion : ' + c.inclusion : ''}${c.exclusion ? '\n' + '  '.repeat(depth(c) + 1) + 'Exclusion : ' + c.exclusion : ''}`).join('\n');
    }
    case 'glose_passages_code': {
      const c = findCode(ctx, a.code); if (!c) throw new Error(`Code introuvable : « ${a.code} ». Utilisez glose_codes pour la liste.`);
      const ids = new Set([c.id]); if (a.sous_codes !== false) { let grew = true; while (grew) { grew = false; for (const x of ctx.codes) if (x.parent && ids.has(x.parent) && !ids.has(x.id)) { ids.add(x.id); grew = true; } } }
      const L = ctx.codages.filter(r => ids.has(r.code)); const lim = Math.min(a.limite || 60, 300);
      journal(ctx, name, `a lu les passages codés « ${c.chemin} » (${Math.min(L.length, lim)})`, { code: c.id });
      if (!L.length) return `Aucun passage codé avec « ${c.chemin} ».`;
      const nameOf = id => ctx.sources.find(s => s.id === id)?.nom || id; const codeOf = id => ctx.codes.find(x => x.id === id)?.chemin || id;
      return `${L.length} passage(s) codé(s) « ${c.chemin} »${L.length > lim ? ` (les ${lim} premiers)` : ''} :\n\n` + L.slice(0, lim).map(r => `- ${nameOf(r.source)}, § ${r.debut}${r.fin !== r.debut ? '–' + r.fin : ''}${ids.size > 1 ? ' [' + codeOf(r.code) + ']' : ''} : « ${r.citation} »${r.annotation ? '\n  Annotation : ' + r.annotation : ''}`).join('\n');
    }
    case 'glose_rechercher': {
      const q = fold(a.texte).trim(); if (!q) throw new Error('Texte à rechercher vide.');
      const only = a.source ? findSource(ctx, a.source) : null; const lim = Math.min(a.limite || 40, 200); const hits = [];
      for (const s of only ? [only] : ctx.sources) s.paragraphes.forEach((p, i) => { if (hits.length < lim && fold(p).includes(q)) hits.push(`- ${s.nom}, § ${i + 1} : ${p.length > 600 ? p.slice(0, 600) + '…' : p}`); });
      journal(ctx, name, `a recherché « ${a.texte} » (${hits.length} résultat(s))`, { texte: a.texte });
      return hits.length ? `${hits.length} paragraphe(s) contenant « ${a.texte} » :\n\n${hits.join('\n')}` : `Aucun paragraphe ne contient « ${a.texte} ».`;
    }
    case 'glose_selection': {
      const sel = readJson('selection.json');
      if (!sel || sel.projet !== ctx.projet.id) return 'Rien n’est sélectionné dans Glose pour l’instant.';
      if (sel.exclue) { journal(ctx, name, 'a demandé la sélection (source exclue : rien transmis)', {}); return 'La source ouverte dans Glose n’est pas communiquée à Claude (choix du chercheur).'; }
      journal(ctx, name, sel.selection ? `a lu la sélection : « ${sel.source.nom} », § ${sel.selection.debut}–${sel.selection.fin}` : `a consulté la source ouverte « ${sel.source?.nom || '—'} »`, {});
      if (!sel.source) return 'Aucune source n’est ouverte dans Glose.';
      return `Source ouverte : ${sel.source.nom} [id ${sel.source.id}]${sel.paragraphe_visible ? ` — le chercheur lit vers le § ${sel.paragraphe_visible}` : ''}\n` + (sel.selection ? `Sélection (§ ${sel.selection.debut}${sel.selection.fin !== sel.selection.debut ? '–' + sel.selection.fin : ''}) :\n« ${sel.selection.texte} »` : 'Aucun passage sélectionné.');
    }
    case 'glose_memos': {
      if (!ctx.memos) return 'Le chercheur n’a pas choisi de partager ses mémos.';
      journal(ctx, name, `a lu les mémos (${ctx.memos.length})`, {});
      return ctx.memos.map(m => `## ${m.titre}\n${m.texte}`).join('\n\n') || 'Aucun mémo.';
    }
    case 'glose_proposer_codages': {
      const items = (a.propositions || []).map(p => ({ source: findSource(ctx, p.source)?.id || p.source, paragraphe: p.paragraphe, citation: String(p.citation || ''), code: findCode(ctx, p.code)?.id || p.code, parent: p.parent, justification: p.justification }));
      if (!items.length) throw new Error('Aucune proposition.');
      const unknown = items.filter(i => !ctx.sources.some(s => s.id === i.source)).length;
      suggest(ctx, 'codages', items);
      journal(ctx, name, `a proposé ${items.length} codage(s)`, {});
      return `${items.length} proposition(s) de codage transmise(s) à Glose. Le chercheur va les examiner (bouton « Claude » de Glose) et les accepter ou les refuser.${unknown ? ` Attention : ${unknown} proposition(s) visent une source inconnue.` : ''}`;
    }
    case 'glose_correspondances': {
      journal(ctx, name, 'a consulté les correspondances entre sources', {});
      const nm = id => ctx.sources.find(s => s.id === id)?.nom || id;
      const L = (ctx.correspondances || []).map((c, i) => `${i + 1}. [${c.type}] ${nm(c.a.source)} § ${c.a.paragraphe} ⇄ ${nm(c.b.source)} § ${c.b.paragraphe}\n   « ${c.a.citation} »\n   « ${c.b.citation} »${c.note ? '\n   Note : ' + c.note : ''}`);
      const D = (ctx.dossiers || []).filter(d => d.sources.length).map(d => `- ${d.nom} : ${d.sources.map(nm).join(', ')}`);
      return (L.length ? 'Correspondances :\n' + L.join('\n') : 'Aucune correspondance établie pour l’instant.') + (D.length ? '\n\nDossiers :\n' + D.join('\n') : '');
    }
    case 'glose_proposer_correspondances': {
      const items = (a.propositions || []).map(p => ({ source_a: findSource(ctx, p.source_a)?.id || p.source_a, paragraphe_a: p.paragraphe_a, citation_a: String(p.citation_a || ''), source_b: findSource(ctx, p.source_b)?.id || p.source_b, paragraphe_b: p.paragraphe_b, citation_b: String(p.citation_b || ''), type: p.type || 'autre', justification: p.justification }));
      if (!items.length) throw new Error('Aucune proposition.');
      suggest(ctx, 'correspondances', items);
      journal(ctx, name, `a proposé ${items.length} correspondance(s)`, {});
      return `${items.length} correspondance(s) transmise(s) à Glose. Le chercheur va les examiner (bouton « Claude ») et les accepter ou les refuser.`;
    }
    case 'glose_a_nettoyer': {
      if (!ctx.nettoyage) return nettoyable(ctx);
      const L = ctx.sources.filter(s => s.transcription && !s.transcription.relue);
      journal(ctx, name, `a consulté les transcriptions à nettoyer (${L.length})`, {});
      const faire = L.filter(s => !s.transcription.nettoyee && !s.transcription.propositions);
      const noms = (ctx.noms_propres || []).slice(0, 200);
      return `${faire.length ? `À nettoyer (${faire.length}) :` : 'Aucune transcription brute à nettoyer.'}\n${faire.map(s => `- ${s.nom} [id ${s.id}] — ${s.paragraphes.length} § · ${s.paragraphes.join(' ').split(/\s+/).length} mots · ${s.locuteurs.length ? 'tours de parole déjà présents (' + s.locuteurs.map(l => l.nom).join(', ') + ')' : 'aucun tour de parole'}`).join('\n')}`
        + (L.length > faire.length ? `\n\nDéjà nettoyées, en attente de relecture (ne pas refaire sauf demande) :\n${L.filter(s => !faire.includes(s)).map(s => `- ${s.nom} [id ${s.id}] — ${etatTr(s)}`).join('\n')}` : '')
        + `\n\nRègles :\n- ${REGLES_NETTOYAGE.join('\n- ')}`
        + (noms.length ? `\n\nNoms propres et termes du projet (pour l'orthographe) : ${noms.join(', ')}` : '')
        + "\n\nMarche à suivre pour chaque entretien : lisez-le en entier avec glose_lire_source, envoyez les tours de parole avec glose_proposer_locuteurs, puis les corrections avec glose_proposer_corrections (les numéros de § restent ceux de votre lecture). Terminez par un bilan court : nombre de corrections, tours, passages à réécouter.";
    }
    case 'glose_proposer_corrections': {
      const s = nettoyable(ctx, a.source), refus = [], par = new Map(); let n = 0, v = 0;
      for (const c of a.corrections || []) {
        const i = +c.paragraphe, t = s.paragraphes[i - 1], avant = String(c.avant ?? ''), apres = String(c.apres ?? '').replace(/\s*\n\s*/g, ' ');
        const l = t == null ? { err: 'paragraphe inexistant' } : !c.a_verifier && avant === apres ? { err: 'aucun changement' } : situer(t, avant);
        if (l.err) { refus.push(`§ ${i} « ${avant.slice(0, 60)} » : ${l.err}`); continue; }
        if (!par.has(i)) par.set(i, { paragraphe: i, texte: t, corrections: [] });
        par.get(i).corrections.push({ at: l.at, len: avant.length, apres, ...(c.raison ? { raison: String(c.raison).slice(0, 200) } : {}), ...(c.a_verifier ? { a_verifier: true } : {}) }); c.a_verifier ? v++ : n++;
      }
      if (par.size) { suggest(ctx, 'corrections', [{ source: s.id, paragraphes: [...par.values()] }]); journal(ctx, name, `a proposé ${n} correction(s)${v ? ` et signalé ${v} passage(s) à réécouter` : ''} dans « ${s.nom} »`, { source: s.id }); }
      return `${n} correction(s)${v ? ` et ${v} passage(s) à réécouter` : ''} transmis à Glose, dans le texte de « ${s.nom} » : le chercheur décidera.${bilan(refus)}`;
    }
    case 'glose_proposer_locuteurs': {
      const s = nettoyable(ctx, a.source), refus = [], par = new Map(); let n = 0;
      const locs = (a.locuteurs || []).map(l => ({ nom: String(l.nom || '').replace(/[:,;\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 38), role: l.role }));
      for (const x of a.tours || []) {
        const i = +x.paragraphe, t = s.paragraphes[i - 1], l = locs.find(k => fold(k.nom) === fold(String(x.locuteur).replace(/[:,;\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 38)));
        const p = t == null ? { err: 'paragraphe inexistant' } : !l || !l.nom ? { err: `locuteur « ${x.locuteur} » absent de la liste « locuteurs »` } : x.debut ? situer(t, x.debut) : { at: 0 };
        if (p.err) { refus.push(`§ ${i}${x.debut ? ` « ${String(x.debut).slice(0, 60)} »` : ''} : ${p.err}`); continue; }
        if (!par.has(i)) par.set(i, { paragraphe: i, texte: t, tours: [] });
        par.get(i).tours.push({ at: p.at, nom: l.nom }); n++;
      }
      if (n) { suggest(ctx, 'locuteurs', [{ source: s.id, locuteurs: locs, paragraphes: [...par.values()] }]); journal(ctx, name, `a proposé ${n} tour(s) de parole dans « ${s.nom} »`, { source: s.id }); }
      return `${n} tour(s) de parole transmis à Glose pour « ${s.nom} » : le chercheur décidera.${bilan(refus)}`;
    }
    case 'glose_proposer_memo': {
      suggest(ctx, 'memo', [{ titre: a.titre, texte: a.texte, liens: a.liens || [] }]);
      journal(ctx, name, `a proposé un mémo : « ${a.titre} »`, {});
      return 'Mémo proposé : le chercheur le validera dans Glose.';
    }
    case 'glose_proposer_definition': {
      const c = findCode(ctx, a.code);
      suggest(ctx, 'definition', [{ code: c?.id || a.code, definition: a.definition, inclusion: a.inclusion || '', exclusion: a.exclusion || '' }]);
      journal(ctx, name, `a proposé une définition pour « ${c?.chemin || a.code} »`, {});
      return `Définition proposée pour « ${c?.chemin || a.code} » : le chercheur la validera dans Glose.`;
    }
  }
  throw new Error('Outil inconnu : ' + name);
}

/* ---------- recherche par le sens : vecteurs préparés par Glose (seulement les paragraphes lisibles par Claude) ---------- */
const SENS = { eng: null, dir: null, mtime: 0, meta: null, buf: null };
function iaInstalled() {
  const root = path.join(DIR, '..', 'ia'); let best = null;
  for (const e of (() => { try { return fs.readdirSync(root); } catch { return []; } })()) { try { const o = JSON.parse(fs.readFileSync(path.join(root, e, 'installe.json'), 'utf8')); if (fs.existsSync(path.join(root, e, 'moteur.js'))) best = { dir: path.join(root, e), ...o }; } catch { } }
  return best;
}
async function sens(a) {
  const ctx = context(); const q = String(a.texte || '').trim(); if (!q) throw new Error('Texte à rechercher vide.');
  const ia = iaInstalled(); if (!ia) throw new Error("La recherche par le sens demande l'assistance locale de Glose (Réglages › Assistance locale). Utilisez glose_rechercher pour une recherche par mots.");
  const f = path.join(DIR, 'sens.bin'); let st; try { st = fs.statSync(f); } catch { throw new Error("Glose prépare encore l'analyse par le sens de ce projet ; réessayez dans quelques minutes, ou utilisez glose_rechercher."); }
  if (st.mtimeMs !== SENS.mtime) { const b = fs.readFileSync(f); if (b.readUInt32LE(0) !== 0x53454e53) throw new Error('Fichier de sens illisible.'); const L = b.readUInt32LE(4); SENS.meta = JSON.parse(b.subarray(8, 8 + L).toString('utf8')); SENS.buf = b.subarray(8 + L); SENS.mtime = st.mtimeMs; }
  const M = SENS.meta; if (M.projet !== ctx.projet.id) throw new Error("Glose prépare encore l'analyse par le sens de ce projet ; réessayez dans quelques minutes.");
  if (!SENS.eng || SENS.dir !== ia.dir) { SENS.eng = await require(path.join(ia.dir, 'moteur.js')).createEngine(ia.dir, { threads: 2, prefix: ia.prefixe ?? '', dim: ia.dim, pooling: ia.regroupement || 'mean', maxTokens: ia.jetons || 256 }); SENS.dir = ia.dir; }
  const r = await SENS.eng.embed([q]); const d = r.dim; if (d !== M.dim) throw new Error("L'analyse par le sens doit être refaite dans Glose (modèle mis à jour).");
  const B = SENS.buf; const n = M.lignes.length; const sc = [];
  for (let k = 0; k < n; k++) { const o = k * (4 + d); const s = B.readFloatLE(o); let t = 0; for (let x = 0; x < d; x++) t += r.q[x] * B.readInt8(o + 4 + x); sc.push([t * s * r.s[0], k]); }
  sc.sort((x, y) => y[0] - x[0]); const lim = Math.min(Math.max(1, a.limite || 15), 40); const out = [];
  for (const [s, k] of sc.slice(0, lim)) { const [src, i] = M.lignes[k]; const so = ctx.sources.find(x => x.id === src); const p = so?.paragraphes[i - 1]; if (!p) continue; out.push(`- ${so.nom}, § ${i} (proximité ${s.toFixed(2)}) : ${p.length > 600 ? p.slice(0, 600) + '…' : p}`); }
  journal(ctx, 'glose_rechercher_sens', `a recherché par le sens « ${q} » (${out.length} paragraphe(s))`, { texte: q });
  return out.length ? `Paragraphes les plus proches par le sens de « ${q} » (du plus proche au moins proche ; la proximité est indicative, vérifiez en lisant) :\n\n${out.join('\n')}` : 'Aucun paragraphe lisible.';
}

/* ---------- protocole MCP (JSON-RPC 2.0 sur stdio, messages séparés par des retours à la ligne) ---------- */
const send = o => process.stdout.write(JSON.stringify(o) + '\n');
const PROMPTS = [
  { name: 'nettoyer-entretiens', description: 'Nettoyer les transcriptions Whisper qui n’ont pas encore été relues', text: "Nettoie les nouveaux entretiens dans Glose. Commence par glose_a_nettoyer : il donne la liste et les règles. Pour chacun, lis tout le texte, propose les tours de parole s'ils manquent, puis les corrections. Finis par un bilan court." },
  { name: 'analyser-selection', description: 'Analyser le passage sélectionné dans Glose et proposer des codes', text: "Regarde le passage que j'ai sélectionné dans Glose (outil glose_selection). Situe-le dans l'entretien, puis propose 1 à 4 codages en t'appuyant sur les définitions de mes codes existants (glose_codes). Envoie tes propositions avec glose_proposer_codages, en citant exactement le texte." },
  { name: 'comparer-entretiens', description: 'Comparer deux entretiens et proposer des correspondances', arguments: [{ name: 'a', description: 'Premier entretien', required: true }, { name: 'b', description: 'Second entretien', required: true }], text: "Lis les entretiens « {a} » et « {b} » dans Glose (et glose_correspondances pour ce qui est déjà relié). Repère les passages qui se répondent : l'un confirme, contredit ou précise l'autre, ils racontent le même événement, ou reprennent la même formule. Propose-les avec glose_proposer_correspondances, en citant exactement chaque passage avec son §. Ne propose que des rapprochements solides, et explique chacun en une phrase." },
  { name: 'resumer-source', description: 'Résumer une source du projet', arguments: [{ name: 'source', description: 'Nom ou numéro de la source', required: true }], text: "Lis la source « {source} » dans Glose et fais-en un résumé analytique structuré (thèmes, positions de l'enquêté, passages saillants avec § ). N'invente rien et signale les passages non communiqués." },
];
function handle(msg) {
  const { id, method, params } = msg;
  const reply = result => id !== undefined && send({ jsonrpc: '2.0', id, result });
  const fail = (code, message) => id !== undefined && send({ jsonrpc: '2.0', id, error: { code, message } });
  try {
    switch (method) {
      case 'initialize': marquerVersion(); return reply({ protocolVersion: params?.protocolVersion || '2025-06-18', capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } }, serverInfo: { name: 'glose', title: 'Glose', version: VERSION }, instructions: "Glose est un logiciel de codage qualitatif. Ces outils donnent accès, en lecture, au projet ouvert dans Glose, déjà filtré par le chercheur (confidentialité). Commencez par glose_etat. Pour nettoyer ou corriger une transcription, commencez par glose_a_nettoyer. Vous ne pouvez rien modifier : utilisez les outils glose_proposer_* pour soumettre des propositions, que le chercheur valide dans Glose. Citez toujours la source et le paragraphe (§)." });
      case 'notifications/initialized': case 'notifications/cancelled': return;
      case 'ping': return reply({});
      case 'tools/list': return reply({ tools: TOOLS.map(t => ({ name: t.name, description: t.description, inputSchema: t.inputSchema, annotations: { readOnlyHint: !!t.ro, openWorldHint: false, destructiveHint: false } })) });
      case 'tools/call': {
        PENDING++;
        Promise.resolve().then(() => params?.name === 'glose_rechercher_sens' ? sens(params?.arguments || {}) : call(params?.name, params?.arguments || {}))
          .then(text => reply({ content: [{ type: 'text', text }] }), e => reply({ content: [{ type: 'text', text: e.message }], isError: true }))
          .finally(() => { PENDING--; if (ENDED && !PENDING) process.exit(0); });
        return;
      }
      case 'prompts/list': return reply({ prompts: PROMPTS.map(p => ({ name: p.name, description: p.description, arguments: p.arguments || [] })) });
      case 'prompts/get': {
        const p = PROMPTS.find(x => x.name === params?.name); if (!p) return fail(-32602, 'Invite inconnue');
        let t = p.text; for (const [k, v] of Object.entries(params?.arguments || {})) t = t.split('{' + k + '}').join(v);
        return reply({ description: p.description, messages: [{ role: 'user', content: { type: 'text', text: t } }] });
      }
      case 'resources/list': return reply({ resources: [] });
      default: if (id !== undefined) return fail(-32601, 'Méthode non prise en charge : ' + method);
    }
  } catch (e) { fail(-32603, e.message); }
}
let buf = '', PENDING = 0, ENDED = false;
process.stdin.setEncoding('utf8');
process.stdin.on('data', chunk => {
  buf += chunk; let i;
  while ((i = buf.indexOf('\n')) >= 0) { const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue; let msg; try { msg = JSON.parse(line); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON invalide' } }); continue; } if (Array.isArray(msg)) msg.forEach(handle); else handle(msg); }
});
process.stdin.on('end', () => { ENDED = true; if (!PENDING) process.exit(0); });
