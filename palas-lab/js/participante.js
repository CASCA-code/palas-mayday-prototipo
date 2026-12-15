/* participante.js — pantalla del participante: enlaza la sesión que conduce lab.js con la pantalla del analista.
   No muestra datos de estrés. Recibe órdenes del analista (iniciar, detener, marcar) y le manda el avance. */
(function () {
  "use strict";
  var E = window.PalasEnlace, Q = new URLSearchParams(location.search);
  var $ = function (s) { return document.querySelector(s); };
  var demo = Q.get("demo") === "1";
  var ultimoAnalista = 0, sesionActual = null;

  function luz(txt, on) { var e = $("#p-enlace"); if (!e) return; e.classList.toggle("on", !!on); e.querySelector("span").textContent = txt; }

  window.PalasEnlaceParticipante = function (tipo, datos) {
    if (tipo === "sesion_inicio") sesionActual = datos.sesion;
    if (tipo === "sesion_fin") datos.sesion.demo = datos.sesion.demo || demo;
    E.enviar("p_" + tipo, datos, tipo === "sesion_inicio" || tipo === "sesion_fin" ? "participante" : null);
  };

  function configActual(extra) {
    var c = window.PALAS_LAB.leerConfig();
    if (extra) for (var k in extra) c[k] = extra[k];
    return c;
  }

  async function iniciar(orden) {
    orden = orden || {};
    if (window.PALAS_LAB.S && window.PALAS_LAB.S.estado === "corriendo") return;
    if (orden.alias != null && $("#i-alias")) $("#i-alias").value = orden.alias;
    if (orden.duracion_min) $("#i-dur").value = String(orden.duracion_min);
    if (orden.transcripcion) $("#i-trans").value = orden.transcripcion;
    var esDemo = demo || !!orden.demo;
    // aviso propio de esta pantalla (voz y cámara); si el piloto todavía no lo aceptó, se espera aquí
    if (!esDemo && window.PalasPartSensores && !PalasPartSensores.estado.aceptado) await esperarAceptar();
    var cfg = configActual();
    if (esDemo) { cfg.demoVivo = true; window.Transcribir.modo = "escribir"; $("#p-demo").hidden = false; }
    window.Radio.init();
    if (!esDemo) {
      var PS = window.PalasPartSensores;
      if (PS) { try { await PS.conectar(); } catch (e) { } }
      try { await window.Radio.openMic(); if (PS) { PS.estado.microfono = "conectado"; } }
      catch (e) { $("#i-msg").textContent = "Sin micrófono: " + e.message + " Se usará el modo escribir."; window.Transcribir.modo = "escribir"; if (PS) PS.estado.microfono = "sin permiso"; }
      var T = window.Transcribir;
      // voz: si el reconocimiento del navegador no está, se transcribe con Whisper en este equipo
      if (T.modo === "webspeech" && !T.disponibles().webspeech && T.disponibles().whisper) T.modo = "whisper";
      if (T.modo === "whisper" && !T.whisperListo) { try { await T.cargarWhisper(function () { }); } catch (e) { T.modo = T.disponibles().webspeech ? "webspeech" : "escribir"; } }
      if (PS) PS.informar({ transcripcion: T.modo });
    }
    window.PALAS_LAB.correrSesion(cfg);
  }

  E.alRecibir(function (m) {
    if (!m.tipo || m.tipo.indexOf("a_") !== 0) return;
    ultimoAnalista = Date.now(); luz("Analista conectado", true);
    var d = m.datos || {};
    if (m.tipo === "a_hola") E.enviar("p_hola", { estado: window.PALAS_LAB.S ? window.PALAS_LAB.S.estado : "inicio", sesion: sesionActual, demo: demo });
    if (m.tipo === "a_iniciar") {
      if (window.PALAS_LAB.S && window.PALAS_LAB.S.estado === "corriendo") return;
      // el audio y el micrófono necesitan un toque en esta pantalla si todavía no hubo ninguno
      iniciarDesdeOrden(d);
    }
    if (m.tipo === "a_detener") { if (window.PALAS_LAB_CONTROL.parar()) E.enviar("p_aviso", { texto: "El analista terminó la sesión." }); }
    if (m.tipo === "a_marcar") { var mk = window.PALAS_LAB_CONTROL.marcar(d.nota); if (mk) E.enviar("p_marca", { sesion: sesionActual, marca: mk }); }
    if (m.tipo === "a_config") { if (d.duracion_min) $("#i-dur").value = String(d.duracion_min); if (d.alias != null) $("#i-alias").value = d.alias; }
  });

  function esperarAceptar() {
    return new Promise(function (ok) {
      var t = setInterval(function () { if (!window.PalasPartSensores || PalasPartSensores.estado.aceptado) { clearInterval(t); ok(); } }, 300);
    });
  }
  var pendiente = null;
  function iniciarDesdeOrden(d) {
    // un solo toque en esta pantalla activa el audio (iPhone) y los permisos; el aviso de aceptar cuenta como ese toque
    var PS = window.PalasPartSensores;
    var activado = PS ? PS.estado.toque : (navigator.userActivation ? navigator.userActivation.hasBeenActive : true);
    if (activado) { iniciar(d); return; }
    pendiente = d;
    var b = $("#p-listo");
    if (!b) {
      b = document.createElement("button"); b.id = "p-listo"; b.className = "pri"; b.textContent = "Estoy listo: empezar";
      $("#inicio").appendChild(b);
      b.addEventListener("click", function () {
        try { window.Radio.init(); } catch (e) { }
        if (window.PalasPartSensores) { PalasPartSensores.estado.toque = true; if (!PalasPartSensores.estado.aceptado) PalasPartSensores.aceptar(); else PalasPartSensores.conectar(); }
        b.remove(); var p = pendiente; pendiente = null; iniciar(p);
      });
    }
    E.enviar("p_aviso", { texto: "La pantalla del participante espera un toque para activar el audio." });
  }

  // botón propio del participante
  $("#i-empezar").addEventListener("click", function () { iniciar({ demo: demo }); }, true);
  // lab.js ya tiene su listener de empezar; se reemplaza para usar el mismo camino
  var viejo = $("#i-empezar"); var nuevo = viejo.cloneNode(true); viejo.parentNode.replaceChild(nuevo, viejo);
  nuevo.addEventListener("click", function () { iniciar({ demo: demo }); });

  if (demo) { $("#p-demo").hidden = false; $("#i-trans").value = "escribir"; if (Q.get("dur")) $("#i-dur").value = Q.get("dur"); else $("#i-dur").value = "3"; }

  // sala remota opcional: ?sala=codigo
  if (Q.get("sala")) E.conectarRemoto(Q.get("sala"), function (st) {
    if (st === "conectado") { luz("Sala " + Q.get("sala") + " conectada", true); E.enviar("p_hola", { estado: window.PALAS_LAB.S ? window.PALAS_LAB.S.estado : "inicio", sesion: sesionActual, demo: demo }); if (window.PalasPartSensores) PalasPartSensores.informar(); }
  });

  setInterval(function () { if (ultimoAnalista && Date.now() - ultimoAnalista > 15000) luz("Analista sin señal", false); }, 3000);
  E.enviar("p_hola", { estado: "inicio", demo: demo });
  setInterval(function () { E.enviar("p_latido", { estado: window.PALAS_LAB.S ? window.PALAS_LAB.S.estado : "inicio", sesion: sesionActual }); }, 4000);
})();
