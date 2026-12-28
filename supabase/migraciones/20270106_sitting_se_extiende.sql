-- ============================================================================
-- Migración 28/12/2026: a la hora de fin se pregunta "¿Ya te fuiste o se extiende?" (pedido de Paulina: los sittings se pueden
-- extender).
--
--   - sitting_eventos: tipo 'extiende' con hasta (hasta cuándo se queda, aproximado).
--   - ninera_extender_sitting(sitting, minutos): nueva. La niñera dice cuánto más se queda; avisa a las admins.
--   - sitting_a_la_vista: las 3 horas cuentan desde la hora extendida, así no pierde la dirección ni los teléfonos.
--   - ninera_mi_dia: el evento trae hasta.
--   - programar_avisos_el_dia: el aviso de fin pregunta y abre #sitting/<id>/fin; si se extendió, pregunta de nuevo a esa hora.
-- No toca registros, horas ni plata. No cambia filas que ya existen. Compatible con la app publicada (el link nuevo le abre el
-- inicio, donde está "Ya me voy"). Va antes de publicar la app nueva.
-- Prueba: supabase/pruebas/sitting_se_extiende.sql. Deshacer: 20270106_sitting_se_extiende_DESHACER.sql.
-- ============================================================================
begin;

alter table public.sitting_eventos add column hasta timestamp with time zone;
alter table public.sitting_eventos drop constraint sitting_eventos_tipo_check;
alter table public.sitting_eventos add constraint sitting_eventos_tipo_check check (tipo = any (array['saliendo', 'tarde', 'entre', 'no_abren', 'no_encuentro', 'busque', 'deje', 'no_estan', 'extiende']));
alter table public.sitting_eventos add constraint sitting_eventos_hasta_check check ((tipo = 'extiende') = (hasta is not null));

create or replace function public.sitting_a_la_vista(p_s public.sittings_traslados)
returns boolean
language sql
stable
set search_path to 'public'
as $function$
  select not exists (select 1 from public.sitting_cierres c where c.sitting_id = p_s.id)
     and now() < greatest(coalesce((p_s.fecha + case when p_s.termina_dia_siguiente then 1 else 0 end) + p_s.hora_fin,
                                   (p_s.fecha + 1) + time '03:00') at time zone 'America/Montevideo',
                          (select e.hasta from public.sitting_eventos e
                            where e.sitting_id = p_s.id and e.tipo = 'extiende' and e.ninera_id = p_s.ninera_id)) + interval '3 hours'
$function$;

create or replace function public.ninera_mi_dia()
returns table (id uuid, fecha date, hora_inicio time without time zone, hora_fin time without time zone,
               termina_dia_siguiente boolean, es_fijo boolean, zona text, madre text, eventos jsonb,
               cerrado_en timestamp with time zone, tipo text, destino_zona text)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select s.id, s.fecha, s.hora_inicio, s.hora_fin, s.termina_dia_siguiente, s.asignacion_id is not null,
         case when s.tipo = 'traslado' then coalesce(nullif(btrim(sol.zona), ''), f.zona) else f.zona end,
         public.madre_nombre_inicial(coalesce(f.nombre, s.familia_nombre)),
         coalesce((select jsonb_agg(jsonb_build_object('tipo', e.tipo, 'minutos', e.minutos, 'en', e.creado_en)
                                    || case when e.hasta is null then '{}'::jsonb else jsonb_build_object('hasta', e.hasta) end order by e.creado_en, e.tipo)
                     from public.sitting_eventos e where e.sitting_id = s.id and e.ninera_id = s.ninera_id), '[]'::jsonb),
         c.creado_en, s.tipo,
         case when s.tipo = 'traslado' then nullif(btrim(sol.destino_zona), '') end
    from public.sittings_traslados s
    left join public.familias f on f.id = s.familia_id
    left join public.solicitudes sol on sol.id = s.solicitud_id
    left join public.sitting_cierres c on c.sitting_id = s.id and c.ninera_id = s.ninera_id
   where s.ninera_id = (select public.ninera_actual())
     and s.tipo in ('sitting', 'traslado') and not s.cancelado and s.estado = 'confirmado'
     and (s.fecha = public.hoy_mvd()
          or (s.fecha = public.hoy_mvd() - 1 and c.sitting_id is null and s.revisado_at is null))
   order by s.fecha, s.hora_inicio
$function$;

create or replace function public.programar_avisos_el_dia(p_ahora timestamp with time zone default now())
returns integer
language plpgsql
volatile
security definer
set search_path to 'public'
as $function$
declare
  v_cfg jsonb := coalesce((select valor from public.app_config where id = 'el_dia'), '{}'::jsonb);
  v_no_llego integer := coalesce((v_cfg->>'no_llego_min')::int, 15);
  v_no_salio integer := coalesce((v_cfg->>'no_salio_min')::int, 0);
  v_rec integer := coalesce((v_cfg->>'cierre_recordatorio_min')::int, 30);
  v_hoy date := (p_ahora at time zone 'America/Montevideo')::date;
  v_dias text[] := array['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  v_total integer := 0;
  v_inicio timestamp with time zone;
  v_fin timestamp with time zone;
  v_vez text;
  v_lugar text;
  v_traslado boolean;
  v_que text;
  r record;
begin
  for r in
    select s.id, s.tipo, s.fecha, s.hora_inicio, s.hora_fin, s.termina_dia_siguiente, s.asignacion_id is not null as es_fijo,
           s.ninera_id, n.nombre as ninera, coalesce(f.nombre, s.familia_nombre) as familia, nullif(btrim(f.zona), '') as zona,
           exists (select 1 from public.sitting_eventos e where e.sitting_id = s.id and e.tipo = 'entre') as entro,
           exists (select 1 from public.sitting_eventos e where e.sitting_id = s.id) as marco_algo,
           (select e.creado_en from public.sitting_eventos e where e.sitting_id = s.id and e.tipo = 'deje') as dejo_en,
           (select e.hasta from public.sitting_eventos e
             where e.sitting_id = s.id and e.tipo = 'extiende' and e.ninera_id = s.ninera_id) as hasta,
           exists (select 1 from public.sitting_cierres c where c.sitting_id = s.id) as cerro
      from public.sittings_traslados s
      join public.ninieras n on n.id = s.ninera_id
      left join public.familias f on f.id = s.familia_id
     where s.fecha between v_hoy - 1 and v_hoy + 1
       and s.tipo in ('sitting', 'traslado') and not s.cancelado and s.estado = 'confirmado' and s.revisado_at is null
       and s.hora_inicio is not null
       and n.activa and n.user_id is not null
       and public.pedido_puede_avisar(s.familia_id, s.familia_nombre, n.nombre)
  loop
    v_traslado := r.tipo = 'traslado';
    v_que := case when v_traslado then 'traslado' else 'sitting' end;
    v_inicio := (r.fecha + r.hora_inicio) at time zone 'America/Montevideo';
    v_fin := case when r.hora_fin is not null
                  then ((r.fecha + case when r.termina_dia_siguiente then 1 else 0 end) + r.hora_fin) at time zone 'America/Montevideo' end;
    v_lugar := case when v_traslado then '' else coalesce(', en ' || r.zona, '') end;
    if not r.es_fijo then
      if p_ahora >= v_inicio - interval '24 hours' and p_ahora < v_inicio - interval '23 hours'
         and public.encolar_aviso('sitting:' || r.id || ':24h', r.ninera_id, null, 'sitting', '¡Hola! Mañana tienes un ' || v_que,
               v_dias[extract(dow from r.fecha)::int + 1] || ' ' || to_char(r.fecha, 'DD/MM') || ' a las '
                 || to_char(r.hora_inicio, 'HH24:MI') || v_lugar || '.',
               '#inicio', jsonb_build_object('sitting_id', r.id)) then
        v_total := v_total + 1;
      end if;
      if p_ahora >= v_inicio - interval '1 hour' and p_ahora < v_inicio - interval '30 minutes'
         and public.encolar_aviso('sitting:' || r.id || ':1h', r.ninera_id, null, 'sitting', 'Tu ' || v_que || ' empieza en 1 hora',
               to_char(r.hora_inicio, 'HH24:MI') || v_lugar || '.', '#inicio', jsonb_build_object('sitting_id', r.id)) then
        v_total := v_total + 1;
      end if;
      if not v_traslado and not r.entro and not r.cerro
         and p_ahora >= v_inicio + make_interval(mins => v_no_llego) and p_ahora < v_inicio + interval '2 hours'
         and public.encolar_aviso('admin:sitting:' || r.id || ':no_llego', null, 'todas', 'el_dia',
               r.ninera || ' no marcó que llegó',
               'El sitting con ' || r.familia || ' empezaba a las ' || to_char(r.hora_inicio, 'HH24:MI') || '.',
               '?ir=hoy&sitting=' || r.id, jsonb_build_object('sitting_id', r.id, 'ninera_id', r.ninera_id)) then
        v_total := v_total + 1;
      end if;
      -- Cualquier toque ("Estoy saliendo", "Voy a llegar tarde", "No están los chicos", "Ya los busqué" o "Ya los
      -- dejé") dice que está en camino: el aviso es para la que no dio ninguna señal.
      if v_traslado and not r.marco_algo and not r.cerro
         and p_ahora >= v_inicio + make_interval(mins => v_no_salio) and p_ahora < v_inicio + interval '2 hours'
         and public.encolar_aviso('admin:sitting:' || r.id || ':no_salio', null, 'todas', 'el_dia',
               r.ninera || ' no marcó que salió',
               'El traslado de ' || r.familia || ' salía a las ' || to_char(r.hora_inicio, 'HH24:MI') || '.',
               '?ir=hoy&sitting=' || r.id, jsonb_build_object('sitting_id', r.id, 'ninera_id', r.ninera_id)) then
        v_total := v_total + 1;
      end if;
    end if;
    -- Si se extendió, se pregunta de nuevo a la hora nueva (con su propia clave: la del fin previsto ya se usó).
    v_vez := '';
    if not v_traslado and r.hasta is not null and (v_fin is null or r.hasta > v_fin) then
      v_fin := r.hasta;
      v_vez := ':' || to_char(v_fin at time zone 'America/Montevideo', 'DDHH24MI');
    end if;
    if not v_traslado and v_fin is not null and not r.cerro then
      if p_ahora >= v_fin and p_ahora < v_fin + make_interval(mins => v_rec)
         and public.encolar_aviso('sitting:' || r.id || ':fin' || v_vez, r.ninera_id, null, 'sitting', '¿Ya te fuiste o se extiende?',
               'Era hasta las ' || to_char(v_fin at time zone 'America/Montevideo', 'HH24:MI') || '. Cuéntanos cómo sigue.',
               '#sitting/' || r.id || '/fin', jsonb_build_object('sitting_id', r.id)) then
        v_total := v_total + 1;
      end if;
      if p_ahora >= v_fin + make_interval(mins => v_rec) and p_ahora < v_fin + interval '3 hours'
         and public.encolar_aviso('sitting:' || r.id || ':fin30' || v_vez, r.ninera_id, null, 'sitting', 'Te falta cerrar el sitting',
               '¿Ya te fuiste o se extendió? Cuéntanos.', '#sitting/' || r.id || '/fin', jsonb_build_object('sitting_id', r.id)) then
        v_total := v_total + 1;
      end if;
    end if;
    if v_traslado and r.dejo_en is not null and not r.cerro
       and p_ahora >= r.dejo_en + make_interval(mins => v_rec) and p_ahora < r.dejo_en + interval '3 hours' then
      if public.encolar_aviso('sitting:' || r.id || ':fin30', r.ninera_id, null, 'sitting', 'Te falta cerrar el traslado',
           'Cuéntanos si hubo algún gasto.', '#sitting/' || r.id || '/cierre', jsonb_build_object('sitting_id', r.id)) then
        v_total := v_total + 1;
      end if;
      if public.encolar_aviso('admin:sitting:' || r.id || ':sin_cierre', null, 'todas', 'cierres',
           r.ninera || ' no cerró el traslado',
           'Dejó a los chicos de ' || r.familia || ' a las ' || to_char(r.dejo_en at time zone 'America/Montevideo', 'HH24:MI') || '.',
           '?ir=hoy', jsonb_build_object('sitting_id', r.id, 'ninera_id', r.ninera_id)) then
        v_total := v_total + 1;
      end if;
    end if;
  end loop;
  return v_total;
end
$function$;

-- "Se extiende" (Paulina, 28/12/2026): el sitting sigue p_minutos (30, 60 o 120) más allá de ahora o del fin previsto, lo que sea más
-- tarde, a los 5 minutos de arriba. Vale lo último que dijo: un segundo toque igual no suma, y puede corregirlo o volver a
-- extender, hasta 12 horas después del fin previsto (sin hora de fin, de las 3 de la mañana). Solo un sitting suyo, empezado, sin cerrar ni revisar y con los datos todavía a la vista (si no, 3 horas después
-- del fin podría volver a abrir la dirección). Avisa a las admins. No toca el registro ni la plata: la hora real sale del cierre.
create or replace function public.ninera_extender_sitting(p_sitting_id uuid, p_minutos integer)
returns timestamp with time zone
language plpgsql
volatile
security definer
set search_path to 'public'
as $function$
declare
  v_yo uuid := (select public.ninera_actual());
  v_s public.sittings_traslados;
  v_fin timestamp with time zone;
  v_hasta timestamp with time zone;
begin
  if v_yo is null then raise exception 'no_autorizada'; end if;
  if p_minutos is null or p_minutos not in (30, 60, 120) then raise exception 'minutos_invalidos'; end if;
  select * into v_s from public.sitting_del_dia_ninera(p_sitting_id);
  if not found or v_s.tipo <> 'sitting' then raise exception 'no_existe'; end if;
  if exists (select 1 from public.sitting_cierres c where c.sitting_id = v_s.id) then raise exception 'ya_cerrado'; end if;
  if v_s.revisado_at is not null then raise exception 'ya_revisado'; end if;
  if v_s.hora_inicio is not null and now() < (v_s.fecha + v_s.hora_inicio) at time zone 'America/Montevideo' then
    raise exception 'no_empezo';
  end if;
  if not public.sitting_a_la_vista(v_s) then raise exception 'ya_paso'; end if;

  v_fin := ((v_s.fecha + case when v_s.termina_dia_siguiente then 1 else 0 end) + v_s.hora_fin) at time zone 'America/Montevideo';
  v_hasta := to_timestamp(ceil(extract(epoch from greatest(now(), v_fin)) / 300) * 300) + make_interval(mins => p_minutos);
  if v_hasta > coalesce(v_fin, ((v_s.fecha + 1) + time '03:00') at time zone 'America/Montevideo') + interval '12 hours' then
    raise exception 'muy_largo';
  end if;
  insert into public.sitting_eventos (sitting_id, ninera_id, tipo, hasta) values (v_s.id, v_yo, 'extiende', v_hasta)
  on conflict (sitting_id, tipo) do update set hasta = excluded.hasta, ninera_id = excluded.ninera_id, creado_en = clock_timestamp()
    where public.sitting_eventos.hasta is distinct from excluded.hasta or public.sitting_eventos.ninera_id is distinct from excluded.ninera_id;
  if not found then return v_hasta; end if; -- el mismo toque otra vez: no vuelve a avisar

  perform public.encolar_aviso('admin:sitting:' || v_s.id || ':extiende:' || extract(epoch from clock_timestamp()),
    null, 'todas', 'el_dia',
    (select nombre from public.ninieras where id = v_yo) || ' se queda hasta las ' || to_char(v_hasta at time zone 'America/Montevideo', 'HH24:MI'),
    'Se extiende el sitting con ' || coalesce((select f.nombre from public.familias f where f.id = v_s.familia_id), v_s.familia_nombre)
      || case when v_s.hora_fin is null then '.' else '. Era hasta las ' || to_char(v_s.hora_fin, 'HH24:MI') || '.' end,
    '?ir=hoy', jsonb_build_object('sitting_id', v_s.id, 'ninera_id', v_yo));
  return v_hasta;
end
$function$;
revoke execute on function public.ninera_extender_sitting(uuid, integer) from public, anon;
grant execute on function public.ninera_extender_sitting(uuid, integer) to authenticated;

commit;
