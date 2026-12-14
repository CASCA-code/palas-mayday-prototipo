# Calibración del puntaje contra transcripciones humanas (ATCO2, 1 h de prueba)

Fecha: 2026-12-14. Datos: ATCO2 «1h test set» (871 frases reales de Praga y otros aeropuertos). Su licencia solo permite investigación, así que se usaron **en local**: el repo no tiene ni audio ni texto de ATCO2, solo estos números. Scripts: `tools/calib_1_exportar.py`, `calib_2_asr_fw.py` y `calib_4_analizar.js`. Este último usa el mismo `puntaje.js` que la app.

## Cómo se midió

- **Modelo:** whisper tiny.en, el mismo que corre en el teléfono, en faster-whisper float32 (en esta máquina el modo int8 de CTranslate2 da texto basura y se descartó).
- **Datos críticos:** se sacan de la transcripción humana del controlador: rumbo, nivel o altitud, QNH, squawk, pista y frecuencia. Hubo 387.
- **Pares instrucción→colación:** una frase del controlador seguida por la del piloto en la misma grabación. Hubo 84 pares con datos críticos (93 datos juzgados).

## Resultados (tiny.en)

| Medida | Valor |
|---|---|
| WER medio / mediana | 1.27 / 1.00 |
| Datos críticos reconocidos en el audio del controlador | 98 de 387 (25 %) |
| Acuerdo del veredicto de colación (bien/mal) con el humano | 39.8 % (kappa de Cohen 0.10) |
| Colaciones que el humano da por buenas y la app por malas | 56 |
| Colaciones que la app da por buenas y el humano por malas | 0 |
| Puntaje de colación: media con texto humano / con ASR | 38.3 / 7.3 de 100 |
| Puntaje de colación: error absoluto medio / Pearson r | 31.7 puntos / 0.30 |

El modelo tiny.en afinado en ATC (jlvdoorn/whisper-tiny.en-atco2-asr) se convirtió a CTranslate2 y no produjo texto usable, así que no se reporta. No hubo tiempo de correr whisper small.

## Qué dice esto

1. **Con radio real, el ASR del teléfono no basta para calificar.** Casi nunca da por buena una colación mala (0 casos), pero rechaza la mayoría de las buenas. Es un error en el sentido «seguro», pero frustra a quien practica.
2. **El puntaje es duro aun con texto perfecto.** Con la transcripción humana, las colaciones reales sacan 38/100 de media, porque los pilotos acortan (no repiten indicativo completo, dicen «descending one hundred»). Hay que aceptar formas cortas válidas antes de usar el puntaje con voces reales.
3. Para los ejercicios con audio sintético limpio de la app, estos números no aplican directamente: ahí la voz del usuario es la que se transcribe, no la radio.

Siguiente paso: aceptar colaciones abreviadas en `puntaje.js`, normalizar números hablados («one zero one four» = 1014) en ambos lados, y repetir con small y con un modelo ATC que sí funcione.
