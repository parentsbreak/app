-- ============================================================================
-- Prueba de 20270102_avisos_familia.sql en un Postgres LOCAL (nunca en producción): cuándo se le avisa a una familia, y que
-- nadie más lea esos avisos. Datos inventados. Termina en rollback.
-- Uso: PGLITE_DIR=<carpeta con pglite> node scripts/probar-sql.mjs supabase/pruebas/avisos_familia.sql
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
create function pg_temp.sesion(p_user text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'email', 'x@ejemplo.invalid')::text, true)
$$;

-- a1 admin; 01 madre de la Uno; 02 niñera.
insert into auth.users (id, email) select ('f1000000-0000-4000-8000-0000000000' || x)::uuid, x || '@ejemplo.invalid' from unnest(array['a1', '01', '02']) x;
insert into usuarias_autorizadas (user_id, rol, activa) values ('f1000000-0000-4000-8000-0000000000a1', 'desarrollo', true);
insert into familias (id, nombre) values ('f2000000-0000-4000-8000-000000000001', 'Familia Prueba Uno');
insert into ninieras (nombre, activa, user_id) values ('Ana Ficticia', true, 'f1000000-0000-4000-8000-000000000002');
insert into familia_cuentas (familia_id, nombre, celular, user_id) values ('f2000000-0000-4000-8000-000000000001', 'Lucía Inventada', '59899100001', 'f1000000-0000-4000-8000-000000000001');

-- Mensajes
set local role authenticated;
select pg_temp.sesion('f1000000-0000-4000-8000-0000000000a1');
insert into familia_mensajes (familia_id, autor, texto) values ('f2000000-0000-4000-8000-000000000001', 'Admin Inventada', repeat('a', 300));
select pg_temp.verificar('la admin no ve los avisos de una familia en su campanita', (select count(*) = 0 from avisos));
select pg_temp.sesion('f1000000-0000-4000-8000-000000000001');
select public.familia_enviar_mensaje('f7000000-0000-4000-8000-000000000001', 'Gracias');
select pg_temp.verificar('la madre no lee la tabla', (select count(*) = 0 from avisos));
select pg_temp.verificar('ni encola avisos', pg_temp.error_de($$select public.encolar_aviso_familia('x', 'f2000000-0000-4000-8000-000000000001', 'chat', 'x', 'x', 'x')$$) like '%permission denied%');
select pg_temp.sesion('f1000000-0000-4000-8000-000000000002');
select pg_temp.verificar('la niñera tampoco los ve', (select count(*) = 0 from avisos));
reset role;
select pg_temp.verificar('lo que escribe el equipo avisa a la familia, recortado; lo de ella, solo al equipo',
  (select count(*) = 1 and bool_and(tipo = 'chat' and cuerpo = 'Admin Inventada: ' || repeat('a', 120) and url = '?ir=mensajes' and enviado_en is null) from avisos where para_familia_id = 'f2000000-0000-4000-8000-000000000001')
  and (select count(*) = 1 from avisos where para_admin = 'todas'));
delete from avisos;

-- Pedidos: uno de la app, uno por WhatsApp, uno viejo y uno que ella canceló
insert into solicitudes (id, familia_id, familia_nombre, tipo, fecha, hora_inicio, hora_fin)
  select ('f5000000-0000-4000-8000-00000000000' || n)::uuid, 'f2000000-0000-4000-8000-000000000001', 'Familia Prueba Uno', 'sitting', hoy_mvd() + dias, '20:00', '23:00'
    from (values (1, 3), (2, 4), (3, -1), (4, 5)) v(n, dias);
insert into pedidos_familia (id, familia_id, tipo, fecha, hora_inicio, hora_fin, chicos, huella, solicitud_id, cancelado_en)
  select ('f6000000-0000-4000-8000-00000000000' || n)::uuid, 'f2000000-0000-4000-8000-000000000001', 'puntual', hoy_mvd() + 3, '20:00', '23:00', '{}', 'x',
         ('f5000000-0000-4000-8000-00000000000' || n)::uuid, case when n = 4 then now() end from unnest(array[1, 3, 4]) n;
update solicitudes set estado = 'confirmada' where familia_id = 'f2000000-0000-4000-8000-000000000001';
select pg_temp.verificar('confirmado y todavía sin quién va: nada', (select count(*) = 0 from avisos where para_familia_id is not null));
create function pg_temp.registrar() returns void language sql as $$
  insert into sittings_traslados (tipo, fecha, hora_inicio, hora_fin, familia_id, familia_nombre, ninera_nombre, solicitud_id)
    select 'sitting', fecha, hora_inicio, hora_fin, familia_id, familia_nombre, 'Ana Ficticia', id from solicitudes where familia_id = 'f2000000-0000-4000-8000-000000000001'
$$;
select pg_temp.registrar();
select pg_temp.verificar('con el registro: solo el de la app que sigue en pie', (select count(*) = 1 and bool_and(clave = 'familia:pedido:f6000000-0000-4000-8000-000000000001:confirmado'
  and titulo = 'Tu pedido está confirmado' and cuerpo = dia_corto_texto(hoy_mvd() + 3) || ' a las 20:00. Entrá para ver quién va.') from avisos where para_familia_id is not null));
select pg_temp.registrar();
update solicitudes set estado = 'cancelada' where id = 'f5000000-0000-4000-8000-000000000001';
select pg_temp.verificar('volver a asignarlo o cancelarlo no manda otro', (select count(*) = 1 from avisos where para_familia_id is not null));

select pg_temp.verificar('un aviso tiene un solo destinatario', pg_temp.error_de($$insert into avisos (clave, para_admin, para_familia_id, tipo, titulo) values ('x', 'todas', 'f2000000-0000-4000-8000-000000000001', 'x', 'x')$$) like '%avisos_un_destinatario%'
  and pg_temp.error_de($$insert into avisos (clave, tipo, titulo) values ('x', 'x', 'x')$$) like '%avisos_un_destinatario%');
delete from familias where id = 'f2000000-0000-4000-8000-000000000001';
select pg_temp.verificar('al borrar la familia se van sus avisos', (select count(*) = 0 from avisos where para_familia_id is not null));

-- Un aviso nunca frena un guardado
insert into familias (id, nombre) values ('f2000000-0000-4000-8000-000000000002', 'Familia Prueba Dos');
alter table avisos rename to avisos_rota;
insert into familia_mensajes (familia_id, autor, texto) values ('f2000000-0000-4000-8000-000000000002', 'Admin Inventada', 'Hola');
select pg_temp.verificar('si la cola falla, el mensaje se guarda igual', (select count(*) = 1 from familia_mensajes where familia_id = 'f2000000-0000-4000-8000-000000000002'));

rollback;
