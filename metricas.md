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
