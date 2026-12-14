/* pwa.js — instalar la app y recordatorio diario. Compartido por las dos partes.
   Recordatorio, de más a menos confiable:
   1) Evento de calendario diario (.ics): funciona en Android y iPhone, sin la app abierta.
   2) Notificación con periodic background sync: solo Chrome Android con la app instalada.
   3) Al abrir la app después de la hora, si hoy no has practicado, aviso en pantalla. */
(function (G) {
  "use strict";
  var P = { listo: false, evento: null };
  function idb() { return new Promise(function (ok, mal) { var r = indexedDB.open("RECORDATORIO", 1); r.onupgradeneeded = function () { r.result.createObjectStore("k"); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { mal(r.error); }; }); }
  function poner(k, v) { return idb().then(function (d) { return new Promise(function (ok) { var t = d.transaction("k", "readwrite"); t.objectStore("k").put(v, k); t.oncomplete = function () { ok(); }; }); }); }
  function hoy() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  P.registrar = function () {
    if (!("serviceWorker" in navigator)) return Promise.resolve(null);
    return navigator.serviceWorker.register("sw.js").then(function (r) { P.listo = true; return r; }).catch(function () { return null; });
  };
  G.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); P.evento = e; if (P.alPoderInstalar) P.alPoderInstalar(); });
  P.puedeInstalar = function () { return !!P.evento; };
  P.instalar = function () { if (!P.evento) return Promise.resolve(false); P.evento.prompt(); return P.evento.userChoice.then(function (c) { P.evento = null; return c.outcome === "accepted"; }); };
  P.esIOS = function () { return /iphone|ipad|ipod/i.test(navigator.userAgent); };
  P.instalada = function () { return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; };
  P.practicoHoy = function () { return poner("ultimo_dia", hoy()); };
  /* Activa el recordatorio a la hora dada (0–23). Devuelve qué mecanismos quedaron. */
  P.activarRecordatorio = async function (hora) {
    var hecho = { hora: hora, notificacion: false, periodico: false };
    await poner("hora", hora);
    try { localStorage.setItem("RECORDATORIO_hora", String(hora)); } catch (e) { }
    if ("Notification" in G) { try { hecho.notificacion = (await Notification.requestPermission()) === "granted"; } catch (e) { } }
    try {
      var reg = await navigator.serviceWorker.ready;
      if (reg.periodicSync) {
        var st = await navigator.permissions.query({ name: "periodic-background-sync" });
        if (st.state === "granted") { await reg.periodicSync.register("recordatorio-diario", { minInterval: 6 * 3600 * 1000 }); hecho.periodico = true; }
      }
    } catch (e) { }
    return hecho;
  };
  /* Archivo .ics con un evento diario a esa hora (con alarma), para el calendario del teléfono. */
  P.ics = function (hora, url) {
    var d = new Date(); d.setHours(hora, 0, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1);
    function f(x) { return x.getFullYear() + String(x.getMonth() + 1).padStart(2, "0") + String(x.getDate()).padStart(2, "0") + "T" + String(x.getHours()).padStart(2, "0") + "0000"; }
    var fin = new Date(d.getTime() + 10 * 60000);
    var txt = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ingles-radio//ES", "BEGIN:VEVENT", "UID:practica-diaria-" + Date.now() + "@ingles-radio", "DTSTAMP:" + f(new Date()), "DTSTART:" + f(d), "DTEND:" + f(fin), "RRULE:FREQ=DAILY", "SUMMARY:Práctica de inglés de radio (10 min)", "DESCRIPTION:Abre " + url, "URL:" + url,
      "BEGIN:VALARM", "TRIGGER:PT0M", "ACTION:DISPLAY", "DESCRIPTION:Práctica de inglés de radio", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/calendar" })); a.download = "practica-diaria.ics"; document.body.appendChild(a); a.click(); a.remove();
    return txt;
  };
  P.tocaRecordatorio = function (practicadoHoy) {
    var h = parseInt(localStorage.getItem("RECORDATORIO_hora"), 10);
    return !isNaN(h) && !practicadoHoy && new Date().getHours() >= h;
  };
  G.PWA = P;
})(window);
