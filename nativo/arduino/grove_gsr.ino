/* grove_gsr.ino — Seeed Grove GSR (salida analógica, electrodos de dedo) en A0 de un Arduino UNO R3 (o clon CH340).
   Manda por USB serial, a 115200 baudios, una línea por muestra: "ms,raw"
     ms  = millis() del Arduino
     raw = lectura del ADC de 10 bits (0–1023), promedio de 8 lecturas (suavizado ligero)
   Frecuencia: ~40 Hz (una muestra cada 25 ms).
   Conversión a microsiemens (fórmula del wiki de Seeed para Grove GSR):
     R_piel (ohm) = ((1024 + 2 * raw) * 10000) / (512 - raw)
     conductancia (µS) = 1 000 000 / R_piel
   Sin calibrar: sirve como medida relativa (sube cuando aumenta la sudoración), no como valor absoluto.
   La conversión se hace en la pantalla del analista (palas-lab/js/eda.js, groveAuS).
*/
const int PIN_GSR = A0;
const unsigned long PERIODO_MS = 25; // 40 Hz
unsigned long siguiente = 0;

void setup() {
  Serial.begin(115200);
  analogReference(DEFAULT); // 5 V en UNO
}

void loop() {
  unsigned long ahora = millis();
  if ((long)(ahora - siguiente) < 0) return;
  siguiente = ahora + PERIODO_MS;
  long suma = 0;
  for (int i = 0; i < 8; i++) { suma += analogRead(PIN_GSR); delayMicroseconds(200); }
  int raw = (int)((suma + 4) / 8);
  Serial.print(millis());
  Serial.print(',');
  Serial.println(raw);
}
