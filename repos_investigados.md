# Repos investigados

Regla de Nico: antes de construir, buscar en GitHub qué ya existe y reusar lo bueno con licencia compatible (MIT, Apache-2.0, OFL). Las copias nuevas están en la biblioteca compartida (`/home/box/vault_assets/biblioteca/`, índice `/home/box/vault/biblioteca/INDEX.md`). Las de Mayday de noviembre siguen en `/workspace/mayday/repos/` (ver su `REPOS.md`).

**Usado** = está en el prototipo. **Idea** = se leyó y se copió el enfoque, no el código. **No** = se descartó.

## Reconocimiento de voz ATC

| Repo / modelo | Licencia | Decisión |
|---|---|---|
| huggingface/transformers.js (v3.8.1) | Apache-2.0 | **Usado.** Corre Whisper en el navegador (`vendor/whisper/`, con su LICENSE). |
| Xenova/whisper-tiny.en (ONNX q8) | Apache-2.0 (pesos de OpenAI Whisper, MIT) | **Usado**, modelo por defecto. 43 MB. |
| jlvdoorn/whisper-tiny.en-atco2-asr (Hugging Face) | Apache-2.0 | **Usado, experimental.** No tenía ONNX: lo exportamos (`tools/atc_onnx/`), quitamos la entrada `cache_position` que transformers.js no manda y lo cuantizamos a 8 bits (decoder 50 MB). Se elige en «Whisper afinado con radio ATC». Resultado abajo. |
| jlvdoorn/WhisperATC | LGPL-3.0 | **Idea.** Recetas de afinado; no se copió código. |
| jack-tol/fine-tuning-whisper-on-atc-data y su modelo medium | MIT | **No** en el teléfono: medium es demasiado grande. Sirve si algún día se califica en servidor. |
| junzis/whisper-tiny-atcosim | ver tarjeta del modelo | **No** por ahora; candidato a comparar igual que el de ATCO2. |
| idiap/atco2-corpus, ATCOSIM | MIT (código); los datos tienen su propia licencia | **Idea.** Origen de los modelos ATC; no se bajaron audios. |
| idiap/w2v2-air-traffic | MIT | **No.** Wav2Vec2 no alucina como Whisper, pero no hay versión lista para el navegador. |
| Jzuluaga/bert-base-ner-atc-en-atco2-1h | Apache-2.0 | **No** todavía. Saca indicativos y comandos con NER; hoy lo hacemos con reglas en `puntaje.js`. Candidato si las reglas fallan con pilotos reales. |
| Críticas de alucinación de Whisper (`../repos/critique/`) | varias | **Idea.** Por eso el puntaje compara contra la respuesta esperada y el modo escrito siempre existe. |

**Comparación en el navegador** (`tools/comparar_whisper.py`, `tools/whisper_comparacion.json`): 12 autorizaciones del banco, cada una en voz TTS de EE. UU. y con acento (24 clips, TTS limpio, no radio real).

| Modelo | Voz | Palabras de contenido reconocidas | Datos críticos correctos | ms por clip |
|---|---|---|---|---|
| whisper-tiny.en | EE. UU. | 85% | 18 de 27 | ~2,100 |
| whisper-tiny.en | acento | 71% | 14 de 27 | ~2,100 |
| tiny.en afinado ATCO2 | EE. UU. | 81% | 16 de 27 | ~1,800 |
| tiny.en afinado ATCO2 | acento | 74% | 15 de 27 | ~1,800 |

Lectura: con TTS limpio no hay ganador claro. El afinado escribe los números en palabras («four five two») y, sin freno, se quedaba repitiendo una palabra; se agregó `no_repeat_ngram_size: 4` y `max_new_tokens: 120`. La prueba que importa es con voces reales de pilotos y ruido, en la prueba de los 20.

## Readback y fraseología

| Repo | Licencia | Decisión |
|---|---|---|
| `/workspace/mayday/readback/` (nuestro) | propio | **Usado.** `phraseology.py` portado a JS (`puntaje.js`) y sus 30 reactivos (`bank.json`) entran a MAYDAY. |
| REDA-ATC (detección de errores de readback) | sin licencia | **Idea** solamente: comparar dato por dato con estado correcto / incorrecto / faltante. |
| Fraseología Eurocontrol (`../research/corpus/phraseology/`) | MIT | **Idea.** Formato de las respuestas modelo. |

## Entrenadores de inglés aeronáutico y apps tipo Duolingo

| Repo | Licencia | Decisión |
|---|---|---|
| chizuko-prg/aviation-english-response-trainer (biblioteca/aviacion) | código MIT; contenido con licencia aparte | **Idea.** Formato de «escucha y responde con tarjeta». No se copió su contenido. |
| chylek/atc-sim (biblioteca/aviacion) | MIT | **Idea.** Cómo degradar la radio (cortes, estática, voces distintas). Nuestra cadena de Web Audio es propia. |
| ronaldvdmeer/ATC-Trainer | MIT | **Idea.** Flujo de práctica de radio. |
| Openlang (clon de Duolingo) | GPL-3.0 | **No.** La licencia obligaría a abrir todo el código de MAYDAY. |
| open-spaced-repetition/ts-fsrs | MIT | **Pendiente.** Hoy MAYDAY repite lo fallado con una regla simple (fallado: vuelve al día siguiente; bien: espera 3 días). FSRS es el siguiente paso cuando haya historial real. |

## Degradación de audio

| Repo | Licencia | Decisión |
|---|---|---|
| iver56/audiomentations | MIT | **Idea.** Rangos de filtro de banda y ruido. Es Python, no corre en el navegador. |
| VHF-Sim2Real | MIT | **Idea.** Qué hace sonar a VHF real (banda 300–3400 Hz, compresión, squelch). |
| edge-tts (herramienta para generar los clips) | LGPL-3.0 + MIT | **Usado solo para generar audio**, no va dentro de la app. Usa el servicio de voces de Microsoft Edge: antes de un uso comercial hay que revisar sus términos o cambiar a un TTS local como Piper. |

## Estrés en la voz y carga cognitiva

| Repo | Licencia | Decisión |
|---|---|---|
| zihan-wu/Voice-Stress-Analysis | MIT | **No** en el prototipo. Es investigación con datasets, no un detector listo. |
| openSMILE | licencia no OSI (uso académico) | **No.** |
| eGeMAPS_estimator | MIT | **Pendiente.** Rasgos de voz (tono, jitter) para una versión futura del eje Y. |
| jsPsych | MIT | **Idea.** Tiempos y registro de eventos. |
| OpenMATB (NASA MATB) | sin licencia clara (NOASSERTION) | **Idea.** La tarea doble del lab (tres indicadores) se inspira en MATB; el código es propio. |

## Sudoración (EDA) y frecuencia cardiaca

Detalle en `sensor_eda.md` §6.

| Repo | Licencia | Decisión |
|---|---|---|
| neuropsychology/NeuroKit (biblioteca/fisiologia) | MIT | **Idea.** Método smoothmedian y umbral relativo de SCR, reescritos en JS. |
| HIIT/Ledapy (biblioteca/fisiologia) | MIT | **Pendiente.** Para validar el detector fuera de línea. |
| ChangXiang-SCU/web-biosignal-console (biblioteca/fisiologia) | MIT | **Idea.** Fórmula Grove, formato serial y servicio Nordic UART. |
| cvxEDA | GPL-3.0 | **No.** |
| JiehangXie cvxEDA-for-E4 | Unlicense | Referencia. |
| HealthSciTech/pyEDA | sin licencia clara | **No.** |
| WESAD | uso de investigación | **Pendiente.** Para probar el detector con señal real. |
| jagan stress_affect_detection | MIT | Referencia (clasificador sobre WESAD). |
| EmotiBit | MIT | Opción de hardware abierto. |
| hedgertronic/whoop | MIT | Referencia. Confirma que la API de Whoop no da EDA cruda. |
| bleakheart, polar-ble-sdk (biblioteca/fisiologia) | ver INDEX | **Pendiente** para la ranura de frecuencia cardiaca. |

## Diseño

| Recurso | Licencia | Decisión |
|---|---|---|
| Lucide (íconos) | ISC | **Usado** en las dos apps. |
| IM Fell English SC (fuente de PALAS) | OFL | **Usado** (`palas-lab/fonts/` con su OFL). MAYDAY usa la fuente del sistema. |
