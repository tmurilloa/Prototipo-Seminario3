# Lógica del balance energético superficial y guía de implementación para la simulación WebXR / Three.js

**Proyecto:** Implementación de estrategias urbanas sostenibles para la mitigación del fenómeno de isla de calor urbana en el corredor del río Medellín, sector Estación Industriales.

**Curso:** Fundamentos de Proyectos en Ingeniería — Facultad de Minas. **Documento:** anexo técnico de física y lógica de simulación.

**Uso:** este documento es la especificación física que el desarrollo de la simulación (WebXR + Three.js) debe implementar. La sección 7 es la que se programa; las secciones 2 a 6 son su justificación física y matemática.

## 0. Cómo usar este documento

El documento entrega cuatro cosas, en este orden:

1. **El modelo físico** (sección 2): la ecuación de balance de energía superficial y el significado de cada término.
2. **Las variables y parámetros** (secciones 3 y 4): qué se mide, qué se supone, con qué valores numéricos, y qué significa cada variable y sub-variable.
3. **Las ecuaciones de evolución** (secciones 5 y 6): cómo cambia la temperatura de cada superficie con el tiempo, incluida la evapotranspiración de las plantas.
4. **El paso a paso de implementación** (secciones 7 y 8): cómo se traduce todo esto a objetos, propiedades de material y un bucle de cálculo en Three.js dentro de WebXR.

La simulación representa **dos zonas gemelas** —una no intervenida (Zona A) y una intervenida (Zona B)— con **geometría idéntica** y el mismo forzamiento solar. Lo único que cambia entre ellas son las propiedades de las superficies (albedo, emisividad, capacidad térmica, vegetación). Por eso la diferencia de temperatura entre A y B es atribuible a la intervención, y no a la geometría.

## 1. Objetivo y alcance

**Objetivo.** Reproducir, en una escena 3D interactiva, cómo el balance de energía superficial explica la diferencia térmica entre un entorno urbano convencional y uno intervenido con cubiertas frías, andenes de alto albedo y arborización.

**Qué modela.** La *temperatura superficial* (LST, Land Surface Temperature) de cada material, que es exactamente la variable que el proyecto midió con Landsat (44,0 °C de mediana, anomalía +5,2 °C) y la que se medirá con la cámara termográfica en la maqueta. La simulación y la maqueta física miden lo mismo: no son dos cosas distintas, son dos escalas del mismo modelo.

**Qué NO modela.** No es un modelo atmosférico de mesoescala ni un modelo de calidad del aire. No calcula la temperatura del aire a escala de barrio (la reducción de 0,2–0,4 °C del núcleo) como resultado emergente: la temperatura del aire es una *entrada* del modelo, no una salida. Esta limitación es la misma que ya declara la Entrega 1 y debe respetarse en la presentación.

## 2. Marco físico: el balance de energía superficial

### 2.1 Ecuación maestra

El punto de partida es la ecuación de balance de energía de una superficie, que la Entrega 1 ya enuncia:

Rn = (1 − α)·K↓ + L↓ − ε·σ·Ts⁴ = H + LE + G

donde Rn es la radiación neta, y el lado derecho reparte esa energía en tres flujos: calor sensible, calor latente y calor al suelo. Despejando por componentes:

Energía que llega y sale (radiación):
 K\* = (1 − α)·K↓ → onda corta neta (absorbida)
 L\* = L↓ − ε·σ·Ts⁴ → onda larga neta
 Rn = K\* + L\* → radiación neta

Reparto de esa energía (flujos turbulentos y de suelo):
 Rn = H + LE + G
 H = calor sensible (calienta el aire)
 LE = calor latente (evapotranspiración: la energía que usan las plantas)
 G = calor al suelo (almacenamiento térmico del material)

### 2.2 Significado de cada término

|  |  |  |
| --- | --- | --- |
| **Término** | **Nombre** | **Qué representa físicamente** |
| K↓ | Radiación solar entrante | Onda corta que llega del sol (W/m²). Depende de la hora, la latitud y la nubosidad. |
| α | Albedo | Fracción de K↓ que la superficie **refleja**. α=0,75 refleja el 75 %; α=0,15 refleja solo el 15 % y absorbe el 85 %. |
| K↑ = α·K↓ | Radiación reflejada | La parte de la energía solar que rebota sin calentar la superficie. **Aquí actúan las cubiertas frías y los andenes claros.** |
| L↓ | Radiación atmosférica entrante | Onda larga que emite la atmósfera hacia la superficie. Depende de la temperatura y la humedad del aire. |
| ε | Emisividad | Eficiencia con que la superficie emite calor. Casi todos los materiales urbanos: 0,85–0,95. |
| ε·σ·Ts⁴ | Radiación emitida | Onda larga que la superficie emite al espacio (ley de Stefan–Boltzmann). **Crece con la cuarta potencia de la temperatura**: es el principal mecanismo de enfriamiento. |
| H | Calor sensible | Energía que pasa de la superficie al aire por convección. Calienta el aire. |
| LE | Calor latente | Energía que las plantas usan para **transpirar** (evapotranspiración). No calienta el aire: se va como vapor de agua. **Aquí actúa la vegetación.** |
| G | Calor al suelo | Energía que se almacena en el material. Es la "memoria térmica": se libera después, cuando el sol baja. |
| σ | Constante de Stefan–Boltzmann | 5,67 × 10⁻⁸ W·m⁻²·K⁻⁴. |
| Ts, Ta | Temperatura de superficie y del aire | En Kelvin en las ecuaciones (Ts[K] = Ts[°C] + 273,15). |

### 2.3 Por qué esta estructura ya la dominan: la analogía con Hidrología

El balance de energía superficial es matemáticamente el mismo objeto que el balance hídrico que se usa en Hidrología. Esto no es una coincidencia didáctica: es la razón por la que la formulación es defendible.

|  |  |  |
| --- | --- | --- |
| **Balance hídrico (Hidrología)** | **Balance de energía (este proyecto)** | **Papel** |
| P = Q + AET + ΔS | Rn = H + LE + G | Ecuación de conservación con reparto en tres salidas |
| P (precipitación) | Rn (radiación neta) | Entrada del sistema |
| Q (escorrentía) | H (calor sensible) | Salida rápida |
| AET (evapotranspiración) | LE (calor latente) | **El mismo proceso físico, medido en mm/día o en W/m²** |
| ΔS (almacenamiento) | G (calor al suelo) | Memoria del sistema |
| Índice API (humedad antecedente) | Temperatura previa Ts | Estado que modula la respuesta |
| Bucket de dos reservorios | Inercia térmica C | Modelo de almacenamiento |

**El aporte directo de Hidrología** es doble: (1) el método para calcular LE —que es la evapotranspiración— mediante **Priestley–Taylor**, que ya se calibró; y (2) la disciplina de cerrar balances y declarar residuos, que es lo que hace honesto el modelo.

## 3. Variables y parámetros

### 3.1 Clasificación de variables

|  |  |  |  |  |
| --- | --- | --- | --- | --- |
| **Tipo** | **Variable** | **Símbolo** | **Unidad** | **Origen en la simulación** |
| Estado (se calculan) | Temperatura de superficie | Ts | °C | Se integra en el bucle (variable principal) |
| Radiación neta | Rn | W/m² | Se calcula por frame |  |
| Flujos H, LE, G | H, LE, G | W/m² | Se calculan por frame |  |
| Forzamiento (entran) | Radiación solar entrante | K↓ | W/m² | Posición solar + hora |
| Temperatura del aire | Ta | °C | Slider / serie IDEAM |  |
| Humedad relativa | RH | % | Slider / serie IDEAM |  |
| Velocidad del viento | u | m/s | Slider / ERA5 |  |
| Propiedades de material (constantes por mesh) | Albedo | α | – | Sección 4.1 |
| Emisividad | ε | – | Sección 4.1 |  |
| Capacidad térmica areal | C | J/(m²·K) | Sección 4.1 |  |
| Vegetación | Índice de vegetación | NDVI | – | Sección 4.2 |
| Fracción evaporativa | EF | – | Función de NDVI |  |

### 3.2 Variables atmosféricas de complejidad (fase 2)

El modelo funciona con K↓ y Ta. Para "complejizarlo" como pide el objetivo, se añaden de forma opcional, en este orden de prioridad:

|  |  |  |  |
| --- | --- | --- | --- |
| **Variable** | **Símbolo** | **Efecto físico** | **Prioridad** |
| Velocidad del viento | u | Aumenta el calor sensible H (más convección) y enfría la superficie. Es la variable de mayor impacto después del albedo. | Alta |
| Humedad relativa / presión de vapor | RH, e | Aumenta L↓ (nubes y vapor emiten onda larga) y reduce la evapotranspiración. | Alta |
| Nubosidad | n | Reduce K↓ y aumenta L↓. Modula el ciclo diurno. | Media |
| Humedad del suelo | θ | Controla cuánta agua disponible tienen las plantas: modula EF. | Media |
| Fase ENSO | ONI | Modula la línea base (+0,7 °C en El Niño, −0,8 °C en La Niña), ya cuantificado en el estudio. | Baja (escenario) |

### 3.3 Explicación de las variables principales

La forma más útil de entender el modelo es pensarlo como un **presupuesto de energía**: entra por un lado y se reparte en tres gastos. Cada variable decide una parte del reparto.

INGRESO: Rn = (1−α)·K↓ + L↓ − ε·σ·Ts⁴
GASTOS: Rn = H + LE + G

 α → cuánto entra (albedo)
 ε → cuánto se devuelve (emisividad)
 C, f\_G → cuánto se guarda (inercia térmica y suelo)
 EF → cuánto se va a las plantas (evapotranspiración)
 h → cuánto se va al aire (convección)
 K↓, Ta → lo que el sol y el día imponen (forzamiento)

**A. Propiedades de la superficie (variables 1 a 5).** Son lo que el material *es*: no cambian con la hora ni con el clima. Definen la Zona A (convencional) frente a la B (intervenida).

* **α — Albedo (variables 1 y 2).** Fracción de la luz solar que la superficie **rebota sin absorberla**. α=0 (negro) absorbe todo; α=1 (espejo) refleja todo. En la ecuación es el término (1−α)·K↓, la energía solar que entra. Con K↓ = 800 W/m²: la cubierta oscura (α=0,15) absorbe 680 W/m² y la fría (α=0,75) solo 200 — **480 W/m² menos**. Es la palanca central del proyecto. El andén va a 0,38 y no a 0,75 porque la ficha especifica ≥0,35 y porque el documento aclara que el blanco se reserva a cubiertas para evitar el deslumbramiento peatonal.
* **ε — Emisividad (variable 3).** No confundir con el albedo: el albedo controla cuánta energía **entra**; la emisividad, cuánta **sale** como onda larga (ε·σ·Ts⁴). Casi todo material urbano está entre 0,85 y 0,95. Una cubierta fría necesita **ambas**: alto albedo (refleja el sol) y alta emisividad (emite bien el poco calor que absorbió). El papel aluminio falla aquí: su emisividad (~0,05) es tan baja que la cámara térmica lo lee mal.
* **C — Capacidad térmica (variable 4).** Cuánta energía hay que meterle a 1 m² para subirle 1 grado (J/(m²·K)). Es la **memoria térmica** del material y aparece en C·dTs/dt. C grande = se calienta y se enfría lento (el asfalto que sigue tibio a las 9 de la noche). Se calcula como densidad × calor específico × profundidad efectiva (~0,15 m). Es la razón física de que la isla de calor sea más fuerte de noche.
* **f\_G — Fracción al suelo (variable 5).** De la energía neta, qué fracción se va al interior del material (G = f\_G·Rn) en vez de al aire. El asfalto grueso almacena mucho (0,30); una cubierta aislada, poco (0,10). Es el mismo papel que ΔS en el balance hídrico: la parte que no sale, se guarda y vuelve después.

**B. Vegetación (variable 6).**

* **EF — Fracción evaporativa.** De la energía disponible, qué fracción se va a **evapotranspiración** (LE) en vez de calor sensible (H). EF=0 → todo al aire (asfalto, cubierta); EF=0,8 → casi todo a vapor (árbol frondoso bien regado). No es constante: es función del NDVI. Es el Priestley–Taylor de Hidrología convertido en un botón simple, y es lo que responde a "plantas más sanas, mejor": más NDVI → más EF → más energía se va como vapor y menos calienta el aire.

**C. Calibración (variable 7).**

* **h — Coeficiente convectivo.** Qué tan fácil la superficie le pasa calor al aire: H = h·(Ts − Ta). No es una propiedad del material, sino del acoplamiento superficie–aire, y depende del viento: h = 5,7 + 3,8·u. Es el **único parámetro de calibración libre**: si h sube, la superficie se acerca rápido a la temperatura del aire y el ΔT A–B se achica; si baja, el ΔT crece. Por eso se ajusta h (y no los albedos) para que la simulación caiga en las metas del proyecto.

**D. Forzamiento y escenario (variables 8 a 10).** Vienen de afuera; el modelo los usa, no los produce.

* **K↓ — Radiación solar entrante (variable 8).** La energía del sol que llega a la superficie (W/m²). Es la entrada del sistema. Depende de la hora, la latitud (6,23° N → sol casi cenital), la altitud (1.500 m) y las nubes. En Medellín a mediodía despejado: 800–950 W/m².
* **Ta — Temperatura del aire (variable 9).** Aparece en H = h·(Ts − Ta) y en la radiación atmosférica. Es **entrada, no salida**: el modelo la usa, no la predice. Por eso el modelo no puede demostrar la reducción de 0,2–0,4 °C del aire a escala de barrio.
* **Ventana horaria (variable 10).** No es una variable física: es el escenario de comparación (11:00–15:00), cuando la irradiancia y la temperatura están en su máximo, coincide con el pico de afluencia de la estación (~35.000 usuarios/hora) y es cuando se medirá con la cámara térmica.

### 3.4 Sub-variables, derivadas y constantes

Además de las variables de decisión, el modelo usa cantidades que se **derivan** de ellas o son **constantes físicas**. Se listan aquí para que el desarrollo de la simulación no tenga que inventarlas.

**Términos del balance**

* **Rn — Radiación neta (W/m²).** Resultado del balance radiativo: Rn = K\* + L\*. Es lo que hay que repartir entre H, LE y G.
* **K\* — Onda corta neta (W/m²).** K\* = (1 − α)·K↓. Energía solar efectivamente absorbida. Baja al subir el albedo.
* **L\* — Onda larga neta (W/m²).** L\* = L↓ − ε·σ·Ts⁴. Balance entre lo que la atmósfera emite y lo que la superficie emite. Suele ser negativo de día (la superficie emite más de lo que recibe).
* **K↑ — Onda corta reflejada (W/m²).** K↑ = α·K↓. Lo que la superficie rebota.
* **L↑ — Onda larga emitida (W/m²).** L↑ = ε·σ·Ts⁴. Ley de Stefan–Boltzmann; crece con la cuarta potencia de la temperatura.
* **H — Calor sensible (W/m²).** H = h·(Ts − Ta). Energía que pasa al aire por convección.
* **LE — Calor latente (W/m²).** LE = EF·(Rn − G). Energía de la evapotranspiración.
* **G — Calor al suelo (W/m²).** G = f\_G·Rn. Energía que se almacena en el material.

**Cantidades derivadas**

* **Q — Energía disponible para calentar (W/m²).** Q = (1 − EF)·(1 − f\_G)·Rn. Lo que queda después de la evapotranspiración y el suelo; es lo que realmente sube la temperatura de la superficie.
* **Ts\_ss — Temperatura de equilibrio del paso (°C).** Ts\_ss = Ta + Q/h. A dónde tiende la superficie si el forzamiento no cambiara.
* **τ — Tiempo característico (s o h).** τ = C/h. Cuánto tarda la superficie en acercarse al equilibrio. Es la "memoria térmica": con C=3×10⁵ y h=12, τ ≈ 7 h.

**Constantes físicas**

* **σ — Constante de Stefan–Boltzmann.** 5,67 × 10⁻⁸ W·m⁻²·K⁻⁴.
* **λ — Calor latente de vaporización.** 2,45 × 10⁶ J/kg. Convierte LE (W/m²) a ET (mm/día).
* **S0 — Constante solar.** 1.361 W/m² en el tope de la atmósfera.

**Constantes atmosféricas y de vegetación**

* **τ\_atm — Transparencia atmosférica.** ≈ 0,70 con cielo claro; baja con nubosidad. Filtra K↓.
* **ε\_a — Emisividad del cielo.** De Brutsaert: ε\_a = 1 − 0,261·exp(−7,77×10⁻⁴·Ta²). Con ella se calcula L↓.
* **σ\_f — Fracción de sombra de la copa.** 0,5–0,8 bajo copa madura. Reduce K↓ sobre la superficie sombreada.
* **NDVI\_0 — NDVI sin vegetación efectiva.** 0,10 (el valor medido en la zona).
* **NDVI\_sat — NDVI de dosel denso.** 0,80. Tope de la función EF.
* **EF\_max — Tope de la fracción evaporativa.** 0,85, coherente con Δ/(Δ+γ) ≈ 0,77 y α\_PT ~ 1.

**Términos de Priestley–Taylor (sección 5.2)**

* **Δ — Pendiente de la curva de saturación.** Δ = 4098·es/(Ta+237,3)² (kPa/°C).
* **es — Presión de saturación de vapor.** es = 0,6108·exp(17,27·Ta/(Ta+237,3)) (kPa).
* **γ — Constante psicrométrica.** γ = 0,000665·P (kPa/°C).
* **P — Presión atmosférica.** P = 101,3·[(293 − 0,0065·z)/293]^5,26 (kPa); z en m. En Medellín (1.500 m) ≈ 84,8 kPa.
* **α\_PT — Coeficiente de Priestley–Taylor.** ≈ 1,26 en superficie saturada; 0,5–1,0 en vegetación urbana con estrés hídrico.

## 4. Valores numéricos para la simulación

### 4.1 Propiedades radiativas y térmicas por superficie

Valores de arranque, anclados a las especificaciones del proyecto (cubierta con reflectancia ≥ 0,75 y emitancia ≥ 0,85; andén con reflectancia ≥ 0,35) y a rangos de literatura. La Zona A representa el estado actual del corredor (material oscuro, sin vegetación); la Zona B, la intervención.

|  |  |  |  |  |  |  |
| --- | --- | --- | --- | --- | --- | --- |
| **Superficie** | **Zona A — α** | **Zona B — α** | **ε** | **C (J/m²·K)** | **f\_G** | **EF** |
| Cubierta (horizontal) | 0,15 (oscura) | 0,75 (cubierta fría) | 0,90 | 2,0 × 10⁵ | 0,10 | 0,00 |
| Andén (horizontal) | 0,25 (gris oscuro) | 0,38 (gris claro) | 0,90 | 3,0 × 10⁵ | 0,20 | 0,00 |
| Calle / asfalto | 0,08 | 0,08 | 0,95 | 3,5 × 10⁵ | 0,30 | 0,00 |
| Zona verde (suelo con pasto) | 0,18 | 0,20 | 0,95 | 2,5 × 10⁵ | 0,15 | 0,40–0,60 |
| Copa de árbol | — (no hay) | 0,20 | 0,95 | 1,5 × 10⁵ | 0,05 | 0,70–0,85 |

**α**: albedo (fracción reflejada). **ε**: emisividad. **C**: capacidad térmica areal efectiva (producto densidad × calor específico × profundidad efectiva del ciclo diurno, ~0,1–0,2 m). **f\_G**: fracción de Rn que entra al suelo. **EF**: fracción evaporativa (0 = toda la energía va a calor sensible; 1 = toda va a evapotranspiración).

**Por qué la cubierta fría tiene α=0,75 y no 0,90:** un blanco "perfecto" tendría α≈0,85–0,90, pero los valores reales de mercado y envejecidos son 0,75–0,80. Usar el valor especificado en el proyecto (≥0,75) hace la simulación defendible y comparable con la ficha del producto.

### 4.2 Vegetación y NDVI

El estudio mide NDVI medio de 0,10 en la zona y una relación empírica NDVI–LST de r = −0,71 y −16 °C por unidad de NDVI. Esa relación es la **meta de calibración** de la simulación, no una ecuación de entrada.

|  |  |  |  |
| --- | --- | --- | --- |
| **Elemento** | **NDVI** | **EF resultante** | **Uso en la simulación** |
| Suelo impermeable (Zona A) | 0,10 | 0,00 | Sin evapotranspiración |
| Zona verde intervenida | 0,30–0,50 | 0,40–0,60 | Moderada |
| Copa de árbol madura (Zona B) | 0,60–0,80 | 0,70–0,85 | Alta; además proyecta sombra |

### 4.3 Radiación de referencia (Medellín, 6,23° N, ~1.500 m)

|  |  |  |
| --- | --- | --- |
| **Magnitud** | **Valor** | **Nota** |
| Constante solar S0 | 1.361 W/m² | En el tope de la atmósfera |
| K↓ a mediodía, cielo despejado | 800–950 W/m² | Coherente con el ejemplo de la Entrega 1 (K↓ = 800 W/m²) |
| Ángulo cenital a mediodía (equinoccio) | ≈ 6,2° | El sol pasa casi por el cénit: irradiancia máxima |
| L↓ típica | 350–400 W/m² | Depende de Ta y RH |
| Ta máxima diurna (Olaya Herrera) | 26,5 °C a las 13–14 h | Del estudio (amplitud diurna 7,3 °C) |
| Hora de máxima exposición | 11:00–15:00 | Coincide con el pico de afluencia de la estación |

## 5. Calor latente y evapotranspiración: el aporte de Hidrología

### 5.1 El término LE como evapotranspiración

LE es energía (W/m²) que se va como vapor de agua. La evapotranspiración en unidades de agua (mm/día) se obtiene dividiendo por el calor latente de vaporización λ = 2,45 × 10⁶ J/kg:

ET[mm/día] = LE[W/m²] × 86400[s/día] / (λ · 1000) (agua: 1 mm = 1 kg/m²)

### 5.2 Priestley–Taylor: el método que ya se calibró

En Hidrología seleccionamos Priestley–Taylor con forzamiento Daymet (K = 1,0175). La misma forma se usa aquí para el límite superior de la evapotranspiración de una superficie vegetada bien abastecida de agua:

LE\_PT = α\_PT · [ Δ / (Δ + γ) ] · (Rn − G)

con:
 Δ = 4098 · es / (Ta + 237,3)² [kPa/°C] pendiente de la curva de saturación
 es = 0,6108 · exp( 17,27·Ta / (Ta + 237,3) ) [kPa] presión de saturación de vapor
 γ = 0,000665 · P [kPa/°C] constante psicrométrica
 P = 101,3 · [ (293 − 0,0065·z) / 293 ]^5,26 [kPa] presión atmosférica a altitud z
 α\_PT ≈ 1,26 (superficie saturada); en vegetación urbana con estrés hídrico, 0,5–1,0

Para Medellín (z = 1.500 m) y Ta = 25 °C: P ≈ 84,8 kPa, γ ≈ 0,056 kPa/°C, Δ ≈ 0,189 kPa/°C, y Δ/(Δ+γ) ≈ 0,77. Es decir, en una superficie bien regada, hasta ~77 % de la energía disponible se iría a evapotranspiración.

### 5.3 De NDVI a fracción evaporativa (la simplificación para tiempo real)

Resolver Priestley–Taylor completo por frame es innecesario. Para la simulación se usa una **fracción evaporativa** EF que crece con el NDVI:

EF = EF\_max · (NDVI − NDVI\_0) / (NDVI\_sat − NDVI\_0) acotado a [0, EF\_max]

 NDVI\_0 = 0,10 (sin vegetación efectiva)
 NDVI\_sat = 0,80 (dosel denso)
 EF\_max = 0,85 (tope físico, coherente con Δ/(Δ+γ) ≈ 0,77 y α\_PT ~ 1)

Entonces la energía disponible (Rn − G) se reparte:

LE = EF · (Rn − G) (a las plantas)
H = (1 − EF) · (Rn − G) (al aire)

**La idea que pedía el objetivo —"plantas más sanas, mejor"— queda así:** mayor NDVI → mayor EF → más energía se va como vapor (LE) y menos como calor sensible (H) → la superficie y el aire se calientan menos. El NDVI entra al modelo como un modulador del reparto de energía, no como un efecto mágico.

### 5.4 Efecto de sombra (adicional al de evapotranspiración)

La copa del árbol, además de transpirar, **intercepta** radiación antes de que llegue a la superficie. Se modela con una fracción de sombra σ\_f:

K↓\_suelo = (1 − σ\_f) · K↓ σ\_f ≈ 0,5–0,8 bajo copa madura
K↓\_copa = σ\_f · K↓ (lo absorbe la copa, que transpora)

Son dos efectos distintos y se suman: la sombra reduce la energía que *entra*; la evapotranspiración reduce la que *se queda*. En la simulación deben aparecer como dos mecanismos separados.

## 6. Ecuaciones de evolución térmica

### 6.1 Estado estacionario (referencia)

Si se desprecia la inercia térmica, la temperatura de equilibrio de una superficie es:

Ts\* = Ta + [ (1 − EF)·(1 − f\_G)·Rn ] / h

donde h es el coeficiente de transferencia convectiva (W/m²·K). Esta forma es útil para entender, pero no para animar: no tiene memoria.

### 6.2 Ecuación diferencial con inercia térmica (la que se integra)

El balance completo como evolución temporal de la temperatura superficial:

C · dTs/dt = Rn(Ts) − H − LE − G

con Rn(Ts) = (1 − α)·K↓ + L↓ − ε·σ·Ts⁴, H = h·(Ts − Ta), LE = EF·(Rn − G) y G = f\_G·Rn. Reorganizando:

C · dTs/dt = (1 − EF)·(1 − f\_G)·Rn(Ts) − h·(Ts − Ta)

El primer término es la energía que queda después de la evapotranspiración y el suelo; el segundo es lo que se va al aire. La solución tiene un **tiempo característico** τ = C/h (típicamente 3 a 10 horas), que es la "memoria térmica" del material: es la razón física por la que el asfalto sigue caliente de noche.

### 6.3 Esquema de integración recomendado (estable)

No usar Euler explícito puro. Usar la solución exponencial exacta del paso, que es incondicionalmente estable y barata:

Por cada superficie y por cada paso Δt:
 1. Rn = (1 − α)·K↓ + L↓ − ε·σ·(Ts + 273,15)⁴
 2. Q = (1 − EF)·(1 − f\_G)·Rn (energía disponible para calentar)
 3. Ts\_ss = Ta + Q / h (temperatura de equilibrio del paso)
 4. Ts = Ts\_ss + (Ts − Ts\_ss)·exp( −Δt·h / C ) (avance exponencial)

 Estabilidad: incondicional. Con C = 3×10⁵, h = 12 → τ ≈ 7 h.

### 6.4 Coeficiente convectivo

h = 5,7 + 3,8·u [W/(m²·K)] u en m/s (fórmula de superficie ASHRAE)

Con viento en calma (u = 0,5 m/s) → h ≈ 7,6; con brisa (u = 2 m/s) → h ≈ 13,3. **h es el parámetro de calibración más sensible del modelo** (ver sección 9).

### 6.5 Cálculo de la radiación entrante

Onda corta (posición solar):
 sin(h\_s) = sin φ·sin δ + cos φ·cos δ·cos ω
 K↓ = S0 · sin(h\_s) · τ\_atm τ\_atm ≈ 0,70 (cielo claro); con nubes, τ baja
 φ = 6,23° (latitud), δ = declinación solar, ω = ángulo horario

Onda larga atmosférica (Brutsaert, cielo claro):
 ε\_a = 1 − 0,261·exp( −7,77×10⁻⁴ · Ta[°C]² )
 L↓ = ε\_a · σ · (Ta + 273,15)⁴

## 7. Guía de implementación en WebXR y Three.js

### 7.1 Estructura de la escena

1. **Dos grupos** (Group) idénticos en geometría: zonaA (no intervenida) y zonaB (intervenida).
2. **Superficies por zona**: cubiertas (planos horizontales en la parte alta de los volúmenes), andenes y calle (planos horizontales), fachadas (planos verticales, opcionales) y zonas verdes (planos horizontales).
3. **Árboles**: solo en zonaB (esfera o cono para la copa + cilindro para el tronco).
4. Cada mesh lleva sus propiedades en mesh.userData: { albedo, emissivity, heatCapacity, fG, EF, NDVI, isVegetated, Ts }.

### 7.2 Propiedades de material (mapeo directo de la sección 4.1)

// Zona A — no intervenida
cubiertaA.userData = { albedo: 0.15, emissivity: 0.90, heatCapacity: 2.0e5, fG: 0.10, EF: 0.00, NDVI: 0.10, Ts: 25 };
andenA.userData = { albedo: 0.25, emissivity: 0.90, heatCapacity: 3.0e5, fG: 0.20, EF: 0.00, NDVI: 0.10, Ts: 25 };
calleA.userData = { albedo: 0.08, emissivity: 0.95, heatCapacity: 3.5e5, fG: 0.30, EF: 0.00, NDVI: 0.10, Ts: 25 };

// Zona B — intervenida
cubiertaB.userData = { albedo: 0.75, emissivity: 0.90, heatCapacity: 2.0e5, fG: 0.10, EF: 0.00, NDVI: 0.10, Ts: 25 };
andenB.userData = { albedo: 0.38, emissivity: 0.90, heatCapacity: 3.0e5, fG: 0.20, EF: 0.00, NDVI: 0.10, Ts: 25 };
calleB.userData = { albedo: 0.08, emissivity: 0.95, heatCapacity: 3.5e5, fG: 0.30, EF: 0.00, NDVI: 0.10, Ts: 25 };
verdeB.userData = { albedo: 0.20, emissivity: 0.95, heatCapacity: 2.5e5, fG: 0.15, EF: 0.55, NDVI: 0.40, Ts: 25 };
copaB.userData = { albedo: 0.20, emissivity: 0.95, heatCapacity: 1.5e5, fG: 0.05, EF: 0.80, NDVI: 0.70, Ts: 25 };

### 7.3 Forzamiento solar

* Usar el Sky de three/examples y un DirectionalLight cuya posición se calcula con la geometría solar (sección 6.5) a partir de la hora del día.
* Un control (slider) recorre las horas 6:00–18:00. K↓ se calcula de sin(h\_s), no del brillo del render.
* En WebXR, mantener el modelo simple: hora y fecha fijas, y el usuario mueve el tiempo con un slider.

### 7.4 Bucle de simulación (paso a paso)

1. **Entrada:** hora → posición solar → K↓; sliders → Ta, RH, u.
2. Calcular L↓ (Brutsaert) con Ta y RH.
3. Calcular h = 5,7 + 3,8·u.
4. Por cada superficie: aplicar la sección 6.3 (4 pasos) y actualizar mesh.userData.Ts.
5. Aplicar la sombra de árboles: a las superficies bajo copa, multiplicar K↓ por (1 − σ\_f).
6. Actualizar el color del mesh según Ts (paleta térmica, sección 7.5).
7. Actualizar el HUD: Ts por superficie, ΔT = Ts\_A − Ts\_B, y el desglose Rn, H, LE, G.
8. Registrar en un log la serie temporal para exportar.

### 7.5 Paleta térmica y visualización

* Mapear Ts ∈ [20, 65] °C a una rampa azul → verde → amarillo → rojo (tipo *turbo* o *inferno*).
* La escala debe ser **fija** (no autoajustada), igual que en la cámara termográfica: si la escala cambia, las dos zonas no son comparables.
* Alternativa: un ShaderMaterial que reciba Ts como uniform y coloree en el fragment shader (más eficiente en WebXR).

### 7.6 Interfaz y controles

|  |  |  |
| --- | --- | --- |
| **Control** | **Rango** | **Qué demuestra** |
| Hora del día | 6:00–18:00 | El ciclo diurno y el desfase por inercia térmica |
| Albedo de cubierta (Zona B) | 0,15–0,85 | El efecto directo del albedo sobre Rn |
| NDVI / cobertura vegetal | 0,10–0,80 | El reparto H/LE por evapotranspiración |
| Velocidad del viento | 0–5 m/s | El aumento de H (convección) |
| Humedad relativa | 40–95 % | El cambio de L↓ |
| Activar/desactivar sombra | on/off | Separar el efecto sombra del de transpiración |

### 7.7 Exportación de datos

* Guardar por cada paso: t, Ts por superficie, Rn, H, LE, G, K↓, Ta.
* Formato CSV, para graficar la serie y compararla con las mediciones de la maqueta.
* Exportar una captura de la vista con la paleta térmica (equivalente a la imagen de la cámara termográfica).

## 8. Pseudocódigo de referencia

// ---- Constantes ----
const SIGMA = 5.67e-8; // W/(m^2 K^4)
const S0 = 1361; // W/m^2
const LAT = 6.23 \* Math.PI/180;

// ---- Utilidades ----
function satVapor(TaC){ return 0.6108 \* Math.exp(17.27\*TaC/(TaC+237.3)); } // kPa

function longwaveDown(TaC, RH){
 const eps\_a = 1 - 0.261\*Math.exp(-7.77e-4 \* TaC\*TaC); // Brutsaert
 return eps\_a \* SIGMA \* Math.pow(TaC+273.15, 4); // W/m^2
}

function convCoeff(u){ return 5.7 + 3.8\*u; } // W/(m^2 K)

function evapFraction(ndvi, EFmax){
 const n0=0.10, nsat=0.80;
 let ef = EFmax\*(ndvi-n0)/(nsat-n0);
 return Math.min(Math.max(ef,0), EFmax);
}

function solarElevation(hour, latRad){
 // Simplificado para el demo: día de equinoccio (declinación = 0)
 const omega = (hour - 12) \* 15 \* Math.PI/180; // ángulo horario
 const decl = 0; // declinación (equinoccio)
 const sinElev = Math.sin(latRad)\*Math.sin(decl)
 + Math.cos(latRad)\*Math.cos(decl)\*Math.cos(omega);
 return Math.asin(Math.max(-1, Math.min(1, sinElev)));
}

function solarIncoming(hour, cloud){
 const h\_s = Math.max(0, Math.sin(solarElevation(hour, LAT)));
 const tau = 0.70 \* (1 - 0.5\*cloud); // cloud: 0..1
 return S0 \* h\_s \* tau; // W/m^2
}

// ---- Paso de simulación por superficie ----
function stepSurface(mesh, dt, hour, TaC, RH, u, cloud, shadeFactor){
 const m = mesh.userData;
 const Kdown = solarIncoming(hour, cloud) \* (1 - shadeFactor);
 const Ldown = longwaveDown(TaC, RH);
 const h = convCoeff(u);
 const TsK = m.Ts + 273.15;

 // 1. radiación neta
 const Rn = (1 - m.albedo)\*Kdown + Ldown - m.emissivity\*SIGMA\*Math.pow(TsK,4);
 // 2. energía disponible (tras evapotranspiración y suelo)
 const Q = (1 - m.EF) \* (1 - m.fG) \* Rn;
 // 3. equilibrio del paso y avance exponencial (estable)
 const Ts\_ss = TaC + Q / h;
 m.Ts = Ts\_ss + (m.Ts - Ts\_ss) \* Math.exp(-dt \* h / m.heatCapacity);

 // 4. registrar flujos para el HUD
 m.Rn = Rn; m.H = h\*(m.Ts - TaC); m.LE = m.EF\*(Rn - m.fG\*Rn); m.G = m.fG\*Rn;
}

// ---- Visualización ----
function applyThermalColor(mesh){
 // mapea Ts (20..65 °C) a la rampa térmica de la sección 7.5
 const t = Math.min(1, Math.max(0, (mesh.userData.Ts - 20) / 45));
 mesh.material.color.copy(thermalRamp(t)); // thermalRamp: azul→rojo
}

function updateHUD(){
 // escribe Ts y ΔT (A − B) de cada superficie en el panel de la interfaz
}

// ---- Bucle principal (render loop) ----
function animate(){
 const dt = 30; // s simulados por frame (ajustable)
 const hour = timeSlider.value;
 surfacesA.forEach(s => stepSurface(s, dt, hour, Ta, RH, u, cloud, 0));
 surfacesB.forEach(s => stepSurface(s, dt, hour, Ta, RH, u, cloud, s.shadeFactor||0));
 surfacesA.concat(surfacesB).forEach(applyThermalColor);
 updateHUD();
}

## 9. Validación y calibración contra los datos del proyecto

La simulación no es un fin: debe **reproducir los órdenes de magnitud que el proyecto ya estableció**. Estas son las metas de calibración:

|  |  |  |
| --- | --- | --- |
| **Indicador** | **Valor objetivo (proyecto)** | **Cómo se obtiene en la simulación** |
| ΔT cubierta (A − B) | 8–12 °C | Diferencia de Ts entre cubiertaA y cubiertaB a mediodía |
| ΔT andén (A − B) | 4–7 °C | Diferencia entre andenA y andenB |
| ΔT pavimento bajo sombra | 6–10 °C | Andén/calle con shadeFactor activo |
| Gradiente NDVI–LST | −16 °C por unidad de NDVI | Barrido de NDVI con el resto fijo; pendiente de la recta ajustada |
| Relación NDVI–LST | r = −0,71 | Comparación con la nube de puntos observada (referencia, no meta dura) |
| LST mediana de la zona (Zona A) | 44,0 °C | Promedio ponderado de Ts de Zona A a la hora de paso satelital (~10:15) |

**Parámetro de ajuste principal:** el coeficiente convectivo h. Es el que más mueve la diferencia A–B. Si la simulación da ΔT demasiado grande (por encima de 12 °C en cubierta), subir h (más viento o mayor turbulencia); si da demasiado pequeño, bajarlo. No tocar los albedos: están anclados a la ficha del producto.

## 10. Limitaciones y supuestos (declarar en la presentación)

* **Temperatura del aire como entrada.** El modelo no predice el enfriamiento del aire a escala de barrio (0,2–0,4 °C); ese efecto es de mesoescala y no emerge de un modelo de superficie.
* **Geometría idealizada.** No hay cañón urbano real, ni sombra mutua entre edificios, ni flujo de aire entre manzanas. La simulación es un *experimento controlado*, no una réplica del corredor.
* **Relación NDVI–LST descriptiva.** r = −0,71 es una asociación espacial transversal, no una causalidad medida antes/después. La simulación reproduce el orden de magnitud, no la prueba.
* **Emisividad y albedo constantes.** No se modela el envejecimiento, la suciedad ni la humedad superficial de los materiales.
* **La simulación y la maqueta miden lo mismo** (temperatura superficial), pero a escalas y tiempos distintos. La maqueta valida el *signo y el orden de magnitud*, no cada valor.

## 11. Referencias

* Oke, T. R. (1982). The energetic basis of the urban heat island. *QJRMS*, 108(455), 1–24.
* U.S. EPA. *Reducing Urban Heat Islands: Compendium of Strategies* — Cool Roofs / Cool Pavements.
* Allen, R. G., et al. (1998). *Crop evapotranspiration* (FAO-56).
* Priestley, C. H. B., & Taylor, R. J. (1972). On the assessment of surface heat flux and evaporation. *Monthly Weather Review*, 100(2), 81–92.
* Brutsaert, W. (1975). On a derivable formula for long-wave radiation from clear skies. *Water Resources Research*, 11(5), 742–744.
* Angulo Ballesta et al. (2026). *Datos históricos y delimitación geoespacial de la isla de calor urbana en el corredor del río Medellín* (anexo técnico).
* Equipo del proyecto (2026). *Entrega 1 — Fundamentos de Proyectos en Ingeniería*.
* Bonilla Paz, S. A. (2026). *Tarea 3: De la cuenca al hidrograma* (Curso de Hidrología, UNAL Medellín).

## Anexo A. Variables aprobadas para la implementación

Lista de variables aprobadas por el equipo. Estos son los valores confirmados que entran al modelo:

|  |  |  |  |  |
| --- | --- | --- | --- | --- |
| **#** | **Variable** | **Rol** | **Valor propuesto** | **Aprobada** |
| 1 | α cubierta A / B | Propiedad | 0,15 / 0,75 | ✔ |
| 2 | α andén A / B | Propiedad | 0,25 / 0,38 | ✔ |
| 3 | ε (todas las superficies) | Propiedad | 0,90–0,95 | ✔ |
| 4 | C (capacidad térmica) | Propiedad | 1,5–3,5 × 10⁵ J/(m²·K) | ✔ |
| 5 | f\_G (fracción al suelo) | Propiedad | 0,05–0,30 | ✔ |
| 6 | EF vegetación | Función de NDVI | 0–0,85 | ✔ |
| 7 | h (convectivo) | Calibración | 5,7 + 3,8·u | ✔ |
| 8 | K↓ mediodía | Forzamiento | 800–950 W/m² | ✔ |
| 9 | Ta máxima | Forzamiento | 26,5 °C | ✔ |
| 10 | Ventana horaria | Escenario | 11:00–15:00 | ✔ |