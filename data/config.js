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
  // Ficha FISICA por superficie (lineamiento del anexo tecnico).
  // -----------------------------------------------------------
  // Estos son los valores de PROPIEDADES DE MATERIAL aprobados por el equipo,
  // tomados del documento "data/teoria_datos.md" (seccion 4.1 "Propiedades
  // radiativas y termicas por superficie" y Anexo A). NO son inventados:
  // vienen del modelo de balance de energia superficial y de las fichas de
  // producto (cubierta fria reflectancia >= 0.75; anden reflectancia >= 0.35).
  //
  // IMPORTANTE: las temperaturas que el prototipo MUESTRA (bloque
  // "temperaturas" de mas abajo) DERIVAN de estas propiedades: una superficie
  // con albedo alto (refleja mas sol) sale mas fria; la vegetacion transpira
  // (EF alta) y por eso sale fria. Aqui NO se calcula nada en vivo (eso seria
  // un motor de fisica, "fase 2" opcional del documento); esta ficha queda
  // como RESPALDO documentado que ancla cada temperatura a su fisica y permite
  // explicar el "por que" ante el jurado.
  //
  // Significado de cada propiedad (ver seccion 2.2 del documento):
  //   albedoHoy / albedoSolucion: fraccion de luz solar REFLEJADA (0..1).
  //     Mas albedo = menos sol absorbido = mas fria. Es la palanca central.
  //     "Hoy" = Zona A (estado actual); "Solucion" = Zona B (intervenida).
  //   emisividad (e): eficiencia con que la superficie EMITE su calor (0..1).
  //     Casi todo material urbano: 0.85-0.95.
  //   capacidadTermica (C): energia para subir 1 m2 un grado [J/(m2*K)].
  //     Es la "memoria termica" (el asfalto sigue tibio de noche).
  //   fraccionSuelo (f_G): fraccion de la energia que se guarda en el material.
  //   EF: fraccion evaporativa. Cuanta energia se va en EVAPOTRANSPIRACION
  //     (las plantas transpiran) en vez de calentar el aire. 0 = nada (asfalto);
  //     0.7-0.85 = copa de arbol frondoso. Por eso lo verde sale frio.
  //   NDVI: indice de vegetacion (0..1). Mas NDVI = mas EF (vegetacion sana).
  // -----------------------------------------------------------
  fisica: {
    cubierta: {
      albedoHoy: 0.15, albedoSolucion: 0.75,   // oscura -> cubierta fria reflectante
      emisividad: 0.90, capacidadTermica: 2.0e5, fraccionSuelo: 0.10,
      EF: 0.00, NDVI: 0.10
    },
    anden: {
      albedoHoy: 0.25, albedoSolucion: 0.38,   // gris oscuro -> claro mate (no blanco)
      emisividad: 0.90, capacidadTermica: 3.0e5, fraccionSuelo: 0.20,
      EF: 0.00, NDVI: 0.10
    },
    asfalto: {
      albedoHoy: 0.08, albedoSolucion: 0.08,   // no cambia con la intervencion
      emisividad: 0.95, capacidadTermica: 3.5e5, fraccionSuelo: 0.30,
      EF: 0.00, NDVI: 0.10
    },
    zonaVerde: {
      albedoHoy: 0.18, albedoSolucion: 0.20,   // suelo con pasto
      emisividad: 0.95, capacidadTermica: 2.5e5, fraccionSuelo: 0.15,
      EF: 0.50, NDVI: 0.40                      // EF 0.40-0.60 (se toma el medio)
    },
    copaArbol: {
      albedoHoy: null, albedoSolucion: 0.20,    // "Hoy" no hay arboles nuevos
      emisividad: 0.95, capacidadTermica: 1.5e5, fraccionSuelo: 0.05,
      EF: 0.78, NDVI: 0.70                       // EF 0.70-0.85; NDVI copa 0.60-0.80
    }
  },

  // -----------------------------------------------------------
  // Temperaturas ILUSTRATIVAS por tipo de superficie (°C)
  // Usadas para el "modo termico" (paleta tipo inferno) y para
  // la temperatura que se muestra de la superficie mirada.
  // Coherentes con una linea base cercana a 44 °C y CALIBRADAS para caer en
  // las metas de ΔT del documento (seccion 9: cubierta 8-12, anden 4-7,
  // sombra 6-10). Derivan de la ficha "fisica" de arriba.
  // -----------------------------------------------------------
  temperaturas: {
    // Estado HOY
    asfalto:        46.0,   // calzada oscura (albedo 0.08), muy caliente
    cubiertaOscura: 47.0,   // laminas / cubiertas oscuras (albedo 0.15), lo mas caliente
    // anden "hoy" subido de 43 -> 44 para que ΔT anden (44 -> 39.5 = 4.5 °C)
    // entre en la meta de calibracion 4-7 °C (documento seccion 9). Coherente
    // con el albedo bajo del anden oscuro (0.25) y con la LST base (44 °C).
    andenOscuro:    44.0,   // anden de concreto gris oscuro (albedo 0.25)
    sueloArbol:     38.0,   // suelo sombreado por arbol existente

    // Estado CON LA SOLUCION
    cubiertaFria:   37.0,   // cubierta fria reflectante (albedo 0.75), baja mucho
    andenClaro:     39.5,   // adoquin gris claro mate (albedo 0.38), alto albedo
    sueloArbolNuevo: 36.5,  // suelo sombreado por arbol nuevo

    // Temperaturas ILUSTRATIVAS de otras superficies para el modo termico
    // "todo teñido" (paredes, vegetacion, vehiculos). En °C.
    paredEdificio:  42.0,   // fachadas tibias (gradiente: mas calientes abajo)
    vegetacion:     33.0,   // arboles/plantas FRIAS (transpiran) -> salen moradas
    vehiculo:       44.0,   // carroceria tibia al sol

    // Rango para la paleta de color termico (min = azul/oscuro, max = amarillo)
    escalaMin: 32.0,
    escalaMax: 48.0,

    // Modo termico "realista" (shader): variacion por ruido para que no se vea
    // plano, como una termografia real. En grados C de amplitud.
    ruidoAmplitud: 1.6,     // °C  cuanto varia la temperatura por las manchas
    ruidoEscala: 0.25,      // frecuencia del ruido (mayor = manchas mas pequenas)

    // Enfriamiento del suelo bajo/cerca de los arboles de la solucion (la
    // "sombra fresca"). Solo afecta a superficies horizontales (asfalto, andenes).
    enfriamientoArbol: 7.0, // °C  cuanto baja la temperatura justo bajo un arbol
    radioEnfriamiento: 5.0  // m  hasta que distancia del tronco llega el frescor
  },

  // -----------------------------------------------------------
  // Ambiente / escena
  // -----------------------------------------------------------
  escena: {
    horaInicial: 12.0,       // hora del dia (24h). 12 = mediodia (sol alto, sin contraluz)
    camaraAlturaOjos: 1.6,   // m  altura de los ojos (de pie)
    movimientoEscritorio: true  // WASD en escritorio. Poner false para bloquear.
  },

  // -----------------------------------------------------------
  // Locomocion en VR (mando). Movimiento CONTINUO con el joystick, igual que
  // WASD en escritorio, pero SOLO en vista de suelo (en la vista aerea el
  // usuario se queda en el mirador). Ojo: el movimiento continuo puede marear
  // a algunas personas; si molesta, bajar la velocidad o poner movimiento:false.
  // -----------------------------------------------------------
  vr: {
    movimiento: true,   // activar/desactivar locomocion con joystick en VR
    velocidad: 3.0,     // m/s  velocidad de desplazamiento (suave, menos mareo)
    zonaMuerta: 0.15    // ignora empujes pequenos del joystick (evita deriva)
  },

  // -----------------------------------------------------------
  // Camara aerea (vista panoramica tipo "mirador"). Un toggle alterna entre
  // la vista de SUELO (actual, a la altura de los ojos) y esta vista ELEVADA
  // e inclinada, pensada para apreciar las cubiertas frias y el contraste
  // Hoy/Solucion desde arriba. Ajustable sin tocar codigo.
  // -----------------------------------------------------------
  camaraAerea: {
    altura: 45,          // m  a que altura se eleva el mirador
    distancia: 55,       // m  cuanto se aleja hacia atras (eje +Z) para ver la manzana
    inclinacionGrados: 45, // grados de cabeceo hacia abajo (0=horizonte, 90=cenital)
    miraY: 8             // m  altura del punto al que apunta (centro de la manzana)
  },

  // -----------------------------------------------------------
  // HUD del panel de datos en VR. En escritorio el panel esta clavado en el
  // mundo (abajo-izquierda) y ademas hay un HUD en pantalla. En VR eso no sirve
  // (el usuario gira la cabeza y el panel se queda atras), asi que el panel se
  // "engancha" a la camara: queda fijo en una esquina de la vista y SIGUE la
  // cabeza. Estos valores son la posicion LOCAL respecto a la camara (metros).
  // -----------------------------------------------------------
  hudVR: {
    x: -0.42,     // m  desplazamiento a la izquierda (negativo = izquierda)
    y: -0.32,     // m  desplazamiento hacia abajo (negativo = abajo)
    z: -1.1,      // m  distancia delante de la cara (negativo = al frente)
    escala: 0.9   // factor de tamano del panel enganchado (1 = tamano base 1.1 m)
  },

  // -----------------------------------------------------------
  // Mirilla (punto de apuntado) en VR. En escritorio la mirilla es el punto
  // blanco del DOM (#mirilla), pero en VR el DOM no se ve, asi que se dibuja un
  // punto 3D pegado al centro de la vista para saber a donde apunta la cabeza
  // (ayuda a apuntar a los pines). Solo visible en VR.
  // -----------------------------------------------------------
  mirillaVR: {
    distancia: 2.0,   // m  a que distancia del ojo flota el punto
    tamano: 0.012,    // m  radio aparente del punto (pequeno, discreto)
    color: 0xffffff,  // color del punto
    opacidad: 0.85    // transparencia (0..1)
  },

  // -----------------------------------------------------------
  // Texturas PROCEDURALES (dibujadas por codigo en canvas, ligeras, estilo
  // maqueta). No son imagenes externas (respeta "todo local" y 72 fps).
  // -----------------------------------------------------------
  texturas: {
    ladrillo: {
      // Colores base de ladrillo por edificio (se reparten). Tonos Medellin.
      colores: [0x9c5a43, 0xb06a4e, 0x8a5038, 0xa36248, 0x7d4a37],
      mortero: 0xd9cbb8,   // color de la junta (mortero claro)
      filas: 16,           // filas de ladrillo por textura
      columnas: 8          // ladrillos por fila
    },
    suelo:  { base: 0x9a9589, variacion: 0x8a8578 },  // suelo terroso con manchas
    anden:  { base: 0x8c8880, junta: 0x6f6b64 }       // adoquin con juntas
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
  // Montañas del valle de Aburra (ambiente Medellin). Laderas a este y oeste,
  // mas bajas hacia norte/sur. Varias capas a distinta distancia con verdes
  // progresivamente mas oscuros (las lejanas, mas oscuras). Geometria simple,
  // sin texturas. Ajustable sin tocar codigo.
  // -----------------------------------------------------------
  montanas: {
    // Cada capa: distancia (x) del centro, altura base, y color (verde).
    // Las mas lejanas van mas oscuras y mas altas.
    capas: [
      { distancia: 102, altura: 40, color: 0x6f9b5a, cimas: 13 },  // cercana, verde claro
      { distancia: 142, altura: 65, color: 0x4f7d49, cimas: 11 },  // media
      { distancia: 187, altura: 90, color: 0x33573a, cimas: 9 }    // lejana, verde oscuro
    ],
    largoValle: 320,       // m  cuanto se extienden las cadenas en z (norte-sur)
    caidaNorteSur: 0.55    // 0..1  cuanto bajan las montañas hacia los extremos z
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
  // Fachadas de los edificios (detalle por codigo, estilo maqueta).
  // Rejilla de ventanas en las 4 caras + planta baja distinta. Todo barato
  // (instancing). Ajustable sin tocar codigo.
  // -----------------------------------------------------------
  fachadas: {
    ventanaAncho:    1.4,    // m  ancho de cada ventana
    ventanaAlto:     1.6,    // m  alto de cada ventana
    separacionX:     3.2,    // m  distancia entre centros de ventana (horizontal)
    alturaPiso:      3.0,    // m  debe coincidir con PISO (una fila por piso)
    margenBorde:     1.6,    // m  margen libre en las esquinas de cada cara
    colorVentana:    0x9fc4e0,  // vidrio azul claro (reflejo del cielo de dia)
    colorVentanaSol: 0xffd9a0,  // reflejo calido del cielo al atardecer
    colorMarco:      0x6b6358,  // marco/alfeizar
    colorPuerta:     0x3a342c    // puerta / vitrina a nivel de calle
  },

  // -----------------------------------------------------------
  // (EN PAUSA) Edificios .glb de Kenney. Se dejaron de usar porque el techo y
  // las paredes comparten una sola malla/textura y daban problemas. El respaldo
  // del codigo esta en _guardado-glb-edificios/. Para retomarlo, ver ese LEEME.
  // -----------------------------------------------------------

  // -----------------------------------------------------------
  // Arboles .glb (Kenney Nature Kit, CC0). Se reparten al azar entre los
  // tipos de la lista, con variacion de tamano y giro para que no haya dos
  // iguales. Se cargan con instancing (una instancia por tipo) por rendimiento.
  // -----------------------------------------------------------
  arboles: {
    carpeta: './assets/naturaleza/',
    // Tipos a mezclar (sin extension). Mezcla aleatoria entre ellos. Para dar
    // MAS peso a un tipo, se repite en la lista (aqui tree_detailed sale mas).
    tipos: ['tree_detailed', 'tree_detailed', 'tree_detailed', 'tree_oak', 'tree_fat'],
    alturaBase: 6.5,      // m  altura objetivo del arbol (se escala a esto)
    variacionAltura: 0.15 // +-15% de tamano aleatorio por arbol
  },

  // -----------------------------------------------------------
  // Vegetacion EXTRA que aparece SOLO en la solucion (arbustos, flores, pasto),
  // para reforzar el contraste "mas verde = menos calor". Modelos .glb de
  // Kenney Nature Kit (CC0). Se instancian y crecen en la transicion.
  // -----------------------------------------------------------
  vegetacion: {
    carpeta: './assets/naturaleza/',
    arbustos: {
      tipos: ['plant_bushDetailed', 'plant_bush', 'plant_bushLarge'],
      alturaBase: 0.9,        // m  alto objetivo del arbusto
      porArbol: 3,            // cuantos arbustos alrededor de cada arbol
      radio: 2.2              // m  a que distancia del tronco se reparten
    },
    flores: {
      tipos: ['flower_purpleA', 'flower_redA', 'flower_yellowA',
              'flower_purpleB', 'flower_redB', 'flower_yellowB'],
      alturaBase: 0.5,        // m  alto objetivo de la flor
      porArbol: 4             // cuantas flores cerca de cada arbol
    },
    pasto: {
      tipos: ['grass', 'grass_large'],
      alturaBase: 0.6,        // m  alto objetivo del pasto
      cantidad: 60            // matas de pasto repartidas por los andenes
    },
    // Franja de cesped continua bajo cada hilera de arboles, que senaliza el
    // "corredor verde". Un plano verde a lo largo del anden (x = +-centroX).
    franja: {
      color: 0x4e7a3a,   // verde cesped
      ancho: 4.2,        // m  ancho de la franja (anden mas ancho ahora)
      centroX: 10,       // m  posicion en x (coincide con la hilera de arboles)
      margenLargo: 6     // m  cuanto se acorta respecto al largo de la avenida
    }
  },

  // -----------------------------------------------------------
  // Vehiculos .glb (Kenney Car Kit, CC0). QUIETOS en la calzada, los mismos en
  // Hoy y Solucion. Se ocultan en modo termico (no tienen temperatura). El humo
  // de los exhostos se ve SOLO en "Hoy". Posiciones en data/manzana.json.
  // -----------------------------------------------------------
  vehiculos: {
    carpeta: './assets/vehiculos/',
    textura: 'Textures/colormap.png',
    largoObjetivo: 4.6,   // m  largo real al que se escala cada vehiculo (base)
    carrilX: 3.5,         // m  desplazamiento del centro del carril respecto al eje
    // Factor de escala por tipo (multiplica el largoObjetivo). Util para que los
    // vehiculos grandes (camiones) no queden igualados a los autos pequenos.
    escalaPorTipo: {
      delivery: 1.5       // el furgon de reparto, 50% mas grande que un auto
    },
    humo: {
      porVehiculo: 14,    // particulas de humo por vehiculo (ligero para VR)
      color: 0x555555,    // gris del humo
      tamano: 1.3,        // m  tamano de cada particula (visible a distancia de calle)
      altura: 2.2,        // m  cuanto sube el humo antes de desvanecerse
      velocidad: 0.5      // m/s  velocidad de ascenso
    }
  },

  // -----------------------------------------------------------
  // Mobiliario urbano (postes de luz, bancas, semaforos). Geometria simple por
  // codigo, instanciada, en ambos estados. Se tiñe en modo termico. Repartido
  // por el borde exterior de los andenes (x ~ +-bordeX) para no pisar arboles.
  // -----------------------------------------------------------
  mobiliario: {
    bordeX: 13.5,        // m  posicion en x (borde del anden, lado edificios)
    postes: {
      cantidadPorLado: 5,   // postes de luz por acera
      altura: 5.5,          // m
      color: 0x3a3d42,      // gris oscuro metalico
      colorLampara: 0xfff1c0 // tono calido de la luminaria
    },
    bancas: {
      cantidadPorLado: 3,
      color: 0x6b5438       // madera
    },
    semaforos: {
      // Pocos, cerca de los extremos de la avenida (como en una interseccion).
      altura: 5.0,
      color: 0x2e3135
    }
  },
  // estado 'solucion', en ambas vistas (suelo y aerea). Cada punto es un pin
  // flotante con TITULO siempre visible; al MIRARLO se despliega un panel con
  // los DETALLES. Datos ILUSTRATIVOS (se afinan en la fase de datos reales).
  //   pos: [x, y, z] donde flota el pin (y = altura sobre el suelo).
  //   color: color del pin/acento del panel.
  //   detalle: lineas que se muestran al mirar el pin.
  // -----------------------------------------------------------
  puntosInteres: [
    {
      id: 'cubiertas',
      titulo: 'Cubiertas frias',
      pos: [-23, 27, -11],      // sobre el tejado del edificio mas alto (oeste)
      color: 0x7fc8e8,
      detalle: [
        'Membrana / pintura reflectante (albedo 0.15 -> 0.75)',
        'Reflejan el sol: absorben ~480 W/m2 menos de calor',
        'Superficie: de 47 C (oscura) a 37 C (ΔT 10 C)',
        'Area intervenida: 10.000 m2',
        'Menos calor acumulado y reirradiado a la calle'
      ]
    },
    {
      id: 'andenes',
      titulo: 'Andenes de alto albedo',
      pos: [10, 8, 6],          // sobre el anden este, por encima de las copas
      color: 0xcfcabf,
      detalle: [
        'Adoquin claro mate (albedo 0.25 -> 0.38)',
        'Claro mate, no blanco: no deslumbra al peaton',
        'Superficie: de 44 C (oscuro) a 39.5 C (ΔT 4.5 C)',
        'Area intervenida: 6.000 m2',
        'Menos calor al peaton a nivel de calle'
      ]
    },
    {
      id: 'arboles',
      titulo: 'Arborizacion',
      pos: [-10, 7, 18],        // sobre la hilera de arboles oeste
      color: 0x4e7a3a,
      detalle: [
        '120 arboles de sombra en el corredor',
        'Sombra: intercepta el sol antes de llegar al suelo',
        'Suelo bajo la copa ~36.5 C (vs 46 C al sol)',
        'Evapotranspiracion: la copa transpira y refresca el aire',
        'Mejora el confort termico del anden'
      ]
    }
  ]
};
