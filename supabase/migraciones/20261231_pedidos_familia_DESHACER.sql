-- Deshace 20261231_pedidos_familia.sql. Se pierde lo que las familias escribieron al pedir; las solicitudes que ya entraron
-- a la Agenda quedan. Antes, publicar una app de madres que no use estas funciones, y deshacer 20270102_avisos_familia y
-- 20270101_mensajes_familia, que usan lo de acá: con el disparador del primero suelto fallaría cargar un registro.
begin;
drop function if exists public.familia_cancelar_pedido(uuid);
drop function if exists public.familia_pedir(uuid, jsonb);
drop function if exists public.familia_inicio();
drop function if exists public.familia_conocidas(uuid);
drop function if exists public.nombre_de_pila(text);
drop table if exists public.pedidos_familia;
commit;
