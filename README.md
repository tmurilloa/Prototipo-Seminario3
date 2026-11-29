# Prototipo VR — Isla de calor urbana

Prototipo 3D / realidad virtual que muestra, sobre una manzana ilustrativa, cómo una
intervención contra la **isla de calor urbana** cambiaría un tramo de ciudad.

Materia **Seminario 3** · Universidad Nacional de Colombia, Facultad de Minas · **Grupo 7**.
Zona de referencia: corredor del río Aburrá, sector estación Industriales (Medellín).

**▶ Pruébalo aquí:** <https://tmurilloa.github.io/Prototipo-Seminario3/>
(Mejor en Chrome o Edge. Con gafas VR, abre ese enlace en el navegador de las gafas y
pulsa "ENTER VR".)

> **Importante:** la manzana, las temperaturas y las cifras son **ilustrativas /
> estimadas**. No son datos ni mediciones reales de la zona. Están pensadas para
> reemplazarse por datos reales cuando se decida la calle/manzana definitiva.

---

## Qué muestra

Un tramo de avenida estilo Medellín (edificios de ladrillo, andenes, árboles, tráfico,
rodeado por las montañas del valle) con un interruptor entre dos escenarios:

- **"Hoy"**: cubiertas oscuras, andenes de concreto, pocos árboles, aire caliente sobre
  el asfalto y humo del tráfico.
- **"Con la solución"**: cubiertas frías reflectantes, andenes de alto albedo, un
  corredor verde con muchos árboles y vegetación, y el aire más limpio.

Además incluye:

- **Modo térmico**: tiñe toda la escena como una cámara termográfica (morado = frío,
  amarillo = caliente). Se ve cómo la solución enfría las superficies y cómo la sombra
  de los árboles refresca el suelo.
- **Dos vistas**: una **aérea** (para ver toda la manzana y las cubiertas desde arriba)
  y una **a nivel de calle** (para recorrer el corredor). La simulación arranca en la
  vista aérea.
- **Carteles informativos** sobre cada parte de la solución (cubiertas frías, andenes de
  alto albedo, arborización), con sus datos.
- **Control de la hora del día** que mueve el sol, las sombras y el color del cielo.
- **Panel de datos** siempre visible con las cifras del proyecto.

---

## Cómo se usa

### En el computador (ratón y teclado)
- **Clic** en la pantalla para mirar alrededor con el ratón.
- **V** — cambiar entre vista **aérea** y vista a **nivel de calle**.
- **W A S D** — caminar (solo a nivel de calle).
- **E** — alternar **"Hoy"** / **"Con la solución"**.
- **T** — activar / desactivar el **modo térmico**.
- **Esc** — soltar el ratón.
- Deslizador **"Hora del día"** — mover el sol y las sombras.
- En la vista aérea, apunta con la mira central a un **cartel** para ver su información.

### En gafas VR
- Pulsa **"ENTER VR"**. La cámara queda fija (sin desplazarse, para evitar mareo);
  giras la cabeza para mirar.
- **Gatillo** del mando — alternar "Hoy" / "Con la solución".
- **Botón lateral** (squeeze) — alternar el modo térmico.
- **Botón A/X** — cambiar entre vista aérea y a nivel de calle.

---

## Tecnologías

- **[three.js](https://threejs.org)** (WebGL) para el 3D, incluido localmente.
- **WebXR** para la realidad virtual en el navegador.
- HTML + JavaScript (módulos ES). **Sin frameworks ni servidores**: son archivos
  estáticos que corren en cualquier navegador moderno.
- Gráficos en estilo **maqueta low-poly**. Las texturas (ladrillo, adoquín, suelo) y los
  efectos (cielo, calor, humo, termografía) se generan por código, sin imágenes pesadas,
  para que funcione fluido incluso en gafas autónomas.

---

## Créditos

- Desarrollado por el **Grupo 7** de la materia **Seminario 3**, Universidad Nacional de
  Colombia — Facultad de Minas.
- Modelos 3D (árboles, plantas, vehículos) de **[Kenney](https://kenney.nl)**, bajo
  licencia **CC0** (dominio público).
- Motor gráfico **three.js**, bajo licencia **MIT**.

---

## Licencia

El código de este prototipo se publica bajo licencia **MIT** (ver archivo `LICENSE`).
Los assets de terceros conservan sus propias licencias (Kenney: CC0; three.js: MIT).
