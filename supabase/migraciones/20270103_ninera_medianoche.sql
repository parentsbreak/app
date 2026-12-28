-- ============================================================================
-- Migración 28/12/2026: el sitting que pasa la medianoche no se le va a la niñera.
--
-- ninera_mis_sittings devolvía desde hoy: a las 00:00 el de anoche dejaba de venir y, con el sitting en curso, la app se
-- quedaba sin la dirección, los chicos y las lecciones por edad de "Para este sitting". Ahora viene también el de ayer
-- confirmado, sin cerrar ni revisar, hasta 3 horas después de su hora de fin (sin hora de fin, hasta las 6). Es el mismo
-- corte que sigueDeAyerNinera (ninera/js/dia.js). No cambian las columnas ni quién la puede llamar: ve lo mismo que
-- veía una hora antes, solo de sus sittings. No toca datos.
--
-- Compatible con la app publicada. Prueba: supabase/pruebas/ninera_medianoche.sql. Deshacer: 20270103_ninera_medianoche_DESHACER.sql.
-- ============================================================================
begin;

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

commit;
