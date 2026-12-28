-- Deshace 20270104_guia_sin_repasos.sql: vuelve la fila 'guia' de app_config como estaba (con los repasos obligatorios).
-- Hay que volver también a la versión anterior de la app: la nueva no tiene la pantalla de los repasos.
begin;
update public.app_config c set valor = r.valor
  from public.respaldo_guia_20270104 r where c.id = 'guia' and r.id = 'guia';
drop table public.respaldo_guia_20270104;
commit;
