// Edge Function familia-cuenta (27/12/2026, app de madres): quien abre familia/?i=<token> crea su cuenta o cambia su
// contraseña, con la clave de servicio. La lógica está en cuenta.ts; acá solo se conecta la base y Auth.
//
// Pública a propósito (verify_jwt = false, sin sesión): la credencial es el token del link, 64 hex al azar, una sola vez y
// 7 días (crear_invitacion_familia). Nunca se devuelve ni se anota la contraseña ni el celular completo antes de crearla.
// Pide las migraciones 20261229_cuentas_familias y 20261230_familia_cuenta.
// Opcional (Secrets): ORIGENES_PERMITIDOS, separados por coma, si la app se publica en otro dominio.
import { createClient } from "jsr:@supabase/supabase-js@2";
import { type Deps, ERROR_PASSWORD_DEBIL, type Invitacion, procesarCuenta } from "./cuenta.ts";

const ORIGENES = (Deno.env.get("ORIGENES_PERMITIDOS") || "https://parentsbreak.github.io")
  .split(",").map((o) => o.trim()).filter(Boolean);

function encabezados(origen: string | null): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": origen && ORIGENES.includes(origen) ? origen : ORIGENES[0],
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

type Adulto = { nombre: string; celular: string; user_id: string | null; activa: boolean };
type FilaInvitacion = Omit<Invitacion, keyof Adulto> & { familia_cuentas: Adulto | Adulto[] | null };

// Anota qué paso falló, sin los datos que se le pasaron (ahí van la contraseña y el celular).
function conRegistro<A extends unknown[], R>(paso: string, f: (...args: A) => Promise<R>): (...args: A) => Promise<R> {
  return async (...args: A) => {
    try {
      return await f(...args);
    } catch (e) {
      const err = e as { message?: unknown; code?: unknown; status?: unknown };
      console.error("familia-cuenta", paso, { mensaje: err?.message, codigo: err?.code, status: err?.status });
      throw e;
    }
  };
}

function errorDeAuth(error: { code?: unknown; message?: unknown }): Error {
  const debil = error.code === "weak_password" || (typeof error.message === "string" && error.message.includes("Password should be"));
  return debil ? new Error(ERROR_PASSWORD_DEBIL) : error as Error;
}

Deno.serve(async (req: Request) => {
  const h = encabezados(req.headers.get("origin"));
  const responder = (cuerpo: unknown, status = 200) => new Response(JSON.stringify(cuerpo), { status, headers: h });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (req.method !== "POST") return responder({ error: "metodo" }, 405);

  let cuerpo: { token?: unknown; password?: unknown } | null = null;
  try { cuerpo = await req.json(); } catch { /* responde abajo */ }
  if (!cuerpo || typeof cuerpo !== "object") return responder({ error: "token" }, 400);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const rpc = async (nombre: string, args: Record<string, unknown>) => {
    const { data, error } = await sb.rpc(nombre, args);
    if (error) throw error;
    return data;
  };

  const deps: Deps = {
    buscarInvitacion: conRegistro("buscarInvitacion", async (token: string): Promise<Invitacion | null> => {
      const { data, error } = await sb.from("familia_invitaciones")
        .select("id, cuenta_id, vence_en, usada_en, reemplazada_en, familia_cuentas ( nombre, celular, user_id, activa )")
        .eq("token", token).maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const { familia_cuentas, ...inv } = data as unknown as FilaInvitacion;
      const adulto = Array.isArray(familia_cuentas) ? familia_cuentas[0] : familia_cuentas;
      return adulto ? { ...inv, ...adulto } : null;
    }),
    marcarUsada: conRegistro("marcarUsada", async (invitacionId: string) => {
      const { data, error } = await sb.from("familia_invitaciones").update({ usada_en: new Date().toISOString() })
        .eq("id", invitacionId).is("usada_en", null).is("reemplazada_en", null).select("id");
      if (error) throw error;
      return data.length > 0;
    }),
    soltarInvitacion: conRegistro("soltarInvitacion", async (invitacionId: string, celular: string) => {
      await rpc("soltar_invitacion_familia", { p_id: invitacionId, p_celular: celular });
    }),
    liberarMail: conRegistro("liberarMail", async (email: string, userId: string | null) =>
      (await rpc("liberar_mail_familia", { p_mail: email, p_cuenta: userId })) === true),
    crearUsuario: conRegistro("crearUsuario", async (email: string, password: string, nombre: string) => {
      const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { nombre } });
      if (error) throw errorDeAuth(error);
      if (!data.user) throw new Error("Auth no devolvió la cuenta creada");
      return data.user.id;
    }),
    cambiarPassword: conRegistro("cambiarPassword", async (userId: string, password: string) => {
      const { error } = await sb.auth.admin.updateUserById(userId, { password });
      if (error) throw errorDeAuth(error);
    }),
    vincular: conRegistro("vincular", async (cuentaId: string, userId: string, celular: string) =>
      (await rpc("vincular_cuenta_familia", { p_cuenta_id: cuentaId, p_user_id: userId, p_celular: celular })) === true),
    borrarUsuario: conRegistro("borrarUsuario", async (userId: string) => {
      const { error } = await sb.auth.admin.deleteUser(userId);
      if (error) throw error;
    }),
    quitarDispositivos: conRegistro("quitarDispositivos", async (userId: string) => {
      const { error } = await sb.from("push_subscriptions").delete().eq("user_id", userId);
      if (error) throw error;
    }),
    ahora: () => new Date(),
  };

  const res = await procesarCuenta(deps, cuerpo);
  return responder(res.cuerpo, res.status);
});
