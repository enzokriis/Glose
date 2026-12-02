# Fabrique docs/Glose-mode-emploi.pdf à partir de head.html + body.html (Chrome/Chromium via Playwright)
import asyncio, pathlib
from playwright.async_api import async_playwright
HERE = pathlib.Path(__file__).resolve().parent
async def main():
    (HERE / 'guide.html').write_text((HERE / 'head.html').read_text() + (HERE / 'body.html').read_text())
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--no-sandbox'], executable_path=__import__('os').environ.get('CHROME') or None)
        pg = await b.new_page()
        await pg.goto((HERE / 'guide.html').as_uri()); await pg.wait_for_timeout(800)
        await pg.pdf(path=str(HERE.parent / 'Glose-mode-emploi.pdf'), format='A4', print_background=True, display_header_footer=True,
            header_template='<span></span>',
            footer_template='<div style="width:100%;font:8px -apple-system,Helvetica,sans-serif;color:#999;padding:0 18mm;display:flex;justify-content:space-between"><span>Glose — mode d’emploi</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>',
            margin={'top':'18mm','bottom':'18mm','left':'18mm','right':'18mm'})
        await b.close()
    (HERE / 'guide.html').unlink()
asyncio.run(main())
