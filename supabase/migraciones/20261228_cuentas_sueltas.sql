-- ============================================================================
-- Migración 28/12/2026: cuentas de niñeras que quedan sueltas.
--
-- Suma dos funciones que usa la Edge Function ninera-cuenta (liberar_mail_ninera y soltar_invitacion_ninera, solo con
-- la clave de servicio) y un trigger: eliminar una niñera borra también su cuenta. No cambia tablas ni filas: no hace
-- falta respaldo. Anda con la app y la función publicadas hoy, que no las llaman.
--
-- Orden: esta migración, después el PR (la app) y al final publicar ninera-cuenta. Publicar la función sin la
-- migración deja usado el link de la niñera si algo falla. Para deshacer, primero volver a publicar la versión de antes de
-- ninera-cuenta y recién ahí 20261228_cuentas_sueltas_DESHACER.sql.
-- ============================================================================
begin;

-- Cuentas de niñeras sin ficha (27/12/2026). La cuenta de Auth vive aparte de la ficha: si un alta se corta entre
-- crear la cuenta y vincularla, o se elimina la niñera, queda ocupando su celular y nadie más puede usarlo.

-- Deja libre el mail de una niñera: si lo ocupa una cuenta suelta (sin ficha y sin acceso de admin), la borra. Devuelve
-- si quedó libre; la propia cuenta de la niñera (p_cuenta) no cuenta como ocupado. La llama ninera-cuenta (clave de
-- servicio) antes de crear o cambiar la cuenta. Solo con la forma exacta del mail de una niñera: nunca otra cuenta.
create or replace function public.liberar_mail_ninera(p_mail text, p_cuenta uuid)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if p_mail is null or p_mail !~ '^5989[0-9]{7}@ninieras\.parentsbreak\.invalid$' then
    return false;
  end if;
  -- Si en este momento otro link la está vinculando a su ficha, espera a que termine: sin esto la borraba igual (la
  -- clave foránea vacía user_id, no frena) y esa niñera no podía entrar.
  perform 1 from auth.users u where u.email = p_mail for update;
  delete from auth.users u
   where u.email = p_mail and u.id is distinct from p_cuenta
     and not exists (select 1 from public.ninieras n where n.user_id = u.id)
     and not exists (select 1 from public.usuarias_autorizadas a where a.user_id = u.id);
  return not exists (select 1 from auth.users u where u.email = p_mail and u.id is distinct from p_cuenta);
end
$function$;
revoke execute on function public.liberar_mail_ninera(text, uuid) from public, anon, authenticated;
grant execute on function public.liberar_mail_ninera(text, uuid) to service_role;

-- Deja sin usar un link que ninera-cuenta marcó y no pudo terminar, para que la niñera reintente con el mismo. Si en
-- el medio salió uno más nuevo, el viejo queda como reemplazado: nunca hay dos vigentes. Traba la ficha, como
-- crear_invitacion_ninera.
create or replace function public.soltar_invitacion_ninera(p_id uuid)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_ninera uuid := (select i.ninera_id from public.ninera_invitaciones i where i.id = p_id);
begin
  perform 1 from public.ninieras n where n.id = v_ninera for update;
  update public.ninera_invitaciones i
     set usada_en = null,
         reemplazada_en = case when exists (select 1 from public.ninera_invitaciones otra
                                             where otra.ninera_id = i.ninera_id and otra.id <> i.id and otra.creada_en > i.creada_en)
                               then coalesce(i.reemplazada_en, now()) else i.reemplazada_en end
   where i.id = p_id and i.usada_en is not null;
end
$function$;
revoke execute on function public.soltar_invitacion_ninera(uuid) from public, anon, authenticated;
grant execute on function public.soltar_invitacion_ninera(uuid) to service_role;

-- Al eliminar una niñera se borra también su cuenta; con ella se van sus sesiones y los avisos de sus celulares. Nunca
-- la de una admin que estuviera vinculada por error.
create or replace function public.ninieras_borrar_cuenta()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  delete from auth.users u
   where u.id = old.user_id
     and not exists (select 1 from public.usuarias_autorizadas a where a.user_id = u.id);
  return null;
end
$function$;
revoke execute on function public.ninieras_borrar_cuenta() from public, anon, authenticated;
create trigger ninieras_borrar_cuenta after delete on public.ninieras
  for each row when (old.user_id is not null) execute function public.ninieras_borrar_cuenta();

commit;
