-- ============================================================================
-- Migración 28/12/2026: la guía sin repasos y Protocolos por categorías (pedido de Paulina al probar la app).
--
-- Cambia una sola fila, app_config 'guia':
--   - modulos_obligatorios: de Protocolos y RCP a ninguno. Son los que piden un repaso aprobado; ahora alcanza con leer.
--   - lecciones_obligatorias: sale 'pr6' (quedó en una línea de "Las reglas que valen siempre") y entran 'pr8' (Cuidado en
--     casa) y 'pr9' (Traslados), que reparten lo que ya decía Protocolos.
--   - version_vigente: '2026.12', la de ninera/guia/contenido.json.
-- No toca el plazo ni la gracia, ni lo leído, los repasos aprobados o las firmas que ya hay. No cambia la estructura.
--
-- Se aplica junto con la publicación de la app nueva: la vieja no tiene pr8 ni pr9, así que con esto aplicado y la app
-- vieja nadie puede terminar la guía (las ya firmadas siguen igual). La fila anterior queda en
-- respaldo_guia_20270104. Prueba: supabase/pruebas/fase1_guia.sql. Deshacer: 20270104_guia_sin_repasos_DESHACER.sql.
-- ============================================================================
begin;

create table if not exists public.respaldo_guia_20270104 as
  select c.id, c.valor, now() as respaldado_en from public.app_config c where c.id = 'guia';
alter table public.respaldo_guia_20270104 enable row level security;
revoke all on public.respaldo_guia_20270104 from anon, authenticated;

update public.app_config
   set valor = valor || jsonb_build_object(
     'version_vigente', '2026.12',
     'modulos_obligatorios', jsonb_build_array(),
     'lecciones_obligatorias', jsonb_build_array(
       'pr1', 'pr2', 'pr3', 'pr4', 'pr5', 'pr7', 'pr8', 'pr9',
       'x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'x7', 'x8', 'x9', 'x10', 'x11', 'x12', 'x13'))
 where id = 'guia';

commit;
