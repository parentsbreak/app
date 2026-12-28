-- ============================================================================
-- Migración 02/01/2027: avisos al celular de una familia (app de madres).
--
-- La cola de avisos suma un destinatario más, la familia, y dos disparadores: un mensaje del equipo y un pedido de la app
-- que se confirma. Va después de 20270101_mensajes_familia, y con la función enviar-avisos que sabe mandarlos: la de antes
-- los marcaría enviados sin mandarlos.
--
-- Compatible con la app publicada: la columna es nueva y puede ir vacía, y ninguna familia tiene cuenta todavía. No toca
-- filas: no hace falta respaldo. Se deshace con 20270102_avisos_familia_DESHACER.sql.
-- ============================================================================
begin;

alter table public.avisos add column para_familia_id uuid;
alter table public.avisos add constraint avisos_para_familia_id_fkey FOREIGN KEY (para_familia_id) REFERENCES public.familias(id) ON DELETE CASCADE;
alter table public.avisos drop constraint avisos_un_destinatario;
alter table public.avisos add constraint avisos_un_destinatario CHECK (num_nonnulls(para_ninera_id, para_admin, para_familia_id) = 1);
create index idx_avisos_familia on public.avisos using btree (para_familia_id) where (para_familia_id is not null);

-- ---- Avisos al celular de una familia (28/12/2026, 20270102_avisos_familia) ----
-- Le llegan a cada adulto activo que los tenga prendidos (enviar-avisos busca sus dispositivos). La madre no lee la tabla.
create or replace function public.encolar_aviso_familia(p_clave text, p_familia_id uuid, p_tipo text, p_titulo text, p_cuerpo text, p_url text)
returns void
language sql
volatile
security definer
set search_path to 'public'
as $function$
  insert into public.avisos (clave, para_familia_id, tipo, titulo, cuerpo, url) values (p_clave, p_familia_id, p_tipo, p_titulo, p_cuerpo, p_url)
  on conflict (clave) do nothing
$function$;
revoke execute on function public.encolar_aviso_familia(text, uuid, text, text, text, text) from public, anon, authenticated;

-- El equipo le escribió. tipo 'chat': si el celular está apagado, el aviso vence al día siguiente.
create or replace function public.familia_mensajes_avisar()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  perform public.encolar_aviso_familia('familia:mensaje:' || new.id, new.familia_id, 'chat', 'Te escribió el equipo',
    new.autor || ': ' || left(new.texto, 120), '?ir=mensajes');
  return null;
exception when others then
  raise warning 'familia_mensajes_avisar: no se encoló el aviso (%)', sqlerrm; -- un aviso nunca frena un guardado
  return null;
end
$function$;
revoke execute on function public.familia_mensajes_avisar() from public, anon, authenticated;
create trigger familia_mensajes_avisar after insert on public.familia_mensajes
  for each row when (new.de = 'admin') execute function public.familia_mensajes_avisar();

-- Ya hay quien vaya a algo que pidió por la app, una sola vez. Se mira el registro y no el estado del pedido: "Asignar" lo
-- confirma primero, y si después falla algo lo vuelve atrás. Lo que se arregló por WhatsApp no avisa, y una cancelación
-- tampoco: eso lo cuenta el equipo. Sin el nombre de la niñera: puede cambiar después.
create or replace function public.pedido_familia_avisar_confirmado()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_id uuid;
begin
  if new.fecha < public.hoy_mvd() then return null; end if;
  select p.id into v_id from public.pedidos_familia p where p.solicitud_id = new.solicitud_id and p.familia_id = new.familia_id and p.cancelado_en is null;
  if not found then return null; end if;
  perform public.encolar_aviso_familia('familia:pedido:' || v_id || ':confirmado', new.familia_id, 'pedido',
    case when new.tipo = 'traslado' then 'Tu traslado está confirmado' else 'Tu pedido está confirmado' end,
    public.dia_corto_texto(new.fecha) || coalesce(' a las ' || to_char(new.hora_inicio, 'HH24:MI'), '') || '. Entrá para ver quién va.', './');
  return null;
exception when others then
  raise warning 'pedido_familia_avisar_confirmado: no se encoló el aviso (%)', sqlerrm; -- un aviso nunca frena un guardado
  return null;
end
$function$;
revoke execute on function public.pedido_familia_avisar_confirmado() from public, anon, authenticated;
create trigger pedido_familia_avisar_confirmado after insert on public.sittings_traslados
  for each row when (new.solicitud_id is not null and new.ninera_nombre is not null and not new.cancelado)
  execute function public.pedido_familia_avisar_confirmado();

commit;
