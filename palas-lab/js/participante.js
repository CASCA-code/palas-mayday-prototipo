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
    if (window.PalasCuentaUI && !esDemo) await PalasCuentaUI.pedirConsentimiento("palas-lab");
    var cfg = configActual();
    if (esDemo) { cfg.demoVivo = true; window.Transcribir.modo = "escribir"; $("#p-demo").hidden = false; }
    window.Radio.init();
    if (!esDemo) {
      try { await window.Radio.openMic(); } catch (e) { $("#i-msg").textContent = "Sin micrófono: " + e.message + " Se usará el modo escribir."; window.Transcribir.modo = "escribir"; }
      var T = window.Transcribir;
      if (T.modo === "whisper" && !T.whisperListo) { try { await T.cargarWhisper(function () { }); } catch (e) { T.modo = "escribir"; } }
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

  var pendiente = null;
  function iniciarDesdeOrden(d) {
    var activado = navigator.userActivation ? navigator.userActivation.hasBeenActive : true;
    if (activado) { iniciar(d); return; }
    pendiente = d;
    var b = $("#p-listo");
    if (!b) {
      b = document.createElement("button"); b.id = "p-listo"; b.className = "pri"; b.textContent = "Estoy listo: empezar";
      $("#inicio").appendChild(b);
      b.addEventListener("click", function () { b.remove(); var p = pendiente; pendiente = null; iniciar(p); });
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
  if (Q.get("sala")) E.conectarRemoto(Q.get("sala"), function (st) { if (st === "conectado") luz("Sala " + Q.get("sala") + " conectada", true); });

  setInterval(function () { if (ultimoAnalista && Date.now() - ultimoAnalista > 15000) luz("Analista sin señal", false); }, 3000);
  E.enviar("p_hola", { estado: "inicio", demo: demo });
  setInterval(function () { E.enviar("p_latido", { estado: window.PALAS_LAB.S ? window.PALAS_LAB.S.estado : "inicio", sesion: sesionActual }); }, 4000);
})();
