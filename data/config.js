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
  }
};
