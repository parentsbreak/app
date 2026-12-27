-- DESHACER de 20261229_cuentas_familias.sql. Si ya hay familias con cuenta, frena sin tocar nada: borrar las tablas las
-- dejaría sin poder entrar y con la cuenta suelta en Auth. En ese caso hay que decidir antes qué se hace con ellas.
begin;
do $$ begin
  if exists (select 1 from public.familia_cuentas where user_id is not null) then
    raise exception 'Hay familias con cuenta: no se deshace.';
  end if;
end $$;
drop table public.familia_invitaciones;
drop table public.familia_cuentas;
drop function public.crear_invitacion_familia(uuid);
drop function public.familia_activar_app();
drop function public.familia_actual();
drop function public.familia_cuenta_actual();
drop function public.mail_sintetico_familia(text);
drop function public.familia_cuentas_cortar_acceso();
drop function public.familia_cuentas_borrar_cuenta();
commit;
