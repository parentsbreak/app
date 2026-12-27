// Lógica de respaldo-archivos sin red, para poder probarla (firmar_test.ts).

export type Archivo = { id: string; bucket: string; nombre: string };
export type Firmar = (bucket: string, nombres: string[]) => Promise<{ path: string | null; signedUrl: string | null }[]>;

// Más que esto en un pedido no es el respaldo diario.
export const MAXIMO = 1000;

export function leerPedido(cuerpo: unknown): Archivo[] | null {
  const lista = (cuerpo as { archivos?: unknown } | null)?.archivos;
  if (!Array.isArray(lista) || !lista.length || lista.length > MAXIMO) return null;
  const texto = (v: unknown) => typeof v === "string" && v !== "";
  return lista.every((a) => texto(a?.id) && texto(a?.bucket) && texto(a?.nombre)) ? lista : null;
}

// Un pedido por bucket. El archivo que no se pudo firmar (lo borraron recién) queda afuera: el script
// lo cuenta como "sin guardar" y la corrida termina en rojo.
export async function armarLinks(archivos: Archivo[], firmar: Firmar): Promise<Record<string, string>> {
  const porBucket = new Map<string, Archivo[]>();
  for (const a of archivos) porBucket.set(a.bucket, [...(porBucket.get(a.bucket) ?? []), a]);
  const links: Record<string, string> = {};
  await Promise.all([...porBucket].map(async ([bucket, suyos]) => {
    const firmados = await firmar(bucket, suyos.map((a) => a.nombre));
    const porNombre = new Map(firmados.map((f) => [f.path, f.signedUrl]));
    for (const a of suyos) {
      const url = porNombre.get(a.nombre);
      if (url) links[a.id] = url;
    }
  }));
  return links;
}
