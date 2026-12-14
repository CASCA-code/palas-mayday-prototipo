/* cuenta-ui.js — pantallas comunes: aviso de privacidad (LFPDPPP) y consentimiento, cuenta, verificación de identidad.
   Se monta en cualquier elemento con id="cuenta-slot". Textos en español.
   En la app del teléfono (mayday-app) los textos dicen solo "tu cuenta": la separación interna entre laboratorio y app de práctica no se muestra. */
(function (G) {
  "use strict";
  var C = G.PalasCuenta;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var PIE = '<p class="nota">Versión ' + esc(C.VERSION_AVISO) + '. Prototipo: falta agregar el domicilio del responsable y el contacto para derechos ARCO antes de usarlo con pilotos reales (requisitos de la LFPDPPP).</p></details>';

  var AVISO_LAB = '<details class="aviso"><summary>Aviso de privacidad (resumen)</summary>' +
    '<p><b>Responsable:</b> PALAS (laboratorio de Nico y Jorge del Carpio). PALAS es dueño de los datos que se generan aquí.</p>' +
    '<p><b>Qué datos:</b> tu correo para entrar; alias; tus respuestas de voz y sus grabaciones; transcripciones y métricas de idioma; si conectas un sensor, tu señal de sudoración (EDA); y, solo si pides la constancia, tu número de licencia y una foto.</p>' +
    '<p><b>Para qué:</b> medir tus áreas de oportunidad en inglés de radio bajo presión, armar tu práctica en MAYDAY y, si la pides, emitir una constancia. Las grabaciones se guardan porque la transcripción no es exacta y hacen falta para revisar titubeos y pausas.</p>' +
    '<p><b>Datos sensibles:</b> la voz, la foto y la señal fisiológica se tratan solo con tu consentimiento expreso.</p>' +
    '<p><b>Con quién se comparten:</b> MAYDAY recibe únicamente tu perfil de áreas de oportunidad, y solo si lo autorizas. No se venden ni se usan para publicidad.</p>' +
    '<p><b>Tus derechos (ARCO):</b> puedes pedir acceso, rectificación, cancelación u oposición, y retirar tu consentimiento, escribiendo a PALAS. Puedes borrar tus grabaciones cuando quieras.</p>' + PIE;

  var AVISO_APP = '<details class="aviso"><summary>Aviso de privacidad (resumen)</summary>' +
    '<p><b>Responsable:</b> el equipo que opera este servicio de evaluación y práctica de inglés de radio.</p>' +
    '<p><b>Qué datos:</b> tu correo para entrar; alias; tus respuestas de voz y sus grabaciones; transcripciones y métricas de idioma; tus resultados de la evaluación; y, solo si pides la constancia, tu número de licencia y una foto.</p>' +
    '<p><b>Para qué:</b> encontrar tus áreas de oportunidad en inglés de radio, armar tu práctica diaria y, si la pides, emitir una constancia. Las grabaciones se guardan porque la transcripción no es exacta y hacen falta para revisar titubeos y pausas.</p>' +
    '<p><b>Datos sensibles:</b> la voz y la foto se tratan solo con tu consentimiento expreso.</p>' +
    '<p><b>Con quién se comparten:</b> no se venden ni se usan para publicidad. Tus áreas de oportunidad solo se usan para armar tu práctica si lo autorizas.</p>' +
    '<p><b>Tus derechos (ARCO):</b> puedes pedir acceso, rectificación, cancelación u oposición, y retirar tu consentimiento, escribiendo al responsable. Puedes borrar tus grabaciones cuando quieras.</p>' + PIE;

  function aviso(app) { return app === "mayday-app" ? AVISO_APP : AVISO_LAB; }

  function pintarCuenta(el, app, alListo) {
    var m = C.modo(), u = C.usuario(), tel = app === "mayday-app";
    var h = '<div class="cuenta-caja"><b>' + (tel ? "Tu cuenta" : "Cuenta PALAS") + '</b>';
    if (m === "local") h += '<p class="nota">Modo local: no hay conexión con la cuenta en línea. Todo se queda en este teléfono.</p>';
    else if (u) h += '<p class="nota">Entraste como ' + esc(u.email || "tu cuenta") + '.</p><button type="button" class="sec mini" data-salir>Salir</button>';
    else h += '<p class="nota">' + (tel ? "Entra con tu cuenta para cargar tus áreas de oportunidad." : "Entra para guardar tus sesiones y grabaciones en tu cuenta PALAS.") + '</p>' +
      '<div class="campo"><label>Correo</label><input type="email" data-correo autocomplete="email" placeholder="tu@correo.com"></div>' +
      '<button type="button" class="sec" data-enlace>Mandarme un enlace para entrar</button>' +
      '<button type="button" class="sec" data-google>Entrar con Google</button>';
    h += '<p class="msg" data-msg role="status"></p></div>';
    el.innerHTML = h;
    var msg = function (t) { el.querySelector("[data-msg]").textContent = t; };
    var be = el.querySelector("[data-enlace]");
    if (be) be.onclick = function () { var c = el.querySelector("[data-correo]").value.trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c)) { msg("Escribe un correo válido."); return; } C.enviarEnlace(c).then(function () { msg("Listo. Abre el enlace que te llegó al correo en este mismo teléfono."); }).catch(function (e) { msg("No se pudo mandar: " + e.message); }); };
    var bg = el.querySelector("[data-google]");
    if (bg) bg.onclick = function () { C.entrarGoogle().catch(function (e) { msg("Google no está disponible: " + e.message); }); };
    var bs = el.querySelector("[data-salir]");
    if (bs) bs.onclick = function () { C.salir().then(function () { pintarCuenta(el, app, alListo); if (alListo) alListo(); }); };
  }

  /* Consentimiento al inicio. Devuelve promesa con {aviso, audio}. */
  async function pedirConsentimiento(app) {
    var ya = await C.consentimiento("aviso_privacidad");
    if (ya === true) return { aviso: true, audio: (await C.consentimiento("guardar_audio")) === true };
    var tel = app === "mayday-app";
    return new Promise(function (ok) {
      var d = document.createElement("div"); d.className = "velo";
      d.innerHTML = '<div class="hoja" role="dialog" aria-modal="true" aria-labelledby="av-t"><h2 id="av-t">Antes de empezar</h2>' + aviso(app) +
        '<label class="chk"><input type="checkbox" data-aviso> Leí el aviso de privacidad y acepto que ' + (tel ? "el responsable" : "PALAS") + ' trate mis datos para esta evaluación y mi práctica.</label>' +
        '<label class="chk"><input type="checkbox" data-audio> Acepto que ' + (tel ? "" : "PALAS ") + 'se guarden las grabaciones de mi voz para revisar titubeos y pausas. (Opcional: sin esto, la sesión funciona igual pero no se guarda el audio.)</label>' +
        '<button type="button" class="pri" data-ok disabled>Continuar</button><p class="msg" data-msg></p></div>';
      document.body.appendChild(d);
      var ca = d.querySelector("[data-aviso]"), cu = d.querySelector("[data-audio]"), b = d.querySelector("[data-ok]");
      ca.onchange = function () { b.disabled = !ca.checked; };
      b.onclick = async function () {
        b.disabled = true;
        await C.registrarConsentimiento("aviso_privacidad", true, app);
        await C.registrarConsentimiento("guardar_audio", cu.checked, app);
        d.remove(); ok({ aviso: true, audio: cu.checked });
      };
    });
  }

  function montar(app, alListo) {
    var slot = document.getElementById("cuenta-slot"); if (!slot) return;
    pintarCuenta(slot, app, alListo);
    C.alCambiar(function () { pintarCuenta(slot, app, alListo); if (alListo) alListo(); });
  }

  G.PalasCuentaUI = { montar: montar, pedirConsentimiento: pedirConsentimiento, avisoHTML: AVISO_LAB };
})(window);
