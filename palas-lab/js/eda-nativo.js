/* eda-nativo.js — adaptador BLE para la app nativa del laboratorio (Capacitor + @capacitor-community/bluetooth-le).
   En iPhone no existe Web Bluetooth; dentro de la app nativa este adaptador usa el plugin y habla con el mismo
   ESP32 (servicio Nordic UART, líneas "millis,uS" o "millis,adc"). En el navegador no hace nada. */
(function (G) {
  "use strict";
  var E = G.PalasEDA; if (!E) return;
  var NUS = "6e400001-b5a3-f393-e0a9-e50e24dcca9e", NUS_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";
  function nativo() { return !!(G.Capacitor && G.Capacitor.isNativePlatform && G.Capacitor.isNativePlatform() && G.Capacitor.Plugins && G.Capacitor.Plugins.BluetoothLe); }
  function aTexto(v) {
    if (typeof v === "string") { var s = ""; for (var i = 0; i + 1 < v.length; i += 2) s += String.fromCharCode(parseInt(v.substr(i, 2), 16)); return s; } // el plugin manda hex
    if (v && v.buffer) return new TextDecoder().decode(v);
    return "";
  }
  E.adaptadores.ble_nativo = function (opts) {
    var B = nativo() ? G.Capacitor.Plugins.BluetoothLe : null, id = null, sub = null, buf = "";
    return {
      nombre: "ble_nativo", etiqueta: "Bluetooth (app nativa, iPhone y Android)",
      iniciar: async function (onMuestra, reloj) {
        if (!B) throw new Error("Solo funciona dentro de la app nativa del laboratorio.");
        await B.initialize({ androidNeverForLocation: true });
        var d = await B.requestDevice({ services: [NUS], optionalServices: [NUS] });
        id = d.deviceId;
        await B.connect({ deviceId: id, timeout: 10000 });
        sub = await B.addListener("notification|" + id + "|" + NUS + "|" + NUS_TX, function (ev) {
          buf += aTexto(ev.value); var ls = buf.split(/\r?\n/); buf = ls.pop();
          ls.forEach(function (l) { var p = l.split(","); var x = parseFloat(p[p.length - 1]); if (isNaN(x)) return; var us = opts && opts.adc ? E.groveAuS(x, opts.bits) : x; if (us != null) onMuestra({ t: reloj(), us: us }); });
        });
        await B.startNotifications({ deviceId: id, service: NUS, characteristic: NUS_TX });
      },
      evento: function () { },
      detener: function () { try { if (B && id) { B.stopNotifications({ deviceId: id, service: NUS, characteristic: NUS_TX }); B.disconnect({ deviceId: id }); } if (sub && sub.remove) sub.remove(); } catch (e) { } }
    };
  };
  E.esNativo = nativo;
  if (nativo()) {
    var sel = document.getElementById("i-sensor");
    if (sel && !sel.querySelector('option[value="ble_nativo"]')) { var o = document.createElement("option"); o.value = "ble_nativo"; o.textContent = "Bluetooth (app nativa)"; sel.insertBefore(o, sel.firstChild); sel.value = "ble_nativo"; }
  }
})(window);
