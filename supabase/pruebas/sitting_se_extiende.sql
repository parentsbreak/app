-- ============================================================================
-- Prueba de 20270106_sitting_se_extiende.sql en un Postgres LOCAL (nunca en producción): la niñera dice que el sitting se
-- extiende, los datos de la familia siguen hasta 3 horas después de esa hora, las admins se enteran y a la hora nueva se le
-- pregunta otra vez. Las horas se arman desde ahora, así vale a cualquier hora del día. Datos inventados. Termina en rollback.
-- Uso: PGLITE_DIR=<carpeta con pglite> node scripts/probar-sql.mjs supabase/pruebas/sitting_se_extiende.sql
-- ============================================================================
begin;

create function pg_temp.verificar(caso text, ok boolean) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'FALLA: %', caso; end if;
  raise notice 'ok: %', caso;
end $$;
create function pg_temp.error_de(p_sql text) returns text language plpgsql as $$
begin
  execute p_sql;
  return null;
exception when others then return sqlerrm;
end $$;

insert into auth.users (id, email) values
  ('f1000000-0000-4000-8000-000000000001', '59899000001@ninieras.parentsbreak.invalid'),
  ('f1000000-0000-4000-8000-000000000002', '59899000002@ninieras.parentsbreak.invalid');
insert into ninieras (id, nombre, telefono, user_id) values
  ('f2000000-0000-4000-8000-000000000001', 'Ana Ficticia', '099000001', 'f1000000-0000-4000-8000-000000000001'),
  ('f2000000-0000-4000-8000-000000000002', 'Bruno Ejemplo', '099000002', 'f1000000-0000-4000-8000-000000000002');
insert into familias (id, nombre, zona, direccion, cobro_hora, pago_hora) values
  ('f3000000-0000-4000-8000-000000000001', 'Familia Prueba', 'Pocitos', 'Calle Inventada 1234', 300, 200);

create function pg_temp.sit(p_n text, p_fecha date, p_fin time, p_termina boolean default false, p_ninera int default 1) returns void language sql as $$
  insert into sittings_traslados (id, tipo, fecha, hora_inicio, hora_fin, termina_dia_siguiente, estado, familia_id, familia_nombre, ninera_id, ninera_nombre)
  values (('f5000000-0000-4000-8000-0000000000' || p_n)::uuid, 'sitting', p_fecha, '00:00', p_fin, p_termina, 'confirmado',
          'f3000000-0000-4000-8000-000000000001', 'Familia Prueba', ('f2000000-0000-4000-8000-00000000000' || p_ninera)::uuid, 'Ficticia')
$$;
create function pg_temp.id(p_n text) returns uuid language sql as $$ select ('f5000000-0000-4000-8000-0000000000' || p_n)::uuid $$;
create temp table hace as select (now() - interval '3 hours 1 minute') at time zone 'America/Montevideo' as fin;
select pg_temp.sit('01', public.hoy_mvd(), '23:59');                    -- en curso
select pg_temp.sit('02', public.hoy_mvd(), '23:59');                    -- cerrado
select pg_temp.sit('03', (select fin::date from hace), (select fin::time from hace)); -- terminó hace 3 horas y 1 minuto, sin cerrar
select pg_temp.sit('04', public.hoy_mvd(), '23:59', false, 2);          -- de otra
select pg_temp.sit('05', public.hoy_mvd(), '23:59');                    -- revisado por una admin
select pg_temp.sit('06', public.hoy_mvd(), null);                       -- sin hora de fin
select pg_temp.sit('07', public.hoy_mvd(), '23:59');                    -- un traslado
select pg_temp.sit('08', public.hoy_mvd() + 1, '20:00');                -- de mañana
update sittings_traslados set revisado_at = now() where id = pg_temp.id('05');
update sittings_traslados set tipo = 'traslado' where id = pg_temp.id('07');
insert into sitting_cierres (sitting_id, ninera_id, hora_fin) values (pg_temp.id('02'), 'f2000000-0000-4000-8000-000000000001', '20:00');
insert into fichas_familia (familia_id, sitting_id, ninera_id, datos) values
  ('f3000000-0000-4000-8000-000000000001', pg_temp.id('02'), 'f2000000-0000-4000-8000-000000000001', '{"alergias": "Sofía: maní"}');
delete from avisos;
grant select on avisos to authenticated; -- solo acá, para mirarlos

select pg_temp.verificar('quién la puede llamar',
  has_function_privilege('authenticated', 'public.ninera_extender_sitting(uuid, integer)', 'execute')
  and not has_function_privilege('anon', 'public.ninera_extender_sitting(uuid, integer)', 'execute')
  and (select prosecdef and proconfig @> array['search_path=public'] from pg_proc where proname = 'ninera_extender_sitting'));

set local role authenticated;
set local request.jwt.claims = '{"sub": "f1000000-0000-4000-8000-000000000001", "email": "59899000001@ninieras.parentsbreak.invalid"}';
create function pg_temp.extiende(p_n text, p_min int) returns text language sql as $$
  select pg_temp.error_de(format('select public.ninera_extender_sitting(%L, %s)', pg_temp.id(p_n), p_min)) $$;
select pg_temp.verificar('desde el fin previsto: 1 hora más, a los 5 minutos de arriba',
  public.ninera_extender_sitting(pg_temp.id('01'), 60) = (public.hoy_mvd() + 1 + time '01:00') at time zone 'America/Montevideo');
-- Las pausas: la clave de cada aviso lleva la hora, y el reloj de PGlite avanza de a 1 ms. Sin ellas, dos toques podían caer en
-- el mismo y la prueba fallaba a veces (29/12/2026). En la base real el reloj va de a microsegundos.
select pg_sleep(0.002);
select pg_temp.verificar('otra vez lo mismo no suma; corregir a media hora, vale lo último',
  public.ninera_extender_sitting(pg_temp.id('01'), 60) = (public.hoy_mvd() + 1 + time '01:00') at time zone 'America/Montevideo'
  and public.ninera_extender_sitting(pg_temp.id('01'), 30) = (public.hoy_mvd() + 1 + time '00:30') at time zone 'America/Montevideo');
select pg_sleep(0.002);
select pg_temp.verificar('volver a 1 hora también', public.ninera_extender_sitting(pg_temp.id('01'), 60) is not null);
select pg_temp.verificar('sin hora de fin: desde ahora',
  public.ninera_extender_sitting(pg_temp.id('06'), 30) between now() + interval '30 minutes' and now() + interval '35 minutes');
select pg_temp.verificar('ninera_mi_dia trae hasta cuándo, y los demás eventos siguen sin esa clave',
  (select e ->> 'tipo' = 'extiende' and (e ->> 'hasta')::timestamptz = (public.hoy_mvd() + 1 + time '01:00') at time zone 'America/Montevideo'
     from public.ninera_mi_dia() d, jsonb_array_elements(d.eventos) e where d.id = pg_temp.id('01')));
select pg_temp.verificar('no se puede: cerrado, pasadas las 3 horas, de otra, revisado, traslado, de mañana u otros minutos',
  pg_temp.extiende('02', 30) = 'ya_cerrado' and pg_temp.extiende('03', 30) = 'ya_paso' and pg_temp.extiende('04', 30) = 'no_existe'
  and pg_temp.extiende('05', 30) = 'ya_revisado' and pg_temp.extiende('07', 30) = 'no_existe' and pg_temp.extiende('08', 30) = 'no_existe'
  and pg_temp.extiende('01', 45) = 'minutos_invalidos' and pg_temp.error_de('select public.ninera_extender_sitting(null, null)') = 'minutos_invalidos');
select pg_temp.verificar('por ninera_marcar_evento no se puede (iría sin la hora)',
  pg_temp.error_de(format('select public.ninera_marcar_evento(%L, %L)', pg_temp.id('01'), 'extiende')) = 'evento_invalido');
select pg_temp.verificar('el que pasó las 3 horas no muestra la dirección',
  not exists (select 1 from public.ninera_mis_sittings() where id = pg_temp.id('03')));

-- Ese mismo, si había avisado que se extendía hasta hace 1 hora: sigue a la vista, y puede volver a extender.
reset role;
insert into sitting_eventos (sitting_id, ninera_id, tipo, hasta) values (pg_temp.id('03'), 'f2000000-0000-4000-8000-000000000001', 'extiende', now() - interval '1 hour');
set local role authenticated;
select pg_temp.verificar('extendido: la dirección y la ficha siguen',
  (select direccion = 'Calle Inventada 1234' from public.ninera_mis_sittings() where id = pg_temp.id('03'))
  and exists (select 1 from public.ninera_ficha_familia(pg_temp.id('03')))
  and pg_temp.extiende('03', 30) is null);
reset role;
update sitting_eventos set hasta = now() + interval '1 hour', ninera_id = 'f2000000-0000-4000-8000-000000000002' where sitting_id = pg_temp.id('03');
set local role authenticated;
select pg_temp.verificar('lo que extendió otra niñera antes de que se lo pasaran no cuenta',
  not exists (select 1 from public.ninera_mis_sittings() where id = pg_temp.id('03')));
reset role;
update sitting_eventos set hasta = now() - interval '3 hours 1 minute', ninera_id = 'f2000000-0000-4000-8000-000000000001' where sitting_id = pg_temp.id('03');
set local role authenticated;
select pg_temp.verificar('3 horas después de la hora extendida, ya no',
  not exists (select 1 from public.ninera_mis_sittings() where id = pg_temp.id('03')) and pg_temp.extiende('03', 30) = 'ya_paso');
set local request.jwt.claims = '{}';
select pg_temp.verificar('sin ser niñera, no', pg_temp.extiende('01', 30) = 'no_autorizada');
reset role;

select pg_temp.verificar('a las admins: hasta cuándo se queda, una vez por cambio (1 h, media hora, 1 h), sin repetir el toque igual',
  (select count(*) = 3 from avisos where clave like 'admin:sitting:' || pg_temp.id('01') || ':extiende:%' and para_admin = 'todas' and para_ninera_id is null)
  and exists (select 1 from avisos where titulo = 'Ana Ficticia se queda hasta las 01:00'
                and cuerpo = 'Se extiende el sitting con Familia Prueba. Era hasta las 23:59.' and url = '?ir=hoy' and tipo = 'el_dia'));
select pg_temp.verificar('no toca la hora del registro',
  (select hora_fin = '23:59' and not termina_dia_siguiente from sittings_traslados where id = pg_temp.id('01')));

-- El tope: terminó hace 11 horas y media, viene extendido hasta hace un rato. Media hora más, sí (llega a 12); dos, no.
create temp table viejo as select date_bin('5 minutes', now(), timestamptz '2000-01-01') - interval '11 hours 20 minutes' as fin;
grant select on viejo to authenticated;
select pg_temp.sit('11', (select (fin at time zone 'America/Montevideo')::date from viejo), (select (fin at time zone 'America/Montevideo')::time from viejo));
insert into sitting_eventos (sitting_id, ninera_id, tipo, hasta) values (pg_temp.id('11'), 'f2000000-0000-4000-8000-000000000001', 'extiende', now() - interval '10 minutes');
set local role authenticated;
set local request.jwt.claims = '{"sub": "f1000000-0000-4000-8000-000000000001", "email": "59899000001@ninieras.parentsbreak.invalid"}';
select pg_temp.verificar('no más de 12 horas después del fin previsto', pg_temp.extiende('11', 120) = 'muy_largo' and pg_temp.extiende('11', 30) is null);
reset role;

-- Los avisos de tiempo, sobre una fecha fija: de 16 a 19, extendido hasta las 20:30.
delete from sittings_traslados;
delete from avisos;
update app_config set valor = valor || '{"solo_practica": false}'::jsonb where id = 'pedidos_app';
select pg_temp.sit('09', '2030-01-10', '19:00');
select pg_temp.sit('10', '2030-01-10', null);
insert into sitting_eventos (sitting_id, ninera_id, tipo, hasta) values
  (pg_temp.id('10'), 'f2000000-0000-4000-8000-000000000001', 'extiende', '2030-01-11 00:30-03');
delete from avisos;
create function pg_temp.fin(p_n text) returns text language sql as $$
  select string_agg(replace(clave, 'sitting:' || pg_temp.id(p_n), '') || ' ' || titulo || ' ' || cuerpo || ' ' || url, ' / ' order by creado_en, clave)
    from avisos where clave like 'sitting:' || pg_temp.id(p_n) || ':fin%' $$;
select public.programar_avisos_el_dia('2030-01-10 19:00-03');
select pg_temp.verificar('a la hora de fin pregunta si se fue o se extiende',
  pg_temp.fin('09') = ':fin ¿Ya te fuiste o se extiende? Era hasta las 19:00. Cuéntanos cómo sigue. #sitting/' || pg_temp.id('09') || '/fin');
insert into sitting_eventos (sitting_id, ninera_id, tipo, hasta) values
  (pg_temp.id('09'), 'f2000000-0000-4000-8000-000000000001', 'extiende', '2030-01-10 20:30-03');
delete from avisos;
select public.programar_avisos_el_dia('2030-01-10 19:30-03');
select public.programar_avisos_el_dia('2030-01-10 20:29-03');
select pg_temp.verificar('extendido: ni "te falta cerrar" ni otra pregunta antes de la hora nueva', pg_temp.fin('09') is null);
select public.programar_avisos_el_dia('2030-01-10 20:30-03');
select public.programar_avisos_el_dia('2030-01-10 20:31-03');
select pg_temp.verificar('a la hora nueva pregunta de nuevo, una vez',
  pg_temp.fin('09') = ':fin:102030 ¿Ya te fuiste o se extiende? Era hasta las 20:30. Cuéntanos cómo sigue. #sitting/' || pg_temp.id('09') || '/fin');
select public.programar_avisos_el_dia('2030-01-10 21:00-03');
select pg_temp.verificar('y a la media hora, "Te falta cerrar"',
  pg_temp.fin('09') like '%:fin30:102030 Te falta cerrar el sitting ¿Ya te fuiste o se extendió? Cuéntanos. #sitting/%/fin%');
select pg_temp.verificar('sin hora de fin, nada hasta que se extiende: pregunta a esa hora, pasada la medianoche',
  pg_temp.fin('10') is null and public.programar_avisos_el_dia('2030-01-11 00:30-03') >= 1 and pg_temp.fin('10') like ':fin:110030 %Era hasta las 00:30%');

rollback;
