-- ============================================================================
-- Prueba de 20270103_mi_familia.sql en un Postgres LOCAL (nunca en producción): cada familia carga y ve solo lo suyo, y la niñera
-- lo recibe en la ficha de su sitting. Datos inventados. Termina en rollback.
-- Uso: PGLITE_DIR=<carpeta con pglite> node scripts/probar-sql.mjs supabase/pruebas/mi_familia.sql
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
insert into ninieras (id, nombre, activa, user_id) values ('e3000000-0000-4000-8000-000000000001', 'Ana Ficticia', true, 'e1000000-0000-4000-8000-000000000004');
update familias set direccion = 'Calle Inventada 1' where id = 'e2000000-0000-4000-8000-000000000001';
insert into familia_cuentas (id, familia_id, nombre, celular, user_id)
  select ('e4000000-0000-4000-8000-0000000000' || x)::uuid, ('e2000000-0000-4000-8000-00000000000' || f)::uuid, nom, '598991000' || x, ('e1000000-0000-4000-8000-0000000000' || x)::uuid
    from (values ('01', 1, 'Lucía Inventada'), ('02', 1, 'Pablo Inventado'), ('03', 2, 'Marta Inventada')) v(x, f, nom);

-- Ana: un sitting de hoy con la Uno. Una ficha vieja de otra niñera.
insert into sittings_traslados (id, tipo, familia_id, familia_nombre, ninera_id, ninera_nombre, fecha, hora_inicio, hora_fin, termina_dia_siguiente, cobro_familia, pago_ninera, estado, cancelado) values
  ('e5000000-0000-4000-8000-000000000001', 'sitting', 'e2000000-0000-4000-8000-000000000001', 'Familia Prueba Uno', 'e3000000-0000-4000-8000-000000000001', 'Ana Ficticia', public.hoy_mvd(), '10:00', '09:00', true, 600, 400, 'confirmado', false);
create function pg_temp.guardar(cambios jsonb, antes jsonb default '{}') returns text language sql as $$
  select pg_temp.error_de(format('select public.familia_guardar_ficha(%L, %L)', cambios, antes)) $$;
create function pg_temp.ve_ana() returns jsonb language sql as $$ select datos from public.ninera_ficha_familia('e5000000-0000-4000-8000-000000000001') $$;

-- Sin nada cargado
set local role authenticated;
select pg_temp.sesion('e1000000-0000-4000-8000-000000000004');
select pg_temp.verificar('sin nada, Ana no ve ficha', pg_temp.ve_ana() is null);
select pg_temp.sesion('e1000000-0000-4000-8000-000000000001');
select pg_temp.verificar('la madre ve su dirección y quiénes entran, ella primero', public.familia_ficha() = jsonb_build_object('direccion', 'Calle Inventada 1', 'datos', '{}'::jsonb,
  'adultos', '[{"nombre": "Lucía", "yo": true, "entro": true}, {"nombre": "Pablo", "yo": false, "entro": true}]'::jsonb));

-- Guarda
select pg_temp.verificar('guarda sin los blancos', public.familia_guardar_ficha('{"alergias": "  Maní \n", "salud": "Asperger"}', '{}') = '{"alergias": "Maní", "salud": "Asperger"}');
select pg_temp.verificar('reintentar lo mismo anda', pg_temp.guardar('{"alergias": "Maní"}') is null);
select pg_temp.verificar('la dirección, los chicos, una casilla, algo que no existe o que no es texto: no',
  (select bool_and(pg_temp.guardar(c::jsonb) = 'invalido') from unnest(array['{"direccion": "x"}', '{"chicos": "x"}', '{"c_llaves": "x"}', '{"nota": "x"}', '{"salud": true}', '{"salud": null}', '[]']) c));
select pg_temp.verificar('null y largo: error', pg_temp.guardar(null) = 'invalido' and pg_temp.guardar(jsonb_build_object('otros', repeat('a', 1001))) = 'largo');
select pg_temp.sesion('e1000000-0000-4000-8000-000000000002');
select pg_temp.verificar('el padre no pisa lo que no vio, ni se guarda el resto', pg_temp.guardar('{"comidas": "Todo", "alergias": "Nada"}') = 'cambio'
  and public.familia_ficha() -> 'datos' = '{"alergias": "Maní", "salud": "Asperger"}');
select pg_temp.verificar('viéndolo, sí', pg_temp.guardar('{"alergias": "Maní y nueces"}', '{"alergias": "Maní"}') is null);

-- Cada una lo suyo, y nadie más
select pg_temp.sesion('e1000000-0000-4000-8000-000000000003');
select pg_temp.verificar('la Dos no ve lo de la Uno', public.familia_ficha() -> 'datos' = '{}' and jsonb_array_length(public.familia_ficha() -> 'adultos') = 1);
select pg_temp.verificar('la tabla no se lee ni se escribe directo', (select count(*) = 0 from familia_fichas)
  and pg_temp.error_de($$update familia_fichas set datos = '{}'$$) like '%permission denied%' and pg_temp.error_de($$insert into familia_fichas (familia_id) values ('e2000000-0000-4000-8000-000000000002')$$) like '%permission denied%');
select pg_temp.verificar('la interna no se llama', pg_temp.error_de($$select * from public.ficha_familia_vigente('e2000000-0000-4000-8000-000000000001', null)$$) like '%permission denied%');
select pg_temp.sesion('e1000000-0000-4000-8000-000000000005');
select pg_temp.verificar('una cuenta sin ficha: nada', public.familia_ficha() is null and pg_temp.guardar('{"salud": "x"}') = 'no_autorizada');
select pg_temp.sesion('e1000000-0000-4000-8000-0000000000a1');
select pg_temp.verificar('la admin la lee y no la cambia', (select count(*) = 1 from familia_fichas) and pg_temp.error_de($$update familia_fichas set datos = '{}'$$) like '%permission denied%'
  and pg_temp.guardar('{"salud": "x"}') = 'no_autorizada');

-- Lo que ve la niñera
select pg_temp.sesion('e1000000-0000-4000-8000-000000000004');
select pg_temp.verificar('Ana ve lo de la madre, y no puede con las funciones de ella', pg_temp.ve_ana() = '{"alergias": "Maní y nueces", "salud": "Asperger"}'
  and public.familia_ficha() is null and pg_temp.guardar('{"salud": "x"}') = 'no_autorizada' and (select count(*) = 0 from familia_fichas));
select pg_temp.verificar('y su sitting avisa la necesidad', (select necesidades = '{autismo}' from public.ninera_mis_sittings()));
reset role;
insert into fichas_familia (familia_id, sitting_id, ninera_id, datos, actualizada_en) values
  ('e2000000-0000-4000-8000-000000000001', null, 'e3000000-0000-4000-8000-000000000001', '{"alergias": "Huevo", "sueno": "A las 21"}', now() - interval '1 day');
set local role authenticated;
select pg_temp.verificar('la madre es más nueva: gana lo suyo, y lo demás queda', pg_temp.ve_ana() = '{"alergias": "Maní y nueces", "salud": "Asperger", "sueno": "A las 21"}');
reset role;
update fichas_familia set actualizada_en = now() + interval '1 day';
set local role authenticated;
select pg_temp.verificar('la niñera es más nueva: gana lo de ella', pg_temp.ve_ana() = '{"alergias": "Huevo", "salud": "Asperger", "sueno": "A las 21"}');
reset role;
update fichas_familia set actualizada_en = now() - interval '1 day';
set local role authenticated;
select pg_temp.sesion('e1000000-0000-4000-8000-000000000001');
select pg_temp.verificar('la madre no ve lo de la niñera', not (public.familia_ficha()::text like '%A las 21%'));
select public.familia_guardar_ficha('{"alergias": ""}', '{"alergias": "Maní y nueces"}');
select pg_temp.sesion('e1000000-0000-4000-8000-000000000004');
select pg_temp.verificar('lo que la madre borra no tapa lo que anotó una niñera', pg_temp.ve_ana() ->> 'alergias' = 'Huevo');
-- La de su sitting
select public.ninera_guardar_ficha_familia('e5000000-0000-4000-8000-000000000001', '{"salud": "Bien", "c_llaves": true}');
reset role;
update fichas_familia set actualizada_en = now() - interval '2 hours' where sitting_id is not null;
set local role authenticated;
select pg_temp.verificar('la suya de hoy suma lo que la madre cambió después, y sigue siendo la suya', (select es_de_este_sitting and actualizada_en = now() - interval '2 hours'
  and datos = '{"salud": "Asperger", "c_llaves": true}' from public.ninera_ficha_familia('e5000000-0000-4000-8000-000000000001')));

-- Dada de baja y sin cuenta
reset role;
update familia_cuentas set activa = false where id = 'e4000000-0000-4000-8000-000000000001';
set local role authenticated;
select pg_temp.sesion('e1000000-0000-4000-8000-000000000001');
select pg_temp.verificar('dada de baja, con la sesión abierta: nada', public.familia_ficha() is null and pg_temp.guardar('{"salud": "x"}') = 'no_autorizada');
set local role anon;
select pg_temp.verificar('sin cuenta: ni las funciones', pg_temp.error_de('select public.familia_ficha()') like '%permission denied%' and pg_temp.guardar('{}') like '%permission denied%');
reset role;
delete from familias where id = 'e2000000-0000-4000-8000-000000000001';
select pg_temp.verificar('se va con la familia', (select count(*) = 0 from familia_fichas where familia_id = 'e2000000-0000-4000-8000-000000000001'));

rollback;
