// Lógica de ninera-cuenta (26/10/2026, fase 1): alta y cambio de contraseña de la cuenta de una
// niñera desde el link de invitación. Sin red: la base y Auth llegan en Deps (index.ts las
// conecta), así se prueba entera con dependencias de mentira (cuenta_test.ts).
//
// La niñera entra con su celular y una contraseña; por dentro, Supabase Auth guarda un mail
// sintético armado con el celular normalizado (docs de la fase 1, 4.1 y 5.2). Quien llama todavía
// no tiene cuenta: la credencial es el token del link (64 hex, lo genera crear_invitacion_ninera).
// Por eso las respuestas dicen lo mínimo: nunca el celular completo, el mail ni la contraseña.

// Tiene que ser igual a mail_sintetico_ninera() en la base (migración 20261026_cuentas_ninieras)
// y a MAIL_DOMINIO_NINERA en js/comun.js: si no, la app arma un mail y la cuenta tiene otro.
// `.invalid` es un dominio reservado que nunca va a existir: nadie recibe esos mails.
export const MAIL_DOMINIO_NINERA = "ninieras.parentsbreak.invalid";
// Mínimo de la contraseña (textos de la app de niñeras, sección 3).
export const MIN_PASSWORD = 8;

// Lo lee la niñera (la app lo muestra tal cual, 26/10/2026): en "tú" y sin nombrar a nadie del equipo.
const ERROR_INTERNO = "No pudimos crear tu cuenta. Avisa al equipo de Parents' Break.";
// Mensaje con el que crearUsuario / actualizarUsuario rechazan cuando Auth no acepta la contraseña
// (26/10/2026): Auth puede pedir más que MIN_PASSWORD (por ejemplo, si se sube el mínimo en el
// panel de Supabase). Es culpa de la contraseña, no del sistema: 400 password_corta, no 500.
export const ERROR_PASSWORD_DEBIL = "weak_password";

// Celular uruguayo normalizado a '598' + 8 dígitos que empiezan en 9, o null. La misma regla que
// normalizar_celular() en la base y normalizarCelular() en js/comun.js, con los mismos 11 casos de
// prueba: si cambia una, cambian las tres. Solo dígitos; se quita un 00 inicial; si empieza en
// 598, la parte local es el resto; de la parte local se quita un 0 inicial.
export function normalizarCelular(s: unknown): string | null {
  const digitos = (typeof s === "string" ? s : "").replace(/[^0-9]/g, "").replace(/^00/, "");
  const local = (digitos.startsWith("598") ? digitos.slice(3) : digitos).replace(/^0/, "");
  return /^9[0-9]{7}$/.test(local) ? "598" + local : null;
}

export function mailSintetico(celular: unknown): string | null {
  const n = normalizarCelular(celular);
  return n ? `${n}@${MAIL_DOMINIO_NINERA}` : null;
}

// La invitación con los datos de la ficha que hacen falta (join con ninieras en index.ts).
export type Invitacion = {
  id: string;
  ninera_id: string;
  nombre: string;
  telefono: string | null;
  user_id: string | null;
  activa: boolean;
  vence_en: string;
  usada_en: string | null;
  reemplazada_en: string | null;
};

export type Deps = {
  buscarInvitacion(token: string): Promise<Invitacion | null>;
  // Crea la cuenta de Auth ya confirmada y devuelve su id. El nombre (el de la ficha) va en
  // user_metadata con el ninera_id: la app lo lee de la sesión para saludar (27/10/2026), en
  // cualquier celular y en la app instalada, sin leer la ficha.
  crearUsuario(email: string, password: string, nineraId: string, nombre: string): Promise<string>;
  // Cambio de contraseña: también el mail, por si la admin le cambió el celular en la ficha, y el
  // nombre en user_metadata, por si lo corrigió.
  actualizarUsuario(userId: string, cambios: { password: string; email: string; nineraId: string; nombre: string }): Promise<void>;
  vincular(nineraId: string, userId: string): Promise<void>;
  // Borra la cuenta de Auth recién creada si no se pudo vincular a la ficha (26/10/2026): si
  // quedara, el próximo intento con el mismo link chocaría con el mail ya usado (email_exists).
  borrarUsuario(userId: string): Promise<void>;
  // Deja libre el mail para esta niñera (27/12/2026): si lo ocupa una cuenta que quedó suelta, sin ficha (un
  // alta que se cortó, o una niñera eliminada), la borra. false si es de otra niñera. userId: su propia
  // cuenta, si ya tiene, que no cuenta como ocupado.
  liberarMail(email: string, userId: string | null): Promise<boolean>;
  // Los avisos de los celulares donde estaba abierta la cuenta (27/12/2026). Las sesiones las cierra
  // Auth al cambiar la contraseña; sin esto, un celular perdido seguía recibiendo los avisos.
  quitarDispositivos(userId: string): Promise<void>;
  // Marca el link usado solo si nadie lo marcó antes; false si ya estaba usado (otro pedido con el
  // mismo link llegó al mismo tiempo y ganó) o si salió un link más nuevo.
  marcarUsada(invitacionId: string): Promise<boolean>;
  // Lo vuelve a dejar sin usar, para reintentar después de una falla (nunca revive un link viejo).
  soltarInvitacion(invitacionId: string): Promise<void>;
  ahora(): Date;
};

export type Respuesta = { status: number; cuerpo: Record<string, unknown> };

// POST {token} → datos para la bienvenida; POST {token, password} → crea la cuenta (o le cambia
// la contraseña si ya tenía) y devuelve el celular normalizado para que la app entre sola.
export async function procesarCuenta(deps: Deps, entrada: { token?: unknown; password?: unknown }): Promise<Respuesta> {
  const { token, password } = entrada;
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return { status: 400, cuerpo: { error: "token" } };
  try {
    const inv = await deps.buscarInvitacion(token);
    if (!inv) return { status: 404, cuerpo: { error: "no_existe" } };
    // Solo el último link de cada niñera sirve, una sola vez y hasta que vence (fase 1, 5.2).
    if (inv.usada_en || inv.reemplazada_en || new Date(inv.vence_en).getTime() <= deps.ahora().getTime()) {
      return { status: 410, cuerpo: { error: "vencido" } };
    }
    if (inv.activa === false) return { status: 403, cuerpo: { error: "inactiva" } };

    const celular = normalizarCelular(inv.telefono);
    if (password === undefined) {
      return {
        status: 200,
        cuerpo: {
          nombre: (inv.nombre || "").trim().split(/\s+/)[0],
          celular_mascarado: celular ? "••• " + celular.slice(-3) : "•••",
          es_reset: inv.user_id !== null,
        },
      };
    }
    // Solo espacios no cuenta como contraseña (26/10/2026); si pasa, se guarda tal cual se escribió.
    if (typeof password !== "string" || password.trim().length < MIN_PASSWORD) return { status: 400, cuerpo: { error: "password_corta" } };
    // crear_invitacion_ninera ya no deja invitar con un celular que no normaliza, pero la admin
    // pudo cambiarlo después de mandar el link.
    if (!celular) return { status: 409, cuerpo: { error: "celular_invalido" } };
    const email = `${celular}@${MAIL_DOMINIO_NINERA}`;

    const nombre = (inv.nombre || "").trim();
    // Primero la marca y después la cuenta (27/12/2026): con dos pedidos a la vez, los dos cambiaban la
    // contraseña y podía quedar la del que recibía "vencido". Ahora solo el que marca toca la cuenta.
    if (!(await deps.marcarUsada(inv.id))) return { status: 410, cuerpo: { error: "vencido" } };
    try {
      // Antes de tocar la cuenta y no después de la falla: al cambiar el mail, Auth no dice que está ocupado
      // (da un 500 sin código). Si es de otra niñera, lo tiene que corregir la admin en la ficha.
      if (!(await deps.liberarMail(email, inv.user_id))) {
        await deps.soltarInvitacion(inv.id);
        return { status: 409, cuerpo: { error: "celular_en_uso" } };
      }
      if (inv.user_id === null) {
        const userId = await deps.crearUsuario(email, password, inv.ninera_id, nombre);
        try {
          await deps.vincular(inv.ninera_id, userId);
        } catch (e) {
          // Sin vincular, la cuenta no sirve y deja el mail ocupado: se borra. Si borrarla también
          // falla, lo anota index.ts y el próximo intento la encuentra suelta (liberarMail).
          await deps.borrarUsuario(userId).catch(() => {});
          throw e;
        }
      } else {
        await deps.actualizarUsuario(inv.user_id, { password, email, nineraId: inv.ninera_id, nombre });
        await deps.quitarDispositivos(inv.user_id);
      }
    } catch (e) {
      // El link vuelve a servir para reintentar. Si soltarlo también falla, lo anota index.ts.
      await deps.soltarInvitacion(inv.id).catch(() => {});
      throw e;
    }
    return { status: 200, cuerpo: { celular } };
  } catch (e) {
    if (e instanceof Error && e.message === ERROR_PASSWORD_DEBIL) return { status: 400, cuerpo: { error: "password_corta" } };
    // El detalle lo anota index.ts (console.error), sin la contraseña.
    return { status: 500, cuerpo: { error: ERROR_INTERNO } };
  }
}
