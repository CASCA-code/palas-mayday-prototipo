# Prototipo PALAS + MAYDAY

Dos piezas separadas que se pasan datos por un contrato JSON:

| Pieza | Dueño | Carpeta | Qué hace |
|---|---|---|---|
| **Laboratorio PALAS** | PALAS (Nico y Jorge del Carpio). Dueño de **todos los datos**. | `palas-lab/` | Sesión de estrés de ~30 min (configurable) en el teléfono. Mide cómo cae el inglés de radio con cada estímulo y entrega un perfil de áreas de oportunidad. |
| **App MAYDAY** | Programa de Jorge del Carpio; primer cliente de PALAS. Dueño del código de la app. | `mayday-app/` | Práctica diaria de 10 min, primero audio. Lee el perfil de PALAS, sube o baja la dificultad y devuelve el avance con banderas para que el lab suba el reto. |

Todo es estático: HTML, CSS y JS, sin servidor propio, sin APIs de pago. Los datos viven en `localStorage` del teléfono y se exportan o importan en JSON. **Nada está publicado.**

## Cómo correrlo

```bash
cd /workspace/mayday/prototipo
python3 -m http.server 8765
# abrir http://localhost:8765/  (página con las dos ligas)
```

- **El micrófono solo funciona en HTTPS o en localhost.** Abrir la IP de la laptop desde el teléfono (http://192.168…) no da micrófono.
- Para probarlo en el teléfono sin publicar: Chrome Android con cable USB, `chrome://inspect` → *Port forwarding* 8765 → localhost:8765. El teléfono abre `http://localhost:8765` y el micrófono sí funciona.
- Para ver sin micrófono: `palas-lab/index.html?demo=1` (reporte de demostración con piloto sintético y EDA simulada) y `mayday-app/index.html?auto=1&go=1` (práctica que se contesta sola).

### Flujo completo

1. Lab: «Empezar sesión» (o «Ver un reporte de demostración»).
2. Reporte: «Enviar perfil a MAYDAY en este teléfono».
3. MAYDAY: «Leer perfil del laboratorio» → «Empezar».
4. Al terminar, MAYDAY deja el avance en el teléfono. Lab: «Leer avance de MAYDAY en este teléfono». Si hay banderas, el lab sube esos estímulos para la siguiente sesión.

## Qué hay en cada carpeta

```
palas-lab/            laboratorio (index.html, lab.css, js/, audio/ 127 clips, fonts/, icons/)
  js/lab.js           sesión, fases, tarea doble, análisis, perfil, reporte y línea de tiempo
  js/radio.js         radio con Web Audio: banda 300–3400 Hz, estática, cortes, heterodino, cabina, alarmas; grabación con VAD
  js/transcribir.js   Web Speech, Whisper en el navegador o texto
  js/puntaje.js       calificación (port de ../readback/phraseology.py)
  js/eda.js           sensor de sudoración: adaptadores, SCR, fusión
  js/datos.js         almacén PALAS y contrato
mayday-app/           app de práctica (index.html, app.css, js/app.js + copias de puntaje/radio/transcribir; audio/ 184 clips)
vendor/whisper/       transformers.js + ONNX Runtime WASM + modelos (tiny.en y tiny.en afinado ATCO2)
contrato/             CONTRATO.md, SIMULADOR.md, ejemplos/*.json
tools/                bancos y generación de audio (Python + edge-tts + ffmpeg), pruebas con Playwright, export ONNX
capturas/             capturas de pantalla de las pruebas
estudio_ingles_llano.md   estudio con fuentes y categorías en orden
metricas.md               todas las métricas y fórmulas
sensor_eda.md             sudoración: método, adaptadores, sensores, contrato
repos_investigados.md     qué se revisó en GitHub, licencias y qué se tomó
```

Regenerar audio y bancos: `python3 tools/generar_audio.py` (necesita edge-tts y ffmpeg; escribe `js/banco.js` en las dos apps).
Pruebas: `python3 tools/probar.py demo|sesion|sesion_whisper|whisper`, `python3 tools/probar_app.py`, `python3 tools/comparar_whisper.py`, `node tools/test_puntaje.js`.

## Transcripción y sus límites

| Modo | Chrome Android | iPhone (Safari) | Notas |
|---|---|---|---|
| Reconocimiento del navegador (Web Speech) | Sí. Manda el audio a Google. | Existe con prefijo `webkit` desde iOS 14.5 y usa el servicio de Apple; no lo probamos en un iPhone. | Da confianza por frase; necesita internet. |
| Whisper en el teléfono | Sí. Nada sale del teléfono. ~43 MB la primera vez, luego en caché. | Debería correr (WASM en un Worker), sin probar; en iPhones viejos puede ser lento o quedarse sin memoria. | En la laptop del box: carga 1.8 s, ~2.1 s por clip. En un teléfono será más lento. |
| Whisper afinado ATC (experimental) | Igual que Whisper, ~63 MB. | Igual. | Ver comparación en repos_investigados.md. |
| Escribir lo que dije | Siempre. | Siempre. | Respaldo; no mide latencia ni pausas de voz. |

Otros límites de iPhone: el audio solo arranca tras un toque (ya se hace así); Safari no tiene Web Bluetooth ni Web Serial, así que el sensor de sudoración solo entra por CSV; las pestañas en segundo plano pausan el audio.

## Qué falta para que Nico lo use en su teléfono

1. **HTTPS.** Sin HTTPS no hay micrófono fuera de localhost.
2. **Un lugar privado donde servirlo.** Recomendación: **Cloudflare Pages** con subida directa (`wrangler pages deploy`, sin GitHub) y **Cloudflare Access** delante, para que solo entren correos autorizados (Nico, Jorge y los 20 pilotos). Pages tiene límite de 25 MiB por archivo: el decoder de Whisper (30 MB) y el modelo ATC (48 MB) no caben, así que en la versión hospedada Whisper se baja de Hugging Face (el código ya lo permite) y el modelo ATC tendría que ir en otro almacén (por ejemplo Cloudflare R2) o quedarse fuera. Esto necesita la cuenta de Cloudflare de Nico y su OK: **no se ha hecho.**
3. Mientras tanto: cable USB + `chrome://inspect` (arriba), sin publicar nada.
4. Las dos apps deben quedar en el **mismo dominio** para pasarse el perfil por `localStorage`; si no, se usa exportar/importar JSON.

## Pendientes conocidos

- Probar con pilotos reales (latencia, dicción y pesos del puntaje están sin calibrar).
- Probar el sensor con hardware real (hoy solo simulado y CSV).
- FSRS para la repetición en MAYDAY.
- Ranura de frecuencia cardiaca (Whoop por «Heart Rate Broadcast» BLE), sin hacer.
- Voces: TTS de Microsoft vía edge-tts; revisar términos antes de un uso comercial.

## Cambio del 2026-12-14: el teléfono es solo la app de inglés

- La raíz del sitio (`/`) lleva directo a la app del teléfono (`mayday-app/`), que se presenta como «Inglés de radio». No muestra el laboratorio ni la separación PALAS / MAYDAY.
- El laboratorio sigue aparte en `palas-lab/`, para usarlo en el laboratorio físico, en otro equipo.
- El teléfono inicia sesión y carga las áreas de oportunidad del resultado de la evaluación; ese resultado decide qué se practica.
- La separación interna se mantiene en código, datos (contratos `palas.*.v1`, claves `PALAS_*` en localStorage) y documentos.
- Nuevos ejercicios: pares mínimos (escuchar y decir), shadowing y falsos amigos. Repaso con FSRS por habilidad. Detalle y fuentes en `aprendizaje.md`.
- Cuentas: Supabase (proyecto `palas-prototipo`), solo con la llave publicable en `compartido/palas-config.js`. Con `?local=1` funciona sin conexión, guardando en el teléfono.


## Cambio del 2026-12-14 (tarde): app instalable, recordatorio, envoltorio nativo, voces reales y calibración

- **Se puede instalar (PWA):** las dos apps tienen `manifest.webmanifest`, iconos y `sw.js`. El service worker busca primero en la red y, si no hay red, usa la copia guardada. No guarda en caché ni los modelos .onnx/.wasm ni nada de otros dominios. En Android aparece el botón «Instalar la app»; en iPhone se instala con Compartir → «Agregar a inicio».
- **Recordatorio diario** (en el inicio, sección «Recordatorio diario»):
  1. Archivo .ics que se repite cada día. Funciona en iPhone y Android.
  2. Notificación por periodic background sync. Solo funciona en Chrome Android con la app instalada.
  3. Aviso dentro de la app si todavía no practicaste ese día.
- **Envoltorio nativo para BLE:** en `nativo/`, con Capacitor 7 y @capacitor-community/bluetooth-le (licencia MIT). Envuelve el laboratorio tal como está. El adaptador `palas-lab/js/eda-nativo.js` se comunica con el sensor EDA por Nordic UART. Los pasos para compilar están en `nativo/README.md`.
- **Voces reales:** ver `voces_reales.md`. Todavía no se reemplazó el audio sintético.
- **Calibración contra ATCO2:** ver `calibracion.md`. Solo se publican números agregados; los datos de ATCO2 no se redistribuyen.

## Cambio del 2026-12-14 (4 pm): interfaz v3 «panel de radio»

- La app del teléfono cambia a una placa gris carbón con ámbar de pantalla de radio, encabezado con tornillos como un radio COM y teclas rectangulares. Las secciones son listas con líneas, sin tarjetas redondeadas.
- Tipografía: B612 (cabina, Airbus), Barlow (texto) e IBM Plex Mono (lecturas), guardadas en `fonts/` con sus licencias OFL.
- El laboratorio usa los mismos colores y tipografías. Los iconos de la app instalada ahora son la pantalla «COM».
- Cachés del service worker: `ingles-radio-v3` y `palas-lab-v2`.
- Capturas antes/después: `capturas/ui_v3_*.png`. Repos consultados: `repos_investigados.md`.

## Cambio del 2026-12-15: estilo C «reproductor de audio»
- Nico eligió el estilo C de `/estilos/`. La app del teléfono y el laboratorio usan ahora fondo #0e0e10, superficies #1a1a1e y #242429, texto #f4f4f2, botón principal blanco en píldora y la tipografía Hanken Grotesk (`fonts/hanken.woff2`). Sustituye a la v3 «panel de radio».
- Inicio: tarjeta de sesión con forma de onda decorativa (no representa audio), botón «Empezar», lista «A continuación» sin numeración y lecturas de áreas de oportunidad con los valores reales del perfil. Ejercicio: reproductor con forma de onda y botón redondo; opciones numéricas en cuadrícula 2×2.
- Se quitó «· 10 min» del botón y «Son 10 minutos» del aviso diario, porque eran estimaciones (1 min por ejercicio), no datos medidos.
- Cachés del service worker: `ingles-radio-v4` y `palas-lab-v3`. Colores del manifest y theme-color: #0e0e10.
- Capturas: `capturas/ui_c_*.png` (`tools/capturas_ui_c.py`, `tools/capturas_ui_c_lab.py`).
