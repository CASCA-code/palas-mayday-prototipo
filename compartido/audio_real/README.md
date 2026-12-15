# Voz real de controlador (con transcripción humana)

> Nota 2026-12-15: el dueño decidió mantener estos clips publicados en GitHub Pages (el prototipo los carga desde `compartido/audio_real/`). Las licencias de abajo siguen vigentes: solo prototipo e investigación, con créditos visibles.

Fecha: 2026-12-15. 112 clips mono mp3 (16 kHz, 32 kbps, 2–8.4 s, mediana 5.3 s), 2.4 MB en total. Son transmisiones de **controlador** con rumbo, nivel/altitud, frecuencia, squawk, pista, velocidad o QNH, más indicativo. **No hace falta transcribir nada:** el texto sale de la transcripción humana de cada corpus (manifest.json). Se descartó todo texto con mayday/pan/emergencia/fuego/accidente. No se usó LiveATC.

## ⚠️ Licencias: solo prototipo interno / investigación

| Corpus | Clips | Licencia | ¿Uso comercial? | ¿Se puede publicar? |
|---|---|---|---|---|
| [ATCOSIM](https://www.spsc.tugraz.at/databases/ATCOSIM/) (TU Graz + EUROCONTROL), controladores reales en **simulación**, voz limpia | 44 | Texto propio del corpus ([license.txt](https://www2.spsc.tugraz.at/databases/ATCOSIM/DOC/license.txt)): gratis; «permitido usar para investigación y desarrollo, también en entorno comercial»; redistribuir **solo dentro de la propia organización**, con el aviso de copyright. Aviso: «no apto para entrenar o evaluar personal de control aéreo operativo, como entrenamiento de controladores o **pilotos**». | R&D sí. Producto de entrenamiento de pilotos: **no recomendado** (su propio aviso). | **No** (nada de GitHub Pages público) |
| [UWB-ATCC](https://lindat.mff.cuni.cz/repository/xmlui/handle/11858/00-097C-0000-0001-CCA1-0) (U. Bohemia Occidental, LINDAT; se usó el espejo HF Jzuluaga/uwb_atcc, split test) | 36 | CC BY-NC-SA 4.0 | **No** (NC) | Solo con atribución, NC y misma licencia |
| [ATCO2 1 h test set](https://www.atco2.org/data) (proyecto ATCO2; espejo HF Jzuluaga/atco2_corpus_1h, ya estaba en local) | 32 | «available for research purposes» (acuerdo de investigación; la página lo dice del test set) | **No** | **No** redistribuir |

Atribución mínima si se muestra algo: «Audio: ATCOSIM (TU Graz/EUROCONTROL), UWB-ATCC (Univ. of West Bohemia, CC BY-NC-SA 4.0), ATCO2 test set (ATCO2 project)».

**Consecuencia práctica:** estos clips sirven para la prueba interna con los 20 pilotos y para investigación. **No subirlos al repo público ni a GitHub Pages** (la carpeta se pensó fuera del deploy; el deploy por /tmp/pub copia `compartido/`, así que hay que excluir `audio_real/`). Para servirlos a un teléfono: bucket privado (Supabase Storage con URL firmada) solo para participantes. Para un producto comercial hay que pedir permiso a los dueños o grabar/licenciar audio propio. ATCO2 completo con licencia comercial existe en ELRA (ELRA-S0484), pero sin transcripción humana (sin ground truth).

## Archivos

- `<id>.mp3`: audio recortado al habla (±0.25 s) y normalizado a −20 dBFS de RMS.
- `manifest.json`: `{version, count, clips:[…]}`. Por clip: `id, file, transcript` (minúsculas, números en palabras), `transcript_original`, `key_items` (callsign, heading, altitude, speed, frequency, squawk, runway, qnh normalizados), `readback_expected` (lista ordenada `{type,value}`), `speaker_role`, `accent`, `speech_rate_wpm`, `snr_db_est`, `duration_s`, `difficulty`, `dataset`, `license`, `source_id`, `real_traffic`, `audio_text_check`, `callsign_confidence`, `stimulus_type:"voz_real"`.
- Datos crudos: `/workspace/audio_real_raw/` (144 MB; UWB test.parquet, ATCOSIM wavs elegidos y fulldata.csv, license.txt) y scripts en `/workspace/audio_real_raw/work/`. ATCO2: `/workspace/mayday/datos_calibracion/atco2_wav/`.

## Cómo se hizo y límites

- Selección: duración 2–10 s, controlador, ≥1 dato numérico + indicativo válido; reparto por tipo de dato, por controlador (ATCOSIM) y por aeropuerto (ATCO2). Datos clave extraídos con reglas (`work/keyitems.py`) y revisados a ojo en una muestra: **son heurísticos**. El indicativo de ATCO2 con letras fonéticas puede estar truncado (`callsign_confidence: medium`).
- **Acento:** ATCOSIM sí es por controlador (alemán, suizo francés, suizo alemán). UWB-ATCC y ATCO2 son **inferidos por aeropuerto/corpus**, no por hablante.
- **Rol:** UWB trae etiqueta de controlador (AT). ATCO2 no trae rol por segmento en este export; se infirió por contenido.
- **SNR:** estimación simple por energía (habla vs. 20 % de cuadros más bajos). Es relativa, no una medida de laboratorio. WPM cuenta cada dígito dicho como palabra, por eso sale 180–260; en ATC normal es así.
- `difficulty`: hard si SNR<15 dB o WPM>250; easy si SNR≥25 y WPM≤190; el resto medium. Hay 12 easy, 76 medium, 24 hard.
- Verificación audio↔texto: pasada de whisper-small float32 solo como control (no como verdad). 108 de 112 coinciden; 4 quedan con `audio_text_check: weak` (audio ruidoso donde el ASR falló). Se descartaron 5 clips más con sospecha de desalineación.
- ATCOSIM es simulación con controladores reales (voz limpia, sin ruido de radio); `real_traffic:false`. UWB y ATCO2 son tráfico real por radio.

## Integración sugerida (sin tocar js todavía)

**Lab (palas-lab/lab.js):** nuevo tipo de ítem
`{ type:"voz_real", clipId:"uwb_…", url: <URL firmada o ruta privada>/<file>, transcript, expected: readback_expected, difficulty, accent }`.
1. Cargar `manifest.json` al iniciar la sala; el analista elige `difficulty` y mezcla acentos según el nivel de estrés del bloque.
2. Reproducir el mp3 en el teléfono (mismo canal Web Audio que ya aplica ruido/estática/banda angosta; la voz real puede ir sin efecto o con el efecto encima) y abrir la ventana de respuesta por voz.
3. Puntuar con el `puntaje.js` actual contra `readback_expected` (hoy compara contra el texto sintético; basta pasar la lista de ítems y `transcript` como referencia). Registrar `clipId`, `difficulty`, `accent` y WPM del clip junto al evento del estímulo, para ver en el eje X qué clip pegó más.
4. Latencia de arranque y pausas se miden igual que con TTS; el WPM del clip sirve para normalizar la velocidad del piloto.

**App de inglés:** el mismo mp3 como ítem de escucha «voz real»: el audio, el texto después de contestar y los `readback_expected` como casillas (indicativo, rumbo, nivel…). Usar `accent` y `difficulty` para el orden de exposición del FSRS (empezar easy/ATCOSIM, subir a hard/UWB/ATCO2).

**Antes de producir:** (1) mover los mp3 a almacenamiento privado; (2) decidir con Nico si ATCOSIM entra a producto de pilotos (su aviso lo desaconseja); (3) si hace falta audio publicable, grabar frases de controladores con permiso o pedir licencia a los autores.
