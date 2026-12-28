-- ============================================================================
-- Prueba de 20261231_pedidos_familia.sql en un Postgres LOCAL (nunca en producción): qué ve la madre en su inicio, qué puede
-- pedir y cancelar, y que no llega a lo de otra familia ni pasando sus ids. Datos inventados. Termina en rollback.
-- Uso: PGLITE_DIR=<carpeta con pglite> node scripts/probar-sql.mjs supabase/pruebas/pedidos_familia.sql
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


-- a1 admin; 01 madre de la Uno; 03 madre de la Dos; 04 niñera; 05 cuenta sin ficha.
insert into auth.users (id, email) select ('e1000000-0000-4000-8000-0000000000' || x)::uuid, x || '@ejemplo.invalid' from unnest(array['a1', '01', '03', '04', '05']) x;
insert into usuarias_autorizadas (user_id, rol, activa) values ('e1000000-0000-4000-8000-0000000000a1', 'desarrollo', true);
insert into familias (id, nombre, zona) values
  ('e2000000-0000-4000-8000-000000000001', 'Familia Prueba Uno', 'Pocitos'), ('e2000000-0000-4000-8000-000000000002', 'Familia Prueba Dos', 'Malvín');
insert into hijos_familia (id, familia_id, nombre, orden, edad_declarada, edad_declarada_en) values
  ('e5000000-0000-4000-8000-000000000001', 'e2000000-0000-4000-8000-000000000001', 'Juana Inventada', 0, 3, hoy_mvd()),
  ('e5000000-0000-4000-8000-000000000002', 'e2000000-0000-4000-8000-000000000001', 'Tomás Inventado', 1, 6, hoy_mvd()),
  ('e5000000-0000-4000-8000-000000000003', 'e2000000-0000-4000-8000-000000000002', 'Chico Ajeno', 0, 5, hoy_mvd());
-- 04 y 05 fueron a la Uno; 06 tuvo un incidente ahí; 07 no volvería; 08 dada de baja; 09 solo fue a la Dos; 10 fue a la Uno, cancelado.
insert into ninieras (id, nombre, telefono, activa, user_id)
  select ('e3000000-0000-4000-8000-0000000000' || x)::uuid, nom, '099 000 0' || x, x <> '08', case when x = '04' then 'e1000000-0000-4000-8000-000000000004'::uuid end
    from (values ('04', 'Ana Ficticia'), ('05', 'Bea Ficticia'), ('06', 'Cira Ficticia'), ('07', 'Dora Ficticia'), ('08', 'Elsa Ficticia'), ('09', 'Fina Ficticia'), ('10', 'Gala Ficticia')) v(x, nom);
insert into familia_cuentas (id, familia_id, nombre, celular, user_id) values
  ('e4000000-0000-4000-8000-000000000001', 'e2000000-0000-4000-8000-000000000001', 'Madre Uno', '59899100001', 'e1000000-0000-4000-8000-000000000001'),
  ('e4000000-0000-4000-8000-000000000003', 'e2000000-0000-4000-8000-000000000002', 'Madre Dos', '59899100003', 'e1000000-0000-4000-8000-000000000003');

create function pg_temp.sitting(p_n int, p_familia int, p_ninera text, p_fecha date, p_cancelado boolean default false) returns void language sql as $$
  insert into sittings_traslados (id, familia_id, familia_nombre, ninera_id, ninera_nombre, tipo, fecha, hora_inicio, hora_fin, termina_dia_siguiente,
                                  cobro_familia, pago_ninera, estado, cancelado, notas, registrado_por)
  select ('e6000000-0000-4000-8000-0000000000' || lpad(p_n::text, 2, '0'))::uuid, f.id, f.nombre, n.id, n.nombre, 'sitting', p_fecha, '20:00', '00:30', true,
         98765, 87654, 'confirmado', p_cancelado, 'nota-interna-secreta', 'Paulina'
    from familias f, ninieras n
   where f.id = ('e2000000-0000-4000-8000-00000000000' || p_familia)::uuid and n.id = ('e3000000-0000-4000-8000-0000000000' || p_ninera)::uuid
$$;
select pg_temp.sitting(1, 1, '04', hoy_mvd() - 20), pg_temp.sitting(2, 1, '04', hoy_mvd() - 10), pg_temp.sitting(3, 1, '05', hoy_mvd() - 30),
       pg_temp.sitting(4, 1, '06', hoy_mvd() - 40), pg_temp.sitting(5, 1, '07', hoy_mvd() - 41), pg_temp.sitting(6, 1, '08', hoy_mvd() - 42),
       pg_temp.sitting(7, 2, '09', hoy_mvd() - 5), pg_temp.sitting(8, 1, '10', hoy_mvd() - 6, true),
       pg_temp.sitting(9, 1, '04', hoy_mvd() + 3), pg_temp.sitting(10, 1, '04', hoy_mvd() + 4, true), pg_temp.sitting(11, 2, '09', hoy_mvd() + 3);
insert into incidentes (ninera_id, familia_id, descripcion) values ('e3000000-0000-4000-8000-000000000006', 'e2000000-0000-4000-8000-000000000001', 'incidente-secreto');
insert into sitting_cierres (sitting_id, ninera_id, volveria) values ('e6000000-0000-4000-8000-000000000005', 'e3000000-0000-4000-8000-000000000007', false);

create function pg_temp.cuerpo(p_mas jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('tipo', 'puntual', 'fecha', public.hoy_mvd() + 7, 'hora_inicio', '20:00', 'hora_fin', '01:00',
    'chicos', jsonb_build_array('e5000000-0000-4000-8000-000000000001', 'e5000000-0000-4000-8000-000000000002')) || p_mas
$$;
create function pg_temp.idp(n int) returns uuid language sql as $$ select ('e7000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.falla(p_codigo text, p_mas jsonb) returns void language plpgsql as $$
declare v text := pg_temp.error_de(format('select public.familia_pedir(pg_temp.idp(90), pg_temp.cuerpo(%L))', p_mas));
begin perform pg_temp.verificar('no se puede pedir (' || p_codigo || '): ' || p_mas || ' dio ' || coalesce(v, 'ok'), v = p_codigo); end $$;

-- Permisos
select pg_temp.verificar('sin sesión no se ejecuta nada, y las internas tampoco con una cuenta',
  not has_function_privilege('anon', 'familia_inicio()', 'execute') and not has_function_privilege('anon', 'familia_pedir(uuid, jsonb)', 'execute')
  and not has_function_privilege('anon', 'familia_cancelar_pedido(uuid)', 'execute')
  and not has_function_privilege('authenticated', 'familia_conocidas(uuid)', 'execute') and not has_function_privilege('authenticated', 'nombre_de_pila(text)', 'execute'));
select pg_temp.verificar('nombre de pila: con espacios, vacío y null',
  nombre_de_pila('  María   Luz Prueba ') = 'María' and nombre_de_pila('  ') is null and nombre_de_pila(null) is null);

set local role authenticated;
do $$
declare v text;
begin
  foreach v in array array['e1000000-0000-4000-8000-0000000000a1', 'e1000000-0000-4000-8000-000000000004', 'e1000000-0000-4000-8000-000000000005', null] loop
    perform pg_temp.sesion(v);
    perform pg_temp.verificar('quien no es de una familia no ve ni pide nada: ' || coalesce(v, 'sin sesión'),
      public.familia_inicio() is null and pg_temp.error_de('select public.familia_pedir(pg_temp.idp(1), pg_temp.cuerpo())') = 'no_autorizada'
      and pg_temp.error_de('select public.familia_cancelar_pedido(pg_temp.idp(1))') = 'no_autorizada');
  end loop;
end $$;

-- El inicio
select pg_temp.sesion('e1000000-0000-4000-8000-000000000001');
select pg_temp.verificar('conocidas: solo activas que ya fueron, sin incidentes ni "no volvería", la que más fue primero',
  public.familia_inicio() -> 'conocidas' = '[{"id":"e3000000-0000-4000-8000-000000000004","nombre":"Ana","veces":2},{"id":"e3000000-0000-4000-8000-000000000005","nombre":"Bea","veces":1}]'::jsonb);
select pg_temp.verificar('chicos: los suyos, nombre de pila y edad',
  (select jsonb_agg(c - 'id') from jsonb_array_elements(public.familia_inicio() -> 'chicos') c) = '[{"nombre":"Juana","edad":3},{"nombre":"Tomás","edad":6}]'::jsonb);
select pg_temp.verificar('próximos: solo lo suyo, sin lo cancelado',
  (select array_agg(p ->> 'id') from jsonb_array_elements(public.familia_inicio() -> 'proximos') p) = array['e6000000-0000-4000-8000-000000000009']);
select pg_temp.verificar('el último para repetir', public.familia_inicio() #>> '{ultimo,ninera}' = 'Ana' and (public.familia_inicio() #>> '{ultimo,fecha}')::date = public.hoy_mvd() - 10);
select pg_temp.verificar('ni plata, ni apellidos, ni notas, ni teléfonos, ni nada de la otra familia',
  public.familia_inicio()::text !~* 'Ficticia|98765|87654|secret|099|Fina|Ajeno|Inventad|Paulina');

-- Lo que no se puede pedir
select pg_temp.falla('tipo', '{"tipo":"otro"}'), pg_temp.falla('tipo', '{"tipo":null}'), pg_temp.falla('invalido', '{"fecha":"ayer"}'), pg_temp.falla('invalido', '{"chicos":"x"}'),
  pg_temp.falla('fecha', '{"fecha":null}'), pg_temp.falla('fecha', jsonb_build_object('fecha', public.hoy_mvd() - 1)), pg_temp.falla('fecha', jsonb_build_object('fecha', public.hoy_mvd() + 200)),
  pg_temp.falla('horario', '{"hora_inicio":null}'), pg_temp.falla('horario', '{"hora_fin":null}'), pg_temp.falla('horario', '{"hora_fin":"20:00"}'),
  pg_temp.falla('dias', '{"tipo":"fijo"}'), pg_temp.falla('dias', '{"tipo":"fijo","dias":["Z"]}'), pg_temp.falla('ruta', '{"tipo":"traslado","origen":"  ","destino":"casa"}'),
  pg_temp.falla('largo', jsonb_build_object('nota', repeat('a', 501))), pg_temp.falla('chicos', '{"chicos":[]}'), pg_temp.falla('chicos', '{"chicos":[null]}'),
  pg_temp.falla('chicos', '{"chicos":["e5000000-0000-4000-8000-000000000003"]}'), pg_temp.falla('ninera', '{"preferidas":["e3000000-0000-4000-8000-000000000009"]}'),
  pg_temp.falla('ninera', '{"preferidas":["e3000000-0000-4000-8000-000000000006"]}'), pg_temp.falla('ninera', '{"preferidas":[null]}'),
  pg_temp.falla('ninera', '{"preferidas":["e3000000-0000-4000-8000-000000000004","e3000000-0000-4000-8000-000000000004"]}');
select pg_temp.verificar('sin id: invalido', pg_temp.error_de('select public.familia_pedir(null, pg_temp.cuerpo())') = 'invalido');
reset role;
select pg_temp.verificar('un pedido rechazado no deja nada', (select count(*) = 0 from pedidos_familia) and (select count(*) = 0 from solicitudes) and (select count(*) = 0 from avisos));

-- Un sitting, repetido por mala conexión
set local role authenticated;
select public.familia_pedir(pg_temp.idp(1), pg_temp.cuerpo('{"nota":" cenan antes ","preferidas":["e3000000-0000-4000-8000-000000000005","e3000000-0000-4000-8000-000000000004"]}'));
select public.familia_pedir(pg_temp.idp(1), pg_temp.cuerpo('{"nota":" cenan antes ","preferidas":["e3000000-0000-4000-8000-000000000005","e3000000-0000-4000-8000-000000000004"]}'));
select pg_temp.verificar('el mismo id con otra cosa: no finge que guardó el cambio', pg_temp.error_de('select public.familia_pedir(pg_temp.idp(1), pg_temp.cuerpo())') = 'ya_enviado');
reset role;
select pg_temp.verificar('un solo pedido, una solicitud sin asignar y un aviso',
  (select count(*) = 1 from pedidos_familia) and (select count(*) = 1 from solicitudes) and (select count(*) = 1 from avisos));
select pg_temp.verificar('la solicitud, como si la cargara una admin',
  (select s.estado = 'sin_asignar' and s.tipo = 'sitting' and s.zona = 'Pocitos' and s.termina_dia_siguiente and s.horario_aproximado and s.cobro_familia is null
      and s.ninera_pedida_id = 'e3000000-0000-4000-8000-000000000005' and s.notas_para_ninera is null and s.familia_nombre = 'Familia Prueba Uno'
      and s.notas = E'Pedido por la app.\nChicos: Juana, Tomás\nPrefiere: Bea Ficticia, Ana Ficticia\nDice: cenan antes' from solicitudes s));
select pg_temp.verificar('el aviso va a todas las admins y abre la solicitud',
  (select a.para_admin = 'todas' and a.para_ninera_id is null and a.titulo = 'Pedido nuevo de Familia Prueba Uno'
      and a.url = '?ir=agenda&solicitud=' || (select id from solicitudes) and a.cuerpo like '%de 20:00 a 01:00 del día siguiente. Lo mandó desde la app.' from avisos a));

-- Un traslado y un fijo
set local role authenticated;
select public.familia_pedir(pg_temp.idp(2), pg_temp.cuerpo('{"tipo":"traslado","origen":" El\n colegio ","destino":"Casa","recibe":"la abuela"}'));
select public.familia_pedir(pg_temp.idp(3), pg_temp.cuerpo('{"tipo":"fijo","dias":["M","L","L"],"hora_inicio":"16:00","hora_fin":"19:00"}'));
reset role;
select pg_temp.verificar('traslado: con su ruta y sin hora de fin; avisa que ya había otro a esa hora',
  (select s.tipo = 'traslado' and s.origen = 'El colegio' and s.destino = 'Casa' and s.hora_fin is null and not s.termina_dia_siguiente and s.notas like '%Los recibe: la abuela%'
     from solicitudes s join pedidos_familia p on p.solicitud_id = s.id where p.id = pg_temp.idp(2))
  and (select cuerpo like '%Ojo: ya había otro a esa hora.' from avisos where clave = 'admin:pedido_familia:' || pg_temp.idp(2)));
select pg_temp.verificar('fijo: no crea solicitud, avisa con los días en orden',
  (select solicitud_id is null and dias = array['L', 'M'] from pedidos_familia where id = pg_temp.idp(3)) and (select count(*) = 2 from solicitudes)
  and (select cuerpo like 'lunes, martes, de 16:00 a 19:00, a partir del %' and url = '?ir=agenda' from avisos where clave = 'admin:pedido_familia:' || pg_temp.idp(3)));

-- Estados
update solicitudes set estado = 'pendiente_confirmar' where id = (select solicitud_id from pedidos_familia where id = pg_temp.idp(1));
set local role authenticated;
select pg_temp.verificar('los tres se ven abiertos, cada uno con su estado',
  (select jsonb_object_agg(p ->> 'tipo', p ->> 'estado') from jsonb_array_elements(public.familia_inicio() -> 'pedidos') p) = '{"puntual":"buscando","traslado":"recibido","fijo":"recibido"}'::jsonb);
-- La otra familia
select pg_temp.sesion('e1000000-0000-4000-8000-000000000003');
select pg_temp.verificar('la otra familia no ve, no cancela ni pisa un pedido ajeno',
  public.familia_inicio() -> 'pedidos' = '[]'::jsonb and pg_temp.error_de('select public.familia_cancelar_pedido(pg_temp.idp(1))') = 'no_existe'
  and pg_temp.error_de($$select public.familia_pedir(pg_temp.idp(1), pg_temp.cuerpo('{"chicos":["e5000000-0000-4000-8000-000000000003"]}'))$$) = 'invalido');
select pg_temp.verificar('la madre no lee la tabla ni la escribe',
  (select count(*) = 0 from pedidos_familia) and pg_temp.filas('update pedidos_familia set resuelto_en = now()') = 0
  and pg_temp.error_de('delete from pedidos_familia') like '%permission denied%' and pg_temp.error_de('insert into pedidos_familia select * from pedidos_familia') like '%permission denied%');
select pg_temp.sesion('e1000000-0000-4000-8000-000000000004');
select pg_temp.verificar('una niñera tampoco', (select count(*) = 0 from pedidos_familia) and pg_temp.filas('update pedidos_familia set resuelto_en = now()') = 0);
select pg_temp.sesion('e1000000-0000-4000-8000-0000000000a1');
select pg_temp.verificar('la admin los lee, marca el fijo como resuelto y no puede cambiar lo que pidió la madre',
  (select count(*) = 3 from pedidos_familia) and pg_temp.filas($$update pedidos_familia set resuelto_en = now() where tipo = 'fijo'$$) = 1
  and pg_temp.error_de($$update pedidos_familia set nota = 'x'$$) like '%permission denied%');

-- Cancelar
select pg_temp.sesion('e1000000-0000-4000-8000-000000000001');
select pg_temp.verificar('un fijo ya resuelto no se cancela desde la app', pg_temp.error_de('select public.familia_cancelar_pedido(pg_temp.idp(3))') = 'ya_confirmado');
select public.familia_cancelar_pedido(pg_temp.idp(1));
select public.familia_cancelar_pedido(pg_temp.idp(1));
select pg_temp.verificar('reenviar uno cancelado: lo dice', pg_temp.error_de('select public.familia_pedir(pg_temp.idp(1), pg_temp.cuerpo())') = 'cancelado');
reset role;
select pg_temp.verificar('cancelar: la solicitud queda cancelada y sale un solo aviso',
  (select s.estado = 'cancelada' from solicitudes s join pedidos_familia p on p.solicitud_id = s.id where p.id = pg_temp.idp(1))
  and (select count(*) = 1 from avisos where clave like '%:cancelado' and para_admin = 'todas'));
update solicitudes set estado = 'confirmada' where id = (select solicitud_id from pedidos_familia where id = pg_temp.idp(2));
set local role authenticated;
select pg_temp.verificar('uno confirmado no se cancela, y ya no figura como pedido abierto',
  pg_temp.error_de('select public.familia_cancelar_pedido(pg_temp.idp(2))') = 'ya_confirmado' and public.familia_inicio() -> 'pedidos' = '[]'::jsonb);
reset role;
select pg_temp.verificar('sigue confirmado y sin cancelar',
  (select s.estado = 'confirmada' and p.cancelado_en is null from solicitudes s join pedidos_familia p on p.solicitud_id = s.id where p.id = pg_temp.idp(2)));

-- El tope: 15 por familia y por día (ya van 3)
set local role authenticated;
select count(public.familia_pedir(pg_temp.idp(n), pg_temp.cuerpo())) from generate_series(10, 21) n;
select pg_temp.falla('demasiados', '{}');

-- Una familia sin chicos cargados también puede pedir
reset role;
delete from hijos_familia where familia_id = 'e2000000-0000-4000-8000-000000000002';
set local role authenticated;
select pg_temp.sesion('e1000000-0000-4000-8000-000000000003');
select public.familia_pedir(pg_temp.idp(30), pg_temp.cuerpo('{"chicos":[]}'));
reset role;
select pg_temp.verificar('sin chicos cargados', (select chicos = '{}' from pedidos_familia where id = pg_temp.idp(30)));

-- Uno que ya pasó no se cancela, y la del último sitting deja de nombrarse si ya no la puede pedir
update pedidos_familia set fecha = hoy_mvd() - 2 where id = pg_temp.idp(30);
insert into sitting_cierres (sitting_id, ninera_id, volveria) values ('e6000000-0000-4000-8000-000000000002', 'e3000000-0000-4000-8000-000000000004', false);
set local role authenticated;
select pg_temp.verificar('cancelar uno pasado: no_existe', pg_temp.error_de('select public.familia_cancelar_pedido(pg_temp.idp(30))') = 'no_existe');
select pg_temp.sesion('e1000000-0000-4000-8000-000000000001');
select pg_temp.verificar('el último sin nombre si no la puede pedir', public.familia_inicio() -> 'ultimo' ->> 'fecha' is not null and public.familia_inicio() #>> '{ultimo,ninera}' is null);

rollback;
