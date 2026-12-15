/* participante-sensores.js — cámara y micrófono del piloto en la pantalla del participante.
   Pide permiso una vez (después de aceptar el aviso), calcula en este equipo la cara y ojos (MediaPipe) y el pulso por cámara,
   y manda solo los números al analista por el enlace (mismo equipo o sala de Supabase). No se manda video.
   El micrófono lo abre lab.js para grabar y transcribir cada respuesta; aquí solo se informa si hay permiso. */
(function () {
  "use strict";
  var E = window.PalasEnlace, SN = window.PalasSensores, Q = new URLSearchParams(location.search);
  var $ = function (s) { return document.querySelector(s); };
  var K = "PALAS_PART_ACEPTA_CAM";
  var P = { aceptado: false, camara: "sin pedir", microfono: "sin pedir", stream: null, ultimoEnvio: 0 };
  try { P.aceptado = localStorage.getItem(K) === "1"; } catch (e) { }
  var video = document.createElement("video"); video.muted = true; video.playsInline = true; video.setAttribute("playsinline", "");
  video.style.cssText = "position:fixed;width:2px;height:2px;opacity:0;pointer-events:none;left:0;bottom:0";
  document.body.appendChild(video);
  var vista = $("#p-cam");

  function estado(extra) {
    var d = { camara: P.camara, microfono: P.microfono, aceptado: P.aceptado, cara: SN ? SN.estado.cara.estado : null };
    if (extra) for (var k in extra) d[k] = extra[k];
    E.enviar("p_permiso", d);
  }

  async function permisoEstado(nombre) {
    try { var p = await navigator.permissions.query({ name: nombre }); return p.state; } catch (e) { return "desconocido"; }
  }

  async function conectar() {
    if (!P.aceptado || P.camara === "conectando" || P.camara === "conectada") return;
    P.camara = "conectando"; P.microfono = "conectando";
    try {
      P.stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 120 }, facingMode: "user" }, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      P.camara = P.stream.getVideoTracks().length ? "conectada" : "sin cámara";
      P.microfono = P.stream.getAudioTracks().length ? "conectado" : "sin micrófono";
      video.srcObject = P.stream; try { await video.play(); } catch (e) { }
      if (vista) { vista.srcObject = P.stream; vista.hidden = false; vista.play().catch(function () { }); }
      estado();
      if (SN && P.camara === "conectada") await SN.conectarCara(video);
      estado();
    } catch (e) {
      var neg = e && (e.name === "NotAllowedError" || e.name === "SecurityError");
      // quizá solo falló la cámara: probar micrófono solo
      try { var a = await navigator.mediaDevices.getUserMedia({ audio: true }); P.microfono = "conectado"; a.getTracks().forEach(function (t) { t.stop(); }); }
      catch (e2) { P.microfono = (e2 && e2.name === "NotAllowedError") ? "sin permiso" : "no disponible"; }
      P.camara = neg ? "sin permiso" : "no disponible";
      if (P.microfono === "conectado" && !neg) P.camara = "no disponible";
      estado({ error: String(e && e.message || e) });
    }
  }

  function mostrarAviso() {
    if (P.aceptado) { conectar(); return; }
    var d = document.createElement("div"); d.className = "aviso-cam"; d.id = "p-aviso-cam";
    d.innerHTML = '<span>Esta sesión graba tu voz y usa la cámara.</span><button type="button" class="pri" id="p-aceptar-cam">Aceptar</button>';
    document.body.appendChild(d);
    d.querySelector("button").onclick = function () {
      aceptar();
    };
  }
  function aceptar() {
    {
      try { window.Radio.init(); } catch (e) { }
      P.toque = true;
      var av = $("#p-aviso-cam"); if (av) av.remove();
      P.aceptado = true; try { localStorage.setItem(K, "1"); } catch (e) { }
      conectar();
    };
  }

  // rasgos de cara y pulso por cámara -> analista (solo números)
  if (SN) SN.alCambiar(function (canal, m) {
    if (!m) { estado(); return; }
    if (canal === "cara" && m.tension != null) {
      var ahora = Date.now();
      if (m.micro_nuevos && m.micro_nuevos.length) P.microPend = (P.microPend || []).concat(m.micro_nuevos);
      if (ahora - P.ultimoEnvio < 450) return; // ~2 muestras por segundo bastan
      P.ultimoEnvio = ahora;
      var env = { unix: m.unix, tension: m.tension, parpadeos_min: m.parpadeos_min, mirada: m.mirada, expresion: m.expresion || null,
        micro_min: m.micro_min, micro_30s: m.micro_30s, micro_nuevos: P.microPend || [], parpadeo_dur_ms: m.parpadeo_dur_ms, mirada_cambios_min: m.mirada_cambios_min, aus: m.aus, fps: m.fps };
      P.microPend = [];
      E.enviar("p_sensor", { canal: "cara", m: env });
    }
    if (canal === "rppg" && m.hr) E.enviar("p_sensor", { canal: "rppg", m: { unix: m.unix, hr: m.hr, calidad: m.calidad } });
    if (m.error) estado({ error: m.error });
  });

  E.alRecibir(function (m) {
    if (m.tipo === "a_hola") estado();
  });

  // si ya había aceptado antes, igual hace falta un toque para el audio en iPhone
  function pedirToque() {
    if (!P.aceptado || P.toque || $("#p-aviso-cam")) return;
    var d = document.createElement("div"); d.className = "aviso-cam"; d.id = "p-aviso-cam";
    d.innerHTML = '<span>Toca para activar el sonido, la voz y la cámara.</span><button type="button" class="pri">Activar</button>';
    document.body.appendChild(d);
    d.querySelector("button").onclick = function () { try { window.Radio.init(); } catch (e) { } P.toque = true; d.remove(); conectar(); };
  }
  window.PalasPartSensores = { estado: P, aceptar: aceptar, conectar: conectar, informar: estado, permisoEstado: permisoEstado };
  function arranque() { mostrarAviso(); pedirToque(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", arranque); else arranque();
})();
