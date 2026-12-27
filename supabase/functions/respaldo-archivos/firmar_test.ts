// npx deno@2 test <copia fuera del repo>/respaldo-archivos/
import { assertEquals } from "jsr:@std/assert@1";
import { armarLinks, leerPedido, MAXIMO } from "./firmar.ts";

const a = (id: string, bucket: string, nombre: string) => ({ id, bucket, nombre });

Deno.test("leerPedido acepta la lista y rechaza lo demás", () => {
  const bien = [a("1", "comprobantes", "x/1.jpg")];
  assertEquals(leerPedido({ archivos: bien }), bien);
  for (const mal of [null, {}, { archivos: [] }, { archivos: "x" }, { archivos: [null] }, { archivos: [{ id: "1", bucket: "b" }] },
    { archivos: [a("1", "b", "")] }, { archivos: Array(MAXIMO + 1).fill(bien[0]) }]) assertEquals(leerPedido(mal), null);
});

Deno.test("un pedido por bucket y cada link con su id, aunque el nombre se repita", async () => {
  const pedidos: string[] = [];
  const links = await armarLinks([a("1", "uno", "f.png"), a("2", "dos", "f.png"), a("3", "uno", "g.png")], (bucket, nombres) => {
    pedidos.push(bucket);
    return Promise.resolve(nombres.map((n) => ({ path: n, signedUrl: `https://${bucket}/${n}` })));
  });
  assertEquals(pedidos, ["uno", "dos"]);
  assertEquals(links, { 1: "https://uno/f.png", 2: "https://dos/f.png", 3: "https://uno/g.png" });
});

Deno.test("el archivo que no se pudo firmar queda afuera", async () => {
  const links = await armarLinks([a("1", "uno", "f.png"), a("2", "uno", "borrado.png")], () =>
    Promise.resolve([{ path: "f.png", signedUrl: "https://x" }, { path: null, signedUrl: null }]));
  assertEquals(links, { 1: "https://x" });
});
