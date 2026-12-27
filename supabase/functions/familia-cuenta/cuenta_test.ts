// Pruebas de cuenta.ts con dependencias de mentira y datos inventados. Desde una copia fuera del repo:
//   npx deno@2 test <copia>/familia-cuenta/
import { assertEquals, assertFalse } from "jsr:@std/assert@1";
import { type Deps, ERROR_PASSWORD_DEBIL, type Invitacion, procesarCuenta } from "./cuenta.ts";

const AHORA = new Date("2026-12-27T15:00:00Z");
const TOKEN = "a".repeat(64);
const CLAVE = "clave1234";
const invitacion = (cambios: Partial<Invitacion> = {}): Invitacion => ({
  id: "inv-1", cuenta_id: "adulto-1", nombre: "Marta Ficticia", celular: "59899100001", user_id: null, activa: true,
  vence_en: "2027-01-02T15:00:00Z", usada_en: null, reemplazada_en: null, ...cambios,
});

// Una base mínima: el link se marca y se suelta de verdad. falla: qué pasos tiran error.
function simulado(inv: Invitacion | null, falla: string[] = [], respuestas: { vincular?: boolean; liberarMail?: boolean } = {}, mensaje = "se cayó") {
  const orden: string[] = [];
  const claves: string[] = [];
  const paso = (nombre: string) => { orden.push(nombre); if (falla.includes(nombre)) throw new Error(mensaje); };
  const deps: Deps = {
    buscarInvitacion: async () => { paso("buscarInvitacion"); return inv && { ...inv }; },
    marcarUsada: async () => {
      paso("marcarUsada");
      if (!inv || inv.usada_en || inv.reemplazada_en) return false;
      inv.usada_en = AHORA.toISOString();
      return true;
    },
    soltarInvitacion: async () => { paso("soltarInvitacion"); if (inv) inv.usada_en = null; },
    liberarMail: async () => { paso("liberarMail"); return respuestas.liberarMail ?? true; },
    crearUsuario: async (email, password, nombre) => { paso("crearUsuario"); claves.push(password); assertEquals([email, nombre], ["59899100001@familias.parentsbreak.invalid", "Marta Ficticia"]); return "user-1"; },
    cambiarPassword: async (userId, password) => { paso("cambiarPassword"); assertEquals(userId, "user-9"); claves.push(password); },
    vincular: async (cuentaId, userId, celular) => { paso("vincular"); assertEquals([cuentaId, userId, celular], ["adulto-1", "user-1", "59899100001"]); return respuestas.vincular ?? true; },
    borrarUsuario: async (userId) => { paso("borrarUsuario"); assertEquals(userId, "user-1"); },
    quitarDispositivos: async (userId) => { paso("quitarDispositivos"); assertEquals(userId, "user-9"); },
    ahora: () => AHORA,
  };
  return { deps, orden, claves };
}
const conError = (status: number, codigo: string) => ({ status, cuerpo: { error: codigo } });

Deno.test("token con otra forma: 400 sin mirar la base", async () => {
  for (const token of [undefined, null, 5, "", "A".repeat(64), "a".repeat(63), TOKEN + "\n", { a: 1 }]) {
    const { deps, orden } = simulado(invitacion());
    assertEquals(await procesarCuenta(deps, { token }), conError(400, "token"));
    assertEquals(orden, []);
  }
});

Deno.test("link que no existe, usado, reemplazado, vencido o de alguien dado de baja: no entra ni con contraseña", async () => {
  const casos: [Invitacion | null, number, string][] = [
    [null, 404, "no_existe"], [invitacion({ usada_en: "2026-12-27T10:00:00Z" }), 410, "vencido"],
    [invitacion({ reemplazada_en: "2026-12-27T10:00:00Z" }), 410, "vencido"], [invitacion({ vence_en: AHORA.toISOString() }), 410, "vencido"],
    [invitacion({ activa: false }), 403, "inactiva"],
  ];
  for (const [inv, status, codigo] of casos) {
    for (const password of [undefined, CLAVE]) {
      const { deps, orden } = simulado(inv);
      assertEquals(await procesarCuenta(deps, { token: TOKEN, password }), conError(status, codigo));
      assertEquals(orden, ["buscarInvitacion"]);
    }
  }
});

Deno.test("bienvenida: nombre de pila y final del celular, sin gastar el link", async () => {
  const { deps, orden } = simulado(invitacion());
  const r = await procesarCuenta(deps, { token: TOKEN });
  assertEquals(r, { status: 200, cuerpo: { nombre: "Marta", celular_mascarado: "••• 001", es_reset: false } });
  assertEquals(orden, ["buscarInvitacion"]);
  assertEquals((await procesarCuenta(simulado(invitacion({ user_id: "user-9" })).deps, { token: TOKEN })).cuerpo.es_reset, true);
});

Deno.test("contraseña corta, de espacios o que no es texto: 400, el link sigue sirviendo", async () => {
  for (const password of ["", "1234567", "          ", null, 12345678]) {
    const { deps, orden } = simulado(invitacion());
    assertEquals(await procesarCuenta(deps, { token: TOKEN, password }), conError(400, "password_corta"));
    assertEquals(orden, ["buscarInvitacion"]);
  }
});

Deno.test("contraseña de más de 72 bytes: 400 password_larga, el link sigue sirviendo", async () => {
  for (const [password, status] of [["a".repeat(72), 200], ["a".repeat(73), 400], ["ñ".repeat(36), 200], ["ñ".repeat(37), 400]] as const) {
    const { deps, orden } = simulado(invitacion());
    const r = await procesarCuenta(deps, { token: TOKEN, password });
    assertEquals(r.status, status);
    if (status === 400) assertEquals([r, orden], [conError(400, "password_larga"), ["buscarInvitacion"]]);
  }
});

Deno.test("alta: marca el link, crea la cuenta y la vincula", async () => {
  const { deps, orden, claves } = simulado(invitacion());
  const r = await procesarCuenta(deps, { token: TOKEN, password: "  con espacios  " });
  assertEquals(r, { status: 200, cuerpo: { celular: "59899100001" } });
  assertEquals(orden, ["buscarInvitacion", "marcarUsada", "liberarMail", "crearUsuario", "vincular"]);
  assertEquals(claves, ["  con espacios  "]);
});

Deno.test("cambio de contraseña: sobre la misma cuenta, y saca los avisos de los otros celulares", async () => {
  const { deps, orden } = simulado(invitacion({ user_id: "user-9" }));
  assertEquals((await procesarCuenta(deps, { token: TOKEN, password: CLAVE })).status, 200);
  assertEquals(orden, ["buscarInvitacion", "marcarUsada", "liberarMail", "cambiarPassword", "quitarDispositivos"]);
});

Deno.test("dos pedidos a la vez con el mismo link: uno solo toca la cuenta", async () => {
  for (const user_id of [null, "user-9"]) {
    const { deps, claves } = simulado(invitacion({ user_id }));
    const rs = await Promise.all(["clave-uno", "clave-dos"].map((password) => procesarCuenta(deps, { token: TOKEN, password })));
    assertEquals(rs.map((r) => r.status).sort(), [200, 410]);
    assertEquals(claves, [["clave-uno", "clave-dos"][rs.findIndex((r) => r.status === 200)]]);
  }
});

Deno.test("si una admin corrige el celular en el medio: borra la cuenta y el link no vuelve a servir", async () => {
  const inv = invitacion();
  const { deps, orden } = simulado(inv, [], { vincular: false });
  assertEquals(await procesarCuenta(deps, { token: TOKEN, password: CLAVE }), conError(410, "vencido"));
  assertEquals(orden.slice(-2), ["vincular", "borrarUsuario"]);
  assertEquals(inv.usada_en, AHORA.toISOString());
});

Deno.test("celular ocupado por otra persona: 409 y el link sigue sirviendo", async () => {
  const inv = invitacion();
  const { deps, orden } = simulado(inv, [], { liberarMail: false });
  assertEquals(await procesarCuenta(deps, { token: TOKEN, password: CLAVE }), conError(409, "celular_en_uso"));
  assertFalse(orden.includes("crearUsuario"));
  assertEquals(inv.usada_en, null);
});

Deno.test("si se cae cualquier paso: 500, sin cuenta a medias y el link sirve para reintentar", async () => {
  for (const [user_id, pasos] of [[null, ["buscarInvitacion", "marcarUsada", "liberarMail", "crearUsuario", "vincular"]], ["user-9", ["cambiarPassword", "quitarDispositivos"]]] as const) {
    for (const falla of pasos) {
      const inv = invitacion({ user_id });
      const { deps, orden } = simulado(inv, [falla]);
      const r = await procesarCuenta(deps, { token: TOKEN, password: CLAVE });
      assertEquals(r, conError(500, "interno"), falla);
      assertEquals(inv.usada_en, null, falla);
      assertEquals(orden.includes("borrarUsuario"), falla === "vincular");
    }
  }
  // Aunque tampoco se pueda limpiar.
  const { deps } = simulado(invitacion(), ["vincular", "borrarUsuario", "soltarInvitacion"]);
  assertEquals(await procesarCuenta(deps, { token: TOKEN, password: CLAVE }), conError(500, "interno"));
});

Deno.test("Auth no acepta la contraseña: 400 password_corta y el link sirve", async () => {
  for (const [user_id, paso] of [[null, "crearUsuario"], ["user-9", "cambiarPassword"]] as const) {
    const inv = invitacion({ user_id });
    const { deps } = simulado(inv, [paso], {}, ERROR_PASSWORD_DEBIL);
    assertEquals(await procesarCuenta(deps, { token: TOKEN, password: CLAVE }), conError(400, "password_corta"));
    assertEquals(inv.usada_en, null);
  }
});
