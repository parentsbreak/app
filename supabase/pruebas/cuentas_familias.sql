-- ============================================================================
-- Prueba de 20261229_cuentas_familias.sql en un Postgres LOCAL (nunca en producción): quién es de qué familia, qué ve y
-- qué toca cada cuenta (dos familias, niñera, admin, sin sesión), los links y las cuentas que se van. Datos inventados.
-- Termina en rollback.
-- Uso: PGLITE_DIR=<carpeta con pglite> node scripts/probar-sql.mjs supabase/pruebas/cuentas_familias.sql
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
-- Cuántas filas tocó una escritura (la RLS no da error: toca 0).
create function pg_temp.filas(sentencia text) returns int language plpgsql as $$
declare n int;
begin
  execute sentencia;
  get diagnostics n = row_count;
  return n;
end $$;
-- "Ser" una cuenta: su sub en la sesión. El rol se cambia aparte (set local role authenticated).
create function pg_temp.sesion(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', case when p_user is null then '' else json_build_object('sub', p_user, 'email', 'x@ejemplo.invalid')::text end, true)
$$;

-- Cuentas: a1 admin; 01 y 02 madre y padre de la familia Uno; 03 madre de la Dos; 04 niñera; 05 cuenta sin ficha;
-- 06 niñera vinculada por error a una familia; 07 admin dada de baja, también vinculada por error.
insert into auth.users (id, email) select ('e1000000-0000-4000-8000-0000000000' || x)::uuid, x || '@ejemplo.invalid'
  from unnest(array['a1', '01', '02', '03', '04', '05', '06', '07']) x;
insert into usuarias_autorizadas (user_id, rol, activa) values
  ('e1000000-0000-4000-8000-0000000000a1', 'desarrollo', true), ('e1000000-0000-4000-8000-000000000007', 'desarrollo', false);
insert into familias (id, nombre) values
  ('e2000000-0000-4000-8000-000000000001', 'Familia Prueba Uno'), ('e2000000-0000-4000-8000-000000000002', 'Familia Prueba Dos');
insert into ninieras (id, nombre, telefono, activa, user_id) values
  ('e3000000-0000-4000-8000-000000000004', 'Ana Ficticia', '099 000 004', true, 'e1000000-0000-4000-8000-000000000004'),
  ('e3000000-0000-4000-8000-000000000006', 'Bea Ficticia', '099 000 006', false, 'e1000000-0000-4000-8000-000000000006');
insert into familia_cuentas (id, familia_id, nombre, celular, user_id) values
  ('e4000000-0000-4000-8000-000000000001', 'e2000000-0000-4000-8000-000000000001', 'Madre Uno', '59899100001', 'e1000000-0000-4000-8000-000000000001'),
  ('e4000000-0000-4000-8000-000000000002', 'e2000000-0000-4000-8000-000000000001', 'Padre Uno', '59899100002', 'e1000000-0000-4000-8000-000000000002'),
  ('e4000000-0000-4000-8000-000000000003', 'e2000000-0000-4000-8000-000000000002', 'Madre Dos', '59899100003', 'e1000000-0000-4000-8000-000000000003'),
  ('e4000000-0000-4000-8000-000000000006', 'e2000000-0000-4000-8000-000000000002', 'Cruzada', '59899100006', 'e1000000-0000-4000-8000-000000000006'),
  ('e4000000-0000-4000-8000-000000000007', 'e2000000-0000-4000-8000-000000000002', 'Cruzada', '59899100007', 'e1000000-0000-4000-8000-000000000007');

select pg_temp.verificar('mail de una familia: con otro dominio que el de una niñera, y null si el celular no sirve',
  public.mail_sintetico_familia('099 100 001') = '59899100001@familias.parentsbreak.invalid' and public.mail_sintetico_familia('123') is null);
select pg_temp.verificar('sin sesión no se puede ejecutar nada',
  (select count(*) = 6 and bool_and(not has_function_privilege('anon', oid, 'execute')) from pg_proc
    where pronamespace = 'public'::regnamespace and proname in ('familia_actual', 'familia_cuenta_actual', 'familia_activar_app',
      'crear_invitacion_familia', 'familia_cuentas_cortar_acceso', 'familia_cuentas_borrar_cuenta')));

-- Los links: los pide una admin
set local role authenticated;
select pg_temp.sesion('e1000000-0000-4000-8000-0000000000a1');
create temp table links as select 1 as n, * from public.crear_invitacion_familia('e4000000-0000-4000-8000-000000000003');
insert into links select 2, * from public.crear_invitacion_familia('e4000000-0000-4000-8000-000000000003');
select pg_temp.verificar('la admin crea el link: 64 hex, 7 días, y dice si ya tenía cuenta',
  (select bool_and(token ~ '^[0-9a-f]{64}$' and vence_en = now() + interval '7 days' and es_reset) from links));
select pg_temp.verificar('el link nuevo reemplaza al anterior',
  (select count(*) = 1 from familia_invitaciones where cuenta_id = 'e4000000-0000-4000-8000-000000000003' and reemplazada_en is null)
  and (select reemplazada_en is not null from familia_invitaciones where token = (select token from links where n = 1)));
select pg_temp.verificar('un adulto que no existe: cuenta_no_encontrada',
  pg_temp.error_de($$select public.crear_invitacion_familia('e4000000-0000-4000-8000-0000000000ff')$$) = 'cuenta_no_encontrada');

-- La admin carga y corrige adultos, pero no los vincula, no los pasa de familia ni toca los links
insert into familia_cuentas (familia_id, nombre, celular) values ('e2000000-0000-4000-8000-000000000001', 'Abuela Uno', '59899100008');
insert into links select 3, * from public.crear_invitacion_familia((select id from familia_cuentas where celular = '59899100008'));
select pg_temp.verificar('sin cuenta todavía: no es un cambio de contraseña', (select not es_reset from links where n = 3));
update familia_cuentas set celular = '59899100009' where celular = '59899100008';
select pg_temp.verificar('corregir el celular anula el link que ya salió',
  (select reemplazada_en is not null from familia_invitaciones where token = (select token from links where n = 3)));
insert into links select 4, * from public.crear_invitacion_familia((select id from familia_cuentas where celular = '59899100009'));
update familia_cuentas set nombre = 'Abuela Corregida' where celular = '59899100009';
select pg_temp.verificar('corregir el nombre no', (select reemplazada_en is null from familia_invitaciones where token = (select token from links where n = 4)));
update familia_cuentas set activa = false where celular = '59899100009';
select pg_temp.verificar('dar de baja también lo anula, y no se la puede invitar',
  (select reemplazada_en is not null from familia_invitaciones where token = (select token from links where n = 4))
  and pg_temp.error_de($$select public.crear_invitacion_familia((select id from familia_cuentas where celular = '59899100009'))$$) = 'cuenta_inactiva');
select pg_temp.verificar('celular sin normalizar, repetido o nombre vacío: no entra',
  pg_temp.error_de($$insert into familia_cuentas (familia_id, nombre, celular) values ('e2000000-0000-4000-8000-000000000001', 'X', '099 100 010')$$) like '%familia_cuentas_celular_check%'
  and pg_temp.error_de($$insert into familia_cuentas (familia_id, nombre, celular) values ('e2000000-0000-4000-8000-000000000001', 'X', '59899100003')$$) like '%familia_cuentas_celular_key%'
  and pg_temp.error_de($$insert into familia_cuentas (familia_id, nombre, celular) values ('e2000000-0000-4000-8000-000000000001', ' ', '59899100010')$$) like '%familia_cuentas_nombre_check%');
select pg_temp.verificar('ni una admin vincula una cuenta, cambia de familia o escribe un link',
  pg_temp.error_de($$update familia_cuentas set user_id = 'e1000000-0000-4000-8000-000000000005' where celular = '59899100009'$$) like 'permission denied%'
  and pg_temp.error_de($$update familia_cuentas set familia_id = 'e2000000-0000-4000-8000-000000000002' where celular = '59899100009'$$) like 'permission denied%'
  and pg_temp.error_de($$insert into familia_cuentas (familia_id, nombre, celular, user_id) values ('e2000000-0000-4000-8000-000000000001', 'X', '59899100010', auth.uid())$$) like 'permission denied%'
  and pg_temp.error_de($$insert into familia_invitaciones (cuenta_id, token, vence_en) values ('e4000000-0000-4000-8000-000000000001', 'x', now())$$) like 'permission denied%'
  and pg_temp.error_de($$update familia_invitaciones set reemplazada_en = null$$) like 'permission denied%');
select pg_temp.verificar('la admin no es de ninguna familia', public.familia_actual() is null and public.familia_activar_app() is null);

-- Cada cuenta, su familia
select pg_temp.sesion('e1000000-0000-4000-8000-000000000001');
select pg_temp.verificar('la madre es de la familia Uno', public.familia_actual() = 'e2000000-0000-4000-8000-000000000001');
select pg_temp.verificar('no es admin ni niñera', not public.es_usuaria_autorizada() and public.ninera_actual() is null);
select pg_temp.verificar('no lee directo ni su familia, ni su ficha, ni los links',
  (select count(*) = 0 from familias) and (select count(*) = 0 from ninieras)
  and (select count(*) = 0 from familia_cuentas) and (select count(*) = 0 from familia_invitaciones));
select pg_temp.verificar('no cambia ni borra ninguna ficha, ni la suya',
  pg_temp.filas($$update familia_cuentas set nombre = 'Otra', celular = '59899100099'$$) = 0 and pg_temp.filas('delete from familia_cuentas') = 0
  and pg_temp.filas($$update familias set nombre = 'Otra'$$) = 0);
select pg_temp.verificar('no suma un adulto, ni a la suya ni a otra',
  (select bool_and(pg_temp.error_de(format($$insert into familia_cuentas (familia_id, nombre, celular) values (%L, 'X', '59899100011')$$, f)) like '%row-level security%')
     from unnest(array['e2000000-0000-4000-8000-000000000001', 'e2000000-0000-4000-8000-000000000002']) f));
select pg_temp.verificar('no pide links, ni para ella ni para otra familia',
  pg_temp.error_de($$select public.crear_invitacion_familia('e4000000-0000-4000-8000-000000000001')$$) = 'no_autorizada'
  and pg_temp.error_de($$select public.crear_invitacion_familia('e4000000-0000-4000-8000-000000000003')$$) = 'no_autorizada');
select pg_temp.verificar('el primer ingreso queda anotado', public.familia_activar_app() = now());
select pg_temp.sesion('e1000000-0000-4000-8000-000000000002');
select pg_temp.verificar('el padre, con su cuenta, es de la misma', public.familia_actual() = 'e2000000-0000-4000-8000-000000000001');
select pg_temp.sesion('e1000000-0000-4000-8000-000000000003');
select pg_temp.verificar('la otra madre es de la Dos', public.familia_actual() = 'e2000000-0000-4000-8000-000000000002');
select pg_temp.sesion('e1000000-0000-4000-8000-000000000004');
select pg_temp.verificar('una niñera no es de ninguna, no lee nada ni pide links',
  public.ninera_actual() is not null and public.familia_actual() is null and public.familia_activar_app() is null
  and (select count(*) = 0 from familia_cuentas) and (select count(*) = 0 from familia_invitaciones)
  and pg_temp.error_de($$select public.crear_invitacion_familia('e4000000-0000-4000-8000-000000000001')$$) = 'no_autorizada');
select pg_temp.sesion('e1000000-0000-4000-8000-000000000005');
select pg_temp.verificar('una cuenta sin ficha, de ninguna', public.familia_actual() is null);
select pg_temp.sesion('e1000000-0000-4000-8000-000000000006');
select pg_temp.verificar('vinculada también a una niñera (de baja): no entra como familia', public.familia_actual() is null);
select pg_temp.sesion('e1000000-0000-4000-8000-000000000007');
select pg_temp.verificar('vinculada también a una admin (de baja): tampoco', public.familia_actual() is null);
select pg_temp.sesion(null);
select pg_temp.verificar('sin nadie en la sesión, ninguna', public.familia_actual() is null and public.familia_activar_app() is null);
reset role;
select pg_temp.verificar('la fecha del ingreso quedó solo en la madre',
  (select array_agg(id::text) = array['e4000000-0000-4000-8000-000000000001'] from familia_cuentas where app_activada_en is not null));
update familia_cuentas set app_activada_en = '2026-12-01' where id = 'e4000000-0000-4000-8000-000000000001';

-- Dada de baja: pierde el acceso en el momento, con la sesión abierta; el padre sigue
update familia_cuentas set activa = false where id = 'e4000000-0000-4000-8000-000000000002';
set local role authenticated;
select pg_temp.sesion('e1000000-0000-4000-8000-000000000002');
select pg_temp.verificar('dado de baja: ya no es de la familia', public.familia_actual() is null and public.familia_activar_app() is null);
select pg_temp.sesion('e1000000-0000-4000-8000-000000000001');
select pg_temp.verificar('la madre sigue, y volver a entrar no pisa la primera fecha',
  public.familia_actual() is not null and public.familia_activar_app() = '2026-12-01'::timestamptz);

-- El celular estaba mal y esa persona ya había entrado: corregirlo le corta el acceso y borra su cuenta. Con las cruzadas
-- por error solo desvincula.
select pg_temp.sesion('e1000000-0000-4000-8000-0000000000a1');
update familia_cuentas set celular = '59899100021' where id = 'e4000000-0000-4000-8000-000000000001';
update familia_cuentas set celular = '59899100026' where id = 'e4000000-0000-4000-8000-000000000006';
create temp table corregido as select * from public.crear_invitacion_familia('e4000000-0000-4000-8000-000000000001');
select pg_temp.verificar('el link nuevo es de alta, no de cambio de contraseña', (select not es_reset from corregido));
select pg_temp.sesion('e1000000-0000-4000-8000-000000000001');
select pg_temp.verificar('corregido el celular, la sesión vieja ya no es de la familia', public.familia_actual() is null);
reset role;
select pg_temp.verificar('se fue la cuenta del número equivocado y la ficha queda lista para otra; la niñera conserva la suya',
  not exists (select 1 from auth.users where id = 'e1000000-0000-4000-8000-000000000001')
  and exists (select 1 from auth.users where id = 'e1000000-0000-4000-8000-000000000006')
  and (select count(*) = 2 and bool_and(user_id is null and app_activada_en is null) from familia_cuentas where celular in ('59899100021', '59899100026')));
-- Si la cuenta se borra desde el panel de Supabase, la ficha queda sin cuenta y nada se rompe.
insert into auth.users (id, email) values ('e1000000-0000-4000-8000-000000000001', '01@ejemplo.invalid');
update familia_cuentas set user_id = 'e1000000-0000-4000-8000-000000000001' where id = 'e4000000-0000-4000-8000-000000000001';
delete from auth.users where id = 'e1000000-0000-4000-8000-000000000001';
select pg_temp.verificar('borrada desde Auth, la ficha queda', (select user_id is null from familia_cuentas where id = 'e4000000-0000-4000-8000-000000000001'));
set local role authenticated;

-- Borrar, como lo hace el panel: un adulto y una familia entera
select pg_temp.sesion('e1000000-0000-4000-8000-0000000000a1');
select pg_temp.verificar('la admin borra un adulto y una familia',
  pg_temp.filas($$delete from familia_cuentas where id = 'e4000000-0000-4000-8000-000000000002'$$) = 1
  and pg_temp.filas($$delete from familias where id = 'e2000000-0000-4000-8000-000000000002'$$) = 1);
reset role;
select pg_temp.verificar('se van sus cuentas; quedan la niñera y la admin vinculadas por error',
  (select array_agg(right(id::text, 2) order by id) = array['04', '05', '06', '07', 'a1'] from auth.users where id::text like 'e1000000%'));
select pg_temp.verificar('y sus links', not exists (select 1 from familia_invitaciones where cuenta_id = 'e4000000-0000-4000-8000-000000000003'));

rollback;
