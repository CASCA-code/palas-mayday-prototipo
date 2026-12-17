# Contrato de datos PALAS ↔ MAYDAY

**Dueños:** PALAS (Nico y Jorge del Carpio) es dueño del laboratorio y de **todos los datos**. MAYDAY (programa de Jorge, primer cliente de PALAS) es dueño del código de la app.
**Regla:** MAYDAY no guarda datos propios de pilotos. Todo lo que mide lo guarda con etiqueta PALAS y lo devuelve por este contrato.

## Flujo

```
 PALAS laboratorio ── palas.perfil.v1 ──────────▶ MAYDAY app
        ▲                                              │
        └──────── palas.progreso_mayday.v1 ◀───────────┘
        ▲
        └──────── palas.simulador.v1 (simulador de vuelo, futuro; ver SIMULADOR.md)
```

Transporte, en orden de preferencia:
1. **Mismo teléfono y mismo sitio:** `localStorage`. Llaves `PALAS_CONTRATO_perfil` (la escribe el lab al tocar «Mandar a MAYDAY») y `PALAS_CONTRATO_progreso` (la escribe MAYDAY al terminar la práctica). Las dos apps deben servirse desde el mismo origen (mismo dominio) para verse.
2. **Archivo JSON:** «Exportar» en una app, «Importar» en la otra. Sirve entre teléfonos o para guardar.

Almacenes locales:

| Llave | Quién escribe | Contenido |
|---|---|---|
| `PALAS_DATOS` | Lab | Sesiones completas, perfiles, exposición por estímulo, avances aplicados. Etiqueta «DATOS PROPIEDAD DE PALAS». |
| `PALAS_DATOS__practica_mayday` | MAYDAY | Intentos de práctica. Etiqueta PALAS. |
| `MAYDAY_APP_prefs` | MAYDAY | Preferencias de la app (modo de transcripción, niveles por ejercicio). No son datos de desempeño. |

## 1. `palas.perfil.v1` (lab → MAYDAY)

Ejemplo completo: `ejemplos/perfil_ejemplo.json` (sesión de demostración, piloto sintético, EDA simulada).

| Campo | Tipo | Qué es |
|---|---|---|
| `contrato` | "palas.perfil.v1" | Obligatorio. |
| `id`, `fecha`, `generado_por` | texto | Identificación. `propietario_datos` siempre "PALAS". |
| `piloto` | {id, alias} | Id local aleatorio. Sin nombre real salvo que se escriba en alias. |
| `demo` | bool | true si salió del reporte de demostración. |
| `sesion` | {id, duracion_min, reactivos, transcripcion} | |
| `linea_base`, `resumen` | objeto | Desempeño, latencia y titubeos de la fase base; conteos de la sesión (say again, solo roger, lenguaje mitigado, cambio de idioma, errores de número, tarea doble, velocidad). |
| `estimulos[]` | {tipo, n, desempeno, delta_vs_base, latencia_delta_ms, efecto} | Ordenados del que más afecta al que menos. `tipo` ∈ ruido, alarma, saturacion, velocidad, acento, doble_tarea, presion, enmienda, emergencia, voz_real (clips reales de controladores, ver voces_reales.md). |
| `habilidades[]` | {id, valor, n, sin_estres, bajo_estres, nivel 1–5} | Ver metricas.md. |
| `categorias[]` | {id, valor, n} | Categorías de frase (numeros, rodaje, fijos, no_estandar, meteo, trafico, emergencia, medico, falla, combustible, relay). |
| `areas_de_oportunidad[]` | {prioridad, habilidad, estimulo, categoria, valor, sin_estres, texto} | Lo que se le muestra al piloto. Lenguaje: «área de oportunidad», nunca «diagnóstico». |
| `recomendacion_mayday` | {minutos_diarios, ejercicios[]: {tipo, habilidad, categoria, estimulo, nivel_inicial}} | `tipo` ∈ escucha, readback, responder, declarar, vocab. Lo que MAYDAY usa para armar el día. |
| `exposicion_lab` | {estimulo: {nivel, peso}} | Nivel actual de cada estímulo en el lab. |
| `eda` | objeto o null | Resumen de sudoración. Ver sensor_eda.md §5. |
| `fc` | null | Reservado para frecuencia cardiaca (Whoop u otro). |
| `simulador` | null u objeto | Resumen si se integraron datos de simulador. |

## 2. `palas.progreso_mayday.v1` (MAYDAY → lab)

Ejemplo: `ejemplos/progreso_mayday_ejemplo.json` (práctica automática de prueba, no de un piloto; recortado a 4 intentos).

| Campo | Tipo | Qué es |
|---|---|---|
| `contrato` | "palas.progreso_mayday.v1" | Obligatorio. |
| `id` | texto | Único por envío. El lab ignora un id que ya aplicó. |
| `propietario_datos`, `etiqueta` | "PALAS" | |
| `piloto.id`, `perfil_origen` | texto | Para unir con el perfil. |
| `periodo`, `dias_practica`, `intentos_total` | | |
| `por_tipo[]` | {tipo, habilidad, intentos, promedio, promedio_ultimos_5, nivel_actual} | |
| `por_estimulo[]` | {estimulo, intentos, promedio, nivel_max} | |
| `banderas[]` | {tipo, estimulo, habilidad, motivo, evidencia} | **Obligatorio** (puede ir vacío). |
| `intentos[]` | hasta 150 | {fecha, tipo, item, habilidad, categoria, estimulo_objetivo, estimulos_aplicados[], nivel, puntaje, transcripcion, metricas}. |

**Banderas:**
- `subir_reto`: los últimos 5 ejercicios de MAYDAY con ese estímulo, en nivel 3 o más, promedian 80 o más. El lab sube ese estímulo un nivel (nivel y peso, máximo 3) y lo anota en `ajustes`.
- `sigue_area_de_oportunidad`: los últimos 5 promedian menos de 50. El lab lo guarda; no cambia nada por ahora.
- Una bandera por estímulo cada 5 intentos nuevos, para no repetir.

## 3. Versiones

Cambios que rompen = nuevo nombre (`v2`). Campos nuevos opcionales se pueden agregar sin cambiar versión; quien lee debe ignorar lo que no conoce.

## 4. Campos nuevos (2026-12-17)

- Perfil: areas_ingles con las cinco medidas (caida_equivalente, caida_estres, numeros, llano_vs_fraseologia, senal, olvido, umbrales). Las áreas que salen de ahí llevan medida.
- Progreso: fase ("base" o "completa"), medidas_base {numeros, caida_equivalente}, prioridad_categorias [{categoria, prioridad, tasa_error, n}], audio_crudo {formato, respuestas_con_crudo}; en la vista completa también repaso (tarjetas FSRS-6 con S, D, estado, due, reps, lapses, R_hoy, y registros) y areas_ingles.
- Cada intento: frase, dificultad, voz, radio {estatica, cortes}, metricas.criticos [{tipo, estado}], audio_crudo {sr, bytes}.
