-- 0002_almacenamiento.sql — buckets privados de PALAS: grabaciones de voz y fotos de verificación de identidad.
-- Ruta: <uid>/<sesion>/<archivo>. Cada piloto escribe y lee solo su carpeta; instructor/organización/admin leen según privado.puede_ver_piloto.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('palas-audio', 'palas-audio', false, 26214400,
        array['audio/webm','audio/webm;codecs=opus','audio/ogg','audio/ogg;codecs=opus','audio/mp4','audio/mpeg','audio/wav','audio/x-wav'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('palas-identidad', 'palas-identidad', false, 10485760, array['image/jpeg','image/png','image/webp','image/heic'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- audio: subir solo a la propia carpeta y solo con consentimiento de guardar audio
create policy palas_audio_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'palas-audio'
              and (storage.foldername(name))[1] = (select auth.uid())::text
              and privado.consentimiento_vigente((select auth.uid()), 'guardar_audio'));

create policy palas_audio_leer on storage.objects for select to authenticated
  using (bucket_id = 'palas-audio'
         and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
         and privado.puede_ver_piloto(((storage.foldername(name))[1])::uuid));

create policy palas_audio_borrar on storage.objects for delete to authenticated
  using (bucket_id = 'palas-audio'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or privado.es_admin()));

-- identidad: el piloto sube su foto; solo él y admin la ven
create policy palas_identidad_subir on storage.objects for insert to authenticated
  with check (bucket_id = 'palas-identidad'
              and (storage.foldername(name))[1] = (select auth.uid())::text
              and privado.consentimiento_vigente((select auth.uid()), 'verificacion_identidad'));
create policy palas_identidad_actualizar on storage.objects for update to authenticated
  using (bucket_id = 'palas-identidad' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'palas-identidad' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy palas_identidad_leer on storage.objects for select to authenticated
  using (bucket_id = 'palas-identidad'
         and ((storage.foldername(name))[1] = (select auth.uid())::text or privado.es_admin()));
