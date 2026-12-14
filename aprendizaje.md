# Cómo aprende la app del teléfono (base científica)

App del teléfono: práctica diaria de inglés de radio. El teléfono solo inicia sesión y carga las áreas de oportunidad que salen de la evaluación en el laboratorio físico. Ese resultado es el criterio principal para decidir qué se practica. La separación interna entre laboratorio y app se mantiene en código, datos y documentos, pero no aparece en la pantalla.

Las cifras de abajo vienen de los estudios citados. Donde no hay cifra, se dice. Casi toda la evidencia es de aprendizaje de idiomas o de memoria en general, no de pilotos bajo estrés: hay que medirlo en la prueba con pilotos.

## 1. Qué se practica cada día

Cada sesión tiene 10 ejercicios, unos 10 minutos:

| Parte | Ejercicios | De dónde sale |
|---|---|---|
| Radio y fraseología | 6 | Los ejercicios recomendados por el resultado de la evaluación (por área de oportunidad), más el estímulo que más le bajó el desempeño. Sin resultado, una mezcla general. |
| Pares mínimos, escuchar | 1 | Percepción con varias voces (HVPT). |
| Pares mínimos, decir | 1 | Producción: decir la palabra para que se entienda. |
| Shadowing | 1 | Repetir pegado al audio. |
| Falsos amigos | 1 | Vocabulario que el español confunde. |

Los tipos se intercalan (round-robin por tipo), en vez de ir en bloques.

## 2. Principios y cómo se aplican

| Principio | Evidencia | Cómo está en la app |
|---|---|---|
| **Repaso espaciado (FSRS)** | Cepeda et al. 2006: en 317 experimentos el mejor intervalo crece con el tiempo que se quiere recordar. https://www.yorku.ca/ncepeda/publications/CPVWR2006.html · FSRS-6 predice mejor el olvido que SM-2 (log-loss 0.346 contra 0.722 en el benchmark público). https://github.com/open-spaced-repetition/srs-benchmark | Cada reactivo y habilidad es una tarjeta FSRS (js/repaso.js, con ts-fsrs 6.0.1). Retención objetivo 0.9. Los reactivos vencidos entran primero al plan del día y se marcan «repaso». Después de cada respuesta se dice cuándo vuelve. |
| **Práctica de recuerdo** | Adesope, Trevisan y Sundararajan 2017: g = 0.61 en general, 0.51 contra releer. https://gwern.net/doc/psychology/spaced-repetition/2017-adesope.pdf · Roediger y Karpicke 2006. https://doi.org/10.1111/j.1467-9280.2006.01693.x | En readback, respuesta a ATC y declarar, el piloto oye y responde de memoria. La respuesta modelo aparece solo después, en la retroalimentación. En vocabulario de nivel 3 o más, dice la frase en inglés a partir del español. |
| **Intercalado** | Brunmair y Richter 2019: g = 0.42 en general, pero negativo para listas de palabras (g = −0.39). https://pubmed.ncbi.nlm.nih.gov/31556629/ | Se intercalan tipos de ejercicio, sobre todo los que piden distinguir cosas parecidas (números, pares mínimos). El vocabulario nuevo no se intercala a la fuerza. |
| **Dificultades deseables** | Bjork 1994: lo que hace más difícil la práctica en el momento puede mejorar la retención. https://bjorklab.psych.ucla.edu/wp-content/uploads/sites/13/2016/04/EBjork_1994.pdf | El nivel sube o baja por tipo según los últimos 3 intentos (≥ 85 sube, < 50 baja). Al subir entran ruido, acento, habla rápida, cortes y presión de tiempo. El repaso llega cuando el reactivo está por olvidarse, no enseguida. |
| **Pares mínimos con varias voces (HVPT)** | Meta-análisis en SSLA 2024 (79 estudios): g = 0.92 pre/post y 0.67 contra control. https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/high-variability-phonetic-training-hvpt-a-metaanalysis-of-l2-perceptual-training-studies/6ABB8C1F32D88D53EA8D05A4565E76F6 · Sakai y Moorman 2018: percepción d = 0.92, producción d = 0.54. https://doi.org/10.1017/s0142716417000418 | 21 pares en 4 voces (en-US masculina y femenina, en-IN, en-GB). Escuchar: «¿Qué palabra oíste?». Decir: se muestra la palabra, el piloto la dice y se compara con la transcripción contra la palabra y contra su par. Después puede oír las dos. |
| **Shadowing** | Hamada 2016: mejor percepción de fonemas en todos los niveles y mejor comprensión en niveles bajos. https://journals.sagepub.com/doi/10.1177/1362168815597504 | 8 frases de radio con varias voces. Se califica cuánto de la frase se reconoció. Es apoyo, no el centro. |
| **Momento de la retroalimentación** | Kulik y Kulik 1988: en estudios aplicados la retroalimentación inmediata suele ayudar más; en laboratorio de listas, a veces la demorada. https://doi.org/10.3102/00346543058001079 | Retroalimentación inmediata después de cada respuesta: correcto o no, qué faltó, la respuesta esperada y cuándo vuelve el reactivo. |
| **Sesiones cortas y racha diaria** | La práctica distribuida rinde más que la concentrada (Cepeda et al. 2006, arriba). Sobre la racha como motivación no usamos una cifra: es una decisión de diseño, no un resultado medido aquí. | Sesión de unos 10 minutos. La racha cuenta días seguidos con al menos una sesión terminada y se muestra arriba con la llama. |
| **Sobreaprendizaje** | Driskell, Willis y Copper 1992: d = 0.63 en retención. https://doi.org/10.1037/0021-9010.77.5.615 | FSRS sigue programando repasos de lo ya sabido, con intervalos largos. |

## 3. FSRS: detalles

- Librería: vendor/fsrs/ts-fsrs.umd.js (ts-fsrs 6.0.1, MIT, open-spaced-repetition).
- Una tarjeta por habilidad y reactivo. En pares mínimos, cada lado del par es una tarjeta (p01-a, p01-b).
- Nota a partir del puntaje 0–100: menos de 50 = Again, 50–69 = Hard, 70–89 = Good, 90 o más = Easy. Es una regla nuestra, no viene de FSRS.
- Guardado en localStorage (MAYDAY_APP_repaso, nombre interno).
- Habilidades: numeros, readback, plain_english, emergencia, percepcion, pronunciacion, vocabulario.
- El inicio muestra «para repasar hoy», «para mañana» y «reactivos vistos».
- Pendiente: optimizar los parámetros de FSRS con el historial real de los pilotos (hoy usa los valores por defecto).

## 4. Qué se entrena: transferencia del español y datos previos

| Problema | Origen | Ejercicio |
|---|---|---|
| 13/30, 15/50 y demás -teen/-ty | Transferencia del español (hipótesis por fonología); números como prioridad del estudio | Pares p01–p06; «Escucha números» |
| th (three, thousand, north) | Transferencia del español (hipótesis) | p07–p09 |
| v/b (victor, five, above) | Transferencia del español (hipótesis) | p10–p12 |
| Vocal larga y corta (feet/fit, leave/live, sheep/ship) | Transferencia del español (hipótesis) | p13–p15 |
| Consonantes finales (left, hold, knots, cleared) | Transferencia del español (hipótesis) | p16–p19 |
| Acento de la palabra (descend/descent, maintain/mountain) | Transferencia del español (hipótesis) | p20–p21; shadowing |
| Falsos amigos (actually, eventually, resume, record, sensible…) | Transferencia del español (hipótesis) | 12 frases, «Falsos amigos» |
| Acentos y habla rápida; frecuencia saturada | Encuesta (ver estudio_ingles_llano.md) | Condiciones del audio por nivel: acento, versión rápida, cortes |
| Vocabulario y estructura del mensaje | Encuesta | Vocabulario, responder a ATC, falsos amigos |
| Números; MAYDAY sin lenguaje suavizado; pista y rodaje; varias instrucciones; inglés llano | Prioridades del estudio | Escucha números, declarar emergencia, readback con pista/rodaje, mensajes con varios datos, responder a ATC |

Los errores típicos del hispanohablante son hipótesis hasta medirlos con pilotos (ver /workspace/mayday/research/AVIATION_ENGLISH_LEARNING.md §3.1). Por eso el resultado de la evaluación manda: decide qué parte de radio entra cada día.

## 5. Audio

Los clips de pronunciación, shadowing y falsos amigos se generaron con edge-tts (voces neuronales de Microsoft). Sirven para el prototipo. Antes de un uso comercial hay que revisar los términos de ese servicio o cambiar a un TTS local.

## 6. Límites

- La calificación de «Pronunciar» y «Shadowing» depende de la transcripción del navegador o de Whisper, que puede fallar con acento. Por eso siempre se puede escribir.
- No hay todavía puntaje fonético por sonido (GOP). Ver repos_investigados.md, JamesBelanger/pronunciation-scoring.
- Los efectos citados no se han medido en pilotos. La prueba con pilotos debe comparar antes y después.
