-- ============================================================================
-- Migración 01/01/2027: mensajes entre una familia y el equipo (app de madres).
--
-- Suma la tabla familia_mensajes y cuatro funciones que arrancan de familia_actual() (20261229). Va después de
-- 20261231_pedidos_familia, que trae nombre_de_pila().
--
-- Compatible con la app publicada: no cambia nada de lo que ya existe, y ninguna familia tiene cuenta todavía. No toca
-- filas: no hace falta respaldo. Se deshace con 20270101_mensajes_familia_DESHACER.sql.
-- ============================================================================
begin;

-- ---- Mensajes entre una familia y el equipo (28/12/2026, 20270101_mensajes_familia) ----
-- Una sola conversación por familia, con todos sus adultos y todas las admins. La madre lee y escribe solo por funciones;
-- la admin, directo: el permiso por columna deja solo de = 'admin' (el valor por defecto) y marcar leído.
create table public.familia_mensajes (
  -- El de la madre lo pone el celular: si la respuesta se pierde y se reintenta, es el mismo mensaje.
  id uuid default gen_random_uuid() not null,
  familia_id uuid not null,
  de text default 'admin'::text not null,
  -- Qué adulto lo escribió; vacío si es del equipo o si ese adulto ya no está.
  cuenta_id uuid,
  autor text not null,
  texto text not null,
  creado_en timestamp with time zone default now() not null,
  leido_familia_en timestamp with time zone,
  leido_admin_en timestamp with time zone,
  constraint familia_mensajes_pkey PRIMARY KEY (id),
  constraint familia_mensajes_familia_id_fkey FOREIGN KEY (familia_id) REFERENCES public.familias(id) ON DELETE CASCADE,
  constraint familia_mensajes_cuenta_id_fkey FOREIGN KEY (cuenta_id) REFERENCES public.familia_cuentas(id) ON DELETE SET NULL,
  constraint familia_mensajes_de_check CHECK (de in ('familia', 'admin')),
  constraint familia_mensajes_texto_check CHECK (char_length(btrim(texto, E' \t\r\n')) between 1 and 2000)
);
create index familia_mensajes_familia_id_idx on public.familia_mensajes using btree (familia_id, creado_en desc);
create index familia_mensajes_cuenta_id_idx on public.familia_mensajes using btree (cuenta_id);
create index familia_mensajes_sin_leer_admin_idx on public.familia_mensajes using btree (creado_en desc) where de = 'familia' and leido_admin_en is null;
alter table public.familia_mensajes enable row level security;
create policy familia_mensajes_admins_leer on public.familia_mensajes for select to authenticated
  using ((select public.es_usuaria_autorizada()));
create policy familia_mensajes_admins_escribir on public.familia_mensajes for insert to authenticated
  with check ((select public.es_usuaria_autorizada()));
create policy familia_mensajes_admins_marcar on public.familia_mensajes for update to authenticated
  using ((select public.es_usuaria_autorizada())) with check ((select public.es_usuaria_autorizada()));
revoke all on public.familia_mensajes from anon, authenticated;
grant select, insert (familia_id, autor, texto), update (leido_admin_en) on public.familia_mensajes to authenticated;

-- Los últimos 200, del más viejo al más nuevo; con p_desde, solo los de después (con un minuto de margen: uno que se
-- guardó a la vez puede tener una hora anterior; la app no los repite). null si la sesión no es de una familia.
create or replace function public.familia_mensajes_leer(p_desde timestamp with time zone default null)
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  select case when public.familia_actual() is null then null else (
    select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'de', m.de, 'mio', coalesce(m.cuenta_id = public.familia_cuenta_actual(), false),
             'autor', m.autor, 'texto', m.texto, 'creado_en', m.creado_en, 'leido', m.leido_familia_en is not null) order by m.creado_en, m.id), '[]'::jsonb)
      from (select x.* from public.familia_mensajes x
             where x.familia_id = (select public.familia_actual()) and (p_desde is null or x.creado_en > p_desde - interval '1 minute')
             order by x.creado_en desc, x.id limit 200) m) end
$function$;
revoke execute on function public.familia_mensajes_leer(timestamp with time zone) from public, anon;
grant execute on function public.familia_mensajes_leer(timestamp with time zone) to authenticated;

-- Cuántos del equipo no vio nadie de la familia. 0 si la sesión no es de una familia.
create or replace function public.familia_mensajes_sin_leer()
returns integer
language sql
stable
security definer
set search_path to 'public'
as $function$
  select count(*)::integer from public.familia_mensajes m
   where m.familia_id = (select public.familia_actual()) and m.de = 'admin' and m.leido_familia_en is null
$function$;
revoke execute on function public.familia_mensajes_sin_leer() from public, anon;
grant execute on function public.familia_mensajes_sin_leer() to authenticated;

-- Marca leídos los del equipo hasta el último que tuvo a la vista: uno que llegó después sigue sin leer.
create or replace function public.familia_mensajes_marcar_leidos(p_hasta timestamp with time zone)
returns void
language sql
volatile
security definer
set search_path to 'public'
as $function$
  update public.familia_mensajes set leido_familia_en = now()
   where familia_id = (select public.familia_actual()) and de = 'admin' and leido_familia_en is null and creado_en <= p_hasta
$function$;
revoke execute on function public.familia_mensajes_marcar_leidos(timestamp with time zone) from public, anon;
grant execute on function public.familia_mensajes_marcar_leidos(timestamp with time zone) to authenticated;

-- Le escribe al equipo y avisa a todas las admins. Con el mismo id y el mismo texto es un reintento: no duplica. Devuelve el
-- mensaje como familia_mensajes_leer. El autor sale de su cuenta, solo el nombre de pila.
create or replace function public.familia_enviar_mensaje(p_id uuid, p_texto text)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public'
as $function$
declare
  v_cuenta public.familia_cuentas;
  v_texto text := btrim(coalesce(p_texto, ''), E' \t\r\n');
  v_m public.familia_mensajes;
begin
  select c.* into v_cuenta from public.familia_cuentas c where c.id = public.familia_cuenta_actual();
  if not found then raise exception 'no_autorizada'; end if;
  if v_texto = '' then raise exception 'mensaje_vacio'; end if;
  if char_length(v_texto) > 2000 then raise exception 'mensaje_largo'; end if;
  if (select count(*) from public.familia_mensajes m where m.familia_id = v_cuenta.familia_id and m.de = 'familia' and m.creado_en > now() - interval '1 hour') >= 60
     and not exists (select 1 from public.familia_mensajes m where m.id = p_id) then
    raise exception 'demasiados'; -- cada uno es un aviso al celular de todas las admins
  end if;
  insert into public.familia_mensajes (id, familia_id, de, cuenta_id, autor, texto)
  values (p_id, v_cuenta.familia_id, 'familia', v_cuenta.id, public.nombre_de_pila(v_cuenta.nombre), v_texto)
  on conflict (id) do nothing returning * into v_m;
  if found then
    perform public.encolar_aviso('admin:mensaje_familia:' || v_m.id, null, 'todas', 'chat_familia',
      (select f.nombre from public.familias f where f.id = v_m.familia_id), v_m.autor || ': ' || left(v_m.texto, 120),
      '?ir=familias&mensajes=' || v_m.familia_id, jsonb_build_object('mensaje_id', v_m.id, 'familia_id', v_m.familia_id));
  else
    select m.* into v_m from public.familia_mensajes m where m.id = p_id and m.cuenta_id = v_cuenta.id and m.texto = v_texto;
    if not found then raise exception 'id_repetido'; end if;
  end if;
  return jsonb_build_object('id', v_m.id, 'de', v_m.de, 'mio', true, 'autor', v_m.autor, 'texto', v_m.texto, 'creado_en', v_m.creado_en, 'leido', false);
end
$function$;
revoke execute on function public.familia_enviar_mensaje(uuid, text) from public, anon;
grant execute on function public.familia_enviar_mensaje(uuid, text) to authenticated;

-- El panel los recibe en vivo; la madre no lee la tabla.
alter publication supabase_realtime add table public.familia_mensajes;

commit;
