-- Registro de errores (27/12/2026), en un Postgres LOCAL:
--   PGLITE_DIR=<carpeta> node scripts/probar-sql.mjs supabase/pruebas/registro_errores.sql
-- Quién puede anotar, que no queden datos personales, que no se repita y a quién avisa. Todo inventado.
begin;
create function pg_temp.verificar(caso text, ok boolean) returns void language plpgsql as $$
begin if not coalesce(ok, false) then raise exception 'FALLA: %', caso; end if; raise notice 'ok: %', caso; end $$;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'duena@ejemplo.test'), ('00000000-0000-0000-0000-0000000000a2', 'desarrollo@ejemplo.test'),
  ('00000000-0000-0000-0000-0000000000a3', 'ninera@ejemplo.test'), ('00000000-0000-0000-0000-0000000000a4', 'nadie@ejemplo.test');
insert into usuarias_autorizadas (user_id, rol) values
  ('00000000-0000-0000-0000-0000000000a1', 'duena'), ('00000000-0000-0000-0000-0000000000a2', 'desarrollo');
insert into ninieras (nombre, activa, user_id) values ('Ana Ficticia', true, '00000000-0000-0000-0000-0000000000a3');

create function pg_temp.anotar(quien text, puerta text, donde text, mensaje text) returns text language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-0000000000' || quien)::text, true);
  set local role authenticated;
  begin
    perform public.registrar_error(puerta, 'base', donde, '23502', mensaje, 'agenda', 'iPhone de prueba');
  exception when others then reset role; return sqlerrm;
  end;
  reset role; return 'ok';
end $$;

select pg_temp.verificar('una cuenta sin rol no anota', pg_temp.anotar('a4', 'panel', 'POST familias', 'x falla') = 'no_autorizada');
select pg_temp.verificar('anon no la puede ejecutar', not has_function_privilege('anon', 'public.registrar_error(text,text,text,text,text,text,text)', 'execute'));
select pg_temp.verificar('la admin anota', pg_temp.anotar('a1', 'panel', 'POST asignaciones', 'null value in column "familia_id"') = 'ok');
select pg_temp.anotar('a1', 'panel', 'POST asignaciones', 'null value in column "familia_id"');
select pg_temp.verificar('el mismo error suma, no se repite', (select count(*) = 1 and max(veces) = 2 from errores_app));
select pg_temp.verificar('un solo aviso, y a desarrollo', (select count(*) = 1 and max(para_admin) = 'desarrollo@ejemplo.test' and max(titulo) = 'Error en el panel' from avisos where tipo = 'errores'));
select pg_temp.verificar('la niñera anota', pg_temp.anotar('a3', 'ninera', 'POST rpc/algo',
  'Key (celular)=(099123456) de ana@ejemplo.test 11111111-2222-3333-4444-555555555555 cuenta 0001234567') = 'ok');
select pg_temp.verificar('sin datos personales', (select mensaje = 'Key (celular)=(...) de <mail> <id> cuenta <numero>' from errores_app where puerta = 'ninera'));
select pg_temp.verificar('ni en un valor mal escrito', public.limpiar_error('invalid input syntax for type date: "Ana Ficticia"') = 'invalid input syntax for type date: ...');
select pg_temp.verificar('lo útil queda', public.limpiar_error('duplicate key value violates unique constraint "avisos_clave_key"') = 'duplicate key value violates unique constraint "avisos_clave_key"');

-- La lectura es solo de admins y nadie escribe directo.
create function pg_temp.ve(quien text) returns bigint language plpgsql as $$
declare n bigint; begin
  perform set_config('request.jwt.claims', json_build_object('sub', '00000000-0000-0000-0000-0000000000' || quien)::text, true);
  set local role authenticated; select count(*) into n from public.errores_app; reset role; return n; end $$;
select pg_temp.verificar('la admin los lee y la niñera no', pg_temp.ve('a1') = 2 and pg_temp.ve('a3') = 0);
select pg_temp.verificar('nadie escribe la tabla directo', not has_table_privilege('authenticated', 'public.errores_app', 'insert')
  and not has_table_privilege('authenticated', 'public.errores_app', 'update') and not has_table_privilege('authenticated', 'public.errores_app', 'delete'));

-- Vuelve después de una semana: avisa otra vez.
update errores_app set ultima_vez = now() - interval '8 days' where puerta = 'panel';
update avisos set clave = clave || ':vieja', creado_en = now() - interval '8 days' where titulo = 'Error en el panel';
select pg_temp.anotar('a1', 'panel', 'POST asignaciones', 'null value in column "familia_id"');
select pg_temp.verificar('si vuelve a la semana, avisa de nuevo', (select count(*) = 2 from avisos where titulo = 'Error en el panel'));

-- Topes: cinco avisos y cien errores distintos por día; lo de más de 90 días se borra.
update errores_app set ultima_vez = now() - interval '91 days' where puerta = 'ninera';
do $$ begin for i in 1..130 loop perform pg_temp.anotar('a1', 'panel', 'GET tabla_' || chr(65 + i % 26) || chr(65 + i / 26), 'falla'); end loop; end $$;
select pg_temp.verificar('como mucho cien por día', (select count(*) = 100 from errores_app));
select pg_temp.verificar('como mucho cinco avisos por día', (select count(*) = 5 from avisos where tipo = 'errores' and creado_en > now() - interval '1 day'));
select pg_temp.verificar('lo viejo se borró', not exists (select 1 from errores_app where puerta = 'ninera'));
rollback;
