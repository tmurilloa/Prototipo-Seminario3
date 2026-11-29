// Corre la pagina _inspeccion.html en navegador headless y vuelca el JSON con
// la estructura de los .glb indicados. Uso: node tools/correr-inspeccion.mjs ruta1 ruta2 ...
import { chromium } from 'playwright';

const archivos = process.argv.slice(2);
const base = 'http://localhost:8099/tools/_inspeccion.html';
const url = base + '?f=' + encodeURIComponent(archivos.map(a => '../' + a).join(','));

const browser = await chromium.launch({
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--ignore-gpu-blocklist']
});
const page = await browser.newPage();
const errores = [];
page.on('pageerror', e => errores.push(String(e)));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForFunction(() => document.title === 'LISTO', { timeout: 20000 }).catch(() => {});
const out = await page.evaluate(() => window.__RESULTADO || '(sin resultado)');
console.log(out);
if (errores.length) console.log('ERRORES:', errores);
await browser.close();
