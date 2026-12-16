// Petites attentions : la tranche du G (survol du numéro de version), interrupteur, animations coupées, lecteurs d'écran
const { _electron: electron } = require('playwright'); const fs = require('fs');
const os = require('os');
const APP = process.env.GLOSE_APP || '/home/claude/glose-app', ELECTRON = require(require.resolve('electron', { paths: [APP] }));
const TMP = (process.platform === 'win32' ? os.tmpdir().replace(/\\/g, '/') : '/tmp') + '/g45';
let ok = 0, ko = 0; const T = (c, m, x) => { if (c) { ok++; console.log('✓ ' + m); } else { ko++; console.log('✗ ' + m + (x !== undefined ? ' ' + JSON.stringify(x) : '')); } };
(async () => {
  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true }); const UD = TMP + '/ud';
  const app = await electron.launch({ timeout: 90000, executablePath: ELECTRON, args: [APP, '--no-sandbox', `--user-data-dir=${UD}`] });
  const w = await app.firstWindow(); await w.waitForLoadState('domcontentloaded'); await w.setViewportSize({ width: 1280, height: 800 });
  const errs = []; w.on('pageerror', e => errs.push(String(e)));
  const prefs = async p => { await w.evaluate(p => { localStorage.setItem('glose:toured', '1'); localStorage.setItem('glose:prefs', JSON.stringify({ updates: false, anim: 'on', ...p })); localStorage.setItem('glose:lastVersion', APP_VERSION); localStorage.setItem('glose:lastRelease', APP_RELEASE); }, p); await w.reload(); await w.waitForTimeout(1200); };
  const etat = sel => w.evaluate(s => { const b = document.querySelector(s + ' .brand-big'); const s1 = b.querySelector('.eg-s1');
    return { on: b.classList.contains('eg-on'), sorti: b.classList.contains('eg-sorti'), g: !!b.querySelector('.eg-g'), col: s1 && getComputedStyle(s1).color,
      point: getComputedStyle(b.querySelector(':scope > span:not(.eg-g)')).color, tr: s1 && getComputedStyle(s1).transform, dx: parseFloat(b.style.getPropertyValue('--eg-dx')) || 0,
      fs: parseFloat(getComputedStyle(b).fontSize), dur: s1 && getComputedStyle(s1).transitionDuration }; }, sel);
  const survol = async sel => { const v = await w.locator(sel).first().boundingBox(); await w.mouse.move(v.x + 20, v.y + v.height / 2); };
  const ailleurs = () => w.mouse.move(1100, 760);

  // 1. accueil : au repos rien ne change ; au survol de la version la tranche du milieu sort, rouge du point
  await prefs({});
  await ailleurs(); await w.waitForTimeout(300);
  const clip = await w.locator('.sbox .brand-big').boundingBox(); const zone = { x: clip.x - 10, y: clip.y - 10, width: clip.width + 40, height: clip.height + 20 };
  const avant = await w.screenshot({ clip: zone });
  await survol('.sbox .ver'); await w.waitForTimeout(900);
  let e = await etat('.sbox');
  T(e.sorti, 'accueil : le survol du numéro de version fait sortir la tranche du G', e);
  T(e.col === e.point, 'la tranche prend le rouge du point de « Glose. »', e);
  T(e.tr !== 'none' && e.dx > e.fs * 0.03 && e.dx < e.fs * 0.08, 'décalage proportionné à l’icône 6A', e);
  const snap = await w.locator('.sbox .brand-big').ariaSnapshot();
  T((snap.match(/G/g) || []).length === 1, 'lecteur d’écran : « Glose » lu une seule fois (copies du G cachées)', snap);
  T(!(await w.screenshot({ clip: zone })).equals(avant), 'le mot change à l’écran pendant le survol');
  await ailleurs(); await w.waitForTimeout(900);
  e = await etat('.sbox');
  T(!e.on, 'la tranche rentre quand la souris s’en va', e);
  T((await w.screenshot({ clip: zone })).equals(avant), 'au repos, le mot est identique au pixel près');
  // 2. un passage rapide ne déclenche rien
  await survol('.sbox .ver'); await w.waitForTimeout(60); await ailleurs(); await w.waitForTimeout(600);
  T(!(await etat('.sbox')).on, 'un passage rapide de la souris ne déclenche rien');
  // 3. « À propos »
  await w.evaluate(() => showAbout()); await w.waitForTimeout(500);
  await survol('.about > p'); await w.waitForTimeout(900);
  T((await etat('.about')).sorti, '« À propos » : même effet au survol de la version');
  await w.evaluate(() => closeModal()); await w.waitForTimeout(300);
  // 4. animations coupées : la tranche change de place sans glisser
  await prefs({ anim: 'off' });
  await survol('.sbox .ver'); await w.waitForTimeout(700);
  e = await etat('.sbox');
  T(e.sorti && e.dur.split(',').every(x => parseFloat(x) === 0), 'animations coupées : pas de glissement', e);
  await ailleurs();
  // 5. interrupteur « Petites attentions »
  await prefs({});
  await w.evaluate(() => showSettings('general')); await w.waitForTimeout(500);
  T(await w.evaluate(() => document.querySelector('#stEgg')?.checked === true), 'Réglages › Général : « Petites attentions », activé par défaut');
  await w.evaluate(() => { const x = document.querySelector('#stEgg'); x.checked = false; x.dispatchEvent(new Event('change')); });
  T(await w.evaluate(() => prefs().attentions === false), 'l’interrupteur enregistre la préférence');
  await w.evaluate(() => closeModal()); await w.waitForTimeout(300);
  await survol('.sbox .ver'); await w.waitForTimeout(900);
  e = await etat('.sbox');
  T(!e.on && !e.g, 'désactivé : rien ne bouge et le mot n’est pas touché', e);
  // 6. rien n'est écrit ailleurs que dans la préférence
  T(await w.evaluate(() => Object.keys(localStorage).filter(k => /egg|attention/i.test(k)).length === 0), 'aucune autre trace enregistrée');
  T(!errs.length, 'aucune erreur', errs);
  await app.close();
  console.log(`\n${ok} réussis, ${ko} échoués`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
