# Interfaz para un simulador de vuelo (futuro)

Para cuando PALAS tenga un simulador (de escritorio o de cabina) que mida si el piloto **hizo** lo que entendió: si tomó el rumbo, puso el squawk o se detuvo antes de la pista.

## Qué se puede hoy

1. El lab corre la sesión de siempre y el simulador registra lo que hace el piloto.
2. El simulador exporta un JSON `palas.simulador.v1`.
3. En el reporte: «Integrar datos de simulador (.json)». Cada evento se une a un reactivo y le agrega la métrica **ejecución** (100 o 0, más el tiempo). El desempeño del reactivo pasa a ser 70% idioma + 30% ejecución.

## Formato

```json
{
  "contrato": "palas.simulador.v1",
  "fuente": "nombre y versión del simulador",
  "sesion_palas": "s-xxxx",
  "inicio_unix_ms": 1765650000000,
  "eventos": [
    { "n": 4, "id_item": "L02", "t_ms": 61250,
      "ejecucion": { "correcto": true, "tiempo_ms": 4200, "detalle": "rumbo 095 alcanzado; subió a 9000 ft" } }
  ]
}
```

Cómo se busca el reactivo (en este orden): `n` (número de paso del lab), luego `id_item` (con `t_ms` si el mismo reactivo salió dos veces), luego solo `t_ms` (tiempo desde el inicio de la sesión, dentro del reactivo o hasta 5 s después).

Ejemplo: `ejemplos/simulador_ejemplo.json`.

## Siguiente versión (sin hacer)

- **Simulador como fuente de estímulos:** que el simulador mande al lab sus eventos (falla de motor, alarma real de cabina, turbulencia) para marcarlos en el eje X igual que los del lab.
- **Lab como fuente de ATC:** que el simulador pida al lab la siguiente transmisión (`GET /siguiente`) para que el audio salga por la radio del simulador. Requiere un servidor local; el prototipo es estático.
- **Reloj común:** usar `inicio_unix_ms` de la sesión y NTP en ambas máquinas, o un evento de sincronía (un tono al inicio) que ambos registren.
