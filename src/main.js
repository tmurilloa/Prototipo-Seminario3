// =============================================================
//  PROTOTIPO WebXR - Isla de calor urbana
//  three.js local. Cargado desde index.html via import map.
//
//  Modos: 'realista' (colores normales) y 'termico' (paleta inferno
//  por temperatura de superficie). Estados: 'hoy' y 'solucion'.
//  Camara estatica en el centro + WASD en escritorio + VR.
// =============================================================

import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CONFIG } from '../data/config.js';

// ---- Estado global simple -----------------------------------
let renderer, scene, camera;
let controls;                 // PointerLockControls (escritorio)
const keys = {};              // teclas presionadas (WASD)
let manzana;                  // datos cargados del JSON
const clock = new THREE.Clock();

// Estado actual de la escena: 'hoy' o 'solucion'.
let estadoActual = 'hoy';
// Modo de visualizacion: 'realista' o 'termico'.
let modoTermico = false;
// Vista de camara: 'suelo' (altura de ojos) o 'aerea' (mirador elevado).
let vistaActual = 'suelo';
let dolly = null;             // grupo que contiene la camara (para VR y vista aerea)
// Posiciones (x,z) de los arboles de la solucion, para que el shader termico
// enfrie el suelo cercano (sombra fresca de los arboles). Se llena en init.
let posArbolesTermico = [];
// Referencia al sol (luz direccional) y hora actual del dia.
let sol = null;
let horaActual = CONFIG.escena.horaInicial;

// Cielo: domo con degradado (shader) y "astro" del sol (disco + halo/glow).
// Se guardan aqui para actualizarlos cuando cambia la hora del dia.
const cielo = {
  domo: null,        // malla esferica invertida con el degradado
  grupoSol: null,    // grupo que contiene disco + halo, se mueve con la hora
  disco: null,       // sprite del disco solar
  halo: null         // sprite grande semitransparente alrededor del disco
};

// Raycaster para leer la temperatura de la superficie que se mira.
const raycaster = new THREE.Raycaster();
const centroPantalla = new THREE.Vector2(0, 0); // centro de la camara

// Panel de datos: un canvas 2D que sirve a la vez como HUD en pantalla
// y como textura del panel flotante 3D (visible en VR).
const panel = {
  canvas: null,
  ctx: null,
  textura: null,
  malla: null,
  tempTexto: '—',     // temperatura de la superficie mirada
  ultimoDibujo: 0,    // para no redibujar en cada frame
  enVR: false,        // true mientras hay sesion VR (el panel se pega a la cabeza)
  posMundo: null,     // posicion/rotacion clavadas en el mundo (escritorio)
  rotMundo: null
};

// Referencias a objetos que cambian entre estados (para no buscarlos cada vez).
const refs = {
  cubiertas: [],        // { mesh, esOscura } cada cubierta de edificio
  andenes: [],          // mallas de los andenes
  arbolesSolucion: null, // grupo con los arboles nuevos (oculto en 'hoy')
  vegetacionSolucion: null, // grupo con arbustos/flores/pasto (solo en 'solucion')
  vehiculos: null,      // grupo con los vehiculos quietos (ambos estados)
  humo: null,           // sistema de particulas de humo (solo 'hoy')
  puntosInteres: null,  // grupo con los pines informativos (solo 'solucion')
  mobiliario: null,     // grupo con postes, bancas, semaforos (ambos estados)
  termicas: [],         // todas las mallas con temperatura (asfalto, andenes, cubiertas)
  aire: null           // plano con el efecto de aire ondulante sobre el asfalto
};

// Punto central de la manzana donde empieza (y se queda en VR) el usuario.
const PUNTO_CENTRAL = new THREE.Vector3(0, CONFIG.escena.camaraAlturaOjos, 10);

init();

async function init() {
  // ---- Cargar datos de la manzana (geometria ilustrativa) ----
  manzana = await fetch('./data/manzana.json').then(r => r.json());

  // ---- Renderer ---------------------------------------------
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap; // sombras suaves y baratas
  // Tono cinematografico calido (ACES): da contraste y color agradable sin
  // post-proceso. Compatible con VR (a diferencia de EffectComposer/bloom).
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.xr.enabled = true;
  document.body.appendChild(renderer.domElement);

  // Boton para entrar a VR (aparece solo si el navegador/gafas lo soportan)
  document.body.appendChild(VRButton.createButton(renderer));

  // ---- Escena y cielo ---------------------------------------
  scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe0ef, 90, 260);      // niebla suave a lo lejos
  // Domo de cielo con degradado + disco/halo del sol (se construye abajo).
  construirCielo();
  construirMontanas();   // montañas del valle al este y oeste (ambiente Medellin)

  // ---- Camara -----------------------------------------------
  camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 500);

  // En VR el usuario esta de pie en el punto central. Usamos un "dolly"
  // (grupo) que contiene la camara, para posicionar al usuario sin romper
  // el seguimiento de cabeza de WebXR. Tambien sirve para la vista aerea en VR.
  dolly = new THREE.Group();
  dolly.position.copy(PUNTO_CENTRAL);
  dolly.position.y = 0; // el XR pone la altura de los ojos; en escritorio la fija la camara
  dolly.add(camera);
  scene.add(dolly);
  camera.position.set(0, CONFIG.escena.camaraAlturaOjos, 0); // altura de ojos en escritorio

  // ---- Controles de escritorio (mirar con raton, mover con WASD) ----
  controls = new PointerLockControls(camera, renderer.domElement);
  const overlay = document.getElementById('clic-para-mirar');
  overlay.addEventListener('click', () => controls.lock());
  controls.addEventListener('lock', () => overlay.style.display = 'none');
  controls.addEventListener('unlock', () => overlay.style.display = 'flex');

  window.addEventListener('keydown', e => keys[e.code] = true);
  window.addEventListener('keyup', e => keys[e.code] = false);

  // Atajo de teclado en escritorio: tecla E para alternar Hoy/Solucion.
  window.addEventListener('keydown', e => {
    if (e.code === 'KeyE') alternarEstado();
    if (e.code === 'KeyT') alternarTermico();
    if (e.code === 'KeyV') alternarVista();   // V: alterna vista suelo / aerea
  });

  // ---- Luces (tarde) ----------------------------------------
  construirLuces();

  // ---- Geometria de la manzana ------------------------------
  construirSuelo();
  construirAvenidaYAndenes();
  construirEdificios();

  // Precargar los modelos .glb de arbol Y de vegetacion extra (una vez).
  await precargarNaturaleza();

  // Arboles de HOY (siempre visibles).
  const arbolesHoy = construirArboles(manzana.arboles.posiciones);
  arbolesHoy.userData.termico = { temp: CONFIG.temperaturas.vegetacion };
  scene.add(arbolesHoy);

  // Arboles NUEVOS de la solucion (visibles solo en estado 'solucion').
  // Se descartan las posiciones que caigan demasiado cerca de un arbol de HOY,
  // para que al activar la solucion no se traslapen con los existentes.
  const posSolucion = filtrarPosicionesLejos(
    manzana.arboles_solucion.posiciones,
    manzana.arboles.posiciones,
    5.0   // distancia minima (m) a un arbol de hoy
  );
  posArbolesTermico = posSolucion;   // para el enfriamiento termico bajo arboles
  refs.arbolesSolucion = construirArboles(posSolucion);
  refs.arbolesSolucion.userData.termico = { temp: CONFIG.temperaturas.vegetacion };
  refs.arbolesSolucion.visible = false;
  escalarArboles(refs.arbolesSolucion, 0); // empiezan "sin crecer" para la transicion
  scene.add(refs.arbolesSolucion);

  // Vegetacion EXTRA de la solucion (arbustos, flores, pasto). Se coloca en
  // torno a los arboles de la solucion y por los andenes. Solo visible en
  // 'solucion' y crece en la transicion igual que los arboles.
  refs.vegetacionSolucion = construirVegetacionExtra(posSolucion);
  refs.vegetacionSolucion.userData.termico = { temp: CONFIG.temperaturas.vegetacion };
  refs.vegetacionSolucion.visible = false;
  escalarArboles(refs.vegetacionSolucion, 0);
  scene.add(refs.arbolesSolucion);
  scene.add(refs.vegetacionSolucion);

  // Vehiculos quietos en la calzada (mismos en Hoy y Solucion).
  await construirVehiculos();

  // Puntos de interes (carteles de la solucion). Solo visibles en 'solucion'.
  construirPuntosInteres();

  // Mobiliario urbano (postes, bancas, semaforos). En ambos estados.
  construirMobiliario();

  // Aire ondulante (calima) sobre el asfalto, solo visible en 'hoy'.
  construirAire();

  // ---- Controles VR (botones del mando para alternar estado) ----
  configurarMandosVR();

  // ---- Panel de datos flotante (canvas 2D -> HUD + plano VR) ----
  crearPanel();

  // En VR, el panel se engancha a la camara (sigue la cabeza, esquina abajo-izq)
  // y se suelta al salir. Fuera de VR queda clavado en el mundo (como siempre).
  renderer.xr.addEventListener('sessionstart', engancharPanelVR);
  renderer.xr.addEventListener('sessionend', desengancharPanelVR);

  // Mirilla 3D para apuntar en VR (punto en el centro de la vista).
  construirMirillaVR();

  // ---- Botones de interfaz en pantalla ----------------------
  document.getElementById('btn-estado').addEventListener('click', alternarEstado);
  document.getElementById('btn-termico').addEventListener('click', alternarTermico);
  document.getElementById('btn-vista').addEventListener('click', alternarVista);

  // Deslizador de hora del dia.
  const slider = document.getElementById('hora-slider');
  slider.value = horaActual;
  slider.addEventListener('input', e => cambiarHora(parseFloat(e.target.value)));
  cambiarHora(horaActual); // inicializa la etiqueta

  // Aplicar el estado inicial ('hoy') sin animacion.
  aplicarEstado('hoy', true);

  // Vista inicial AEREA (mejor primera impresion: se ve toda la manzana).
  // Instantanea (sin animacion) al arrancar.
  aplicarVista('aerea', true);

  // ---- Eventos de ventana -----------------------------------
  window.addEventListener('resize', onResize);

  // ---- Bucle de render --------------------------------------
  renderer.setAnimationLoop(loop);

  // ---- Hook solo para autorevision con navegador headless ----
  // Permite reposicionar la camara desde el script de capturas.
  // No afecta el uso normal (nadie llama a window.__debug en produccion).
  window.__debug = (pos, lookAt) => {
    camera.position.set(pos[0], pos[1], pos[2]);
    const d = camera.parent; // dolly
    if (d) d.position.set(0, 0, 0);
    camera.lookAt(new THREE.Vector3(lookAt[0], lookAt[1], lookAt[2]));
  };
  window.__hora = (h) => cambiarHora(h); // para la autorevision del control de hora
}

// =============================================================
//  CONSTRUCCION DE LA ESCENA
// =============================================================

// Crea una textura radial suave (blanco al centro, transparente al borde).
// Se usa para el disco del sol y para su halo (glow barato, sin post-proceso).
function texturaRadial(suavidad = 0.0) {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  // Gradiente radial del centro (opaco) al borde (transparente).
  const grad = g.createRadialGradient(S / 2, S / 2, S * suavidad, S / 2, S / 2, S / 2);
  grad.addColorStop(0.0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1.0, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Textura PROCEDURAL de ladrillo (aparejo con juntas desplazadas). 'colorBase'
// es el tono del ladrillo; cada ladrillo varia un poco para dar vida. Devuelve
// una CanvasTexture lista para repetir (wrap).
function texturaLadrillo(colorBase) {
  const cfg = CONFIG.texturas.ladrillo;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');

  // Fondo = mortero (junta).
  g.fillStyle = '#' + new THREE.Color(cfg.mortero).getHexString();
  g.fillRect(0, 0, S, S);

  const base = new THREE.Color(colorBase);
  const filas = cfg.filas, cols = cfg.columnas;
  const bh = S / filas;             // alto de ladrillo
  const bw = S / cols;              // ancho de ladrillo
  const junta = Math.max(1, bh * 0.12);

  for (let f = 0; f < filas; f++) {
    const offset = (f % 2) * (bw / 2);   // aparejo: filas alternas desplazadas
    for (let col = -1; col < cols; col++) {
      const x = col * bw + offset + junta / 2;
      const y = f * bh + junta / 2;
      // Variacion de tono por ladrillo.
      const v = (Math.random() - 0.5) * 0.18;
      const col2 = base.clone().offsetHSL(0, 0, v);
      g.fillStyle = '#' + col2.getHexString();
      g.fillRect(x, y, bw - junta, bh - junta);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// vertical hecho por shader, mas el "astro" del sol (disco + halo) como sprites.
// El color del degradado y la posicion del astro se actualizan con la hora
// desde posicionarSolPorHora().
function construirCielo() {
  // --- Domo de cielo ---
  // Esfera grande con normales hacia dentro (side: BackSide) para verla por dentro.
  const geo = new THREE.SphereGeometry(300, 32, 16);
  const cc = CONFIG.cielo;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,       // el cielo nunca tapa a la geometria
    fog: false,
    uniforms: {
      uCenit:     { value: new THREE.Color(cc.cenitDia) },
      uHorizonte: { value: new THREE.Color(cc.horizonteDia) }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uCenit;
      uniform vec3 uHorizonte;
      varying vec3 vWorldPos;
      void main() {
        // h = 0 en el horizonte, 1 en el cenit. Usamos la altura normalizada.
        float h = clamp(normalize(vWorldPos).y, 0.0, 1.0);
        // Curva suave para que el degradado no sea lineal (mas cielo arriba).
        float t = pow(h, 0.55);
        vec3 col = mix(uHorizonte, uCenit, t);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  cielo.domo = new THREE.Mesh(geo, mat);
  cielo.domo.name = 'cielo';
  cielo.domo.renderOrder = -1;   // el cielo se pinta primero, detras de todo
  scene.add(cielo.domo);

  // --- Astro del sol (disco + halo), como sprites que siempre miran a camara ---
  cielo.grupoSol = new THREE.Group();

  // Halo grande y tenue (da la sensacion de brillo/glow sin post-proceso).
  const haloMat = new THREE.SpriteMaterial({
    map: texturaRadial(0.0),
    color: cc.colorSolHalo,
    transparent: true,
    opacity: 0.0,                     // la hora ajusta la opacidad
    depthWrite: false,
    depthTest: true,                  // los edificios cercanos tapan el sol
    blending: THREE.AdditiveBlending, // se suma a la luz: efecto de brillo
    fog: false
  });
  cielo.halo = new THREE.Sprite(haloMat);
  cielo.halo.scale.setScalar(70);
  cielo.grupoSol.add(cielo.halo);

  // Disco del sol: nucleo brillante mas pequeno.
  const discoMat = new THREE.SpriteMaterial({
    map: texturaRadial(0.35),
    color: cc.colorSolDisco,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    fog: false
  });
  cielo.disco = new THREE.Sprite(discoMat);
  cielo.disco.scale.setScalar(22);
  cielo.grupoSol.add(cielo.disco);

  scene.add(cielo.grupoSol);
}

// Construye las montañas del valle de Aburra: cadenas a este y oeste, mas bajas
// hacia los extremos norte/sur, en varias capas con verdes mas oscuros al fondo.
// Picos como conos irregulares de pocos lados (baratos, se ven bien de lejos).
function construirMontanas() {
  const cfg = CONFIG.montanas;
  const grupo = new THREE.Group();
  grupo.name = 'montanas';

  cfg.capas.forEach((capa, ci) => {
    const mat = new THREE.MeshStandardMaterial({
      color: capa.color, roughness: 1, flatShading: true
    });
    // Repartir las cimas a lo largo del valle (eje z), en ambos lados (x +-).
    const n = capa.cimas;
    const paso = cfg.largoValle / (n - 1);
    const z0 = -cfg.largoValle / 2;

    [-1, 1].forEach(lado => {              // -1 = oeste, +1 = este
      for (let i = 0; i < n; i++) {
        const z = z0 + i * paso + (Math.random() - 0.5) * paso * 0.4;
        // La altura decae hacia los extremos norte/sur (forma de valle).
        const t = i / (n - 1);             // 0..1 a lo largo del valle
        const caida = 1 - cfg.caidaNorteSur * Math.pow(Math.abs(t - 0.5) * 2, 1.5);
        const h = capa.altura * caida * (0.75 + Math.random() * 0.5);
        if (h < 5) continue;
        // Radio del pico proporcional a su altura (montañas anchas).
        const radio = h * (0.7 + Math.random() * 0.4);
        const geo = new THREE.ConeGeometry(radio, h, 5 + Math.floor(Math.random() * 3), 1);
        const pico = new THREE.Mesh(geo, mat);
        // Distancia lateral con algo de variacion para que no esten en linea recta.
        const x = lado * (capa.distancia + (Math.random() - 0.5) * 30);
        pico.position.set(x, h / 2 - 6, z);   // un poco hundido para unir bases
        pico.rotation.y = Math.random() * Math.PI;
        pico.castShadow = false;             // lejos, no hace falta (barato)
        pico.receiveShadow = false;
        grupo.add(pico);
      }
    });
  });

  scene.add(grupo);
  return grupo;
}

function construirLuces() {
  // Luz ambiental (cielo/suelo) para que las caras a contraluz no queden
  // negras (p.ej. el follaje de los arboles al atardecer). Subida respecto al
  // valor inicial para que la vegetacion lea bien a cualquier hora.
  scene.add(new THREE.HemisphereLight(0xdce8f2, 0x9a8f7f, 1.5));

  // Sol: luz direccional calida de tarde, baja en el horizonte.
  sol = new THREE.DirectionalLight(0xffd9a0, 1.6);
  posicionarSolPorHora(sol, CONFIG.escena.horaInicial);
  sol.castShadow = true;
  // Sombras baratas: mapa pequeno y area ajustada a la manzana.
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.camera.near = 1;
  sol.shadow.camera.far = 200;
  sol.shadow.camera.left = -80;
  sol.shadow.camera.right = 80;
  sol.shadow.camera.top = 80;
  sol.shadow.camera.bottom = -80;
  sol.shadow.bias = -0.0005;
  scene.add(sol);
  scene.add(sol.target);
  scene.userData.sol = sol;
}

// Coloca el sol segun la hora del dia y ajusta color de luz, cielo y astro.
// hora en formato 24h (p.ej. 16.5 = 4:30 pm).
function posicionarSolPorHora(sol, hora) {
  // Mapear 6h..18h a un arco de este (amanecer) a oeste (atardecer).
  const t = THREE.MathUtils.clamp((hora - 6) / 12, 0, 1); // 0..1
  const angulo = t * Math.PI;                              // 0..PI
  const altura = Math.sin(angulo);                         // alto al mediodia
  // Direccion del sol (unitaria): la usamos para la luz Y para el astro.
  const dir = new THREE.Vector3(Math.cos(angulo), 0.12 + altura * 0.95, 0.42).normalize();
  sol.position.copy(dir).multiplyScalar(90);
  sol.position.y += 6;
  sol.target.position.set(0, 0, 0);

  // Color e intensidad: calido y bajo al amanecer/atardecer, blanco al mediodia.
  // 'calidez' = 1 en los extremos (6h, 18h), 0 al mediodia (12h).
  const calidez = 1 - altura;
  const colorSol = new THREE.Color().setRGB(
    1.0,
    0.80 + 0.20 * altura,     // menos verde al atardecer
    0.55 + 0.45 * altura      // menos azul -> mas naranja al atardecer
  );
  sol.color.copy(colorSol);
  sol.intensity = 1.1 + 1.9 * altura;   // mas tenue cuando el sol esta bajo

  // --- Cielo con degradado: interpolar dia <-> tarde segun la calidez ---
  if (cielo.domo) {
    const cc = CONFIG.cielo;
    const cenit = new THREE.Color(cc.cenitDia).lerp(new THREE.Color(cc.cenitTarde), calidez);
    const horiz = new THREE.Color(cc.horizonteDia).lerp(new THREE.Color(cc.horizonteTarde), calidez);
    cielo.domo.material.uniforms.uCenit.value.copy(cenit);
    cielo.domo.material.uniforms.uHorizonte.value.copy(horiz);
    // La niebla toma el color del horizonte para que todo "case" en la lejania.
    if (scene.fog) scene.fog.color.copy(horiz);
  }

  // --- Astro del sol (disco + halo): colocarlo en el cielo en esa direccion ---
  if (cielo.grupoSol) {
    cielo.grupoSol.position.copy(dir).multiplyScalar(260);
    // El halo brilla mas cuando el sol esta bajo (atardecer calido).
    if (cielo.halo) cielo.halo.material.opacity = 0.35 + 0.45 * calidez;
    // El disco se agranda un poco al atardecer (efecto atmosferico).
    if (cielo.disco) cielo.disco.scale.setScalar(22 + 10 * calidez);
  }

  // --- Ventanas: reflejo calido del sol al atardecer ---
  actualizarVentanas(calidez);
}

// Textura PROCEDURAL de manchas suaves: ruido de valor sobre un color base,
// con variacion hacia 'colorVar'. Util para suelo, para que no se vea liso.
function texturaManchas(colorBase, colorVar, celdas = 8) {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const a = new THREE.Color(colorBase), b = new THREE.Color(colorVar);
  const paso = S / celdas;
  // Rejilla de celdas con color interpolado aleatorio + desenfoque por solape.
  for (let y = 0; y < celdas; y++) {
    for (let x = 0; x < celdas; x++) {
      const t = Math.random();
      const col = a.clone().lerp(b, t);
      g.fillStyle = '#' + col.getHexString();
      g.fillRect(x * paso - 1, y * paso - 1, paso + 2, paso + 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function construirSuelo() {
  // Suelo base grande (tierra/relleno urbano) bajo todo, con textura de manchas.
  const ts = CONFIG.texturas.suelo;
  const tex = texturaManchas(ts.base, ts.variacion, 10);
  tex.repeat.set(12, 12);
  const geo = new THREE.PlaneGeometry(300, 300);
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 1 });
  const piso = new THREE.Mesh(geo, mat);
  piso.rotation.x = -Math.PI / 2;
  piso.position.y = -0.02;
  piso.receiveShadow = true;
  scene.add(piso);
}

// --- Sombras de contacto (oclusion ambiental falsa) ---------------
// Mancha oscura y difusa a ras de suelo bajo cada objeto. "Ancla" los
// edificios y arboles al piso y da sensacion de profundidad, muy barato
// (un plano con textura radial, sin coste de sombra real). Clave en el
// estilo maqueta/low-poly.
let _texSombra = null;
function texturaSombraContacto() {
  if (_texSombra) return _texSombra;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0.0, 'rgba(0,0,0,0.55)');   // centro mas oscuro
  grad.addColorStop(0.6, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1.0, 'rgba(0,0,0,0)');      // borde transparente
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  _texSombra = new THREE.CanvasTexture(c);
  _texSombra.colorSpace = THREE.SRGBColorSpace;
  return _texSombra;
}

// Crea una mancha de sombra de contacto. radioX/radioZ en metros.
// altura: a que altura flota (por defecto justo sobre el suelo).
function sombraContacto(x, z, radioX, radioZ = radioX, altura = 0.03) {
  const mat = new THREE.MeshBasicMaterial({
    map: texturaSombraContacto(),
    transparent: true,
    depthWrite: false,          // no interfiere con el z-buffer
    opacity: 0.9,
    fog: true
  });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(radioX * 2, radioZ * 2), mat);
  s.rotation.x = -Math.PI / 2;
  s.position.set(x, altura, z);
  s.renderOrder = 1;            // se pinta despues del suelo
  scene.add(s);
  return s;
}

// Textura PROCEDURAL de adoquin: rejilla de piezas rectangulares con juntas.
// Se deja en gris claro (casi blanco) y se tiñe con material.color segun estado.
function texturaAdoquin() {
  const cfg = CONFIG.texturas.anden;
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  // Fondo = junta.
  g.fillStyle = '#' + new THREE.Color(cfg.junta).getHexString();
  g.fillRect(0, 0, S, S);
  const base = new THREE.Color(cfg.base);
  const filas = 6, cols = 6;
  const bh = S / filas, bw = S / cols, junta = 3;
  for (let f = 0; f < filas; f++) {
    const offset = (f % 2) * (bw / 2);   // aparejo desplazado
    for (let col = -1; col < cols; col++) {
      const x = col * bw + offset + junta / 2;
      const y = f * bh + junta / 2;
      const v = (Math.random() - 0.5) * 0.10;
      g.fillStyle = '#' + base.clone().offsetHSL(0, 0, v).getHexString();
      g.fillRect(x, y, bw - junta, bh - junta);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function construirAvenidaYAndenes() {
  const av = manzana.avenida;
  const an = manzana.andenes;

  // Calzada de asfalto (oscura).
  const asfalto = new THREE.Mesh(
    new THREE.PlaneGeometry(av.ancho, av.largo),
    new THREE.MeshStandardMaterial({ color: CONFIG.colores.asfalto, roughness: 1 })
  );
  asfalto.rotation.x = -Math.PI / 2;
  asfalto.position.set(0, 0.01, 0);
  asfalto.receiveShadow = true;
  asfalto.name = 'asfalto';
  asfalto.userData.tipoTermico = 'asfalto';  // no cambia entre estados
  scene.add(asfalto);
  refs.termicas.push(asfalto);

  // Linea central discontinua (detalle barato para dar escala).
  const lineaMat = new THREE.MeshStandardMaterial({ color: 0xd9c98a, roughness: 1 });
  for (let z = -av.largo / 2 + 3; z < av.largo / 2; z += 8) {
    const linea = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 3), lineaMat);
    linea.rotation.x = -Math.PI / 2;
    linea.position.set(0, 0.02, z);
    scene.add(linea);
  }

  // Andenes (aceras) a cada lado, ligeramente elevados, con textura de adoquin.
  // Guardamos cada uno en refs.andenes para cambiar su color entre estados.
  const offsetX = av.ancho / 2 + an.ancho / 2;
  const texAdoquin = texturaAdoquin();
  [-offsetX, offsetX].forEach(x => {
    const tex = texAdoquin.clone();
    tex.needsUpdate = true;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, Math.round(an.ancho / 4)), Math.max(1, Math.round(an.largo / 4)));
    const anden = new THREE.Mesh(
      new THREE.BoxGeometry(an.ancho, 0.18, an.largo),
      new THREE.MeshStandardMaterial({ map: tex, color: CONFIG.colores.andenOscuro, roughness: 1 })
    );
    anden.position.set(x, 0.09, 0);
    anden.receiveShadow = true;
    anden.name = 'anden';
    anden.userData.tipoTermico = 'anden';  // temperatura segun estado
    scene.add(anden);
    refs.andenes.push(anden);
    refs.termicas.push(anden);
  });
}

// Construye los edificios como cajas por codigo, con fachadas de ventanas
// (rejilla en las 4 caras + puertas en planta baja, con instancing) y una
// cubierta propia encima. Version "estilo maqueta" sin modelos externos.
// (Los edificios .glb quedaron en pausa; respaldo en _guardado-glb-edificios/.)
function construirEdificios() {
  const PISO = 3; // metros por piso
  // Colores de ladrillo por edificio (se reparten). Tonos Medellin.
  const coloresLadrillo = CONFIG.texturas.ladrillo.colores;
  // Cache de texturas de ladrillo por color (no regenerar por edificio).
  const texCache = new Map();

  // Acumuladores de matrices para VENTANAS y PUERTAS de todos los edificios.
  // Se instancian una sola vez al final (pocas draw calls).
  const matricesVentana = [];
  const matricesPuerta = [];

  manzana.edificios.forEach((e, i) => {
    const altura = e.pisos * PISO;
    const geo = new THREE.BoxGeometry(e.ancho, altura, e.fondo);
    // Textura de ladrillo (cacheada por color).
    const colL = coloresLadrillo[i % coloresLadrillo.length];
    if (!texCache.has(colL)) texCache.set(colL, texturaLadrillo(colL));
    const texBase = texCache.get(colL);
    // Clonar la textura para ajustar la repeticion a este edificio (una fila
    // de ladrillos ~ cada 2.5 m, columnas ~ cada 3 m).
    const tex = texBase.clone();
    tex.needsUpdate = true;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(Math.max(1, Math.round(e.ancho / 6)), Math.max(1, Math.round(altura / 6)));
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 });
    const edificio = new THREE.Mesh(geo, mat);
    edificio.position.set(e.x, altura / 2, e.z);
    edificio.castShadow = true;
    edificio.receiveShadow = true;
    edificio.name = 'edificio';
    // Datos para el modo termico: pared tibia con gradiente vertical.
    edificio.userData.termico = {
      temp: CONFIG.temperaturas.paredEdificio,
      gradiente: 6, alturaMin: 0, alturaMax: altura,
      colorReal: colL   // color de ladrillo (para el fundido de la transicion)
    };
    scene.add(edificio);

    // Sombra de contacto bajo el edificio (un poco mas grande que su base).
    sombraContacto(e.x, e.z, e.ancho / 2 + 1.2, e.fondo / 2 + 1.2, 0.04);

    // Ventanas y puertas de este edificio -> se acumulan en los arreglos.
    // Ventanas y puertas de este edificio -> se acumulan en los arreglos.
    repartirAberturas(e, altura, matricesVentana, matricesPuerta);

    // Cubierta (losa superior) como objeto aparte, con material PROPIO
    // (no compartido) para poder cambiar su color de forma individual.
    const esOscura = (i % 2 === 0); // mitad planas oscuras, mitad lamina
    const cub = new THREE.Mesh(
      new THREE.BoxGeometry(e.ancho + 0.2, 0.3, e.fondo + 0.2),
      new THREE.MeshStandardMaterial({
        color: esOscura ? CONFIG.colores.cubiertaOscura : CONFIG.colores.cubiertaLamina,
        roughness: 0.85,
        metalness: esOscura ? 0.0 : 0.3
      })
    );
    cub.position.set(e.x, altura + 0.15, e.z);
    cub.castShadow = true;
    cub.receiveShadow = true;
    cub.name = 'cubierta';
    cub.userData.tipoTermico = 'cubierta';  // temperatura segun estado
    scene.add(cub);
    refs.cubiertas.push({ mesh: cub, esOscura });
    refs.termicas.push(cub);
  });

  // Crear los InstancedMesh de ventanas y puertas con lo acumulado.
  crearVentanasInstanciadas(matricesVentana);
  crearPuertasInstanciadas(matricesPuerta);
}

// Calcula las posiciones de ventanas (rejilla en cada una de las 4 caras) y
// puertas (planta baja) de un edificio.
function repartirAberturas(e, altura, outVentanas, outPuertas) {
  const f = CONFIG.fachadas;
  const PISO = f.alturaPiso;
  const pisos = Math.max(1, Math.round(altura / PISO));

  // Caras: +Z, -Z (ancho = e.ancho) y +X, -X (ancho = e.fondo).
  const caras = [
    { nx: 0,  nz: 1,  anchoCara: e.ancho, ejeX: 'x', mitadProf: e.fondo / 2 },
    { nx: 0,  nz: -1, anchoCara: e.ancho, ejeX: 'x', mitadProf: e.fondo / 2 },
    { nx: 1,  nz: 0,  anchoCara: e.fondo, ejeX: 'z', mitadProf: e.ancho / 2 },
    { nx: -1, nz: 0,  anchoCara: e.fondo, ejeX: 'z', mitadProf: e.ancho / 2 }
  ];

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();

  caras.forEach(cara => {
    const util = cara.anchoCara - 2 * f.margenBorde;
    const cols = Math.max(1, Math.floor(util / f.separacionX));
    const paso = util / cols;
    const inicio = -util / 2 + paso / 2;

    const dir = new THREE.Vector3(cara.nx, 0, cara.nz);
    q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);

    // Una fila de ventanas por piso, desde el piso 1 (planta baja = puerta).
    for (let piso = 1; piso < pisos; piso++) {
      const y = piso * PISO + PISO / 2;
      if (y + f.ventanaAlto / 2 > altura - 0.3) continue;
      for (let c = 0; c < cols; c++) {
        const h = inicio + c * paso;
        const px = e.x + (cara.ejeX === 'x' ? h : 0) + cara.nx * (cara.mitadProf + 0.03);
        const pz = e.z + (cara.ejeX === 'z' ? h : 0) + cara.nz * (cara.mitadProf + 0.03);
        m.compose(new THREE.Vector3(px, y, pz), q, new THREE.Vector3(f.ventanaAncho, f.ventanaAlto, 1));
        outVentanas.push(m.clone());
      }
    }

    // Puerta/vitrina en la planta baja: 1 o 2 por cara segun el ancho.
    const puertas = cols >= 3 ? 2 : 1;
    for (let d = 0; d < puertas; d++) {
      const frac = puertas === 1 ? 0 : (d === 0 ? -0.25 : 0.25);
      const h = frac * util;
      const px = e.x + (cara.ejeX === 'x' ? h : 0) + cara.nx * (cara.mitadProf + 0.03);
      const pz = e.z + (cara.ejeX === 'z' ? h : 0) + cara.nz * (cara.mitadProf + 0.03);
      m.compose(new THREE.Vector3(px, 1.3, pz), q, new THREE.Vector3(1.6, 2.6, 1));
      outPuertas.push(m.clone());
    }
  });
}

// InstancedMesh global de ventanas. El vidrio refleja el sol al atardecer.
let _ventanasMesh = null;
function crearVentanasInstanciadas(matrices) {
  if (matrices.length === 0) return;
  const f = CONFIG.fachadas;
  const mat = new THREE.MeshStandardMaterial({
    color: f.colorVentana,
    roughness: 0.12,      // muy liso = aspecto de vidrio
    metalness: 0.6,       // algo metalico para "atrapar" luz como un reflejo
    emissive: new THREE.Color(f.colorVentana),
    emissiveIntensity: 0.15
  });
  const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, matrices.length);
  matrices.forEach((mm, i) => inst.setMatrixAt(i, mm));
  inst.instanceMatrix.needsUpdate = true;
  inst.name = 'ventanas';
  scene.add(inst);
  _ventanasMesh = inst;
}

// InstancedMesh global de puertas/vitrinas de planta baja.
function crearPuertasInstanciadas(matrices) {
  if (matrices.length === 0) return;
  const f = CONFIG.fachadas;
  const mat = new THREE.MeshStandardMaterial({ color: f.colorPuerta, roughness: 0.6, metalness: 0.1 });
  const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, matrices.length);
  matrices.forEach((mm, i) => inst.setMatrixAt(i, mm));
  inst.instanceMatrix.needsUpdate = true;
  inst.name = 'puertas';
  scene.add(inst);
}



function actualizarVentanas(calidez) {
  if (!_ventanasMesh) return;
  const f = CONFIG.fachadas;
  const azul = new THREE.Color(f.colorVentana);
  const dorado = new THREE.Color(f.colorVentanaSol);
  const col = azul.clone().lerp(dorado, calidez);
  _ventanasMesh.material.color.copy(col);
  _ventanasMesh.material.emissive.copy(col);
  _ventanasMesh.material.emissiveIntensity = 0.12 + 0.5 * calidez;
}

// -------------------------------------------------------------
//  ARBOLES con modelos .glb (Kenney Nature Kit) + INSTANCING
// -------------------------------------------------------------
// Cada tipo de arbol (tree_detailed, tree_oak, tree_fat) tiene una o varias
// mallas (tronco, copa...). Para rendimiento usamos InstancedMesh: una por
// cada (tipo, malla). Los arboles se reparten al azar entre los tipos, con
// variacion de tamano y giro. El "crecimiento" animado se hace reescalando
// las matrices de instancia (igual que antes).

// Plantillas precargadas por tipo: { mallas:[{geo,mat}], escalaBase }.
const plantillasArbol = new Map();

// Devuelve las posiciones de 'candidatas' que estan al menos 'minDist' metros
// lejos de TODAS las de 'existentes'. Evita traslapar arboles de la solucion
// con los que ya hay en "Hoy".
function filtrarPosicionesLejos(candidatas, existentes, minDist) {
  const min2 = minDist * minDist;
  return candidatas.filter(c =>
    !existentes.some(e => {
      const dx = c.x - e.x, dz = c.z - e.z;
      return (dx * dx + dz * dz) < min2;
    })
  );
}

// Carga los .glb de arboles Y de vegetacion extra (una vez), en el Map
// compartido plantillasArbol (indexado por nombre de archivo sin extension).
async function precargarNaturaleza() {
  const cfg = CONFIG.arboles;
  const veg = CONFIG.vegetacion;
  // Reunir todos los tipos a cargar (arboles + arbustos + flores + pasto), unicos.
  const todos = [...new Set([
    ...cfg.tipos,
    ...veg.arbustos.tipos,
    ...veg.flores.tipos,
    ...veg.pasto.tipos
  ])];
  const loader = new GLTFLoader();
  await Promise.all(todos.map(tipo => new Promise((resolve) => {
    loader.load(veg.carpeta + tipo + '.glb', (gltf) => {
      const root = gltf.scene;
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      const alto = (box.max.y - box.min.y) || 1;
      const yMin = box.min.y;
      const mallas = [];
      root.traverse(o => {
        if (o.isMesh) {
          const geo = o.geometry.clone();
          geo.applyMatrix4(o.matrixWorld);
          geo.translate(0, -yMin, 0);    // base en y=0
          const mat = o.material.clone();
          mat.roughness = 1.0;
          mallas.push({ geo, mat });
        }
      });
      // Guardamos el alto NATIVO (1 unidad de modelo) para escalar luego.
      plantillasArbol.set(tipo, { mallas, altoNativo: alto });
      resolve();
    }, undefined, () => { plantillasArbol.set(tipo, null); resolve(); });
  })));
}

// Construye un grupo de arboles en las posiciones dadas, repartidos al azar
// entre los tipos cargados, con variacion de tamano y giro. Devuelve el grupo.
function construirArboles(posiciones) {
  const grupo = new THREE.Group();
  const n = posiciones.length;
  if (n === 0) return grupo;

  const cfg = CONFIG.arboles;
  // Lista PONDERADA para elegir tipo (con duplicados = mas peso).
  const listaPeso = cfg.tipos.filter(t => plantillasArbol.get(t));
  // Tipos UNICOS realmente cargados (para crear un InstancedMesh por tipo).
  const tiposUnicos = [...new Set(listaPeso)];

  // Respaldo: si ningun .glb cargo, usar arboles simples por codigo.
  if (tiposUnicos.length === 0) return construirArbolesRespaldo(posiciones, grupo);

  // Asignar a cada arbol: un tipo al azar (ponderado), tamano y giro.
  const arboles = posiciones.map(p => {
    const tipo = listaPeso[Math.floor(Math.random() * listaPeso.length)];
    const varia = 1 + (Math.random() * 2 - 1) * cfg.variacionAltura;
    return { p, tipo, varia, giro: Math.random() * Math.PI * 2 };
  });

  // Por cada tipo UNICO, crear un InstancedMesh por cada una de sus mallas,
  // dimensionado al numero de arboles de ese tipo.
  const porTipo = new Map();
  tiposUnicos.forEach(tipo => {
    const plantilla = plantillasArbol.get(tipo);
    const cuantos = arboles.filter(a => a.tipo === tipo).length;
    if (cuantos === 0) return;
    const instMallas = plantilla.mallas.map(({ geo, mat }) => {
      const im = new THREE.InstancedMesh(geo, mat, cuantos);
      im.castShadow = true;
      im.receiveShadow = true;
      grupo.add(im);
      return im;
    });
    const escalaBase = cfg.alturaBase / plantilla.altoNativo;
    porTipo.set(tipo, { instMallas, escalaBase, cursor: 0 });
  });

  // Sombra de contacto por arbol (dentro del grupo, para ocultarse con el).
  const sombras = [];
  arboles.forEach(a => {
    const s = sombraContacto(a.p.x, a.p.z, 2.4, 2.4, 0.05);
    scene.remove(s);
    grupo.add(s);
    sombras.push(s);
    // Asignar a este arbol su "ranura" (indice de instancia) dentro de su tipo.
    const grp = porTipo.get(a.tipo);
    a.ranura = grp.cursor++;
    a.instMallas = grp.instMallas;
    a.escalaBase = grp.escalaBase;
  });

  grupo.userData.arbol = { arboles, sombras };
  escalarArboles(grupo, 1);   // colocar a tamano pleno por defecto
  return grupo;
}

// -------------------------------------------------------------
//  VEGETACION EXTRA de la solucion (arbustos, flores, pasto)
// -------------------------------------------------------------
// Coloca arbustos y flores alrededor de cada arbol de la solucion, y matas de
// pasto repartidas por los andenes. Devuelve un grupo con la MISMA estructura
// que los arboles (userData.arbol), para que crezca/aparezca en la transicion
// con escalarArboles(). No lleva sombras de contacto (son props bajos).
function construirVegetacionExtra(posArboles) {
  const grupo = new THREE.Group();
  const veg = CONFIG.vegetacion;
  const items = [];   // { p, tipo, varia, giro, alturaBase }

  // Arbustos alrededor de cada arbol.
  posArboles.forEach(pa => {
    for (let k = 0; k < veg.arbustos.porArbol; k++) {
      const ang = Math.random() * Math.PI * 2;
      const r = veg.arbustos.radio * (0.6 + Math.random() * 0.5);
      items.push(itemAzar(
        pa.x + Math.cos(ang) * r, pa.z + Math.sin(ang) * r,
        veg.arbustos.tipos, veg.arbustos.alturaBase, 0.3));
    }
  });

  // Flores alrededor de cada arbol (mas cerca del tronco que los arbustos).
  posArboles.forEach(pa => {
    for (let k = 0; k < veg.flores.porArbol; k++) {
      const ang = Math.random() * Math.PI * 2;
      const r = 1.0 + Math.random() * 1.6;
      items.push(itemAzar(
        pa.x + Math.cos(ang) * r, pa.z + Math.sin(ang) * r,
        veg.flores.tipos, veg.flores.alturaBase, 0.25));
    }
  });

  // Pasto repartido a lo largo de los dos andenes (x ~ +-10), en z aleatorio.
  const av = manzana.avenida;
  for (let k = 0; k < veg.pasto.cantidad; k++) {
    const lado = Math.random() < 0.5 ? -1 : 1;
    const x = lado * (9 + Math.random() * 2.5);          // dentro del anden
    const z = (Math.random() - 0.5) * (av.largo * 0.8);
    items.push(itemAzar(x, z, veg.pasto.tipos, veg.pasto.alturaBase, 0.3));
  }

  // Instanciar todos los items por tipo (igual esquema que los arboles).
  const usados = [...new Set(items.map(it => it.tipo))].filter(t => plantillasArbol.get(t));
  const porTipo = new Map();
  usados.forEach(tipo => {
    const plantilla = plantillasArbol.get(tipo);
    const cuantos = items.filter(it => it.tipo === tipo).length;
    if (cuantos === 0 || !plantilla) return;
    const instMallas = plantilla.mallas.map(({ geo, mat }) => {
      const im = new THREE.InstancedMesh(geo, mat, cuantos);
      im.castShadow = false;       // props bajos: sin sombra proyectada (barato)
      im.receiveShadow = true;
      grupo.add(im);
      return im;
    });
    porTipo.set(tipo, { instMallas, cursor: 0 });
  });

  // Asignar ranura a cada item y preparar la estructura que usa escalarArboles.
  const arboles = [];
  items.forEach(it => {
    const grp = porTipo.get(it.tipo);
    if (!grp) return;   // su tipo no cargo
    arboles.push({
      p: { x: it.x, z: it.z },
      varia: it.varia,
      giro: it.giro,
      ranura: grp.cursor++,
      instMallas: grp.instMallas,
      escalaBase: it.alturaBase / plantillasArbol.get(it.tipo).altoNativo
    });
  });

  grupo.userData.arbol = { arboles, sombras: [] };

  // Franja de cesped continua bajo cada hilera de arboles (corredor verde).
  const fr = veg.franja;
  const largo = manzana.avenida.largo - fr.margenLargo * 2;
  const franjas = [];
  [-fr.centroX, fr.centroX].forEach(cx => {
    const mat = new THREE.MeshStandardMaterial({
      color: fr.color, roughness: 1, transparent: true, opacity: 1
    });
    const plano = new THREE.Mesh(new THREE.PlaneGeometry(fr.ancho, largo), mat);
    plano.rotation.x = -Math.PI / 2;
    plano.position.set(cx, 0.19, 0);   // justo sobre la cara superior del anden (0.18)
    plano.receiveShadow = true;
    grupo.add(plano);
    franjas.push(plano);
  });
  grupo.userData.franjas = franjas;

  escalarArboles(grupo, 1);
  return grupo;
}

// Crea un "item" de vegetacion en (x,z) eligiendo tipo al azar de 'tipos', con
// un tamano objetivo 'alturaBase' y +-variacion.
function itemAzar(x, z, tipos, alturaBase, variacion) {
  const tipo = tipos[Math.floor(Math.random() * tipos.length)];
  const varia = 1 + (Math.random() * 2 - 1) * variacion;
  return { x, z, tipo, varia, giro: Math.random() * Math.PI * 2, alturaBase };
}

// -------------------------------------------------------------
//  VEHICULOS .glb (quietos en la calzada) + HUMO de exhostos (solo Hoy)
// -------------------------------------------------------------
async function construirVehiculos() {
  const cfg = CONFIG.vehiculos;
  const defs = (manzana.vehiculos && manzana.vehiculos.posiciones) || [];
  if (defs.length === 0) return;

  // Textura compartida (colormap del Car Kit).
  const textura = await new Promise((resolve) => {
    new THREE.TextureLoader().load(cfg.carpeta + cfg.textura, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; resolve(t);
    }, undefined, () => resolve(null));
  });

  // Cargar (y cachear) los modelos unicos usados.
  const tipos = [...new Set(defs.map(d => d.tipo))];
  const loader = new GLTFLoader();
  const modelos = new Map();
  await Promise.all(tipos.map(tipo => new Promise((resolve) => {
    loader.load(cfg.carpeta + tipo + '.glb', (gltf) => {
      modelos.set(tipo, gltf.scene); resolve();
    }, undefined, () => { modelos.set(tipo, null); resolve(); });
  })));

  const grupoVeh = new THREE.Group();
  const grupoHumo = new THREE.Group();
  const emisores = [];   // puntos (x,y,z) de donde sale humo (tubos de escape)

  defs.forEach(d => {
    const plantilla = modelos.get(d.tipo);
    if (!plantilla) return;
    const v = plantilla.clone(true);

    // Textura + sombras en todas las mallas.
    v.traverse(o => {
      if (o.isMesh) {
        o.castShadow = true; o.receiveShadow = true;
        o.material = o.material.clone();
        if (textura) o.material.map = textura;
        o.material.needsUpdate = true;
      }
    });

    // El frente del modelo mira a +Z. En el carril '-z' se gira 180 grados.
    const giro = (d.carril === '-z') ? Math.PI : 0;
    v.rotation.y = giro;
    v.updateMatrixWorld(true);

    // Escalar al largo real objetivo (medido sobre el eje Z, el largo del coche).
    // Un factor por tipo permite que los camiones (delivery) sean mas grandes.
    const box = new THREE.Box3().setFromObject(v);
    const size = new THREE.Vector3(); box.getSize(size);
    const largo = Math.max(size.z, size.x);   // tras girar, el largo puede ir en x o z
    const factorTipo = (cfg.escalaPorTipo && cfg.escalaPorTipo[d.tipo]) || 1;
    const esc = (cfg.largoObjetivo * factorTipo) / (largo || 1);
    v.scale.setScalar(esc);

    // Posicionar: carril (x) segun sentido, z segun dato, apoyado en el suelo.
    v.updateMatrixWorld(true);
    const box2 = new THREE.Box3().setFromObject(v);
    const x = (d.carril === '-z' ? -1 : 1) * cfg.carrilX;
    v.position.set(x, -box2.min.y, d.z);
    v.name = 'vehiculo';
    grupoVeh.add(v);

    // Punto emisor de humo: en la trasera del coche (lado opuesto al frente).
    // Frente mira a +Z (carril +z) o -Z (carril -z, girado). La trasera es
    // el extremo contrario, un poco por encima del suelo.
    const largoFinal = cfg.largoObjetivo;
    const traseraZ = d.z + (d.carril === '-z' ? +1 : -1) * (largoFinal / 2);
    emisores.push(new THREE.Vector3(x + 0.4, 0.4, traseraZ));
  });

  scene.add(grupoVeh);
  grupoVeh.userData.termico = { temp: CONFIG.temperaturas.vehiculo };
  refs.vehiculos = grupoVeh;

  // Humo de exhostos (solo visible en 'hoy').
  refs.humo = construirHumo(emisores);
  grupoHumo.add(refs.humo);
  scene.add(grupoHumo);
}

// Sistema de particulas de humo: puntos grises que suben desde cada emisor y
// se reinician al llegar arriba. Usa THREE.Points (barato). Solo visible en Hoy.
function construirHumo(emisores) {
  const h = CONFIG.vehiculos.humo;
  const porE = h.porVehiculo;
  const total = emisores.length * porE;
  if (total === 0) return new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial());

  const posiciones = new Float32Array(total * 3);
  const datos = [];   // { base:Vector3, fase:0..1, velocidad } por particula

  let i = 0;
  emisores.forEach(base => {
    for (let k = 0; k < porE; k++) {
      const fase = Math.random();                 // progreso inicial escalonado
      datos.push({ base, fase, vel: h.velocidad * (0.7 + Math.random() * 0.6) });
      posiciones[i * 3] = base.x;
      posiciones[i * 3 + 1] = base.y;
      posiciones[i * 3 + 2] = base.z;
      i++;
    }
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posiciones, 3));

  const mat = new THREE.PointsMaterial({
    color: h.color,
    size: h.tamano,
    map: texturaRadial(0.0),    // puntito suave (parece humo, no cuadro duro)
    transparent: true,
    opacity: 0.6,
    depthWrite: false,
    sizeAttenuation: true
  });

  const puntos = new THREE.Points(geo, mat);
  puntos.name = 'humo';
  puntos.userData.humo = { datos, altura: h.altura };
  return puntos;
}

// Anima el humo (llamado desde el loop, solo cuando esta visible). Cada
// particula sube; al llegar a 'altura' reinicia abajo (bucle continuo).
function actualizarHumo(dt) {
  if (!refs.humo || !refs.humo.visible) return;
  const info = refs.humo.userData.humo;
  if (!info) return;
  const pos = refs.humo.geometry.attributes.position;
  const alt = info.altura;
  info.datos.forEach((p, idx) => {
    p.fase += (p.vel * dt) / alt;
    if (p.fase > 1) p.fase -= 1;
    const subida = p.fase * alt;
    // Pequeno bamboleo lateral que crece con la altura (humo que se dispersa).
    const disp = p.fase * 0.5;
    pos.array[idx * 3]     = p.base.x + Math.sin(p.fase * 6.28 + idx) * disp;
    pos.array[idx * 3 + 1] = p.base.y + subida;
    pos.array[idx * 3 + 2] = p.base.z + Math.cos(p.fase * 6.28 + idx) * disp;
  });
  pos.needsUpdate = true;
}

// -------------------------------------------------------------
//  PUNTOS DE INTERES (carteles informativos de la solucion)
// -------------------------------------------------------------
// Cada punto es un pin flotante (sprite billboard) con el TITULO siempre
// visible. Al mirarlo (paso 2), se despliega el panel con los detalles.
// Solo visibles en estado 'solucion'.
function construirPuntosInteres() {
  const grupo = new THREE.Group();
  (CONFIG.puntosInteres || []).forEach(pi => {
    const sprite = crearPinTitulo(pi);
    sprite.position.set(pi.pos[0], pi.pos[1], pi.pos[2]);
    sprite.userData.pi = pi;          // datos para el panel de detalle
    grupo.add(sprite);
  });
  grupo.visible = false;              // solo en 'solucion' + vista aerea
  scene.add(grupo);
  refs.puntosInteres = grupo;

  // Panel de detalle (un plano con textura canvas) que aparece al mirar un pin.
  crearPanelDetalle();
}

// Crea el plano del panel de detalle (oculto por defecto). Reutiliza un canvas
// que se redibuja con los datos del pin mirado.
const panelDet = { canvas: null, ctx: null, textura: null, malla: null, idActual: null };
function crearPanelDetalle() {
  const W = 680, H = 360;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  panelDet.canvas = canvas;
  panelDet.ctx = canvas.getContext('2d');
  panelDet.textura = new THREE.CanvasTexture(canvas);
  panelDet.textura.colorSpace = THREE.SRGBColorSpace;
  const ratio = H / W;
  const ancho3D = 18;                 // metros (grande, legible desde el mirador)
  const mat = new THREE.MeshBasicMaterial({
    map: panelDet.textura, transparent: true, depthTest: false, depthWrite: false
  });
  panelDet.malla = new THREE.Mesh(new THREE.PlaneGeometry(ancho3D, ancho3D * ratio), mat);
  panelDet.malla.renderOrder = 10;    // sobre todo lo demas
  panelDet.malla.visible = false;
  scene.add(panelDet.malla);
}

// Dibuja el panel de detalle con los datos de un punto de interes.
function dibujarPanelDetalle(pi) {
  const ctx = panelDet.ctx, W = panelDet.canvas.width, H = panelDet.canvas.height;
  const col = '#' + new THREE.Color(pi.color).getHexString();
  ctx.clearRect(0, 0, W, H);
  // Fondo.
  ctx.fillStyle = 'rgba(16, 32, 44, 0.95)';
  redondeado(ctx, 6, 6, W - 12, H - 12, 18);
  ctx.fill();
  // Barra de acento con el color del punto.
  ctx.fillStyle = col;
  redondeado(ctx, 6, 6, W - 12, 56, 18);
  ctx.fill();
  // Titulo.
  ctx.fillStyle = '#0c2330';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(pi.titulo, 28, 36);
  // Lineas de detalle.
  let y = 96;
  ctx.font = '20px system-ui, sans-serif';
  pi.detalle.forEach(linea => {
    ctx.fillStyle = col;
    ctx.fillText('•', 28, y);
    ctx.fillStyle = '#e6edf2';
    ctx.fillText(linea, 52, y);
    y += 40;
  });
  // Nota de valores ilustrativos.
  ctx.fillStyle = '#ffb35c';
  ctx.font = 'italic 15px system-ui, sans-serif';
  ctx.fillText('Valores ILUSTRATIVOS / estimados.', 28, H - 28);
  panelDet.textura.needsUpdate = true;
}

// Dibuja el pin: un globo/gota de ubicacion con el color del punto y una
// etiqueta con el titulo debajo. Devuelve un Sprite (siempre mira a camara).
function crearPinTitulo(pi) {
  const W = 420, H = 200;   // mas ancho para que quepan titulos largos
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');

  const colHex = '#' + new THREE.Color(pi.color).getHexString();

  // --- Pin (gota) en la parte superior ---
  const cx = W / 2, cy = 56, r = 30;
  g.fillStyle = colHex;
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = 4;
  g.beginPath();
  // Circulo + punta hacia abajo (forma de marcador de mapa).
  g.arc(cx, cy, r, Math.PI * 0.15, Math.PI * 0.85, true);
  g.lineTo(cx, cy + r + 22);
  g.closePath();
  g.fill(); g.stroke();
  // Punto blanco central del pin.
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath(); g.arc(cx, cy, 11, 0, Math.PI * 2); g.fill();

  // --- Etiqueta de titulo (caja redondeada) debajo ---
  // Ajustar el tamano de fuente para que el titulo quepa en el ancho.
  let fs = 26;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  do {
    g.font = `bold ${fs}px system-ui, sans-serif`;
    if (g.measureText(pi.titulo).width <= W - 40) break;
    fs -= 1;
  } while (fs > 14);
  const tw = g.measureText(pi.titulo).width;
  const bw = Math.min(W - 6, tw + 36), bh = 44;
  const bx = (W - bw) / 2, by = H - bh - 8;
  g.fillStyle = 'rgba(16, 32, 44, 0.92)';
  redondeado(g, bx, by, bw, bh, 12);
  g.fill();
  g.fillStyle = '#ffffff';
  g.fillText(pi.titulo, W / 2, by + bh / 2 + 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex, transparent: true, depthTest: true, depthWrite: false
  });
  const sprite = new THREE.Sprite(mat);
  // Escala en metros: ~5 m de alto, proporcion W/H.
  const alto = 5;
  sprite.scale.set(alto * (W / H), alto, 1);
  return sprite;
}

// -------------------------------------------------------------
//  MOBILIARIO URBANO (postes de luz, bancas, semaforos)
// -------------------------------------------------------------
function construirMobiliario() {
  const cfg = CONFIG.mobiliario;
  const grupo = new THREE.Group();
  grupo.name = 'mobiliario';
  const largo = manzana.avenida.largo;

  // --- Postes de luz, repartidos a lo largo de cada acera ---
  const np = cfg.postes.cantidadPorLado;
  for (let lado = -1; lado <= 1; lado += 2) {
    for (let i = 0; i < np; i++) {
      const z = -largo / 2 + (i + 0.5) * (largo / np);
      grupo.add(crearPoste(lado * cfg.bordeX, z, lado));
    }
  }

  // --- Bancas, intercaladas ENTRE los postes (medio intervalo de desfase)
  // para que no se traslapen con ellos. ---
  const nb = cfg.bancas.cantidadPorLado;
  const pasoPoste = largo / np;
  for (let lado = -1; lado <= 1; lado += 2) {
    for (let i = 0; i < nb; i++) {
      // Colocar en los huecos entre postes: desfase de medio paso de poste.
      const z = -largo / 2 + (i + 1) * (largo / (nb + 1)) + pasoPoste / 2;
      grupo.add(crearBanca(lado * cfg.bordeX, z, lado));
    }
  }

  // --- Semaforos cerca de los extremos (como en una interseccion) ---
  [-1, 1].forEach(lado => {
    [-largo / 2 + 6, largo / 2 - 6].forEach(z => {
      grupo.add(crearSemaforo(lado * cfg.bordeX, z, lado));
    });
  });

  // Teñido en modo termico (mobiliario tibio, como estructura urbana).
  grupo.userData.termico = { temp: CONFIG.temperaturas.paredEdificio };
  scene.add(grupo);
  refs.mobiliario = grupo;
}

// Poste de luz: mastil + brazo + luminaria. 'lado' orienta el brazo hacia la calle.
function crearPoste(x, z, lado) {
  const cfg = CONFIG.mobiliario.postes;
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.6, metalness: 0.4 });
  const mastil = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, cfg.altura, 6), mat);
  mastil.position.y = cfg.altura / 2;
  mastil.castShadow = true;
  g.add(mastil);
  // Brazo horizontal hacia la calle (−lado, porque el poste esta al borde exterior).
  const brazo = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 6), mat);
  brazo.rotation.z = Math.PI / 2;
  brazo.position.set(-lado * 0.8, cfg.altura - 0.2, 0);
  g.add(brazo);
  // Luminaria (caja emisiva calida).
  const lamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.2, 0.35),
    new THREE.MeshStandardMaterial({ color: cfg.colorLampara, emissive: cfg.colorLampara, emissiveIntensity: 0.4, roughness: 0.5 })
  );
  lamp.position.set(-lado * 1.5, cfg.altura - 0.3, 0);
  g.add(lamp);
  g.position.set(x, 0, z);
  return g;
}

// Banca: asiento + respaldo + dos patas. Mira hacia la calle.
function crearBanca(x, z, lado) {
  const cfg = CONFIG.mobiliario.bancas;
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.9 });
  const asiento = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 1.8), mat);
  asiento.position.y = 0.45; asiento.castShadow = true;
  g.add(asiento);
  const respaldo = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 1.8), mat);
  respaldo.position.set(lado * 0.2, 0.7, 0);
  g.add(respaldo);
  [-0.7, 0.7].forEach(dz => {
    const pata = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.45, 0.1),
      new THREE.MeshStandardMaterial({ color: 0x40464c, roughness: 0.7, metalness: 0.3 }));
    pata.position.set(0, 0.22, dz);
    g.add(pata);
  });
  g.position.set(x, 0, z);
  // El respaldo ya se coloca del lado del edificio (x = lado*0.2), asi que la
  // banca mira a la calle en ambos lados SIN girar. (El giro anterior volteaba
  // mal las del lado izquierdo.)
  return g;
}

// Semaforo: mastil + caja con tres luces (roja, amarilla, verde).
function crearSemaforo(x, z, lado) {
  const cfg = CONFIG.mobiliario.semaforos;
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: cfg.color, roughness: 0.6, metalness: 0.3 });
  const mastil = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, cfg.altura, 6), mat);
  mastil.position.y = cfg.altura / 2; mastil.castShadow = true;
  g.add(mastil);
  // Caja de luces en lo alto, hacia la calle.
  const caja = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.3), mat);
  caja.position.set(-lado * 0.3, cfg.altura - 0.2, 0);
  g.add(caja);
  const luces = [[0.35, 0xff3b30], [0.0, 0xffcc00], [-0.35, 0x34c759]];
  luces.forEach(([dy, col]) => {
    const luz = new THREE.Mesh(new THREE.CircleGeometry(0.12, 10),
      new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.5 }));
    luz.position.set(-lado * 0.3 - lado * 0.16, cfg.altura - 0.2 + dy, 0);
    luz.rotation.y = -lado * Math.PI / 2;
    g.add(luz);
  });
  g.position.set(x, 0, z);
  return g;
}

// Respaldo por codigo (si fallan los .glb de arbol): troncos + copas simples.
function construirArbolesRespaldo(posiciones, grupo) {
  const n = posiciones.length;
  const troncoMat = new THREE.MeshStandardMaterial({ color: 0x5b4733, roughness: 1 });
  const copaMat = new THREE.MeshStandardMaterial({ color: 0x4e7a3a, roughness: 1 });
  const troncos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 2.6, 6), troncoMat, n);
  const copas = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.1, 1), copaMat, n);
  troncos.castShadow = copas.castShadow = true;
  const m = new THREE.Matrix4();
  const sombras = [];
  posiciones.forEach((p, i) => {
    m.makeTranslation(p.x, 1.3, p.z); troncos.setMatrixAt(i, m);
    m.makeTranslation(p.x, 3.8, p.z); copas.setMatrixAt(i, m);
    const s = sombraContacto(p.x, p.z, 2.4, 2.4, 0.05);
    scene.remove(s); grupo.add(s); sombras.push(s);
  });
  troncos.instanceMatrix.needsUpdate = true;
  copas.instanceMatrix.needsUpdate = true;
  grupo.add(troncos, copas);
  grupo.userData.arbolRespaldo = { troncos, copas, posiciones, sombras };
  return grupo;
}

// Escala un grupo de arboles con factor k (0 = no existen, 1 = tamano pleno),
// creciendo desde el suelo. Reaplica las matrices del instancing y la opacidad
// de las sombras. Funciona tanto para arboles .glb como para el respaldo.
function escalarArboles(grupo, k) {
  k = THREE.MathUtils.clamp(k, 0, 1);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const pos = new THREE.Vector3();
  const esc = new THREE.Vector3();

  const a = grupo.userData.arbol;
  if (a) {
    a.arboles.forEach(arb => {
      const s = arb.escalaBase * arb.varia * k;   // escala final de este arbol
      q.setFromAxisAngle(up, arb.giro);
      pos.set(arb.p.x, 0, arb.p.z);                // base en el suelo
      esc.set(s, s, s);
      m.compose(pos, q, esc);
      arb.instMallas.forEach(im => im.setMatrixAt(arb.ranura, m));
    });
    // Marcar actualizacion en todas las instancias (una vez por malla).
    const vistos = new Set();
    a.arboles.forEach(arb => arb.instMallas.forEach(im => {
      if (!vistos.has(im)) { im.instanceMatrix.needsUpdate = true; vistos.add(im); }
    }));
    a.sombras.forEach(s => { s.material.opacity = 0.9 * k; });
    // Franjas de cesped (corredor verde): aparecen con la transicion via opacidad.
    if (grupo.userData.franjas) {
      grupo.userData.franjas.forEach(f => { f.material.opacity = k; f.visible = k > 0.01; });
    }
    return;
  }

  // Respaldo por codigo.
  const r = grupo.userData.arbolRespaldo;
  if (r) {
    const tr = new THREE.Matrix4(), e = new THREE.Matrix4();
    r.posiciones.forEach((p, i) => {
      e.makeScale(k, k, k);
      tr.makeTranslation(p.x, 1.3 * k, p.z); m.multiplyMatrices(tr, e); r.troncos.setMatrixAt(i, m);
      tr.makeTranslation(p.x, 3.8 * k, p.z); m.multiplyMatrices(tr, e); r.copas.setMatrixAt(i, m);
    });
    r.troncos.instanceMatrix.needsUpdate = true;
    r.copas.instanceMatrix.needsUpdate = true;
    r.sombras.forEach(s => { s.material.opacity = 0.9 * k; });
  }
}

// -------------------------------------------------------------
//  ANIMACIONES SIMPLES (tweens) para la transicion Hoy<->Solucion
// -------------------------------------------------------------
// Lista de animaciones activas. Cada una: { t, dur, onUpdate, onEnd }.
// Se actualizan en el loop. Sin librerias externas (todo local).
const animaciones = [];

// Curva suave de entrada/salida (easing) para que el cambio no sea lineal.
function suave(x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }

// Lanza una animacion de duracion 'dur' (segundos). onUpdate(t) recibe
// el progreso suavizado 0..1 cada frame; onEnd() se llama al terminar.
function animar(dur, onUpdate, onEnd) {
  animaciones.push({ t: 0, dur, onUpdate, onEnd });
}

// Avanza todas las animaciones activas (llamado desde el loop).
function actualizarAnimaciones(dt) {
  for (let i = animaciones.length - 1; i >= 0; i--) {
    const a = animaciones[i];
    a.t += dt;
    const p = THREE.MathUtils.clamp(a.t / a.dur, 0, 1);
    a.onUpdate(suave(p));
    if (p >= 1) {
      if (a.onEnd) a.onEnd();
      animaciones.splice(i, 1);
    }
  }
}

// Efecto de AIRE ONDULANTE (calima) sobre el asfalto caliente, solo en 'hoy'.
// Es un plano horizontal flotando justo sobre la calzada, con un shader
// barato que ondula y parpadea muy sutilmente. Semitransparente.
function construirAire() {
  const av = manzana.avenida;
  const geo = new THREE.PlaneGeometry(av.ancho, av.largo, 24, 60);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,          // no tapa lo que hay detras
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      uniform float uTime;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        // Ondulacion vertical suave que viaja a lo largo de la calle.
        float onda = sin(p.y * 0.6 + uTime * 2.0) * 0.12
                   + sin(p.x * 1.3 + uTime * 1.5) * 0.08;
        p.z += onda;            // el plano esta rotado: z local = altura real
        // Mas visible hacia el centro de la calzada, se desvanece en bordes.
        vAlpha = 0.10 * (1.0 - abs(p.x) / ${(av.ancho / 2).toFixed(1)});
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        // Blanco calido muy tenue: da sensacion de aire caliente temblando.
        gl_FragColor = vec4(1.0, 0.95, 0.85, max(vAlpha, 0.0));
      }
    `
  });

  const aire = new THREE.Mesh(geo, mat);
  aire.rotation.x = -Math.PI / 2;
  aire.position.set(0, 0.6, 0);   // flotando ~0.6 m sobre el asfalto
  aire.name = 'aire';
  scene.add(aire);
  refs.aire = aire;
}

// Muestra el aire solo cuando tiene sentido: estado 'hoy' y modo realista.
// Tambien controla el humo de exhostos (solo 'hoy' realista). Los vehiculos
// AHORA se tiñen en termico (no se ocultan).
function actualizarAire() {
  if (refs.aire) refs.aire.visible = (estadoActual === 'hoy' && !modoTermico);
  // Humo: solo en 'hoy' y modo realista (en solucion la vegetacion "lo limpia").
  if (refs.humo) refs.humo.visible = (estadoActual === 'hoy' && !modoTermico);
  // Vehiculos: siempre visibles (en termico salen teñidos con su temperatura).
  if (refs.vehiculos) refs.vehiculos.visible = true;
  // Puntos de interes (carteles): ver actualizarPines (solo solucion + vista aerea).
  actualizarPines();
}

// Los pines solo se ven en estado 'solucion' Y en vista aerea (en suelo no se
// ven bien y el de cubiertas frias queda oculto). Se llama al cambiar estado
// o vista.
function actualizarPines() {
  if (refs.puntosInteres) {
    refs.puntosInteres.visible = (estadoActual === 'solucion' && vistaActual === 'aerea');
  }
}

// =============================================================
//  TOGGLE DE ESTADO: 'hoy' <-> 'solucion'
// =============================================================

// Token para invalidar una transicion en curso si se pulsa el boton otra vez.
let transicionId = 0;

// Aplica un estado (hoy/solucion). Si 'instantaneo' es false y estamos en modo
// realista, anima la transicion: las cubiertas y andenes cambian de color
// gradualmente y los arboles nuevos "crecen". En modo termico o si se fuerza
// instantaneo, el cambio es seco.
function aplicarEstado(estado, instantaneo = false) {
  estadoActual = estado;
  const esSolucion = (estado === 'solucion');

  // Actualizar texto del boton y panel de inmediato (no dependen de la animacion).
  const btn = document.getElementById('btn-estado');
  if (btn) btn.textContent = esSolucion ? 'Ver: Con la solucion ✓' : 'Ver: Hoy';
  if (panel.canvas) dibujarPanel(true);

  // En modo termico o salto forzado: aplicar todo de golpe (sin animacion).
  if (modoTermico || instantaneo) {
    [refs.arbolesSolucion, refs.vegetacionSolucion].forEach(g => {
      if (g) { g.visible = esSolucion; escalarArboles(g, esSolucion ? 1 : 0); }
    });
    actualizarAire();
    refrescarVisual();
    return;
  }

  // --- Transicion animada (modo realista) ---
  const miId = ++transicionId;           // invalida transiciones anteriores
  const DUR = 1.2;                        // segundos

  // Durante la transicion siempre queremos ver arboles y vegetacion (crecen/encogen).
  [refs.arbolesSolucion, refs.vegetacionSolucion].forEach(g => { if (g) g.visible = true; });
  // El aire se oculta en cuanto vamos hacia la solucion; aparece al volver a hoy.
  actualizarAire();

  // Colores de inicio y fin para cubiertas y andenes.
  const c = CONFIG.colores;
  const colAnden0 = new THREE.Color(esSolucion ? c.andenOscuro : c.andenClaro);
  const colAnden1 = new THREE.Color(esSolucion ? c.andenClaro  : c.andenOscuro);

  animar(DUR, (t) => {
    if (miId !== transicionId) return;   // otra transicion tomo el control

    // Arboles: crecen (hoy->solucion) o encogen (solucion->hoy).
    const k = esSolucion ? t : (1 - t);
    if (refs.arbolesSolucion) escalarArboles(refs.arbolesSolucion, k);
    if (refs.vegetacionSolucion) escalarArboles(refs.vegetacionSolucion, k);

    // Andenes: interpolar color.
    refs.andenes.forEach(anden => {
      anden.material.color.copy(colAnden0).lerp(colAnden1, t);
    });

    // Cubiertas: interpolar desde su color "hoy" propio hacia blanco frio (o al reves).
    refs.cubiertas.forEach(({ mesh, esOscura }) => {
      const hoy = new THREE.Color(esOscura ? c.cubiertaOscura : c.cubiertaLamina);
      const fria = new THREE.Color(c.cubiertaFria);
      const desde = esSolucion ? hoy : fria;
      const hasta = esSolucion ? fria : hoy;
      mesh.material.color.copy(desde).lerp(hasta, t);
      // La metalicidad de la lamina se apaga al volverse cubierta fria.
      if (esSolucion) {
        mesh.material.metalness = (esOscura ? 0 : 0.3) * (1 - t);
        mesh.material.roughness = 0.85 + 0.10 * t;
      } else {
        mesh.material.metalness = (esOscura ? 0 : 0.3) * t;
        mesh.material.roughness = 0.95 - 0.10 * t;
      }
    });
  }, () => {
    if (miId !== transicionId) return;
    // Al terminar: dejar el estado final limpio y consistente.
    [refs.arbolesSolucion, refs.vegetacionSolucion].forEach(g => {
      if (g) { g.visible = esSolucion; escalarArboles(g, esSolucion ? 1 : 0); }
    });
    refrescarVisual();
    actualizarAire();
  });
}

function alternarEstado() {
  aplicarEstado(estadoActual === 'hoy' ? 'solucion' : 'hoy');
}

// -------------------------------------------------------------
//  MODO TERMICO
// -------------------------------------------------------------

// Temperatura ILUSTRATIVA de una superficie segun su tipo y el estado actual.
// Lee los valores del config (data/config.js).
function tempDeSuperficie(tipo, estado) {
  const t = CONFIG.temperaturas;
  const esSolucion = (estado === 'solucion');
  switch (tipo) {
    case 'asfalto':  return t.asfalto; // la calzada no cambia con la solucion
    case 'cubierta': return esSolucion ? t.cubiertaFria : t.cubiertaOscura;
    case 'anden':    return esSolucion ? t.andenClaro   : t.andenOscuro;
    default:         return null;
  }
}

// Paleta tipo "inferno": mapea una temperatura (°C) a un color.
// Entre escalaMin (frio, morado oscuro) y escalaMax (caliente, amarillo).
// Puntos de control aproximados de la paleta inferno de matplotlib.
const INFERNO = [
  [0.0, 0x000004], [0.2, 0x420a68], [0.4, 0x932667],
  [0.6, 0xdd513a], [0.8, 0xfca50a], [1.0, 0xfcffa4]
];

function colorInferno(temp) {
  const { escalaMin, escalaMax } = CONFIG.temperaturas;
  let t = (temp - escalaMin) / (escalaMax - escalaMin);
  t = THREE.MathUtils.clamp(t, 0, 1);

  // Buscar el tramo de la paleta y hacer interpolacion lineal entre 2 colores.
  for (let i = 1; i < INFERNO.length; i++) {
    if (t <= INFERNO[i][0]) {
      const [t0, c0] = INFERNO[i - 1];
      const [t1, c1] = INFERNO[i];
      const f = (t - t0) / (t1 - t0);
      const a = new THREE.Color(c0);
      const b = new THREE.Color(c1);
      return a.lerp(b, f);
    }
  }
  return new THREE.Color(INFERNO[INFERNO.length - 1][1]);
}

// -------------------------------------------------------------
//  MODO TERMICO (shader): color por temperatura con variacion de ruido,
//  gradiente continuo tipo termografia. Reemplaza el teñido plano anterior.
// -------------------------------------------------------------

// Paleta inferno como funcion GLSL (misma que INFERNO en JS, interpolada).
const INFERNO_GLSL = `
vec3 inferno(float t) {
  t = clamp(t, 0.0, 1.0);
  const vec3 c0 = vec3(0.0,    0.0,    0.016);
  const vec3 c1 = vec3(0.258,  0.039,  0.408);
  const vec3 c2 = vec3(0.576,  0.149,  0.404);
  const vec3 c3 = vec3(0.867,  0.318,  0.227);
  const vec3 c4 = vec3(0.988,  0.647,  0.039);
  const vec3 c5 = vec3(0.988,  1.0,    0.643);
  if (t < 0.2) return mix(c0, c1, t / 0.2);
  if (t < 0.4) return mix(c1, c2, (t - 0.2) / 0.2);
  if (t < 0.6) return mix(c2, c3, (t - 0.4) / 0.2);
  if (t < 0.8) return mix(c3, c4, (t - 0.6) / 0.2);
  return mix(c4, c5, (t - 0.8) / 0.2);
}
`;

// Ruido procedural simple (value noise) para dar variacion a la temperatura.
const RUIDO_GLSL = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float ruido(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
`;

// Crea un ShaderMaterial termico. Opciones:
//   tempBase: temperatura (°C) de la superficie.
//   gradiente: si >0, aplica un gradiente vertical (mas caliente abajo, mas
//     fresco arriba); el valor es cuantos °C baja del pie a la cima.
//   alturaMin/alturaMax: rango de altura (y mundial) para el gradiente.
//   enfriaArboles: si true, el suelo cercano a un arbol de la solucion sale
//     mas frio (sombra fresca). Solo tiene sentido en superficies horizontales.
// El color se calcula por pixel: temp base + gradiente + ruido - frescor arbol.
const MAX_ARBOLES_TERMICO = 40;   // tope de arboles pasados al shader
function materialTermico(tempBase, opts = {}) {
  const t = CONFIG.temperaturas;
  const grad = opts.gradiente || 0;

  // Preparar el array de posiciones de arboles (vec2 x,z) para el uniform.
  const arbolesXZ = [];
  let nArboles = 0;
  if (opts.enfriaArboles) {
    const lista = posArbolesTermico.slice(0, MAX_ARBOLES_TERMICO);
    nArboles = lista.length;
    for (let k = 0; k < MAX_ARBOLES_TERMICO; k++) {
      const p = lista[k];
      arbolesXZ.push(new THREE.Vector2(p ? p.x : 0, p ? p.z : 0));
    }
  } else {
    for (let k = 0; k < MAX_ARBOLES_TERMICO; k++) arbolesXZ.push(new THREE.Vector2(0, 0));
  }

  return new THREE.ShaderMaterial({
    uniforms: {
      uTempBase:   { value: tempBase },
      uEscalaMin:  { value: t.escalaMin },
      uEscalaMax:  { value: t.escalaMax },
      uRuidoAmp:   { value: t.ruidoAmplitud },
      uRuidoEsc:   { value: t.ruidoEscala },
      uGrad:       { value: grad },
      uAltMin:     { value: opts.alturaMin ?? 0 },
      uAltMax:     { value: opts.alturaMax ?? 1 },
      uNArboles:   { value: nArboles },
      uArboles:    { value: arbolesXZ },
      uEnfriaMax:  { value: t.enfriamientoArbol },
      uEnfriaRadio:{ value: t.radioEnfriamiento },
      // Mezcla 0..1 para la transicion: 0 = color realista aprox, 1 = termico.
      uMezcla:     { value: 1 },
      uColorReal:  { value: new THREE.Color(opts.colorReal || 0x808080) }
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        // Posicion local, aplicando la matriz de instancia si es InstancedMesh
        // (si no se aplica, todas las instancias caen en el origen -> arbol en
        //  mitad de la calle). three.js define 'instanceMatrix' con USE_INSTANCING.
        vec4 posLocal = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          posLocal = instanceMatrix * posLocal;
        #endif
        vWorldPos = (modelMatrix * posLocal).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * posLocal;
      }
    `,
    fragmentShader: `
      uniform float uTempBase, uEscalaMin, uEscalaMax, uRuidoAmp, uRuidoEsc;
      uniform float uGrad, uAltMin, uAltMax;
      uniform int uNArboles;
      uniform vec2 uArboles[${MAX_ARBOLES_TERMICO}];
      uniform float uEnfriaMax, uEnfriaRadio;
      uniform float uMezcla;
      uniform vec3 uColorReal;
      varying vec3 vWorldPos;
      ${INFERNO_GLSL}
      ${RUIDO_GLSL}
      void main() {
        // Ruido multi-octava sobre XZ (manchas de calor).
        float n = ruido(vWorldPos.xz * uRuidoEsc)
                + 0.5 * ruido(vWorldPos.xz * uRuidoEsc * 2.3);
        n = (n / 1.5) - 0.5;                 // centrar en 0 (-0.5..0.5)
        float temp = uTempBase + n * 2.0 * uRuidoAmp;

        // Gradiente vertical opcional (mas caliente abajo).
        if (uGrad > 0.0) {
          float h = clamp((vWorldPos.y - uAltMin) / max(uAltMax - uAltMin, 0.001), 0.0, 1.0);
          temp -= h * uGrad;
        }

        // Enfriamiento por cercania a un arbol (sombra fresca). Buscamos la
        // distancia al arbol mas cercano y restamos temperatura con caida suave.
        if (uNArboles > 0) {
          float distMin = 1e9;
          for (int i = 0; i < ${MAX_ARBOLES_TERMICO}; i++) {
            if (i >= uNArboles) break;
            distMin = min(distMin, distance(vWorldPos.xz, uArboles[i]));
          }
          float f = 1.0 - clamp(distMin / uEnfriaRadio, 0.0, 1.0);  // 1 bajo el arbol, 0 lejos
          f = f * f;                                                // caida mas marcada
          temp -= f * uEnfriaMax;
        }

        float tt = (temp - uEscalaMin) / (uEscalaMax - uEscalaMin);
        vec3 colTermico = inferno(tt);
        // Transicion: mezcla suave entre el color realista aprox y el termico.
        vec3 col = mix(uColorReal, colTermico, uMezcla);
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
}

// Color aproximado de un material realista (para el fundido del termico).
// Si tiene color, lo usa; si solo tiene textura, un gris medio tirando a su tipo.
function colorAproxMaterial(mat, fallback = 0x8a8278) {
  if (mat && mat.color) return mat.color.getHex();
  return fallback;
}

// Pone en modo termico: cada superficie termica cambia su material por un
// ShaderMaterial termico (guardando el material realista para restaurarlo).
function pintarTermico() {
  // El enfriamiento bajo arboles solo tiene sentido en 'solucion' (ahi existen
  // los arboles nuevos). En 'hoy' no se enfria (nArboles = 0).
  const nArb = (estadoActual === 'solucion')
    ? Math.min(posArbolesTermico.length, MAX_ARBOLES_TERMICO) : 0;

  refs.termicas.forEach(mesh => {
    const tipo = mesh.userData.tipoTermico;
    const temp = tempDeSuperficie(tipo, estadoActual);
    if (temp == null) return;
    // Asfalto y andenes son horizontales: reciben el frescor de los arboles.
    const enfria = (tipo === 'asfalto' || tipo === 'anden');
    // Guardar el material realista la primera vez (para poder volver a el).
    if (!mesh.userData.matRealista) {
      mesh.userData.matRealista = mesh.material;
    }
    // Crear/actualizar el material termico con la temperatura base actual.
    if (!mesh.userData.matTermico) {
      mesh.userData.matTermico = materialTermico(temp, {
        enfriaArboles: enfria,
        colorReal: colorAproxMaterial(mesh.userData.matRealista)
      });
    } else {
      mesh.userData.matTermico.uniforms.uTempBase.value = temp;
    }
    // Activar/desactivar el enfriamiento segun el estado (solo si esta malla lo usa).
    if (enfria && mesh.userData.matTermico.uniforms.uNArboles) {
      mesh.userData.matTermico.uniforms.uNArboles.value = nArb;
    }
    mesh.material = mesh.userData.matTermico;
  });
  // Teñir tambien el resto de superficies (paredes, arboles, vegetacion,
  // vehiculos) marcadas con userData.termico (en el objeto o en su grupo).
  aplicarTermicoEscena(true);
}

// Busca la config termica de una malla: en su propio userData o en un ancestro.
function configTermica(obj) {
  let o = obj;
  while (o) {
    if (o.userData && o.userData.termico) return o.userData.termico;
    o = o.parent;
  }
  return null;
}

// Aplica (activar=true) o restaura (false) el material termico en todas las
// mallas de la escena que tengan config termica. Guarda el material realista.
function aplicarTermicoEscena(activar) {
  scene.traverse(o => {
    if (!o.isMesh && !o.isInstancedMesh) return;
    // No re-procesar las superficies de refs.termicas (ya las maneja pintarTermico).
    if (o.userData.tipoTermico) return;
    const cfg = configTermica(o);
    if (!cfg) return;
    if (activar) {
      if (!o.userData.matRealista) o.userData.matRealista = o.material;
      if (!o.userData.matTermico) {
        o.userData.matTermico = materialTermico(cfg.temp, {
          gradiente: cfg.gradiente || 0,
          alturaMin: cfg.alturaMin, alturaMax: cfg.alturaMax,
          colorReal: cfg.colorReal || colorAproxMaterial(o.userData.matRealista)
        });
      }
      o.material = o.userData.matTermico;
    } else {
      if (o.userData.matRealista) o.material = o.userData.matRealista;
    }
  });
}

// Pinta todas las superficies con sus colores REALES segun el estado.
function pintarRealista() {
  const c = CONFIG.colores;
  const esSolucion = (estadoActual === 'solucion');

  // Restaurar el material realista en las superficies que esten en termico.
  refs.termicas.forEach(mesh => {
    if (mesh.userData.matRealista) mesh.material = mesh.userData.matRealista;
  });
  // Restaurar tambien paredes, arboles, vegetacion y vehiculos.
  aplicarTermicoEscena(false);

  refs.cubiertas.forEach(({ mesh, esOscura }) => {
    if (esSolucion) {
      mesh.material.color.setHex(c.cubiertaFria);
      mesh.material.metalness = 0.0;
      mesh.material.roughness = 0.95;
    } else {
      mesh.material.color.setHex(esOscura ? c.cubiertaOscura : c.cubiertaLamina);
      mesh.material.metalness = esOscura ? 0.0 : 0.3;
      mesh.material.roughness = 0.85;
    }
  });

  refs.andenes.forEach(anden => {
    anden.material.color.setHex(esSolucion ? c.andenClaro : c.andenOscuro);
  });

  // El asfalto siempre con su color base.
  refs.termicas.forEach(mesh => {
    if (mesh.userData.tipoTermico === 'asfalto') {
      mesh.material.color.setHex(c.asfalto);
    }
  });
}

// Pinta la escena segun el modo actual (termico o realista).
function refrescarVisual() {
  if (modoTermico) pintarTermico();
  else pintarRealista();
}

function alternarTermico() {
  modoTermico = !modoTermico;
  // Cancelar cualquier transicion Hoy<->Solucion en curso y dejar los arboles
  // con la escala final correcta segun el estado actual.
  transicionId++;
  const enSolucion = (estadoActual === 'solucion');
  if (refs.arbolesSolucion) {
    refs.arbolesSolucion.visible = enSolucion;
    escalarArboles(refs.arbolesSolucion, enSolucion ? 1 : 0);
  }
  // Vegetacion extra: visible si estamos en solucion (en termico sale teñida
  // en frio, reforzando "lo verde esta fresco").
  if (refs.vegetacionSolucion) {
    refs.vegetacionSolucion.visible = enSolucion;
    escalarArboles(refs.vegetacionSolucion, enSolucion ? 1 : 0);
  }
  refrescarVisual();
  const btn = document.getElementById('btn-termico');
  if (btn) btn.textContent = modoTermico ? 'Modo: Termico ✓' : 'Modo: Realista';
  // Mostrar u ocultar la leyenda de la paleta.
  const ley = document.getElementById('leyenda-termica');
  if (ley) ley.style.display = modoTermico ? 'flex' : 'none';
  // El aire ondulante solo se ve en 'hoy' y en modo realista.
  actualizarAire();

  // Transicion animada del fundido realista<->termico (uniform uMezcla).
  animarFundidoTermico(modoTermico);
}

// Recorre todos los materiales termicos activos y les fija uMezcla (0..1).
function setMezclaTermica(v) {
  scene.traverse(o => {
    const m = o.userData && o.userData.matTermico;
    if (m && m.uniforms && m.uniforms.uMezcla) m.uniforms.uMezcla.value = v;
  });
}

// Anima el fundido realista<->termico. Al ENTRAR, refrescarVisual ya aplico
// los materiales termicos: animamos uMezcla 0->1. Al SALIR, refrescarVisual ya
// restauro los realistas; los re-aplicamos un instante para desvanecerlos de
// 1->0 y al terminar restauramos de nuevo.
let fundidoTermicoId = 0;
function animarFundidoTermico(entrando) {
  const miId = ++fundidoTermicoId;
  const DUR = 0.6;
  if (!entrando) {
    // Volver a poner los materiales termicos para poder desvanecerlos.
    aplicarTermicoEscena(true);
    refs.termicas.forEach(mesh => {
      if (mesh.userData.matTermico) mesh.material = mesh.userData.matTermico;
    });
  }
  setMezclaTermica(entrando ? 0 : 1);
  animar(DUR, (t) => {
    if (miId !== fundidoTermicoId) return;
    setMezclaTermica(entrando ? t : 1 - t);
  }, () => {
    if (miId !== fundidoTermicoId) return;
    if (!entrando) pintarRealista();   // restaurar materiales reales al terminar
  });
}

// -------------------------------------------------------------
//  VISTA DE CAMARA: 'suelo' (altura de ojos) <-> 'aerea' (mirador elevado)
// -------------------------------------------------------------

// Calcula posicion y punto de mira del mirador aereo (coords de mundo).
function miradorAereo() {
  const a = CONFIG.camaraAerea;
  // Elevado y retrasado en +Z, mirando hacia el centro de la manzana.
  const pos = new THREE.Vector3(0, a.altura, a.distancia);
  const mira = new THREE.Vector3(0, a.miraY, 0);
  return { pos, mira };
}

function alternarVista() {
  aplicarVista(vistaActual === 'suelo' ? 'aerea' : 'suelo');
}

// Aplica la vista. En ESCRITORIO mueve/orienta la camara (animado). En VR
// mueve el DOLLY (salto seco, para no marear): el casco sigue controlando la
// cabeza, pero partiendo del punto elevado e inclinado.
function aplicarVista(vista, instantaneo = false) {
  vistaActual = vista;
  actualizarPines();   // los pines solo se ven en vista aerea
  const esAerea = (vista === 'aerea');

  const btn = document.getElementById('btn-vista');
  if (btn) btn.textContent = esAerea ? 'Vista: Aerea ✓' : 'Vista: Suelo';

  const enVR = renderer.xr.isPresenting;

  if (enVR) {
    // --- VR: reposicionar el dolly (salto seco) ---
    if (esAerea) {
      const a = CONFIG.camaraAerea;
      dolly.position.set(0, a.altura, a.distancia);
      dolly.rotation.set(-THREE.MathUtils.degToRad(a.inclinacionGrados), 0, 0);
    } else {
      dolly.position.copy(PUNTO_CENTRAL);
      dolly.position.y = 0;
      dolly.rotation.set(0, 0, 0);
    }
    return;
  }

  // --- Escritorio ---
  if (esAerea) {
    // Soltar el raton (si estaba capturado) y colocar la camara en el mirador.
    if (controls.isLocked) controls.unlock();
    const { pos, mira } = miradorAereo();
    if (instantaneo) {
      // Colocacion directa (p.ej. al arrancar la simulacion en vista aerea).
      camaraAnim.activa = false;
      const d = camera.parent;
      if (d) { d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); }
      camera.position.copy(pos);
      camera.lookAt(mira);
    } else {
      // Animar el desplazamiento de la camara (1 s) para que no sea un salto brusco.
      animarCamara(pos, mira, 1.0);
    }
  } else {
    // Volver al suelo: cancelar animacion y recolocar en el centro.
    camaraAnim.activa = false;
    camera.position.set(0, CONFIG.escena.camaraAlturaOjos, 0);
    const d = camera.parent;
    if (d) { d.position.copy(PUNTO_CENTRAL); d.position.y = 0; d.rotation.set(0, 0, 0); }
    camera.lookAt(0, CONFIG.escena.camaraAlturaOjos, -10);
  }
}

// Animacion simple de la camara (posicion + punto de mira) en escritorio.
const camaraAnim = { activa: false, t: 0, dur: 1, desdePos: new THREE.Vector3(),
  haciaPos: new THREE.Vector3(), desdeMira: new THREE.Vector3(), haciaMira: new THREE.Vector3() };

function animarCamara(pos, mira, dur) {
  // El dolly de escritorio queda en el origen; movemos la camara en mundo.
  const d = camera.parent;
  if (d) { d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); }
  camaraAnim.desdePos.copy(camera.position);
  camaraAnim.haciaPos.copy(pos);
  // Punto de mira actual: un poco al frente de la camara.
  const adelante = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position);
  camaraAnim.desdeMira.copy(adelante);
  camaraAnim.haciaMira.copy(mira);
  camaraAnim.t = 0;
  camaraAnim.dur = dur;
  camaraAnim.activa = true;
}

// Avanza la animacion de camara (llamado desde el loop). Solo escritorio.
function actualizarCamaraAnim(dt) {
  if (!camaraAnim.activa) return;
  camaraAnim.t += dt;
  const p = THREE.MathUtils.clamp(camaraAnim.t / camaraAnim.dur, 0, 1);
  const s = suave(p);
  camera.position.lerpVectors(camaraAnim.desdePos, camaraAnim.haciaPos, s);
  const mira = new THREE.Vector3().lerpVectors(camaraAnim.desdeMira, camaraAnim.haciaMira, s);
  camera.lookAt(mira);
  if (p >= 1) camaraAnim.activa = false;
}

// Cambia la hora del dia (mueve el sol, las sombras, color de luz y cielo).
function cambiarHora(hora) {
  horaActual = hora;
  if (sol) posicionarSolPorHora(sol, hora);
  // Actualizar la etiqueta de hora en pantalla.
  const et = document.getElementById('hora-label');
  if (et) {
    const h = Math.floor(hora);
    const m = Math.round((hora - h) * 60);
    et.textContent = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
}

// Configura los mandos de VR:
//  - gatillo (selectstart) -> alterna Hoy/Solucion
//  - boton lateral (squeezestart) -> alterna modo termico
//  - boton A/X (buttons[4]) -> alterna vista suelo/aerea (se sondea en el loop,
//    porque WebXR no emite un evento estandar para ese boton)
const mandosVR = [];
let botonVistaPrev = false;   // para detectar el flanco de pulsado de A/X
function configurarMandosVR() {
  for (let i = 0; i < 2; i++) {
    const control = renderer.xr.getController(i);
    control.addEventListener('selectstart', alternarEstado);
    control.addEventListener('squeezestart', alternarTermico);
    scene.add(control);
    mandosVR.push(renderer.xr.getControllerGrip(i));
  }
}

// Sondea el boton A/X de los mandos (llamado desde el loop, solo en VR).
function sondearBotonVista() {
  if (!renderer.xr.isPresenting) return;
  const sesion = renderer.xr.getSession();
  if (!sesion) return;
  let pulsado = false;
  for (const fuente of sesion.inputSources) {
    const gp = fuente.gamepad;
    // buttons[4] = A (mano derecha) o X (mano izquierda) en mandos tipo Quest.
    if (gp && gp.buttons[4] && gp.buttons[4].pressed) pulsado = true;
  }
  if (pulsado && !botonVistaPrev) alternarVista();  // flanco de subida
  botonVistaPrev = pulsado;
}

// Locomocion continua en VR con el joystick del mando (llamado desde el loop).
// Mueve el dolly en el plano horizontal, en la direccion en que mira la cabeza,
// igual que WASD en escritorio. SOLO en vista de suelo (en aerea no se mueve).
function moverVR(dt) {
  if (!renderer.xr.isPresenting) return;
  if (!CONFIG.vr.movimiento) return;
  if (vistaActual !== 'suelo') return;        // en el mirador aereo no hay locomocion
  const sesion = renderer.xr.getSession();
  if (!sesion) return;

  // Leer el joystick: en mandos tipo Quest, axes[2]=X (lateral), axes[3]=Y
  // (adelante/atras). Algunos mandos usan axes[0]/[1]; probamos ambos pares y
  // nos quedamos con el que tenga mayor empuje.
  let ejeX = 0, ejeY = 0;
  for (const fuente of sesion.inputSources) {
    const gp = fuente.gamepad;
    if (!gp || !gp.axes) continue;
    const a = gp.axes;
    const x2 = a.length > 3 ? a[2] : (a[0] || 0);
    const y2 = a.length > 3 ? a[3] : (a[1] || 0);
    if (Math.abs(x2) + Math.abs(y2) > Math.abs(ejeX) + Math.abs(ejeY)) {
      ejeX = x2; ejeY = y2;
    }
  }

  // Zona muerta: ignorar empujes pequenos (evita que el dolly derive solo).
  const zm = CONFIG.vr.zonaMuerta;
  if (Math.abs(ejeX) < zm && Math.abs(ejeY) < zm) return;

  // Direccion de la cabeza en el plano horizontal (yaw). Con ella convertimos
  // "adelante segun el joystick" en "adelante segun donde miras".
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const adelante = new THREE.Vector3(dir.x, 0, dir.z);
  if (adelante.lengthSq() < 1e-4) adelante.set(0, 0, -1);
  adelante.normalize();
  // Perpendicular "a la derecha" de 'adelante' (eje Y arriba, mano derecha):
  // para adelante=(x,0,z) la derecha es (-z,0,x). (El signo estaba invertido y
  // por eso izquierda/derecha salian al reves.)
  const derecha = new THREE.Vector3(-adelante.z, 0, adelante.x);

  const d = CONFIG.vr.velocidad * dt;
  // ejeY negativo = joystick hacia arriba = avanzar; ejeX positivo = derecha.
  dolly.position.addScaledVector(adelante, -ejeY * d);
  dolly.position.addScaledVector(derecha, ejeX * d);
  dolly.position.y = 0;   // no volar: la altura la pone el seguimiento de cabeza XR
}

// =============================================================
//  PANEL DE DATOS (canvas 2D -> HUD en pantalla + plano flotante en VR)
// =============================================================

// Crea el canvas del panel, su textura y el plano flotante en la escena.
// El mismo canvas se inserta tambien en la esquina de la pantalla (HUD).
function crearPanel() {
  const W = 512, H = 660;
  const canvas = document.createElement('canvas');
  canvas.width = W; canvas.height = H;
  panel.canvas = canvas;
  panel.ctx = canvas.getContext('2d');

  // HUD en pantalla: el mismo canvas, pintado por CSS en una esquina.
  canvas.id = 'panel-hud';
  document.body.appendChild(canvas);

  // Textura para el plano 3D (visible en VR).
  panel.textura = new THREE.CanvasTexture(canvas);
  panel.textura.colorSpace = THREE.SRGBColorSpace;
  panel.textura.anisotropy = 4;

  const ratio = H / W;
  const ancho3D = 1.1;                 // metros de ancho del panel en el mundo
  const mat = new THREE.MeshBasicMaterial({ map: panel.textura, transparent: true });
  panel.malla = new THREE.Mesh(
    new THREE.PlaneGeometry(ancho3D, ancho3D * ratio),
    mat
  );
  // Ubicado a un lado del punto central, a la altura de la vista, ligeramente girado.
  // Esta es la ubicacion en ESCRITORIO (clavada en el mundo). En VR el panel se
  // "engancha" a la camara (ver engancharPanelVR) para que siga la cabeza y quede
  // siempre abajo-izquierda; por eso guardamos su posicion/rotacion de mundo.
  panel.malla.position.set(-1.8, 1.55, 8.2);
  panel.malla.rotation.y = THREE.MathUtils.degToRad(32);
  panel.posMundo = panel.malla.position.clone();      // para restaurar al salir de VR
  panel.rotMundo = panel.malla.rotation.clone();
  scene.add(panel.malla);

  dibujarPanel(true);
}

// Marca que estamos en VR para que el loop reposicione el panel cada frame
// pegado a la cabeza. Se llama al ENTRAR en VR.
// (No se hace hijo de la camara: en WebXR el render usa camaras estereo
// derivadas y los hijos de la PerspectiveCamera pueden no dibujarse. Por eso
// lo reposicionamos en el MUNDO cada frame, ver actualizarHudVR.)
function engancharPanelVR() {
  panel.enVR = true;
  if (panel.malla) panel.malla.scale.setScalar(CONFIG.hudVR.escala);
}

// Devuelve el panel a su sitio clavado en el mundo. Se llama al SALIR de VR.
function desengancharPanelVR() {
  panel.enVR = false;
  if (!panel.malla) return;
  panel.malla.position.copy(panel.posMundo);
  panel.malla.rotation.copy(panel.rotMundo);
  panel.malla.scale.setScalar(1);
}

// Reposiciona el panel pegado a la cabeza (solo en VR). Lo coloca en una esquina
// abajo-izquierda del campo de vision y orientado de cara al usuario, usando la
// posicion y orientacion REALES de la camara (world matrix), que en WebXR es la
// media de las dos camaras estereo. Se llama cada frame desde el loop.
const _hudPos = new THREE.Vector3();
const _hudQuat = new THREE.Quaternion();
function actualizarHudVR() {
  if (!panel.enVR || !panel.malla) return;
  const h = CONFIG.hudVR;
  camera.getWorldPosition(_hudPos);
  camera.getWorldQuaternion(_hudQuat);
  // Offset local (abajo-izquierda, al frente) rotado por la orientacion de la
  // cabeza y sumado a la posicion de la camara.
  const offset = new THREE.Vector3(h.x, h.y, h.z).applyQuaternion(_hudQuat);
  panel.malla.position.copy(_hudPos).add(offset);
  // El panel mira en la misma direccion que la cabeza (queda de cara al usuario).
  panel.malla.quaternion.copy(_hudQuat);
}

// Mirilla 3D para VR: un punto discreto en el centro de la vista que indica a
// donde apunta la cabeza (para apuntar a los pines). En escritorio no se usa
// (ahi la mirilla es el punto del DOM #mirilla). Se crea una vez y se
// reposiciona cada frame delante de la camara.
let mirillaVR = null;
function construirMirillaVR() {
  const m = CONFIG.mirillaVR;
  const tex = texturaRadial(0.0);               // punto suave redondo (blanco)
  const mat = new THREE.SpriteMaterial({
    map: tex, color: m.color, transparent: true, opacity: m.opacidad,
    depthTest: false, depthWrite: false         // siempre visible, sobre la escena
  });
  mirillaVR = new THREE.Sprite(mat);
  mirillaVR.renderOrder = 11;                   // encima de casi todo
  mirillaVR.visible = false;                    // solo se enciende en VR
  scene.add(mirillaVR);
}

const _mirPos = new THREE.Vector3();
const _mirDir = new THREE.Vector3();
function actualizarMirillaVR() {
  if (!mirillaVR) return;
  if (!renderer.xr.isPresenting) { mirillaVR.visible = false; return; }
  const m = CONFIG.mirillaVR;
  camera.getWorldPosition(_mirPos);
  camera.getWorldDirection(_mirDir);
  // Colocar el punto a 'distancia' metros justo delante del ojo.
  mirillaVR.position.copy(_mirPos).addScaledVector(_mirDir, m.distancia);
  // Tamano constante aparente: escalar con la distancia.
  mirillaVR.scale.setScalar(m.tamano * m.distancia);
  mirillaVR.visible = true;
}

// Dibuja el contenido del panel en el canvas. Throttle: ~4 veces por segundo,
// salvo que se fuerce (forzar=true), para no gastar en cada frame.
function dibujarPanel(forzar = false) {
  const ahora = performance.now();
  if (!forzar && ahora - panel.ultimoDibujo < 250) return;
  panel.ultimoDibujo = ahora;

  const ctx = panel.ctx;
  if (!ctx) return;
  const W = panel.canvas.width, H = panel.canvas.height;
  const p = CONFIG.proyecto;

  // Fondo con esquinas redondeadas.
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(16, 32, 44, 0.92)';
  redondeado(ctx, 8, 8, W - 16, H - 16, 22);
  ctx.fill();
  // Borde superior de acento.
  ctx.fillStyle = '#7fc8e8';
  redondeado(ctx, 8, 8, W - 16, 60, 22);
  ctx.fill();

  // Titulo.
  ctx.fillStyle = '#0c2330';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('Isla de calor urbana', 32, 40);

  // Estado actual + temperatura de la superficie mirada.
  let y = 100;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(estadoActual === 'solucion' ? 'Escenario: Con la solucion' : 'Escenario: Hoy', 32, y);

  y += 44;
  ctx.fillStyle = '#ffd9a0';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(panel.tempTexto, 32, y);
  ctx.fillStyle = '#9fb3c0';
  ctx.font = '15px system-ui, sans-serif';
  y += 30;
  ctx.fillText('(temperatura de la superficie que miras)', 32, y);

  // Separador.
  y += 28;
  linea(ctx, 32, y, W - 32, y);

  // Cifras del proyecto.
  y += 34;
  ctx.fillStyle = '#7fc8e8';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('CIFRAS DEL PROYECTO', 32, y);

  const filas = [
    ['Linea base (LST mediana)', `${p.lstBaseMediana.toFixed(1)} °C`],
    ['Cubiertas frias', `${miles(p.cubiertasFriasM2)} m2`],
    ['Andenes alto albedo', `${miles(p.andenesAltoAlbedoM2)} m2`],
    ['Arboles de sombra', `${p.arboles}`]
  ];
  y += 14;
  filas.forEach(([k, v]) => {
    y += 36;
    ctx.fillStyle = '#c7d4dd';
    ctx.textAlign = 'left';
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText(k, 32, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(v, W - 32, y);
  });
  ctx.textAlign = 'left';

  // Reduccion esperada, destacada.
  y += 48;
  ctx.fillStyle = 'rgba(127, 200, 232, 0.18)';
  redondeado(ctx, 32, y - 26, W - 64, 70, 12);
  ctx.fill();
  ctx.fillStyle = '#7fc8e8';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText('Reduccion esperada', 48, y);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${p.reduccionMin.toFixed(1)} a ${p.reduccionMax.toFixed(1)} °C`, 48, y + 26);

  // Nota de alcance (siempre visible). Encuadre POSITIVO: declara que el
  // prototipo mide temperatura de SUPERFICIE, lo mismo que la camara termica y
  // el satelite (documento seccion 1). Asi el dato es comparable con nuestras
  // mediciones reales, sin referencias bibliograficas (esas van en la charla).
  y += 84;
  ctx.fillStyle = '#ffb35c';
  ctx.font = 'italic bold 16px system-ui, sans-serif';
  ctx.fillText('Valores ILUSTRATIVOS / estimados.', 32, y);
  ctx.fillStyle = '#9fb3c0';
  ctx.font = 'italic 14px system-ui, sans-serif';
  y += 24;
  ctx.fillText('Mide temperatura de SUPERFICIE (igual que la', 32, y);
  y += 20;
  ctx.fillText('camara termica).', 32, y);

  if (panel.textura) panel.textura.needsUpdate = true;
}

// Utilidad: rectangulo con esquinas redondeadas (para el fondo del panel).
function redondeado(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function linea(ctx, x1, y1, x2, y2) {
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

// Formatea 10000 -> "10.000" (separador de miles, estilo es-CO).
function miles(n) {
  return n.toLocaleString('es-CO');
}

// =============================================================
//  BUCLE Y UTILIDADES
// =============================================================

function moverEscritorio(dt) {
  // Solo si el raton esta capturado y no estamos en VR.
  if (!controls.isLocked || renderer.xr.isPresenting) return;
  if (!CONFIG.escena.movimientoEscritorio) return;
  // En vista aerea no hay WASD ni se fuerza la altura de ojos (el usuario
  // esta en el mirador elevado).
  if (vistaActual === 'aerea') return;

  const velocidad = 8; // m/s
  const d = velocidad * dt;
  if (keys['KeyW']) controls.moveForward(d);
  if (keys['KeyS']) controls.moveForward(-d);
  if (keys['KeyA']) controls.moveRight(-d);
  if (keys['KeyD']) controls.moveRight(d);
  // Mantener la altura de ojos (no volar ni hundirse).
  camera.position.y = CONFIG.escena.camaraAlturaOjos;
}

// Lee la temperatura ILUSTRATIVA de la superficie que esta en el centro de
// la vista (raycast desde la camara) y la guarda para mostrarla en el panel.
function leerSuperficieMirada() {
  raycaster.setFromCamera(centroPantalla, camera);
  const hits = raycaster.intersectObjects(refs.termicas, false);
  if (hits.length > 0) {
    const tipo = hits[0].object.userData.tipoTermico;
    const temp = tempDeSuperficie(tipo, estadoActual);
    const nombre = { asfalto: 'Asfalto', cubierta: 'Cubierta', anden: 'Anden' }[tipo] || tipo;
    panel.tempTexto = `${nombre}: ${temp.toFixed(1)} °C`;
  } else {
    panel.tempTexto = 'Mira una superficie';
  }
}

// Detecta si la mirada (centro de camara) apunta a un pin de interes; si es
// asi, muestra el panel de detalle junto a ese pin. Solo activo cuando los
// pines son visibles (solucion + vista aerea).
function actualizarPinMirado() {
  if (!panelDet.malla || !refs.puntosInteres) return;
  if (!refs.puntosInteres.visible) {        // pines ocultos -> panel oculto
    panelDet.malla.visible = false;
    panelDet.idActual = null;
    return;
  }
  raycaster.setFromCamera(centroPantalla, camera);
  const hits = raycaster.intersectObjects(refs.puntosInteres.children, false);
  if (hits.length > 0) {
    const pi = hits[0].object.userData.pi;
    if (pi) {
      // Redibujar solo si cambio el pin mirado.
      if (panelDet.idActual !== pi.id) {
        dibujarPanelDetalle(pi);
        panelDet.idActual = pi.id;
      }
      // Colocar el panel FRENTE a la camara y PERPENDICULAR a la mirada, para
      // que se lea de frente aunque mires inclinado (en la vista aerea a 45°).
      // Se coloca en la direccion REAL de mirada (con cabeceo incluido) y se
      // orienta copiando la orientacion de la camara: asi queda "de cara" al
      // usuario sin importar cuanto incline la cabeza.
      const dist = 20;   // metros delante de la camara
      const camPos = new THREE.Vector3();
      camera.getWorldPosition(camPos);
      const camQuat = new THREE.Quaternion();
      camera.getWorldQuaternion(camQuat);
      const dir = new THREE.Vector3();
      camera.getWorldDirection(dir);          // direccion real de mirada
      // "Abajo" relativo a la camara, para bajar el panel un poco y no tapar el pin.
      const abajoCam = new THREE.Vector3(0, -1, 0).applyQuaternion(camQuat);
      panelDet.malla.position.copy(camPos)
        .addScaledVector(dir, dist)           // al frente, en la direccion de mirada
        .addScaledVector(abajoCam, 2.5);      // un poco por debajo del centro
      // Perpendicular a la mirada: el panel adopta la orientacion de la camara.
      panelDet.malla.quaternion.copy(camQuat);
      panelDet.malla.visible = true;
      return;
    }
  }
  panelDet.malla.visible = false;
  panelDet.idActual = null;
}

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  actualizarAnimaciones(dt);   // avanza transiciones Hoy<->Solucion
  actualizarCamaraAnim(dt);    // avanza la animacion de vista suelo<->aerea (escritorio)
  sondearBotonVista();         // boton A/X del mando VR -> alterna vista
  moverEscritorio(dt);
  moverVR(dt);                 // locomocion con joystick en VR (solo vista suelo)
  leerSuperficieMirada();
  dibujarPanel();          // redibuja el panel (throttled internamente)
  // Animar el aire ondulante si esta visible.
  if (refs.aire && refs.aire.visible) {
    refs.aire.material.uniforms.uTime.value = clock.elapsedTime;
  }
  actualizarHumo(dt);      // humo de exhostos (solo visible en Hoy)
  actualizarPinMirado();   // panel de detalle al mirar un pin (solo vista aerea)
  actualizarHudVR();       // panel de datos pegado a la cabeza (solo VR)
  actualizarMirillaVR();   // punto de apuntado en el centro de la vista (solo VR)
  renderer.render(scene, camera);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
