-- Deshace 20270101_mensajes_familia.sql. Se pierden los mensajes entre las familias y el equipo: antes, guardar una copia de la
-- tabla. Los avisos que ya salieron quedan.
begin;
drop function if exists public.familia_enviar_mensaje(uuid, text);
drop function if exists public.familia_mensajes_marcar_leidos(timestamp with time zone);
drop function if exists public.familia_mensajes_sin_leer();
drop function if exists public.familia_mensajes_leer(timestamp with time zone);
drop table if exists public.familia_mensajes;
commit;
