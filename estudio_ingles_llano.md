# Estudio: inglés llano (plain English) y fraseología bajo presión

**Para:** laboratorio PALAS y app MAYDAY (prueba con 20 pilotos de aerolínea).
**Fecha:** 13-dic-2026.
**Regla:** cada cifra trae su fuente. Si algo es idea nuestra, dice **HIPÓTESIS**.

## 1. De dónde sale

| Fuente | Qué aporta | Liga |
|---|---|---|
| ICAO Doc 9835 (2.ª ed., 2010), manual de competencia lingüística | Las tres maneras en que el idioma contribuye a accidentes (§1.2.2–1.2.5), los temas prioritarios para plain English (§3.4.2) y que la fraseología sola no basta | https://language.aero/project/files/pages/163/icao-doc-9835.pdf (copia en `../research/docs/doc9835.txt`) |
| ICAO Circular 323, guía de cursos | Casos Tenerife ("We are at take-off") y Avianca 052 ("running out of fuel") en §3.8.3–3.8.4; cita de NASA: más del 70% de los primeros 28,000 reportes ASRS tenían que ver con comunicación | https://geia.icea.decea.mil.br/geia/artigos/cir323.pdf (copia en `../research/docs/cir323.txt`) |
| NASA ASRS, Monan 1986, *The Hearback Problem* | 417 incidentes por números mal entendidos: 85 originados en ATC y 332 en tripulaciones | https://asrs.arc.nasa.gov/docs/rs/33_Human_Factors_The_Hearback_Problem.pdf |
| FAA AIM 6-3-1 y 6-3-2 | Orden de los elementos de un mensaje de socorro y urgencia | https://www.faa.gov/air_traffic/publications/aim_html/chap6_section_3.html |
| FAA, Prinzo et al. 2009 | Readback correcto 72% con complejidad ≤3; menos de 15% con complejidad ≥7; recomiendan ≤3 temas por mensaje | https://www.faa.gov/sites/faa.gov/files/data_research/research/med_humanfacs/oamtechreports/200902.pdf |
| UK CAA CAP 1375 (Clark 2017) | Los números están en el 16% de los reportes de miscomunicación; pide practicar números con acentos, ruido y emergencias | https://www.caa.co.uk/publication/download/15972 |
| Eurocontrol, *European Action Plan for Air-Ground Communications Safety* (2006) | Recomendaciones sobre readback/hearback, frecuencia bloqueada e indicativos parecidos | https://www.eurocontrol.int/publication/european-action-plan-air-ground-communications-safety |
| Tiewtrakul & Fletcher 2010 | Más fallas cuando piloto y controlador son no nativos, con números y con mensajes complejos | https://pubmed.ncbi.nlm.nih.gov/20099176/ |
| Farris et al. 2008 | Con carga de trabajo alta, los no nativos repiten mensajes con menos exactitud | copia local en `../repos/psych/text/farris-L2-workload-2008.txt` |
| RTPEC (Prado), corpus de plain English en comunicaciones reales | Las situaciones no rutinarias donde aparece plain English | https://ricl.aelinco.es/index.php/ricl/article/view/94 |
| Encuesta de Wendy (`../jorge_call/ENCUESTA_WENDY.xlsx`) | 118 respuestas (64 controladores, 54 pilotos) y 41 anécdotas | archivo local, no público |
| SKYbrary | Fetch falló (403 y página que solo carga con JavaScript). No se usó. | — |

El resumen más largo de la literatura está en `../research/AVIATION_ENGLISH_LEARNING.md` y `../research/STRESSORS_AND_TRAINING.md`.

## 2. Lo que dice la encuesta (n = 118)

Cifras tal como salen del archivo. Las preguntas Q4 y Q8 usan una escala de 1 a 5 sin definición, así que no se interpretan.

- **Quién contestó:** 64 controladores y 54 pilotos. Nivel ICAO 6: 42, nivel 5: 42, nivel 4: 34.
- **Experiencia:** 71 con más de 10 años o 5,000 h, 35 intermedios y 12 con poca experiencia.
- **¿Te ha pasado un malentendido?** 67 «algunas ocasiones», 37 «rara vez», 4 «frecuentemente» y 10 «nunca».
- **Causa principal:** acentos y velocidad 60, frecuencia saturada 26, vocabulario 22, estructurar el mensaje 10.
- **Dónde hay más riesgo:** tráfico mixto 46, pista y rodaje 37, MAYDAY/PAN PAN 27, meteorología 8.
- **¿Serviría practicar con role play?** 97 «alto impacto», 16 «probablemente», 5 «no hace falta».

**Anécdotas que se volvieron reactivos** (número de anécdota entre paréntesis):
- Mensajes con varias instrucciones juntas en KDFW, ATL, MIA y KLAS (29). Despegue en KLAS (35).
- «Roger» en lugar de readback (34).
- Nombres de fijos difíciles: Nuevo Laredo, GILYY (26, 37). Procedimientos STAR (24).
- Plain English fuera de guion: «stop» por rayos (27), «how are the rides» (23), «we hit a pole» (7), «trash your approach» (32), modismos (33, 36).
- Interferencia de GPS (30). Relevar mensajes de noche (25). Síntomas médicos a bordo (9).

## 3. Categorías de frases y vocabulario, en orden

Orden = qué tan seguido falla × qué tan grave es. Cada fila dice por qué está ahí.

| # | Categoría | Por qué | Ejemplos del banco |
|---|---|---|---|
| 1 | **Números en autorizaciones** (nivel, rumbo, frecuencia, squawk, QNH, velocidad) | ASRS: 417 incidentes de números (Monan 1986). CAP 1375: 16% de los reportes. Prinzo 2009: el readback cae con la complejidad. | L01–L04, L08, L12; escucha de números en MAYDAY |
| 2 | **Declarar MAYDAY / PAN PAN completo y sin mitigar** | Avianca 052 (Cir 323 §3.8.4). AIM 6-3-1 fija el orden. 27 votos de riesgo en la encuesta. | D01–D06, E01–E06 |
| 3 | **Pista y rodaje** (hold short, line up, cruzar) | Tenerife (Cir 323 §3.8.3). 37 votos de riesgo. Anécdota 35. | L05–L07, L10, L11, C04, A06 |
| 4 | **Varias instrucciones en un mensaje** | Prinzo 2009 (≤3 temas). Anécdota 29. | L05, L08, L09, L12 |
| 5 | **Plain English no rutinario** (clima, turbulencia, obstáculos, médico, fallas) | Doc 9835 §3.4.2 y RTPEC. Anécdotas 7, 9, 23, 27, 32. | C01–C08 (rayos C01, «rides» C02, GPS C03), A01–A06, vocabulario v01–v30 |
| 6 | **Reparación** (say again, confirm, correction, unable, standby) | CAP 1375 y Eurocontrol 2006 (readback/hearback). Anécdota 34 («roger» sin readback). | readback con say again medido |
| 7 | **Fijos, rutas y STAR** | Anécdotas 24, 26, 37. HIPÓTESIS: el nombre del fijo pesa más con acento. | L09 (directo a Laredo) |
| 8 | **Tráfico y avisos** | 46 votos para tráfico mixto. | C06, L11 |
| 9 | **Relevar mensajes** | Anécdota 25. | Y01–Y03 |
| 10 | **Modismos y jerga de ATC nativo** | Anécdotas 33 y 36. Doc 9835 pide a nativos usar fraseología. | vocabulario no estándar (v-cat «no_estandar») |

## 4. Tipos de escenario (estímulo), en orden

| # | Estímulo | Por qué | Cómo se simula |
|---|---|---|---|
| 1 | **Acento y habla rápida** | Causa n.º 1 de la encuesta (60). Tiewtrakul & Fletcher 2010. | Voces TTS de 8 acentos (India, Nigeria, Reino Unido, México, Singapur, Sudáfrica, Irlanda, Australia) y clips acelerados 1.4× con tono intacto |
| 2 | **Frecuencia saturada** | Causa n.º 2 (26). Eurocontrol 2006 (transmisiones bloqueadas). | Chatter de otros vuelos antes del mensaje, cortes y heterodino |
| 3 | **Ruido de cabina y estática** | CAP 1375 pide practicar en ruido. Los no nativos sufren más con ruido (García Lecumberri, Cooke & Cutler 2010, en `../research/AVIATION_ENGLISH_LEARNING.md`). | Filtro de banda 300–3400 Hz, estática, ruido café de cabina |
| 4 | **Carga de trabajo (tarea doble)** | Farris 2008. | Tres indicadores que hay que corregir mientras se escucha |
| 5 | **Alarmas** | HIPÓTESIS basada en `../research/STRESSORS_AND_TRAINING.md`: compiten por atención auditiva. | Caution, warning y campana sintéticas |
| 6 | **Presión de tiempo** | HIPÓTESIS: la prisa empuja a «roger» y a mitigar. | Cuenta regresiva y menos tiempo para responder |

## 5. Lo que cambió en el diseño por este estudio

1. Los números van primero y en todas partes: en readback, en escucha de opción múltiple y como dato crítico con peso triple en la calificación.
2. Declarar MAYDAY se califica por elementos y orden (AIM 6-3-1) y castiga el lenguaje mitigado («we have a small problem»).
3. «Roger» solo cuenta como falla de estructura (anécdota 34).
4. Los mensajes llegan a 4 temas solo en la fase combinada (Prinzo 2009).
5. Acento y velocidad son estímulos separados porque la encuesta los junta, pero se pueden medir aparte.

## 6. Límites

- La encuesta no es una muestra al azar y no separa pilotos de controladores en todas las preguntas.
- Las voces son TTS, no radio real. Sirven para entrenar, no para afirmar cómo suena un controlador real.
- La lista está pensada para hispanohablantes; los errores de L1 son HIPÓTESIS hasta medirlos con los 20 pilotos.
