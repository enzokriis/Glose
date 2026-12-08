/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Import REFI-QDA (.qdpx) ===================== */

async function pickQdpx() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.qdpx,.qde';
  inp.onchange = () => { const f = inp.files[0]; if (f) importQdpx(f).catch(e => toast('Import REFI-QDA impossible : ' + e.message, 'err', 9000)); };
  inp.click();
}
function normalizeWithMap(src) {
  const cps = Array.from(src); const map = new Array(cps.length + 1); let out = '';
  for (let i = 0; i < cps.length; i++) {
    map[i] = out.length; const c = cps[i];
    if (c === '\r') continue;
    if (c === '\n') { if (!out.length || out.endsWith('\n')) continue; out += '\n'; continue; }
    out += c;
  }
  map[cps.length] = out.length;
  while (out.endsWith('\n')) out = out.slice(0, -1);
  for (let i = 0; i < map.length; i++) if (map[i] > out.length) map[i] = out.length;
  return { text: out, map };
}
async function importQdpx(file) {
  if (!P || FS.mode === 'demo') { toast('Ouvrez d’abord votre projet (pas le projet d’exemple)'); return; }
  let xml, zip = null;
  if (/\.qde$/i.test(file.name)) xml = await file.text();
  else { zip = await JSZip.loadAsync(await file.arrayBuffer()); const qf = Object.values(zip.files).find(f => /(^|\/)project\.qde$/i.test(f.name)) || Object.values(zip.files).find(f => /\.qde$/i.test(f.name)); if (!qf) throw new Error('project.qde introuvable dans l’archive'); xml = await qf.async('string'); }
  const X = new DOMParser().parseFromString(xml, 'application/xml');
  if (X.querySelector('parsererror')) throw new Error('XML illisible');
  const kids = (el, tag) => [...el.children].filter(c => c.localName === tag);
  const kid = (el, tag) => kids(el, tag)[0];
  const ok = await askConfirm('Importer un projet REFI-QDA', `« ${file.name} » sera ajouté au projet courant : sources, codes, passages codés, attributs, cas et mémos. Une sauvegarde est faite avant.`, { ok: 'Importer' });
  if (!ok) return;
  await backup('avant-import-qdpx'); pushUndo();
  const warn = []; const codeMap = new Map(), varMap = new Map(), srcMap = new Map();
  // codes
  const addCodes = (el, parentId) => { for (const c of kids(el, 'Code')) { const code = createCode(c.getAttribute('name') || 'Code', parentId, true); if (c.getAttribute('color')) code.color = c.getAttribute('color').slice(0, 7); const d = kid(c, 'Description'); if (d && !code.memo) code.memo = d.textContent; codeMap.set(c.getAttribute('guid'), code.id); addCodes(c, code.id); } };
  const cb = X.querySelector('CodeBook > Codes'); if (cb) addCodes(cb, null);
  // variables
  for (const v of X.querySelectorAll('Variables > Variable')) varMap.set(v.getAttribute('guid'), { name: v.getAttribute('name'), type: ({ Date: 'date', DateTime: 'date', Integer: 'number', Float: 'number' })[v.getAttribute('typeOfVariable')] || 'text' });
  const valOf = vv => { const v = [...vv.children].find(c => c.localName !== 'VariableRef'); if (!v) return ''; return v.localName === 'DateValue' || v.localName === 'DateTimeValue' ? v.textContent.slice(0, 10) : v.textContent; };
  const srcAttr = name => { let a = P.attributes.find(x => collator.compare(x.name, name) === 0); if (!a) { const t = [...varMap.values()].find(v => v.name === name)?.type || 'text'; a = { id: 'a_' + uid(), name, type: t, options: [] }; P.attributes.push(a); } return a; };
  // sources
  let nSrc = 0, nRef = 0;
  for (const s of X.querySelectorAll('Sources > *')) {
    let ts = s;
    if (s.localName !== 'TextSource') { ts = kid(s, 'Representation') || null; if (!ts) { warn.push(`${s.getAttribute('name')} (${s.localName}) ignorée : pas de texte`); continue; } }
    let raw = null;
    const pc = kid(ts, 'PlainTextContent'); if (pc) raw = pc.textContent;
    const path = ts.getAttribute('plainTextPath');
    if (raw == null && path && zip) { const name = path.replace(/^internal:\/\//, ''); const f = zip.file('sources/' + name) || zip.file('Sources/' + name) || Object.values(zip.files).find(z => z.name.endsWith('/' + name)); if (f) raw = await f.async('string'); }
    if (raw == null) { warn.push(`${s.getAttribute('name')} ignorée : texte introuvable`); continue; }
    const { text, map } = normalizeWithMap(raw);
    const doc = { id: 'd_' + uid(), name: s.getAttribute('name') || 'Source importée', path: null, kind: 'txt', text, marks: [], ptypes: {}, memo: kid(s, 'Description')?.textContent || '', attrs: {}, caseIds: [], privacy: 'normal', pseudonym: '', citekey: '', importedAt: Date.now(), sourceModified: null, refi: true };
    doc.speakers = detectSpeakers(doc, {}); P.documents.push(doc); srcMap.set(s.getAttribute('guid'), doc.id); nSrc++;
    for (const vv of kids(s, 'VariableValue')) { const ref = kid(vv, 'VariableRef')?.getAttribute('targetGUID'); const v = varMap.get(ref); if (v) doc.attrs[srcAttr(v.name).id] = valOf(vv); }
    for (const sel of kids(ts, 'PlainTextSelection')) {
      const a = map[Math.min(map.length - 1, +sel.getAttribute('startPosition'))], b = map[Math.min(map.length - 1, +sel.getAttribute('endPosition'))];
      const comment = kid(sel, 'Description')?.textContent || '';
      for (const cod of kids(sel, 'Coding')) { const cid = codeMap.get(kid(cod, 'CodeRef')?.getAttribute('targetGUID')); if (!cid) continue; const r = addRef(doc.id, cid, a, b, { noUndo: true }); if (r) { nRef++; if (comment && !r.comment) r.comment = comment; } }
    }
  }
  // cas
  const cases = X.querySelectorAll('Cases > Case');
  if (cases.length) {
    const t = ensureCaseType('Cas importés (REFI-QDA)');
    for (const c of cases) {
      const k = createCase(c.getAttribute('name') || 'Cas', t.id); k.memo = kid(c, 'Description')?.textContent || k.memo;
      for (const vv of kids(c, 'VariableValue')) { const v = varMap.get(kid(vv, 'VariableRef')?.getAttribute('targetGUID')); if (!v) continue; let a = t.attrs.find(x => x.name === v.name); if (!a) { a = { id: 'a_' + uid(), name: v.name, type: v.type, options: [] }; t.attrs.push(a); } k.attrs[a.id] = valOf(vv); }
      for (const sr of kids(c, 'SourceRef')) { const d = docById(srcMap.get(sr.getAttribute('targetGUID'))); if (d && !d.caseIds.includes(k.id)) d.caseIds.push(k.id); }
    }
  }
  // mémos
  for (const n of X.querySelectorAll('Notes > Note')) P.memos.push({ id: 'm_' + uid(), title: n.getAttribute('name') || 'Note importée', text: kid(n, 'PlainTextContent')?.textContent || '', links: [], created: Date.now(), modified: Date.now() });
  log(`Import REFI-QDA « ${file.name} » : ${pl(nSrc, 'source(s)')}, ${pl(codeMap.size, 'code(s)')}, ${pl(nRef, 'passage(s)')}, ${cases.length} cas${warn.length ? ` ; ${pl(warn.length, 'élément(s) ignoré(s)')}` : ''}`);
  touch(); renderAll();
  toast(`${pl(nSrc, 'source(s)')}, ${pl(codeMap.size, 'code(s)')} et ${pl(nRef, 'passage(s)')} importés${warn.length ? ` · ${pl(warn.length, 'élément(s) ignoré(s)')} (voir le journal)` : ''}`, warn.length ? 'err' : '', 8000);
  if (warn.length) log('Import REFI-QDA — éléments ignorés : ' + warn.join(' ; '));
}
