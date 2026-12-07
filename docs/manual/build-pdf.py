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
def light_images():
    # captures d'écran ramenées à 1 600 pixels de large (environ 240 dpi en pleine page) et 256 couleurs : nettes à l'écran
    # comme à l'impression
    import tempfile
    from PIL import Image
    out = pathlib.Path(tempfile.mkdtemp(prefix='glose-img-'))
    for f in (HERE / 'img').iterdir():
        if f.suffix.lower() == '.png':
            im = Image.open(f)
            # les images transparentes (l'icône) restent telles quelles : sans canal alpha, leurs coins deviendraient noirs
            if im.mode in ('RGBA', 'LA', 'P') and (im.mode != 'P' or 'transparency' in im.info) and im.convert('RGBA').getextrema()[3][0] < 255:
                (out / f.name).write_bytes(f.read_bytes()); continue
            im = im.convert('RGB')
            if im.width > 1600: im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)   # ~240 dpi en pleine largeur
            im.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).save(out / f.name, optimize=True)
        else:
            (out / f.name).write_bytes(f.read_bytes())
    return out
async def main():
    img = light_images()
    body = (HERE / 'body.html').read_text().replace('src="img/', f'src="{img.as_uri()}/')
    (HERE / 'guide.html').write_text((HERE / 'head.html').read_text() + body)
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
    palette_images()

def palette_images():
    # Chrome réécrit chaque image en couleurs vraies : on les remet en palette de 256 couleurs dans le PDF (pikepdf, si présent)
    try:
        import pikepdf, zlib
        from pikepdf import PdfImage
    except ImportError:
        print('pikepdf absent : images non compactées'); return
    before = OUT.stat().st_size
    with pikepdf.open(OUT, allow_overwriting_input=True) as pdf:
        for obj in pdf.objects:
            if not isinstance(obj, pikepdf.Stream) or obj.get('/Subtype') != '/Image' or '/SMask' in obj or obj.get('/BitsPerComponent') != 8: continue
            try: im = PdfImage(obj).as_pil_image()
            except Exception: continue
            if im.mode != 'RGB': continue
            q = im.quantize(colors=256, method=0, dither=0)
            pal = bytes(q.getpalette()[:768]).ljust(768, b'\0')
            data = zlib.compress(q.tobytes(), 9)
            if len(data) >= len(obj.read_raw_bytes()): continue
            obj.write(data, filter=pikepdf.Name.FlateDecode)
            obj.ColorSpace = pikepdf.Array([pikepdf.Name.Indexed, pikepdf.Name.DeviceRGB, 255, pikepdf.String(pal)])
            if '/DecodeParms' in obj: del obj['/DecodeParms']
        pdf.save(OUT, compress_streams=True, object_stream_mode=pikepdf.ObjectStreamMode.generate)
    print(f'images en palette : {before / 1e6:.1f} → {OUT.stat().st_size / 1e6:.1f} Mo')
    (HERE / 'guide.html').unlink()
    n = len(PdfReader(str(OUT)).pages); print(f'{OUT.name} : {n} pages')
asyncio.run(main())
