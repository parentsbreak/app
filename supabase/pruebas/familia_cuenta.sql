-- ============================================================================
-- Prueba de 20261230_familia_cuenta.sql en un Postgres LOCAL (nunca en producción): qué cuenta se puede borrar para liberar
-- un celular, cuándo se vincula y cuándo un link vuelve a servir. Datos inventados. Termina en rollback.
-- Uso: PGLITE_DIR=<carpeta con pglite> node scripts/probar-sql.mjs supabase/pruebas/familia_cuenta.sql
-- ============================================================================
begin;

create function pg_temp.verificar(caso text, ok boolean) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'FALLA: %', caso; end if;
  raise notice 'ok: %', caso;
end $$;

-- 1: madre con cuenta; 2: suelta; 3: suelta, para vincular; 4: admin con mail de familia; 5: niñera con mail de familia;
-- 6: suelta con mail de niñera.
insert into auth.users (id, email) values
  ('f1000000-0000-4000-8000-000000000001', '59899100001@familias.parentsbreak.invalid'),
  ('f1000000-0000-4000-8000-000000000002', '59899100002@familias.parentsbreak.invalid'),
  ('f1000000-0000-4000-8000-000000000003', '59899100003@familias.parentsbreak.invalid'),
  ('f1000000-0000-4000-8000-000000000004', '59899100004@familias.parentsbreak.invalid'),
  ('f1000000-0000-4000-8000-000000000005', '59899100005@familias.parentsbreak.invalid'),
  ('f1000000-0000-4000-8000-000000000006', '59899100006@ninieras.parentsbreak.invalid');
insert into usuarias_autorizadas (user_id, rol) values ('f1000000-0000-4000-8000-000000000004', 'desarrollo');
insert into ninieras (id, nombre, telefono, user_id) values ('f3000000-0000-4000-8000-000000000005', 'Ana Ficticia', '099 100 005', 'f1000000-0000-4000-8000-000000000005');
insert into familias (id, nombre) values ('f2000000-0000-4000-8000-000000000001', 'Familia Prueba Uno');
insert into familia_cuentas (id, familia_id, nombre, celular, user_id, activa) values
  ('f4000000-0000-4000-8000-000000000001', 'f2000000-0000-4000-8000-000000000001', 'Madre Uno', '59899100001', 'f1000000-0000-4000-8000-000000000001', true),
  ('f4000000-0000-4000-8000-000000000003', 'f2000000-0000-4000-8000-000000000001', 'Padre Uno', '59899100003', null, true),
  ('f4000000-0000-4000-8000-000000000007', 'f2000000-0000-4000-8000-000000000001', 'Abuela Uno', '59899100007', null, false);

select pg_temp.verificar('solo la clave de servicio: ni una admin, ni una familia, ni sin sesión',
  (select count(*) = 3 and bool_and(has_function_privilege('service_role', oid, 'execute')
     and not has_function_privilege('authenticated', oid, 'execute') and not has_function_privilege('anon', oid, 'execute'))
     from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('liberar_mail_familia', 'vincular_cuenta_familia', 'soltar_invitacion_familia')));

set local role service_role;
-- liberar_mail_familia
select pg_temp.verificar('la de otra persona con ficha, una admin o una niñera: ocupado',
  not public.liberar_mail_familia('59899100001@familias.parentsbreak.invalid', null)
  and not public.liberar_mail_familia('59899100004@familias.parentsbreak.invalid', null)
  and not public.liberar_mail_familia('59899100005@familias.parentsbreak.invalid', null));
select pg_temp.verificar('la propia, o ninguna: libre',
  public.liberar_mail_familia('59899100001@familias.parentsbreak.invalid', 'f1000000-0000-4000-8000-000000000001')
  and public.liberar_mail_familia('59899100099@familias.parentsbreak.invalid', null));
select pg_temp.verificar('un mail de niñera, null o un comodín: no hace nada',
  not public.liberar_mail_familia('59899100006@ninieras.parentsbreak.invalid', null) and not public.liberar_mail_familia(null, null)
  and not public.liberar_mail_familia('%@familias.parentsbreak.invalid', null));
select pg_temp.verificar('una suelta: libre', public.liberar_mail_familia('59899100002@familias.parentsbreak.invalid', null));
reset role;
select pg_temp.verificar('se borró solo esa',
  (select array_agg(right(id::text, 1) order by id) = array['1', '3', '4', '5', '6'] from auth.users where id::text like 'f1000000%'));

-- vincular_cuenta_familia
set local role service_role;
select pg_temp.verificar('no vincula si cambió el celular, está de baja, ya tiene cuenta o no existe',
  not public.vincular_cuenta_familia('f4000000-0000-4000-8000-000000000003', 'f1000000-0000-4000-8000-000000000003', '59899100008')
  and not public.vincular_cuenta_familia('f4000000-0000-4000-8000-000000000007', 'f1000000-0000-4000-8000-000000000003', '59899100007')
  and not public.vincular_cuenta_familia('f4000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000003', '59899100001')
  and not public.vincular_cuenta_familia('f4000000-0000-4000-8000-0000000000ff', 'f1000000-0000-4000-8000-000000000003', '59899100003'));
select pg_temp.verificar('sin cambios, vincula',
  public.vincular_cuenta_familia('f4000000-0000-4000-8000-000000000003', 'f1000000-0000-4000-8000-000000000003', '59899100003'));
reset role;
select pg_temp.verificar('quedó solo en ese adulto, y la madre conserva la suya',
  (select array_agg(right(user_id::text, 1) order by id) = array['1', '3', null] from familia_cuentas));

-- soltar_invitacion_familia
insert into familia_invitaciones (id, cuenta_id, token, creada_en, vence_en, usada_en) values
  ('f5000000-0000-4000-8000-000000000001', 'f4000000-0000-4000-8000-000000000001', 'viejo', now() - interval '2 hours', now() + interval '7 days', now()),
  ('f5000000-0000-4000-8000-000000000002', 'f4000000-0000-4000-8000-000000000001', 'nuevo', now() - interval '1 hour', now() + interval '7 days', null),
  ('f5000000-0000-4000-8000-000000000003', 'f4000000-0000-4000-8000-000000000003', 'unico', now(), now() + interval '7 days', now()),
  ('f5000000-0000-4000-8000-000000000007', 'f4000000-0000-4000-8000-000000000007', 'baja', now(), now() + interval '7 days', now());
set local role service_role;
select public.soltar_invitacion_familia('f5000000-0000-4000-8000-000000000001', '59899100001');
select public.soltar_invitacion_familia('f5000000-0000-4000-8000-000000000003', '59899100008');
select public.soltar_invitacion_familia('f5000000-0000-4000-8000-000000000007', '59899100007');
select public.soltar_invitacion_familia('f5000000-0000-4000-8000-0000000000ff', '59899100001');
reset role;
select pg_temp.verificar('no revive uno con otro más nuevo, con el celular cambiado ni de alguien de baja',
  (select count(*) = 3 from familia_invitaciones where usada_en is not null));
set local role service_role;
select public.soltar_invitacion_familia('f5000000-0000-4000-8000-000000000003', '59899100003');
reset role;
select pg_temp.verificar('el último, sin cambios, vuelve a servir', (select usada_en is null from familia_invitaciones where token = 'unico'));

rollback;
