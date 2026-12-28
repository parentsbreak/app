-- ============================================================================
-- Prueba de 20270101_mensajes_familia.sql en un Postgres LOCAL (nunca en producción): cada familia lee y escribe solo en su
-- conversación, y la admin contesta sin poder cambiar lo que dijo la madre. Datos inventados. Termina en rollback.
-- Uso: PGLITE_DIR=<carpeta con pglite> node scripts/probar-sql.mjs supabase/pruebas/mensajes_familia.sql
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

-- a1 admin; 01 madre y 02 padre de la Uno; 03 madre de la Dos; 04 niñera; 05 cuenta sin ficha.
insert into auth.users (id, email) select ('e1000000-0000-4000-8000-0000000000' || x)::uuid, x || '@ejemplo.invalid' from unnest(array['a1', '01', '02', '03', '04', '05']) x;
insert into usuarias_autorizadas (user_id, rol, activa) values ('e1000000-0000-4000-8000-0000000000a1', 'desarrollo', true);
insert into familias (id, nombre) values ('e2000000-0000-4000-8000-000000000001', 'Familia Prueba Uno'), ('e2000000-0000-4000-8000-000000000002', 'Familia Prueba Dos');
insert into ninieras (nombre, activa, user_id) values ('Ana Ficticia', true, 'e1000000-0000-4000-8000-000000000004');
insert into familia_cuentas (id, familia_id, nombre, celular, user_id)
  select ('e4000000-0000-4000-8000-0000000000' || x)::uuid, ('e2000000-0000-4000-8000-00000000000' || f)::uuid, nom, '598991000' || x, ('e1000000-0000-4000-8000-0000000000' || x)::uuid
    from (values ('01', 1, 'Lucía Inventada'), ('02', 1, 'Pablo Inventado'), ('03', 2, 'Marta Inventada')) v(x, f, nom);
create function pg_temp.idm(n int) returns uuid language sql as $$ select ('e7000000-0000-4000-8000-0000000000' || lpad(n::text, 2, '0'))::uuid $$;
create function pg_temp.textos() returns text language sql as $$ select string_agg(m ->> 'texto', '|') from jsonb_array_elements(public.familia_mensajes_leer()) m $$;

-- La madre escribe
set local role authenticated;
select pg_temp.sesion('e1000000-0000-4000-8000-000000000001');
select pg_temp.verificar('sin mensajes: lista vacía', public.familia_mensajes_leer() = '[]'::jsonb and public.familia_mensajes_sin_leer() = 0);
select pg_temp.verificar('escribe: vuelve el suyo, sin los blancos y con su nombre de pila',
  (select m ->> 'texto' = 'Hola' and m ->> 'autor' = 'Lucía' and (m ->> 'mio')::boolean and m ->> 'de' = 'familia' from public.familia_enviar_mensaje(pg_temp.idm(1), E'  Hola\n ') m));
select public.familia_enviar_mensaje(pg_temp.idm(1), 'Hola');
select pg_temp.verificar('el mismo id con otro texto: error', pg_temp.error_de($$select public.familia_enviar_mensaje(pg_temp.idm(1), 'Otro')$$) = 'id_repetido');
select pg_temp.verificar('vacío y largo: error', pg_temp.error_de($$select public.familia_enviar_mensaje(pg_temp.idm(9), E' \n ')$$) = 'mensaje_vacio'
  and pg_temp.error_de($$select public.familia_enviar_mensaje(pg_temp.idm(9), repeat('a', 2001))$$) = 'mensaje_largo');
reset role;
select pg_temp.verificar('un mensaje y un solo aviso a todas, que abre su conversación', (select count(*) = 1 from familia_mensajes)
  and (select count(*) = 1 and bool_and(para_admin = 'todas' and tipo = 'chat_familia' and titulo = 'Familia Prueba Uno' and cuerpo = 'Lucía: Hola'
         and url = '?ir=familias&mensajes=e2000000-0000-4000-8000-000000000001') from avisos));

-- La otra familia no llega, ni sabiendo el id
set local role authenticated;
select pg_temp.sesion('e1000000-0000-4000-8000-000000000003');
select pg_temp.verificar('la Dos no ve lo de la Uno', public.familia_mensajes_leer() = '[]'::jsonb);
select pg_temp.verificar('ni se queda con su id', pg_temp.error_de($$select public.familia_enviar_mensaje(pg_temp.idm(1), 'Hola')$$) = 'id_repetido');

-- La admin contesta
select pg_temp.sesion('e1000000-0000-4000-8000-0000000000a1');
insert into familia_mensajes (familia_id, autor, texto) values ('e2000000-0000-4000-8000-000000000001', 'Admin Inventada', '¡Hola!');
select pg_temp.verificar('la admin no se hace pasar por la madre ni cambia un texto',
  pg_temp.error_de($$insert into familia_mensajes (familia_id, de, autor, texto) values ('e2000000-0000-4000-8000-000000000001', 'familia', 'x', 'x')$$) like '%permission denied%'
  and pg_temp.error_de($$update familia_mensajes set texto = 'x'$$) like '%permission denied%' and pg_temp.error_de($$delete from familia_mensajes$$) like '%permission denied%');
select pg_temp.verificar('la admin marca leído', pg_temp.filas($$update familia_mensajes set leido_admin_en = now() where de = 'familia'$$) = 1);
-- En una transacción now() no avanza: se corre la hora para tener un orden.
reset role;
update familia_mensajes set creado_en = now() + interval '5 minutes' where de = 'admin';

-- El otro adulto ve la misma conversación
set local role authenticated;
select pg_temp.sesion('e1000000-0000-4000-8000-000000000002');
select pg_temp.verificar('el padre ve los dos, en orden, y ninguno es suyo', pg_temp.textos() = 'Hola|¡Hola!'
  and not exists (select 1 from jsonb_array_elements(public.familia_mensajes_leer()) m where (m ->> 'mio')::boolean));
select pg_temp.verificar('el padre no se queda con el id de la madre', pg_temp.error_de($$select public.familia_enviar_mensaje(pg_temp.idm(1), 'Hola')$$) = 'id_repetido');
select pg_temp.verificar('desde una hora: solo lo nuevo', jsonb_array_length(public.familia_mensajes_leer(now() + interval '3 minutes')) = 1);
select public.familia_mensajes_marcar_leidos(now());
select pg_temp.verificar('marcar hasta antes no marca el nuevo', public.familia_mensajes_sin_leer() = 1);
select pg_temp.sesion('e1000000-0000-4000-8000-000000000003');
select public.familia_mensajes_marcar_leidos(now() + interval '1 day');
select pg_temp.verificar('la Dos no cuenta los de la Uno', public.familia_mensajes_sin_leer() = 0);
select pg_temp.sesion('e1000000-0000-4000-8000-000000000002');
select pg_temp.verificar('ni los marca leídos', public.familia_mensajes_sin_leer() = 1);
select public.familia_mensajes_marcar_leidos(now() + interval '5 minutes');
select pg_temp.verificar('marcar hasta el último lo marca', public.familia_mensajes_sin_leer() = 0);

-- Nadie más
select pg_temp.verificar('la tabla no se lee directo', (select count(*) = 0 from familia_mensajes));
select pg_temp.sesion('e1000000-0000-4000-8000-000000000004');
select pg_temp.verificar('una niñera: nada', public.familia_mensajes_leer() is null and public.familia_mensajes_sin_leer() = 0 and (select count(*) = 0 from familia_mensajes)
  and pg_temp.error_de($$select public.familia_enviar_mensaje(pg_temp.idm(5), 'x')$$) = 'no_autorizada'
  and pg_temp.error_de($$insert into familia_mensajes (familia_id, autor, texto) values ('e2000000-0000-4000-8000-000000000001', 'x', 'x')$$) like '%row-level security%');
select pg_temp.sesion('e1000000-0000-4000-8000-000000000005');
select pg_temp.verificar('una cuenta sin ficha: nada', public.familia_mensajes_leer() is null and pg_temp.error_de($$select public.familia_enviar_mensaje(pg_temp.idm(5), 'x')$$) = 'no_autorizada');
reset role;
update familia_cuentas set activa = false where id = 'e4000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.sesion('e1000000-0000-4000-8000-000000000001');
select pg_temp.verificar('dada de baja, con la sesión abierta: nada', public.familia_mensajes_leer() is null and pg_temp.error_de($$select public.familia_enviar_mensaje(pg_temp.idm(6), 'x')$$) = 'no_autorizada');
set local role anon;
select pg_temp.verificar('sin cuenta: ni la función', pg_temp.error_de('select public.familia_mensajes_leer()') like '%permission denied%');
reset role;

-- El adulto se borra: lo que escribió queda, sin dueño
delete from familia_cuentas where id = 'e4000000-0000-4000-8000-000000000001';
select pg_temp.verificar('el mensaje queda', (select cuenta_id is null and autor = 'Lucía' from familia_mensajes where id = pg_temp.idm(1)));

-- El tope: 60 por hora y por familia, sin frenar un reintento
set local role authenticated;
select pg_temp.sesion('e1000000-0000-4000-8000-000000000003');
select count(public.familia_enviar_mensaje(pg_temp.idm(n), 'x')) from generate_series(30, 89) n;
select pg_temp.verificar('el 61 no entra, y reintentar el último sí', pg_temp.error_de($$select public.familia_enviar_mensaje(pg_temp.idm(90), 'x')$$) = 'demasiados'
  and pg_temp.error_de($$select public.familia_enviar_mensaje(pg_temp.idm(89), 'x')$$) is null);

rollback;
