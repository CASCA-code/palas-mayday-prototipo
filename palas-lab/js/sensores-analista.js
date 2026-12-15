/* sensores-analista.js — entradas del analista: frecuencia cardiaca por Bluetooth (perfil estándar Heart Rate 0x180D,
   lo emiten bandas Polar y otras), cara por cámara (MediaPipe Face Landmarker, Apache-2.0, cargado desde CDN solo al conectar)
   y pulso por cámara (rPPG, código propio: promedio del canal verde en la frente, filtro y pico del espectro).
   La sudoración (EDA) usa los adaptadores existentes de eda.js.
   Cada muestra lleva la hora del equipo (Date.now()); el analista la pasa a tiempo de sesión. */
(function (G) {
  "use strict";
  var S = { fc: { estado: "apagado", muestras: [] }, cara: { estado: "apagado", muestras: [] }, rppg: { estado: "apagado", muestras: [] }, eda: { estado: "apagado", fuente: null } };
  var oyentes = [];
  function avisar(canal, m) { oyentes.forEach(function (f) { f(canal, m); }); }

  // ------------------------------------------------------------ frecuencia cardiaca BLE
  function parseHR(dv) {
    var flags = dv.getUint8(0), i = 1, hr;
    if (flags & 1) { hr = dv.getUint16(1, true); i = 3; } else { hr = dv.getUint8(1); i = 2; }
    if (flags & 8) i += 2; // energía gastada
    var rr = [];
    if (flags & 16) for (; i + 1 < dv.byteLength; i += 2) rr.push(Math.round(dv.getUint16(i, true) * 1000 / 1024));
    return { hr: hr, rr: rr };
  }
  async function conectarFC() {
    if (!navigator.bluetooth) { S.fc.estado = "no disponible"; avisar("fc", { error: "Este navegador no tiene Web Bluetooth (usa Chrome o Edge en computadora o Android)." }); return; }
    try {
      S.fc.estado = "conectando"; avisar("fc");
      var dev = await navigator.bluetooth.requestDevice({ filters: [{ services: ["heart_rate"] }] });
      var srv = await dev.gatt.connect();
      var ch = await (await srv.getPrimaryService("heart_rate")).getCharacteristic("heart_rate_measurement");
      await ch.startNotifications();
      ch.addEventListener("characteristicvaluechanged", function (e) {
        var v = parseHR(e.target.value), m = { unix: Date.now(), hr: v.hr, rr: v.rr };
        S.fc.muestras.push(m); S.fc.ultima = m; avisar("fc", m);
      });
      dev.addEventListener("gattserverdisconnected", function () { S.fc.estado = "desconectado"; avisar("fc"); });
      S.fc.estado = "conectado"; S.fc.nombre = dev.name || "banda"; avisar("fc");
    } catch (e) { S.fc.estado = "apagado"; avisar("fc", { error: String(e.message || e) }); }
  }

  // ------------------------------------------------------------ cámara: cara + rPPG
  var MP_VER = "0.10.21";
  var video = null, lm = null, timer = null, verde = [], ultimoPulso = 0;
  var ojoCerrado = false, parpadeos = [], parpadeosInicio = 0;
  var corriendo = false, ultimoCuadro = -1, cuadrosT = [];
  var TENSION = ["browDownLeft", "browDownRight", "mouthPressLeft", "mouthPressRight", "eyeSquintLeft", "eyeSquintRight", "mouthFrownLeft", "mouthFrownRight"];
  var EXPRESION = { browDownLeft: "ceño", browDownRight: "ceño", mouthPressLeft: "labios apretados", mouthPressRight: "labios apretados", eyeSquintLeft: "ojos entrecerrados", eyeSquintRight: "ojos entrecerrados", mouthSmileLeft: "sonrisa", mouthSmileRight: "sonrisa", jawOpen: "boca abierta", browInnerUp: "cejas arriba" };

  async function conectarCara(videoEl) {
    video = videoEl;
    try {
      S.cara.estado = "conectando"; avisar("cara");
      var stream = videoEl.srcObject && videoEl.srcObject.getVideoTracks && videoEl.srcObject.getVideoTracks().length ? videoEl.srcObject
        : await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 120 }, facingMode: "user" }, audio: false });
      // pide la mayor tasa de cuadros que dé la cámara (si acepta más de 30, se usa)
      try {
        var tr = stream.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : null;
        if (cap && cap.frameRate && cap.frameRate.max) await tr.applyConstraints({ frameRate: { ideal: cap.frameRate.max } });
        var st = tr.getSettings ? tr.getSettings() : {};
        S.cara.fps_camara = st.frameRate ? Math.round(st.frameRate) : null;
      } catch (e) { }
      if (video.srcObject !== stream) video.srcObject = stream;
      await video.play();
      var vision = await import("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" + MP_VER + "/vision_bundle.mjs");
      var files = await vision.FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@" + MP_VER + "/wasm");
      var modelo = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
      try {
        lm = await vision.FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: modelo, delegate: "GPU" }, outputFaceBlendshapes: true, runningMode: "VIDEO", numFaces: 1 });
        S.cara.motor = "GPU";
      } catch (eG) {
        lm = await vision.FaceLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: modelo, delegate: "CPU" }, outputFaceBlendshapes: true, runningMode: "VIDEO", numFaces: 1 });
        S.cara.motor = "CPU";
      }
      S.cara.estado = "conectado"; S.rppg.estado = "conectado"; avisar("cara");
      ultimoCuadro = -1; corriendo = true;
      // un análisis por cuadro nuevo de la cámara (a la tasa completa), con requestVideoFrameCallback si existe
      if (video.requestVideoFrameCallback) {
        var paso = function () { if (!corriendo) return; cuadro(); video.requestVideoFrameCallback(paso); };
        video.requestVideoFrameCallback(paso);
      } else {
        var bucle = function () { if (!corriendo) return; cuadro(); timer = requestAnimationFrame(bucle); };
        timer = requestAnimationFrame(bucle);
      }
    } catch (e) { S.cara.estado = "apagado"; S.rppg.estado = "apagado"; avisar("cara", { error: String(e.message || e) }); }
  }
  function detenerCara() { corriendo = false; cancelAnimationFrame(timer); if (video && video.srcObject) video.srcObject.getTracks().forEach(function (t) { t.stop(); }); S.cara.estado = "apagado"; S.rppg.estado = "apagado"; avisar("cara"); }

  var lienzo = document.createElement("canvas"), cx = lienzo.getContext("2d", { willReadFrequently: true });

  /* Micro-movimientos faciales a partir de los 52 blendshapes, cuadro por cuadro.
     Proxies de unidades de acción (AU): */
  var AU = {
    AU4: { nombre: "ceño (bajar cejas)", f: function (b) { return ((b.browDownLeft || 0) + (b.browDownRight || 0)) / 2; } },
    AU1: { nombre: "cejas arriba al centro", f: function (b) { return b.browInnerUp || 0; } },
    AU7: { nombre: "párpados tensos", f: function (b) { return ((b.eyeSquintLeft || 0) + (b.eyeSquintRight || 0)) / 2; } },
    AU23_24: { nombre: "labios apretados", f: function (b) { return Math.max(((b.mouthPressLeft || 0) + (b.mouthPressRight || 0)) / 2, ((b.mouthShrugUpper || 0) + (b.mouthShrugLower || 0)) / 2); } },
    mandibula: { nombre: "mandíbula apretada", f: function (b) { return Math.max(b.mouthClose || 0, b.jawForward || 0) * (1 - (b.jawOpen || 0)); } },
    comisuras: { nombre: "comisuras hacia abajo o estiradas", f: function (b) { return Math.max(((b.mouthFrownLeft || 0) + (b.mouthFrownRight || 0)) / 2, ((b.mouthStretchLeft || 0) + (b.mouthStretchRight || 0)) / 2); } },
    AU9: { nombre: "nariz arrugada", f: function (b) { return ((b.noseSneerLeft || 0) + (b.noseSneerRight || 0)) / 2; } }
  };
  var K_VEL = 3;            // velocidad de inicio > K_VEL · desviación de la velocidad en la línea base
  var MICRO_MIN = 40, MICRO_MAX = 500; // ms
  var micro = {};           // por AU: estado del detector
  var eventosMicro = [];    // eventos detectados {unix, au, dur_ms, amp}
  var baseVel = {};         // desviación de la velocidad en reposo por AU, estimada al inicio (primeros 20 s con cara)
  var inicioMicro = 0, parpadeoIni = 0, parpadeoDur = [], miradaPrev = null, cambiosMirada = [];
  Object.keys(AU).forEach(function (k) { micro[k] = { prev: null, tPrev: 0, estado: "reposo", tOn: 0, base: 0, pico: 0, vel: [] }; });

  function sdArr(a) { if (a.length < 3) return null; var m = a.reduce(function (x, y) { return x + y; }, 0) / a.length; return Math.sqrt(a.reduce(function (x, y) { return x + (y - m) * (y - m); }, 0) / (a.length - 1)); }

  function detectarMicro(bs, ahora, parp) {
    if (!inicioMicro) inicioMicro = ahora;
    var nuevos = [];
    if (parp > 0.5) return nuevos; // durante un parpadeo los blendshapes de ojos y cejas se mueven: no cuenta
    Object.keys(AU).forEach(function (k) {
      var st = micro[k], x = AU[k].f(bs);
      if (st.prev == null) { st.prev = x; st.tPrev = ahora; st.base = x; return; }
      var dt = ahora - st.tPrev; if (dt <= 0) return;
      var v = (x - st.prev) / dt * 1000; // por segundo
      st.prev = x; st.tPrev = ahora;
      if (st.estado === "reposo") st.base += 0.02 * (x - st.base); // línea base lenta
      if (ahora - inicioMicro < 20000) { st.vel.push(Math.abs(v)); if (st.vel.length > 600) st.vel.shift(); baseVel[k] = sdArr(st.vel); }
      var sd = baseVel[k] || sdArr(st.vel) || 0.05;
      var umbral = Math.max(K_VEL * sd, 0.15);
      if (st.estado === "reposo") {
        if (v > umbral && x > st.base + 0.03) { st.estado = "subiendo"; st.tOn = ahora - dt; st.pico = x; st.baseOn = st.base; }
      } else {
        st.pico = Math.max(st.pico, x);
        var dur = ahora - st.tOn;
        var volvio = x <= st.baseOn + 0.3 * (st.pico - st.baseOn);
        if (volvio) {
          if (dur >= MICRO_MIN && dur <= MICRO_MAX && st.pico - st.baseOn >= 0.04) { var ev = { unix: Math.round(st.tOn), au: k, dur_ms: Math.round(dur), amp: Math.round((st.pico - st.baseOn) * 1000) / 1000 }; eventosMicro.push(ev); nuevos.push(ev); }
          st.estado = "reposo";
        } else if (dur > MICRO_MAX + 1500) { st.estado = "reposo"; } // expresión sostenida: no es micro-movimiento
        else if (dur > MICRO_MAX && volvio === false && v < -umbral) { /* bajando, esperar */ }
      }
    });
    return nuevos;
  }

  function cuadro() {
    if (!lm || !video || video.readyState < 2) return;
    if (video.currentTime === ultimoCuadro) return; // mismo cuadro: no repetir
    ultimoCuadro = video.currentTime;
    var res;
    try { res = lm.detectForVideo(video, performance.now()); } catch (e) { return; }
    var ahora = Date.now();
    if (!res.faceLandmarks || !res.faceLandmarks.length) { S.cara.vista = false; avisar("cara", { sinCara: true }); return; }
    S.cara.vista = true;
    var bs = {};
    if (res.faceBlendshapes && res.faceBlendshapes[0]) res.faceBlendshapes[0].categories.forEach(function (c) { bs[c.categoryName] = c.score; });
    var ten = 0, n = 0; TENSION.forEach(function (k) { if (bs[k] != null) { ten += bs[k]; n++; } });
    var top = Object.keys(EXPRESION).filter(function (k) { return bs[k] != null; }).sort(function (a, b) { return bs[b] - bs[a]; })[0];
    // parpadeo: eyeBlink sube sobre 0.5 y vuelve a bajar
    var parp = ((bs.eyeBlinkLeft || 0) + (bs.eyeBlinkRight || 0)) / 2;
    if (!ojoCerrado && parp > 0.5) { ojoCerrado = true; parpadeos.push(ahora); }
    if (ojoCerrado && parp < 0.3) ojoCerrado = false;
    while (parpadeos.length && parpadeos[0] < ahora - 60000) parpadeos.shift();
    var ventana = Math.min(60, (ahora - (parpadeosInicio || ahora)) / 1000);
    if (!parpadeosInicio) parpadeosInicio = ahora;
    // mirada: promedio de los blendshapes eyeLook* (desvío de la mirada al frente)
    var mir = 0, nm = 0;
    Object.keys(bs).forEach(function (k) { if (k.indexOf("eyeLook") === 0) { mir += bs[k]; nm++; } });
    // micro-movimientos
    var nuevos = detectarMicro(bs, performance.now(), parp);
    // duración del parpadeo
    if (!ojoCerrado && parp > 0.5) parpadeoIni = ahora;
    if (ojoCerrado && parp < 0.3 && parpadeoIni) { parpadeoDur.push({ unix: ahora, ms: ahora - parpadeoIni }); }
    while (parpadeoDur.length && parpadeoDur[0].unix < ahora - 60000) parpadeoDur.shift();
    // cambios de mirada: el vector de mirada cambia más de 0.15 entre cuadros
    var gx = ((bs.eyeLookOutLeft || 0) + (bs.eyeLookInRight || 0)) - ((bs.eyeLookInLeft || 0) + (bs.eyeLookOutRight || 0));
    var gy = ((bs.eyeLookUpLeft || 0) + (bs.eyeLookUpRight || 0)) - ((bs.eyeLookDownLeft || 0) + (bs.eyeLookDownRight || 0));
    if (miradaPrev && Math.sqrt(Math.pow(gx - miradaPrev[0], 2) + Math.pow(gy - miradaPrev[1], 2)) > 0.15) cambiosMirada.push(ahora);
    miradaPrev = [gx, gy];
    while (cambiosMirada.length && cambiosMirada[0] < ahora - 60000) cambiosMirada.shift();
    while (eventosMicro.length && eventosMicro[0].unix < performance.now() - 120000) eventosMicro.shift();
    cuadrosT.push(performance.now()); while (cuadrosT.length && cuadrosT[0] < performance.now() - 5000) cuadrosT.shift();
    var fps = cuadrosT.length > 1 ? Math.round((cuadrosT.length - 1) * 1000 / (cuadrosT[cuadrosT.length - 1] - cuadrosT[0]) * 10) / 10 : null;
    S.cara.fps = fps;
    var recientes = eventosMicro.filter(function (e) { return e.unix > performance.now() - 30000; });
    var aus = {}; Object.keys(AU).forEach(function (k) { aus[k] = Math.round(AU[k].f(bs) * 1000) / 1000; });
    var m = { unix: ahora, tension: n ? Math.round(1000 * ten / n) / 10 : null,
      micro_30s: recientes.length, micro_min: Math.round(recientes.length * 2 * 10) / 10,
      micro_nuevos: nuevos.map(function (e) { return { unix: ahora - Math.round(performance.now() - e.unix), au: e.au, dur_ms: e.dur_ms, amp: e.amp }; }),
      parpadeo_dur_ms: parpadeoDur.length ? Math.round(parpadeoDur.reduce(function (a, b) { return a + b.ms; }, 0) / parpadeoDur.length) : null,
      mirada_cambios_min: Math.round(cambiosMirada.length * 60 / Math.max(10, Math.min(60, (ahora - (parpadeosInicio || ahora)) / 1000)) * 10) / 10,
      aus: aus, fps: fps,
      parpadeos_min: ventana >= 10 ? Math.round(parpadeos.length * 60 / ventana * 10) / 10 : null,
      mirada: nm ? Math.round(1000 * mir / nm) / 10 : null, expresion: top && bs[top] > 0.3 ? EXPRESION[top] : null, blendshapes: bs };
    S.cara.muestras.push(m); S.cara.ultima = m; avisar("cara", m);

    // rPPG: verde medio en la frente (puntos 10 y 151 de la malla), cuadro de ~12 % del ancho de la cara
    var pts = res.faceLandmarks[0], p = pts[151] || pts[10], w = video.videoWidth, h = video.videoHeight;
    if (lienzo.width !== w) { lienzo.width = w; lienzo.height = h; }
    cx.drawImage(video, 0, 0, w, h);
    var lado = Math.round(w * 0.08), x0 = Math.max(0, Math.round(p.x * w - lado / 2)), y0 = Math.max(0, Math.round(p.y * h - lado * 0.9));
    var d = cx.getImageData(x0, y0, lado, Math.round(lado * 0.6)).data, g = 0, c = 0;
    for (var i = 1; i < d.length; i += 4) { g += d[i]; c++; }
    verde.push({ t: performance.now(), g: g / c });
    while (verde.length && verde[0].t < performance.now() - 12000) verde.shift();
    if (ahora - ultimoPulso > 1000) { ultimoPulso = ahora; var bpm = pulso(); if (bpm) { var mm = { unix: ahora, hr: bpm.bpm, calidad: bpm.calidad }; S.rppg.muestras.push(mm); S.rppg.ultima = mm; avisar("rppg", mm); } }
  }

  /* Pulso: remuestrea a 15 Hz, quita tendencia (media móvil de 1.5 s), ventana de Hann y espectro por DFT entre 0.75 y 3 Hz (45 a 180 lpm). */
  function pulso() {
    if (verde.length < 15 * 8) return null;
    var fs = 15, t0 = verde[0].t, t1 = verde[verde.length - 1].t, N = Math.floor((t1 - t0) / 1000 * fs), x = [], k = 0;
    for (var i = 0; i < N; i++) {
      var t = t0 + i * 1000 / fs;
      while (k < verde.length - 2 && verde[k + 1].t < t) k++;
      var a = verde[k], b = verde[k + 1], f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
      x.push(a.g + (b.g - a.g) * Math.max(0, Math.min(1, f)));
    }
    var w = Math.round(fs * 1.5), y = x.map(function (v, j) { var s = 0, c = 0; for (var q = Math.max(0, j - w); q <= Math.min(x.length - 1, j + w); q++) { s += x[q]; c++; } return v - s / c; });
    y = y.map(function (v, j) { return v * 0.5 * (1 - Math.cos(2 * Math.PI * j / (y.length - 1))); });
    var mejor = 0, mejorF = 0, total = 0;
    for (var fr = 0.75; fr <= 3.0; fr += 0.01) {
      var re = 0, im = 0;
      for (var j2 = 0; j2 < y.length; j2++) { var an = 2 * Math.PI * fr * j2 / fs; re += y[j2] * Math.cos(an); im -= y[j2] * Math.sin(an); }
      var pw = re * re + im * im; total += pw;
      if (pw > mejor) { mejor = pw; mejorF = fr; }
    }
    var bins = (3.0 - 0.75) / 0.01;
    return { bpm: Math.round(mejorF * 60), calidad: Math.round(100 * mejor / (total / bins * 1) ) / 100 };
  }

  // ------------------------------------------------------------ EDA (adaptadores existentes de eda.js, con lectura en vivo)
  var edaAd = null;
  S.eda.muestras = [];
  async function conectarEDA(nombre, reloj) {
    if (edaAd) { try { edaAd.detener(); } catch (e) { } edaAd = null; }
    S.eda.muestras = [];
    if (nombre === "ninguno") { S.eda.estado = "apagado"; S.eda.fuente = null; avisar("eda"); return; }
    try {
      S.eda.estado = "conectando"; avisar("eda");
      edaAd = PalasEDA.adaptadores[nombre]({});
      await edaAd.iniciar(function (m) { var x = { t: Math.round(m.t), us: Math.round(m.us * 1000) / 1000, unix: Date.now() }; S.eda.muestras.push(x); avisar("eda", x); }, reloj);
      S.eda.estado = nombre === "simulado" ? "simulado" : "conectado"; S.eda.fuente = nombre; avisar("eda");
    } catch (e) { S.eda.estado = "error"; edaAd = null; avisar("eda", { error: String(e.message || e) }); }
  }
  function eventoEDA(e, t) { if (edaAd && edaAd.evento) edaAd.evento(e, t); }
  function detenerEDA() { if (edaAd) { try { edaAd.detener(); } catch (e) { } edaAd = null; } S.eda.estado = "apagado"; avisar("eda"); return { fuente: S.eda.fuente, muestras: S.eda.muestras.slice() }; }

  G.PalasSensores = { estado: S, conectarFC: conectarFC, conectarCara: conectarCara, detenerCara: detenerCara, conectarEDA: conectarEDA, detenerEDA: detenerEDA, eventoEDA: eventoEDA, alCambiar: function (f) { oyentes.push(f); }, parseHR: parseHR };
})(window);
