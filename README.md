# Prototipo VR — Isla de calor urbana

Prototipo 3D/WebXR que muestra, sobre una manzana ilustrativa, cómo una
intervención contra la isla de calor urbana cambia un tramo de ciudad.

Proyecto Integrado de Ingeniería · Universidad Nacional de Colombia, Facultad de Minas.
Zona de referencia: corredor del río Aburrá, sector estación Industriales (Medellín).

> **Importante:** la manzana, las temperaturas y las cifras son **ilustrativas /
> estimadas**. No son datos ni mediciones reales de la zona. Están pensadas para
> reemplazarse por datos reales cuando se decida la calle/manzana definitiva.

---

## Qué hace

- Escena 3D de una manzana (avenida, andenes, edificios de 2 a 8 pisos, árboles).
- Botón para alternar **"Hoy"** y **"Con la solución"** (cubiertas frías, andenes
  claros de alto albedo y árboles nuevos).
- **Modo térmico**: colorea cada superficie según su temperatura (paleta tipo inferno).
- **Panel de datos** flotante (visible en VR) y en pantalla, con la temperatura de la
  superficie que miras, las cifras del proyecto y la reducción esperada.
- **Aire ondulante** (calima) sobre el asfalto caliente, solo en "Hoy".
- **Control de hora del día** que mueve el sol, las sombras y el color del cielo.
- Funciona en **navegador de escritorio** (teclado + ratón) y en **gafas VR** (WebXR).

---

## Cómo correrlo en el computador

WebXR y los módulos de JavaScript **no funcionan abriendo el archivo con doble clic**
(esquema `file://`). Hay que servir la carpeta por HTTP. Es un solo comando.

### Opción A — con Python (ya viene en Linux y Mac)

1. Abre una terminal **dentro de esta carpeta** (la que contiene `index.html`).
2. Ejecuta:
   ```bash
   python3 -m http.server 8099
   ```
3. Abre en el navegador (Chrome o Edge recomendados):
   ```
   http://localhost:8099/index.html
   ```
4. Para detener el servidor: `Ctrl + C` en la terminal.

### Opción B — con Node (si no tienes Python)

```bash
npx serve -l 8099
```
Y abre `http://localhost:8099/index.html`.

> En `http://localhost` el navegador permite todo sin HTTPS. El HTTPS solo hace
> falta para abrirlo **desde las gafas** (ver más abajo).

---

## Controles

### Escritorio (navegador)
- **Clic** en la pantalla: captura el ratón para mirar alrededor.
- **W A S D**: caminar. **Esc**: soltar el ratón.
- Botón **"Ver: Hoy / Con la solución"** o tecla **E**: alternar escenario.
- Botón **"Modo: Realista / Térmico"** o tecla **T**: alternar vista térmica.
- Deslizador **"Hora del día"**: mover el sol y las sombras.
- La **mirilla** central indica a qué superficie se le muestra la temperatura.

### Gafas VR
- Botón **"ENTER VR"** (abajo) para entrar. La cámara queda fija en el centro
  (sin desplazamiento, para evitar mareo); giras la cabeza para mirar.
- **Gatillo** del mando: alternar "Hoy" / "Con la solución".
- **Botón lateral** (squeeze) del mando: alternar modo térmico.

---

## Cómo publicarlo en un enlace HTTPS (para abrirlo desde las gafas)

Las gafas VR **exigen HTTPS** para activar WebXR (`http://localhost` solo sirve en el
mismo computador). Para probar en gafas hay que subir la carpeta a un hosting con HTTPS.
Dos caminos gratuitos:

### Opción 1 — Netlify Drop (lo más rápido, sin cuenta técnica)

1. Entra a <https://app.netlify.com/drop>.
2. Arrastra **la carpeta del proyecto** (la que contiene `index.html`) a la página.
   - **No subas `node_modules`** (son 48 MB que no hacen falta). Si está, bórrala antes
     o deja que el `.gitignore` la excluya si publicas por Git.
3. Netlify te da un enlace `https://...netlify.app`.
4. Abre ese enlace **en el navegador de las gafas** y pulsa "ENTER VR".

### Opción 2 — GitHub Pages (si ya usan Git)

1. Sube el proyecto a un repositorio de GitHub (el `.gitignore` ya excluye `node_modules`).
2. En el repo: **Settings → Pages → Build and deployment → Deploy from a branch**,
   rama `main`, carpeta `/ (root)`.
3. GitHub publica en `https://<usuario>.github.io/<repo>/`.
4. Abre ese enlace en las gafas.

> Cualquier hosting estático con HTTPS sirve (Vercel, Cloudflare Pages, etc.).
> No hay backend: son solo archivos estáticos.

---

## Estructura del proyecto

```
.
├── index.html              Punto de entrada. Interfaz y carga de three.js (local).
├── src/
│   └── main.js             Todo el código de la escena 3D (comentado).
├── data/
│   ├── manzana.json        Geometría ILUSTRATIVA de la manzana. Editable / reemplazable.
│   └── config.js           Cifras del proyecto y temperaturas por superficie. Editable.
├── libs/
│   └── three/              Copia LOCAL de three.js (no requiere internet).
├── tools/
│   └── captura.mjs         Herramienta interna de revisión (capturas headless). No se publica.
├── README.md
└── .gitignore
```

---

## Qué se puede editar sin tocar código

Estos dos archivos están pensados para cambiarse a mano:

### `data/config.js` — cifras y temperaturas
- **Cifras del proyecto**: línea base (44,0 °C), m² de cubiertas, m² de andenes,
  número de árboles, reducción esperada. Aparecen en el panel.
- **Temperaturas por superficie** (°C): asfalto, cubierta oscura/fría, andén oscuro/claro.
  Alimentan el modo térmico y la temperatura que se muestra.
- **Escena**: hora inicial, altura de los ojos, y si el movimiento con WASD está activo.
- **Colores** de cada superficie en modo realista.

### `data/manzana.json` — geometría de la manzana
- Posición y tamaño de la avenida, los andenes, cada edificio (ancho, fondo, pisos) y
  cada árbol. Unidades en metros, origen (0,0) en el centro.
- Para usar una manzana **real** más adelante: reemplaza este archivo manteniendo la
  misma estructura de campos.

---

## Requisitos y notas técnicas

- No necesita instalar nada para **correrlo** (three.js va incluido en `libs/`).
- `node_modules/` solo existe si usaste la herramienta de capturas; **no** hace falta
  para la demo y **no** debe subirse al hosting.
- Pensado para ser liviano (objetivo 72 fps en gafas autónomas): pocos objetos,
  geometría simple, árboles con *instancing*, sombras de bajo coste, sin texturas grandes.
- Navegadores recomendados: Chrome o Edge (mejor soporte de WebXR).

---

## Mensaje de "WebXR NOT AVAILABLE"

Es normal en un computador sin gafas: significa que WebXR funciona pero no hay ningún
dispositivo VR conectado. El modo escritorio funciona igual. El botón cambiará a
"ENTER VR" al abrir el enlace HTTPS desde las gafas.
