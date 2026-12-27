-- ============================================================================
-- Prueba de 20261228_limpiar_registros.sql en un Postgres LOCAL (nunca en producción): qué se borra, qué queda y que
-- ningún aviso se vuelva a mandar por haberlo borrado. Datos inventados. Termina en rollback.
-- Uso: PGLITE_DIR=<carpeta con pglite> node scripts/probar-sql.mjs supabase/pruebas/limpiar_registros.sql
-- ============================================================================
begin;

create function pg_temp.verificar(caso text, ok boolean) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'FALLA: %', caso; end if;
  raise notice 'ok: %', caso;
end $$;

select pg_temp.verificar('la tarea quedó programada una sola vez, de noche',
  (select count(*) = 1 and min(schedule) = '30 6 * * *' and min(command) = 'select public.limpiar_registros();'
     from cron.job where jobname = 'limpiar-registros'));
select pg_temp.verificar('ninguna cuenta la puede llamar',
  not has_function_privilege('authenticated', 'public.limpiar_registros(timestamp with time zone)', 'execute')
  and not has_function_privilege('anon', 'public.limpiar_registros(timestamp with time zone)', 'execute'));

delete from cron.job_run_details;
insert into cron.job_run_details (jobid, runid, status, start_time, end_time) values
  (1, 9000001, 'succeeded', now() - interval '8 days', now() - interval '8 days'),
  (1, 9000002, 'succeeded', now() - interval '6 days', now() - interval '6 days'),
  (1, 9000003, 'running', now() - interval '1 minute', null),
  (1, 9000004, 'running', now() - interval '30 days', null); -- quedó cortada

insert into ninieras (id, nombre, telefono, activa) values ('e2000000-0000-4000-8000-000000000001', 'Ana Ficticia', '099 000 001', true);
insert into avisos (clave, para_ninera_id, para_admin, tipo, titulo, creado_en, enviar_desde) values
  ('p:viejo', 'e2000000-0000-4000-8000-000000000001', null, 'pedido', 'x', now() - interval '181 days', now() - interval '181 days'),
  ('p:admin-viejo', null, 'todas', 'el_dia', 'x', now() - interval '200 days', now() - interval '200 days'),
  ('p:reciente', 'e2000000-0000-4000-8000-000000000001', null, 'pedido', 'x', now() - interval '179 days', now() - interval '179 days'),
  ('p:programado', 'e2000000-0000-4000-8000-000000000001', null, 'sitting', 'x', now() - interval '200 days', now() + interval '1 day'),
  ('guia:x:falta', 'e2000000-0000-4000-8000-000000000001', null, 'guia', 'x', now() - interval '400 days', now() - interval '400 days'),
  ('carsitting:x:completar', 'e2000000-0000-4000-8000-000000000001', null, 'carsitting', 'x', now() - interval '400 days', now() - interval '400 days');

create temporary table corrida on commit drop as select public.limpiar_registros() as r;
select pg_temp.verificar('dice cuántas borró', (select r = '{"cron": 2, "avisos": 2}'::jsonb from corrida));
select pg_temp.verificar('del cron quedan los últimos 7 días y la que está corriendo',
  (select array_agg(runid order by runid) = array[9000002, 9000003]::bigint[] from cron.job_run_details));
select pg_temp.verificar('de los avisos quedan los recientes, el programado, los de la guía y los de carsitting',
  (select array_agg(clave order by clave) = array['carsitting:x:completar', 'guia:x:falta', 'p:programado', 'p:reciente'] from avisos));
select pg_temp.verificar('la segunda vez no borra nada', public.limpiar_registros() = '{"cron": 0, "avisos": 0}'::jsonb);

rollback;
