/* participante-vista.js — aspecto de la sesión en la pantalla del participante (blanco, mínimo).
   Sigue el estado que pone lab.js (#s-estado). Mientras el controlador transmite se ve una forma de onda
   (decorativa: se anima, no dibuja la señal real); en el turno del piloto se ve el nivel del micrófono (real).
   No muestra datos de estrés. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var est = $("#s-estado"), onda = $("#sp-onda"), sec = $("#sesion");
  if (!est || !onda) return;
  var N = 48, barras = [];
  for (var i = 0; i < N; i++) { var b = document.createElement("i"); onda.appendChild(b); barras.push(b); }
  var semilla = 11;
  function rnd() { semilla = (semilla * 9301 + 49297) % 233280; return semilla / 233280; }
  var fase = 0, activo = false;
  function pintar(anima) {
    for (var k = 0; k < N; k++) {
      var centro = 1 - Math.abs(k - (N - 1) / 2) / ((N - 1) / 2);
      var env = (0.25 + 0.75 * centro) * (0.45 + 0.55 * Math.abs(Math.sin(k * 0.42 + fase)));
      var h = anima ? 4 + 96 * rnd() * env : 3;
      barras[k].style.height = h.toFixed(0) + "%";
      barras[k].className = anima ? "on" : "";
    }
    fase += 0.35;
  }
  pintar(false);
  setInterval(function () { if (activo && !document.hidden) pintar(true); }, 110);

  var CORTO = { escucha: "Escucha", leer: "Lee", turno: "Habla", grabando: "Habla", pausa: "Espera", proc: "Un momento" };
  function actualizar() {
    var cls = (est.className.match(/\b(escucha|leer|turno|grabando|pausa|proc)\b/) || [""])[0];
    var txt = est.textContent.trim();
    if (txt === "Say again") cls = "escucha";
    sec.setAttribute("data-estado", cls);
    activo = cls === "escucha";
    if (!activo) pintar(false);
    var corto = CORTO[cls] || txt;
    if (corto === "Siguiente") corto = "";
    if (est.getAttribute("data-corto") !== corto) est.setAttribute("data-corto", corto);
    // pregunta de comprensión: se muestra debajo de «Responde»
    var preg = cls === "turno" && txt && !/^Tu turno|^Transmite/.test(txt) ? txt : "";
    var tarjeta = $("#s-tarjeta");
    if (preg) { if (tarjeta.textContent !== preg && tarjeta.dataset.preg !== preg) { tarjeta.dataset.preg = preg; } }
    var q = $("#sp-pregunta");
    if (q) { q.textContent = preg; q.hidden = !preg; }
  }
  new MutationObserver(actualizar).observe(est, { attributes: true, childList: true, characterData: true, subtree: true });
  actualizar();
})();
