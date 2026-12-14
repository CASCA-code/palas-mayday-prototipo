# Sensor de sudoración (EDA / GSR) en el laboratorio PALAS

> **DATOS PALAS.** La señal de EDA, sus análisis y el índice que sale de ella son datos del laboratorio PALAS. MAYDAY solo recibe el resumen dentro del perfil (`eda` en `palas.perfil.v1`).

Código: `palas-lab/js/eda.js` (`window.PalasEDA`). Se conecta en la pantalla de inicio («Sensor de sudoración») y el reporte lo muestra en «Estrés en el tiempo» y en «Sudoración (EDA)».

## 1. Lo básico de la señal

- **EDA** (actividad electrodérmica, también GSR) es la conductancia de la piel en microsiemens (µS). Sube cuando las glándulas sudoríparas se activan, y eso depende del sistema nervioso simpático. NeuroKit2 y Empatica la describen así.
- **Tónico (SCL):** el nivel lento, que cambia en decenas de segundos o minutos. Sirve como «nivel de activación» de fondo.
- **Fásico (SCR):** picos rápidos encima del tónico, que aparecen poco después de un estímulo. Una SCR se describe por su inicio, su pico, su amplitud (pico − inicio) y su latencia (inicio − estímulo).
- **Tiempos:** según el README de web-biosignal-console, el tiempo de subida de una SCR es de 1 a 3 s y la señal útil está por debajo de 1 Hz, así que 4–10 Hz alcanzan. Empatica E4 graba EDA a 4 Hz (Scientific Reports, tabla de especificaciones: https://www.nature.com/articles/s41598-022-25949-x/tables/3; WESAD: https://archive.ics.uci.edu/ml/datasets/WESAD%2B%2528Wearable%2BStress%2Band%2BAffect%2BDetection%2529).
- **Guía de método:** Society for Psychophysiological Research, *Publication recommendations for electrodermal measurements* (Boucsein et al., 2012): https://pubmed.ncbi.nlm.nih.gov/22680988/. Pendiente: revisar el texto completo para fijar la ventana de latencia y la amplitud mínima que recomienda; no lo pudimos leer completo.
- **Qué no es:** una SCR dice «hubo activación», no «estrés» ni «miedo». También responde a movimiento, respiración profunda, hablar y temperatura. Por eso el índice EDA solo pesa 40% y solo si la señal pasa el control de calidad.

## 2. Qué hace el laboratorio con la señal

| Paso | Cómo | De dónde |
|---|---|---|
| Captura | Cada muestra lleva el reloj de la sesión (ms desde el inicio). Los estímulos ya llevan ese mismo reloj, así que la alineación es directa. Con CSV se usa `unix_ms` contra `inicio_unix_ms` de la sesión, o `t_ms`/`t_s` con un desfase. | diseño propio |
| Remuestreo | Interpolación lineal a 10 Hz. | — |
| Limpieza | Promedio móvil de 3 muestras. | — |
| Tónico / fásico | Mediana móvil de 4 s = tónico; fásico = limpio − tónico. | método «smoothmedian» de NeuroKit2 (MIT), ventana por defecto de 4 s: https://neuropsychology.github.io/NeuroKit/_modules/neurokit2/eda/eda_phasic.html |
| SCR | De un mínimo local a un máximo local. Se acepta si la amplitud ≥ máx(0.02 µS, 10% de la SCR más grande) y la subida dura 0.3–5 s. | el 10% relativo copia `amplitude_min=0.1` de `eda_findpeaks` de NeuroKit2; el 0.02 µS es nuestro, por calibrar |
| Respuesta a un estímulo | Hay respuesta si una SCR empieza entre 1 y 5 s después del inicio del estímulo o de la instrucción de ATC. | ventana nuestra, más ancha que la de 1–3 s de subida para cubrir el retraso del Bluetooth; por calibrar |
| Por estímulo | Tasa de respuesta (%), amplitud media y latencia media. | — |
| Por reactivo | Índice EDA = 0.5 · subida del tónico sobre el de los reactivos de la fase base (escalada a la subida máxima de la sesión) + 0.5 · suma de amplitudes de SCR que empiezan durante el reactivo o 3 s después, entre la suma más alta de la sesión. Ambos en 0–100. | diseño propio |
| Fusión (eje Y) | Índice con sudoración = 0.6 · índice del laboratorio + 0.4 · índice EDA, solo si la calidad es buena; si no, se queda el del laboratorio. | diseño propio |
| Control de calidad | Muestreo real ≥ 3 Hz, ≥ 90% de valores entre 0.05 y 60 µS, señal no plana y que cubra ≥ 60% de la sesión. | diseño propio |

En la gráfica: línea punteada azul = índice con sudoración; banda verde abajo = conductancia en µS con marcas en cada SCR. Si la fuente es simulada, el título lo dice.

## 3. Adaptadores (enchufables)

Cada adaptador expone `iniciar(onMuestra, reloj)`, `evento(e, t)` y `detener()`. Una muestra es `{ t: ms_de_sesión, us: microsiemens }`.

| Adaptador | Estado | Para qué |
|---|---|---|
| `simulado` | **Funciona.** | Probar todo sin sensor. Nivel tónico de 2–6 µS con deriva y ruido, SCR disparadas por los estímulos (latencia 1.3–3 s, amplitud según el estímulo). El reporte de demostración lo usa siempre y lo marca como simulado. |
| `bluetooth` | **Esqueleto listo, sin probar con hardware.** | Web Bluetooth con el servicio Nordic UART (`6e400001-…`, notificaciones en `6e400003-…`). Espera líneas de texto «…,valor» (µS, o ADC con `{adc:true}`). Sirve para un ESP32 con módulo GSR que mande por UART BLE. |
| `serial` | **Esqueleto listo, sin probar con hardware.** | Web Serial, 115200 baudios, líneas «millis,adc» (formato del firmware `GSR_serial.ino` de web-biosignal-console, MIT). Solo Chrome/Edge de computadora. |
| CSV | **Funciona.** | Botón «Importar sudoración EDA (.csv)» en el reporte. Columnas aceptadas: tiempo `unix_ms` / `t_ms` / `t_s` y señal `us` / `eda` / `adc`. Rehace el análisis y el perfil. |

Conversión del módulo Grove GSR (ADC de 10 bits): R = ((1024 + 2·ADC) · 10000) / (512 − ADC) Ω y µS = 10⁶ / R. Es la fórmula que usa web-biosignal-console y la que circula en el foro de Seeed. Sin calibrar: úsese como medida relativa dentro de una sesión, no para comparar pilotos.

## 4. Cómo exponen los datos los sensores

| Equipo | EDA | Cómo llega | Para PALAS |
|---|---|---|---|
| **Empatica E4** | 4 Hz | Streaming o descarga (tabla de Scientific Reports). E4 ya no se vende; Empatica pasó a EmbracePlus. | Si hay uno a la mano, CSV. |
| **Empatica EmbracePlus** | Sí, cruda | Sube a la nube de Empatica cada 30 min y se baja de un bucket S3 en archivos Avro con marcas UTC (https://enterprise-support.empatica.com/hc/en-us/articles/36979195479709-Raw-Data-in-the-Empatica-Cloud, https://www.empatica.com/rawdata/). | No es en vivo. Flujo: Avro → CSV → «Importar EDA». Cuidar UTC vs. hora de la sesión. |
| **Shimmer3 GSR+** | 0.2–125 µS (8 kΩ–4.7 MΩ), banda DC–15.9 Hz | Bluetooth clásico y su software; exporta CSV (https://www.shimmersensing.com/support/documentation/shimmer3/hardware/gsr-plus/). | CSV. Web Bluetooth no habla Bluetooth clásico. |
| **DIY Arduino/ESP32 + Grove GSR** | La que dé el ADC | USB serial o BLE UART. | El más barato para la prueba; los adaptadores ya esperan ese formato. |
| **EmotiBit** (hardware abierto, MIT) | Sí | Wi-Fi a su software; exporta CSV. | CSV. |
| **Whoop** | **No da EDA cruda.** | La API para desarrolladores da recuperación (FC en reposo, HRV, SpO₂ y temperatura de piel en 4.0), sueño, ciclos y *strain*, no señales crudas (https://developer.whoop.com/docs/developing/user-data/recovery). Aparte, todos los sensores Whoop pueden transmitir **frecuencia cardiaca en tiempo real por BLE** a apps y equipos compatibles (https://support.whoop.com/s/article/Heart-Rate-Broadcast). | La ranura `fc` del contrato sigue vacía. Siguiente paso posible: un adaptador Web Bluetooth para el servicio estándar de frecuencia cardiaca, que serviría con Whoop en modo «Heart Rate Broadcast» y con bandas de pecho. Hay que confirmar que Whoop usa el servicio estándar. |

## 5. Contrato (ranura `eda` del perfil)

```json
"eda": {
  "propietario_datos": "PALAS",
  "fuente": "simulado | bluetooth | serial | csv",
  "simulado": true,
  "calidad": { "ok": true, "fs_hz": 10, "en_rango": 100, "cobertura": 100, "plana": false, "motivo": null },
  "scl_base_us": 3.914,
  "umbral_scr_us": 0.02,
  "ventana_respuesta_ms": [1000, 5000],
  "scr_total": 38,
  "por_estimulo": [ { "tipo": "alarma", "n": 25, "respuestas": 15, "tasa": 60, "amp_media_us": 0.034, "latencia_media_ms": 2594 } ],
  "peso_fusion_eje_y": 0.4
}
```

Los números de arriba vienen del ejemplo de demostración con señal **simulada** (`contrato/ejemplos/perfil_ejemplo.json`); no son de un piloto. Si no hay sensor, `eda` es `null`. Las muestras crudas se quedan en los datos de la sesión (`PALAS_DATOS`), no viajan a MAYDAY.

## 6. Repos y datos revisados

| Repo / dato | Licencia | Qué se tomó |
|---|---|---|
| NeuroKit2 (`biblioteca/fisiologia/NeuroKit`) | MIT | Método smoothmedian (4 s) y umbral relativo de 10% para SCR. Reescrito en JS, sin copiar código. |
| Ledapy (`biblioteca/fisiologia/Ledapy`) | MIT | Nada todavía. Es el port en Python del análisis de descomposición continua de Ledalab; sirve para validar fuera de línea. |
| cvxEDA (Greco et al. 2016) | GPL-3 | No se copió (licencia). NeuroKit2 lo ofrece como método si se instala aparte. |
| cvxEDA-for-E4 (JiehangXie) | Unlicense | Solo referencia. |
| pyEDA (HealthSciTech) | sin licencia clara | No se usó. |
| web-biosignal-console (`biblioteca/fisiologia/web-biosignal-console`) | MIT | Fórmula Grove, formato «millis,adc», servicio Nordic UART y el dato de 10 Hz / 4 Hz. |
| WESAD (15 sujetos, RespiBAN 700 Hz y E4 con EDA a 4 Hz) | uso de investigación | No se descargó. Sirve para probar el detector de SCR con señales reales antes de la prueba con pilotos. |
| EmotiBit | MIT | Opción de hardware abierto. |

## 7. Límites

- **iPhone:** Safari no tiene Web Bluetooth ni Web Serial. En iOS solo funciona el CSV (o un navegador como Bluefy, sin probar).
- **No está probado con un sensor real.** El simulador garantiza que el flujo funciona, no que el detector acierte. Primer paso con hardware: grabar 5 min con estímulos conocidos y revisar a mano las SCR.
- Hablar mueve la mano y cambia la respiración: las SCR durante la respuesta del piloto pueden ser artefacto. Conviene poner el electrodo en la mano que no usa para el teléfono.
- La latencia de Bluetooth (~cientos de ms) se suma al reloj; la ventana de 1–5 s la absorbe, pero la latencia reportada por SCR incluye ese retraso.
