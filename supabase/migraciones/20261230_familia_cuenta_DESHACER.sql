-- DESHACER de 20261230_familia_cuenta.sql. Antes, borrar la Edge Function familia-cuenta. Las cuentas ya creadas siguen.
begin;
drop function public.soltar_invitacion_familia(uuid, text);
drop function public.vincular_cuenta_familia(uuid, uuid, text);
drop function public.liberar_mail_familia(text, uuid);
commit;
