// Altas con código de invitación de un solo uso, y gestión de quién tiene acceso.
// Las teles se conectan con un código corto y solo pueden leer.
// Hace su propia comprobación: "alta" y "tele" exigen un código válido; el resto, una sesión de una persona con acceso.
import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
class Aviso extends Error {}
const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const norm = (c: unknown) => String(c ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
async function hash(c: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(c));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function newCode(n = 16) {
  let s = "";
  while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(24))) if (b < 248 && s.length < n) s += ABC[b % 31];
  return s;
}
const mail = (e: unknown) => {
  const s = String(e ?? "").trim().toLowerCase();
  if (s.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw new Aviso("Escribe un correo válido.");
  return s;
};
const must = (r: { data: unknown; error: unknown }): unknown => { if (r.error) throw r.error; return r.data; };

async function alta(b: Record<string, unknown>) {
  const email = mail(b.email), password = String(b.password ?? "");
  if (password.length < 10 || password.length > 72) throw new Aviso("La contraseña debe tener entre 10 y 72 caracteres.");
  const code_hash = await hash(norm(b.code)), bad = "El código no es válido para ese correo, ha caducado o ya se ha usado.";
  const inv = must(await admin.from("invites").select("email").eq("code_hash", code_hash).eq("kind", "persona").is("used_at", null).gt("expires_at", new Date().toISOString()).maybeSingle()) as { email: string | null } | null;
  if (!inv || (inv.email && inv.email !== email)) throw new Aviso(bad);
  const member = must(await admin.from("members").select("user_id").eq("email", email).maybeSingle()) as { user_id: string } | null;
  // El código inicial, sin correo, solo sirve para el primer acceso.
  if (!inv.email) {
    const { count, error } = await admin.from("members").select("user_id", { count: "exact", head: true });
    if (error) throw error;
    if (count) throw new Aviso(bad);
  }
  const used = must(await admin.from("invites").update({ used_at: new Date().toISOString() }).eq("code_hash", code_hash).is("used_at", null).select("code_hash")) as unknown[];
  if (!used.length) throw new Aviso(bad);
  try {
    if (member) {
      must(await admin.auth.admin.updateUserById(member.user_id, { password }));
      return { ok: true };
    }
    let r = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (r.error && r.error.code === "email_exists") {
      // Alguien registró ese correo sin invitación: se descarta esa cuenta y sus sesiones.
      for (let page = 1; page <= 20; page++) {
        const { users } = must(await admin.auth.admin.listUsers({ page, perPage: 1000 })) as { users: { id: string; email?: string }[] };
        const u = users.find((x) => x.email?.toLowerCase() === email);
        if (u) { must(await admin.auth.admin.deleteUser(u.id)); break; }
        if (users.length < 1000) break;
      }
      r = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    }
    if (r.error) throw r.error;
    const { error } = await admin.from("members").insert({ user_id: r.data.user!.id, email });
    if (error) { await admin.auth.admin.deleteUser(r.data.user!.id); throw error; }
    return { ok: true };
  } catch (e) {
    await admin.from("invites").update({ used_at: null }).eq("code_hash", code_hash);
    if ((e as { code?: string }).code === "weak_password") throw new Aviso("Esa contraseña es demasiado fácil. Prueba otra más larga.");
    throw e;
  }
}

async function tele(b: Record<string, unknown>) {
  const now = new Date().toISOString();
  const used = must(await admin.from("invites").update({ used_at: now }).eq("code_hash", await hash(norm(b.code))).eq("kind", "tele").is("used_at", null).gt("expires_at", now).select("code_hash")) as unknown[];
  if (!used.length) throw new Aviso("El código no es válido o ha caducado. Crea otro en Configuración.");
  const email = `tele-${crypto.randomUUID()}@tele.invalid`, password = newCode(40);
  const r = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (r.error) throw r.error;
  const { error } = await admin.from("members").insert({ user_id: r.data.user!.id, email, role: "tele" });
  if (error) { await admin.auth.admin.deleteUser(r.data.user!.id); throw error; }
  return { email, password };
}

async function miembro(req: Request) {
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data } = await admin.auth.getUser(jwt);
  if (!data?.user) throw new Aviso("Vuelve a iniciar sesión.");
  const m = must(await admin.from("members").select("user_id,email").eq("user_id", data.user.id).eq("role", "editor").maybeSingle()) as { user_id: string; email: string } | null;
  if (!m) throw new Aviso("Tu correo no tiene acceso a este tablón.");
  return m;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const out = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, "Content-Type": "application/json" } });
  try {
    if (req.method !== "POST") return out({ error: "Método no permitido." }, 405);
    const b = await req.json().catch(() => ({}));
    if (b.action === "alta") return out(await alta(b));
    if (b.action === "tele") return out(await tele(b));
    const yo = await miembro(req);
    if (b.action === "lista") return out({ members: must(await admin.from("members").select("user_id,email,role,created_at").order("created_at")), me: yo.user_id });
    if (b.action === "invitar") {
      const email = mail(b.email), code = newCode();
      must(await admin.from("invites").delete().eq("email", email).eq("kind", "persona").is("used_at", null));
      must(await admin.from("invites").insert({ code_hash: await hash(code), email, created_by: yo.user_id, expires_at: new Date(Date.now() + 7 * 864e5).toISOString() }));
      return out({ code: code.match(/.{4}/g)!.join("-") });
    }
    if (b.action === "codigo-tele") {
      const code = newCode(8);
      must(await admin.from("invites").delete().eq("kind", "tele").is("used_at", null));
      must(await admin.from("invites").insert({ code_hash: await hash(code), kind: "tele", created_by: yo.user_id, expires_at: new Date(Date.now() + 30 * 6e4).toISOString() }));
      return out({ code: code.slice(0, 4) + "-" + code.slice(4) });
    }
    if (b.action === "quitar") {
      if (b.user_id === yo.user_id) throw new Aviso("No puedes quitarte el acceso a ti mismo.");
      const m = must(await admin.from("members").select("user_id,email").eq("user_id", String(b.user_id)).maybeSingle()) as { user_id: string; email: string } | null;
      if (!m) throw new Aviso("Esa persona ya no tiene acceso.");
      must(await admin.from("invites").delete().eq("email", m.email).is("used_at", null));
      must(await admin.auth.admin.deleteUser(m.user_id));
      return out({ ok: true });
    }
    throw new Aviso("Acción desconocida.");
  } catch (e) {
    if (e instanceof Aviso) return out({ error: e.message }, 400);
    console.error(e);
    return out({ error: "Ha fallado el servidor. Inténtalo de nuevo en un momento." }, 500);
  }
});
