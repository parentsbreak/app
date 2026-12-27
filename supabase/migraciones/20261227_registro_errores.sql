-- ============================================================================
-- Registro de errores de las apps (27/12/2026).
-- Por qué: si a una usuaria le fallaba algo, no quedaba en ningún lado.
-- Qué hace: una fila por error distinto en errores_app (cuenta cuántas veces y cuándo fue la última) y un
-- push a las cuentas con rol 'desarrollo' cuando aparece uno nuevo o vuelve después de una semana.
-- Compatible con la app publicada: solo agrega. No toca datos, no hace falta respaldo.
-- Se deshace con 20261227_registro_errores_DESHACER.sql.
-- ============================================================================
begin;

create table public.errores_app (
  id uuid primary key default gen_random_uuid(),
  huella text not null unique,
  puerta text not null check (puerta in ('panel', 'ninera')),
  tipo text not null check (tipo in ('pantalla', 'base')),
  donde text not null,
  codigo text,
  mensaje text not null,
  pantalla text,
  dispositivo text,
  veces integer not null default 1,
  primera_vez timestamp with time zone not null default now(),
  ultima_vez timestamp with time zone not null default now(),
  ultimo_user_id uuid references auth.users(id) on delete set null
);
create index errores_app_ultima_vez_idx on public.errores_app (ultima_vez);
create index errores_app_ultimo_user_id_idx on public.errores_app (ultimo_user_id);
alter table public.errores_app enable row level security;
-- La leen las admins; nadie la escribe directo (lo hace registrar_error).
create policy errores_app_admins_leer on public.errores_app for select to authenticated
  using ((select public.es_usuaria_autorizada()));
revoke all on public.errores_app from anon, authenticated;
grant select on public.errores_app to authenticated;

-- Tacha lo que puede ser un dato personal: valores que Postgres copia en el mensaje, mails, ids y
-- números largos (celulares, cuentas).
create or replace function public.limpiar_error(p_texto text)
returns text
language sql
immutable
set search_path to ''
as $function$
  select regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(coalesce(p_texto, ''),
    '=\([^)]*\)', '=(...)', 'g'),
    '(syntax for [^:]*|out of range): .*$', '\1: ...'),
    '[^\s"''<>()]+@[^\s"''<>()]+', '<mail>', 'g'),
    '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', '<id>', 'gi'),
    '\+?\d[\d .-]{4,}\d', '<numero>', 'g')
$function$;
revoke execute on function public.limpiar_error(text) from public, anon, authenticated;

create or replace function public.registrar_error(p_puerta text, p_tipo text, p_donde text, p_codigo text,
  p_mensaje text, p_pantalla text, p_dispositivo text)
returns void
language plpgsql
volatile
security definer
set search_path to 'public'
as $function$
declare
  v_donde text := left(public.limpiar_error(p_donde), 200);
  v_mensaje text := left(public.limpiar_error(p_mensaje), 300);
  v_codigo text := left(p_codigo, 20);
  v_huella text;
  v_antes timestamp with time zone;
begin
  if not public.es_usuaria_autorizada() and public.ninera_actual() is null then
    raise exception 'no_autorizada';
  end if;
  if v_donde = '' or v_mensaje = '' then return; end if;
  v_huella := md5(concat_ws('|', p_puerta, p_tipo, v_donde, v_codigo, v_mensaje));

  select ultima_vez into v_antes from errores_app where huella = v_huella for update;
  if found then
    update errores_app set veces = veces + 1, ultima_vez = now(), pantalla = left(p_pantalla, 100),
           dispositivo = left(p_dispositivo, 300), ultimo_user_id = auth.uid()
     where huella = v_huella;
    if v_antes > now() - interval '7 days' then return; end if;
  else
    delete from errores_app where ultima_vez < now() - interval '90 days';
    -- Tope: cien errores distintos por día alcanzan para diagnosticar cualquier cosa.
    if (select count(*) from errores_app where primera_vez > now() - interval '1 day') >= 100 then return; end if;
    insert into errores_app (huella, puerta, tipo, donde, codigo, mensaje, pantalla, dispositivo, ultimo_user_id)
    values (v_huella, p_puerta, p_tipo, v_donde, v_codigo, v_mensaje, left(p_pantalla, 100), left(p_dispositivo, 300), auth.uid())
    on conflict (huella) do nothing;
    if not found then return; end if; -- lo anotó otra sesión en el mismo momento
  end if;

  -- Como mucho cinco avisos por día: si se cae algo grande, con los primeros alcanza.
  if (select count(distinct datos ->> 'huella') from avisos where tipo = 'errores' and creado_en > now() - interval '1 day') >= 5 then return; end if;
  perform public.encolar_aviso('error:' || v_huella || ':' || to_char(now(), 'YYYYMMDD') || ':' || u.id, null, u.email::text, 'errores',
      case p_puerta when 'ninera' then 'Error en la app de niñeras' else 'Error en el panel' end,
      left(v_mensaje, 120) || ' (' || left(v_donde, 60) || ')', './', jsonb_build_object('huella', v_huella))
    from auth.users u join usuarias_autorizadas ua on ua.user_id = u.id
   where ua.activa and ua.rol = 'desarrollo' and u.email is not null;
end
$function$;
revoke execute on function public.registrar_error(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.registrar_error(text, text, text, text, text, text, text) to authenticated;

commit;
