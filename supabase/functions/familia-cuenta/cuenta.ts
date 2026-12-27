// Lógica de familia-cuenta (27/12/2026, app de madres): alta y cambio de contraseña de un adulto de una familia desde el
// link de invitación. Sin red: la base y Auth llegan en Deps (index.ts las conecta), así se prueba entera
// (cuenta_test.ts). Mismo camino que ninera-cuenta, y más estricta: si el celular cambió en el medio, no vincula.
//
// Quien llama todavía no tiene cuenta: la credencial es el token del link. Por eso las respuestas dicen lo mínimo: nunca
// la familia, el celular completo antes de crear la contraseña, el mail ni la contraseña. Los errores van en código y los
// textos los pone la pantalla.

// Igual que mail_sintetico_familia() en la base (20261229_cuentas_familias).
export const MAIL_DOMINIO_FAMILIA = "familias.parentsbreak.invalid";
export const MIN_PASSWORD = 8;
// El tope de Auth, en bytes: una ñ o un acento cuentan dos. Pasado, Auth da un error que no dice que es la contraseña.
export const MAX_PASSWORD_BYTES = 72;
// Mensaje con el que crearUsuario / actualizarUsuario rechazan cuando Auth no acepta la contraseña.
export const ERROR_PASSWORD_DEBIL = "weak_password";

// La invitación con los datos del adulto (join con familia_cuentas en index.ts). El celular ya viene normalizado.
export type Invitacion = {
  id: string;
  cuenta_id: string;
  nombre: string;
  celular: string;
  user_id: string | null;
  activa: boolean;
  vence_en: string;
  usada_en: string | null;
  reemplazada_en: string | null;
};

export type Deps = {
  buscarInvitacion(token: string): Promise<Invitacion | null>;
  // Marca el link usado solo si nadie lo marcó ni lo anuló antes.
  marcarUsada(invitacionId: string): Promise<boolean>;
  // Lo deja sin usar para reintentar; la base no revive uno que ya no tiene que servir.
  soltarInvitacion(invitacionId: string, celular: string): Promise<void>;
  // Borra la cuenta suelta que ocupe el mail. false si es de otra persona.
  liberarMail(email: string, userId: string | null): Promise<boolean>;
  // El nombre va en user_metadata solo para saludar: lo puede editar su dueña, nunca sirve para autorizar.
  crearUsuario(email: string, password: string, nombre: string): Promise<string>;
  cambiarPassword(userId: string, password: string): Promise<void>;
  // false si mientras tanto cambió el celular, la dieron de baja o ya tiene cuenta.
  vincular(cuentaId: string, userId: string, celular: string): Promise<boolean>;
  borrarUsuario(userId: string): Promise<void>;
  // Los avisos de los celulares donde estaba abierta. Las sesiones las cierra Auth al cambiar la contraseña.
  quitarDispositivos(userId: string): Promise<void>;
  ahora(): Date;
};

export type Respuesta = { status: number; cuerpo: Record<string, unknown> };
const error = (status: number, codigo: string): Respuesta => ({ status, cuerpo: { error: codigo } });

// POST {token} → datos para la bienvenida; POST {token, password} → crea la cuenta (o le cambia la contraseña) y devuelve el
// celular para que la app entre sola.
export async function procesarCuenta(deps: Deps, entrada: { token?: unknown; password?: unknown }): Promise<Respuesta> {
  const { token, password } = entrada;
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token)) return error(400, "token");
  try {
    const inv = await deps.buscarInvitacion(token);
    if (!inv) return error(404, "no_existe");
    if (inv.usada_en || inv.reemplazada_en || new Date(inv.vence_en).getTime() <= deps.ahora().getTime()) return error(410, "vencido");
    if (!inv.activa) return error(403, "inactiva");

    const nombre = inv.nombre.trim();
    if (password === undefined) {
      return {
        status: 200,
        cuerpo: { nombre: nombre.split(/\s+/)[0], celular_mascarado: "••• " + inv.celular.slice(-3), es_reset: inv.user_id !== null },
      };
    }
    // Solo espacios no cuenta; si pasa, se guarda tal cual se escribió.
    if (typeof password !== "string" || password.trim().length < MIN_PASSWORD) return error(400, "password_corta");
    if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES) return error(400, "password_larga");

    // Primero la marca: con dos pedidos a la vez, solo el que la gana toca la cuenta.
    if (!(await deps.marcarUsada(inv.id))) return error(410, "vencido");
    try {
      const email = `${inv.celular}@${MAIL_DOMINIO_FAMILIA}`;
      if (!(await deps.liberarMail(email, inv.user_id))) {
        await deps.soltarInvitacion(inv.id, inv.celular);
        return error(409, "celular_en_uso");
      }
      if (inv.user_id === null) {
        const userId = await deps.crearUsuario(email, password, nombre);
        let vinculada = false;
        try {
          vinculada = await deps.vincular(inv.cuenta_id, userId, inv.celular);
        } finally {
          // Sin vincular no ve nada, pero deja el mail ocupado. Si borrarla falla, lo anota index.ts y el próximo intento la
          // encuentra suelta (liberarMail).
          if (!vinculada) await deps.borrarUsuario(userId).catch(() => {});
        }
        // Una admin cambió algo mientras se abría el link: no se suelta, tiene que mandar uno nuevo.
        if (!vinculada) return error(410, "vencido");
      } else {
        await deps.cambiarPassword(inv.user_id, password);
        await deps.quitarDispositivos(inv.user_id);
      }
    } catch (e) {
      await deps.soltarInvitacion(inv.id, inv.celular).catch(() => {});
      throw e;
    }
    return { status: 200, cuerpo: { celular: inv.celular } };
  } catch (e) {
    if (e instanceof Error && e.message === ERROR_PASSWORD_DEBIL) return error(400, "password_corta");
    // El detalle lo anota index.ts, sin la contraseña.
    return error(500, "interno");
  }
}
