# Sensor de sudoración Grove GSR con Arduino UNO (pantalla del analista)

Equipo: Seeed Grove GSR (salida analógica, electrodos de dedo) conectado a **A0** de un Arduino UNO R3 o clon con chip **CH340**. No usa Bluetooth ni ESP32. Se conecta por USB a la laptop del analista (Windows, Chrome o Edge).

## 1. Driver CH340 (Windows)
Si Windows no reconoce el Arduino clon, instala el driver CH340 (sitio del fabricante WCH, "CH341SER"). Después aparece un puerto COM en el Administrador de dispositivos.

## 2. Cargar el programa
1. Abre `grove_gsr.ino` con Arduino IDE.
2. Placa: "Arduino Uno". Puerto: el COM del Arduino.
3. Sube el programa.
4. Conexiones: Grove GSR → A0 (señal), 5V y GND. Si usas cables sueltos: SIG a A0, VCC a 5V, GND a GND.
5. Opcional: abre el Monitor Serie a 115200. Deben salir líneas como `1025,412`.

## 3. Electrodos
Pon los dos electrodos en dos dedos de la **mano no dominante** (por ejemplo índice y medio), ajustados sin apretar. Esa mano no debe moverse mucho: el movimiento cambia la lectura.

## 4. En la pantalla del analista
Abre Detalle y toca **Conectar sensor de sudoración (USB)**. Chrome pide elegir el puerto: elige el Arduino. La línea de sudoración aparece en vivo, alineada con el reloj de la sesión.

## Conversión (wiki de Seeed, Grove GSR)
- Resistencia de la piel: R = ((1024 + 2 × raw) × 10000) / (512 − raw) ohmios, con raw de 0 a 1023.
- Conductancia: µS = 1 000 000 / R.
- **Sin calibrar**: úsala como medida relativa. No hay comparación con un equipo de referencia.
