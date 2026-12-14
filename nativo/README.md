# App nativa del laboratorio (BLE en iPhone)

Para qué: Safari de iPhone no tiene Web Bluetooth, así que el laboratorio web no puede leer el sensor EDA en iPhone. Esta carpeta envuelve el mismo laboratorio (palas-lab/) en una app nativa con Capacitor y el plugin @capacitor-community/bluetooth-le. En Chrome de Android el laboratorio web ya funciona con Web Bluetooth; la app nativa sirve para los dos.

## Decisión: Capacitor, no BeeWare/Briefcase + Bleak

| | Capacitor + bluetooth-le | BeeWare/Briefcase + Bleak |
|---|---|---|
| Licencias | MIT (Capacitor y el plugin) | BSD-3 (Briefcase), MIT (Bleak) |
| Reusa el laboratorio web | Sí, tal cual (mismos HTML/JS) | No: habría que rehacer la interfaz en Python/Toga |
| BLE en iPhone | Sí (CoreBluetooth) | Bleak no soporta iOS como backend |
| Audio, micrófono, Web Audio | El WebView los da | Habría que rehacerlos |

## Qué hay

- capacitor.config.json: appId mx.palas.lab, webDir www.
- preparar_www.sh: copia palas-lab/, compartido/ y vendor/ (sin modelos grandes) a www/.
- android/ e ios/: proyectos generados con `npx cap add` (Capacitor 7.6, plugin 7.3.2).
- iOS: Info.plist con NSBluetoothAlwaysUsageDescription. Android: los permisos BLUETOOTH_SCAN/CONNECT los agrega el plugin.
- palas-lab/js/eda-nativo.js: adaptador «ble_nativo». Habla con el mismo ESP32 (servicio Nordic UART, líneas "millis,uS" o "millis,adc") que el adaptador de Web Bluetooth. En el navegador no se activa; en la app aparece primero en el selector de sensor.

## Cómo compilar (falta hacerlo; aquí no hay Android SDK ni Mac)

```
cd nativo
npm install
npm run sync          # copia el lab a www/ y sincroniza los proyectos nativos
npm run android       # abre Android Studio → Run
npm run ios           # en una Mac con Xcode y CocoaPods: abre Xcode → Run (requiere cuenta de Apple Developer para instalar en un iPhone)
```

## Pendiente

- Probar con hardware real (ESP32 + Grove GSR). El adaptador no se ha probado con un sensor.
- Micrófono en iOS: agregar NSMicrophoneUsageDescription si el WebView lo pide.
- Firmas y publicación en tiendas: fuera de este prototipo.
