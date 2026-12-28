-- ============================================================================
-- Migración 03/01/2027: "Mi familia" en la app de madres.
--
-- La madre carga lo que tiene que saber la niñera (contactos, salud, rutina) y la niñera lo ve en la ficha de su sitting. Suma
-- la tabla familia_fichas y tres funciones, y cambia de dónde sacan la ficha ninera_ficha_familia y ninera_mis_sittings
-- (devuelven lo mismo: mientras ninguna familia cargue nada, no cambia nada). Va después de 20270102_avisos_familia.
--
-- Compatible con la app publicada. No toca filas: no hace falta respaldo. Se deshace con 20270103_mi_familia_DESHACER.sql.
-- ============================================================================
begin;

-- ---- Lo que cargó la familia (28/12/2026, 20270103_mi_familia) ----
-- Lo que tiene que saber la niñera, escrito por los padres en su app: una por familia. La niñera la ve sumada a la última que
-- completó otra niñera (ficha_familia_vigente); las admins, en la ficha de la familia. La madre nunca ve lo que escribieron las
-- niñeras. Se guarda solo por familia_guardar_ficha.
create table public.familia_fichas (
  familia_id uuid not null,
  -- Lo vacío queda como '' para saber que lo borró.
  datos jsonb default '{}'::jsonb not null,
  actualizada_en timestamp with time zone default now() not null,
  constraint familia_fichas_pkey PRIMARY KEY (familia_id),
  constraint familia_fichas_familia_id_fkey FOREIGN KEY (familia_id) REFERENCES public.familias(id) ON DELETE CASCADE,
  constraint familia_fichas_datos_check CHECK (jsonb_typeof(datos) = 'object')
);
alter table public.familia_fichas enable row level security;
create policy familia_fichas_admins_leer on public.familia_fichas for select to authenticated
  using ((select public.es_usuaria_autorizada()));
revoke all on public.familia_fichas from anon, authenticated;
grant select on public.familia_fichas to authenticated;

-- La ficha que ve la niñera de un sitting: la suya de ese sitting o, si no, la última de la familia, sumada a lo que cargó la
-- madre. En cada dato gana el más nuevo de los dos. Lo que la madre dejó vacío no tapa lo que se sabía: con una alergia, mejor
-- que lo pregunte de más. Interna.
create or replace function public.ficha_familia_vigente(p_familia_id uuid, p_sitting_id uuid)
returns table (datos jsonb, actualizada_en timestamp with time zone, es_de_este_sitting boolean)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select case when m.familia_id is null then n.datos
              when n.id is null then m.datos
              when m.actualizada_en > n.actualizada_en then n.datos || m.datos
              else m.datos || n.datos end,
         case when n.sitting_id = p_sitting_id then n.actualizada_en else greatest(n.actualizada_en, m.actualizada_en) end,
         coalesce(n.sitting_id = p_sitting_id, false)
    from (select 1) uno
    left join lateral (select f.* from public.fichas_familia f where f.familia_id = p_familia_id
                        order by (f.sitting_id is not distinct from p_sitting_id) desc, f.actualizada_en desc limit 1) n on true
    left join lateral (select x.familia_id, x.actualizada_en,
                              (select coalesce(jsonb_object_agg(d.key, d.value), '{}'::jsonb) from jsonb_each(x.datos) d where d.value <> '""'::jsonb) as datos
                         from public.familia_fichas x where x.familia_id = p_familia_id) m on true
   where n.id is not null or m.familia_id is not null
$function$;
revoke execute on function public.ficha_familia_vigente(uuid, uuid) from public, anon, authenticated;

create or replace function public.ninera_ficha_familia(p_sitting_id uuid)
returns table (datos jsonb, actualizada_en timestamp with time zone, es_de_este_sitting boolean)
language plpgsql
stable
security definer
set search_path to 'public'
as $function$
declare
  v_yo uuid := (select public.ninera_actual());
  v_s public.sittings_traslados;
  v_fin timestamp with time zone;
begin
  if v_yo is null then return; end if;
  select * into v_s from public.sittings_traslados s
   where s.id = p_sitting_id and s.ninera_id = v_yo and s.tipo = 'sitting' and not s.cancelado
     and s.estado in ('previsto', 'confirmado');
  if not found or v_s.familia_id is null then return; end if;
  v_fin := case when v_s.hora_fin is not null
                then ((v_s.fecha + case when v_s.termina_dia_siguiente then 1 else 0 end) + v_s.hora_fin) at time zone 'America/Montevideo'
                else (v_s.fecha + 1)::timestamp at time zone 'America/Montevideo' end;
  -- Hasta el fin de su sitting: la vigente de la familia, con lo que cargó la madre.
  if now() < v_fin then
    return query
      select v.datos, v.actualizada_en, v.es_de_este_sitting from public.ficha_familia_vigente(v_s.familia_id, v_s.id) v;
    return;
  end if;
  -- Ya terminó: solo la suya de este sitting, hasta el día siguiente (para corregirla), y nunca la de otra niñera.
  if v_s.fecha >= public.hoy_mvd() - 1 then
    return query
      select f.datos, f.actualizada_en, true from public.fichas_familia f where f.sitting_id = v_s.id and f.ninera_id = v_yo;
  end if;
end
$function$;

create or replace function public.ninera_mis_sittings()
returns table (id uuid, tipo text, fecha date, hora_inicio time without time zone,
               hora_fin time without time zone, termina_dia_siguiente boolean, estado text,
               zona text, madre text, direccion text, origen text, destino text, chicos text,
               notas_para_ninera text, horario_aproximado boolean, precio_hora numeric, solicitud_id uuid,
               destino_zona text, precio_viaje numeric, edades_meses integer[], edades_anios integer[],
               necesidades text[])
language sql
stable
security definer
set search_path to 'public'
as $function$
  select s.id, s.tipo, s.fecha, s.hora_inicio, s.hora_fin, s.termina_dia_siguiente, s.estado,
         case when s.tipo = 'traslado' then coalesce(nullif(btrim(sol.zona), ''), f.zona) else f.zona end,
         public.madre_nombre_inicial(coalesce(f.nombre, s.familia_nombre)),
         case when s.estado = 'confirmado' then f.direccion end,
         case when s.estado = 'confirmado' then s.origen end,
         case when s.estado = 'confirmado' then s.destino end,
         public.chicos_texto(f.id),
         case when s.estado = 'confirmado' then nullif(btrim(sol.notas_para_ninera), '') end,
         coalesce(sol.horario_aproximado, false),
         sn.precio_hora,
         s.solicitud_id,
         case when s.tipo = 'traslado' then nullif(btrim(sol.destino_zona), '') end,
         case when s.tipo = 'traslado' then sn.precio_viaje end,
         coalesce((select array_agg(e.meses order by e.orden, e.created_at, e.id)
                     from (select h.orden, h.created_at, h.id,
                                  (extract(year from s.fecha)::int * 12 + extract(month from s.fecha)::int)
                                  - (extract(year from h.fecha_nacimiento)::int * 12 + extract(month from h.fecha_nacimiento)::int) as meses
                             from public.hijos_familia h
                            where s.tipo = 'sitting' and h.familia_id = f.id and h.fecha_nacimiento is not null) e
                    where e.meses >= 0), '{}'::integer[]),
         coalesce((select array_agg(h.edad_declarada + greatest(0, coalesce(extract(year from age(s.fecha, h.edad_declarada_en))::int, 0))
                                    order by h.orden, h.created_at, h.id)
                     from public.hijos_familia h
                    where s.tipo = 'sitting' and h.familia_id = f.id and h.fecha_nacimiento is null
                      and h.edad_declarada is not null), '{}'::integer[]),
         coalesce((select array_agg(n.necesidad order by n.orden)
                     from (values (1, 'autismo', 'autis|asperger|\mtea\M'),
                                  (2, 'tdah', 'tdah|hiperactiv|deficit de atencion'),
                                  (3, 'discapacidad', 'discapacid|sindrome de down|paralisis|silla de ruedas')) n(orden, necesidad, patron)
                    where s.tipo = 'sitting' and fic.salud ~ n.patron), '{}'::text[])
    from public.sittings_traslados s
    left join public.familias f on f.id = s.familia_id
    left join public.solicitudes sol on sol.id = s.solicitud_id
    left join lateral (select x.precio_hora, x.precio_viaje from public.solicitud_ninieras x
                        where x.solicitud_id = s.solicitud_id and x.ninera_id = s.ninera_id and x.estado = 'confirmada'
                        order by x.created_at desc limit 1) sn on true
    -- "salud" de la ficha que vería la niñera, en minúsculas y sin tildes (las palabras clave van así).
    left join lateral (select translate(lower(v.datos ->> 'salud'), 'áéíóúüÁÉÍÓÚÜ', 'aeiouuaeiouu') as salud
                         from public.ficha_familia_vigente(s.familia_id, s.id) v) fic on true
   where s.ninera_id = (select public.ninera_actual())
     and not s.cancelado
     and s.estado in ('previsto', 'confirmado')
     and s.fecha between public.hoy_mvd() and public.hoy_mvd() + 60
   order by s.fecha, s.hora_inicio
$function$;

-- "Mi familia" (28/12/2026, 20270103_mi_familia): lo que cargó ella, su dirección y quiénes entran a la app. null si la
-- sesión no es de una familia.
create or replace function public.familia_ficha()
returns jsonb
language sql
stable
security definer
set search_path to 'public'
as $function$
  select jsonb_build_object('direccion', nullif(btrim(f.direccion), ''), 'datos', coalesce(x.datos, '{}'::jsonb),
           'adultos', (select jsonb_agg(jsonb_build_object('nombre', public.nombre_de_pila(c.nombre), 'yo', c.id = public.familia_cuenta_actual(), 'entro', c.user_id is not null)
                                order by c.id = public.familia_cuenta_actual() desc, c.creada_en, c.id)
                         from public.familia_cuentas c where c.familia_id = f.id and c.activa))
    from public.familias f left join public.familia_fichas x on x.familia_id = f.id
   where f.id = (select public.familia_actual())
$function$;
revoke execute on function public.familia_ficha() from public, anon;
grant execute on function public.familia_ficha() to authenticated;

-- Guarda solo los datos que cambió. p_antes: lo que ella veía; si el otro adulto cambió alguno mientras tanto, 'cambio' y no se
-- guarda nada (reintentar lo mismo sí anda). La dirección y los chicos los corrige el equipo: la niñera va a esa dirección y con
-- las edades se arma el pedido. Errores: no_autorizada, invalido, largo, cambio. Devuelve los datos como quedaron.
create or replace function public.familia_guardar_ficha(p_cambios jsonb, p_antes jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path to 'public'
as $function$
declare
  v_familia uuid := public.familia_actual();
  v_datos jsonb;
  v_c record;
begin
  if v_familia is null then raise exception 'no_autorizada'; end if;
  if jsonb_typeof(p_cambios) is distinct from 'object' or jsonb_typeof(p_antes) is distinct from 'object' then raise exception 'invalido'; end if;
  insert into public.familia_fichas (familia_id) values (v_familia) on conflict do nothing;
  select x.datos into v_datos from public.familia_fichas x where x.familia_id = v_familia for update;
  for v_c in select c.key, btrim(c.value #>> '{}', E' \t\r\n') as ahora, jsonb_typeof(c.value) as tipo,
                    coalesce(v_datos ->> c.key, '') as guardado, coalesce(p_antes ->> c.key, '') as antes from jsonb_each(p_cambios) c loop
    if v_c.tipo <> 'string' or v_c.key in ('direccion', 'chicos')
       or not exists (select 1 from public.ficha_familia_campos() f where f.clave = v_c.key and not f.es_casilla) then raise exception 'invalido'; end if;
    if char_length(v_c.ahora) > 1000 then raise exception 'largo'; end if;
    if v_c.guardado <> v_c.antes and v_c.guardado <> v_c.ahora then raise exception 'cambio'; end if;
    v_datos := v_datos || jsonb_build_object(v_c.key, v_c.ahora);
  end loop;
  update public.familia_fichas x set datos = v_datos, actualizada_en = now() where x.familia_id = v_familia and x.datos <> v_datos;
  return v_datos;
end
$function$;
revoke execute on function public.familia_guardar_ficha(jsonb, jsonb) from public, anon;
grant execute on function public.familia_guardar_ficha(jsonb, jsonb) to authenticated;

commit;
