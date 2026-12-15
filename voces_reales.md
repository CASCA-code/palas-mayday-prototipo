# Voces reales de controlador: licencias y resultado

Fecha: 2026-12-14. Estado: **no se reemplazó el audio sintético**. Abajo, qué se revisó y por qué.

## Fuentes que sí se pueden reusar (revisadas en su página de Wikimedia Commons)

| Archivo | Licencia en Commons | Origen real | Comentario |
|---|---|---|---|
| [Flight 1549 FAA New York TRACON audio extract](https://commons.wikimedia.org/wiki/File:Flight_1549_FAA_New_York_TRACON_audio_extract.ogg) | PD-USGov-FAA | MP3 publicado por la FAA, con [transcripción oficial](https://www.faa.gov/sites/faa.gov/files/data_research/accident_incident/2009-01-15/Full_Transcript_L116.pdf) | La mejor candidata: obra del gobierno de EE. UU. y transcripción humana certificada. Todos sobrevivieron. |
| [Asiana 214 – KSFO Tower](https://commons.wikimedia.org/wiki/File:Asiana_214_crash_-_KSFO_Tower_ATC_recording.ogg) | PD-USGov-FAA | FAA | Accidente con víctimas. Sensible. |
| [N722BD crash ATC traffic](https://commons.wikimedia.org/wiki/File:N722BD_crash_ATC_traffic.oga) | PD-USGov-FAA | FAA | Accidente fatal. Sensible. |
| [2026 Greenacres Learjet crash](https://commons.wikimedia.org/wiki/File:2026_Greenacres_Learjet_Crash_ATC_Audio.wav) | CC0 | Subida por usuario | Accidente fatal. Sensible. |
| [1 DCA 108 KRANT 1329-1344 UTC](https://commons.wikimedia.org/wiki/File:1_DCA_108_KRANT_1329-1344_UTC.ogg) | PD-USGov-FAA | FAA, 11-sep-2001 | No usar en entrenamiento. |

## Fuentes bloqueadas y por qué

| Fuente | Motivo |
|---|---|
| LiveATC.net | Sus términos solo permiten uso personal no comercial. |
| Archivo de Commons «MAYDAY – Lavatory Leak Floods Frontier Cabin» | Aparece como PD-USGov-FAA, pero su descripción dice que el audio es de LiveATC.net: la etiqueta está mal. Se descartó. |
| UWB-ATCC | CC BY-NC-SA: no comercial. |
| ATCOSIM | Su licencia prohíbe usarlo para entrenar pilotos. |
| ATCO2 (1 h de prueba y 4 h) | Acuerdo de uso solo para investigación. Se usa **solo en local** para calibrar (ver calibracion.md) y no se redistribuye. |
| Copias en Hugging Face de los anteriores | Heredan la licencia original y a veces la traen mal puesta o sin ella. |

## Qué pasó al intentar usarlas

1. Se cortaron 211 fragmentos por energía de las 6 grabaciones.
2. Para cada uno se sacó texto con dos modelos (whisper small y un tiny afinado en ATC). La regla era aceptar solo los cortes donde ambos coinciden en los números.
3. **Ningún corte pasó.** Después se encontró la causa: en esta máquina, el modo int8 de CTranslate2 da texto basura (por ejemplo, «Romantic slapping»). En float32 el mismo modelo sí transcribe bien. Por eso esas transcripciones no sirven.
4. No se agregó ningún clip real a la app. Las respuestas del ejercicio tienen que venir de una transcripción humana, no de un modelo.

## Siguiente paso (corto)

- Usar la grabación FAA L116 (vuelo 1549, 20:20–20:40 UTC) con su transcripción oficial: las páginas 1–3 son tráfico rutinario de salida (rumbos, altitudes, frecuencias) y sirven para ejercicios de escucha y colación con respuesta verificada.
- Falta alinear los tiempos de la transcripción con el audio. El MP3 dura 20 min 30 s y parece tener silencios recortados, así que la hora UTC no cae directo en el segundo del audio. Una persona tarda unos 30 min en hacerlo, o se puede alinear con whisper en float32.
- Fuera de una sección marcada y opcional, no usar audio de accidentes fatales ni del 11-sep.

## Voz real de controladores en el prototipo (2026-12-15)

Los 112 clips de `compartido/audio_real/` (ATCOSIM, UWB-ATCC, ATCO2) ya son un estímulo del laboratorio (`voz_real`, «Voz real ATC», banda verde azulada en el eje X del analista) y un modo de práctica en la app («Práctica con voz real»). El dueño decidió publicarlos en GitHub Pages; sus licencias son de investigación (UWB-ATCC CC BY-NC-SA 4.0, ATCO2 solo investigación, ATCOSIM solo uso interno de la organización), así que el prototipo muestra los créditos y no es para uso comercial.
- Los reactivos se generan con `tools/voz_real_banco.py` (lee `manifest.json` y escribe `js/voz-real-banco.js` en el lab y en la app). El objetivo del readback sale de `readback_expected` con el indicativo al final; los indicativos de letras van en alfabeto fonético.
- Se usan 108 de 112: los 4 con `audio_text_check: weak` quedan fuera porque su transcripción no se pudo confirmar contra el audio.
- Puntaje: el mismo de siempre (`puntaje.js`). Sin frase en `pronunciacion-objetivos.json` no hay puntaje de pronunciación y el de inglés usa contenido, fluidez y latencia.

