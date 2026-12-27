-- DESHACER de 20261227_registro_errores.sql. Se pierden los errores anotados; la app sigue igual (si no
-- puede anotar, no dice nada).
begin;
drop function public.registrar_error(text, text, text, text, text, text, text);
drop function public.limpiar_error(text);
drop table public.errores_app;
delete from public.avisos where tipo = 'errores';
commit;
