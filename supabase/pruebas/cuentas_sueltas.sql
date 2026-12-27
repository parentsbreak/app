-- ============================================================================
-- Prueba de 20261228_cuentas_sueltas.sql en un Postgres LOCAL (nunca en producción): qué cuenta se puede borrar, soltar
-- el link que no se pudo usar y la cuenta que se va con la niñera. Datos inventados. Termina en rollback.
-- Uso: PGLITE_DIR=<carpeta con pglite> node scripts/probar-sql.mjs supabase/pruebas/cuentas_sueltas.sql
-- ============================================================================
begin;

create function pg_temp.verificar(caso text, ok boolean) returns void language plpgsql as $$
begin
  if not coalesce(ok, false) then raise exception 'FALLA: %', caso; end if;
  raise notice 'ok: %', caso;
end $$;
create function pg_temp.error_de(sentencia text) returns text language plpgsql as $$
begin
  execute sentencia;
  return null;
exception when others then
  return sqlerrm;
end $$;

-- u1: niñera con ficha; u2: suelta; u3: admin con el mail de una niñera; u4: admin vinculada por error a una ficha;
-- u5: suelta, con un mail que no es de niñera.
insert into auth.users (id, email) values
  ('d1000000-0000-4000-8000-000000000001', '59899000001@ninieras.parentsbreak.invalid'),
  ('d1000000-0000-4000-8000-000000000002', '59899000002@ninieras.parentsbreak.invalid'),
  ('d1000000-0000-4000-8000-000000000003', '59899000003@ninieras.parentsbreak.invalid'),
  ('d1000000-0000-4000-8000-000000000004', 'admin@ejemplo.invalid'),
  ('d1000000-0000-4000-8000-000000000005', 'otra@ejemplo.invalid');
insert into usuarias_autorizadas (user_id, rol) values
  ('d1000000-0000-4000-8000-000000000003', 'desarrollo'), ('d1000000-0000-4000-8000-000000000004', 'desarrollo');
insert into ninieras (id, nombre, telefono, activa, user_id) values
  ('d2000000-0000-4000-8000-000000000001', 'Ana Ficticia', '099 000 001', true, 'd1000000-0000-4000-8000-000000000001'),
  ('d2000000-0000-4000-8000-000000000004', 'Bea Ficticia', '099 000 004', true, 'd1000000-0000-4000-8000-000000000004'),
  ('d2000000-0000-4000-8000-000000000006', 'Caro Ficticia', '099 000 006', true, null);
insert into push_subscriptions (usuario, endpoint, p256dh, auth_key, user_id) values
  ('ana', 'https://push.ejemplo.invalid/ana', 'x', 'x', 'd1000000-0000-4000-8000-000000000001');

-- Quién las puede llamar: solo la clave de servicio.
select pg_temp.verificar('ni una admin, ni una niñera, ni sin sesión: solo la clave de servicio',
  (select count(*) = 3 and bool_and(not has_function_privilege('authenticated', oid, 'execute') and not has_function_privilege('anon', oid, 'execute'))
     from pg_proc where pronamespace = 'public'::regnamespace
      and proname in ('liberar_mail_ninera', 'soltar_invitacion_ninera', 'ninieras_borrar_cuenta'))
  and has_function_privilege('service_role', 'public.liberar_mail_ninera(text, uuid)', 'execute')
  and has_function_privilege('service_role', 'public.soltar_invitacion_ninera(uuid)', 'execute'));

-- liberar_mail_ninera
set local role service_role;
select pg_temp.verificar('la de otra niñera con ficha: ocupado', not public.liberar_mail_ninera('59899000001@ninieras.parentsbreak.invalid', null));
select pg_temp.verificar('la propia: libre',
  public.liberar_mail_ninera('59899000001@ninieras.parentsbreak.invalid', 'd1000000-0000-4000-8000-000000000001'));
select pg_temp.verificar('la de una admin: ocupado', not public.liberar_mail_ninera('59899000003@ninieras.parentsbreak.invalid', null));
select pg_temp.verificar('un mail que no es de niñera, null, un comodín o algo que lo contiene: no hace nada',
  not public.liberar_mail_ninera('otra@ejemplo.invalid', null) and not public.liberar_mail_ninera(null, null)
  and not public.liberar_mail_ninera('%@ninieras.parentsbreak.invalid', null)
  and not public.liberar_mail_ninera('x59899000002@ninieras.parentsbreak.invalid', null));
select pg_temp.verificar('ninguna con ese celular: libre', public.liberar_mail_ninera('59899000099@ninieras.parentsbreak.invalid', null));
select pg_temp.verificar('una suelta: libre', public.liberar_mail_ninera('59899000002@ninieras.parentsbreak.invalid', null));
reset role;
select pg_temp.verificar('se borró solo esa', (select count(*) = 4 from auth.users where id::text like 'd1000000%')
  and not exists (select 1 from auth.users where id = 'd1000000-0000-4000-8000-000000000002'));

-- soltar_invitacion_ninera
insert into ninera_invitaciones (id, ninera_id, token, creada_en, vence_en, usada_en, reemplazada_en) values
  ('d3000000-0000-4000-8000-000000000001', 'd2000000-0000-4000-8000-000000000001', 'viejo', now() - interval '2 hours', now() + interval '7 days', now(), null),
  ('d3000000-0000-4000-8000-000000000002', 'd2000000-0000-4000-8000-000000000001', 'nuevo', now() - interval '1 hour', now() + interval '7 days', null, null),
  ('d3000000-0000-4000-8000-000000000003', 'd2000000-0000-4000-8000-000000000006', 'unico', now() - interval '1 hour', now() + interval '7 days', now(), null);
set local role service_role;
select public.soltar_invitacion_ninera('d3000000-0000-4000-8000-000000000003');
select public.soltar_invitacion_ninera('d3000000-0000-4000-8000-000000000001');
select public.soltar_invitacion_ninera('d3000000-0000-4000-8000-0000000000ff');
reset role;
select pg_temp.verificar('el último link vuelve a servir',
  (select usada_en is null and reemplazada_en is null from ninera_invitaciones where token = 'unico'));
select pg_temp.verificar('el que ya tenía uno más nuevo queda reemplazado',
  (select usada_en is null and reemplazada_en is not null from ninera_invitaciones where token = 'viejo'));
select pg_temp.verificar('y el nuevo no se toca', (select usada_en is null and reemplazada_en is null from ninera_invitaciones where token = 'nuevo'));

-- Eliminar una niñera, como lo hace el panel (con la sesión de una admin)
set local role authenticated;
set local request.jwt.claims = '{"sub": "d1000000-0000-4000-8000-000000000004", "email": "admin@ejemplo.invalid"}';
delete from ninieras where id in ('d2000000-0000-4000-8000-000000000001', 'd2000000-0000-4000-8000-000000000004', 'd2000000-0000-4000-8000-000000000006');
reset role;
select pg_temp.verificar('se borraron las tres fichas', not exists (select 1 from ninieras where id::text like 'd2000000%'));
select pg_temp.verificar('con la niñera se van su cuenta y sus avisos',
  not exists (select 1 from auth.users where id = 'd1000000-0000-4000-8000-000000000001')
  and not exists (select 1 from push_subscriptions where endpoint = 'https://push.ejemplo.invalid/ana'));
select pg_temp.verificar('la cuenta de una admin vinculada por error queda, con su acceso',
  exists (select 1 from auth.users where id = 'd1000000-0000-4000-8000-000000000004')
  and exists (select 1 from usuarias_autorizadas where user_id = 'd1000000-0000-4000-8000-000000000004'));

rollback;
