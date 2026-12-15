/* sincronia.js — cierra el ciclo laboratorio <-> práctica MAYDAY por la sala de Supabase (Realtime, llave publicable).
   Laboratorio -> app: perfil de la sesión (estímulos débiles, palabras mal pronunciadas, readbacks fallados, ejercicios).
   App -> laboratorio: avance de la práctica (banderas subir_reto) que ajusta la exposición de la siguiente prueba.
   El canal de difusión no guarda mensajes: cada lado guarda lo último en localStorage y lo vuelve a mandar cuando el otro saluda.
   Respaldo: exportar/importar archivo (ya existía). No viaja audio. */
(function (G) {
  "use strict";
  var K_PERFIL = "PALAS_CONTRATO_perfil", K_PROG = "PALAS_CONTRATO_progreso";
  var cli = null, canal = null, clave = null, oyentes = [], estado = "sin conectar";

  function guardado(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function guardar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }

  function conectar(c, alEstado) {
    clave = String(c || "").trim();
    var cfg = G.PALAS_CONFIG;
    if (!clave || !G.supabase || !cfg) { estado = "sin conexión"; alEstado && alEstado(estado); return; }
    cli = G.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    canal = cli.channel("palas-sync-" + clave, { config: { broadcast: { self: false } } });
    canal.on("broadcast", { event: "s" }, function (p) { recibir(p.payload || {}); });
    canal.subscribe(function (st) {
      estado = st === "SUBSCRIBED" ? "conectado" : (st === "CHANNEL_ERROR" || st === "TIMED_OUT" ? "error" : "conectando");
      if (estado === "conectado") mandar("sync_hola", { rol: G.PALAS_SYNC_ROL || null });
      alEstado && alEstado(estado);
    });
  }
  function mandar(tipo, datos) { if (!canal) return; try { canal.send({ type: "broadcast", event: "s", payload: { tipo: tipo, datos: datos, ts: Date.now() } }); } catch (e) { } }
  function recibir(m) {
    if (m.tipo === "sync_hola") {
      // quien ya tiene algo guardado lo vuelve a mandar
      var p = guardado(K_PERFIL), g = guardado(K_PROG);
      if (p && G.PALAS_SYNC_ROL === "lab") mandar("sync_perfil", p);
      if (g && G.PALAS_SYNC_ROL === "app") mandar("sync_progreso", g);
    }
    if (m.tipo === "sync_perfil" && m.datos) guardar(K_PERFIL, m.datos);
    if (m.tipo === "sync_progreso" && m.datos) guardar(K_PROG, m.datos);
    oyentes.forEach(function (f) { try { f(m); } catch (e) { console.error(e); } });
  }
  function publicarPerfil(p) { if (!p) return; guardar(K_PERFIL, p); mandar("sync_perfil", p); }
  function publicarProgreso(p) { if (!p) return; guardar(K_PROG, p); mandar("sync_progreso", p); }

  G.PalasSincronia = { conectar: conectar, publicarPerfil: publicarPerfil, publicarProgreso: publicarProgreso, alRecibir: function (f) { oyentes.push(f); },
    estado: function () { return estado; }, clave: function () { return clave; } };
})(window);
