-- 0001_esquema_palas.sql — cuentas, roles, consentimientos, sesiones, perfiles, práctica, identidad y grabaciones.
-- DATOS PROPIEDAD DE PALAS. Una cuenta PALAS por persona; MAYDAY solo lee el perfil de áreas de oportunidad con consentimiento.
-- Aplicada al proyecto palas-prototipo (ref gksarnxwmsjdtgaezmla).

-- ---------------------------------------------------------------- roles
do $$ begin
  create type public.palas_rol as enum ('piloto', 'instructor', 'organizacion', 'admin');
exception when duplicate_object then null; end $$;

create table if not exists public.organizaciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  creado_por uuid references auth.users(id) on delete set null,
  creado_en timestamptz not null default now()
);

create table if not exists public.perfiles_usuario (
  id uuid primary key references auth.users(id) on delete cascade,
  rol public.palas_rol not null default 'piloto',
  alias text,
  organizacion_id uuid references public.organizaciones(id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

-- instructor ↔ piloto
create table if not exists public.asignaciones (
  instructor_id uuid not null references public.perfiles_usuario(id) on delete cascade,
  piloto_id uuid not null references public.perfiles_usuario(id) on delete cascade,
  creado_en timestamptz not null default now(),
  primary key (instructor_id, piloto_id)
);

-- ---------------------------------------------------------------- funciones de autorización (esquema privado, no expuesto)
create schema if not exists privado;
revoke all on schema privado from public, anon;

create or replace function privado.rol_actual() returns public.palas_rol
language sql stable security definer set search_path = '' as $$
  select rol from public.perfiles_usuario where id = (select auth.uid())
$$;

create or replace function privado.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select rol = 'admin' from public.perfiles_usuario where id = (select auth.uid())), false)
$$;

-- ¿puede el usuario actual ver los datos del piloto p?
create or replace function privado.puede_ver_piloto(p uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select p = (select auth.uid())
    or privado.es_admin()
    or exists (select 1 from public.asignaciones a where a.instructor_id = (select auth.uid()) and a.piloto_id = p
               and (select rol from public.perfiles_usuario where id = (select auth.uid())) = 'instructor')
    or exists (select 1 from public.perfiles_usuario yo join public.perfiles_usuario pil on pil.id = p
               where yo.id = (select auth.uid()) and yo.rol = 'organizacion'
                 and yo.organizacion_id is not null and pil.organizacion_id = yo.organizacion_id)
$$;

revoke all on function privado.rol_actual(), privado.es_admin(), privado.puede_ver_piloto(uuid) from public, anon;
grant usage on schema privado to authenticated;
grant execute on function privado.rol_actual(), privado.es_admin(), privado.puede_ver_piloto(uuid) to authenticated;

-- alta automática del perfil al crear la cuenta (siempre como piloto; el rol lo cambia solo un admin)
create or replace function privado.crear_perfil_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfiles_usuario (id, alias) values (new.id, nullif(split_part(coalesce(new.email, ''), '@', 1), ''))
  on conflict (id) do nothing;
  return new;
end $$;
revoke all on function privado.crear_perfil_usuario() from public, anon, authenticated;
drop trigger if exists palas_crear_perfil on auth.users;
create trigger palas_crear_perfil after insert on auth.users for each row execute function privado.crear_perfil_usuario();

-- nadie se sube el rol ni se cambia de organización por su cuenta
create or replace function privado.proteger_rol() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (new.rol is distinct from old.rol or new.organizacion_id is distinct from old.organizacion_id) and not privado.es_admin() then
    raise exception 'Solo un admin cambia el rol o la organización';
  end if;
  new.actualizado_en := now();
  return new;
end $$;
revoke all on function privado.proteger_rol() from public, anon, authenticated;
drop trigger if exists palas_proteger_rol on public.perfiles_usuario;
create trigger palas_proteger_rol before update on public.perfiles_usuario for each row execute function privado.proteger_rol();

-- ---------------------------------------------------------------- consentimientos (aviso de privacidad LFPDPPP, audio, compartir con MAYDAY, identidad)
create table if not exists public.consentimientos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references public.perfiles_usuario(id) on delete cascade,
  tipo text not null check (tipo in ('aviso_privacidad', 'guardar_audio', 'compartir_perfil_mayday', 'verificacion_identidad')),
  version text not null,
  aceptado boolean not null,
  app text check (app in ('palas-lab', 'mayday-app')),
  creado_en timestamptz not null default now()
);
create index if not exists consentimientos_usuario_tipo on public.consentimientos (usuario_id, tipo, creado_en desc);

-- ---------------------------------------------------------------- datos de desempeño
create table if not exists public.sesiones_lab (
  id text primary key,
  piloto_id uuid not null references public.perfiles_usuario(id) on delete cascade,
  datos jsonb not null,
  demo boolean not null default false,
  creado_en timestamptz not null default now()
);
create index if not exists sesiones_lab_piloto on public.sesiones_lab (piloto_id, creado_en desc);

create table if not exists public.perfiles_oportunidad (
  id text primary key,
  piloto_id uuid not null references public.perfiles_usuario(id) on delete cascade,
  sesion_id text references public.sesiones_lab(id) on delete set null,
  perfil jsonb not null,
  creado_en timestamptz not null default now()
);
create index if not exists perfiles_oportunidad_piloto on public.perfiles_oportunidad (piloto_id, creado_en desc);

create table if not exists public.progresos_mayday (
  id text primary key,
  piloto_id uuid not null references public.perfiles_usuario(id) on delete cascade,
  progreso jsonb not null,
  creado_en timestamptz not null default now()
);
create index if not exists progresos_mayday_piloto on public.progresos_mayday (piloto_id, creado_en desc);

-- registro de cada lectura del perfil por MAYDAY (trazabilidad del consentimiento)
create table if not exists public.accesos_mayday (
  id bigint generated always as identity primary key,
  piloto_id uuid not null references public.perfiles_usuario(id) on delete cascade,
  perfil_id text,
  creado_en timestamptz not null default now()
);

create or replace function privado.consentimiento_vigente(u uuid, t text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select c.aceptado from public.consentimientos c
                   where c.usuario_id = u and c.tipo = t order by c.creado_en desc limit 1), false)
$$;

-- ---------------------------------------------------------------- verificación de identidad (una vez) para la constancia
revoke all on function privado.consentimiento_vigente(uuid, text) from public, anon;
grant execute on function privado.consentimiento_vigente(uuid, text) to authenticated;

create table if not exists public.verificaciones_identidad (
  usuario_id uuid primary key references public.perfiles_usuario(id) on delete cascade,
  numero_licencia text not null,
  foto_path text,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'rechazada')),
  revisado_por uuid references public.perfiles_usuario(id) on delete set null,
  revisado_en timestamptz,
  nota text,
  creado_en timestamptz not null default now()
);

-- ---------------------------------------------------------------- grabaciones de voz (para analizar trabas y pausas)
create table if not exists public.grabaciones (
  id uuid primary key default gen_random_uuid(),
  piloto_id uuid not null references public.perfiles_usuario(id) on delete cascade,
  sesion_id text,
  origen text not null default 'palas-lab' check (origen in ('palas-lab', 'mayday-app')),
  reactivo int,
  item text,
  storage_path text not null unique,
  mime text,
  bytes bigint,
  duracion_ms int,
  creado_en timestamptz not null default now()
);
create index if not exists grabaciones_piloto on public.grabaciones (piloto_id, creado_en desc);

-- ---------------------------------------------------------------- RLS
alter table public.organizaciones enable row level security;
alter table public.perfiles_usuario enable row level security;
alter table public.asignaciones enable row level security;
alter table public.consentimientos enable row level security;
alter table public.sesiones_lab enable row level security;
alter table public.perfiles_oportunidad enable row level security;
alter table public.progresos_mayday enable row level security;
alter table public.accesos_mayday enable row level security;
alter table public.verificaciones_identidad enable row level security;
alter table public.grabaciones enable row level security;

-- perfiles_usuario
create policy perfiles_ver on public.perfiles_usuario for select to authenticated
  using (privado.puede_ver_piloto(id) or id = (select auth.uid()));
create policy perfiles_editar_propio on public.perfiles_usuario for update to authenticated
  using (id = (select auth.uid()) or privado.es_admin())
  with check (id = (select auth.uid()) or privado.es_admin());

-- organizaciones
create policy org_ver on public.organizaciones for select to authenticated
  using (privado.es_admin() or id = (select organizacion_id from public.perfiles_usuario where id = (select auth.uid())));
create policy org_admin on public.organizaciones for all to authenticated
  using (privado.es_admin()) with check (privado.es_admin());

-- asignaciones
create policy asig_ver on public.asignaciones for select to authenticated
  using (instructor_id = (select auth.uid()) or privado.es_admin() or privado.rol_actual() = 'organizacion');
create policy asig_admin on public.asignaciones for all to authenticated
  using (privado.es_admin()) with check (privado.es_admin());

-- consentimientos: cada quien registra y lee los suyos; admin lee todos. No se editan ni borran (historial).
create policy cons_ver on public.consentimientos for select to authenticated
  using (usuario_id = (select auth.uid()) or privado.es_admin());
create policy cons_crear on public.consentimientos for insert to authenticated
  with check (usuario_id = (select auth.uid()));

-- sesiones, perfiles, práctica
create policy ses_ver on public.sesiones_lab for select to authenticated using (privado.puede_ver_piloto(piloto_id));
create policy ses_crear on public.sesiones_lab for insert to authenticated with check (piloto_id = (select auth.uid()));
create policy ses_actualizar on public.sesiones_lab for update to authenticated
  using (piloto_id = (select auth.uid())) with check (piloto_id = (select auth.uid()));

create policy perf_ver on public.perfiles_oportunidad for select to authenticated using (privado.puede_ver_piloto(piloto_id));
create policy perf_crear on public.perfiles_oportunidad for insert to authenticated with check (piloto_id = (select auth.uid()));

create policy prog_ver on public.progresos_mayday for select to authenticated using (privado.puede_ver_piloto(piloto_id));
create policy prog_crear on public.progresos_mayday for insert to authenticated with check (piloto_id = (select auth.uid()));

create policy acc_ver on public.accesos_mayday for select to authenticated using (piloto_id = (select auth.uid()) or privado.es_admin());

-- identidad: el piloto crea/actualiza la suya mientras esté pendiente; admin revisa
create policy ident_ver on public.verificaciones_identidad for select to authenticated
  using (usuario_id = (select auth.uid()) or privado.es_admin());
create policy ident_crear on public.verificaciones_identidad for insert to authenticated
  with check (usuario_id = (select auth.uid()) and estado = 'pendiente'
              and privado.consentimiento_vigente((select auth.uid()), 'verificacion_identidad'));
create policy ident_reeditar on public.verificaciones_identidad for update to authenticated
  using (usuario_id = (select auth.uid()) and estado <> 'aprobada')
  with check (usuario_id = (select auth.uid()) and estado = 'pendiente');
create policy ident_admin on public.verificaciones_identidad for update to authenticated
  using (privado.es_admin()) with check (privado.es_admin());

-- grabaciones
create policy grab_ver on public.grabaciones for select to authenticated using (privado.puede_ver_piloto(piloto_id));
create policy grab_crear on public.grabaciones for insert to authenticated
  with check (piloto_id = (select auth.uid())
              and storage_path like (select auth.uid())::text || '/%'
              and privado.consentimiento_vigente((select auth.uid()), 'guardar_audio'));
create policy grab_borrar on public.grabaciones for delete to authenticated
  using (piloto_id = (select auth.uid()) or privado.es_admin());

-- ---------------------------------------------------------------- MAYDAY: solo el último perfil de áreas de oportunidad, y solo con consentimiento
create or replace function public.mayday_leer_perfil() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u uuid := (select auth.uid()); r jsonb; pid text;
begin
  if u is null then raise exception 'Sin sesión'; end if;
  if not privado.consentimiento_vigente(u, 'compartir_perfil_mayday') then
    return jsonb_build_object('error', 'sin_consentimiento');
  end if;
  select p.perfil, p.id into r, pid from public.perfiles_oportunidad p
    where p.piloto_id = u order by p.creado_en desc limit 1;
  if r is null then return jsonb_build_object('error', 'sin_perfil'); end if;
  insert into public.accesos_mayday (piloto_id, perfil_id) values (u, pid);
  -- se entrega solo lo que MAYDAY necesita para armar la práctica
  return jsonb_build_object(
    'contrato', r->'contrato', 'id', r->'id', 'fecha', r->'fecha', 'demo', r->'demo',
    'piloto', r->'piloto', 'areas_de_oportunidad', r->'areas_de_oportunidad',
    'recomendacion_mayday', r->'recomendacion_mayday', 'estimulos', r->'estimulos',
    'habilidades', r->'habilidades', 'categorias', r->'categorias');
end $$;
revoke all on function public.mayday_leer_perfil() from public, anon;
grant execute on function public.mayday_leer_perfil() to authenticated;

-- ---------------------------------------------------------------- permisos de tabla (Data API)
grant select, update on public.perfiles_usuario to authenticated;
grant select on public.organizaciones, public.asignaciones to authenticated;
grant select, insert on public.consentimientos, public.perfiles_oportunidad, public.progresos_mayday to authenticated;
grant select, insert, update on public.sesiones_lab to authenticated;
grant select on public.accesos_mayday to authenticated;
grant select, insert, update on public.verificaciones_identidad to authenticated;
grant select, insert, delete on public.grabaciones to authenticated;
