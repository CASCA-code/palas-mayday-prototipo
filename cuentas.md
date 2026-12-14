# Cuentas (Supabase): estado y prueba de punta a punta

Fecha: 2026-12-14 (hora de Monterrey).

## Proyecto

- Proyecto **palas-prototipo**, ref **gksarnxwmsjdtgaezmla**, organización gfynbbrpkcvbnccvajnk, región us-east-1.
- Costo al crearlo: **$0 al mes** (get_cost / confirm_cost del conector).
- URL: https://gksarnxwmsjdtgaezmla.supabase.co. El sitio solo lleva la llave publicable (compartido/palas-config.js). La llave de servicio no está en el repo.
- El proyecto «JALE» (qwabqqgpvsggbhyjzdej, inactivo) no se tocó.

## Qué se probó en el sitio publicado (tools/probar_cuenta_vivo.py, tools/probar_rls_vivo.py)

Con un usuario de prueba (piloto.prueba@palas-prueba.invalid, dominio que no existe, creado con SQL y contraseña):

| Paso | Resultado |
|---|---|
| Entrar (token de Auth) | 200, sesión iniciada en el lab y en la app |
| Perfil creado por el trigger al dar de alta | rol piloto |
| Consentimientos (aviso, audio, compartir perfil, identidad) | 4 filas |
| Sesión del lab de 3 min | 1 fila en sesiones_lab, 1 en perfiles_oportunidad |
| Grabaciones | 14 audios subidos a palas-audio/<uid>/<sesión>/ y 14 filas en grabaciones |
| Verificación de identidad | foto en palas-identidad/<uid>/ y 1 fila pendiente |
| App: traer áreas de oportunidad (rpc mayday_leer_perfil) | 200, perfil cargado; 1 acceso registrado en accesos_mayday |
| App: sesión terminada | 1 fila en progresos_mayday |

RLS, con un segundo usuario de prueba: ve 0 filas de los datos del primero en todas las tablas, no puede listar ni bajar sus audios, la rpc le responde «sin_consentimiento» y no puede subirse a admin («Solo un admin cambia el rol o la organización»). El segundo usuario se borró después.

## Lo que falta para el enlace mágico real (no se puede desde aquí)

1. **URLs de redirección.** El conector de Supabase no tiene herramienta para la configuración de Auth (eso está en la Management API y en el panel). Hay que poner en el panel, Authentication → URL Configuration:
   - Site URL: https://casca-code.github.io/palas-mayday-prototipo/mayday-app/
   - Redirect URLs: https://casca-code.github.io/palas-mayday-prototipo/** 
   Sin esto, el enlace del correo regresa a http://localhost:3000.
2. **Correo.** El correo integrado de Supabase solo manda a direcciones del equipo del proyecto y con un límite bajo por hora. Para 20 pilotos hace falta un SMTP propio (Resend, Brevo, SES…), en Authentication → Emails → SMTP.
3. **Bandeja para probar.** La bandeja de correo del agente está apagada, así que no se probó el clic en un correo real. La petición de enlace sí llega a Supabase (a una dirección .invalid responde 400 «Email address is invalid», como se espera).
4. **Google.** Necesita un Client ID y un secreto de OAuth de Google Cloud de Nico, cargados en Authentication → Providers → Google. No se hizo.

El código ya manda emailRedirectTo con la página actual y usa PKCE, así que funciona en cuanto se haga el paso 1 y 2.

## Usuario de prueba

piloto.prueba@palas-prueba.invalid sigue en el proyecto con datos de prueba (1 sesión, 14 audios, 1 identidad). Se puede borrar con: delete from auth.users where email like '%@palas-prueba.invalid'; (y sus archivos en Storage).
