// Rend le fond de la fenêtre d'installation Mac en 1x et 2x (fond.png, fond@2x.png).
// Le Mac de la publication les assemble en un TIFF multi-résolution (tiffutil) pour l'écran Retina.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import path from 'node:path'; import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const b = await chromium.launch();
for (const [s, name] of [[1, 'fond.png'], [2, 'fond@2x.png']]) {
  const p = await b.newPage({ viewport: { width: 660, height: 420 }, deviceScaleFactor: s });
  await p.goto('file://' + path.join(dir, 'fond.html')); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
  await p.screenshot({ path: path.join(dir, name) });
}
await b.close();
