# Fabrique docs/Glose-mode-emploi.pdf à partir de head.html + body.html (Chrome/Chromium via Playwright).
# Deux passes : la première situe chaque chapitre (destinations nommées du PDF), la seconde
# écrit les numéros de page dans le sommaire. Signets (plan) et PDF balisé.
import asyncio, io, os, pathlib
from playwright.async_api import async_playwright
from pypdf import PdfReader
HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / 'Glose-mode-emploi.pdf'
FOOT = ('<div style="width:100%;font:600 7pt Inter,Helvetica,sans-serif;color:#9b9387;padding:0 19mm;display:flex;'
        'justify-content:space-between;letter-spacing:.04em"><span>GLOSE · MODE D’EMPLOI</span><span class="pageNumber"></span></div>')
TOC_JS = r'''(pages) => {
  const toc = document.getElementById('toc'); const parts = [...document.querySelectorAll('.part, header.chap')];
  let h = '';
  for (const el of parts) {
    if (el.classList.contains('part')) { h += `<div class="tp"><i>${el.querySelector('.pn').textContent}</i>${el.querySelector('h1').textContent}</div>`; continue; }
    const id = el.id, n = el.querySelector('.chn').textContent, t = el.querySelector('h2').textContent;
    if (id === 'ch0') h += `<div class="tp"><i>·</i>Pour commencer</div>`;
    h += `<a href="#${id}" class="${id === 'ch0' ? 'x' : ''}"><span class="n">${n}</span><span class="t">${t}</span><span class="d"></span><span class="p">${pages[id] || '00'}</span></a>`;
  }
  toc.innerHTML = h;
}'''
async def main():
    (HERE / 'guide.html').write_text((HERE / 'head.html').read_text() + (HERE / 'body.html').read_text())
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'], executable_path=os.environ.get('CHROME') or None)
        pg = await b.new_page()
        await pg.goto((HERE / 'guide.html').as_uri()); await pg.wait_for_load_state('networkidle'); await pg.evaluate('document.fonts.ready')
        opts = dict(format='A4', print_background=True, prefer_css_page_size=True, outline=True, tagged=True)   # pied de page : marges @page
        await pg.evaluate(TOC_JS, {})
        first = await pg.pdf(**opts)
        r = PdfReader(io.BytesIO(first)); idx = {id(pg_.indirect_reference): i for i, pg_ in enumerate(r.pages)}
        pages = {}
        for name, d in r.named_destinations.items():
            try: pages[name.lstrip('/')] = r.get_destination_page_number(d) + 1
            except Exception: pass
        missing = [f'ch{i}' for i in range(0, 22) if f'ch{i}' not in pages]
        if missing: print('chapitres non situés :', missing)
        await pg.evaluate(TOC_JS, pages)
        await pg.pdf(path=str(OUT), **opts)
        await b.close()
    (HERE / 'guide.html').unlink()
    n = len(PdfReader(str(OUT)).pages); print(f'{OUT.name} : {n} pages')
asyncio.run(main())
