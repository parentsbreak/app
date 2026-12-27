-- DESHACER de 20261228_limpiar_registros.sql: deja de limpiar. Lo que ya se borró no vuelve.
begin;
select cron.unschedule('limpiar-registros');
drop function public.limpiar_registros(timestamp with time zone);
commit;
