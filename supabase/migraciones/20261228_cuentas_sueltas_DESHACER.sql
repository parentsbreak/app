-- DESHACER de 20261228_cuentas_sueltas.sql. Antes, volver a publicar la versión anterior de ninera-cuenta. Las cuentas
-- que ya se borraron no vuelven: esa niñera necesita un link de invitación nuevo.
begin;
drop trigger ninieras_borrar_cuenta on public.ninieras;
drop function public.ninieras_borrar_cuenta();
drop function public.soltar_invitacion_ninera(uuid);
drop function public.liberar_mail_ninera(text, uuid);
commit;
