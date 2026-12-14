/* eda.js — canal de sudoración (actividad electrodérmica, EDA/GSR) del laboratorio PALAS.
   Los datos de EDA son datos PALAS. Ver ../sensor_eda.md
   - Adaptadores enchufables: "simulado" (funciona hoy), "bluetooth" (esqueleto Web Bluetooth, servicio Nordic UART),
     "serial" (Web Serial, Arduino/ESP32 + módulo GSR tipo Grove, formato "millis,adc") y "csv" (importar después).
   - Análisis: remuestreo a 10 Hz, suavizado, separación tónico/fásico por mediana móvil de 4 s (método "smoothmedian"
     de NeuroKit2, MIT), detección de SCR (inicio-pico, umbral de amplitud), respuesta por estímulo en la ventana
     de 1 a 5 s después del estímulo, índice EDA por reactivo y fusión con el índice de estrés del laboratorio.
   - Fórmula Grove y formato serial tomados de web-biosignal-console (MIT, Qingxuan Yan). */
(function (G) {
  "use strict";
  var NUS = "6e400001-b5a3-f393-e0a9-e50e24dcca9e", NUS_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";
  var FS = 10;
  function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function mean(a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; }

  /* Grove GSR (10 bits): R = ((1024 + 2v) * 10000) / (512 - v) ohm. Sin calibrar: úsese como medida relativa. */
  function groveAuS(adc, bits) {
    var v = adc * 1023 / ((bits === 12 ? 4095 : 1023));
    if (v >= 511.5) return null;
    var ohm = ((1024 + 2 * v) * 10000) / (512 - v);
    return ohm > 0 ? 1e6 / ohm : null;
  }

  // ------------------------------------------------------------------ adaptadores
  var A = {};

  /* Simulado: nivel tónico 2-6 µS con deriva, ruido y SCR disparadas por los eventos del laboratorio
     (latencia 1.3-3 s, amplitud según la carga del estímulo). Sirve para probar todo el flujo sin sensor. */
  A.simulado = function (opts) {
    var sens = (opts && opts.sensibilidad) || { ruido: 0.9, saturacion: 0.6, alarma: 1.0, doble_tarea: 0.5, velocidad: 0.3, acento: 0.2, presion: 0.6 };
    var scrs = [], timer = null, cb = null, t0 = null, tonic = 2.5 + Math.random() * 2;
    function valor(t) {
      tonic += (Math.random() - 0.5) * 0.004 + 0.00008;
      var v = tonic + 0.03 * Math.sin(t / 7000) + (Math.random() - 0.5) * 0.012;
      scrs.forEach(function (s) { var dt = (t - s.t) / 1000; if (dt > 0) v += s.amp * (1 - Math.exp(-dt / 0.75)) * Math.exp(-dt / 3.5); });
      return v;
    }
    return {
      nombre: "simulado", etiqueta: "Simulado (sin sensor)",
      iniciar: function (onMuestra, reloj) { cb = onMuestra; t0 = reloj; timer = setInterval(function () { var t = reloj(); cb({ t: t, us: valor(t) }); }, 1000 / FS); return Promise.resolve(); },
      evento: function (e, t) { if (e.tipo !== "estimulo" && e.tipo !== "instruccion") return; var k = e.tipo === "estimulo" ? (sens[e.sub] || 0.3) : 0.15; if (Math.random() < 0.35 + 0.5 * k) scrs.push({ t: t + 1300 + Math.random() * 1700, amp: 0.03 + k * (0.08 + Math.random() * 0.12) }); if (e.tipo === "estimulo") tonic += 0.01 * k; },
      detener: function () { clearInterval(timer); },
      /* para la demostración: genera la serie completa de una vez a partir de los eventos ya registrados */
      generar: function (eventos, durMs) {
        var out = [], ev = eventos.slice().sort(function (a, b) { return a.t - b.t; }), k = 0, self = this;
        for (var t = 0; t <= durMs; t += 1000 / FS) {
          while (k < ev.length && ev[k].t <= t) { self.evento(ev[k], ev[k].t0 != null ? ev[k].t0 : ev[k].t); k++; }
          out.push({ t: Math.round(t), us: Math.round(valor(t) * 1000) / 1000 });
        }
        return out;
      }
    };
  };

  /* Web Bluetooth (esqueleto, sin probar con hardware): un ESP32 que anuncia el servicio Nordic UART
     y manda líneas de texto "millis,uS" (o "millis,adc" con opts.adc=true) por la característica TX. */
  A.bluetooth = function (opts) {
    var dev = null, ch = null, buf = "";
    return {
      nombre: "bluetooth", etiqueta: "Bluetooth (ESP32, Nordic UART)",
      iniciar: function (onMuestra, reloj) {
        if (!navigator.bluetooth) return Promise.reject(new Error("Este navegador no tiene Web Bluetooth (iPhone no lo tiene; Chrome Android sí)."));
        return navigator.bluetooth.requestDevice({ filters: [{ services: [NUS] }], optionalServices: [NUS] })
          .then(function (d) { dev = d; return d.gatt.connect(); })
          .then(function (srv) { return srv.getPrimaryService(NUS); })
          .then(function (s) { return s.getCharacteristic(NUS_TX); })
          .then(function (c) {
            ch = c;
            c.addEventListener("characteristicvaluechanged", function (e) {
              buf += new TextDecoder().decode(e.target.value);
              var lines = buf.split(/\r?\n/); buf = lines.pop();
              lines.forEach(function (l) { var p = l.split(","); var x = parseFloat(p[p.length - 1]); if (isNaN(x)) return; var us = opts && opts.adc ? groveAuS(x, opts.bits) : x; if (us != null) onMuestra({ t: reloj(), us: us }); });
            });
            return c.startNotifications();
          });
      },
      evento: function () { },
      detener: function () { try { if (ch) ch.stopNotifications(); if (dev && dev.gatt.connected) dev.gatt.disconnect(); } catch (e) { } }
    };
  };

  /* Web Serial: Arduino/ESP32 con módulo GSR por USB, 115200 baudios, líneas "millis,adc". Solo Chrome/Edge de escritorio. */
  A.serial = function (opts) {
    var port = null, reader = null, vivo = true;
    return {
      nombre: "serial", etiqueta: "USB serial (Arduino + GSR)",
      iniciar: function (onMuestra, reloj) {
        if (!navigator.serial) return Promise.reject(new Error("Este navegador no tiene Web Serial (solo Chrome o Edge de escritorio)."));
        return navigator.serial.requestPort().then(function (p) { port = p; return p.open({ baudRate: 115200 }); }).then(function () {
          var dec = new TextDecoderStream(); port.readable.pipeTo(dec.writable); reader = dec.readable.getReader(); var buf = "";
          (function leer() { reader.read().then(function (r) { if (r.done || !vivo) return; buf += r.value; var ls = buf.split(/\r?\n/); buf = ls.pop();
            ls.forEach(function (l) { var p = l.split(","); var adc = parseFloat(p[p.length - 1]); var us = groveAuS(adc, (opts && opts.bits) || 10); if (us != null) onMuestra({ t: reloj(), us: us }); }); leer(); }); })();
        });
      },
      evento: function () { },
      detener: function () { vivo = false; try { reader && reader.cancel(); port && port.close(); } catch (e) { } }
    };
  };

  /* CSV: columnas de tiempo (unix_ms | t_ms | t_s | time) y de señal (us | uS | eda | gsr_us | adc).
     Si el tiempo es unix, se alinea con la hora de inicio de la sesión; si es relativo, se suma opts.offset_ms. */
  function leerCSV(texto, inicioUnixMs, opts) {
    var ls = texto.trim().split(/\r?\n/).filter(function (l) { return l && l[0] !== "#"; });
    var head = ls[0].toLowerCase().split(/[,;\t]/).map(function (h) { return h.trim(); });
    var it = head.findIndex(function (h) { return /^(unix_host_ms|unix_ms|timestamp_ms|unix)$/.test(h); }), unix = it >= 0, seg = false;
    if (it < 0) it = head.findIndex(function (h) { return /^(t_ms|ms|millis)$/.test(h); });
    if (it < 0) { it = head.findIndex(function (h) { return /^(t_s|t|time|seconds|s)$/.test(h); }); seg = it >= 0; }
    var iv = head.findIndex(function (h) { return /^(us|µs|gsr_us|eda|eda_us|eda_g|conductance)$/.test(h); }), adc = false;
    if (iv < 0) { iv = head.findIndex(function (h) { return /^(adc|gsr_raw|raw)$/.test(h); }); adc = iv >= 0; }
    if (it < 0 || iv < 0) throw new Error("El CSV necesita una columna de tiempo (unix_ms, t_ms o t_s) y una de señal (us o adc).");
    var off = (opts && opts.offset_ms) || 0, out = [];
    ls.slice(1).forEach(function (l) {
      var c = l.split(/[,;\t]/), tt = parseFloat(c[it]), vv = parseFloat(c[iv]); if (isNaN(tt) || isNaN(vv)) return;
      var t = unix ? tt - inicioUnixMs : (seg ? tt * 1000 : tt) + off;
      var us = adc ? groveAuS(vv, (opts && opts.bits) || 10) : vv; if (us != null) out.push({ t: t, us: us });
    });
    if (!unix && out.length) { var t0 = out[0].t - off; out.forEach(function (m) { m.t -= t0; }); }
    return out;
  }

  // ------------------------------------------------------------------ análisis
  function remuestrear(m, durMs) {
    m = m.filter(function (x) { return x.us != null && isFinite(x.us); }).sort(function (a, b) { return a.t - b.t; });
    var out = [], j = 0, end = durMs != null ? durMs : (m.length ? m[m.length - 1].t : 0);
    if (m.length < 2) return out;
    for (var t = Math.max(0, m[0].t); t <= Math.min(end, m[m.length - 1].t); t += 1000 / FS) {
      while (j < m.length - 2 && m[j + 1].t < t) j++;
      var a = m[j], b = m[j + 1], f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
      out.push({ t: t, us: a.us + f * (b.us - a.us) });
    }
    return out;
  }
  function suavizar(x, n) { var o = [], s = 0, q = []; for (var i = 0; i < x.length; i++) { q.push(x[i]); s += x[i]; if (q.length > n) s -= q.shift(); o.push(s / q.length); } var sh = Math.floor(n / 2); return o.slice(sh).concat(new Array(sh).fill(o[o.length - 1])); }
  function medianaMovil(x, n) { var o = [], h = Math.floor(n / 2); for (var i = 0; i < x.length; i++) { var w = x.slice(Math.max(0, i - h), Math.min(x.length, i + h + 1)).sort(function (a, b) { return a - b; }); o.push(w[Math.floor(w.length / 2)]); } return o; }

  function calidad(m, durMs) {
    if (!m.length) return { ok: false, motivo: "sin muestras" };
    var fs = m.length > 1 ? 1000 * (m.length - 1) / (m[m.length - 1].t - m[0].t) : 0;
    var rango = m.filter(function (x) { return x.us > 0.05 && x.us < 60; }).length / m.length;
    var vals = m.map(function (x) { return x.us; }), sd = Math.sqrt(mean(vals.map(function (v) { var d = v - mean(vals); return d * d; })));
    var cobertura = durMs ? clamp((m[m.length - 1].t - m[0].t) / durMs, 0, 1) : 1;
    var ok = fs >= 3 && rango > 0.9 && sd > 0.002 && cobertura > 0.6;
    return { ok: ok, fs_hz: Math.round(fs * 10) / 10, en_rango: Math.round(rango * 100), cobertura: Math.round(cobertura * 100), plana: sd <= 0.002, motivo: ok ? null : (fs < 3 ? "muestreo bajo" : (rango <= 0.9 ? "valores fuera de rango (¿electrodos sueltos?)" : (sd <= 0.002 ? "señal plana" : "cubre poco de la sesión"))) };
  }

  /* SCR: busca subidas del fásico (de un mínimo local a un máximo local) con amplitud >= umbral. */
  function detectarSCR(r, fasico) {
    var d = [], scrs = [];
    for (var i = 1; i < fasico.length; i++) d.push(fasico[i] - fasico[i - 1]);
    var amps = [], cand = [], on = null;
    for (var k = 1; k < d.length; k++) {
      if (on == null && d[k] > 0 && d[k - 1] <= 0) on = k;
      if (on != null && d[k] <= 0 && d[k - 1] > 0) { var amp = fasico[k] - fasico[on]; cand.push({ on: on, pk: k, amp: amp }); amps.push(amp); on = null; }
    }
    var umbral = Math.max(0.02, 0.1 * (amps.length ? Math.max.apply(null, amps) : 0));
    cand.forEach(function (c) { var rise = (c.pk - c.on) / FS; if (c.amp >= umbral && rise >= 0.3 && rise <= 5) scrs.push({ t_inicio: Math.round(r[c.on].t), t_pico: Math.round(r[c.pk].t), amp_us: Math.round(c.amp * 1000) / 1000, subida_s: Math.round(rise * 10) / 10 }); });
    return { scrs: scrs, umbral_us: Math.round(umbral * 1000) / 1000 };
  }

  /* analizar(muestras, eventos, pasos, durMs) -> resultado EDA para el reporte y el perfil. */
  function analizar(muestras, eventos, pasos, durMs, fuente) {
    var crudas = muestras.filter(function (x) { return x.us != null && isFinite(x.us); }).sort(function (a, b) { return a.t - b.t; });
    var r = remuestrear(muestras, durMs), q = calidad(crudas, durMs); // la calidad se mide sobre la señal cruda (muestreo real)
    if (r.length < FS * 20) return { fuente: fuente, calidad: q, disponible: false };
    var limpio = suavizar(r.map(function (x) { return x.us; }), 3);
    var tonico = medianaMovil(limpio, 4 * FS), fasico = limpio.map(function (v, i) { return v - tonico[i]; });
    var det = detectarSCR(r, fasico), scrs = det.scrs;
    var VENT = [1000, 5000];
    var estim = eventos.filter(function (e) { return e.tipo === "estimulo" || e.tipo === "instruccion"; }).map(function (e) {
      var t0 = e.t0 != null ? e.t0 : e.t, s = scrs.filter(function (x) { return x.t_inicio >= t0 + VENT[0] && x.t_inicio <= t0 + VENT[1]; })[0];
      return { tipo: e.tipo === "estimulo" ? e.sub : "instruccion", t0: t0, respuesta: !!s, amp_us: s ? s.amp_us : 0, latencia_ms: s ? s.t_inicio - t0 : null };
    });
    var tipos = {}; estim.forEach(function (e) { (tipos[e.tipo] = tipos[e.tipo] || []).push(e); });
    var porTipo = Object.keys(tipos).map(function (k) { var a = tipos[k], rs = a.filter(function (x) { return x.respuesta; });
      return { tipo: k, n: a.length, respuestas: rs.length, tasa: Math.round(100 * rs.length / a.length), amp_media_us: rs.length ? Math.round(1000 * mean(rs.map(function (x) { return x.amp_us; }))) / 1000 : 0, latencia_media_ms: rs.length ? Math.round(mean(rs.map(function (x) { return x.latencia_ms; }))) : null }; })
      .sort(function (a, b) { return (b.tasa * (b.amp_media_us + 0.01)) - (a.tasa * (a.amp_media_us + 0.01)); });
    // índice EDA por reactivo: nivel tónico relativo a la línea base + suma de amplitudes SCR en la ventana del reactivo
    var base = pasos.filter(function (p) { return p.fase === "base"; }), tb = [];
    function tonEn(a, b) { var v = []; for (var i = 0; i < r.length; i++) if (r[i].t >= a && r[i].t <= b) v.push(tonico[i]); return mean(v); }
    base.forEach(function (p) { var v = tonEn(p.t_inicio, p.t_fin); if (v != null) tb.push(v); });
    var tBase = mean(tb) != null ? mean(tb) : tonico[0], tMax = Math.max.apply(null, tonico), tRange = Math.max(0.05, tMax - tBase);
    var sumas = pasos.map(function (p) { return scrs.filter(function (s) { return s.t_inicio >= p.t_inicio && s.t_inicio <= p.t_fin + 3000; }).reduce(function (a, s) { return a + s.amp_us; }, 0); });
    var sMax = Math.max(0.05, Math.max.apply(null, sumas));
    var porPaso = pasos.map(function (p, k) { var tv = tonEn(p.t_inicio, p.t_fin); var scl = tv == null ? 0 : clamp(100 * (tv - tBase) / tRange, 0, 100); var scr = 100 * sumas[k] / sMax;
      return { n: p.n, scl_rel: Math.round(scl), scr_rel: Math.round(scr), indice_eda: Math.round(0.5 * scl + 0.5 * scr) }; });
    // serie reducida a 2 Hz para la gráfica
    var serie = []; for (var i = 0; i < r.length; i += FS / 2) serie.push([Math.round(r[i].t), Math.round(limpio[i] * 1000) / 1000, Math.round(tonico[i] * 1000) / 1000]);
    return { disponible: true, fuente: fuente, calidad: q, fs_hz: FS, scl_base_us: Math.round(tBase * 1000) / 1000, umbral_scr_us: det.umbral_us, scrs: scrs, ventana_ms: VENT, estimulos: estim, por_tipo: porTipo, por_paso: porPaso, serie: serie };
  }

  /* Fusión del eje Y: índice del laboratorio (carga + desempeño) con el índice EDA. Peso 0.4 solo si la calidad es buena. */
  function fusionar(indiceLab, indiceEda, calidadOk, peso) { if (indiceEda == null || !calidadOk) return indiceLab; var w = peso != null ? peso : 0.4; return Math.round((1 - w) * indiceLab + w * indiceEda); }

  // ------------------------------------------------------------------ sesión de captura
  var activo = null, muestras = [];
  function conectar(nombre, reloj, opts) {
    if (!A[nombre]) return Promise.reject(new Error("Adaptador desconocido: " + nombre));
    activo = A[nombre](opts || {}); muestras = [];
    return activo.iniciar(function (m) { muestras.push({ t: Math.round(m.t), us: Math.round(m.us * 1000) / 1000 }); }, reloj).then(function () { return activo; });
  }
  function evento(e, t) { if (activo) activo.evento(e, t); }
  function detener() { if (activo) activo.detener(); var m = muestras, n = activo ? activo.nombre : null; activo = null; return { fuente: n, muestras: m }; }

  G.PalasEDA = { adaptadores: A, conectar: conectar, evento: evento, detener: detener, analizar: analizar, fusionar: fusionar, leerCSV: leerCSV, groveAuS: groveAuS, NUS: NUS };
})(window);
