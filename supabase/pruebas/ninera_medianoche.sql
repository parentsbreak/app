-- ============================================================================
-- Prueba de 20270103_ninera_medianoche.sql en un Postgres LOCAL (nunca en producción): el sitting de anoche sigue en
-- ninera_mis_sittings hasta 3 horas después de su fin, solo si es suyo, confirmado y sin cerrar. Las horas se arman desde
-- ahora, así vale a cualquier hora del día. Datos inventados. Todo termina en rollback.
-- Uso: PGLITE_DIR=<carpeta con pglite> node scripts/probar-sql.mjs supabase/pruebas/ninera_medianoche.sql
-- ============================================================================
begin;

create function pg_temp.verificar(caso text, ok boolean) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'FALLA: %', caso; end if;
  raise notice 'ok: %', caso;
end $$;

insert into auth.users (id, email) values
  ('e1000000-0000-4000-8000-000000000001', '59899000001@ninieras.parentsbreak.invalid'),
  ('e1000000-0000-4000-8000-000000000002', '59899000002@ninieras.parentsbreak.invalid');
insert into ninieras (id, nombre, telefono, user_id) values
  ('e2000000-0000-4000-8000-000000000001', 'Ana Ficticia', '099000001', 'e1000000-0000-4000-8000-000000000001'),
  ('e2000000-0000-4000-8000-000000000002', 'Bruno Ejemplo', '099000002', 'e1000000-0000-4000-8000-000000000002');
insert into familias (id, nombre, zona, direccion, cobro_hora, pago_hora) values
  ('e3000000-0000-4000-8000-000000000001', 'Familia Prueba', 'Pocitos', 'Calle Inventada 1234', 300, 200);

-- Una fila de ayer que termina hoy a la hora p_fin.
create function pg_temp.anoche(p_id text, p_fin time, p_estado text default 'confirmado', p_ninera int default 1, p_cancelado boolean default false, p_termina boolean default true) returns void language sql as $$
  insert into sittings_traslados (id, tipo, fecha, hora_inicio, hora_fin, termina_dia_siguiente, estado, cancelado, familia_id, familia_nombre, ninera_id, ninera_nombre)
  values (('e5000000-0000-4000-8000-0000000000' || p_id)::uuid, 'sitting', public.hoy_mvd() - 1, '22:00', p_fin, p_termina, p_estado, p_cancelado,
          'e3000000-0000-4000-8000-000000000001', 'Familia Prueba', ('e2000000-0000-4000-8000-00000000000' || p_ninera)::uuid, 'Ficticia')
$$;
create temp table ahora as select (now() at time zone 'America/Montevideo')::time as t;
grant select on ahora to authenticated;

-- "Terminó hace un minuto" solo se puede armar pasadas las 00:01, y "hace más de 3 horas", pasadas las 03:01.
select pg_temp.anoche('01', '23:59');                                   -- termina hoy 23:59: en curso siempre
select pg_temp.anoche('02', '23:59', 'previsto');
select pg_temp.anoche('03', '23:59', 'confirmado', 2);                  -- de otra
select pg_temp.anoche('04', '23:59', 'confirmado', 1, true);            -- cancelado
select pg_temp.anoche('05', '23:59');                                   -- cerrado
insert into sitting_cierres (sitting_id, ninera_id, hora_fin) values ('e5000000-0000-4000-8000-000000000005', 'e2000000-0000-4000-8000-000000000001', '23:59');
select pg_temp.anoche('06', '23:59');                                   -- revisado por una admin
update sittings_traslados set revisado_at = now() where id = 'e5000000-0000-4000-8000-000000000006';
select pg_temp.anoche('07', null, 'confirmado', 1, false, false);       -- sin hora de fin
select pg_temp.anoche('08', '22:30', 'confirmado', 1, false, false);    -- terminó ayer 22:30: hasta la 01:30
select pg_temp.anoche('09', (select greatest(t - interval '1 minute', '00:00') from ahora)::time);
select pg_temp.anoche('10', (select case when t > '03:02' then t - interval '3 hours 1 minute' else '00:00' end from ahora)::time);
-- Uno de anteayer nunca.
select pg_temp.anoche('11', '23:59');
update sittings_traslados set fecha = public.hoy_mvd() - 2 where id = 'e5000000-0000-4000-8000-000000000011';

set local role authenticated;
set local request.jwt.claims = '{"sub": "e1000000-0000-4000-8000-000000000001", "email": "59899000001@ninieras.parentsbreak.invalid"}';
create temp table veo as select right(id::text, 2) as n, direccion from public.ninera_mis_sittings();

select pg_temp.verificar('el de anoche que sigue viene, con la dirección', (select direccion = 'Calle Inventada 1234' from veo where n = '01'));
select pg_temp.verificar('ni el previsto, ni el de otra niñera, ni el cancelado, ni el cerrado, ni el revisado, ni el de anteayer',
  not exists (select 1 from veo where n in ('02', '03', '04', '05', '06', '11')));
select pg_temp.verificar('sin hora de fin: hasta las 6', (select t < '06:00' from ahora) = exists (select 1 from veo where n = '07'));
select pg_temp.verificar('terminó ayer 22:30: hasta la 01:30', (select t < '01:30' from ahora) = exists (select 1 from veo where n = '08'));
select pg_temp.verificar('terminó recién: sigue', exists (select 1 from veo where n = '09'));
select pg_temp.verificar('terminó hace más de 3 horas: ya no', (select t < '03:00' from ahora) = exists (select 1 from veo where n = '10'));

-- La otra niñera, solo el suyo; una cuenta que no es de nadie, nada; sin cuenta, ni se puede llamar.
set local request.jwt.claims = '{"sub": "e1000000-0000-4000-8000-000000000002", "email": "59899000002@ninieras.parentsbreak.invalid"}';
select pg_temp.verificar('la otra niñera ve solo el suyo', (select array_agg(right(id::text, 2)) from public.ninera_mis_sittings()) = array['03']);
set local request.jwt.claims = '{"sub": "e1000000-0000-4000-8000-000000000009", "email": "nadie@prueba.invalid"}';
select pg_temp.verificar('una cuenta sin rol no ve nada', not exists (select 1 from public.ninera_mis_sittings()));
reset role;
select pg_temp.verificar('sin cuenta no se puede llamar', not has_function_privilege('anon', 'public.ninera_mis_sittings()', 'execute'));

rollback;
