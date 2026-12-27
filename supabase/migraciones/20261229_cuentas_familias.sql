-- ============================================================================
-- Migración 29/12/2026: cuentas de las familias (app de madres, etapa M1).
--
-- La base de la tercera puerta (familia/), con el mismo patrón que las niñeras (20261026_cuentas_ninieras): entran con
-- su celular y una contraseña, desde un link que genera una admin. Suma:
--   - familia_cuentas: los adultos de una familia que pueden entrar (madre, padre, abuela), cada uno con su ingreso;
--   - familia_invitaciones: los links, que vencen a los 7 días y sirven una vez;
--   - familia_actual(): la familia de la sesión. Todo lo que lea o escriba una madre va a pasar por funciones que
--     arrancan de acá, y nunca reciben el id de la familia desde el celular;
--   - familia_activar_app() y crear_invitacion_familia().
--
-- Las políticas de las tablas que ya existen NO cambian: una madre con sesión lee 0 filas de familias, sittings, niñeras
-- y lo demás. Todavía no se puede crear ninguna cuenta: la función del servidor que abre el link viene en otra entrega.
--
-- Compatible con la app publicada, que no usa nada de esto. No toca filas: no hace falta respaldo. Se deshace con
-- 20261229_cuentas_familias_DESHACER.sql.
-- ============================================================================
begin;

-- ---- Cuentas de las familias (27/12/2026, 20261229_cuentas_familias) ----
-- Los adultos de una familia que pueden entrar a su app. Varios por familia; un celular está en una sola. Se dan de baja
-- con activa = false, sin borrar; borrar la fila (o la familia) borra también la cuenta.
create table public.familia_cuentas (
  id uuid default gen_random_uuid() not null,
  familia_id uuid not null,
  nombre text not null,
  -- Ya normalizado (normalizar_celular / normalizarCelular): es con lo que entra.
  celular text not null,
  -- La cuenta de Auth. Vacía hasta que abre el link; la vincula solo el servidor.
  user_id uuid,
  activa boolean default true not null,
  creada_en timestamp with time zone default now() not null,
  app_activada_en timestamp with time zone,
  constraint familia_cuentas_pkey PRIMARY KEY (id),
  constraint familia_cuentas_celular_key UNIQUE (celular),
  constraint familia_cuentas_user_id_key UNIQUE (user_id),
  constraint familia_cuentas_familia_id_fkey FOREIGN KEY (familia_id) REFERENCES public.familias(id) ON DELETE CASCADE,
  constraint familia_cuentas_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL,
  constraint familia_cuentas_nombre_check CHECK (btrim(nombre) <> '' and length(nombre) <= 80),
  constraint familia_cuentas_celular_check CHECK (celular ~ '^5989[0-9]{7}$')
);
create index familia_cuentas_familia_id_idx on public.familia_cuentas using btree (familia_id);
alter table public.familia_cuentas enable row level security;
create policy familia_cuentas_admins on public.familia_cuentas for all to authenticated
  using ((select public.es_usuaria_autorizada())) with check ((select public.es_usuaria_autorizada()));
-- Por columna: ni una admin puede vincular una cuenta a mano ni pasar un adulto (con su sesión abierta) a otra familia.
revoke all on public.familia_cuentas from anon, authenticated;
grant select, delete, insert (familia_id, nombre, celular), update (nombre, celular, activa) on public.familia_cuentas to authenticated;

-- Links de invitación y de cambio de contraseña, uno vigente por adulto. Los crea crear_invitacion_familia.
create table public.familia_invitaciones (
  id uuid default gen_random_uuid() not null,
  cuenta_id uuid not null,
  token text not null,
  creada_por text,
  creada_en timestamp with time zone default now() not null,
  vence_en timestamp with time zone not null,
  usada_en timestamp with time zone,
  reemplazada_en timestamp with time zone,
  constraint familia_invitaciones_pkey PRIMARY KEY (id),
  constraint familia_invitaciones_token_key UNIQUE (token),
  constraint familia_invitaciones_cuenta_id_fkey FOREIGN KEY (cuenta_id) REFERENCES public.familia_cuentas(id) ON DELETE CASCADE
);
create index familia_invitaciones_cuenta_id_idx on public.familia_invitaciones using btree (cuenta_id);
alter table public.familia_invitaciones enable row level security;
create policy familia_invitaciones_admins_leer on public.familia_invitaciones for select to authenticated
  using ((select public.es_usuaria_autorizada()));
revoke all on public.familia_invitaciones from anon, authenticated;
grant select on public.familia_invitaciones to authenticated;

-- Mail sintético de la cuenta de una familia; null si el celular no normaliza. Otro dominio que el de las niñeras: una
-- niñera que además es madre entra a cada app con una cuenta distinta, con el mismo celular.
create or replace function public.mail_sintetico_familia(p_celular text)
returns text
language sql
immutable
set search_path to ''
as $function$
  select public.normalizar_celular(p_celular) || '@familias.parentsbreak.invalid'
$function$;

-- El adulto de la sesión, o null (sin sesión, sin ficha o dado de baja). Una cuenta tiene un solo rol: si por error
-- quedara vinculada también a una niñera o a una admin, aunque estén de baja, no entra como familia.
create or replace function public.familia_cuenta_actual()
returns uuid
language sql
stable
security definer
set search_path to 'public'
as $function$
  select c.id from public.familia_cuentas c
   where c.user_id = auth.uid() and c.activa
     and not exists (select 1 from public.ninieras n where n.user_id = c.user_id)
     and not exists (select 1 from public.usuarias_autorizadas a where a.user_id = c.user_id)
$function$;
revoke execute on function public.familia_cuenta_actual() from public, anon;
grant execute on function public.familia_cuenta_actual() to authenticated;

-- La familia de la sesión, o null. Es el punto de partida de toda función de la app de madres.
create or replace function public.familia_actual()
returns uuid
language sql
stable
security definer
set search_path to 'public'
as $function$
  select c.familia_id from public.familia_cuentas c where c.id = (select public.familia_cuenta_actual())
$function$;
revoke execute on function public.familia_actual() from public, anon;
grant execute on function public.familia_actual() to authenticated;

-- Primer ingreso: anota la fecha una sola vez y la devuelve; null si la sesión no es de una familia.
create or replace function public.familia_activar_app()
returns timestamp with time zone
language plpgsql
volatile
security definer
set search_path to 'public'
as $function$
declare
  v_id uuid := public.familia_cuenta_actual();
begin
  update public.familia_cuentas set app_activada_en = now() where id = v_id and app_activada_en is null;
  return (select app_activada_en from public.familia_cuentas where id = v_id);
end
$function$;
revoke execute on function public.familia_activar_app() from public, anon;
grant execute on function public.familia_activar_app() to authenticated;

-- Link de invitación (o de cambio de contraseña, si ya tiene cuenta) para un adulto de una familia. Lo pide una admin.
-- Un link nuevo invalida el anterior. Token: 64 hex al azar, como crear_invitacion_ninera.
create or replace function public.crear_invitacion_familia(p_cuenta_id uuid)
returns table (token text, vence_en timestamp with time zone, es_reset boolean)
language plpgsql
volatile
security definer
set search_path to 'public'
as $function$
declare
  v_cuenta public.familia_cuentas;
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_vence timestamp with time zone := now() + interval '7 days';
begin
  if not coalesce((select public.es_usuaria_autorizada()), false) then
    raise exception 'no_autorizada';
  end if;
  -- for update: si dos admins generan el link a la vez, la segunda espera y reemplaza el de la primera.
  select * into v_cuenta from public.familia_cuentas c where c.id = p_cuenta_id for update;
  if not found then
    raise exception 'cuenta_no_encontrada';
  end if;
  if not v_cuenta.activa then
    raise exception 'cuenta_inactiva';
  end if;
  update public.familia_invitaciones i set reemplazada_en = now()
   where i.cuenta_id = p_cuenta_id and i.usada_en is null and i.reemplazada_en is null;
  insert into public.familia_invitaciones (cuenta_id, token, creada_por, vence_en)
  values (p_cuenta_id, v_token, coalesce(auth.email(), auth.uid()::text), v_vence);
  return query select v_token, v_vence, v_cuenta.user_id is not null;
end
$function$;
revoke execute on function public.crear_invitacion_familia(uuid) from public, anon;
grant execute on function public.crear_invitacion_familia(uuid) to authenticated;

-- Si se corrige el celular o se da de baja, el link que ya salió deja de servir: pudo irle a otra persona, y detrás hay
-- datos de chicos. Si con el celular equivocado ya se había creado la cuenta, se desvincula (y se borra, abajo): con el
-- número corregido se manda un link nuevo.
create or replace function public.familia_cuentas_cortar_acceso()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  update public.familia_invitaciones i set reemplazada_en = now()
   where i.cuenta_id = new.id and i.usada_en is null and i.reemplazada_en is null;
  if old.celular <> new.celular then
    update public.familia_cuentas c set user_id = null, app_activada_en = null where c.id = new.id and c.user_id is not null;
  end if;
  return null;
end
$function$;
revoke execute on function public.familia_cuentas_cortar_acceso() from public, anon, authenticated;
create trigger familia_cuentas_cortar_acceso after update on public.familia_cuentas
  for each row when (old.celular <> new.celular or (old.activa and not new.activa))
  execute function public.familia_cuentas_cortar_acceso();

-- Al borrar un adulto (o su familia), o al desvincularlo, se va también su cuenta de Auth, con sus sesiones y avisos. Nunca
-- la de una admin o una niñera que estuviera vinculada por error.
create or replace function public.familia_cuentas_borrar_cuenta()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  delete from auth.users u
   where u.id = old.user_id
     and not exists (select 1 from public.usuarias_autorizadas a where a.user_id = u.id)
     and not exists (select 1 from public.ninieras n where n.user_id = u.id);
  return null;
end
$function$;
revoke execute on function public.familia_cuentas_borrar_cuenta() from public, anon, authenticated;
create trigger familia_cuentas_borrar_cuenta after delete on public.familia_cuentas
  for each row when (old.user_id is not null) execute function public.familia_cuentas_borrar_cuenta();
create trigger familia_cuentas_desvincular after update on public.familia_cuentas
  for each row when (old.user_id is not null and new.user_id is null) execute function public.familia_cuentas_borrar_cuenta();

commit;
