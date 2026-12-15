/* enlace.js — enlace en vivo entre la pantalla del participante y la del analista.
   Mismo equipo o misma red local del navegador: BroadcastChannel + localStorage (mensajes y estado guardado para quien llega tarde).
   Otro equipo (opcional): Supabase Realtime, canal de difusión "palas-lab-<sala>". Si no se activa, no sale nada del navegador.
   Los audios de las respuestas no viajan por el enlace: se guardan en IndexedDB de este origen y el analista los lee de ahí (mismo equipo). */
(function (G) {
  "use strict";
  var NOMBRE = "palas-lab-enlace", K_MSG = "PALAS_ENLACE_msg", K_EST = "PALAS_ENLACE_estado_";
  var bc = null; try { bc = new BroadcastChannel(NOMBRE); } catch (e) { }
  var oyentes = [], remoto = null, yo = Math.random().toString(36).slice(2, 8), vistos = {};
  var seq = 0;

  function repartir(m) { if (!m || m.de === yo) return; var k = m.de + ":" + m.n; if (vistos[k]) return; vistos[k] = 1; if (Object.keys(vistos).length > 500) vistos = {}; oyentes.forEach(function (f) { try { f(m); } catch (e) { console.error(e); } }); }
  if (bc) bc.onmessage = function (e) { repartir(e.data); };
  G.addEventListener("storage", function (e) { if (e.key === K_MSG && e.newValue) { try { repartir(JSON.parse(e.newValue)); } catch (x) { } } });

  function enviar(tipo, datos, guardarComo) {
    var m = { tipo: tipo, datos: datos, de: yo, ts: Date.now(), n: ++seq };
    if (bc) bc.postMessage(m);
    try { localStorage.setItem(K_MSG, JSON.stringify(m)); } catch (e) { }
    if (guardarComo) { try { localStorage.setItem(K_EST + guardarComo, JSON.stringify(m)); } catch (e) { } }
    if (remoto) remoto.enviar(m);
    return m;
  }
  function ultimo(clave) { try { return JSON.parse(localStorage.getItem(K_EST + clave)); } catch (e) { return null; } }

  /* Supabase Realtime (opcional). sala: código corto que escriben las dos pantallas. */
  function conectarRemoto(sala, alEstado) {
    var cfg = G.PALAS_CONFIG;
    if (!G.supabase || !cfg) { alEstado && alEstado("sin conexión", "No está cargada la biblioteca de la cuenta."); return; }
    desconectarRemoto();
    var cli = G.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    var canal = cli.channel("palas-lab-" + sala, { config: { broadcast: { self: false } } });
    canal.on("broadcast", { event: "m" }, function (p) { repartir(p.payload); });
    canal.subscribe(function (st) { alEstado && alEstado(st === "SUBSCRIBED" ? "conectado" : (st === "CHANNEL_ERROR" || st === "TIMED_OUT" ? "error" : "conectando"), st); });
    remoto = { cli: cli, canal: canal, enviar: function (m) { try { canal.send({ type: "broadcast", event: "m", payload: m }); } catch (e) { } } };
  }
  function desconectarRemoto() { if (remoto) { try { remoto.cli.removeChannel(remoto.canal); } catch (e) { } remoto = null; } }

  /* Audios por reactivo en IndexedDB (mismo origen). */
  function db() {
    return new Promise(function (res, rej) {
      var q = indexedDB.open("PALAS_LAB_ENLACE", 1);
      q.onupgradeneeded = function () { q.result.createObjectStore("audios"); };
      q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); };
    });
  }
  function guardarAudio(sesion, n, blob) {
    return db().then(function (d) { return new Promise(function (res) { var tx = d.transaction("audios", "readwrite"); tx.objectStore("audios").put(blob, sesion + ":" + n); tx.oncomplete = function () { res(true); }; tx.onerror = function () { res(false); }; }); }).catch(function () { return false; });
  }
  function leerAudio(sesion, n) {
    return db().then(function (d) { return new Promise(function (res) { var q = d.transaction("audios").objectStore("audios").get(sesion + ":" + n); q.onsuccess = function () { res(q.result || null); }; q.onerror = function () { res(null); }; }); }).catch(function () { return null; });
  }

  G.PalasEnlace = { enviar: enviar, alRecibir: function (f) { oyentes.push(f); }, ultimo: ultimo, conectarRemoto: conectarRemoto, desconectarRemoto: desconectarRemoto,
    guardarAudio: guardarAudio, leerAudio: leerAudio, id: yo };
})(window);
