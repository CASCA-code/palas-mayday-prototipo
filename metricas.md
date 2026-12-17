# Métricas del laboratorio PALAS

Todas son **datos PALAS**. Se calculan en el teléfono (`palas-lab/js/puntaje.js` y `palas-lab/js/lab.js`); MAYDAY usa la misma copia de `puntaje.js`.
Escala 0–100, salvo que diga otra unidad. Las fórmulas son las del código; los pesos son una primera versión y hay que calibrarlos con los 20 pilotos.

## 1. Cómo se prepara la respuesta

1. **Transcripción:** Web Speech, Whisper en el navegador o texto escrito (ver README).
2. **Normalización** (port de `../readback/phraseology.py`): números en palabras a dígitos («one one niner point seven» → 119.7), *double/triple*, *hundred/thousand*, «flight level» → FL, indicativos juntos (Aeromexico 452), «point» solo entre números.
3. **Voz (VAD):** medidor de nivel en cuadros de 30 ms; umbral = piso de ruido + 10 dB (mínimo −52 dB). La voz empieza tras 3 cuadros sobre el umbral; termina tras 1.4–2.2 s de silencio. Se guardan las pausas de 250 ms o más.

## 2. Métricas por reactivo

| Métrica | Qué mide | Cómo |
|---|---|---|
| **comprensión** | Entendió lo que le pidieron | Readback: % de datos críticos correctos. Opción múltiple: 100 o 0. Responder: % de datos de la tarjeta presentes. Declarar: naturaleza e intención presentes. |
| **readback ponderado** | Repitió la autorización | Alineación LCS contra la respuesta modelo; cada palabra de un dato crítico (nivel, rumbo, frecuencia, pista, indicativo…) vale 3, el resto 1. |
| **datos críticos** | Cada número o dato | correcto / incorrecto / faltante, con su posición. «Números críticos» = % correctos sin contar indicativo. |
| **errores de número** | Dijo otro número | Conteo de datos críticos «incorrecto» (sin indicativo). |
| **estructura** | Forma del mensaje | Readback: 40% indicativo (al final), 40% orden de los datos, 20% concisión. Declarar: 30% señal (MAYDAY×3 o PAN PAN×3 al inicio), 40% orden de elementos, 30% concisión; ×0.5 si usó lenguaje mitigado. «Solo roger» = 0. |
| **completitud** | Dio todo lo necesario | % de datos críticos o elementos presentes (correctos o no). |
| **inteligibilidad** | Cuánto del contenido se entiende | % de palabras de contenido de la respuesta modelo que aparecen en la transcripción. |
| **dicción** | Claridad | Con confianza del reconocedor: 60% confianza + 40% palabras reconocibles. Sin confianza: % de palabras que están en el léxico aeronáutico (×0.6 si la inteligibilidad es menor a 30). |
| **latencia** | Tiempo para empezar a hablar | ms desde que termina la transmisión hasta que inicia la voz. Habilidad: 100 − (ms − 1500)/50. |
| **say again** | Pidió repetición | Botón o la frase «say again». |
| **titubeos** | Muletillas y pausas | Muletillas (uh, um, eh, este…) + pausas ≥500 ms. Fluidez = 100 − 15·titubeos − 10·autocorrecciones. |
| **pausas** | Silencios dentro de la respuesta | Lista en ms (≥250 ms). |
| **velocidad de habla** | Palabras por minuto | palabras / duración de la voz. |
| **autocorrecciones** | «correction», «I mean», «sorry» | Conteo. |
| **cambio de idioma** | Se pasó al español | Palabras en español frecuentes. |
| **solo roger** | Contestó «roger/copy/wilco» sin readback | 0 o 1. Anécdota 34 de la encuesta. |
| **lenguaje mitigado** | Emergencia sin MAYDAY/PAN | «we have a small problem», «we need priority»… sin la señal. Caso Avianca 052. |
| **señal de emergencia** | MAYDAY o PAN PAN bien dicho | 100 tres veces al inicio, 50 si aparece mal, 0 si no. |
| **tarea doble** | Atención dividida | % de indicadores corregidos a tiempo y tiempo de reacción. |
| **confianza ASR** | Qué tan seguro está el reconocedor | 0–100 cuando el motor la da (Web Speech). |
| **desempeño** | Resumen del reactivo | Readback: 40% readback + 25% comprensión + 15% estructura + 20% inteligibilidad. Declarar: 40% completitud + 30% estructura + 10% comprensión + 20% inteligibilidad. Responder: 40% completitud + 20% comprensión + 20% estructura + 20% inteligibilidad. Opción múltiple: comprensión. |

## 3. Eje Y: nivel de estrés (por reactivo)

- **Carga de estímulos** = 100 · Σ(peso · nivel) / 9. Pesos: ruido 1, alarma 1, frecuencia saturada 1.2, habla rápida 1, acento 0.8, tarea doble 1.5, presión de tiempo 1. Nivel 1–3 por estímulo (sube con las banderas de MAYDAY).
- **Deterioro** = 0.5 · caída del desempeño vs. línea base + 0.3 · aumento de latencia vs. línea base + 0.2 · titubeos extra. Con tarea doble: 85% eso + 15% fallas en la tarea doble.
- **Índice de estrés del laboratorio** = 0.6 · carga + 0.4 · deterioro.
- **Índice EDA** (opcional) = 0.5 · subida del nivel tónico sobre la fase base + 0.5 · suma de amplitudes de SCR del reactivo, ambas relativas al máximo de la sesión.
- **Índice con sudoración** = 60% índice del laboratorio + 40% índice EDA, solo si la señal pasó el control de calidad. Detalle en `sensor_eda.md`.
- **Ranura de frecuencia cardiaca** (`fc`): vacía en el contrato. Whoop da HRV y *strain* por día o por entrenamiento, no latido a latido en vivo, así que no se fusiona todavía.

**Eje X:** tiempo de sesión, con marcas tipadas: inicio y fin de cada estímulo, instrucción de ATC, inicio y fin de la respuesta, say again, eventos de tarea doble, SCR.

## 4. Fases de la sesión

| Fase | Cuándo | Qué hay |
|---|---|---|
| base | primeros 3 reactivos o <15% del tiempo | Radio clara. Da la línea base. |
| simple | hasta 60% | Un estímulo a la vez. |
| combinado | después | Dos estímulos; tres y nivel +1 después del 85%. |

## 5. Lo que sale en el reporte

- **Estímulos:** desempeño con cada estímulo, diferencia contra la base y cambio de latencia. Efecto alto ≤ −15, medio ≤ −7.
- **Habilidades:** comprensión, readback, números críticos, estructura, dicción, inteligibilidad, completitud, fluidez, latencia, plain English, declarar MAYDAY/PAN. Cada una con valor general, sin estrés (fase base), bajo estrés (carga ≥ 40) y nivel 1–5.
- **Pares habilidad × estímulo** donde más cae cada habilidad.
- **Perfil de áreas de oportunidad** (JSON, contrato `palas.perfil.v1`): lo que MAYDAY lee.

## 6. Lo que falta validar

- Los pesos del desempeño y del índice salen del diseño, no de datos. Con los 20 pilotos hay que revisar si el orden de dificultad coincide con lo que ellos sienten.
- La dicción sin confianza del reconocedor es una aproximación; Whisper no da confianza por palabra en esta versión.
- La latencia en MAYDAY incluye el tiempo de tocar el botón; no se compara con la del laboratorio.

## 7. Pantalla del analista: índice de estrés fusionado en el tiempo (2026-12-15)

Se calcula en `palas-lab/js/analista.js` cada segundo, en vivo. La misma fórmula se ve en la pantalla, dentro de «Detalle».

Cofactores c: pulso (banda Bluetooth; si no hay, pulso por cámara), cara y ojos, voz, sudoración (EDA) e idioma.

1. Cada cofactor se compara con su línea base de esta sesión (los primeros reactivos, fase «base»):

   z_c(t) = (x_c(t) − μ_c) / σ_c

   μ_c es la mediana de la base. σ_c es la desviación de la base, con un piso: la dispersión típica de toda la sesión (desviación absoluta mediana × 1.4826). Así una base muy quieta no manda todo a 0 o 100.

2. Se pasa a 0–100 con una logística. En la media de la base vale 50:

   s_c(t) = 100 / (1 + e^(−z_c(t)))

3. Índice fusionado: media ponderada de los cofactores con dato en ese momento, D(t). Si falta un sensor, su peso se reparte entre los demás:

   F(t) = Σ_{c ∈ D(t)} w_c · s_c(t) / Σ_{c ∈ D(t)} w_c

   Pesos de inicio, **no calibrados** y editables en «Detalle»: pulso 20, cara y ojos 15, voz 20, sudoración 20, idioma 25.

4. Suavizado EMA con constante de tiempo τ (4 s de inicio, editable). La línea gruesa es Î:

   Î(t) = Î(t−1) + α · (F(t) − Î(t−1)),   α = 1 − e^(−1/τ)

Qué entra en cada cofactor:

- **Pulso:** latidos por minuto. Más alto que la base sube.
- **Cara y ojos:** tensión facial (promedio de ceño, labios apretados, ojos entrecerrados y comisuras hacia abajo, de los blendshapes de MediaPipe Face Landmarker), ritmo de parpadeo y desvío de la mirada. Cada uno con su z; el canal es el promedio de los que haya.
- **Voz:** jitter, shimmer, variación de F0 y pausas de la grabación, más titubeos del puntaje. Sin grabación (modo escribir o demo) se usan titubeos y pausas.
- **Sudoración:** parte fásica de la EDA (señal limpia menos tónica), a 2 Hz.
- **Idioma:** deterioro por reactivo (sección 2), invertido porque ya sube cuando el inglés empeora.

Latencia: la sudoración (SCR) empieza 1 a 5 s después del estímulo, y el pulso responde en unos segundos. La línea en vivo no se adelanta: muestra la respuesta cuando ocurre. La latencia se usa para atribuir: un SCR cuenta como respuesta a un estímulo si empieza entre 1 s y 5 s + L después de él, y el ranking «Lo que más te estresa» compara el promedio de Î en los 10 s previos al estímulo con el promedio desde su inicio hasta su fin más L. L = 5 s de inicio, editable.

Puntos críticos: picos de Î sobre el umbral (70 de inicio) con subida de 8 o más, cruces del umbral, SCR ligados a un estímulo y marcas del analista.

## 8. Cara: micro-movimientos faciales (2026-12-15)

Se calculan en el equipo del piloto (`palas-lab/js/sensores-analista.js`) con los 52 blendshapes de MediaPipe Face Landmarker, un análisis por cuadro de la cámara (requestVideoFrameCallback). Se pide la mayor tasa de cuadros que dé la cámara.

Proxies de unidades de acción, por cuadro:
- AU4 ceño: promedio de browDownLeft/Right.
- AU1: browInnerUp.
- AU7 párpados tensos: promedio de eyeSquintLeft/Right.
- AU23/24 labios apretados: máximo entre mouthPress y mouthShrug.
- Mandíbula apretada: máximo entre mouthClose y jawForward, por (1 − jawOpen).
- Comisuras: máximo entre mouthFrown y mouthStretch.
- AU9 nariz arrugada: promedio de noseSneerLeft/Right.
Además: parpadeos por minuto y duración media del parpadeo, y cambios de mirada por minuto.

Micro-movimiento: en un proxy, la velocidad de subida pasa de k · σ_v (k = 3; σ_v = desviación de la velocidad durante los primeros 20 s con cara), el movimiento dura entre 40 y 500 ms y la señal vuelve a menos de 30 % de su pico sobre la base. No cuenta durante un parpadeo. Cada evento guarda tiempo, tipo y duración.

Cofactor cara = promedio de las versiones 0–100 (z contra la línea base + logística) de: tensión de AU, parpadeo, mirada y tasa de micro-movimientos por minuto (los que haya).

x_cara(t) = promedio de s_tensión, s_parpadeo, s_mirada, s_micro

Límite: a 30 cuadros/s un cuadro dura 33 ms, así que movimientos de menos de ~100 ms tienen pocos cuadros y se detectan peor. En la prueba automática (Chrome sin pantalla) se analizaron unos 11–12 cuadros/s aunque la cámara daba 30.

Entre equipos solo viajan estos números y eventos, nunca el video.

## 9. Voz: velocidad, pausas, titubeos y pronunciación (2026-12-15)

Se calcula en el equipo del piloto para cada respuesta hablada (`compartido/habla.js`, también usado por la app MAYDAY). El audio no sale del equipo; al analista solo llegan números.

**Pronunciación.** Motor: Pronunciada (moglearn/pronunciada, código Apache-2.0; modelo de voz ZIPA `anyspeech/zipa-small-crctc-500k`, CC BY 4.0, hay que dar crédito), compilado a WebAssembly y ejecutado en un worker. Compara la grabación con los sonidos esperados de la frase esperada. Los sonidos esperados se calculan antes, en Python, y se guardan en `compartido/pronunciacion-objetivos.json` (86 frases: 35 del laboratorio, 9 enmiendas y 42 de la app).
- Los números se pasan a la forma hablada de radio antes de sacar los sonidos: 240 → «two four zero», 119.7 → «one one niner point seven», 9 → «niner». Sin esto, «240» se leía «two hundred forty» y las cifras salían mal aunque estuvieran bien dichas.
- Alturas en pies (5000, 9000, 10000): se puntúa contra la forma dígito a dígito y contra «five thousand» / «niner thousand», y se queda la mejor.
- Puntaje de cada sonido y de cada palabra: probabilidad (0–1) de que se haya dicho como estaba escrito, por 100. Una palabra que no se oyó vale 0 y queda marcada «no se oyó».
- **Pronunciación de la respuesta** = promedio de los puntajes de las palabras esperadas (las omitidas cuentan 0). **Cobertura** = porcentaje de palabras esperadas que sí se oyeron.
- Peores palabras: las 3 de menor puntaje.

**Fluidez.**
- Tramo = desde que empieza a hablar hasta que termina (VAD). Pausas = silencios de 250 ms o más dentro del tramo.
- Palabras = palabras de la transcripción sin muletillas. Si no hay transcripción, se estiman por picos de energía (sílabas ÷ 1.5) y se marca «aprox.».
- **Velocidad (ppm)** = palabras / tramo en minutos. **Velocidad de articulación** = palabras / (tramo − pausas) en minutos.
- Muletillas: uh, um, er, eh, ah, hmm, este… Repeticiones: palabra repetida seguida.
- Latencia = tiempo desde que termina la instrucción hasta que empieza a hablar.
- Puntajes 0–100, referencias sin calibrar: velocidad = 100 · articulación / 150 ppm; pausas = 100 · (1 − fracción de pausa / 0.35); titubeos = 100 · (1 − titubeos por 10 palabras / 3); latencia = 100 · (6000 − latencia) / (6000 − 1500), entre 0 y 100.
- **Fluidez** = promedio ponderado de velocidad (0.4), pausas (0.3) y titubeos (0.3).

**Inglés de la respuesta** = promedio ponderado de:
- contenido (datos clave correctos): 0.45. En readback, respuesta y declaración: 0.6 · datos clave + 0.4 · readback. En comprensión dicha por voz: grupos de palabras clave de la respuesta esperada.
- pronunciación: 0.25
- fluidez: 0.15
- latencia: 0.15

Si falta una parte (por ejemplo, sin pronunciación), se reparte su peso entre las demás. Los pesos están en `PalasHabla.PESOS` y se pueden cambiar antes de cargar la página con `window.PALAS_PESOS_INGLES`. **No están calibrados.**

El cofactor «Inglés (respuestas)» del analista usa este puntaje de inglés cuando existe (en lugar del desempeño anterior) dentro del deterioro de la sección 2, que sube cuando el inglés empeora.

Prueba con voz sintética: clips en `tmp/habla_wav/`. No hay cifras de exactitud: no se ha comparado con evaluadores humanos.

## 10. Participante solo voz y estímulos nuevos (2026-12-15)

- La pantalla del participante no tiene respuestas escritas ni de opción. Cada reactivo: suena la instrucción de ATC (con sus estímulos), la pantalla dice «Escucha»; luego «Habla», la grabación empieza sola y termina sola por silencio (VAD) o por tiempo máximo. Después del toque de consentimiento no hace falta ningún botón.
- Comprensión (reactivos C): el piloto dice en inglés lo que entendió. Se puntúa por grupos de palabras clave (`claves` en el archivo de objetivos).
- Emergencia (D): la situación se oye (`audio/lab5/D0x_sit.mp3`) y el piloto declara MAYDAY / PAN PAN por voz.
- Enmienda de último momento: al terminar la autorización suena una corrección (`audio/lab5/Lxx_enm.mp3`). Lo esperado pasa a ser la versión enmendada.
- Tarea doble hablada: antes de la instrucción se oye «Remember squawk code …» o «Keep in mind: seven plus six …». Después del readback se pregunta «And the squawk code?» / «And the result?» y se graba la segunda respuesta. Correcta si aparece el valor esperado.
- Estímulos nuevos en NOMBRE_EST, COLOR_EST y PESO_EST: enmienda (peso 1.3) y emergencia (peso 1.6). En el analista cada estímulo es una banda de color en su momento exacto.

## 11. Ciclo laboratorio ↔ práctica MAYDAY (2026-12-15)

`compartido/sincronia.js` usa Supabase Realtime (proyecto palas-prototipo, solo llave publicable) en el canal `palas-sync-<sala>`, con la misma sala de los enlaces (`?sala=nico-lab`).
- Al terminar la sesión, el analista manda el perfil (`palas.perfil.v1`), que ahora incluye `voz`: inglés medio, pronunciación media, ppm media, palabras mal pronunciadas (puntaje menor de 60) y readbacks fallados, además de estímulos débiles y ejercicios recomendados.
- La app (`mayday-app/index.html?sala=nico-lab`) lo recibe y arma la práctica. Al terminar una práctica manda su avance (`palas.progreso_mayday.v1`).
- El analista aplica las banderas «subir reto» del avance a la exposición de la siguiente prueba (misma regla de `datos.js`).
- El canal no guarda mensajes: cada lado guarda lo último en su navegador y lo vuelve a mandar cuando el otro saluda. Si están en equipos distintos y nunca coinciden conectados, no se sincroniza; para eso sigue el archivo (exportar perfil / importar avance) y la cuenta PALAS.
- No se mandan audios.

## 12. Cinco medidas de inglés bajo estrés (2026-12-17)

Código: compartido/areas-ingles.js (lo usan el laboratorio y la app). Umbrales iniciales sin calibrar, editables en palas-lab/calibracion.html. Revelan áreas de oportunidad; no son un diagnóstico.

| Medida | Qué compara | Cuándo se marca |
|---|---|---|
| (a) Caída con estímulos | Inglés en calma contra con estímulos, por tipo de frase: readback, números, inglés llano, emergencia. Versión **con dificultad equivalente**: solo compara respuestas del mismo tipo de frase y la misma dificultad del contenido, y promedia las diferencias por grupo. | Caída de 10 puntos o más |
| (b) Números críticos | % de datos mal o faltantes por tipo (altitud, rumbo, frecuencia, squawk, otros) y por nivel de estímulo | 25 % o más en el peor dato |
| (c) Inglés llano contra fraseología | Puntaje, latencia, titubeos y palabras por minuto de readback y relevos contra respuestas fuera del guion | Brecha de 15 puntos o latencia 1.5 veces mayor |
| (d) Comprensión con mala señal | Comprensión por nivel de degradación (estática 0–3 más cortes) y por voz o acento | Primer nivel con comprensión menor a 70 |
| (e) Curva de olvido | Recuerdo según los días desde el repaso anterior, por categoría; estabilidad ajustada con la curva de FSRS-6. En el laboratorio, entre sesiones del mismo piloto; en la app, con los repasos | Categoría con menor estabilidad |

Para el piloto (Fase 0/1) la app muestra solo (a) con dificultad equivalente y (b). El resto aparece con ?todo=1 y en el analista. Ver aprendizaje.md §7.
