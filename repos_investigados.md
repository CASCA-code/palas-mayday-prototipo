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
| open-spaced-repetition/ts-fsrs | MIT | **Usado.** Ahora la app del teléfono programa el repaso con FSRS (ver la sección de aprendizaje y aprendizaje.md). |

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

## Aprendizaje de idiomas, pronunciación y repaso (app del teléfono)

Licencias revisadas con la API de GitHub el 2026-12-14.

| Repo | Licencia | Decisión |
|---|---|---|
| [open-spaced-repetition/ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) | MIT | **Usado.** 6.0.1 en vendor/fsrs/, con su LICENSE. Programa el repaso por habilidad (mayday-app/js/repaso.js). |
| [open-spaced-repetition/fsrs4anki](https://github.com/open-spaced-repetition/fsrs4anki) | MIT | **Idea.** Referencia del algoritmo FSRS y sus parámetros. |
| [open-spaced-repetition/py-fsrs](https://github.com/open-spaced-repetition/py-fsrs) | MIT | **Pendiente.** Para optimizar parámetros con historial real fuera del teléfono. |
| [open-spaced-repetition/awesome-fsrs](https://github.com/open-spaced-repetition/awesome-fsrs) | CC0-1.0 | Referencia de implementaciones y artículos. |
| [Sandaliy/Neuron](https://github.com/Sandaliy/Neuron) | MIT | **Idea.** Repaso con FSRS-6 y planes por tiempo. |
| [designfuchen/word-atlas](https://github.com/designfuchen/word-atlas) | MIT | **Idea.** Vocabulario con audio UK/US y repaso FSRS. |
| [JamesBelanger/pronunciation-scoring](https://github.com/JamesBelanger/pronunciation-scoring) | MIT | **Pendiente.** Alineación forzada y puntaje de pronunciación (GOP) en el navegador con ONNX. Candidato para calificar «Pronunciar» por sonido en vez de por transcripción. |
| [furkanbingol/EnglishPronunciation-App](https://github.com/furkanbingol/EnglishPronunciation-App) | MIT | **Idea.** Flujo de escuchar la palabra y recibir puntaje en móvil. |
| [ai-zahran/E2E-R](https://github.com/ai-zahran/E2E-R) | MIT | **No** en el teléfono: modelos grandes en servidor. |
| [jimbozhang/speechocean762](https://github.com/jimbozhang/speechocean762) | sin licencia indicada | **No.** Corpus de pronunciación; revisar licencia antes de usarlo. |
| [alisolphp/EchoTalk](https://github.com/alisolphp/EchoTalk) | MIT | **Idea.** Shadowing en el navegador con frases segmentadas. |
| [emilyalv/hvpt-portal](https://github.com/emilyalv/hvpt-portal) | MIT | **Idea.** Portal de entrenamiento HVPT. |
| [hannahsq/minimal-pairs](https://github.com/hannahsq/minimal-pairs) | sin licencia | **No.** Sin licencia no se reusa código. |
| [guyemerson/pyphon](https://github.com/guyemerson/pyphon) | otra (NOASSERTION) | **No.** |
| [sanidhyy/duolingo-clone](https://github.com/sanidhyy/duolingo-clone) (Lingo) | MIT | **Idea.** Estructura de lecciones y progreso. |
| [rick2781/Duolingo-Clone](https://github.com/rick2781/Duolingo-Clone) | MIT | **Idea.** Flujo de ejercicios en Android. |
| [Open-Apps-Studio/lingo-lessons](https://github.com/Open-Apps-Studio/lingo-lessons) | MIT | **Idea.** Cursos sin anuncios. |
| [kantord/LibreLingo](https://github.com/kantord/LibreLingo) | AGPL-3.0 | **No.** Obligaría a abrir el código. |
| [artcc/freelingo](https://github.com/artcc/freelingo) | AGPL-3.0 | **No.** Igual. |

## Cuentas y almacenamiento

| Repo | Licencia | Decisión |
|---|---|---|
| [supabase/supabase-js](https://github.com/supabase/supabase-js) (2.120.0) | MIT | **Usado.** vendor/supabase/, con su LICENSE. Solo con la llave publicable. |

## Diseño de interfaz (2026-12-14, v3 «panel de radio»)

| Repo / fuente | Licencia | Decisión |
|---|---|---|
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | Apache-2.0 | **Usado como guía.** Lista de rasgos de UI «hecha por IA»: texto con degradado, vidrio y desenfoque decorativos, barra de color a un lado de una caja redondeada, cuadrículas de tarjetas iguales, emojis o glifos como iconos. Se revisó la v3 contra esa lista. |
| [style-dictionary/style-dictionary](https://github.com/style-dictionary/style-dictionary) | Apache-2.0 | **Idea.** Sistema de tokens de diseño. Aquí los tokens van como variables CSS en `:root` (color, radio, tipografía), sin herramienta de build. |
| [primer/primitives](https://github.com/primer/primitives) | MIT | **Idea.** Tokens primitivos y semánticos separados (GitHub Primer). |
| [polarsys/b612](https://github.com/polarsys/b612) (vía google/fonts) | OFL-1.1 | **Usado.** B612, la tipografía que Airbus encargó para las pantallas de cabina. Títulos, números y etiquetas. En `fonts/` con su OFL. |
| [jpt/barlow](https://github.com/jpt/barlow) (vía google/fonts) | OFL-1.1 | **Usado.** Barlow, grotesca de señalización, para el texto. En `fonts/` con su OFL. |
| IBM Plex Mono (vía google/fonts) | OFL-1.1 | **Usado.** Lecturas, contadores y etiquetas técnicas. En `fonts/` con su OFL. |
| [lucide-icons/lucide](https://github.com/lucide-icons/lucide) | ISC | **Usado.** Iconos ya guardados en `mayday-app/icons/`; un solo set. |
| [ankidroid/Anki-Android](https://github.com/ankidroid/Anki-Android) | GPL-3.0 | **Idea.** Repaso por tarjetas con conteos claros (pendientes, mañana). No se copia código por la licencia. |
| [sanidhyy/duolingo-clone](https://github.com/sanidhyy/duolingo-clone) | MIT | **No.** Estilo de juego con colores brillantes y mascota; no va con pilotos. |
| [henriquesirot/EFBv](https://github.com/henriquesirot/EFBv) | sin licencia indicada | **Idea.** Bolsa de vuelo electrónica (EFB) de simulador: pantallas oscuras, datos en tablas, poco adorno. |
| [6639835/chart-viewer](https://github.com/6639835/chart-viewer) | MIT | **Idea.** Visor de cartas aeronáuticas. De ahí sale la tarjeta de datos color papel de vuelo. |
| [opiopan/simhid-g1000](https://github.com/opiopan/simhid-g1000) | MIT | **Idea.** Panel físico tipo Garmin G1000: teclas rectangulares rotuladas, pantalla oscura. |

## Estilos propuestos (2026-12-14, 4:30 pm)

Godly (godly.website) hoy redirige con 301 a **Recent** (https://recent.design/?ref=godly). Se revisaron https://recent.design/websites, https://recent.design/app-store-screenshots y las fichas de cada sitio (mapa del sitio: 1 430 fichas). Las maquetas están en `estilos/` y el índice en `estilos/index.html`.

### Sitios de Godly/Recent revisados

| Sitio | Ficha en Recent | Qué tiene de bueno |
|---|---|---|
| [Fidèle](https://fidele-editions.com/) | [ukagqeu-fidele](https://recent.design/i/ukagqeu-fidele) | Editorial: nombre en serif azul grande sobre blanco cálido, mucho aire, un solo color. Base del estilo A. |
| [Spring/Summer](https://springsummer.dk/) | [4g4c4jk-spring-summer](https://recent.design/i/4g4c4jk-spring-summer) | Texto corrido grande en naranja sobre crema y un número enorme; jerarquía solo con tamaño. Estilo A. |
| [Stripe Press](https://press.stripe.com/) | [uf56li6-stripe-press](https://recent.design/i/uf56li6-stripe-press) | Portada oscura con objetos y tipografía de libro; orden de catálogo. Estilo A. |
| [Porto Rocha](https://www.portorocha.com/) | [t2nnldv-porto-rocha](https://recent.design/i/t2nnldv-porto-rocha) | Retícula de estudio con listas numeradas y fotos; útil para listas. |
| Promova (app de idiomas) | [8cqr9rl-promova](https://recent.design/i/8cqr9rl-promova) | Captura verde saturada con letras blancas condensadas enormes. Base del estilo B. |
| [TWOMUCH](https://www.twomuch.studio/) | [qjcfc6n-twomuch](https://recent.design/i/qjcfc6n-twomuch) | Collage sobre blanco con acentos de color y una barra verde arriba. Estilo B. |
| [Area Technology](https://www.area.tech/) | [22utv8y-area-technology](https://recent.design/i/22utv8y-area-technology) | Pelota de tenis verde neón como bloque de color único sobre blanco. Estilo B. |
| Headspace | [dvv71qf-headspace](https://recent.design/i/dvv71qf-headspace) | Ícono naranja plano con una cara simple; color de marca sin degradados. |
| [Endel Manifesto](https://manifesto.endel.io/) | [d3jjask-endel-manifesto](https://recent.design/i/d3jjask-endel-manifesto) | Negro con dibujo lineal blanco y título centrado; calma de app de audio. Base del estilo C. |
| MD Vinyl | [14n2knf-md-vinyl](https://recent.design/i/14n2knf-md-vinyl) | Reproductor con portada de disco apilada; el objeto de audio es la interfaz. Estilo C. |
| [Desktop.fm](https://desktop.fm/) | [j7gwiq7-desktop-fm](https://recent.design/i/j7gwiq7-desktop-fm) | Reproductor mínimo gris con controles redondos. Estilo C. |
| Linear Mobile | [6lc4ss0-linear-mobile](https://recent.design/i/6lc4ss0-linear-mobile) | Oscuro, listas densas, poco color; orden y jerarquía por peso. |

### Cómo evitar el aspecto «hecho por IA»

| Fuente | Qué dice |
|---|---|
| [10 giveaways your design was generated by AI (Sister)](https://www.sistercompany.ai/blog/signs-your-website-was-designed-by-ai) | Números con cero delante (01, 02), etiquetas pequeñas en mayúsculas sobre cada título, fondos crema repetidos, tarjetas por todos lados. |
| [How to Avoid the "AI-Generated" Look (Tim Armstrong)](https://timarmstrongmarketing.com/blog/avoiding-ai-generated-website-design/) | Lo que delata es la repetición: la misma tarjeta con sombra en cada sección, sans del sistema, titular centrado. Hay que elegir tipografía, paleta y lógica de diseño antes. |
| [Why some AI websites feel interchangeable (Le Artist)](https://www.le-artist.cz/en/blog/why-ai-websites-look-the-same) | Degradado morado-azul, texto genérico, tres tarjetas iguales, iconos genéricos. |
| [r/UI_Design: How can you tell a design is AI?](https://www.reddit.com/r/UI_Design/comments/1uchh8o/how_can_you_tell_a_design_is_ai/) | Hilo sobre señales de UI hecha por IA además de los degradados morados. |
| [alexpate/awesome-design-systems](https://github.com/alexpate/awesome-design-systems) | Lista de sistemas de diseño reales para tomar patrones. |
| [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) | Análisis de sistemas de diseño de marcas conocidas en formato DESIGN.md. |
| [radix-ui/themes](https://github.com/radix-ui/themes) · [geist-org/geist-ui](https://github.com/geist-org/geist-ui) | Sistemas sobrios (Radix, Geist de Vercel) con escalas de color y tipografía definidas. |
| [Notas de Refactoring UI (gist)](https://gist.github.com/selcukcihan/b9418596a98abfcd4bbc622550820cc5) | Reglas concretas: jerarquía por peso y color, menos bordes, espaciado consistente. |

## Laboratorio: analista y participante (2026-12-15)

| Repo | Licencia | Para qué |
|---|---|---|
| [google-ai-edge/mediapipe](https://github.com/google-ai-edge/mediapipe) · `@mediapipe/tasks-vision` 0.10.21 | Apache-2.0 | Face Landmarker en el navegador: blendshapes de expresión, parpadeo y mirada; puntos de la frente para el pulso por cámara. Se carga desde jsDelivr, no se guarda en el repo. |
| [justadudewhohacks/face-api.js](https://github.com/justadudewhohacks/face-api.js) | MIT | Alternativa revisada para expresión facial. No se usa. |
| [Rouast-Labs/vitallens.js](https://github.com/Rouast-Labs/vitallens.js) | MIT | rPPG en el navegador. Revisado; es grande. Se usa un cálculo propio (verde de la frente, FFT). |
| [ThomasAquinas14/pulsecanvas](https://github.com/ThomasAquinas14/pulsecanvas) | MIT | Referencia de rPPG en canvas. |
| [prouast/heartbeat-js](https://github.com/prouast/heartbeat-js) | GPL-3.0 | Descartado por licencia. |
| [meyda/meyda](https://github.com/meyda/meyda) | MIT | Rasgos de audio. Revisado; jitter y shimmer se calculan con código propio (`voz-rasgos.js`). |
| [ianprime0509/pitchy](https://github.com/ianprime0509/pitchy) | 0BSD | Detección de tono. Revisado; el tono propio usa autocorrelación. |
| [peterkhayes/pitchfinder](https://github.com/peterkhayes/pitchfinder) | sin licencia | Descartado por falta de licencia. |
| [leeoniya/uPlot](https://github.com/leeoniya/uPlot) | MIT | Gráficas rápidas. Revisado; la gráfica es SVG propio para controlar el estilo. |
| [neuropsychology/NeuroKit](https://github.com/neuropsychology/NeuroKit) | MIT | Conceptos de limpieza de EDA, SCR y línea base. Ya estaba referenciado. |
| [lucide-icons/lucide](https://github.com/lucide-icons/lucide) | ISC | Iconos de línea. |

## Pronunciación y fluidez (2026-12-15)
| Repo / modelo | Licencia | Decisión |
|---|---|---|
| [moglearn/pronunciada](https://github.com/moglearn/pronunciada) (build de navegador en HF kimitonatsu/pronunciada) | Código Apache-2.0; modelo de voz ZIPA CC BY 4.0; onnxruntime-web MIT | **Elegido.** Corre en el navegador (WASM), da puntaje por palabra y por sonido. |
| [facebook/wav2vec2-lv-60-espeak-cv-ft](https://huggingface.co/facebook/wav2vec2-lv-60-espeak-cv-ft) | Apache-2.0 | Alternativa de fonemas CTC; habría que programar alineación y GOP. Más grande sin cuantizar. |
| [facebook/wav2vec2-xlsr-53-espeak-cv-ft](https://huggingface.co/facebook/wav2vec2-xlsr-53-espeak-cv-ft) | Apache-2.0 | Igual que el anterior. |
| [YuanGongND/gopt](https://github.com/YuanGongND/gopt) | BSD-3-Clause | Python, GOP con transformer (speechocean762); no corre en el teléfono. |
| [doheejin/HiPAMA](https://github.com/doheejin/HiPAMA) | BSD-3-Clause | Python, servidor. |
| [MahmoudAshraf97/ctc-forced-aligner](https://github.com/MahmoudAshraf97/ctc-forced-aligner) | BSD-2-Clause | Python; alineación, no puntaje. |
| [m-bain/whisperX](https://github.com/m-bain/whisperX) | BSD-2-Clause | Python; tiempos por palabra, no pronunciación. |
| Montreal Forced Aligner | MIT | Programa de escritorio. |
| [OpenPronounce/OpenPronounce](https://github.com/OpenPronounce/OpenPronounce) | AGPL-3.0 | Descartado por licencia y porque es servidor. |
| Whisper timestamps por palabra (transformers.js) | MIT | Útil para tiempos, no mide pronunciación; la fluidez sale del VAD existente. |
