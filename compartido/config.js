/* config.js — conexión al proyecto Supabase (mismo contenido que palas-config.js, que usa el laboratorio).
   Solo la llave publicable (pública por diseño; la seguridad la dan las políticas RLS).
   La llave secreta / service_role NUNCA va aquí ni en el repo. */
window.PALAS_CONFIG = {
  supabaseUrl: "https://gksarnxwmsjdtgaezmla.supabase.co",
  supabaseKey: "sb_publishable_EgEAZXWmZdNg9dohcwnNVA_NokiI0ej",
  versionAviso: "2026-12-14"
};
