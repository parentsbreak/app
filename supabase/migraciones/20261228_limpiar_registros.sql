-- ============================================================================
-- Migración 28/12/2026: borrar solos el registro viejo del cron y los avisos viejos.
--
-- La migración no borra nada: lo hace la primera corrida, a las 03:30 de la noche siguiente. Al 27/12/2026 eso son unas
-- 86.000 filas del registro del cron (de septiembre a la fecha) y ningún aviso. No vuelven: es un registro de "corrió
-- bien", sin datos de nadie. Anda con la app publicada hoy.
-- Se deshace con 20261228_limpiar_registros_DESHACER.sql (deja de borrar; lo borrado no vuelve).
-- ============================================================================
begin;

-- Limpieza de cada noche (28/12/2026): el cron de avisos corre cada minuto y deja 1.440 filas por día en
-- cron.job_run_details, y los avisos se guardaban para siempre.
--   - Registro del cron: quedan los últimos 7 días.
--   - Avisos: quedan 180 días (las apps muestran los últimos 50; el panel, los de 3 días). Los de la guía y del carsitting no se
--     borran: su clave es la que evita volver a mandar "Te falta la guía" o "Completa tus datos". La temporada mira los de
--     octubre a diciembre del mismo año: con 180 días le alcanza. Un aviso programado cuenta desde que tiene que salir.
create or replace function public.limpiar_registros(p_ahora timestamp with time zone default now())
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_cron integer;
  v_avisos integer;
begin
  delete from cron.job_run_details where coalesce(end_time, start_time) < p_ahora - interval '7 days';
  get diagnostics v_cron = row_count;
  delete from public.avisos
   where greatest(creado_en, enviar_desde) < p_ahora - interval '180 days' and tipo not in ('guia', 'carsitting');
  get diagnostics v_avisos = row_count;
  return jsonb_build_object('cron', v_cron, 'avisos', v_avisos);
end
$function$;
revoke execute on function public.limpiar_registros(timestamp with time zone) from public, anon, authenticated;

-- Todos los días a las 03:30 de Montevideo.
select cron.schedule('limpiar-registros', '30 6 * * *', $$select public.limpiar_registros();$$);

commit;
