/* sw.js — service worker: funciona sin conexión (precache del núcleo, audio en caché al usarse) y recordatorio diario. */
var CACHE = "ingles-radio-v5";
var NUCLEO = ["./", "./index.html", "./manifest.webmanifest"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(NUCLEO); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf("ingles-radio-") === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // Supabase y Hugging Face van directo a la red
  if (/\.(onnx|wasm)$/.test(u.pathname)) return; // modelos grandes: los guarda transformers.js
  e.respondWith(
    fetch(e.request).then(function (r) {
      if (r.ok) { var copia = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copia); }); }
      return r;
    }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); })
  );
});
/* Recordatorio diario: Chrome Android con la app instalada puede despertar el SW (periodic background sync).
   Si hoy no se practicó y ya pasó la hora elegida, muestra la notificación. En iPhone no existe esta API. */
function idb() { return new Promise(function (ok, mal) { var r = indexedDB.open("RECORDATORIO", 1); r.onupgradeneeded = function () { r.result.createObjectStore("k"); }; r.onsuccess = function () { ok(r.result); }; r.onerror = function () { mal(r.error); }; }); }
function leer(k) { return idb().then(function (d) { return new Promise(function (ok) { var q = d.transaction("k").objectStore("k").get(k); q.onsuccess = function () { ok(q.result); }; q.onerror = function () { ok(null); }; }); }); }
function hoy() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
self.addEventListener("periodicsync", function (e) {
  if (e.tag !== "recordatorio-diario") return;
  e.waitUntil(Promise.all([leer("hora"), leer("ultimo_dia"), leer("avisado")]).then(function (v) {
    var hora = v[0], ultimo = v[1], avisado = v[2];
    if (hora == null || ultimo === hoy() || avisado === hoy()) return;
    if (new Date().getHours() < hora) return;
    return idb().then(function (d) { d.transaction("k", "readwrite").objectStore("k").put(hoy(), "avisado"); })
      .then(function () { return self.registration.showNotification("Tu práctica de hoy", { body: "10 minutos de inglés de radio. Tu racha te espera.", icon: "icons/app/icon-192.png", badge: "icons/app/icon-192.png", tag: "recordatorio" }); });
  }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window" }).then(function (cs) { if (cs.length) return cs[0].focus(); return self.clients.openWindow("./index.html"); }));
});
