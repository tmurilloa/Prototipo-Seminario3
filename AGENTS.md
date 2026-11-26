# AGENTS.md — Guía para retomar este proyecto

Este archivo es para un agente de IA que retome el proyecto en otro equipo.
Explica qué es, cómo está construido, cómo probarlo, las decisiones ya tomadas
y el plan de fases acordado con el usuario. Léelo completo antes de tocar código.

> Responde al usuario en **español**. El usuario y su equipo **no programan gráficos 3D**:
> escribe código completo, comentado, y guía paso a paso. Nunca simules resultados en
> silencio: si algo no se puede hacer como se pidió, dilo y propón una alternativa.

---

## 1. Qué es el proyecto

Prototipo 3D/WebXR (three.js) que muestra, sobre una **manzana ilustrativa genérica**,
cómo una intervención contra la **isla de calor urbana** cambia un tramo de ciudad.

- Contexto académico: Proyecto Integrado de Ingeniería, UNAL Facultad de Minas.
- Zona de referencia (NO modelada con datos reales): corredor del río Aburrá, sector
  estación Industriales (Medellín).
- Es una **prueba de concepto**. La manzana, temperaturas y cifras son **ILUSTRATIVAS**
  y deben mostrarse siempre como estimadas, nunca como mediciones reales.

Datos del proyecto (ya reflejados en `data/config.js`, son ilustrativos):
- Línea base LST mediana del núcleo: 44,0 °C (entorno 38,8 °C; +5,2 °C).
- Solución: 10.000 m² cubiertas frías (reflectancia ≥ 0,75), 6.000 m² andenes de alto
  albedo (≥ 0,35), 120 árboles de sombra.
- Reducción esperada: 0,2 a 0,4 °C (hipótesis por verificar).

---

## 2. Estado actual (iteraciones 1-6 completas)

Todo lo siguiente funciona y está auto-revisado con capturas headless:

1. Escena 3D: suelo, avenida de asfalto con línea central, dos andenes, 8 edificios
   (2-8 pisos) extruidos con cubierta separada, árboles con *instancing*.
2. Toggle **Hoy / Con la solución**: cubiertas frías (claras), andenes claros de alto
   albedo, aparecen árboles nuevos. Botón en pantalla, tecla **E**, y gatillo del mando VR.
3. **Modo térmico**: paleta tipo inferno por temperatura de superficie. Botón, tecla **T**,
   botón lateral (squeeze) del mando. **Pendiente de mejora** (ver Fase 9: se ve "plano").
4. **Panel de datos**: un canvas 2D que sirve a la vez como HUD en pantalla (abajo-izq) y
   como textura de un plano flotante 3D (visible en VR). Muestra temperatura mirada
   (raycast), cifras del proyecto, reducción esperada y nota "valores ILUSTRATIVOS".
5. **Aire ondulante** (calima) sobre el asfalto, visible solo en "Hoy" + modo realista.
6. **Control de hora del día**: deslizador 6-18 h que mueve sol, sombras, color de luz y cielo.
7. Recorrido: escritorio con WASD + ratón (PointerLockControls); VR con **cámara fija**
   en el centro (sin desplazamiento, para evitar mareo). README y .gitignore listos.

---

## 3. Decisiones de diseño ya tomadas (respétalas salvo que el usuario cambie)

- **three.js LOCAL** (en `libs/`, versión 0.169.0 vía import map), no CDN. Razón: las gafas
  pueden tener wifi inestable y la versión queda congelada. No lo cambies a CDN.
- **Sin framework de build** (sin Vite/webpack). Se sirve como archivos estáticos. Mantenlo
  simple: HTML + módulos ES + import map.
- **Cámara fija en VR** (sin locomoción continua) por mareo. En escritorio sí hay WASD.
- **Datos separados del código**: geometría en `data/manzana.json`, cifras/temperaturas/
  colores en `data/config.js`. Si añades parámetros ajustables, ponlos en el config, no
  hardcodeados.
- **Textos en español**, incluida la interfaz.
- **Rendimiento objetivo: 72 fps en gafas autónomas.** Pocos objetos, geometría simple,
  *instancing* para árboles, sombras baratas (mapa 1024, se puede bajar a 512 si hace
  falta), sin texturas grandes. Mide el peaje de cada mejora; si baja de 72 fps,
  simplifica o avísale al usuario.
- **Estilo visual: PENDIENTE DE DECISIÓN DEL EQUIPO.** El agente recomendó estilo
  "estilizado / maqueta" (low-poly cuidado) sobre "semi-realista" para la muestra. No
  avances en arte pesado hasta que el usuario confirme el estilo.

---

## 4. Estructura y mapa del código

```
index.html            Interfaz (botones, deslizador, HUD, mirilla, leyenda) + import map.
src/main.js           Todo el código de la escena (~780 líneas, comentado).
data/manzana.json     Geometría ILUSTRATIVA. Reemplazable por la manzana real.
data/config.js        CONFIG: proyecto (cifras), temperaturas, escena, colores.
libs/three/           Copia local de three.module.js + addons (PointerLockControls, VRButton).
tools/captura.mjs     Herramienta interna de auto-revisión (Playwright headless). NO se publica.
README.md             Cómo correr local y publicar en HTTPS.
.gitignore            Excluye node_modules (solo sirve para la herramienta de capturas).
```

Funciones clave en `src/main.js` (nombres reales):
- `init()` — arranca todo; al final define `window.__debug(pos,lookAt)` y `window.__hora(h)`
  SOLO para la herramienta de capturas (no afectan el uso normal).
- Construcción: `construirLuces`, `posicionarSolPorHora`, `construirSuelo`,
  `construirAvenidaYAndenes`, `construirEdificios`, `construirArboles`, `construirAire`.
- Estado/modo: `aplicarEstado`, `alternarEstado`, `tempDeSuperficie`, `colorInferno`,
  `pintarTermico`, `pintarRealista`, `refrescarVisual`, `alternarTermico`, `actualizarAire`.
- Hora: `cambiarHora`.
- VR: `configurarMandosVR` (selectstart -> estado; squeezestart -> térmico).
- Panel: `crearPanel`, `dibujarPanel` (dibuja en canvas 2D; throttle ~4 Hz).
- Bucle: `loop` (usa `renderer.setAnimationLoop`, requerido por WebXR).
- Objeto `refs` guarda referencias a cubiertas, andenes, arbolesSolucion, termicas, aire.
- Cada cubierta y andén tiene **material propio** (no compartido) para poder recolorearlos
  individualmente. Las superficies con temperatura llevan `userData.tipoTermico`.

---

## 5. Cómo correr y cómo auto-revisar

### Correr para probar a mano
```bash
cd <carpeta del proyecto>
python3 -m http.server 8099
# abrir http://localhost:8099/index.html en Chrome o Edge
```
No funciona con doble clic (file://): WebXR y los módulos exigen HTTP.

### Auto-revisión con navegador headless (HAZLO ANTES DE MOSTRAR RESULTADOS)
El flujo que se ha seguido: renderizar en Chromium headless y revisar capturas.
```bash
# una sola vez, si no está:
npm install            # trae playwright (solo para esto)
npx playwright install chromium
# con el server corriendo en :8099:
node tools/captura.mjs     # genera PNGs en /tmp (iterN_*.png)
```
`tools/captura.mjs` usa `--use-angle=swiftshader` (WebGL por software, sin GPU).
Mueve la cámara con `window.__debug` y la hora con `window.__hora`. Si añades features,
agrega capturas nuevas aquí y **revisa visualmente los PNG** antes de reportar. Confirma
siempre "ERRORES DE CONSOLA: ninguno".

---

## 6. Plan de fases acordado (hoja de ruta)

Cada fase es independiente y deja el prototipo usable. El usuario decide por cuál seguir.
Orden por impacto/esfuerzo. Entre paréntesis, qué se necesita del usuario.

- **Fase 7 — Sensación (solo código):** cielo con degradado y sol visible; iluminación
  más rica + post-proceso sutil (tono cálido, antialias, bloom leve); sombras de contacto;
  **transición animada Hoy→Solución** (cubiertas que se aclaran, árboles que crecen).
  Es el mayor salto de percepción por menos trabajo. *(Nada del usuario.)*

- **Fase 8 — Assets con más detalle:** árboles .glb gratuitos con instancing; edificios con
  fachadas (ventanas, puertas, variación) y texturas ligeras; suelo con textura; mobiliario
  urbano; césped/jardineras en "solución". *(Opcional: 1-2 imágenes de referencia de estilo.)*

- **Fase 9 — Mejorar el modo térmico:** degradado continuo real en vez de teñir el material;
  bordes difusos entre zonas; transición animada al entrar/salir. *(Nada del usuario.)*

- **Fase 10 — Que demuestre la solución:** temperatura ligada a la hora (pico al mediodía,
  idea del usuario); carteles flotantes en puntos clave; comparación antes/después.
  *(Nada del usuario.)*

- **Fase 11 — VR pulido:** recorrido guiado corto por teletransporte entre 2-3 puntos;
  ajuste de legibilidad del panel y escala en gafas. *(Necesita: modelo de gafas.)*

- **Fase 12 — Pasar de genérico a su proyecto:** manzana real (reemplaza manzana.json);
  fotos del sector para colores/árboles/andén; cifras y temperaturas afinadas en config.js.
  *(Necesita: datos reales del usuario. Es el mayor salto de credibilidad ante un jurado.)*

MVP sugerido para la muestra: Fases 7 y 8 dan "se ve bien y es viable"; 9, 10 y 11 lo
dejan sólido; 12 cuando el equipo decida la manzana real.

Mejoras sueltas ya anotadas: intensificar el contraste Hoy→Solución (más árboles, cubiertas
más brillantes, césped), y acoplar temperatura de superficie a la hora del día.

---

## 7. Al empezar una sesión nueva

1. Lee este archivo y el README.
2. Pregunta al usuario por cuál fase seguir y si el equipo ya decidió el **estilo visual**.
3. Levanta el server, abre el prototipo y confirma que carga sin errores de consola.
4. Trabaja en incrementos pequeños; auto-revisa con `tools/captura.mjs`; corrige lo feo
   antes de mostrar. Mantén los datos en `data/` y respeta las decisiones de la sección 3.
