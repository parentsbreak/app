-- Deshace 20270102_avisos_familia.sql. Se borran los avisos a familias (quedan sus mensajes y sus pedidos).
begin;
drop trigger if exists pedido_familia_avisar_confirmado on public.sittings_traslados;
drop trigger if exists familia_mensajes_avisar on public.familia_mensajes;
drop function if exists public.pedido_familia_avisar_confirmado();
drop function if exists public.familia_mensajes_avisar();
drop function if exists public.encolar_aviso_familia(text, uuid, text, text, text, text);
delete from public.avisos where para_familia_id is not null;
alter table public.avisos drop constraint avisos_un_destinatario;
alter table public.avisos drop column para_familia_id; -- con su índice y su clave foránea
alter table public.avisos add constraint avisos_un_destinatario CHECK (((para_ninera_id IS NULL) <> (para_admin IS NULL)));
commit;
