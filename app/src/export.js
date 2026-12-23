/* Glose — © Enzo Jadot. Logiciel libre sous licence CeCILL v2.1 (voir LICENCE à la racine du dépôt). */
/* ===================== Exports et interopérabilité ===================== */

const EX = { sel: null, sub: true, comments: true, memos: true, links: true, group: 'code', conf: true, scope: {} };
const TPL_PRESETS = [['{document}, § {§}', 'Classique'], ['{Enquêté / auteur}, entretien du {Date}', 'Entretien'], ['{locuteur}, {document}, § {§}', 'Avec locuteur'], ['[@{citekey}, § {§}]', 'Pandoc / Zotero']];

function renderExport() {
  if (!EX.sel) EX.sel = new Set(P.codes.map(c => c.id));
  const C = $('#center');
  const tree = codesInTreeOrder().map(({ code, depth }) => `<label class="chk tr" style="padding-left:${depth * 18}px"><input type="checkbox" data-xc="${code.id}"${EX.sel.has(code.id) ? ' checked' : ''}><i style="background:${code.color}"></i>${esc(code.name)} <span class="muted">${codeStats(code.id, false).refs}</span></label>`).join('');
  const ph = ['{document}', '{§}', '{page}', '{locuteur}', '{citekey}', ...P.attributes.map(a => `{${a.name}}`)];
  const pt = P.settings.pseudoTable;
  C.innerHTML = `<div class="pane">
    <div class="panehead"><h1>Exports</h1></div>
    <div class="xgrid">
      <section class="card">
        <h2>Banque de citations</h2>
        <p class="muted">Les passages codés, classés par code, avec leur référence — à citer dans un texte ou à verser dans Obsidian.</p>
        <div class="xcols">
          <div><h4>Codes <button class="lnk txt" id="xall">tous</button> / <button class="lnk txt" id="xnone">aucun</button></h4><div class="xtree">${tree || '<p class="muted">Aucun code.</p>'}</div></div>
          <div class="xopts">
            <h4>Options</h4>
            <label class="chk"><input type="checkbox" id="xsub"${EX.sub ? ' checked' : ''}> inclure les passages des sous-codes sous le code parent</label>
            <label class="chk"><input type="checkbox" id="xcom"${EX.comments ? ' checked' : ''}> inclure mes annotations</label>
            <label class="chk"><input type="checkbox" id="xmem"${EX.memos ? ' checked' : ''}> inclure les définitions des codes</label>
            <label class="chk"><input type="checkbox" id="xlnk"${EX.links ? ' checked' : ''}> Markdown : liens [[ ]] vers les sources</label>
            <label class="chk"><input type="checkbox" id="xconf"${EX.conf ? ' checked' : ''}> <span><b>respecter la confidentialité</b> (exclure le non-citable, pseudonymiser)</span></label>
            <label>Classer <select id="xgrp">${optList([['code', 'par code, puis par source'], ['doc', 'par code, sources en sous-titres']], EX.group)}</select></label>
            ${scopeHtml(EX.scope)}
            <h4>Modèle de référence</h4>
            <div class="phs">${TPL_PRESETS.map(([t, l]) => `<button class="ph pre" data-tpl="${esc(t)}">${esc(l)}</button>`).join('')}</div>
            <input id="xtpl" value="${esc(P.settings.citeTpl)}">
            <div class="phs">${ph.map(p => `<button class="ph" data-ph="${esc(p)}">${esc(p)}</button>`).join('')}</div>
            <p class="muted small">Aperçu : <span id="xprev">${esc(previewCite())}</span></p>
            <div class="btnrow"><button class="btn primary" id="xdocx">Word (.docx)</button><button class="btn" id="xmd">Markdown</button></div>
          </div>
        </div>
      </section>
      <section class="card">
        <h2>Pseudonymisation</h2>
        <p class="muted">Remplacements appliqués aux exports lorsque « respecter la confidentialité » est coché (en plus des pseudonymes définis par source et par locuteur).</p>
        <div class="attrmgr">${pt.map((r, i) => `<div class="pt-row"><input data-ptf="${i}" value="${esc(r.from)}" placeholder="nom réel"><span>→</span><input data-ptt="${i}" value="${esc(r.to)}" placeholder="pseudonyme"><button class="icon danger" data-ptdel="${i}">✕</button></div>`).join('')}</div>
        <button class="btn sm" id="ptAdd">＋ Ajouter un remplacement</button> <button class="btn sm" id="xpseudo" title="Fichier confidentiel : noms réels et pseudonymes">Table des enquêtés et pseudonymes (.xlsx)…</button>
      </section>
      <section class="card">
        <h2>Obsidian</h2>
        <p class="muted">Écrit dans votre coffre un dossier « Glose – ${esc(P.name)} » : une note par code (définition et citations), par source, par cas et par mémo, reliées entre elles par des liens [[ ]], plus une note d’index. Ré-exporter met les notes à jour.</p>
        <div class="btnrow"><button class="btn" id="obs">${window.showDirectoryPicker ? 'Choisir le coffre et exporter…' : 'Télécharger (.zip)'}</button></div>
      </section>
      <section class="card">
        <h2>Livre de codes, journal, synthèse</h2>
        <div class="btnrow"><button class="btn" data-act="cbdocx">Livre de codes (Word)</button><button class="btn" data-act="cbmd">Livre de codes (Markdown)</button><button class="btn" id="jmd2">Journal (Markdown)</button><button class="btn" id="fwx">Matrice de synthèse (Word)</button></div>
      </section>
      <section class="card">
        <h2>Données et interopérabilité</h2>
        <p class="muted">Tableau de tous les passages codés (code, source, attributs, locuteur, cas, texte…) pour un tableur ou R ; format d’échange <b>REFI-QDA</b> (.qdpx) lisible par NVivo, ATLAS.ti, MAXQDA, QDA Miner… ; sauvegarde complète.</p>
        <div class="btnrow"><button class="btn" id="xcsv">Passages codés (.csv)</button><button class="btn" id="xqdpx">Projet REFI-QDA (.qdpx)</button><button class="btn" data-act="importQdpx">Importer un .qdpx…</button><button class="btn" data-act="backup">Sauvegarde complète (.json)</button></div>
      </section>
      <section class="card">
        <h2>Rapport à partager</h2>
        <p class="muted">Une page HTML autonome, lisible dans n’importe quel navigateur (par exemple pour votre directeur de thèse) : sources, livre de codes, tableau codes × sources et citations, selon les codes, la portée et la confidentialité choisis ci-dessus.</p>
        <div class="btnrow"><button class="btn" id="xrep">Créer le rapport (.html)</button></div>
      </section>
    </div></div>`;
  $$('[data-xc]').forEach(cb => cb.onchange = () => { cb.checked ? EX.sel.add(cb.dataset.xc) : EX.sel.delete(cb.dataset.xc); });
  $('#xall').onclick = () => { EX.sel = new Set(P.codes.map(c => c.id)); renderExport(); };
  $('#xnone').onclick = () => { EX.sel = new Set(); renderExport(); };
  const b = (id, k) => { const el = $(id); if (el) el.onchange = e => { EX[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; $('#xprev').textContent = previewCite(); }; };
  b('#xsub', 'sub'); b('#xcom', 'comments'); b('#xmem', 'memos'); b('#xlnk', 'links'); b('#xgrp', 'group'); b('#xconf', 'conf');
  bindScope(C, EX.scope, renderExport);
  $('#xtpl').oninput = e => { P.settings.citeTpl = e.target.value; $('#xprev').textContent = previewCite(); touch(); };
  $$('[data-tpl]').forEach(p => p.onclick = () => { const i = $('#xtpl'); i.value = p.dataset.tpl; i.dispatchEvent(new Event('input')); });
  $$('[data-ph]').forEach(p => p.onclick = () => { const i = $('#xtpl'); const pos = i.selectionStart ?? i.value.length; i.value = i.value.slice(0, pos) + p.dataset.ph + i.value.slice(pos); i.dispatchEvent(new Event('input')); i.focus(); });
  $$('[data-ptf]').forEach(x => x.onchange = () => { pt[+x.dataset.ptf].from = x.value; touch(); });
  $$('[data-ptt]').forEach(x => x.onchange = () => { pt[+x.dataset.ptt].to = x.value; touch(); });
  $$('[data-ptdel]').forEach(x => x.onclick = () => { pt.splice(+x.dataset.ptdel, 1); touch(); renderExport(); });
  $('#ptAdd').onclick = () => { pt.push({ from: '', to: '' }); touch(); renderExport(); };
  const err = e => toast('Erreur : ' + e.message, 'err');
  $('#xdocx').onclick = () => exportQuotesDocx().catch(err);
  $('#xmd').onclick = exportQuotesMd;
  $('#obs').onclick = () => exportObsidian().catch(err);
  $('#jmd2').onclick = () => exportJournalMd();
  $('#fwx').onclick = () => exportFrameworkDocx().catch(err);
  $('#xcsv').onclick = exportRefsCsv;
  $('#xqdpx').onclick = async () => { if (EX.conf && qdpxSensible() && !(await askConfirm('Le .qdpx ne respecte pas la confidentialité', 'Ce format d’échange contient le texte intégral de toutes les sources, avec les vrais noms, y compris les sources « ne jamais citer » et les passages non citables : NVivo, ATLAS.ti et MAXQDA n’ont pas d’équivalent. Ne le transmettez qu’à une personne autorisée à voir le corpus brut.', { ok: 'Exporter quand même' }))) return; exportQdpx().catch(err); };
  $('#xrep').onclick = () => exportReport().catch(err);
}
/* le .qdpx sort brut : prévenir dès que quoi que ce soit, dans le projet, était à masquer */
const qdpxSensible = () => P.restricted.length > 0 || (P.settings.pseudoTable || []).some(p => p.from) || P.documents.some(d => d.privacy === 'pseudo' || d.privacy === 'nocite' || Object.values(d.speakers || {}).some(s => s.pseudonym));
function previewCite() { return enConf(previewCiteBrut)(); }
function previewCiteBrut() { const r = P.refs.find(x => !x.orphan); return r ? citeRef(r, null, EX.conf) : '(codez un passage pour voir un aperçu)'; }
function exportPred() {
  const s = scopePred(EX.scope);
  return r => (!s || s(r)) && (!EX.conf || !isRestricted(r.docId, r.start, r.end));
}
function quoteSegs(r) {
  const d = docById(r.docId); let s = r.start; const tr = speakerTurns(d)[paraIndexAt(d, r.start)]; if (tr && tr.labelEnd > r.start && tr.labelEnd < r.end) s = tr.labelEnd;
  const ms = (d.marks || []).filter(m => m.s < r.end && m.e > s && (m.t === 'i' || m.t === 'b'));
  const b = new Set([s, r.end]); for (const m of ms) { b.add(Math.max(m.s, s)); b.add(Math.min(m.e, r.end)); }
  const pts = coupesNoms(d, s, r.end, b, EX.conf); const out = [];
  for (let k = 0; k < pts.length - 1; k++) {
    let t = d.text.slice(pts[k], pts[k + 1]).replace(/\s*\n\s*/g, ' / '); if (EX.conf) t = pseudonymize(t, d);
    const on = ms.filter(m => m.s < pts[k + 1] && m.e > pts[k]);
    out.push({ t, i: on.some(m => m.t === 'i'), b: on.some(m => m.t === 'b') });
  }
  return out;
}
function segsMd(segs) { return segs.map(s => { if (!s.i && !s.b) return s.t; const m = s.t.match(/^(\s*)(.*?)(\s*)$/s); const w = s.b && s.i ? '***' : s.b ? '**' : '*'; return m[2] ? m[1] + w + m[2] + w + m[3] : s.t; }).join(''); }
function quoteText(r) { const d = docById(r.docId); let t = refText(r); const tr = speakerTurns(d)[paraIndexAt(d, r.start)]; if (tr && tr.labelEnd > r.start && tr.labelEnd < r.end) t = d.text.slice(tr.labelEnd, r.end); t = t.replace(/\s*\n\s*/g, ' / '); return EX.conf ? pseudonymize(t, d) : t; }
function quoteSections() {
  const f = exportPred();
  return codesInTreeOrder().filter(x => EX.sel.has(x.code.id)).map(({ code, depth }) => {
    const rs = refsFor(EX.sub ? descendants(code.id) : [code.id], f);
    const byDoc = new Map(); for (const r of rs) { if (!byDoc.has(r.docId)) byDoc.set(r.docId, []); byDoc.get(r.docId).push(r); }
    return { code, depth, rs, byDoc };
  });
}
function excludedCount() { if (!EX.conf) return 0; const s = scopePred(EX.scope); return P.refs.filter(r => !r.orphan && EX.sel.has(r.codeId) && (!s || s(r)) && isRestricted(r.docId, r.start, r.end)).length; }
function exportQuotesMd() {
  const secs = quoteSections(); if (!secs.length) return toast('Sélectionnez au moins un code');
  let md = `---\ntitre: "Banque de citations — ${P.name}"\ngénéré: ${new Date().toISOString().slice(0, 10)}\nsource: Glose\n---\n\n# Banque de citations — ${P.name}\n\n`;
  const nr = bilanRelue(secs.flatMap(s => s.rs)); if (nr) md += `_${nr}_\n\n`;
  for (const s of secs) {
    md += `${'#'.repeat(Math.min(6, s.depth + 2))} ${s.code.name}\n\n`;
    if (EX.memos && s.code.memo) md += `> [!note] Définition\n> ${s.code.memo.replace(/\n/g, '\n> ')}\n\n`;
    if (!s.rs.length) { md += '_Aucun passage._\n\n'; continue; }
    for (const [docId, rs] of s.byDoc) {
      const d = docById(docId); const dn = docDisplayName(d, EX.conf);
      if (EX.group === 'doc') md += `**${EX.links ? `[[${dn}]]` : dn}**\n\n`;
      for (const r of rs) {
        let cite = citeRef(r, null, EX.conf); if (EX.links) cite = cite.replace(dn, `[[${dn}]]`);
        md += `> « ${segsMd(quoteSegs(r))} »\n> — ${cite}${mentionRelue(r)}${r.codeId !== s.code.id ? ` · _${codeById(r.codeId).name}_` : ''}\n`;
        if (EX.comments && r.comment) md += `\n✎ ${r.comment.replace(/\n/g, ' ')}\n`;
        md += '\n';
      }
    }
  }
  const n = excludedCount(); if (n) toast(`${pl(n, 'passage(s) non citable(s) exclu(s)')} de l’export`);
  saveBlob(new Blob([md], { type: 'text/markdown' }), `Citations — ${safeName(P.name)}.md`, 'Markdown', { 'text/markdown': ['.md'] });
}
function docxDoc(children, landscape) {
  const { Document, PageOrientation } = docx;
  return new Document({
    creator: 'Glose', title: P.name,
    styles: {
      default: { document: { run: { font: 'Times New Roman', size: 24 }, paragraph: { spacing: { after: 120, line: 300 } } } },
      paragraphStyles: [
        { id: 'Title', name: 'Title', basedOn: 'Normal', run: { size: 40, bold: true, font: 'Times New Roman' }, paragraph: { spacing: { after: 120 } } },
        { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', run: { size: 30, bold: true, font: 'Times New Roman', color: '2F486E' }, paragraph: { spacing: { before: 360, after: 120 }, keepNext: true } },
        { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', run: { size: 26, bold: true, font: 'Times New Roman', color: '2F486E' }, paragraph: { spacing: { before: 280, after: 100 }, keepNext: true } },
        { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', run: { size: 24, bold: true, italics: true, font: 'Times New Roman', color: '2F486E' }, paragraph: { spacing: { before: 220, after: 80 }, keepNext: true } },
        { id: 'Quote', name: 'Citation', basedOn: 'Normal', run: { size: 22 }, paragraph: { indent: { left: 567, right: 340 }, spacing: { after: 40 } } },
        { id: 'Source', name: 'Source citation', basedOn: 'Normal', run: { size: 18, italics: true, color: '555555' }, paragraph: { indent: { left: 567 }, spacing: { after: 220 }, alignment: 'right' } },
      ],
    },
    sections: [{ properties: landscape ? { page: { size: { orientation: PageOrientation.LANDSCAPE } } } : {}, children }],
  });
}
const DOCX_MIME = { 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'] };
async function exportQuotesDocx() {
  const secs = quoteSections(); if (!secs.length) return toast('Sélectionnez au moins un code');
  const { Paragraph, TextRun, HeadingLevel, Packer } = docx;
  const H = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_3, HeadingLevel.HEADING_3, HeadingLevel.HEADING_3];
  const ch = [new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(`Banque de citations — ${P.name}`)] }),
  new Paragraph({ children: [new TextRun({ text: `Exporté de Glose le ${new Date().toLocaleDateString('fr-FR')} · ${new Set(secs.flatMap(x => x.rs.map(r => r.id))).size} passages${EX.conf ? ' · confidentialité appliquée' : ''}`, italics: true, color: '666666', size: 20 })] })];
  const nr = bilanRelue(secs.flatMap(s => s.rs)); if (nr) ch.push(new Paragraph({ children: [new TextRun({ text: nr, italics: true, color: '666666', size: 20 })] }));
  for (const s of secs) {
    ch.push(new Paragraph({ heading: H[Math.min(5, s.depth)], children: [new TextRun(`${s.code.name} (${s.rs.length})`)] }));
    if (EX.memos && s.code.memo) ch.push(new Paragraph({ children: [new TextRun({ text: s.code.memo, italics: true, color: '444444' })] }));
    for (const [docId, rs] of s.byDoc) {
      const d = docById(docId);
      if (EX.group === 'doc') ch.push(new Paragraph({ children: [new TextRun({ text: docDisplayName(d, EX.conf), bold: true, size: 22 })], spacing: { before: 160 } }));
      for (const r of rs) {
        ch.push(new Paragraph({ style: 'Quote', children: [new TextRun('« '), ...quoteSegs(r).map(s => new TextRun({ text: s.t, italics: s.i, bold: s.b })), new TextRun(' »')] }));
        const src = [new TextRun(`— ${citeRef(r, null, EX.conf)}${mentionRelue(r)}`)];
        if (r.codeId !== s.code.id) src.push(new TextRun({ text: ` [${codeById(r.codeId).name}]`, color: '888888' }));
        ch.push(new Paragraph({ style: 'Source', children: src }));
        if (EX.comments && r.comment) ch.push(new Paragraph({ indent: { left: 567 }, children: [new TextRun({ text: '✎ ' + r.comment, size: 20, color: '2F486E' })] }));
      }
    }
  }
  const n = excludedCount(); if (n) toast(`${pl(n, 'passage(s) non citable(s) exclu(s)')} de l’export`);
  const nom = `Citations — ${safeName(P.name)}.docx`; await saveBlob(await Packer.toBlob(docxDoc(ch)), nom, 'Document Word', DOCX_MIME);
}
/* exemple type d'un code tel qu'il peut sortir : absent s'il est non citable et que la confidentialité est demandée */
function exampleOut(code, max = Infinity) {
  const ex = code.exampleRefId && P.refs.find(r => r.id === code.exampleRefId && !r.orphan); if (!ex) return null;
  if (EX.conf && isRestricted(ex.docId, ex.start, ex.end)) return null;
  let t = refText(ex).replace(/\s*\n\s*/g, ' / '); if (EX.conf) t = pseudonymize(t, docById(ex.docId));
  return { t: t.length > max ? t.slice(0, max) + '…' : t, cite: citeRef(ex, null, EX.conf) + mentionRelue(ex) };
}
function exportJournalMd() { return saveBlob(new Blob([journalMd()], { type: 'text/markdown' }), `Journal — ${safeName(P.name)}.md`, 'Markdown', { 'text/markdown': ['.md'] }); }
function journalMd() { return `# Journal de codage — ${P.name}\n\n` + P.journal.map(j => `- **${fmtDate(j.t)}** ${j.kind === 'note' ? '✎ ' : ''}${j.text.replace(/\n/g, ' ')}`).join('\n') + '\n'; }
function exportCodebookMd() {
  let md = `# Livre de codes — ${P.name}\n\n_${P.codes.length} codes · ${P.refs.filter(r => !r.orphan).length} passages codés · ${P.documents.length} sources · ${fmtDay(Date.now())}_\n\n`;
  for (const { code, depth } of codesInTreeOrder()) {
    const st = codeStats(code.id, true); const ex = exampleOut(code);
    md += `${'#'.repeat(Math.min(6, depth + 2))} ${code.name}\n\n_${pl(st.refs, 'passage(s)')}, ${pl(st.docs, 'source(s)')}_\n\n`;
    if (code.memo) md += `**Définition.** ${code.memo}\n\n`;
    if (code.incl) md += `**Inclusion.** ${code.incl}\n\n`;
    if (code.excl) md += `**Exclusion.** ${code.excl}\n\n`;
    if (ex) md += `**Exemple type.** « ${ex.t} » — ${ex.cite}\n\n`;
  }
  saveBlob(new Blob([md], { type: 'text/markdown' }), `Livre de codes — ${safeName(P.name)}.md`, 'Markdown', { 'text/markdown': ['.md'] });
}
async function exportCodebookDocx() {
  const { Paragraph, TextRun, HeadingLevel, Packer, Table, TableRow, TableCell, WidthType, ShadingType } = docx;
  const cell = (t, o = {}) => new TableCell({ width: { size: o.w || 20, type: WidthType.PERCENTAGE }, shading: o.head ? { type: ShadingType.CLEAR, fill: 'E8E4DC' } : undefined, children: String(t || '').split('\n').map(line => new Paragraph({ children: [new TextRun({ text: line, bold: !!o.head || !!o.bold, size: 19 })], indent: o.indent ? { left: o.indent } : undefined })) });
  const rows = [new TableRow({ tableHeader: true, children: [cell('Code', { head: 1, w: 18 }), cell('Définition', { head: 1, w: 26 }), cell('Inclusion', { head: 1, w: 18 }), cell('Exclusion', { head: 1, w: 18 }), cell('Exemple type', { head: 1, w: 14 }), cell('n', { head: 1, w: 6 })] })];
  for (const { code, depth } of codesInTreeOrder()) {
    const st = codeStats(code.id, true); const ex = exampleOut(code, 300);
    rows.push(new TableRow({ cantSplit: true, children: [cell(code.name, { w: 18, indent: depth * 240, bold: depth === 0 }), cell(code.memo, { w: 26 }), cell(code.incl, { w: 18 }), cell(code.excl, { w: 18 }), cell(ex ? '« ' + ex.t + ' »\n— ' + ex.cite : '', { w: 14 }), cell(`${st.refs} (${st.docs})`, { w: 6 })] }));
  }
  const ch = [new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(`Livre de codes — ${P.name}`)] }),
  new Paragraph({ children: [new TextRun({ text: `${P.codes.length} codes · ${P.refs.filter(r => !r.orphan).length} passages codés · ${P.documents.length} sources · ${fmtDay(Date.now())}. n = passages (sources).`, italics: true, size: 20, color: '666666' })] }),
  new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows })];
  const nom = `Livre de codes — ${safeName(P.name)}.docx`; await saveBlob(await Packer.toBlob(docxDoc(ch, true)), nom, 'Document Word', DOCX_MIME);
}
async function exportFrameworkDocx() {
  const rows = frameRows();
  const F = P.framework; if (!F.codeIds.length) { toast('Ouvrez d’abord Analyses › Synthèse pour choisir les colonnes'); return; }
  const { Paragraph, TextRun, HeadingLevel, Packer, Table, TableRow, TableCell, WidthType, ShadingType } = docx;
  const w = Math.floor(80 / F.codeIds.length);
  const cell = (t, o = {}) => new TableCell({ width: { size: o.w || w, type: WidthType.PERCENTAGE }, shading: o.head ? { type: ShadingType.CLEAR, fill: 'E8E4DC' } : undefined, children: String(t || '').split('\n').map(l => new Paragraph({ children: [new TextRun({ text: l, bold: !!o.head, size: 18 })] })) });
  const trs = [new TableRow({ tableHeader: true, children: [cell('', { head: 1, w: 20 }), ...F.codeIds.map(id => cell(codeById(id).name, { head: 1 }))] })];
  for (const r of rows) trs.push(new TableRow({ children: [cell(r.label, { head: 1, w: 20 }), ...F.codeIds.map(id => cell((F.cells[r.id + '|' + id] || '') + `\n[${pl(refsFor(descendants(id), r.match).length, 'passage(s)')}]`))] }));
  const ch = [new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(`Matrice de synthèse — ${P.name}`)] }), new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: trs })];
  const nom = `Synthèse — ${safeName(P.name)}.docx`; await saveBlob(await Packer.toBlob(docxDoc(ch, true)), nom, 'Document Word', DOCX_MIME);
}
function exportRefsCsv() {
  const q = celluleCsv;
  const head = ['Code', 'Chemin du code', 'Source', ...P.attributes.map(a => a.name), 'Citekey', 'Paragraphe', 'Page', 'Locuteur', 'Rôle', 'Cas', 'Non citable', 'Passage', 'Mots', 'Annotation', 'Codé le', 'Transcription'];
  const lines = [head.map(q).join(';')]; let skipped = 0;
  for (const r of refsFor(P.codes.map(c => c.id))) {
    const d = docById(r.docId); let t = refText(r); const lab = speakerAt(d, r.start); const nc = isRestricted(r.docId, r.start, r.end);
    if (EX.conf && nc) { skipped++; continue; }
    const words_ = words(t); if (EX.conf) t = pseudonymize(t, d);
    const spk = speakerOut(d, lab, EX.conf);
    const av = a => { const c = attrConf(a, d, EX.conf); return c != null ? c : d.attrs?.[a.id] || ''; };
    lines.push([codeById(r.codeId).name, codePath(r.codeId), docDisplayName(d, EX.conf), ...P.attributes.map(av), d.citekey || '', paraIndexAt(d, r.start) + 1, pageAt(d, r.start), spk, lab ? ROLES[d.speakers[lab]?.role || ''] : '', casesOfRange(r.docId, r.start, r.end).map(id => caseById(id).name).join(' | '), nc ? 'oui' : '', t.replace(/\s*\n\s*/g, ' / '), words_, r.comment, fmtDate(r.created), etatRelue(d)].map(q).join(';'));
  }
  if (skipped) toast(`${pl(skipped, 'passage(s) non citable(s) exclu(s)')} du tableau`);
  downloadBlob(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' }), `passages-codes-${safeName(P.name)}.csv`);
}

/* ---------- Obsidian ---------- */
function obsidianFiles() {
  const files = new Map(); const pred = exportPred();
  const nm = s => safeName(s).replace(/[#^[\]|]/g, '-').trim() || 'sans-titre';
  /* un nom de fiche par élément, unique dans tout le dossier : deux homonymes s'écraseraient, et un lien
     [[nom]] d'Obsidian ne regarde pas le sous-dossier. Le disque du Mac et Windows confondent majuscules et minuscules. */
  const pris = new Map([['index', '']]);
  const nomme = (genre, ...choix) => {
    const cle = n => n.normalize('NFC').toLowerCase(); let n = choix.find(c => !pris.has(cle(c)));
    if (!n && pris.get(cle(choix[0])) !== genre && !pris.has(cle(`${choix[0]} (${genre})`))) n = `${choix[0]} (${genre})`;
    for (let i = 2; !n; i++) if (!pris.has(cle(`${choix[0]} (${i})`))) n = `${choix[0]} (${i})`;
    pris.set(cle(n), genre); return n;
  };
  const codeNote = new Map(), docNotes = new Map(), caseNote = new Map(), memoNotes = new Map();
  for (const { code } of codesInTreeOrder()) codeNote.set(code.id, nomme('code', nm(code.name), nm(codePath(code.id).replace(/ › /g, ' - '))));
  const tue = d => EX.conf && d.privacy === 'nocite';   // sans fiche : nommée en dernier, pour ne pas décaler les autres
  for (const d of [...P.documents.filter(d => !tue(d)), ...P.documents.filter(tue)]) docNotes.set(d.id, nomme('source', nm(docDisplayName(d, EX.conf))));
  for (const k of P.cases.items) caseNote.set(k.id, nomme('cas', nm(k.name)));
  for (const m of P.memos) memoNotes.set(m.id, nomme('mémo', nm(m.title)));
  const docNote = d => docNotes.get(d.id), memoNote = m => memoNotes.get(m.id);
  const fm = o => '---\n' + Object.entries(o).map(([k, v]) => `${k}: ${Array.isArray(v) ? '[' + v.map(x => JSON.stringify(x)).join(', ') + ']' : JSON.stringify(v)}`).join('\n') + '\n---\n\n';
  for (const { code } of codesInTreeOrder()) {
    const rs = refsFor(descendants(code.id), pred); const kids = childrenOf(code.id);
    let md = fm({ type: 'code', tags: ['glose/code'], parent: code.parentId ? `[[${codeNote.get(code.parentId)}]]` : '', passages: rs.length, glose_projet: P.name }) + `# ${code.name}\n\n`;
    if (code.memo) md += `> [!abstract] Définition\n> ${code.memo.replace(/\n/g, '\n> ')}\n\n`;
    if (code.incl) md += `**Inclusion.** ${code.incl}\n\n`; if (code.excl) md += `**Exclusion.** ${code.excl}\n\n`;
    if (kids.length) md += `**Sous-codes :** ${kids.map(k => `[[${codeNote.get(k.id)}]]`).join(', ')}\n\n`;
    const ms = memosLinkedTo('code', code.id); if (ms.length) md += `**Mémos :** ${ms.map(m => `[[${memoNote(m)}]]`).join(', ')}\n\n`;
    md += `## Passages (${rs.length})\n\n`;
    for (const r of rs) { const d = docById(r.docId); md += `> « ${quoteText(r)} »\n> — [[${docNote(d)}]], § ${paraIndexAt(d, r.start) + 1}${mentionRelue(r)}${r.codeId !== code.id ? ` · [[${codeNote.get(r.codeId)}]]` : ''}\n${r.comment ? `\n✎ ${r.comment.replace(/\n/g, ' ')}\n` : ''}\n`; }
    files.set(`Codes/${codeNote.get(code.id)}.md`, md);
  }
  for (const d of P.documents) {
    if (EX.conf && d.privacy === 'nocite') continue;
    const rs = P.refs.filter(r => r.docId === d.id && !r.orphan && pred(r)); const by = new Map(); for (const r of rs) by.set(r.codeId, (by.get(r.codeId) || 0) + 1);
    const attrs = {}; for (const a of P.attributes) if (d.attrs?.[a.id]) { const c = attrConf(a, d, EX.conf); if (c !== '') attrs[a.name] = c ?? d.attrs[a.id]; }
    let md = fm({ type: 'source', tags: ['glose/source'], ...attrs, ...(d.citekey ? { citekey: '@' + d.citekey } : {}), glose_projet: P.name }) + `# ${docDisplayName(d, EX.conf)}\n\n`;
    if (d.citekey) md += `Zotero : [@${d.citekey}](zotero://select/items/@${d.citekey})\n\n`;
    if (d.memo) md += `${d.memo}\n\n`;
    if (d.caseIds.length) md += `**Cas :** ${d.caseIds.filter(id => caseNote.has(id)).map(id => `[[${caseNote.get(id)}]]`).join(', ')}\n\n`;
    md += `## Codes (${rs.length} passages)\n\n` + [...by.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => `- [[${codeNote.get(id)}]] — ${n}`).join('\n') + '\n';
    files.set(`Sources/${docNote(d)}.md`, md);
  }
  for (const k of P.cases.items) {
    const t = caseTypeById(k.typeId); const attrs = {}; for (const a of t?.attrs || []) if (k.attrs?.[a.id]) attrs[a.name] = k.attrs[a.id];
    let md = fm({ type: 'cas', tags: ['glose/cas', 'glose/' + norm(t?.name || 'cas').replace(/\s+/g, '-')], ...attrs, glose_projet: P.name }) + `# ${k.name}\n\n${k.memo || ''}\n`;
    files.set(`Cas/${caseNote.get(k.id)}.md`, md);
  }
  for (const m of P.memos) {
    const links = m.links.map(l => l.t === 'code' ? (codeNote.has(l.id) ? `[[${codeNote.get(l.id)}]]` : '') : l.t === 'case' && caseById(l.id) ? `[[${caseNote.get(l.id)}]]` : (l.t === 'doc' || l.t === 'pos') && docById(l.id) ? `[[${docNote(docById(l.id))}]]` : '').filter(Boolean);
    files.set(`Mémos/${memoNote(m)}.md`, fm({ type: 'mémo', tags: ['glose/memo'], créé: new Date(m.created).toISOString().slice(0, 10), modifié: new Date(m.modified).toISOString().slice(0, 10), glose_projet: P.name }) + `# ${m.title}\n\n${m.text}\n\n${links.length ? '**Liens :** ' + links.join(', ') + '\n' : ''}`);
  }
  let idx = `# ${P.name} — index Glose\n\n_Exporté le ${fmtDate(Date.now())}._\n\n## Codes\n\n`;
  for (const { code, depth } of codesInTreeOrder()) idx += `${'  '.repeat(depth)}- [[${codeNote.get(code.id)}]] (${codeStats(code.id, true).refs})\n`;
  idx += `\n## Sources\n\n` + P.documents.filter(d => !(EX.conf && d.privacy === 'nocite')).map(d => `- [[${docNote(d)}]]`).join('\n') + '\n';
  if (P.memos.length) idx += `\n## Mémos\n\n` + P.memos.map(m => `- [[${memoNote(m)}]]`).join('\n') + '\n';
  files.set('Index.md', idx);
  return files;
}
async function exportObsidian() {
  const files = obsidianFiles(), root = safeName('Glose – ' + enConf(() => P.name)());
  if (window.showDirectoryPicker) {
    let vault; try { vault = await showDirectoryPicker({ mode: 'readwrite', id: 'glose-vault' }); } catch (e) { if (e.name === 'AbortError') return; throw e; }
    const base = await vault.getDirectoryHandle(root, { create: true });
    for (const [path, content] of files) { const parts = path.split('/'); let d = base; for (const p of parts.slice(0, -1)) d = await d.getDirectoryHandle(p, { create: true }); await writeFile(d, parts.at(-1), content); }
    log(`Export Obsidian : ${files.size} notes écrites dans « ${vault.name}/${root} »`); touch();
    toast(`${files.size} notes écrites dans ${vault.name}/${root}`);
  } else {
    const z = new JSZip(); for (const [p, c] of files) z.file(root + '/' + p, c);
    downloadBlob(await z.generateAsync({ type: 'blob' }), root + '.zip');
  }
}

/* chaque sortie lit la copie masquée du projet quand la confidentialité est demandée (confidentiel.js) */
exportQuotesMd = enConf(exportQuotesMd); exportQuotesDocx = enConf(exportQuotesDocx); exportCodebookMd = enConf(exportCodebookMd); exportCodebookDocx = enConf(exportCodebookDocx);
exportFrameworkDocx = enConf(exportFrameworkDocx); exportRefsCsv = enConf(exportRefsCsv); obsidianFiles = enConf(obsidianFiles); exportJournalMd = enConf(exportJournalMd);

/* ---------- REFI-QDA (.qdpx) ---------- */
const xe = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
async function exportQdpx() {
  const G = new Map(); const g = k => { if (!G.has(k)) G.set(k, uuid()); return G.get(k); };
  const U = g('user'); const now = new Date().toISOString().slice(0, 19) + 'Z';
  const cp = (text, off) => Array.from(text.slice(0, off)).length;   // positions en points de code Unicode
  const codeXml = pid => childrenOf(pid).map(c => `<Code guid="${g(c.id)}" name="${xe(c.name)}" isCodable="true" color="${xe(c.color)}">${c.memo || c.incl || c.excl ? `<Description>${xe([c.memo, c.incl && 'Inclusion : ' + c.incl, c.excl && 'Exclusion : ' + c.excl].filter(Boolean).join('\n'))}</Description>` : ''}${codeXml(c.id)}</Code>`).join('');
  const vars = [...P.attributes.map(a => ({ key: 'va:' + a.id, name: a.name, type: a.type })), ...P.cases.types.flatMap(t => t.attrs.map(a => ({ key: 'vc:' + a.id, name: `${t.name} · ${a.name}`, type: a.type })))];
  const vType = t => t === 'date' ? 'Date' : t === 'number' ? 'Float' : 'Text';
  const vVal = (t, v) => t === 'date' ? `<DateValue>${xe(String(v).slice(0, 10))}</DateValue>` : t === 'number' && !isNaN(+v) ? `<FloatValue>${+v}</FloatValue>` : `<TextValue>${xe(v)}</TextValue>`;
  const zip = new JSZip(); const srcXml = [];
  for (const d of P.documents) {
    const sg = g(d.id); zip.file(`sources/${sg}.txt`, d.text);
    const sels = P.refs.filter(r => r.docId === d.id && !r.orphan).map(r => `<PlainTextSelection guid="${g(r.id)}" name="${xe(refText(r).slice(0, 60))}" startPosition="${cp(d.text, r.start)}" endPosition="${cp(d.text, r.end)}" creatingUser="${U}" creationDateTime="${new Date(r.created || Date.now()).toISOString().slice(0, 19)}Z">${r.comment ? `<Description>${xe(r.comment)}</Description>` : ''}<Coding guid="${uuid()}" creatingUser="${U}"><CodeRef targetGUID="${g(r.codeId)}"/></Coding></PlainTextSelection>`).join('');
    const vv = P.attributes.filter(a => d.attrs?.[a.id]).map(a => `<VariableValue><VariableRef targetGUID="${g('va:' + a.id)}"/>${vVal(a.type, d.attrs[a.id])}</VariableValue>`).join('');
    srcXml.push(`<TextSource guid="${sg}" name="${xe(d.name)}" plainTextPath="internal://${sg}.txt" creatingUser="${U}" creationDateTime="${new Date(d.importedAt || Date.now()).toISOString().slice(0, 19)}Z">${d.memo ? `<Description>${xe(d.memo)}</Description>` : ''}${sels}${vv}</TextSource>`);
  }
  const cases = P.cases.items.map(k => {
    const t = caseTypeById(k.typeId); const vv = (t?.attrs || []).filter(a => k.attrs?.[a.id]).map(a => `<VariableValue><VariableRef targetGUID="${g('vc:' + a.id)}"/>${vVal(a.type, k.attrs[a.id])}</VariableValue>`).join('');
    const srcs = P.documents.filter(d => d.caseIds.includes(k.id) || Object.values(d.speakers || {}).some(s => s.caseId === k.id) || P.caseLinks.some(l => l.caseId === k.id && l.docId === d.id)).map(d => `<SourceRef targetGUID="${g(d.id)}"/>`).join('');
    return `<Case guid="${g(k.id)}" name="${xe(k.name)}">${k.memo ? `<Description>${xe(k.memo)}</Description>` : ''}${vv}${srcs}</Case>`;
  }).join('');
  const notes = P.memos.map(m => `<Note guid="${g(m.id)}" name="${xe(m.title)}" creatingUser="${U}" creationDateTime="${new Date(m.created).toISOString().slice(0, 19)}Z"><PlainTextContent>${xe(m.text)}</PlainTextContent></Note>`).join('');
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<Project name="${xe(P.name)}" origin="Glose ${APP_VERSION}" creatingUserGUID="${U}" creationDateTime="${now}" modifiedDateTime="${now}" xmlns="urn:QDA-XML:project:1.0">
<Users><User guid="${U}" name="Glose"/></Users>
<CodeBook><Codes>${codeXml(null)}</Codes></CodeBook>
${vars.length ? `<Variables>${vars.map(v => `<Variable guid="${g(v.key)}" name="${xe(v.name)}" typeOfVariable="${vType(v.type)}"/>`).join('')}</Variables>` : ''}
${cases ? `<Cases>${cases}</Cases>` : ''}
<Sources>${srcXml.join('\n')}</Sources>
${notes ? `<Notes>${notes}</Notes>` : ''}
<Description>Exporté de Glose le ${fmtDate(Date.now())}</Description>
</Project>`;
  zip.file('project.qde', xml);
  downloadBlob(await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), `${safeName(P.name)}.qdpx`);
  log('Export REFI-QDA (.qdpx)'); touch();
}

/* ---------- rapport HTML autonome ---------- */
async function exportReport() {
  const secs = quoteSections(); if (!secs.length) return toast('Sélectionnez au moins un code');
  const docs = P.documents.filter(d => !(EX.conf && d.privacy === 'nocite'));
  const e = esc; const n = new Set(secs.flatMap(s => s.rs.map(r => r.id))).size;
  const tops = codesInTreeOrder().filter(x => EX.sel.has(x.code.id));
  const pred = exportPred();
  const mat = tops.map(({ code, depth }) => ({ code, depth, v: docs.map(d => refsFor(descendants(code.id), r => r.docId === d.id && pred(r)).length) }));
  const max = Math.max(1, ...mat.flatMap(r => r.v));
  const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>${e(P.name)} — rapport Glose</title><style>
body{font:16px/1.6 Georgia,'Iowan Old Style',serif;color:#1e1c19;max-width:980px;margin:40px auto;padding:0 24px;background:#fbfaf7}
h1{font-size:30px;margin:0 0 4px}h2{font:600 20px -apple-system,Helvetica,sans-serif;color:#2f486e;border-bottom:2px solid #e4ded3;padding-bottom:4px;margin-top:40px}
h3{font:600 16px -apple-system,Helvetica,sans-serif;margin:26px 0 6px}.meta{color:#8a837a;font:13px -apple-system,Helvetica,sans-serif}
table{border-collapse:collapse;font:13px -apple-system,Helvetica,sans-serif;width:100%}th,td{border-bottom:1px solid #eee6da;padding:5px 7px;text-align:left;vertical-align:top}th{color:#8a837a;font-weight:600}
td.n{text-align:center}blockquote{margin:10px 0 4px 18px;padding-left:12px;border-left:3px solid #d6cfc2}.src{margin:0 0 14px 30px;color:#666;font:italic 13px Georgia,serif}
.def{color:#55504a;font-style:italic}.dot{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:6px}nav a{color:#2f486e;text-decoration:none}nav li{margin:2px 0}
</style></head><body>
<h1>${e(P.name)}</h1><p class="meta">Rapport généré par Glose le ${fmtDate(Date.now())} · ${docs.length} sources · ${P.codes.length} codes · ${n} passages exportés${EX.conf ? ' · confidentialité appliquée' : ''}${scopeSummary(EX.scope).length ? ' · portée : ' + e(sortieConf(scopeSummary(EX.scope).join(' ; '))) : ''}</p>
<h2>Sommaire</h2><nav><ul>${tops.map(({ code, depth }) => `<li style="margin-left:${depth * 18}px"><a href="#c-${e(code.id)}">${e(code.name)}</a></li>`).join('')}</ul></nav>
<h2>Sources</h2><table><tr><th>Source</th>${P.attributes.map(a => `<th>${e(a.name)}</th>`).join('')}</tr>${docs.map(d => `<tr><td>${e(docDisplayName(d, EX.conf))}</td>${P.attributes.map(a => `<td>${e(attrConf(a, d, EX.conf) ?? attrDisplay(a, d.attrs?.[a.id]))}</td>`).join('')}</tr>`).join('')}</table>
<h2>Codes × sources</h2><table><tr><th>Code</th>${docs.map(d => `<th>${e(docDisplayName(d, EX.conf))}</th>`).join('')}</tr>${mat.map(r => `<tr><td style="padding-left:${7 + r.depth * 16}px"><span class="dot" style="background:${e(r.code.color)}"></span>${e(r.code.name)}</td>${r.v.map(v => `<td class="n" style="${v ? `background:rgba(47,72,110,${(.07 + .6 * v / max).toFixed(2)});${v / max > .55 ? 'color:#fff' : ''}` : 'color:#ccc'}">${v || '·'}</td>`).join('')}</tr>`).join('')}</table>
<h2>Codes et citations</h2>
${(x => x ? `<p class="meta">${e(x)}</p>\n` : '')(bilanRelue(secs.flatMap(s => s.rs)))}${secs.map(s => `<h3 id="c-${e(s.code.id)}" style="margin-left:${s.depth * 14}px"><span class="dot" style="background:${e(s.code.color)}"></span>${e(codePath(s.code.id))} <span class="meta">${pl(s.rs.length, 'passage(s)')}</span></h3>
${s.code.memo ? `<p class="def">${e(s.code.memo)}</p>` : ''}${s.code.incl ? `<p class="def"><b>Inclusion.</b> ${e(s.code.incl)}</p>` : ''}${s.code.excl ? `<p class="def"><b>Exclusion.</b> ${e(s.code.excl)}</p>` : ''}
${s.rs.map(r => `<blockquote>« ${quoteSegs(r).map(x => (x.i ? '<i>' : '') + (x.b ? '<b>' : '') + e(x.t) + (x.b ? '</b>' : '') + (x.i ? '</i>' : '')).join('')} »</blockquote><p class="src">— ${e(citeRef(r, null, EX.conf))}${mentionRelue(r)}${EX.comments && r.comment ? ` · ✎ ${e(r.comment)}` : ''}</p>`).join('')}`).join('')}
</body></html>`;
  await saveBlob(new Blob([html], { type: 'text/html' }), `Rapport — ${safeName(P.name)}.html`, 'Page HTML', { 'text/html': ['.html'] });
  log('Rapport HTML exporté'); touch();
}

exportReport = enConf(exportReport);

/* ===== Glose 3.5 — galerie des exports (ancienne couche v36) ===== */
/* ---------- 6. Exports : une galerie, puis la sortie choisie ---------- */
const XP = { cur: null };
const X_INFO = [
  ['quotes', 'Banque de citations', 'Les passages codés, classés par code, avec leur référence : à citer dans la thèse.', 'Word · Markdown', '<path d="M10 7.5c-2.8.6-4.5 2.6-4.5 5.6V17h4.3v-4.3H7.2"/><path d="M18.5 7.5c-2.8.6-4.5 2.6-4.5 5.6V17h4.3v-4.3h-2.6"/>'],
  ['obsidian', 'Coffre Obsidian', 'Une note par code, source, cas et mémo, reliées entre elles.', 'Dossier Markdown', '<path d="M12 3l6.5 4.5-1.5 10L12 21l-5-3.5-1.5-10z"/><path d="M12 3v18M5.5 7.5L12 12l6.5-4.5" opacity=".5"/>'],
  ['method', 'Annexes de méthode', 'Livre de codes, journal de codage, tableau de synthèse, transcription des entretiens.', 'Word · Markdown', '<path d="M5 4.5h11a2 2 0 0 1 2 2V20H7a2 2 0 0 1-2-2z"/><path d="M5 18a2 2 0 0 1 2-2h11M9 8.5h6M9 11.5h4"/>'],
  ['data', 'Données et autres logiciels', 'Tous les passages pour un tableur ou R ; échange avec NVivo, ATLAS.ti, MAXQDA.', 'CSV · REFI-QDA', '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9.5h16M4 14.5h16M9.5 4v16"/>'],
  ['report', 'Rapport à partager', 'Une page autonome, lisible dans un navigateur : pour le directeur de thèse.', 'HTML', '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 9h17M7 13h6M7 16h9"/>'],
  ['pseudo', 'Pseudonymes et enquêtés', 'Les remplacements appliqués aux exports, et la table confidentielle des enquêtés.', 'Réglages · Excel', '<circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.8-3.2 3-5 5.5-5s4.7 1.8 5.5 5"/><path d="M15.5 9.5h5M15.5 13h4" opacity=".6"/>'],
];
{
  const rx = renderExport;
  renderExport = function () {
    const C = $('#center');
    if (!XP.cur) {
      C.innerHTML = `<div class="pane exports2"><div class="pcenter"><div class="panehead"><h1>Exports</h1></div>
        <p class="anadesc">Que voulez-vous produire ? Chaque sortie respecte la confidentialité du projet quand vous le lui demandez (pseudonymes, passages non citables).</p>
        <div class="xcards">${X_INFO.map(([k, t, d, f, ic]) => `<button class="acard xcard" data-xp="${k}"><span class="aico">${SV(ic)}</span><span class="atx"><b>${t}</b><span>${d}</span><em>${f}</em></span></button>`).join('')}</div></div></div>`;
      $$('[data-xp]', C).forEach(b => b.onclick = () => { XP.cur = b.dataset.xp; renderExport(); });
      return;
    }
    rx.apply(this, arguments);
    const pane = $('.pane', C); pane.classList.add('exports2', 'xone');
    const cards = $$('.xgrid > section.card', C);
    const pick = { quotes: 0, pseudo: 1, obsidian: 2, method: 3, data: 4, report: 5 }[XP.cur];
    cards.forEach((s, i) => { if (i !== pick) s.remove(); });
    const info = X_INFO.find(x => x[0] === XP.cur);
    const head = $('.panehead', C);
    head.className = 'panehead anahead';
    head.innerHTML = `<button class="crumb" data-xp="" title="Toutes les sorties">${SV('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>')}<span>Exports</span></button><span class="crsep">›</span><h1>${info[1]}</h1>
      <div class="toolsw">${X_INFO.map(([k, t, , , ic]) => `<button data-xp="${k}" class="${k === XP.cur ? 'on' : ''}" title="${esc(t)}">${SV(ic)}<span>${t.split(' ')[0]}</span></button>`).join('')}</div>`;
    $$('[data-xp]', head).forEach(b => b.onclick = () => { XP.cur = b.dataset.xp || null; renderExport(); });
    const card = cards[pick]; if (card) { const h2 = $('h2', card); if (h2) h2.remove(); }
    if (XP.cur === 'quotes') { const prev = $('#xprev'); if (prev) prev.closest('p').classList.add('xprevbox'); }
  };
}

/* exports « annexes de méthode » : une ligne par document, avec ce qu'il contient */
function xRows(card, rows) {
  const box = document.createElement('div'); box.className = 'xrows';
  for (const [sel, t, d] of rows) { const b = $(sel, card); if (!b) continue; const r = document.createElement('div'); r.className = 'xrow'; r.innerHTML = `<div><b>${t}</b><span>${d}</span></div>`; b.classList.remove('primary'); b.textContent = /import/i.test(sel) ? 'Importer…' : 'Exporter'; r.appendChild(b); box.appendChild(r); }
  $$('.btnrow', card).forEach(x => { if (!x.children.length) x.remove(); });
  card.appendChild(box);
}
{
  const re = renderExport;
  renderExport = function () {
    re.apply(this, arguments);
    const card = $('.exports2.xone .xgrid > section.card'); if (!card) return;
    if (XP.cur === 'method') {
      $$('p.muted', card).forEach(p => p.remove());
      xRows(card, [
        ['[data-act="cbdocx"]', 'Livre de codes · Word', 'Chaque code avec sa définition, ses critères d’inclusion et d’exclusion, ses effectifs.'],
        ['[data-act="cbmd"]', 'Livre de codes · Markdown', 'La même chose en texte simple, pour Obsidian ou un dépôt.'],
        ['#jmd2', 'Journal de codage · Markdown', 'Toutes les décisions datées et vos notes réflexives, dans l’ordre.'],
        ['#fwx', 'Tableau de synthèse · Word', 'Le résumé de chaque source pour chaque thème (onglet Synthèse des analyses).'],
      ]);
    }
    if (XP.cur === 'data') {
      xRows(card, [
        ['#xcsv', 'Passages codés · CSV', 'Une ligne par passage : code, source, attributs, locuteur, cas, texte. Pour un tableur ou R.'],
        ['#xqdpx', 'Projet REFI-QDA · .qdpx', 'Le format d’échange lu par NVivo, ATLAS.ti et MAXQDA.'],
        ['[data-act="importQdpx"]', 'Importer un projet REFI-QDA', 'Reprendre un codage commencé dans un autre logiciel.'],
        ['[data-act="backup"]', 'Sauvegarde complète · .json', 'Tout le projet en un fichier, à garder en lieu sûr.'],
      ]);
      $$('p.muted', card).forEach(p => p.remove());
    }
  };
}

/* avant l'export : ce que la confidentialité ne garantit pas, et les mots laissés tels quels faute de certitude (identites.js) */
const X_DOUTE = { prenom: 'prénom de plusieurs personnes, peut-être', mot: 'peut-être un mot ordinaire ou un lieu', lieu: 'dans un nom de lieu', minuscule: 'sans majuscule', incertain: 'peut-être une personne' };
{
  const re = renderExport; let tour = 0;
  renderExport = function () {
    re.apply(this, arguments);
    const card = $('.exports2.xone .xgrid > section.card'); tour++; if (!card) return;
    const p = document.createElement('p'), coche = $('#xconf', card); p.className = 'muted small xlim'; p.setAttribute('aria-live', 'polite');
    const dire = async () => {
      const n = ++tour; p.hidden = !EX.conf; if (!EX.conf) return;
      const base = 'Glose masque les noms que vous lui avez donnés, sous leurs différentes écritures. Il ne reconnaît pas un nom mal transcrit, un surnom ou une personne absente de la table : relisez avant d’envoyer.'; p.textContent = base;
      const L = await nomsARelire(() => n === tour && p.isConnected); if (!L?.length || n !== tour) return;
      const vus = L.slice(0, 6).map(x => `« ${x.t} » (${x.n} fois, ${x.sorte === 'voisin' ? `proche de « ${x.ref[0].toUpperCase() + x.ref.slice(1)} »` : X_DOUTE[x.sorte]})`);
      const b = document.createElement('b'); b.textContent = 'Laissé tel quel, à vérifier : '; p.append(document.createElement('br'), b, `${vus.join(', ')}${L.length > 6 ? ` et ${L.length - 6} autre${L.length > 7 ? 's' : ''}` : ''}. Pour masquer l’un d’eux, ajoutez-le dans « Pseudonymes et enquêtés ».`);
    };
    if (coche) { coche.closest('label').after(p); coche.addEventListener('change', dire); } else card.append(p);
    dire().catch(e => console.warn('confidentialité', e));
  };
}
