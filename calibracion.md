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

## Herramienta de calibración (2026-12-17)

palas-lab/calibracion.html. No trae datos: trabaja solo con lo que se carga.

1. **Sesiones:** los JSON de «Descargar sesión completa» del laboratorio (varios a la vez).
2. **Distribuciones:** histograma del puntaje de inglés y de cada parte (contenido, pronunciación, fluidez, latencia, palabras por minuto), con media, p10, mediana y p90.
3. **Referencias humanas:** CSV con columnas sesion, n, puntaje_ref (0–100) o nivel_icao (1–6, se convierte a (nivel − 1) × 20). La plantilla sale de las sesiones cargadas. Se calcula error absoluto medio, Pearson r, kappa de Cohen con el umbral de aprobado y un diagrama de dispersión.
4. **Pesos y umbrales:** se editan sin tocar código y todo se recalcula al momento. «Guardar» los deja en localStorage (CALIBRACION_INGLES); los leen compartido/habla.js y compartido/areas-ingles.js en el laboratorio y en la app abiertos en ese navegador. También se exporta e importa calibracion_ingles.json.
5. **Sugerir pesos:** con 10 o más referencias busca la combinación de pesos del inglés con menor error. Es una sugerencia; hay que revisarla.

Todos los valores de inicio son iniciales y sin calibrar.

## Compuertas por fase (2026-12-17)

La app sale por fases. Cada paso necesita pasar una compuerta con datos reales; hasta entonces lo de la fase siguiente queda oculto para el piloto.

| Paso | Compuerta (número) | Qué se enciende |
|---|---|---|
| Fase 0/1 (hoy) | — | Para el piloto: práctica audio-primero, audio crudo, prioridad por categoría y 2 medidas base (errores en números críticos y caída calma → presión con dificultad equivalente). |
| Fase 1 → 2 | El reconocimiento de voz da **≤ 5 % de falsos errores en números críticos**, auditado contra la escucha humana del audio crudo. | Usar los puntajes de voz para decidir niveles y prioridades. |
| Fase 2 (5–10 pilotos) | En calibracion.html se ajustan **solo umbrales gruesos**: silencios, latencia base, falsos positivos del ASR. Los pesos finos se tocan hasta tener **10–20 pilotos**, con **2–3 pilotos fuera** para validar. | Umbrales ajustados. |
| Fase 2 → 3 | **≥ 50 % de los pilotos completan ≥ 3 sesiones en días distintos.** | FSRS-6, curva de olvido y las medidas 3–5 a la vista del piloto. FSRS-6 se aplica sobre **categorías y variantes con datos rotados**, nunca repitiendo la misma frase literal de MAYDAY. |

La vista completa ya existe para revisión interna: mayday-app/index.html?todo=1 (o ?fase=3). El laboratorio (analista) y calibracion.html muestran todo, con pesos iniciales sin calibrar.
