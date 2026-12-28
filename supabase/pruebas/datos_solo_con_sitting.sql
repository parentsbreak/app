-- ============================================================================
-- Prueba de 20270105_datos_solo_con_sitting.sql en un Postgres LOCAL (nunca en producción): la dirección y la ficha de la
-- familia se ven desde que el sitting es suyo hasta que lo cierra o, sin cerrarlo, hasta 3 horas después de su fin; después,
-- ni verla ni guardarla. Las horas se arman desde ahora, así vale a cualquier hora del día. Datos inventados. Todo termina en
-- rollback.
-- Uso: PGLITE_DIR=<carpeta con pglite> node scripts/probar-sql.mjs supabase/pruebas/datos_solo_con_sitting.sql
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
create temp table ahora as select (now() at time zone 'America/Montevideo')::time as t;
grant select on ahora to authenticated;
select pg_temp.sit('01', public.hoy_mvd(), '23:59');       -- en curso todo el día
select pg_temp.sit('02', public.hoy_mvd(), '23:59');       -- hoy, ya cerrado
select pg_temp.sit('03', public.hoy_mvd() + 10, '20:00');  -- asignado para otro día
-- Hoy, terminó hace más de 3 horas y no lo cerró (antes de las 03:02 no se puede armar: queda en curso).
select pg_temp.sit('04', public.hoy_mvd(), (select case when t > '03:02' then t - interval '3 hours 1 minute' else '23:59' end from ahora)::time);
select pg_temp.sit('05', public.hoy_mvd() - 1, '23:59', true); -- anoche, sigue
select pg_temp.sit('06', public.hoy_mvd() - 1, '23:59', true); -- anoche, ya cerrado
select pg_temp.sit('07', public.hoy_mvd() - 2, '23:59');       -- anteayer
select pg_temp.sit('08', public.hoy_mvd() + 12, '20:00', false, 2); -- de la siguiente niñera
-- El de hoy, cerrado, con su propia ficha.
insert into fichas_familia (familia_id, sitting_id, ninera_id, actualizada_en, datos) values
  ('f3000000-0000-4000-8000-000000000001', 'f5000000-0000-4000-8000-000000000002', 'f2000000-0000-4000-8000-000000000001', now() - interval '1 hour', '{"alergias": "Sofía: maní"}');
insert into sitting_cierres (sitting_id, ninera_id, hora_fin) values
  ('f5000000-0000-4000-8000-000000000002', 'f2000000-0000-4000-8000-000000000001', '20:00'),
  ('f5000000-0000-4000-8000-000000000006', 'f2000000-0000-4000-8000-000000000001', '05:00');

set local role authenticated;
set local request.jwt.claims = '{"sub": "f1000000-0000-4000-8000-000000000001", "email": "59899000001@ninieras.parentsbreak.invalid"}';
create temp table veo as select right(id::text, 2) as n, direccion from public.ninera_mis_sittings();
create function pg_temp.ficha(p_n text) returns boolean language sql as $$
  select exists (select 1 from public.ninera_ficha_familia(('f5000000-0000-4000-8000-0000000000' || p_n)::uuid)) $$;
create function pg_temp.guarda(p_n text) returns text language sql as $$
  select pg_temp.error_de(format('select public.ninera_guardar_ficha_familia(%L, %L)', 'f5000000-0000-4000-8000-0000000000' || p_n, '{"alergias": "no tiene"}')) $$;

select pg_temp.verificar('en curso, el asignado para otro día y el de anoche que sigue: la dirección y la ficha',
  (select count(*) = 3 and bool_and(direccion = 'Calle Inventada 1234') from veo where n in ('01', '03', '05'))
  and pg_temp.ficha('01') and pg_temp.ficha('03') and pg_temp.ficha('05'));
select pg_temp.verificar('cerrado (hoy o anoche): ni la dirección ni la ficha, aunque la haya hecho ella',
  not exists (select 1 from veo where n in ('02', '06')) and not pg_temp.ficha('02') and not pg_temp.ficha('06'));
select pg_temp.verificar('sin cerrar, a las 3 horas del fin también se va',
  (select t <= '03:02' from ahora) = exists (select 1 from veo where n = '04') and (select t <= '03:02' from ahora) = pg_temp.ficha('04'));
select pg_temp.verificar('anteayer, nada; el de otra niñera, nada',
  not exists (select 1 from veo where n in ('07', '08')) and not pg_temp.ficha('07') and not pg_temp.ficha('08'));
select pg_temp.verificar('guardar la ficha: en curso sí; cerrado, viejo, de otro día o de otra, no',
  pg_temp.guarda('01') is null and pg_temp.guarda('02') = 'no_existe' and pg_temp.guarda('06') = 'no_existe'
  and pg_temp.guarda('07') = 'no_existe' and pg_temp.guarda('03') = 'no_existe' and pg_temp.guarda('08') = 'no_existe');

set local request.jwt.claims = '{"sub": "f1000000-0000-4000-8000-000000000002", "email": "59899000002@ninieras.parentsbreak.invalid"}';
select pg_temp.verificar('la siguiente niñera ya la tiene hecha, sin que figure como suya',
  (select datos ->> 'alergias' = 'no tiene' and not es_de_este_sitting from public.ninera_ficha_familia('f5000000-0000-4000-8000-000000000008')));
select pg_temp.verificar('la función interna no se puede llamar desde la app',
  not has_function_privilege('authenticated', 'public.sitting_a_la_vista(public.sittings_traslados)', 'execute')
  and not has_function_privilege('anon', 'public.sitting_a_la_vista(public.sittings_traslados)', 'execute'));
reset role;

rollback;
