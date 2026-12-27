-- ============================================================================
-- Migración 30/12/2026: lo que necesita la Edge Function familia-cuenta para abrir el link de una familia.
--
-- Tres funciones que solo puede llamar el servidor (clave de servicio): liberar_mail_familia, vincular_cuenta_familia y
-- soltar_invitacion_familia. No cambia tablas ni filas: no hace falta respaldo. La app publicada no las usa.
--
-- Orden: 20261229_cuentas_familias, esta y recién ahí publicar familia-cuenta. Para deshacer, primero borrar esa función.
-- ============================================================================
begin;

-- ---- El link de las familias, del lado del servidor (27/12/2026, 20261230_familia_cuenta) ----
-- Las tres las llama solo la Edge Function familia-cuenta, con la clave de servicio.

-- Deja libre el mail de un adulto: si lo ocupa una cuenta suelta (un alta que se cortó antes de vincularse), la borra.
-- Devuelve si quedó libre; su propia cuenta (p_cuenta) no cuenta como ocupado. Solo mails de familias, con la forma exacta.
create or replace function public.liberar_mail_familia(p_mail text, p_cuenta uuid)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if p_mail is null or p_mail !~ '^5989[0-9]{7}@familias\.parentsbreak\.invalid$' then
    return false;
  end if;
  -- Si otro pedido la está vinculando en este momento, espera a que termine.
  perform 1 from auth.users u where u.email = p_mail for update;
  delete from auth.users u
   where u.email = p_mail and u.id is distinct from p_cuenta
     and not exists (select 1 from public.familia_cuentas c where c.user_id = u.id)
     and not exists (select 1 from public.ninieras n where n.user_id = u.id)
     and not exists (select 1 from public.usuarias_autorizadas a where a.user_id = u.id);
  return not exists (select 1 from auth.users u where u.email = p_mail and u.id is distinct from p_cuenta);
end
$function$;
revoke execute on function public.liberar_mail_familia(text, uuid) from public, anon, authenticated;
grant execute on function public.liberar_mail_familia(text, uuid) to service_role;

-- Une la cuenta recién creada con su adulto, solo si nada cambió desde que se leyó el link: si mientras tanto una admin
-- corrigió el celular o lo dio de baja, quien abrió el link puede ser otra persona. Devuelve si la vinculó.
create or replace function public.vincular_cuenta_familia(p_cuenta_id uuid, p_user_id uuid, p_celular text)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  update public.familia_cuentas c set user_id = p_user_id
   where c.id = p_cuenta_id and c.celular = p_celular and c.activa and c.user_id is null;
  return found;
end
$function$;
revoke execute on function public.vincular_cuenta_familia(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.vincular_cuenta_familia(uuid, uuid, text) to service_role;

-- Deja sin usar un link que se marcó y no se pudo terminar, para reintentar con el mismo. No lo revive si en el medio salió
-- uno más nuevo, cambió el celular o lo dieron de baja: ese link ya no tiene que servir.
create or replace function public.soltar_invitacion_familia(p_id uuid, p_celular text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_cuenta uuid := (select i.cuenta_id from public.familia_invitaciones i where i.id = p_id);
begin
  -- Traba al adulto, como crear_invitacion_familia: nunca quedan dos links vigentes.
  perform 1 from public.familia_cuentas c where c.id = v_cuenta and c.celular = p_celular and c.activa for update;
  if not found then return; end if;
  update public.familia_invitaciones i set usada_en = null
   where i.id = p_id and i.usada_en is not null
     and not exists (select 1 from public.familia_invitaciones otra
                      where otra.cuenta_id = i.cuenta_id and otra.id <> i.id and otra.creada_en > i.creada_en);
end
$function$;
revoke execute on function public.soltar_invitacion_familia(uuid, text) from public, anon, authenticated;
grant execute on function public.soltar_invitacion_familia(uuid, text) to service_role;

commit;
