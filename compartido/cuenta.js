/* cuenta.js — capa de cuenta PALAS, enchufable.
   - Modo "supabase": Supabase Auth (enlace mágico por correo o Google), Postgres con RLS y Storage. supabase-js 2.120.0 (MIT).
   - Modo "local": sin cuenta; todo se queda en este teléfono (como antes). Se usa si no hay configuración, si no carga supabase-js o con ?local=1.
   Todos los datos de desempeño, grabaciones y consentimientos son de PALAS. */
(function (G) {
  "use strict";
  var CFG = G.PALAS_CONFIG || {};
  var AQUI = (document.currentScript && document.currentScript.src) || location.href;
  var VERSION_AVISO = CFG.versionAviso || "2026-12-14";
  var K_CONS = "PALAS_CONSENTIMIENTOS_local";
  var sb = null, modo = "local", usuario = null, oyentes = [];

  function cargarScript(src) {
    return new Promise(function (ok, mal) {
      var s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = function () { mal(new Error("No cargó " + src)); };
      document.head.appendChild(s);
    });
  }
  function leerConsLocal() { try { return JSON.parse(localStorage.getItem(K_CONS)) || []; } catch (e) { return []; } }

  var C = { VERSION_AVISO: VERSION_AVISO };
  C.modo = function () { return modo; };
  C.usuario = function () { return usuario; };
  C.sb = function () { return sb; };
  C.alCambiar = function (f) { oyentes.push(f); };

  C.iniciar = async function () {
    var q = new URLSearchParams(location.search);
    if (q.get("local") === "1" || !CFG.supabaseUrl || !CFG.supabaseKey) { modo = "local"; return modo; }
    try {
      if (!G.supabase) await cargarScript(new URL("../vendor/supabase/supabase.min.js", AQUI).href);
      sb = G.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" } });
      var s = await sb.auth.getSession();
      usuario = s.data && s.data.session ? s.data.session.user : null;
      sb.auth.onAuthStateChange(function (_ev, ses) { usuario = ses ? ses.user : null; oyentes.forEach(function (f) { try { f(usuario); } catch (e) { } }); });
      modo = "supabase";
    } catch (e) { modo = "local"; sb = null; }
    return modo;
  };

  C.enviarEnlace = async function (correo) {
    if (!sb) throw new Error("Modo local: no hay cuenta en línea.");
    var url = location.origin + location.pathname;
    var r = await sb.auth.signInWithOtp({ email: correo, options: { emailRedirectTo: url, shouldCreateUser: true } });
    if (r.error) throw r.error;
    return true;
  };
  C.entrarGoogle = async function () {
    if (!sb) throw new Error("Modo local: no hay cuenta en línea.");
    var r = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
    if (r.error) throw r.error;
  };
  C.salir = async function () { if (sb) await sb.auth.signOut(); usuario = null; };

  C.miPerfil = async function () {
    if (!sb || !usuario) return null;
    var r = await sb.from("perfiles_usuario").select("id, rol, alias, organizacion_id").eq("id", usuario.id).maybeSingle();
    return r.data || null;
  };

  // ------------------------------------------------------------ consentimientos
  C.registrarConsentimiento = async function (tipo, aceptado, app) {
    var fila = { tipo: tipo, version: VERSION_AVISO, aceptado: !!aceptado, app: app || null, creado_en: new Date().toISOString() };
    var l = leerConsLocal(); l.push(fila); localStorage.setItem(K_CONS, JSON.stringify(l));
    if (sb && usuario) {
      var r = await sb.from("consentimientos").insert({ usuario_id: usuario.id, tipo: tipo, version: VERSION_AVISO, aceptado: !!aceptado, app: app || null });
      if (r.error) fila.error_nube = r.error.message;
    }
    return fila;
  };
  C.consentimiento = async function (tipo) {
    if (sb && usuario) {
      var r = await sb.from("consentimientos").select("aceptado, version").eq("usuario_id", usuario.id).eq("tipo", tipo).order("creado_en", { ascending: false }).limit(1);
      if (!r.error && r.data && r.data.length) return r.data[0].version === VERSION_AVISO ? r.data[0].aceptado : null;
    }
    var l = leerConsLocal().filter(function (c) { return c.tipo === tipo && c.version === VERSION_AVISO; });
    return l.length ? l[l.length - 1].aceptado : null;
  };

  // ------------------------------------------------------------ grabaciones de voz (IndexedDB local + Storage de PALAS)
  var dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise(function (ok, mal) {
      var r = indexedDB.open("PALAS_GRABACIONES", 1);
      r.onupgradeneeded = function () { r.result.createObjectStore("g", { keyPath: "id" }); };
      r.onsuccess = function () { ok(r.result); }; r.onerror = function () { mal(r.error); };
    });
    return dbp;
  }
  function tx(modoTx, f) {
    return db().then(function (d) { return new Promise(function (ok, mal) { var t = d.transaction("g", modoTx), s = t.objectStore("g"), q = f(s); t.oncomplete = function () { ok(q && q.result); }; t.onerror = function () { mal(t.error); }; }); });
  }
  function ext(mime) { return /wav/.test(mime) ? "wav" : (/mp4/.test(mime) ? "m4a" : (/ogg/.test(mime) ? "ogg" : "webm")); }
  function mimeBase(mime) { return (mime || "audio/webm").split(";")[0]; }

  /* Guarda las grabaciones de una sesión: siempre en IndexedDB de este teléfono; si hay cuenta y consentimiento, también en el bucket privado palas-audio. */
  C.guardarGrabaciones = async function (sesionId, audios, origen, items) {
    var ids = Object.keys(audios || {});
    if (!ids.length) return { local: 0, nube: 0, motivo: "sin grabaciones" };
    var permiso = await C.consentimiento("guardar_audio");
    if (permiso !== true) return { local: 0, nube: 0, motivo: "sin consentimiento para guardar audio" };
    var local = 0, nube = 0, errores = [];
    for (var i = 0; i < ids.length; i++) {
      var n = ids[i], blob = audios[n]; if (!blob) continue;
      var mime = blob.type || "audio/webm";
      var it = (items || []).filter(function (x) { return String(x.n) === String(n); })[0] || {};
      var reg = { id: sesionId + "_" + n, propietario: "PALAS", sesion_id: sesionId, reactivo: +n, item: it.item || null, origen: origen || "palas-lab", mime: mime, bytes: blob.size, blob: blob, creado_en: new Date().toISOString(), subido: false };
      try { await tx("readwrite", function (s) { return s.put(reg); }); local++; } catch (e) { errores.push("local: " + e.message); }
      if (sb && usuario) {
        var path = usuario.id + "/" + sesionId + "/" + String(n).padStart(3, "0") + "." + ext(mime);
        var up = await sb.storage.from("palas-audio").upload(path, blob, { contentType: mimeBase(mime), upsert: false });
        if (up.error && !/exists|Duplicate/i.test(up.error.message)) { errores.push("nube: " + up.error.message); continue; }
        var ins = await sb.from("grabaciones").upsert({ piloto_id: usuario.id, sesion_id: sesionId, origen: reg.origen, reactivo: +n, item: reg.item, storage_path: path, mime: mime, bytes: blob.size }, { onConflict: "storage_path" });
        if (ins.error) errores.push("registro: " + ins.error.message); else { nube++; reg.subido = true; try { await tx("readwrite", function (s) { return s.put(reg); }); } catch (e) { } }
      }
    }
    return { local: local, nube: nube, errores: errores };
  };
  C.grabacionLocal = async function (sesionId, n) {
    try { var r = await tx("readonly", function (s) { return s.get(sesionId + "_" + n); }); return r ? r.blob : null; } catch (e) { return null; }
  };
  C.listarGrabacionesLocales = async function () {
    try { var r = await tx("readonly", function (s) { return s.getAll(); }); return (r || []).map(function (x) { var c = Object.assign({}, x); delete c.blob; return c; }); } catch (e) { return []; }
  };

  // ------------------------------------------------------------ datos de sesión y perfil
  C.subirSesion = async function (sesion, perfil) {
    if (!sb || !usuario) return { ok: false, motivo: "sin cuenta" };
    var copia = JSON.parse(JSON.stringify(sesion)); delete copia.audios;
    var a = await sb.from("sesiones_lab").upsert({ id: sesion.id, piloto_id: usuario.id, datos: copia, demo: !!sesion.demo });
    if (a.error) return { ok: false, motivo: a.error.message };
    if (perfil) {
      var b = await sb.from("perfiles_oportunidad").upsert({ id: perfil.id, piloto_id: usuario.id, sesion_id: sesion.id, perfil: perfil });
      if (b.error) return { ok: false, motivo: b.error.message };
    }
    return { ok: true };
  };
  C.subirProgreso = async function (progreso) {
    if (!sb || !usuario || !progreso) return { ok: false, motivo: "sin cuenta" };
    var r = await sb.from("progresos_mayday").upsert({ id: progreso.id, piloto_id: usuario.id, progreso: progreso });
    return r.error ? { ok: false, motivo: r.error.message } : { ok: true };
  };
  C.maydayLeerPerfil = async function () {
    if (!sb || !usuario) return { error: "sin_cuenta" };
    var r = await sb.rpc("mayday_leer_perfil");
    return r.error ? { error: r.error.message } : r.data;
  };

  // ------------------------------------------------------------ verificación de identidad (una vez) para la constancia
  C.enviarIdentidad = async function (numeroLicencia, foto) {
    if (!sb || !usuario) throw new Error("Necesitas entrar con tu cuenta PALAS.");
    if ((await C.consentimiento("verificacion_identidad")) !== true) throw new Error("Falta aceptar el uso de la licencia y la foto para la constancia.");
    var path = null;
    if (foto) {
      var e = (foto.type.split("/")[1] || "jpg").replace("jpeg", "jpg");
      path = usuario.id + "/identidad." + e;
      var up = await sb.storage.from("palas-identidad").upload(path, foto, { contentType: foto.type, upsert: true });
      if (up.error) throw up.error;
    }
    var r = await sb.from("verificaciones_identidad").upsert({ usuario_id: usuario.id, numero_licencia: numeroLicencia, foto_path: path, estado: "pendiente" });
    if (r.error) throw r.error;
    return true;
  };
  C.estadoIdentidad = async function () {
    if (!sb || !usuario) return null;
    var r = await sb.from("verificaciones_identidad").select("estado, creado_en").eq("usuario_id", usuario.id).maybeSingle();
    return r.data || null;
  };

  G.PalasCuenta = C;
})(window);
