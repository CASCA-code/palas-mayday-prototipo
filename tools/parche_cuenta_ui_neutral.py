p='/workspace/mayday/prototipo/compartido/cuenta-ui.js'; s=open(p).read()
old_aviso_start = s.index("  var AVISO = ")
old_aviso_end = s.index("\n", old_aviso_start)
aviso_lab = s[old_aviso_start:old_aviso_end].replace("  var AVISO = ", "  var AVISO_LAB = ", 1)
aviso_app = """  /* En el teléfono solo se habla de "tu cuenta": la separación interna entre laboratorio y app de práctica no se muestra. */
  var AVISO_APP = '<details class="aviso"><summary>Aviso de privacidad (resumen)</summary>' +
    '<p><b>Responsable:</b> el equipo que opera este servicio de evaluación y práctica de inglés de radio.</p>' +
    '<p><b>Qué datos:</b> tu correo para entrar; alias; tus respuestas de voz y sus grabaciones; transcripciones y métricas de idioma; tus resultados de la evaluación; y, solo si pides la constancia, tu número de licencia y una foto.</p>' +
    '<p><b>Para qué:</b> encontrar tus áreas de oportunidad en inglés de radio, armar tu práctica diaria y, si la pides, emitir una constancia. Las grabaciones se guardan porque la transcripción no es exacta y hacen falta para revisar titubeos y pausas.</p>' +
    '<p><b>Datos sensibles:</b> la voz y la foto se tratan solo con tu consentimiento expreso.</p>' +
    '<p><b>Con quién se comparten:</b> no se venden ni se usan para publicidad. Tus áreas de oportunidad solo se usan para armar tu práctica si lo autorizas.</p>' +
    '<p><b>Tus derechos (ARCO):</b> puedes pedir acceso, rectificación, cancelación u oposición, y retirar tu consentimiento, escribiendo al responsable. Puedes borrar tus grabaciones cuando quieras.</p>' +
    '<p class="nota">Versión ' + esc(C.VERSION_AVISO) + '. Prototipo: falta agregar el domicilio del responsable y el contacto para derechos ARCO antes de usarlo con pilotos reales (requisitos de la LFPDPPP).</p></details>';
  function aviso(app) { return app === "mayday-app" ? AVISO_APP : AVISO_LAB; }"""
s = s[:old_aviso_start] + aviso_lab + "\n" + aviso_app + s[old_aviso_end:]
reps = [
 ('var h = \'<div class="cuenta-caja"><b>Cuenta PALAS</b>\';', 'var h = \'<div class="cuenta-caja"><b>\' + (app === "mayday-app" ? "Tu cuenta" : "Cuenta PALAS") + \'</b>\';'),
 ('"Entra con tu cuenta PALAS para traer tu perfil de áreas de oportunidad."', '"Entra con tu cuenta para cargar tus áreas de oportunidad."'),
 ("""(app === "mayday-app" ? '<p class="nota">Entrar con tu cuenta PALAS</p>' : "");""", '"";'),
 ("AVISO +\n", "aviso(app) +\n"),
 ('acepto que PALAS trate mis datos', 'acepto que \' + (app === "mayday-app" ? "el responsable" : "PALAS") + \' trate mis datos'),
 ('Acepto que PALAS guarde', 'Acepto que \' + (app === "mayday-app" ? "" : "PALAS ") + \'se guarde'),
]
for a,b in reps:
    assert a in s, a
    s = s.replace(a,b)
s = s.replace("avisoHTML: AVISO", "avisoHTML: AVISO_LAB")
open(p,'w').write(s); print("ok")
