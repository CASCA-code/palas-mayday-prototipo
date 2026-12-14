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
