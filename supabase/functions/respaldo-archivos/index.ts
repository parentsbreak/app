// Edge Function respaldo-archivos (27/12/2026): le da al respaldo diario (repo privado de backups,
// scripts/respaldar-archivos.sh) links de 10 minutos para bajar los archivos de los buckets privados
// (tickets, firmas, fotos propuestas). Existe para que ese repo no tenga la clave de servicio ni una
// clave S3, que además de leer pueden borrar todo Storage. Solo firma links de lectura: no lista, no
// escribe y no borra.
//
// Pide x-respaldo-secret = app_secrets 'respaldo_secret' (el respaldo la lee de la base). Sin esa
// clave, 401. verify_jwt = false como todas: quien llama no es una sesión.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { armarLinks, leerPedido } from "./firmar.ts";

const DURACION_SEGUNDOS = 600;

// Comparación en tiempo constante, igual que enviar-avisos.
function mismoSecreto(recibido: string | null, esperado: string | undefined): boolean {
  if (!esperado || !recibido) return false;
  const a = new TextEncoder().encode(recibido), b = new TextEncoder().encode(esperado);
  if (a.length !== b.length) return false;
  let dif = 0;
  for (let i = 0; i < a.length; i++) dif |= a[i] ^ b[i];
  return dif === 0;
}

const json = (cuerpo: unknown, status = 200) =>
  new Response(JSON.stringify(cuerpo), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

Deno.serve(async (req: Request) => {
  try {
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: secreto, error } = await sb.from("app_secrets").select("valor").eq("clave", "respaldo_secret").maybeSingle();
    if (error) throw error;
    if (!mismoSecreto(req.headers.get("x-respaldo-secret"), secreto?.valor)) return json({ error: "Unauthorized" }, 401);

    const archivos = leerPedido(await req.json().catch(() => null));
    if (!archivos) return json({ error: "Pedido inválido" }, 400);

    const links = await armarLinks(archivos, async (bucket, nombres) => {
      const { data, error } = await sb.storage.from(bucket).createSignedUrls(nombres, DURACION_SEGUNDOS);
      if (error) throw error;
      return data;
    });
    return json({ links });
  } catch (e) {
    console.error("respaldo-archivos", (e as { message?: unknown })?.message ?? String(e));
    return json({ error: "No se pudieron armar los links" }, 500);
  }
});
