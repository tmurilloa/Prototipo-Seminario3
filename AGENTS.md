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

## 2. Estado actual (iteraciones 1-13 completas)

Todo lo siguiente funciona y está auto-revisado con capturas headless:

1. Escena 3D: suelo, avenida de asfalto con línea central, dos andenes, 8 edificios
   (2-8 pisos) extruidos con cubierta separada, árboles con *instancing*.
2. Toggle **Hoy / Con la solución**: cubiertas frías (claras), andenes claros de alto
   albedo, aparecen árboles nuevos. Botón en pantalla, tecla **E**, y gatillo del mando VR.
3. **Modo térmico** (REWORK completo, Fase 9 hecha): termografía por **shader**.
   Botón, tecla **T**, squeeze del mando. Ver punto 12.
4. **Panel de datos**: un canvas 2D que sirve a la vez como HUD en pantalla (abajo-izq) y
   como textura de un plano flotante 3D (visible en VR). Muestra temperatura mirada
   (raycast), cifras del proyecto, reducción esperada y nota "valores ILUSTRATIVOS".
5. **Aire ondulante** (calima) sobre el asfalto, visible solo en "Hoy" + modo realista.
6. **Control de hora del día**: deslizador 6-18 h que mueve sol, sombras, color de luz y cielo.
7. Recorrido: escritorio con WASD + ratón (PointerLockControls); VR con **cámara fija**
   en el centro (sin desplazamiento, para evitar mareo). README y .gitignore listos.
8. **Fase 7 — Sensación (hecha):**
   - Cielo con **degradado** (domo esférico con shader) que cambia de día (azul) a
     atardecer (naranja/violeta) según la hora. Colores en `CONFIG.cielo`.
   - **Sol visible**: disco + halo (glow) con sprites aditivos, siguen la hora. Sin
     post-proceso (no rompe el estéreo de WebXR).
   - **Tono cálido**: `ACESFilmicToneMapping` + exposición 1.15 en el renderer.
   - **Sombras de contacto** (manchas suaves a ras de suelo) bajo edificios y árboles,
     baratas, dan profundidad. Función `sombraContacto`.
   - **Transición animada Hoy↔Solución** (~1.2 s): cubiertas y andenes cambian de color
     gradualmente y los árboles de la solución "crecen" (escala 0→1 vía instancing).
     Sistema de tweens propio (`animar`, `actualizarAnimaciones`). En modo térmico el
     cambio es seco. Se puede re-pulsar a mitad (token `transicionId`).
   - FIX: el disco/halo del sol usaban `depthTest:false` y se veían a través de los
     edificios. Ahora `depthTest:true` + domo con `renderOrder=-1` y `depthWrite:false`:
     el sol se ve sobre el cielo pero los edificios lo tapan.
9. **Fase 8 — Assets (estado actual):**
   - **Edificios: por código** (cajas con fachadas de ventanas instanciadas +
     cubierta propia). Se intentó usar modelos .glb de Kenney pero se **pausó**: el
     techo y las paredes comparten una sola malla/textura (atlas), así que no se
     puede recolorear solo el techo para la cubierta fría. El trabajo .glb de
     edificios (código + modelos) está guardado en `_guardado-glb-edificios/`
     (ignorado por git). Para retomarlo haría falta separar el techo en Blender.
   - **Árboles: modelos .glb** (Kenney Nature Kit, CC0) con **instancing**. Mezcla
     aleatoria ponderada de `tree_detailed` (×3), `tree_oak`, `tree_fat`, con tamaño
     y giro variables. Carga en `precargarNaturaleza`; construcción en
     `construirArboles`; crecimiento animado en `escalarArboles`. Config en
     `CONFIG.arboles`. Los de "solución" se filtran para no traslapar con los de
     "Hoy" (`filtrarPosicionesLejos`).
   - **Vegetación extra SOLO en solución** (refuerza el contraste): arbustos y flores
     alrededor de cada árbol, pasto por los andenes, y una **franja de césped
     continua** (corredor verde) bajo cada hilera. Todo .glb instanciado, aparece y
     crece en la transición. En modo térmico se tiñe en frío (ver punto 12).
     Función `construirVegetacionExtra`; config en `CONFIG.vegetacion`.
   - `GLTFLoader` copiado a `libs/three/addons/loaders/` (+ `utils/BufferGeometryUtils.js`),
     para mantener "todo local".
   - **Hora inicial = mediodía (12:00)** para evitar el contraluz que oscurecía el
     follaje al atardecer (`CONFIG.escena.horaInicial` y el slider del index.html).
   - `assets/` quedó con SOLO los 14 .glb en uso (~170 KB). El resto de los packs de
     Kenney se borró. `assets/` SÍ se publica (hace falta para GitHub Pages / gafas).
10. **Vista aérea (toggle de cámara):** alterna entre vista de SUELO (la de siempre,
    a 1.6 m en el centro) y vista AÉREA (mirador elevado ~45 m, inclinado 60°, mirando
    la manzana). Pensada para apreciar las cubiertas frías y el contraste Hoy/Solución
    desde arriba; combina con estado y modo térmico. Controles: botón "Vista:" en
    pantalla, tecla **V**, y botón **A/X** del mando VR (`buttons[4]`, sondeado en el
    loop vía `sondearBotonVista`). En escritorio la transición es **animada** (1 s,
    `animarCamara`/`actualizarCamaraAnim`); en VR es **salto seco** moviendo el `dolly`
    (sin mareo). Config en `CONFIG.camaraAerea` (altura, distancia, inclinación, miraY).
    La simulacion ARRANCA en vista aerea (en escritorio, instantanea via
    `aplicarVista('aerea', true)`; mejor primera impresion). En VR el arranque sigue
    siendo a nivel de suelo (se sube a aerea con el boton A/X).
    PENDIENTE: confirmar en gafas que inclinar el dolly 60° no marea (si marea, dejar
    el dolly solo elevado sin inclinar).
11. **Vehículos + humo de exhostos:** 7 vehículos .glb QUIETOS en la calzada (Kenney
    Car Kit, CC0): delivery, sedan, taxi, truck, van, repartidos en los dos carriles
    (`'+z'` x=+3.5 mirando +Z; `'-z'` x=-3.5 girado 180°). Los **mismos en Hoy y
    Solución**; en modo térmico se tiñen tibios (ver punto 12). Escala por tipo en
    `CONFIG.vehiculos.escalaPorTipo` (delivery ×1.5). Posiciones en `manzana.json`
    (`vehiculos.posiciones`). Función `construirVehiculos`.
    - **Humo de exhostos**: partículas (`THREE.Points` con textura radial) que suben
      desde la trasera de cada coche. Visible SOLO en Hoy + realista (en Solución la
      vegetación "limpia el aire"). Funciones `construirHumo` / `actualizarHumo`;
      config en `CONFIG.vehiculos.humo`. Ligero para VR (14 partículas/coche).
    - Los vehículos usan textura externa `assets/vehiculos/Textures/colormap.png`.
    - `assets/vehiculos/` limpiado: solo los 5 .glb usados + la textura (~944 KB).
12. **Modo térmico REWORK (Fase 9 hecha) — termografía por shader.** Reemplaza el
    teñido plano anterior. En vez de poner un color fijo por material, en modo térmico
    cada superficie cambia a un `ShaderMaterial` (`materialTermico`) que calcula el
    color por píxel con la paleta inferno. Claves:
    - **Gradiente continuo + ruido** por posición mundial → aspecto de termografía
      real (manchas de calor, no planas).
    - **Todo teñido** (no quedan partes con color normal): asfalto/andenes/cubiertas
      (su temperatura), **paredes de edificios** (tibias, con gradiente vertical: más
      calientes abajo), **árboles y vegetación** (frías, moradas → "lo verde está
      fresco"), **coches** (tibios). Cada grupo se marca con `userData.termico`
      (temp, gradiente...) y se tiñe recorriendo la escena (`aplicarTermicoEscena`).
    - **Enfriamiento bajo los árboles** (el efecto estrella): el asfalto y andenes
      cercanos a un árbol de la solución salen más fríos (sombra fresca). El shader
      recibe las posiciones de los árboles (`posArbolesTermico`, uniform array, tope
      `MAX_ARBOLES_TERMICO=40`) y baja la temperatura según la cercanía. Solo activo
      en estado Solución (en Hoy nArboles=0).
    - **FIX importante:** el vertexShader del material térmico ignoraba
      `instanceMatrix`, así que en térmico TODAS las instancias de árbol caían en el
      origen (árbol en mitad de la calle). Resuelto con `#ifdef USE_INSTANCING` +
      `instanceMatrix * posLocal`.
    - Al salir de térmico, `pintarRealista` restaura el material realista guardado.
    - Config en `CONFIG.temperaturas`: temps por tipo (paredEdificio, vegetacion,
      vehiculo), `ruidoAmplitud/ruidoEscala`, `enfriamientoArbol/radioEnfriamiento`,
      `escalaMin` bajada a 32 para que el verde frío se distinga.
13. **Puntos de interes / carteles (Fase 10 hecha).** Tres pines informativos sobre
    las partes de la solucion: Cubiertas frias, Andenes de alto albedo, Arborizacion.
    - Pin = sprite billboard (gota de color + titulo), funciones `construirPuntosInteres`
      / `crearPinTitulo`. Solo visibles en **estado solucion Y vista aerea**
      (`actualizarPines`); en el suelo no se veian bien (el de cubiertas quedaba oculto).
    - Al **mirar** un pin con la mirilla central (raycast), aparece un **panel de
      detalle** grande (plano con textura canvas) flotando frente a la camara, con las
      lineas de info del componente. Funciones `crearPanelDetalle` / `dibujarPanelDetalle`
      / `actualizarPinMirado` (en el loop). Sirve igual en VR (apuntar con la cabeza).
    - Datos ILUSTRATIVOS en `CONFIG.puntosInteres` (titulo, pos, color, detalle[]).
      Se afinan en la Fase 12 (datos reales).
    - PENDIENTE: confirmar en gafas el tamano/distancia del panel de detalle (20 m
      frente a la camara) y de los pines.
14. **Ambiente y texturas (Fase 11):**
    - **Montañas** del valle (este/oeste, 3 capas de verde por distancia). `construirMontanas`,
      `CONFIG.montanas`.
    - **Texturas procedurales** (canvas, sin imagenes externas): ladrillo en edificios,
      manchas en el suelo, adoquin en andenes. `texturaLadrillo`, `texturaManchas`,
      `texturaAdoquin`, `CONFIG.texturas`. Anden ensanchado a 8 m y edificios a x +-26.
    - **Ventanas azul-cristal** que reflejan el cielo segun la hora (azul dia / dorado tarde).
    - **Mobiliario urbano**: postes, bancas, semaforos. `construirMobiliario`, `CONFIG.mobiliario`.
    - **Transicion animada del termico**: fundido 0.6 s (uniform `uMezcla` + `uColorReal`
      por tipo). `animarFundidoTermico`, `setMezclaTermica`, `colorAproxMaterial`.
15. **Datos y teoria anclados al anexo tecnico (Fase 12 hecha).** El equipo decidio NO
    cambiar la manzana (la geometria ilustrativa representa bien el mensaje). En su lugar
    se dio credibilidad con los datos y la teoria de `data/teoria_datos.md` (balance de
    energia superficial). SOLO datos y textos; NO hay motor de fisica en vivo (descartado:
    no aporta mensaje nuevo —la temp. del aire es entrada, no salida— y arriesga los 72 fps
    / estereo VR). Lo hecho:
    - **`CONFIG.fisica`**: ficha por superficie (cubierta, anden, asfalto, zonaVerde,
      copaArbol) con albedo hoy/solucion, emisividad, capacidad termica, fraccion al suelo,
      EF, NDVI (del doc seccion 4.1 / Anexo A). Documentada, NO se consume en vivo: ancla
      cada temperatura a su fisica.
    - **Temperaturas calibradas** a las metas del doc (seccion 9). Unico cambio de valor:
      `andenOscuro` 43 -> 44 °C (ΔT anden 4.5, dentro de 4-7). Verificado que las 4 metas
      se cumplen (cubierta 10, anden 4.5, sombra 9.5, LST base 44).
    - **Pines enriquecidos** (`CONFIG.puntosInteres[].detalle`) con el "por que" fisico:
      albedo, ~480 W/m2 menos de sol, claro mate (no deslumbra), y el doble efecto de los
      arboles (sombra + evapotranspiracion, separados). Max 5 lineas por pin.
    - **Nota del panel reformulada** (`dibujarPanel`): encuadre positivo "Mide temperatura
      de SUPERFICIE (igual que la camara termica)" en vez de "no son mediciones...".
    - **Leyenda termica** (index.html) sincronizada 35 -> 32 °C con `escalaMin`. Sin tocar
      el importmap/CSP. Sin referencias bibliograficas en pantalla (van en la charla).
16. **Ajustes tras las sesiones con gafas Quest 3 (hecho, 2 rondas).** El usuario probo
    en VR y pidio correcciones. Estado FINAL de cada una:
    - **Vista aerea menos picada:** `CONFIG.camaraAerea.inclinacionGrados` 60 -> 45. Mas
      horizontal, se aprecia mejor la avenida. (En VR inclina el dolly ese angulo.)
    - **Panel de detalle de los pines PERPENDICULAR a la mirada:** en VR, mirando
      inclinado (vista aerea 45°), debe leerse de frente. `actualizarPinMirado` coloca el
      panel en la direccion REAL de mirada y le copia la orientacion de la camara
      (`camera.getWorldQuaternion`), asi queda perpendicular a la vista y legible aunque
      se mire hacia abajo. (En la 1a ronda se dejo vertical; el usuario pidio que quedara
      perpendicular a la mirada, que es como esta ahora.)
    - **HUD del panel general PEGADO A LA CABEZA en VR:** antes clavado en el mundo, se
      perdia al girar. 1er intento (hacerlo hijo de `camera`) NO funciono: en WebXR el
      render usa camaras estereo derivadas y los hijos de la PerspectiveCamera no se
      dibujaban. Solucion FINAL: `actualizarHudVR` reposiciona el panel en el MUNDO cada
      frame usando `camera.getWorldPosition/Quaternion` + un offset local (abajo-izq).
      Flag `panel.enVR` (lo ponen `engancharPanelVR`/`desengancharPanelVR` en
      `sessionstart`/`sessionend`). Posicion en `CONFIG.hudVR` (x,y,z,escala). En
      escritorio NO cambia (clavado en el mundo + HUD CSS en la esquina).
    - **Locomocion con joystick en VR:** ver la decision en la seccion 3 (`moverVR`,
      `CONFIG.vr`). Continuo, suave, SOLO en vista suelo. FIX 2a ronda: el giro
      izquierda/derecha estaba invertido; el vector 'derecha' tenia el signo al reves
      (ahora `(-adelante.z, 0, adelante.x)`, correcto para Y-arriba mano derecha).
    - **Mirilla 3D en VR (nuevo, 2a ronda):** en VR el DOM no se ve, asi que la mirilla de
      apuntado (para los pines) no aparecia. Se anadio un punto 3D (`construirMirillaVR`,
      `actualizarMirillaVR`) que flota en el centro de la vista y marca EXACTAMENTE donde
      apunta el raycast de los pines (misma direccion central de camara). Solo visible en
      VR. Config `CONFIG.mirillaVR` (distancia, tamano, color, opacidad).
    PENDIENTE: confirmar en una 3a sesion de gafas que HUD pegado, giro corregido, mirilla
    y panel perpendicular quedaron bien (en escritorio no se pueden ver HUD-VR ni mirilla:
    requieren sesion WebXR). Si la locomocion marea, bajar `CONFIG.vr.velocidad` o poner
    `CONFIG.vr.movimiento=false`.



---

## 2b. Herramientas internas nuevas (tools/, no se publican)

- `tools/captura.mjs` — capturas headless; ahora mide **fps aproximado** (ojo: con
  WebGL por software NO equivale al fps de las gafas, solo señal relativa).
- `tools/inspeccionar-glb.mjs` + `correr-inspeccion.mjs` — inspeccionan un .glb
  (mallas, materiales, tamaño) vía navegador headless.
- `tools/_muestra-arboles.html` + `correr-muestra.mjs` — render comparativo de árboles.
- `tools/_orientacion.html` + `correr-orientacion.mjs` — ver hacia dónde mira un edificio.
- Los `_*.html` y los `correr-*.mjs` son de depuración; se pueden borrar sin afectar la demo.

---

## 3. Decisiones de diseño ya tomadas (respétalas salvo que el usuario cambie)

- **three.js LOCAL** (en `libs/`, versión 0.169.0 vía import map), no CDN. Razón: las gafas
  pueden tener wifi inestable y la versión queda congelada. No lo cambies a CDN.
- **Sin framework de build** (sin Vite/webpack). Se sirve como archivos estáticos. Mantenlo
  simple: HTML + módulos ES + import map.
- **Locomocion en VR (actualizado tras la sesion con gafas):** AHORA hay movimiento
  CONTINUO con el joystick del mando, pero SOLO en vista de suelo (en la vista aerea el
  usuario se queda en el mirador). Antes la camara era fija en VR por mareo; el usuario
  probo las gafas y pidio moverse como en escritorio (WASD). Velocidad suave (3 m/s) para
  reducir el mareo; config en `CONFIG.vr` (`movimiento`, `velocidad`, `zonaMuerta`).
  Funcion `moverVR` en el loop. Si marea en una demo, bajar la velocidad o poner
  `CONFIG.vr.movimiento=false` (vuelve a camara fija). En escritorio sigue el WASD de siempre.
- **Datos separados del código**: geometría en `data/manzana.json`, cifras/temperaturas/
  colores en `data/config.js`. Si añades parámetros ajustables, ponlos en el config, no
  hardcodeados.
- **Textos en español**, incluida la interfaz.
- **Rendimiento objetivo: 72 fps en gafas autónomas.** Pocos objetos, geometría simple,
  *instancing* para árboles, sombras baratas (mapa 1024, se puede bajar a 512 si hace
  falta), sin texturas grandes. Mide el peaje de cada mejora; si baja de 72 fps,
  simplifica o avísale al usuario.
- **Estilo visual: ESTILIZADO / MAQUETA low-poly (DECIDIDO por el equipo).** Se irá
  ajustando a medida que se ve cómo queda. No metas arte pesado ni realismo fotográfico.
- **Post-proceso (decisión Fase 7):** NO se usa `EffectComposer`/`UnrealBloomPass`. Rompe
  el render estéreo de WebXR (imagen partida en gafas) y cuesta fps. En su lugar: tono
  cálido con `ACESFilmicToneMapping` + exposición, y "glow" del sol con un sprite. Todo
  funciona igual en escritorio y en VR, y respeta "todo local" y los 72 fps.
- **Seguridad / CSP:** hay una Content-Security-Policy estricta por `<meta>` en
  `index.html` (hardening de un sitio estatico). Solo permite recursos propios
  ('self'), `blob:` en img/worker (texturas embebidas de los .glb), estilos inline, y
  nada de dominios externos. **CUIDADO:** `script-src` autoriza el bloque
  `<script type="importmap">` por un **hash SHA-256**. Si editas ESE bloque (rutas del
  import map), el hash deja de coincidir y el navegador BLOQUEA el importmap → el
  prototipo no carga ("Failed to resolve module specifier 'three'"). Al cambiarlo, hay
  que **recalcular el hash** (el navegador lo imprime en el error de consola) y pegarlo
  en la CSP. No se hizo mas hardening (p.ej. sacar tools/ del deploy) por ser un sitio
  estatico sin backend, sin secretos ni datos: el riesgo residual es nulo.

---

## 4. Estructura y mapa del código

```
index.html            Interfaz (botones, deslizador, HUD, mirilla, leyenda) + import map.
src/main.js           Todo el código de la escena (~1200 líneas, comentado).
data/manzana.json     Geometría ILUSTRATIVA (avenida, andenes, edificios, árboles).
data/config.js        CONFIG: proyecto, fisica (ficha por superficie), temperaturas,
                      escena, colores, cielo, fachadas, arboles (.glb), vegetacion (.glb),
                      puntosInteres. Todo editable sin tocar código.
data/teoria_datos.md  ANEXO TECNICO (fuente de verdad de datos y teoria): modelo de
                      balance de energia superficial, valores por superficie (sec. 4.1 /
                      Anexo A) y metas de calibracion (sec. 9). Se consulta, NO se modifica.
libs/three/           Copia local de three.module.js + addons (PointerLockControls,
                      VRButton, GLTFLoader, utils/BufferGeometryUtils).
assets/naturaleza/    Los 14 .glb en uso (árboles, arbustos, flores, pasto). SE PUBLICA.
assets/vehiculos/     5 .glb (delivery, sedan, taxi, truck, van) + Textures/colormap.png. SE PUBLICA.
tools/                Herramientas internas (capturas, inspección .glb). NO se publican.
README.md             Cómo correr local y publicar en HTTPS.
.gitignore            Excluye node_modules y _guardado-glb-edificios/ (respaldo en pausa).
_guardado-glb-edificios/  Respaldo (ignorado): código + modelos .glb de edificios en pausa.
```

Funciones clave en `src/main.js` (nombres reales):
- `init()` — arranca todo (async: espera modelos .glb); al final define
  `window.__debug(pos,lookAt)` y `window.__hora(h)` SOLO para la herramienta de capturas.
- Construcción: `construirCielo` (domo degradado + sol), `construirMontanas` (valle),
  `construirLuces`,
  `posicionarSolPorHora` (mueve sol, cielo y astro según la hora), `construirSuelo`,
  `construirAvenidaYAndenes`, `construirEdificios` (cajas + ladrillo + fachadas),
  `construirAire`, `construirMobiliario` (postes/bancas/semaforos).
- Texturas procedurales: `texturaLadrillo`, `texturaManchas`, `texturaAdoquin`, `texturaRadial`.
- Cielo/sol: `texturaRadial` (glow), `sombraContacto` + `texturaSombraContacto`.
- Fachadas por código: `repartirAberturas`, `crearVentanasInstanciadas`,
  `crearPuertasInstanciadas`, `actualizarVentanas`.
- Naturaleza .glb: `precargarNaturaleza` (carga árboles+vegetación al Map
  `plantillasArbol`), `construirArboles` (mezcla ponderada por tipo),
  `construirVegetacionExtra` (arbustos/flores/pasto/franja), `itemAzar`,
  `filtrarPosicionesLejos`, `construirArbolesRespaldo` (si fallan los .glb).
- Vehículos .glb: `construirVehiculos` (quietos, textura compartida, escala por tipo),
  `construirHumo` / `actualizarHumo` (partículas de humo, solo Hoy).
- Animación: `animar`, `actualizarAnimaciones`, `suave` (easing), `escalarArboles`
  (crecimiento por instancing; también anima la franja de césped por opacidad).
  Token `transicionId` cancela transiciones.
- Estado/modo: `aplicarEstado(estado, instantaneo)` (anima o salta; maneja árboles
  Y vegetación), `alternarEstado`, `tempDeSuperficie`, `pintarTermico`,
  `pintarRealista`, `refrescarVisual`, `alternarTermico`, `actualizarAire`.
- Térmico (shader): `materialTermico(temp, opts)` crea el ShaderMaterial térmico;
  `aplicarTermicoEscena(activar)` tiñe/restaura paredes, árboles, vegetación y coches;
  `configTermica(obj)` busca la config térmica en el objeto o un ancestro. Constantes
  GLSL `INFERNO_GLSL` y `RUIDO_GLSL`. (La función JS `colorInferno` quedó sin uso.)
- Hora: `cambiarHora`.
- Vista de cámara: `alternarVista`, `aplicarVista` (suelo/aérea; dolly en VR, animación
  en escritorio), `miradorAereo`, `animarCamara`, `actualizarCamaraAnim`.
- VR: `configurarMandosVR` (selectstart -> estado; squeezestart -> térmico),
  `sondearBotonVista` (botón A/X -> vista, sondeado en el loop).
- Puntos de interés: `construirPuntosInteres`, `crearPinTitulo`, `actualizarPines`
  (visibilidad), `crearPanelDetalle`, `dibujarPanelDetalle`, `actualizarPinMirado`
  (panel de detalle al mirar, en el loop).
- Panel: `crearPanel`, `dibujarPanel` (dibuja en canvas 2D; throttle ~4 Hz).
- Bucle: `loop` (usa `renderer.setAnimationLoop`, requerido por WebXR).
- Objeto `refs` guarda: cubiertas, andenes, arbolesSolucion, vegetacionSolucion,
  vehiculos, humo, termicas, aire. Las superficies con temperatura llevan
  `userData.tipoTermico`.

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

- **Fase 7 — Sensación (solo código): ✅ HECHA.** Cielo con degradado + sol visible,
  tono cálido (ACES), sombras de contacto, transición animada Hoy→Solución. Ver sección 2.

- **Fase 8 — Assets con más detalle: ✅ MAYORMENTE HECHA.** Árboles .glb (Kenney, CC0)
  con instancing y mezcla de tipos; vegetación extra en "solución" (arbustos, flores,
  pasto, franja de corredor verde). Edificios siguen por código con fachadas de ventanas
  (los .glb de edificios se pausaron, ver sección 2). Vehículos ✅ HECHOS (ver punto 11).
  PENDIENTE opcional: suelo con textura, mobiliario urbano.

- **Vista aérea (toggle de cámara): ✅ HECHA.** Añadida al plan a petición del usuario.
  Mirador elevado para apreciar las cubiertas frías y el contraste Hoy/Solución desde
  arriba. Ver punto 10 de la sección 2. Falta confirmar en gafas que no marea.

- **Fase 9 — Mejorar el modo térmico: ✅ HECHA.** Termografía por shader: gradiente
  continuo + ruido, todo teñido (paredes, vegetación fría, coches), y enfriamiento del
  suelo bajo los árboles. Ver punto 12 de la sección 2.
  PENDIENTE opcional: transición animada al entrar/salir del térmico (ahora es seco).

- **Fase 10 — Que demuestre la solución: ✅ HECHA (carteles).** Tres pines informativos
  sobre las partes de la solución (cubiertas frías, andenes, arborización), con panel de
  detalle al mirarlos. Ver punto 13. La "temperatura ligada a la hora" se DESCARTO (en
  VR cambiar la hora es incomodo, no valia la pena). Opcional futuro: comparación
  antes/después más explícita.

- **Fase 11 — Pulido de ambiente: ✅ COMPLETA.** Opcionales que mejoran realismo/ambiente.
  - **11a — Montañas** del valle de Aburrá: laderas este/oeste en 3 capas con verdes mas
    oscuros por distancia, mas bajas hacia norte/sur. Conos low-poly, sin texturas.
    Config `CONFIG.montanas`. Cierran el "cuadrado flotante".
  - **11b — Texturas procedurales** (dibujadas por codigo, ligeras): ladrillo en edificios
    (`texturaLadrillo`), suelo con manchas (`texturaManchas`), adoquin en andenes
    (`texturaAdoquin`). Anden ensanchado (6->8 m) y edificios alejados (x +-23 -> +-26)
    para que quepa la vegetacion. Ventanas azul-cristal que "reflejan" el cielo
    (azul de dia, dorado al atardecer, via `actualizarVentanas`). Config `CONFIG.texturas`.
  - **11c — Mobiliario urbano**: postes de luz, bancas y semaforos por codigo, en el borde
    del anden, en ambos estados, teñibles en termico. `construirMobiliario`,
    `crearPoste`/`crearBanca`/`crearSemaforo`. Config `CONFIG.mobiliario`.
  - **11d — Transicion animada del termico**: fundido de 0.6 s entre realista y termico
    (uniform `uMezcla` en el shader + `uColorReal` por tipo). `animarFundidoTermico`,
    `setMezclaTermica`. Funciona en VR (no es post-proceso).
  - DESCARTADO: balcones (se probaron, no aportaban, se quitaron); comparacion
    antes/despues (ya explicita); edificios .glb.

- **Verificacion VR (pendiente de la sesion del usuario con la Quest 3).**
  No es implementacion: con las dos camaras (suelo + aerea) el recorrido ya tiene sentido.
  Checklist a confirmar en gafas:
  - ¿Marea la vista aerea inclinada 60°? (si marea, dejar el dolly solo elevado).
  - ¿Funciona el boton A/X del mando para la vista?
  - ¿Rinde bien el humo de los exhostos y la escena ya cargada (montañas, mobiliario)?
  - ¿Tamano/distancia correctos del panel de detalle de los pines (20 m) y del panel general?

- **Fase 12 — Datos y teoría (anclar al documento físico): ✅ HECHA.** El equipo
  DECIDIO NO cambiar la manzana: la geometria ilustrativa representa bien lo que se
  quiere demostrar y no se vio necesario modelar una calle real de Industriales. En su
  lugar, la fase se reenfoco a dar CREDIBILIDAD con los datos y la teoria del anexo
  tecnico `data/teoria_datos.md` (modelo de balance de energia superficial). Decision de
  alcance: SOLO datos y textos, NO se implemento motor de fisica en vivo (eso seria la
  "fase 2 opcional" del documento, secciones 6-8; se descarto por no aportar mensaje
  nuevo —la temp. del aire es ENTRADA, no salida— y por riesgo a los 72 fps / estereo VR).
  Lo hecho:
  - **Ficha fisica por superficie** en `CONFIG.fisica` (config.js): albedo hoy/solucion,
    emisividad, capacidad termica, fraccion al suelo, EF y NDVI, tomados de la seccion 4.1
    / Anexo A del documento. Documentada, NO se consume en vivo: ancla cada temperatura a
    su fisica (trazabilidad dato<->fisica para el jurado).
  - **Temperaturas CALIBRADAS** a las metas del documento (seccion 9). Unico cambio:
    `andenOscuro` 43 -> 44 °C para que ΔT anden (44 -> 39.5 = 4.5 °C) entre en la meta
    4-7 °C. Verificado: ΔT cubierta 10 (meta 8-12), anden 4.5 (4-7), bajo sombra 9.5
    (6-10), LST base 44. Las 4 metas se cumplen.
  - **Textos de los 3 pines enriquecidos** (`CONFIG.puntosInteres[].detalle`) con el
    "por que" fisico anclado: albedo, "~480 W/m2 menos de sol" (cubiertas), claro mate que
    no deslumbra (andenes), y el doble efecto SEPARADO de los arboles —sombra +
    evapotranspiracion— (seccion 5.4). Max 5 lineas por pin (limite del canvas de detalle).
  - **Nota de alcance del panel reformulada** (en `dibujarPanel`, main.js) a un encuadre
    POSITIVO: "Mide temperatura de SUPERFICIE (igual que la camara termica)" en vez de la
    antigua "No son mediciones... hipotesis por verificar". Declara que es comparable con
    la maqueta/satelite (seccion 1), sin sonar como limitacion en contra. SIN referencias
    bibliograficas en pantalla (van en la exposicion oral).
  - **Leyenda termica de index.html sincronizada** 35 -> 32 °C para coincidir con
    `CONFIG.temperaturas.escalaMin` (NO se toco el bloque importmap/CSP). Comentario
    anadido para mantener ambos en sync.
  - `data/teoria_datos.md` es la FUENTE DE VERDAD de todos los datos y la teoria. No se
    modifica; se consulta.

MVP sugerido para la muestra: Fases 7 y 8 dan "se ve bien y es viable"; 9, 10, 11 y 12 lo
dejan solido y creible. Solo falta la verificacion en gafas (abajo).

- **UNICO PENDIENTE — Verificacion VR con la Quest 3 (del usuario, no es
  implementacion).** Toda la construccion esta hecha; lo que falta es confirmar en gafas
  el checklist que ya estaba anotado (ver "Verificacion VR" mas arriba en esta seccion):
  mareo de la vista aerea inclinada 60°, boton A/X del mando, rendimiento del humo y la
  escena cargada, y tamano/distancia del panel de detalle de los pines (20 m) y del panel
  general. Si algo falla en gafas, ajustar segun lo anotado.

---

## 7. Al empezar una sesión nueva

1. Lee este archivo y el README.
2. Pregunta al usuario por cuál fase seguir y si el equipo ya decidió el **estilo visual**.
3. Levanta el server, abre el prototipo y confirma que carga sin errores de consola.
4. Trabaja en incrementos pequeños; auto-revisa con `tools/captura.mjs`; corrige lo feo
   antes de mostrar. Mantén los datos en `data/` y respeta las decisiones de la sección 3.
