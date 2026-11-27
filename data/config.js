// =============================================================
//  CONFIGURACION EDITABLE DEL PROTOTIPO
//  Proyecto Integrado de Ingenieria - UNAL Facultad de Minas
//  Isla de calor urbana - corredor rio Aburra, sector Industriales (Medellin)
//
//  TODO lo de este archivo son VALORES ILUSTRATIVOS / ESTIMADOS.
//  No son mediciones de la zona. Se pueden editar libremente.
// =============================================================

export const CONFIG = {

  // -----------------------------------------------------------
  // Cifras del proyecto (se muestran en el panel de datos)
  // -----------------------------------------------------------
  proyecto: {
    lstBaseMediana: 44.0,        // °C  mediana LST del nucleo (ilustrativa)
    lstEntorno: 38.8,            // °C  mediana LST del entorno
    diferencia: 5.2,             // °C  nucleo - entorno
    cubiertasFriasM2: 10000,     // m2  cubiertas frias (reflectancia >= 0.75)
    andenesAltoAlbedoM2: 6000,   // m2  andenes alto albedo (reflectancia >= 0.35)
    arboles: 120,                // numero de arboles de sombra
    reduccionMin: 0.2,           // °C  reduccion esperada minima (hipotesis)
    reduccionMax: 0.4            // °C  reduccion esperada maxima (hipotesis)
  },

  // -----------------------------------------------------------
  // Temperaturas ILUSTRATIVAS por tipo de superficie (°C)
  // Usadas para el "modo termico" (paleta tipo inferno) y para
  // la temperatura que se muestra de la superficie mirada.
  // Coherentes con una linea base cercana a 44 °C.
  // -----------------------------------------------------------
  temperaturas: {
    // Estado HOY
    asfalto:        46.0,   // calzada oscura, muy caliente
    cubiertaOscura: 47.0,   // laminas / cubiertas oscuras, lo mas caliente
    andenOscuro:    43.0,   // anden de concreto gris oscuro
    sueloArbol:     38.0,   // suelo sombreado por arbol existente

    // Estado CON LA SOLUCION
    cubiertaFria:   37.0,   // cubierta fria reflectante (baja mucho)
    andenClaro:     39.5,   // adoquin gris claro mate, alto albedo
    sueloArbolNuevo: 36.5,  // suelo sombreado por arbol nuevo

    // Rango para la paleta de color termico (min = azul/oscuro, max = amarillo)
    escalaMin: 35.0,
    escalaMax: 48.0
  },

  // -----------------------------------------------------------
  // Ambiente / escena
  // -----------------------------------------------------------
  escena: {
    horaInicial: 16.5,       // hora del dia (24h). 16.5 = 4:30 pm, luz de tarde
    camaraAlturaOjos: 1.6,   // m  altura de los ojos (de pie)
    movimientoEscritorio: true  // WASD en escritorio. Poner false para bloquear.
  },

  // -----------------------------------------------------------
  // Colores de las superficies en cada estado (modo "realista",
  // no termico). Hex. Se pueden ajustar al gusto.
  // -----------------------------------------------------------
  colores: {
    asfalto:        0x33322f,  // calzada (igual en ambos estados)
    cubiertaOscura: 0x3a3732,  // cubierta plana oscura (HOY)
    cubiertaLamina: 0x6b6257,  // cubierta de lamina (HOY)
    cubiertaFria:   0xeef0f2,  // cubierta fria reflectante (SOLUCION), casi blanca
    andenOscuro:    0x8c8880,  // anden de concreto gris (HOY)
    andenClaro:     0xcfcabf   // adoquin gris claro mate, alto albedo (SOLUCION)
  },

  // -----------------------------------------------------------
  // Cielo con degradado (domo). El color del cielo se interpola entre
  // "dia" (sol alto) y "tarde" (sol bajo) segun la hora. Hex.
  //   cenit   = color arriba (hacia el cielo)
  //   horizonte = color abajo (hacia el borde del suelo)
  // -----------------------------------------------------------
  cielo: {
    cenitDia:       0x4a86c5,  // azul medio arriba al mediodia
    horizonteDia:   0xbcd4e8,  // azul palido cerca del horizonte
    cenitTarde:     0x6f82ab,  // violeta/azul apagado arriba al atardecer
    horizonteTarde: 0xf0c48a,  // naranja calido en el horizonte al atardecer
    colorSolDisco:  0xfff2cf,  // color del disco del sol
    colorSolHalo:   0xffcf87   // color del halo/glow alrededor del sol
  },

  // -----------------------------------------------------------
  // Fachadas de los edificios (Fase 8, detalle por codigo, estilo maqueta).
  // Rejilla de ventanas en las 4 caras + planta baja distinta. Todo barato
  // (instancing). Ajustable sin tocar codigo.
  // -----------------------------------------------------------
  fachadas: {
    ventanaAncho:    1.4,    // m  ancho de cada ventana
    ventanaAlto:     1.6,    // m  alto de cada ventana
    separacionX:     3.2,    // m  distancia entre centros de ventana (horizontal)
    alturaPiso:      3.0,    // m  debe coincidir con PISO (una fila por piso)
    margenBorde:     1.6,    // m  margen libre en las esquinas de cada cara
    colorVentana:    0x2b3440,  // vidrio apagado (de dia / sin sol directo)
    colorVentanaSol: 0xffe6b0,  // reflejo calido del sol (al atardecer)
    colorMarco:      0x6b6358,  // marco/alfeizar
    colorPuerta:     0x3a342c    // puerta / vitrina a nivel de calle
  }
};
