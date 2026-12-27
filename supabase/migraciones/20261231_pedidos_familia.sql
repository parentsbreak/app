-- ============================================================================
-- Migración 31/12/2026: pedidos de la app de madres (etapa M2).
--
-- La madre pide una niñera desde su app: una vez, todas las semanas o un traslado. Suma la tabla pedidos_familia y las
-- funciones familia_inicio, familia_pedir y familia_cancelar_pedido, que arrancan de familia_actual() (20261229). Un
-- sitting o un traslado crea además una solicitud sin asignar en la Agenda; un fijo solo avisa a las admins.
--
-- Compatible con la app publicada: no cambia tablas ni funciones que ya existen, y ninguna familia tiene cuenta todavía.
-- No toca filas: no hace falta respaldo. Se deshace con 20261231_pedidos_familia_DESHACER.sql.
-- ============================================================================
begin;

-- ---- Pedidos de la app de madres (27/12/2026, 20261231_pedidos_familia) ----
-- Lo que pidió la madre, tal cual. Un sitting o un traslado entra además a la Agenda como solicitud sin asignar, así las
-- admins lo siguen como a cualquier otro; un fijo lo arma una admin, que lo marca resuelto.
create table public.pedidos_familia (
  -- Lo pone el celular: si la respuesta se pierde y se reintenta, es el mismo pedido.
  id uuid not null,
  familia_id uuid not null,
  cuenta_id uuid,
  creado_en timestamp with time zone default now() not null,
  tipo text not null,
  -- El día; en un fijo, desde cuándo.
  fecha date not null,
  -- Solo en un fijo, con las letras de asignaciones: D, L, M, X, J, V, S.
  dias text[],
  hora_inicio time without time zone not null,
  hora_fin time without time zone,
  origen text,
  destino text,
  recibe text,
  chicos uuid[] not null,
  -- Las niñeras que prefiere, en orden.
  preferidas uuid[] default '{}'::uuid[] not null,
  nota text,
  -- md5 de lo que mandó el celular: distingue un reintento de un cambio.
  huella text not null,
  solicitud_id uuid,
  cancelado_en timestamp with time zone,
  resuelto_en timestamp with time zone,
  constraint pedidos_familia_pkey PRIMARY KEY (id),
  constraint pedidos_familia_familia_id_fkey FOREIGN KEY (familia_id) REFERENCES public.familias(id) ON DELETE CASCADE,
  constraint pedidos_familia_cuenta_id_fkey FOREIGN KEY (cuenta_id) REFERENCES public.familia_cuentas(id) ON DELETE SET NULL,
  constraint pedidos_familia_solicitud_id_fkey FOREIGN KEY (solicitud_id) REFERENCES public.solicitudes(id) ON DELETE SET NULL,
  constraint pedidos_familia_tipo_check CHECK (tipo in ('puntual', 'fijo', 'traslado'))
);
create index pedidos_familia_familia_id_idx on public.pedidos_familia using btree (familia_id, creado_en desc);
create index pedidos_familia_solicitud_id_idx on public.pedidos_familia using btree (solicitud_id);
create index pedidos_familia_cuenta_id_idx on public.pedidos_familia using btree (cuenta_id);
alter table public.pedidos_familia enable row level security;
create policy pedidos_familia_admins_leer on public.pedidos_familia for select to authenticated
  using ((select public.es_usuaria_autorizada()));
create policy pedidos_familia_admins_resolver on public.pedidos_familia for update to authenticated
  using ((select public.es_usuaria_autorizada())) with check ((select public.es_usuaria_autorizada()));
revoke all on public.pedidos_familia from anon, authenticated;
grant select, update (resuelto_en) on public.pedidos_familia to authenticated;

-- La primera palabra del nombre: una madre nunca ve el apellido de una niñera (no la tiene que encontrar en redes).
create or replace function public.nombre_de_pila(p_nombre text)
returns text
language sql
immutable
set search_path to ''
as $function$
  select nullif(split_part(btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g')), ' ', 1), '')
$function$;
revoke execute on function public.nombre_de_pila(text) from public, anon, authenticated;

-- Las niñeras que puede preferir: activas y que ya fueron a su casa. Solo por id, nunca por nombre: dos familias se
-- pueden llamar igual. Sin las que tuvieron un incidente ahí ni las que dijeron que no volverían. Interna.
create or replace function public.familia_conocidas(p_familia_id uuid)
returns table (id uuid, nombre text, veces integer)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select n.id, public.nombre_de_pila(n.nombre), count(*)::int
    from public.sittings_traslados s join public.ninieras n on n.id = s.ninera_id
   where s.familia_id = p_familia_id and n.activa and s.estado = 'confirmado' and not s.cancelado and s.fecha < public.hoy_mvd()
     and not exists (select 1 from public.incidentes i where i.ninera_id = n.id and i.familia_id = p_familia_id)
     and coalesce((select c.volveria from public.sitting_cierres c join public.sittings_traslados x on x.id = c.sitting_id
                    where c.ninera_id = n.id and x.familia_id = p_familia_id and c.volveria is not null
                    order by c.creado_en desc limit 1), true)
   group by n.id, n.nombre
$function$;
revoke execute on function public.familia_conocidas(uuid) from public, anon, authenticated;

-- Todo lo que muestra el inicio de la madre, en una lectura; null si la sesión no es de una familia. Nunca lleva plata,
-- teléfonos, apellidos de niñeras, notas internas ni quién dijo que no.
create or replace function public.familia_inicio()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_familia uuid := public.familia_actual();
  v_hoy date := public.hoy_mvd();
begin
  if v_familia is null then return null; end if;
  return jsonb_build_object(
    'hoy', v_hoy,
    'chicos', coalesce((
      select jsonb_agg(jsonb_build_object('id', h.id, 'nombre', public.nombre_de_pila(h.nombre), 'edad',
               case when h.fecha_nacimiento is not null then extract(year from age(v_hoy, h.fecha_nacimiento))::int
                    when h.edad_declarada is not null
                      then h.edad_declarada + greatest(0, coalesce(extract(year from age(v_hoy, h.edad_declarada_en))::int, 0)) end)
             order by h.orden, h.created_at, h.id)
        from public.hijos_familia h where h.familia_id = v_familia), '[]'::jsonb),
    'conocidas', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'nombre', c.nombre, 'veces', c.veces) order by c.veces desc, c.nombre, c.id)
        from public.familia_conocidas(v_familia) c), '[]'::jsonb),
    -- Lo de hoy en adelante, y lo de anoche que todavía no terminó.
    'proximos', coalesce((
      select jsonb_agg(p.fila order by p.fecha, p.hora_inicio, p.id)
        from (select s.id, s.fecha, s.hora_inicio,
                     jsonb_build_object('id', s.id, 'tipo', s.tipo, 'fecha', s.fecha, 'hora_inicio', to_char(s.hora_inicio, 'HH24:MI'),
                       'hora_fin', to_char(s.hora_fin, 'HH24:MI'), 'ninera', public.nombre_de_pila(s.ninera_nombre), 'fijo', s.asignacion_id is not null) as fila
                from public.sittings_traslados s
               where s.familia_id = v_familia and not s.cancelado and s.fecha between v_hoy - 1 and v_hoy + 60
                 and (s.fecha >= v_hoy or (s.termina_dia_siguiente and s.hora_fin > (now() at time zone 'America/Montevideo')::time))
               order by s.fecha, s.hora_inicio, s.id limit 30) p), '[]'::jsonb),
    -- Los que siguen abiertos. Uno confirmado ya está en "proximos"; uno que cancelaron las admins se ve hasta ese día.
    'pedidos', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'tipo', p.tipo, 'fecha', p.fecha, 'dias', p.dias,
               'hora_inicio', to_char(p.hora_inicio, 'HH24:MI'), 'hora_fin', to_char(p.hora_fin, 'HH24:MI'), 'origen', p.origen, 'destino', p.destino,
               'estado', case s.estado when 'pendiente_confirmar' then 'buscando' when 'cancelada' then 'cancelado' else 'recibido' end)
             order by p.fecha, p.hora_inicio, p.id)
        from public.pedidos_familia p left join public.solicitudes s on s.id = p.solicitud_id
       where p.familia_id = v_familia and p.cancelado_en is null and p.resuelto_en is null
         and (p.tipo = 'fijo' or (p.fecha >= v_hoy and s.id is not null and s.estado <> 'confirmada'))), '[]'::jsonb),
    -- Para "Repetir el último pedido": su último sitting que no fue de un fijo.
    -- La niñera, solo si la puede volver a pedir: con el nombre y sin poder pedirla se notaría que algo pasó.
    'ultimo', (
      select jsonb_build_object('fecha', s.fecha, 'hora_inicio', to_char(s.hora_inicio, 'HH24:MI'), 'hora_fin', to_char(s.hora_fin, 'HH24:MI'),
               'ninera', c.nombre, 'ninera_id', c.id)
        from public.sittings_traslados s left join public.familia_conocidas(v_familia) c on c.id = s.ninera_id
       where s.familia_id = v_familia and s.tipo = 'sitting' and not s.cancelado and s.asignacion_id is null and s.fecha < v_hoy
         and s.hora_inicio is not null and s.hora_fin is not null
       order by s.fecha desc, s.hora_inicio desc limit 1));
end
$function$;
revoke execute on function public.familia_inicio() from public, anon;
grant execute on function public.familia_inicio() to authenticated;

-- Manda un pedido. p_id lo pone el celular: repetir lo mismo no crea otro. Los errores van en código (el texto lo pone la
-- pantalla): no_autorizada, tipo, fecha, dias, horario, ruta, chicos, ninera, largo, demasiados, invalido. Con un id que ya
-- llegó: 'cancelado' si después se canceló y 'ya_enviado' si ahora dice otra cosa. Nunca un éxito que no guardó nada.
create or replace function public.familia_pedir(p_id uuid, p_pedido jsonb)
returns uuid
language plpgsql
volatile
security definer
set search_path to 'public'
as $function$
declare
  v_cuenta uuid := public.familia_cuenta_actual();
  v_familia public.familias;
  v_p public.pedidos_familia;
  v_ahora timestamp without time zone := now() at time zone 'America/Montevideo';
  v_nombres text;
  v_preferidas text;
  v_repetido boolean;
  v_cuando text;
begin
  if v_cuenta is null then raise exception 'no_autorizada'; end if;
  if p_id is null then raise exception 'invalido'; end if;
  -- Traba la familia: dos toques o dos adultos a la vez pasan de a uno.
  select f.* into v_familia from public.familias f where f.id = public.familia_actual() for no key update;
  if exists (select 1 from public.pedidos_familia p where p.id = p_id) then
    select p.* into v_p from public.pedidos_familia p where p.id = p_id and p.familia_id = v_familia.id;
    if not found then raise exception 'invalido'; end if;
    if v_p.cancelado_en is not null then raise exception 'cancelado'; end if;
    if v_p.huella <> md5(p_pedido::text) then raise exception 'ya_enviado'; end if;
    return p_id;
  end if;

  begin
    v_p.tipo := p_pedido ->> 'tipo';
    v_p.fecha := (p_pedido ->> 'fecha')::date;
    v_p.hora_inicio := (p_pedido ->> 'hora_inicio')::time;
    v_p.hora_fin := (p_pedido ->> 'hora_fin')::time;
    v_p.dias := array(select e.v from jsonb_array_elements_text(coalesce(p_pedido -> 'dias', '[]'::jsonb)) e(v) group by e.v order by position(e.v in 'LMXJVSD'));
    v_p.chicos := array(select distinct jsonb_array_elements_text(coalesce(p_pedido -> 'chicos', '[]'::jsonb))::uuid);
    v_p.preferidas := array(select e.v::uuid from jsonb_array_elements_text(coalesce(p_pedido -> 'preferidas', '[]'::jsonb)) with ordinality e(v, n) order by e.n);
  exception when others then
    raise exception 'invalido';
  end;
  -- En un renglón: la ruta llega a la niñera cuando le asignan el traslado.
  v_p.origen := nullif(btrim(regexp_replace(p_pedido ->> 'origen', '\s+', ' ', 'g')), '');
  v_p.destino := nullif(btrim(regexp_replace(p_pedido ->> 'destino', '\s+', ' ', 'g')), '');
  v_p.recibe := nullif(btrim(regexp_replace(p_pedido ->> 'recibe', '\s+', ' ', 'g')), '');
  v_p.nota := nullif(btrim(p_pedido ->> 'nota'), '');

  if v_p.tipo is null or v_p.tipo not in ('puntual', 'fijo', 'traslado') then raise exception 'tipo'; end if;
  if v_p.hora_inicio is null then raise exception 'horario'; end if;
  if v_p.fecha is null or v_p.fecha + v_p.hora_inicio <= v_ahora or v_p.fecha > v_ahora::date + 180 then raise exception 'fecha'; end if;
  if v_p.tipo = 'fijo' then
    if cardinality(v_p.dias) = 0 or not v_p.dias <@ array['D', 'L', 'M', 'X', 'J', 'V', 'S'] then raise exception 'dias'; end if;
  else v_p.dias := null; end if;
  if v_p.tipo = 'traslado' then
    if v_p.origen is null or v_p.destino is null then raise exception 'ruta'; end if;
    v_p.hora_fin := null;
  else
    if v_p.hora_fin is null or v_p.hora_fin = v_p.hora_inicio then raise exception 'horario'; end if;
    v_p.origen := null; v_p.destino := null; v_p.recibe := null;
  end if;
  if length(v_p.origen) > 300 or length(v_p.destino) > 300 or length(v_p.recibe) > 120 or length(v_p.nota) > 500 then raise exception 'largo'; end if;
  -- Solo sus chicos y niñeras que ya conoce: nunca un id cualquiera.
  if cardinality(v_p.chicos) = 0 and exists (select 1 from public.hijos_familia h where h.familia_id = v_familia.id)
     or exists (select 1 from unnest(v_p.chicos) c where c is null or not exists (select 1 from public.hijos_familia h where h.id = c and h.familia_id = v_familia.id))
    then raise exception 'chicos'; end if;
  if cardinality(v_p.preferidas) > 10 or cardinality(v_p.preferidas) <> (select count(distinct x) from unnest(v_p.preferidas) x)
     or exists (select 1 from unnest(v_p.preferidas) x where not exists (select 1 from public.familia_conocidas(v_familia.id) c where c.id = x))
    then raise exception 'ninera'; end if;
  if (select count(*) from public.pedidos_familia p where p.familia_id = v_familia.id and p.creado_en > now() - interval '1 day') >= 15
    then raise exception 'demasiados'; end if;

  if v_p.tipo <> 'fijo' then
    -- Pudo haberlo pedido también por WhatsApp: no se frena, se avisa.
    v_repetido := exists (select 1 from public.solicitudes s where s.familia_id = v_familia.id and s.fecha = v_p.fecha
                            and s.hora_inicio = v_p.hora_inicio and s.estado <> 'cancelada');
    select string_agg(public.nombre_de_pila(h.nombre), ', ' order by h.orden, h.created_at) into v_nombres
      from public.hijos_familia h where h.id = any (v_p.chicos);
    select string_agg(n.nombre, ', ' order by x.n) into v_preferidas
      from unnest(v_p.preferidas) with ordinality x(id, n) join public.ninieras n on n.id = x.id;
    insert into public.solicitudes (familia_id, familia_nombre, tipo, zona, fecha, hora_inicio, hora_fin, termina_dia_siguiente,
                                    horario_aproximado, origen, destino, ninera_pedida_id, notas)
    values (v_familia.id, v_familia.nombre, case v_p.tipo when 'traslado' then 'traslado' else 'sitting' end,
            case when v_p.tipo = 'puntual' then v_familia.zona end, v_p.fecha, v_p.hora_inicio, v_p.hora_fin,
            coalesce(v_p.hora_fin < v_p.hora_inicio, false), v_p.tipo = 'puntual', v_p.origen, v_p.destino, v_p.preferidas[1],
            concat_ws(E'\n', 'Pedido por la app.', 'Chicos: ' || v_nombres, 'Prefiere: ' || v_preferidas, 'Los recibe: ' || v_p.recibe, 'Dice: ' || v_p.nota))
    returning solicitudes.id into v_p.solicitud_id;
  end if;

  insert into public.pedidos_familia (id, familia_id, cuenta_id, tipo, fecha, dias, hora_inicio, hora_fin, origen, destino, recibe, chicos, preferidas, nota, huella, solicitud_id)
  values (p_id, v_familia.id, v_cuenta, v_p.tipo, v_p.fecha, v_p.dias, v_p.hora_inicio, v_p.hora_fin, v_p.origen, v_p.destino, v_p.recibe,
          v_p.chicos, v_p.preferidas, v_p.nota, md5(p_pedido::text), v_p.solicitud_id);

  v_cuando := public.horario_texto(v_p.hora_inicio, v_p.hora_fin, coalesce(v_p.hora_fin < v_p.hora_inicio, false));
  perform public.encolar_aviso('admin:pedido_familia:' || p_id, null, 'todas', 'pedidos',
    case v_p.tipo when 'fijo' then 'Piden un fijo: ' when 'traslado' then 'Piden un traslado: ' else 'Pedido nuevo de ' end || v_familia.nombre,
    case when v_p.tipo = 'fijo' then
      (select string_agg(d.txt, ', ' order by d.n) from (values (1, 'L', 'lunes'), (2, 'M', 'martes'), (3, 'X', 'miércoles'), (4, 'J', 'jueves'),
         (5, 'V', 'viernes'), (6, 'S', 'sábado'), (7, 'D', 'domingo')) d(n, letra, txt) where d.letra = any (v_p.dias))
      || ', ' || v_cuando || ', a partir del ' || public.dia_corto_texto(v_p.fecha) || '.'
    else public.dia_corto_texto(v_p.fecha) || ', ' || v_cuando || '.' end
      || case when v_repetido then ' Ojo: ya había otro a esa hora.' else ' Lo mandó desde la app.' end,
    '?ir=agenda' || coalesce('&solicitud=' || v_p.solicitud_id, ''),
    jsonb_strip_nulls(jsonb_build_object('pedido_familia_id', p_id, 'solicitud_id', v_p.solicitud_id)));
  return p_id;
end
$function$;
revoke execute on function public.familia_pedir(uuid, jsonb) from public, anon;
grant execute on function public.familia_pedir(uuid, jsonb) to authenticated;

-- Cancela un pedido propio mientras no haya una niñera confirmada; después se habla con el equipo ('ya_confirmado').
-- Repetirlo no hace nada. La solicitud cancelada les avisa a las niñeras que habían dicho que podían (su trigger).
create or replace function public.familia_cancelar_pedido(p_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path to 'public'
as $function$
declare
  v_familia uuid := public.familia_actual();
  v_p public.pedidos_familia;
begin
  if v_familia is null then raise exception 'no_autorizada'; end if;
  select p.* into v_p from public.pedidos_familia p where p.id = p_id and p.familia_id = v_familia for update;
  if not found then raise exception 'no_existe'; end if;
  if v_p.cancelado_en is not null then return; end if;
  if v_p.resuelto_en is not null then raise exception 'ya_confirmado'; end if;
  if v_p.tipo <> 'fijo' and v_p.fecha < public.hoy_mvd() then raise exception 'no_existe'; end if; -- ya no lo ve
  if v_p.tipo <> 'fijo' then
    -- La condición mira el estado ya trabado: si una admin la asigna a la vez, gana la primera.
    update public.solicitudes s set estado = 'cancelada' where s.id = v_p.solicitud_id and s.estado in ('sin_asignar', 'pendiente_confirmar');
    if not found and exists (select 1 from public.solicitudes s where s.id = v_p.solicitud_id and s.estado = 'confirmada') then
      raise exception 'ya_confirmado';
    end if;
  end if;
  update public.pedidos_familia p set cancelado_en = now() where p.id = p_id;
  perform public.encolar_aviso('admin:pedido_familia:' || p_id || ':cancelado', null, 'todas', 'pedidos',
    'Cancelaron un pedido: ' || (select f.nombre from public.familias f where f.id = v_familia),
    'Era del ' || public.dia_corto_texto(v_p.fecha) || ', ' || to_char(v_p.hora_inicio, 'HH24:MI') || '. Lo canceló la familia desde la app.',
    '?ir=agenda', jsonb_build_object('pedido_familia_id', p_id));
end
$function$;
revoke execute on function public.familia_cancelar_pedido(uuid) from public, anon;
grant execute on function public.familia_cancelar_pedido(uuid) to authenticated;

commit;
