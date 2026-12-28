-- Deshace 20270105_datos_solo_con_sitting.sql: las tres funciones como estaban y sin sitting_a_la_vista. No toca datos.
begin;

create or replace function public.ninera_guardar_ficha_familia(p_sitting_id uuid, p_datos jsonb)
returns timestamp with time zone
language plpgsql
volatile
security definer
set search_path to 'public'
as $function$
declare
  v_yo uuid := (select public.ninera_actual());
  v_s public.sittings_traslados;
  v_datos jsonb := '{}'::jsonb;
  v_c record;
  v_valor jsonb;
  v_en timestamp with time zone;
begin
  if v_yo is null then raise exception 'no_autorizada'; end if;
  if p_datos is null or jsonb_typeof(p_datos) <> 'object' then raise exception 'ficha_invalida'; end if;
  if exists (select 1 from jsonb_object_keys(p_datos) k where k not in (select clave from public.ficha_familia_campos())) then
    raise exception 'ficha_invalida';
  end if;
  select * into v_s from public.sittings_traslados s
   where s.id = p_sitting_id and s.ninera_id = v_yo and s.tipo = 'sitting' and not s.cancelado and s.estado = 'confirmado'
     and s.fecha between public.hoy_mvd() - 1 and public.hoy_mvd();
  if not found or v_s.familia_id is null then raise exception 'no_existe'; end if;
  for v_c in select * from public.ficha_familia_campos() loop
    v_valor := p_datos -> v_c.clave;
    if v_valor is null or v_valor = 'null'::jsonb then continue; end if;
    if v_c.es_casilla then
      if jsonb_typeof(v_valor) <> 'boolean' then raise exception 'ficha_invalida'; end if;
      if v_valor = 'true'::jsonb then v_datos := v_datos || jsonb_build_object(v_c.clave, true); end if;
    else
      if jsonb_typeof(v_valor) <> 'string' then raise exception 'ficha_invalida'; end if;
      if char_length(btrim(v_valor #>> '{}')) > 1000 then raise exception 'texto_largo'; end if;
      if btrim(v_valor #>> '{}') <> '' then v_datos := v_datos || jsonb_build_object(v_c.clave, btrim(v_valor #>> '{}')); end if;
    end if;
  end loop;
  insert into public.fichas_familia (familia_id, sitting_id, ninera_id, datos)
  values (v_s.familia_id, v_s.id, v_yo, v_datos)
  on conflict (sitting_id) do update set datos = excluded.datos, actualizada_en = now()
  returning actualizada_en into v_en;
  return v_en;
end
$function$;
revoke execute on function public.ninera_guardar_ficha_familia(uuid, jsonb) from public, anon;
grant execute on function public.ninera_guardar_ficha_familia(uuid, jsonb) to authenticated;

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
  -- Hasta el fin de su sitting: la última de la familia (la suya de este sitting primero).
  if now() < v_fin then
    return query
      select f.datos, f.actualizada_en, f.sitting_id is not distinct from v_s.id
        from public.fichas_familia f
       where f.familia_id = v_s.familia_id
       order by (f.sitting_id is not distinct from v_s.id) desc, f.actualizada_en desc
       limit 1;
    return;
  end if;
  -- Ya terminó: solo la suya de este sitting, hasta el día siguiente (para corregirla), y nunca la de otra niñera.
  if v_s.fecha >= public.hoy_mvd() - 1 then
    return query
      select f.datos, f.actualizada_en, true from public.fichas_familia f where f.sitting_id = v_s.id and f.ninera_id = v_yo;
  end if;
end
$function$;
revoke execute on function public.ninera_ficha_familia(uuid) from public, anon;
grant execute on function public.ninera_ficha_familia(uuid) to authenticated;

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
    left join lateral (select translate(lower(ff.datos ->> 'salud'), 'áéíóúüÁÉÍÓÚÜ', 'aeiouuaeiouu') as salud
                         from public.fichas_familia ff
                        where ff.familia_id = s.familia_id
                        order by (ff.sitting_id is not distinct from s.id) desc, ff.actualizada_en desc
                        limit 1) fic on true
   where s.ninera_id = (select public.ninera_actual())
     and not s.cancelado
     and s.estado in ('previsto', 'confirmado')
     and (s.fecha between public.hoy_mvd() and public.hoy_mvd() + 60
          or (s.fecha = public.hoy_mvd() - 1 and s.estado = 'confirmado' and s.revisado_at is null
              and not exists (select 1 from public.sitting_cierres c where c.sitting_id = s.id and c.ninera_id = s.ninera_id)
              and now() < coalesce((s.fecha + case when s.termina_dia_siguiente then 1 else 0 end) + s.hora_fin,
                                   (s.fecha + 1) + time '03:00') at time zone 'America/Montevideo' + interval '3 hours'))
   order by s.fecha, s.hora_inicio
$function$;
revoke execute on function public.ninera_mis_sittings() from public, anon;
grant execute on function public.ninera_mis_sittings() to authenticated;

drop function if exists public.sitting_a_la_vista(public.sittings_traslados);

commit;
