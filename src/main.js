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
// Referencia al sol (luz direccional) y hora actual del dia.
let sol = null;
let horaActual = CONFIG.escena.horaInicial;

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
  ultimoDibujo: 0     // para no redibujar en cada frame
};

// Referencias a objetos que cambian entre estados (para no buscarlos cada vez).
const refs = {
  cubiertas: [],        // { mesh, esOscura } cada cubierta de edificio
  andenes: [],          // mallas de los andenes
  arbolesSolucion: null, // grupo con los arboles nuevos (oculto en 'hoy')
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
  renderer.xr.enabled = true;
  document.body.appendChild(renderer.domElement);

  // Boton para entrar a VR (aparece solo si el navegador/gafas lo soportan)
  document.body.appendChild(VRButton.createButton(renderer));

  // ---- Escena y cielo ---------------------------------------
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbcd4e8);      // cielo de tarde claro
  scene.fog = new THREE.Fog(0xcfe0ef, 90, 220);      // niebla suave a lo lejos

  // ---- Camara -----------------------------------------------
  camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.1, 500);

  // En VR el usuario esta de pie en el punto central. Usamos un "dolly"
  // (grupo) que contiene la camara, para posicionar al usuario sin romper
  // el seguimiento de cabeza de WebXR.
  const dolly = new THREE.Group();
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
  });

  // ---- Luces (tarde) ----------------------------------------
  construirLuces();

  // ---- Geometria de la manzana ------------------------------
  construirSuelo();
  construirAvenidaYAndenes();
  construirEdificios();

  // Arboles de HOY (siempre visibles).
  const arbolesHoy = construirArboles(manzana.arboles.posiciones);
  scene.add(arbolesHoy);

  // Arboles NUEVOS de la solucion (visibles solo en estado 'solucion').
  refs.arbolesSolucion = construirArboles(manzana.arboles_solucion.posiciones);
  refs.arbolesSolucion.visible = false;
  scene.add(refs.arbolesSolucion);

  // Aire ondulante (calima) sobre el asfalto, solo visible en 'hoy'.
  construirAire();

  // ---- Controles VR (botones del mando para alternar estado) ----
  configurarMandosVR();

  // ---- Panel de datos flotante (canvas 2D -> HUD + plano VR) ----
  crearPanel();

  // ---- Botones de interfaz en pantalla ----------------------
  document.getElementById('btn-estado').addEventListener('click', alternarEstado);
  document.getElementById('btn-termico').addEventListener('click', alternarTermico);

  // Deslizador de hora del dia.
  const slider = document.getElementById('hora-slider');
  slider.value = horaActual;
  slider.addEventListener('input', e => cambiarHora(parseFloat(e.target.value)));
  cambiarHora(horaActual); // inicializa la etiqueta

  // Aplicar el estado inicial ('hoy').
  aplicarEstado('hoy');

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

function construirLuces() {
  // Luz ambiental suave para que las sombras no queden negras.
  scene.add(new THREE.HemisphereLight(0xdce8f2, 0x9a8f7f, 1.15));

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

// Coloca el sol segun la hora del dia y ajusta color de luz y cielo.
// hora en formato 24h (p.ej. 16.5 = 4:30 pm).
function posicionarSolPorHora(sol, hora) {
  // Mapear 6h..18h a un arco de este (amanecer) a oeste (atardecer).
  const t = THREE.MathUtils.clamp((hora - 6) / 12, 0, 1); // 0..1
  const angulo = t * Math.PI;                              // 0..PI
  const altura = Math.sin(angulo);                         // alto al mediodia
  sol.position.set(Math.cos(angulo) * 60, 8 + altura * 65, 30);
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
  sol.intensity = 0.6 + 1.3 * altura;   // mas tenue cuando el sol esta bajo

  // Cielo: azul claro al mediodia, anaranjado/gris al atardecer.
  const cieloDia = new THREE.Color(0xbcd4e8);
  const cieloTarde = new THREE.Color(0xe7c6a0);
  const cielo = cieloDia.clone().lerp(cieloTarde, calidez * 0.8);
  if (scene) {
    scene.background = cielo;
    if (scene.fog) scene.fog.color.copy(cielo);
  }
}

function construirSuelo() {
  // Suelo base grande (tierra/relleno urbano) bajo todo.
  const geo = new THREE.PlaneGeometry(300, 300);
  const mat = new THREE.MeshStandardMaterial({ color: 0x9a9589, roughness: 1 });
  const piso = new THREE.Mesh(geo, mat);
  piso.rotation.x = -Math.PI / 2;
  piso.position.y = -0.02;
  piso.receiveShadow = true;
  scene.add(piso);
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

  // Andenes (aceras) a cada lado, ligeramente elevados.
  // Guardamos cada uno en refs.andenes para cambiar su color entre estados.
  const offsetX = av.ancho / 2 + an.ancho / 2;
  [-offsetX, offsetX].forEach(x => {
    const anden = new THREE.Mesh(
      new THREE.BoxGeometry(an.ancho, 0.18, an.largo),
      new THREE.MeshStandardMaterial({ color: CONFIG.colores.andenOscuro, roughness: 1 })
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

function construirEdificios() {
  const PISO = 3; // metros por piso
  // Paleta de colores de fachada neutros/calidos para variedad.
  const colores = [0xc9b8a3, 0xb7a894, 0xcdbfae, 0xa89a86, 0xbfae99];

  manzana.edificios.forEach((e, i) => {
    const altura = e.pisos * PISO;
    const geo = new THREE.BoxGeometry(e.ancho, altura, e.fondo);
    const mat = new THREE.MeshStandardMaterial({
      color: colores[i % colores.length],
      roughness: 0.9
    });
    const edificio = new THREE.Mesh(geo, mat);
    edificio.position.set(e.x, altura / 2, e.z);
    edificio.castShadow = true;
    edificio.receiveShadow = true;
    edificio.name = 'edificio';
    scene.add(edificio);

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
}

// Arboles con INSTANCING: una sola geometria para troncos y otra para copas,
// repetidas muchas veces de forma barata (clave para rendimiento en VR).
// Devuelve un THREE.Group con todo el conjunto (para poder ocultarlo).
function construirArboles(posiciones) {
  const grupo = new THREE.Group();
  const n = posiciones.length;
  if (n === 0) return grupo;

  const troncoGeo = new THREE.CylinderGeometry(0.18, 0.28, 2.6, 6);
  const troncoMat = new THREE.MeshStandardMaterial({ color: 0x5b4733, roughness: 1 });
  const troncos = new THREE.InstancedMesh(troncoGeo, troncoMat, n);
  troncos.castShadow = true;

  // Copa en dos niveles (icosaedros apilados) para que parezca follaje, no bola.
  const copaGeo = new THREE.IcosahedronGeometry(2.1, 1);
  const copaMat = new THREE.MeshStandardMaterial({ color: 0x4e7a3a, roughness: 1 });
  const copas = new THREE.InstancedMesh(copaGeo, copaMat, n);
  copas.castShadow = true;

  const copaGeo2 = new THREE.IcosahedronGeometry(1.5, 1);
  const copas2 = new THREE.InstancedMesh(copaGeo2, copaMat, n);
  copas2.castShadow = true;

  const m = new THREE.Matrix4();
  posiciones.forEach((p, i) => {
    m.makeTranslation(p.x, 1.3, p.z);        // tronco (centro a 1.3 m)
    troncos.setMatrixAt(i, m);
    m.makeTranslation(p.x, 3.8, p.z);        // copa inferior (mas ancha)
    copas.setMatrixAt(i, m);
    m.makeTranslation(p.x, 5.3, p.z);        // copa superior (mas pequena)
    copas2.setMatrixAt(i, m);
  });
  troncos.instanceMatrix.needsUpdate = true;
  copas.instanceMatrix.needsUpdate = true;
  copas2.instanceMatrix.needsUpdate = true;

  grupo.add(troncos, copas, copas2);
  return grupo;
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
function actualizarAire() {
  if (refs.aire) refs.aire.visible = (estadoActual === 'hoy' && !modoTermico);
}

// =============================================================
//  TOGGLE DE ESTADO: 'hoy' <-> 'solucion'
// =============================================================

// Aplica un estado (hoy/solucion): cambia la geometria que depende del estado
// (arboles nuevos) y repinta las superficies segun el modo actual.
function aplicarEstado(estado) {
  estadoActual = estado;
  const esSolucion = (estado === 'solucion');

  // Arboles nuevos: visibles solo en 'solucion'.
  if (refs.arbolesSolucion) refs.arbolesSolucion.visible = esSolucion;

  // Aire ondulante: solo en 'hoy' (y modo realista).
  actualizarAire();

  // Repintar superficies segun el modo de visualizacion actual.
  refrescarVisual();

  // Actualizar el texto del boton en pantalla.
  const btn = document.getElementById('btn-estado');
  if (btn) btn.textContent = esSolucion ? 'Ver: Con la solucion ✓' : 'Ver: Hoy';

  // Redibujar el panel para reflejar el nuevo escenario al instante.
  if (panel.canvas) dibujarPanel(true);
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

// Pinta todas las superficies termicas con su color de temperatura.
function pintarTermico() {
  refs.termicas.forEach(mesh => {
    const tipo = mesh.userData.tipoTermico;
    const temp = tempDeSuperficie(tipo, estadoActual);
    if (temp == null) return;
    // Guardar el color original la primera vez, para poder restaurarlo.
    if (mesh.userData.colorReal === undefined) {
      mesh.userData.colorReal = mesh.material.color.getHex();
    }
    mesh.material.color.copy(colorInferno(temp));
    mesh.material.metalness = 0.0; // sin brillos que confundan el color
  });
}

// Pinta todas las superficies con sus colores REALES segun el estado.
function pintarRealista() {
  const c = CONFIG.colores;
  const esSolucion = (estadoActual === 'solucion');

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
  refrescarVisual();
  const btn = document.getElementById('btn-termico');
  if (btn) btn.textContent = modoTermico ? 'Modo: Termico ✓' : 'Modo: Realista';
  // Mostrar u ocultar la leyenda de la paleta.
  const ley = document.getElementById('leyenda-termica');
  if (ley) ley.style.display = modoTermico ? 'flex' : 'none';
  // El aire ondulante solo se ve en 'hoy' y en modo realista.
  actualizarAire();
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
function configurarMandosVR() {
  for (let i = 0; i < 2; i++) {
    const control = renderer.xr.getController(i);
    control.addEventListener('selectstart', alternarEstado);
    control.addEventListener('squeezestart', alternarTermico);
    scene.add(control);
  }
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
  panel.malla.position.set(-1.8, 1.55, 8.2);
  panel.malla.rotation.y = THREE.MathUtils.degToRad(32);
  scene.add(panel.malla);

  dibujarPanel(true);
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

  // Nota de valores ilustrativos (siempre visible).
  y += 84;
  ctx.fillStyle = '#ffb35c';
  ctx.font = 'italic bold 16px system-ui, sans-serif';
  ctx.fillText('Valores ILUSTRATIVOS / estimados.', 32, y);
  ctx.fillStyle = '#9fb3c0';
  ctx.font = 'italic 14px system-ui, sans-serif';
  y += 24;
  ctx.fillText('No son mediciones de la zona. Hipotesis por verificar.', 32, y);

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

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  moverEscritorio(dt);
  leerSuperficieMirada();
  dibujarPanel();          // redibuja el panel (throttled internamente)
  // Animar el aire ondulante si esta visible.
  if (refs.aire && refs.aire.visible) {
    refs.aire.material.uniforms.uTime.value = clock.elapsedTime;
  }
  renderer.render(scene, camera);
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
