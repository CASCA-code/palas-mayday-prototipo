/* radio.js — audio de radio con Web Audio API (filtro de banda, estática, ruido de motor, alarmas,
   frecuencia saturada, cortes) y captura de voz con detección de actividad (VAD).
   Hay una copia igual en el laboratorio. */
(function (G) {
  "use strict";
  var ctx = null, master = null, bedGain = null, bedSrc = null, buffers = {}, noiseBuf = null, brownBuf = null;

  function init() {
    if (!ctx) {
      var AC = G.AudioContext || G.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9;
      var comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 4;
      master.connect(comp); comp.connect(ctx.destination);
      noiseBuf = makeNoise(2, false); brownBuf = makeNoise(4, true);
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function makeNoise(sec, brown) {
    var n = Math.floor(sec * ctx.sampleRate), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), last = 0;
    for (var i = 0; i < n; i++) {
      var w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return b;
  }

  function load(url) {
    if (buffers[url]) return Promise.resolve(buffers[url]);
    return fetch(url).then(function (r) { if (!r.ok) throw new Error("audio " + url); return r.arrayBuffer(); })
      .then(function (ab) { return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); }); })
      .then(function (b) { buffers[url] = b; return b; });
  }
  function preload(urls) { return Promise.all(urls.map(function (u) { return load(u).catch(function () { return null; }); })); }

  function radioChain(dest, opts) {
    var hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = opts.narrow ? 500 : 300;
    var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = opts.narrow ? 2600 : 3400;
    var sh = ctx.createWaveShaper(), k = opts.drive || 6, c = new Float32Array(1024);
    for (var i = 0; i < 1024; i++) { var x = i / 512 - 1; c[i] = (1 + k) * x / (1 + k * Math.abs(x)); }
    sh.curve = c;
    var g = ctx.createGain(); g.gain.value = opts.gain != null ? opts.gain : 0.8;
    hp.connect(lp); lp.connect(sh); sh.connect(g); g.connect(dest);
    return { input: hp, out: g };
  }

  function burst(t, dur, level) {
    var s = ctx.createBufferSource(); s.buffer = noiseBuf;
    var bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 1800; bp.Q.value = 0.6;
    var g = ctx.createGain(); g.gain.value = 0;
    g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(bp); bp.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.05);
  }

  /* Reproduce una transmisión. opts: { rate, estatica (0..1), cortes:[{at:0..1, dur:s}], heterodino:bool, gain, narrow }
     Devuelve promesa con { t0, t1, dur } (ms de performance.now()). */
  function transmit(url, opts) {
    opts = opts || {};
    return load(url).then(function (buf) {
      return new Promise(function (resolve) {
        var src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = opts.rate || 1;
        var gate = ctx.createGain(); gate.gain.value = 1;
        var ch = radioChain(master, opts);
        src.connect(gate); gate.connect(ch.input);
        var t = ctx.currentTime + 0.12, dur = buf.duration / (opts.rate || 1);
        burst(t - 0.1, 0.09, 0.25);
        if (opts.estatica) {
          var ns = ctx.createBufferSource(); ns.buffer = noiseBuf; ns.loop = true;
          var ng = ctx.createGain(); ng.gain.value = 0.05 + 0.35 * opts.estatica;
          var nb = ctx.createBiquadFilter(); nb.type = "bandpass"; nb.frequency.value = 2000; nb.Q.value = 0.4;
          ns.connect(nb); nb.connect(ng); ng.connect(master); ns.start(t); ns.stop(t + dur + 0.1);
        }
        (opts.cortes || []).forEach(function (c) {
          var a = t + dur * c.at;
          gate.gain.setValueAtTime(1, a); gate.gain.linearRampToValueAtTime(0, a + 0.02);
          gate.gain.setValueAtTime(0, a + c.dur); gate.gain.linearRampToValueAtTime(1, a + c.dur + 0.03);
          burst(a, c.dur, 0.35);
        });
        if (opts.heterodino) heterodyne(t + dur * 0.35, 0.7);
        src.start(t);
        burst(t + dur, 0.16, 0.3);
        var perfStart = performance.now() + 120;
        src.onended = function () { resolve({ t0: perfStart, t1: performance.now(), dur: dur * 1000 }); };
      });
    });
  }

  function heterodyne(t, dur) {
    var o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o1.frequency.value = 1050; o2.frequency.value = 1063; o1.type = o2.type = "sawtooth";
    g.gain.value = 0; g.gain.setValueAtTime(0.18, t); g.gain.setValueAtTime(0, t + dur);
    var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3000;
    o1.connect(g); o2.connect(g); g.connect(lp); lp.connect(master);
    o1.start(t); o2.start(t); o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }

  /* Ruido de cabina continuo (0 = apagado, 1..3). */
  function setCabina(level) {
    if (!bedSrc) {
      bedSrc = ctx.createBufferSource(); bedSrc.buffer = brownBuf; bedSrc.loop = true;
      var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 700;
      var hum = ctx.createOscillator(); hum.frequency.value = 118; hum.type = "triangle";
      var hg = ctx.createGain(); hg.gain.value = 0.04;
      bedGain = ctx.createGain(); bedGain.gain.value = 0;
      bedSrc.connect(lp); lp.connect(bedGain); hum.connect(hg); hg.connect(bedGain); bedGain.connect(master);
      bedSrc.start(); hum.start();
    }
    var v = [0, 0.35, 0.6, 0.9][Math.max(0, Math.min(3, level | 0))];
    bedGain.gain.setTargetAtTime(v, ctx.currentTime, 0.4);
  }

  /* Alarmas sintéticas: "caution" (campanada), "warning" (tono repetido), "bell" (campana de fuego). */
  function alarma(kind, sec) {
    var t = ctx.currentTime + 0.05, end = t + (sec || 3), g = ctx.createGain(); g.gain.value = 0.0; g.connect(master);
    if (kind === "caution") {
      for (var k = 0; k < 3; k++) {
        var o = ctx.createOscillator(); o.frequency.value = k % 2 ? 880 : 1175; o.type = "sine";
        var e = ctx.createGain(); e.gain.setValueAtTime(0.0001, t + k * 0.5); e.gain.exponentialRampToValueAtTime(0.35, t + k * 0.5 + 0.02); e.gain.exponentialRampToValueAtTime(0.0001, t + k * 0.5 + 0.45);
        o.connect(e); e.connect(master); o.start(t + k * 0.5); o.stop(t + k * 0.5 + 0.5);
      }
      return;
    }
    var osc = ctx.createOscillator(); osc.type = kind === "bell" ? "square" : "sawtooth"; osc.frequency.value = kind === "bell" ? 1450 : 760;
    var lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2500;
    osc.connect(lp); lp.connect(g);
    var step = kind === "bell" ? 0.07 : 0.25;
    for (var x = t; x < end; x += step * 2) { g.gain.setValueAtTime(0.16, x); g.gain.setValueAtTime(0, x + step); }
    osc.start(t); osc.stop(end);
  }

  function tick() {
    var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.frequency.value = 2200; g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.06);
  }

  // ------------------------------------------------------------------ micrófono + VAD
  var stream = null, micSrc = null, analyser = null;
  function openMic() {
    if (stream) return Promise.resolve(stream);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error("Este navegador no da acceso al micrófono (usa https o localhost)."));
    return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }).then(function (s) {
      stream = s; micSrc = ctx.createMediaStreamSource(s); analyser = ctx.createAnalyser(); analyser.fftSize = 1024; micSrc.connect(analyser); return s;
    });
  }

  /* Graba una respuesta. opts: { maxMs, silencioMs, sinVozMs, onNivel(db), onInicio() }.
     Devuelve { blob, mime, inicio_ms, fin_ms, voz_ms, pausas:[ms], t_abre } (tiempos de performance.now()). */
  function grabar(opts) {
    opts = opts || {};
    var maxMs = opts.maxMs || 15000, silMs = opts.silencioMs || 1400;
    return openMic().then(function () {
      return new Promise(function (resolve) {
        var chunks = [], rec = null, mime = "";
        try {
          var types = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg"];
          for (var i = 0; i < types.length; i++) if (G.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(types[i])) { mime = types[i]; break; }
          rec = G.MediaRecorder ? new MediaRecorder(stream, mime ? { mimeType: mime } : undefined) : null;
        } catch (e) { rec = null; }
        if (rec) { rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); }; rec.start(); }
        // audio crudo: muestras PCM del micrófono sin cancelación de eco, sin supresión de ruido y sin control de ganancia (WAV 16 bits)
        var crudo = [], sp = null, mudo = null;
        try { sp = ctx.createScriptProcessor(4096, 1, 1); mudo = ctx.createGain(); mudo.gain.value = 0; sp.onaudioprocess = function (e) { if (!done) crudo.push(new Float32Array(e.inputBuffer.getChannelData(0))); }; micSrc.connect(sp); sp.connect(mudo); mudo.connect(ctx.destination); } catch (e) { sp = null; }
        var buf = new Float32Array(analyser.fftSize), t0 = performance.now(), floor = [], thr = null;
        var onset = null, lastVoice = null, voiced = 0, run = 0, silStart = null, pausas = [], done = false;
        var timer = setInterval(function () {
          analyser.getFloatTimeDomainData(buf);
          var s = 0; for (var k = 0; k < buf.length; k++) s += buf[k] * buf[k];
          var db = 10 * Math.log10(s / buf.length + 1e-10), now = performance.now();
          if (opts.onNivel) opts.onNivel(db);
          if (now - t0 < 300) { floor.push(db); return; }
          if (thr == null) { floor.sort(function (a, b) { return a - b; }); var f = floor.length ? floor[Math.floor(floor.length / 2)] : -60; thr = Math.max(f + 10, -52); }
          var speech = db > thr;
          if (speech) {
            run++;
            if (onset == null && run >= 3) { onset = now - 60; if (opts.onInicio) opts.onInicio(); }
            if (onset != null) { if (silStart != null) { var gap = now - silStart; if (gap >= 250) pausas.push(Math.round(gap)); silStart = null; } voiced += 30; lastVoice = now; }
          } else {
            run = 0;
            if (onset != null && silStart == null) silStart = now;
            if (onset != null && silStart != null && now - silStart > silMs) finish();
          }
          if (now - t0 > maxMs) finish();
          if (onset == null && now - t0 > (opts.sinVozMs || 9000)) finish();
        }, 30);
        function finish() {
          if (done) return; done = true; clearInterval(timer);
          var out = { inicio_ms: onset, fin_ms: lastVoice, voz_ms: onset != null && lastVoice ? lastVoice - onset : 0, voz_activa_ms: voiced, pausas: pausas, t_abre: t0, mime: mime };
          if (sp) { try { micSrc.disconnect(sp); sp.disconnect(); mudo.disconnect(); } catch (e) { } if (crudo.length) { out.wav = aWAV(crudo, ctx.sampleRate); out.sr = ctx.sampleRate; } }
          if (rec && rec.state !== "inactive") { rec.onstop = function () { out.blob = new Blob(chunks, { type: mime || "audio/webm" }); resolve(out); }; rec.stop(); }
          else resolve(out);
        }
        grabar.detener = finish;
      });
    });
  }

  /* WAV PCM 16 bits mono desde trozos Float32 (audio crudo, sin compresión). */
  function aWAV(trozos, sr) {
    var n = 0; trozos.forEach(function (t) { n += t.length; });
    var b = new ArrayBuffer(44 + 2 * n), v = new DataView(b), o = 0;
    function str(x) { for (var i = 0; i < x.length; i++) v.setUint8(o++, x.charCodeAt(i)); }
    str("RIFF"); v.setUint32(o, 36 + 2 * n, true); o += 4; str("WAVE"); str("fmt "); v.setUint32(o, 16, true); o += 4; v.setUint16(o, 1, true); o += 2; v.setUint16(o, 1, true); o += 2;
    v.setUint32(o, sr, true); o += 4; v.setUint32(o, sr * 2, true); o += 4; v.setUint16(o, 2, true); o += 2; v.setUint16(o, 16, true); o += 2; str("data"); v.setUint32(o, 2 * n, true); o += 4;
    trozos.forEach(function (t) { for (var i = 0; i < t.length; i++) { var x = Math.max(-1, Math.min(1, t[i])); v.setInt16(o, x < 0 ? x * 0x8000 : x * 0x7fff, true); o += 2; } });
    return new Blob([b], { type: "audio/wav" });
  }

  /* Convierte la grabación a PCM mono 16 kHz para Whisper. */
  function aPCM16k(blob) {
    return blob.arrayBuffer().then(function (ab) { return new Promise(function (res, rej) { ctx.decodeAudioData(ab, res, rej); }); }).then(function (b) {
      var OAC = G.OfflineAudioContext || G.webkitOfflineAudioContext, len = Math.ceil(b.duration * 16000);
      var off = new OAC(1, len, 16000), s = off.createBufferSource(); s.buffer = b; s.connect(off.destination); s.start();
      return off.startRendering().then(function (r) { return r.getChannelData(0); });
    });
  }

  G.Radio = { init: init, preload: preload, transmit: transmit, setCabina: setCabina, alarma: alarma,
    heterodyne: function (d) { heterodyne(ctx.currentTime + 0.02, d || 0.7); }, tick: tick, openMic: openMic, grabar: grabar,
    detener: function () { if (grabar.detener) grabar.detener(); }, aPCM16k: aPCM16k, aWAV: aWAV, ctx: function () { return ctx; } };
})(window);
