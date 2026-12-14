/* pwa-ui.js — bloque «Instalar y recordatorio» de la app del teléfono. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  if (!window.PWA) return;
  PWA.registrar();
  var caja = $("#h-recordatorio"); if (!caja) return;
  var A = window.MAYDAY_APP, hoy = new Date(), hoyS = hoy.getFullYear() + "-" + String(hoy.getMonth() + 1).padStart(2, "0") + "-" + String(hoy.getDate()).padStart(2, "0");
  var practicado = A && A.datos && A.datos.dias.indexOf(hoyS) >= 0;
  var h0 = parseInt(localStorage.getItem("RECORDATORIO_hora"), 10); if (isNaN(h0)) h0 = 19;
  var ops = ""; for (var h = 5; h <= 23; h++) ops += '<option value="' + h + '"' + (h === h0 ? " selected" : "") + ">" + String(h).padStart(2, "0") + ":00</option>";
  caja.innerHTML =
    '<div class="bloque-cab"><h2>Recordatorio diario</h2></div>' +
    '<div class="tarjeta-rec">' +
    '<div class="campo fila-rec"><label for="r-hora">Hora</label><select id="r-hora">' + ops + "</select></div>" +
    '<button type="button" class="btn sec" id="r-cal"><span class="ico ico-calendar" aria-hidden="true"></span>Agregar a mi calendario</button>' +
    '<button type="button" class="btn sec" id="r-notif"><span class="ico ico-bell" aria-hidden="true"></span>Avisarme con notificación</button>' +
    '<button type="button" class="btn sec" id="r-instalar" hidden><span class="ico ico-download" aria-hidden="true"></span>Instalar la app</button>' +
    '<p class="nota" id="r-ios" hidden>En iPhone: botón Compartir y «Agregar a inicio». Las notificaciones solo llegan con la app agregada a inicio; el calendario funciona siempre.</p>' +
    '<p class="msg" id="r-msg" role="status"></p></div>';
  var hora = function () { return parseInt($("#r-hora").value, 10); };
  $("#r-hora").onchange = function () { localStorage.setItem("RECORDATORIO_hora", String(hora())); };
  $("#r-cal").onclick = function () { PWA.ics(hora(), location.origin + location.pathname); $("#r-msg").textContent = "Abre el archivo descargado para guardar el evento diario en tu calendario."; };
  $("#r-notif").onclick = async function () {
    var r = await PWA.activarRecordatorio(hora());
    $("#r-msg").textContent = r.periodico ? "Listo: te aviso a las " + String(r.hora).padStart(2, "0") + ":00 si no has practicado." :
      (r.notificacion ? "Notificaciones permitidas. El aviso automático necesita la app instalada en Chrome de Android; si no, usa el calendario." : "No hay permiso de notificaciones. Usa el calendario.");
  };
  var mostrarInstalar = function () { $("#r-instalar").hidden = !PWA.puedeInstalar(); };
  PWA.alPoderInstalar = mostrarInstalar; mostrarInstalar();
  $("#r-instalar").onclick = function () { PWA.instalar().then(mostrarInstalar); };
  if (PWA.esIOS() && !PWA.instalada()) $("#r-ios").hidden = false;
  if (practicado) PWA.practicoHoy();
  var av = $("#h-aviso");
  if (av && PWA.tocaRecordatorio(practicado)) { av.hidden = false; av.textContent = "Hoy todavía no practicas. Son 10 minutos."; }
})();
