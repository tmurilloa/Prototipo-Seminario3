// Script de autorevision: abre el prototipo en un navegador headless con WebGL
// y toma varias capturas desde distintos angulos. Uso interno (no se publica).
import { chromium } from 'playwright';

const URL = process.env.URL || 'http://localhost:8099/index.html';
const SALIDA = process.env.SALIDA || '/tmp';

const browser = await chromium.launch({
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',   // WebGL por software (sin GPU real)
    '--ignore-gpu-blocklist',
    '--enable-webgl',
    '--disable-web-security'
  ]
});

const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });

const errores = [];
page.on('console', m => { if (m.type() === 'error') errores.push(m.text()); });
page.on('pageerror', e => errores.push('PAGEERROR: ' + e.message));

await page.goto(URL, { waitUntil: 'networkidle' });
await page.waitForTimeout(3500); // dejar que cargue JSON, modelos .glb y construya la escena

// Medir fps aproximado durante ~2 s. OJO: en headless con WebGL por software
// NO equivale al fps de las gafas; solo sirve como senal relativa (si cae muy
// bajo, hay un problema de geometria/draw calls que revisar).
const fps = await page.evaluate(() => new Promise(res => {
  let frames = 0; const t0 = performance.now();
  function tick() {
    frames++;
    if (performance.now() - t0 < 2000) requestAnimationFrame(tick);
    else res(Math.round(frames / ((performance.now() - t0) / 1000)));
  }
  requestAnimationFrame(tick);
}));
console.log('FPS aprox (headless software, NO es el de las gafas):', fps);

// Oculta la capa de "clic para mirar" para ver la escena limpia.
await page.evaluate(() => {
  const o = document.getElementById('clic-para-mirar');
  if (o) o.style.display = 'none';
});

// Toma capturas moviendo la camara desde el modulo (expuesto para depurar).
async function mirar(nombre, pos, lookAt) {
  await page.evaluate(({ pos, lookAt }) => {
    // Acceso de depuracion: el bucle usa estas variables globales si existen.
    if (window.__debug) window.__debug(pos, lookAt);
  }, { pos, lookAt });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SALIDA}/${nombre}.png` });
  console.log('captura:', nombre);
}

// Captura por defecto (vista desde el punto central): se ve el panel flotante 3D + HUD.
await mirar('iter4_panel_central', [0, 1.6, 9.5], [-1.8, 1.55, 8.2]);
console.log('captura: iter4_panel_central');

// Aire ondulante: vista de calle en 'hoy' (el aire se ve sutil sobre el asfalto).
await mirar('iter5_aire_calle', [0, 1.6, 50], [0, 0.5, -20]);
console.log('captura: iter5_aire_calle');

// Control de hora: mediodia (sol alto, cielo azul, sombras cortas).
await page.evaluate(() => window.__hora && window.__hora(12));
await page.waitForTimeout(300);
await mirar('iter5_mediodia', [0, 12, 60], [0, 3, 0]);
console.log('captura: iter5_mediodia');

// Control de hora: atardecer (sol bajo, cielo naranja, sombras largas).
await page.evaluate(() => window.__hora && window.__hora(17.5));
await page.waitForTimeout(300);
await mirar('iter5_atardecer', [0, 12, 60], [0, 3, 0]);
console.log('captura: iter5_atardecer');

// --- Estado HOY ---
await mirar('iter2_hoy_aerea', [0, 70, 90], [0, 0, 0]);
await mirar('iter2_hoy_calle', [0, 1.6, 55], [0, 3, -20]);

// --- Cambiar a estado SOLUCION (boton en pantalla) ---
await page.click('#btn-estado');
// Capturar la transicion a media animacion (arboles creciendo, cubiertas aclarandose).
await page.waitForTimeout(550);
await mirar('iter7_transicion_media', [0, 1.6, 55], [0, 3, -20]);
await page.waitForTimeout(1100); // esperar a que termine la transicion animada (1.2 s)

await mirar('iter2_sol_aerea', [0, 70, 90], [0, 0, 0]);
await mirar('iter2_sol_calle', [0, 1.6, 55], [0, 3, -20]);

// --- Modo TERMICO en estado SOLUCION ---
await page.click('#btn-termico');
await page.waitForTimeout(500);
await mirar('iter3_termico_sol_aerea', [0, 70, 90], [0, 0, 0]);

// --- Modo TERMICO en estado HOY (para comparar temperaturas) ---
await page.click('#btn-estado');
await page.waitForTimeout(500);
await mirar('iter3_termico_hoy_aerea', [0, 70, 90], [0, 0, 0]);
await mirar('iter3_termico_hoy_calle', [0, 1.6, 55], [0, 3, -20]);

// --- Verificacion: el sol NO debe verse a traves de los edificios ---
// Volver a estado HOY / modo realista y poner el sol bajo (atardecer, lado oeste).
await page.click('#btn-estado'); // de termico-hoy volvemos... dejamos estado consistente
await page.waitForTimeout(300);
await page.evaluate(() => window.__hora && window.__hora(17.5));
await page.waitForTimeout(300);
// Camara al este (x=+25) mirando al oeste: el edificio del costado oeste (x=-23)
// queda entre la camara y el sol del atardecer. El sol debe quedar OCULTO tras el.
await mirar('iter7_sol_detras_edificio', [25, 8, -16], [-30, 7, -16]);

// --- Verificacion: VISTA AEREA (toggle) ---
// Volver a hora normal, estado solucion, y activar la vista aerea con el boton.
// Tras pulsar NO usamos __debug: dejamos que aplicarVista coloque la camara.
await page.evaluate(() => window.__hora && window.__hora(12));
await page.waitForTimeout(200);
// Asegurar estado 'solucion' para ver cubiertas frias desde arriba.
const esHoy = await page.evaluate(() => document.getElementById('btn-estado').textContent.includes('Hoy') && !document.getElementById('btn-estado').textContent.includes('solucion'));
if (esHoy) { await page.click('#btn-estado'); await page.waitForTimeout(1400); }
await page.click('#btn-vista');          // activar vista aerea
await page.waitForTimeout(1300);         // esperar la animacion de camara (1 s)
await page.screenshot({ path: `${SALIDA}/iter9_aerea_solucion.png` });
console.log('captura: iter9_aerea_solucion');
// Volver a Hoy desde la aerea para comparar cubiertas oscuras.
await page.click('#btn-estado');
await page.waitForTimeout(1400);
await page.screenshot({ path: `${SALIDA}/iter9_aerea_hoy.png` });
console.log('captura: iter9_aerea_hoy');

// --- Verificacion: VEHICULOS + HUMO (estado Hoy, modo REALISTA) ---
// Asegurar modo realista (el bloque termico anterior pudo dejarlo activo).
const enTermico = await page.evaluate(() => document.getElementById('btn-termico').textContent.includes('Termico'));
if (enTermico) { await page.click('#btn-termico'); await page.waitForTimeout(300); }
// Volver a vista suelo; ya estamos en Hoy. Vista baja de la calle para ver coches.
await page.click('#btn-vista');          // volver a vista suelo
await page.waitForTimeout(1200);
await mirar('iter10_vehiculos_hoy', [8, 2.5, 50], [0, 1, -10]);
// Cambiar a solucion: el humo debe desaparecer, los coches quedarse.
await page.click('#btn-estado');
await page.waitForTimeout(1400);
await mirar('iter10_vehiculos_solucion', [8, 2.5, 50], [0, 1, -10]);

console.log('\\nERRORES DE CONSOLA:', errores.length ? errores : 'ninguno');
await browser.close();
