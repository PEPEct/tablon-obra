// Avisos del tablón por Telegram. Atiende tres tipos de llamada, cada uno con su comprobación:
//  - Telegram (mensajes al bot): cabecera secreta derivada de la clave del bot.
//  - La base de datos (cambios y horarios): clave interna guardada en Vault.
//  - La web (conectar y desconectar): sesión de una persona con acceso.
import { createClient } from "npm:@supabase/supabase-js@2.120.1";

const URL_SB = Deno.env.get("SUPABASE_URL")!, WEB = "https://pepect.github.io/tablon-obra/";
const admin = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
class Aviso extends Error {}
// deno-lint-ignore no-explicit-any
type Obj = Record<string, any>;
const must = (r: { data: unknown; error: unknown }): unknown => { if (r.error) throw r.error; return r.data; };
const token = () => (Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "").trim();
async function hash(c: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(c));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const cut = (s: unknown, n: number) => { const x = String(s ?? ""); return x.length > n ? x.slice(0, n - 1) + "…" : x; };
const stopText = (t: Obj) => esc(cut(t.block + (t.blockNote ? ". " + t.blockNote : ""), 70));

async function tg(method: string, body: Obj = {}): Promise<Obj> {
  if (!token()) throw new Aviso("Falta guardar la clave del bot en Supabase.");
  let r: Obj;
  try {
    r = await (await fetch(`https://api.telegram.org/bot${token()}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
  } catch { throw new Error("Telegram no responde"); } // sin el error original: incluiría la clave
  if (!r.ok && (r.error_code === 401 || r.error_code === 404)) throw new Aviso("La clave del bot guardada en Supabase no es correcta.");
  return r;
}
async function send(chat_id: number, text: string) {
  const r = await tg("sendMessage", { chat_id, text, parse_mode: "HTML", link_preview_options: { is_disabled: true } });
  if (r.ok) return true;
  if (r.error_code === 403) await admin.from("telegram_links").delete().eq("chat_id", chat_id); // ha bloqueado el bot
  else console.error("Telegram:", r.error_code, r.description);
  return false;
}

// Fechas, siempre en hora de Madrid.
const iso = (d: Date) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(d);
const okd = (d: unknown): d is string => /^\d{4}-\d\d-\d\d$/.test(String(d ?? ""));
const add = (d: string, n: number) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const wk = (d: string) => add(d, -((new Date(d + "T12:00:00Z").getUTCDay() + 6) % 7));
const fmt = (d: string) => new Date(d + "T12:00:00Z").toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

async function board() {
  const rows: Obj[] = [];
  for (let a = 0;; a += 1000) {
    const d = must(await admin.from("docs").select("collection,id,data").order("collection").order("id").range(a, a + 999)) as Obj[];
    rows.push(...d);
    if (d.length < 1000) break;
  }
  const of = (c: string): Obj[] => rows.filter((r) => r.collection === c).map((r) => ({ ...r.data, id: r.id }));
  const folder: Obj = {};
  for (const f of of("folders")) folder[f.id] = f.name;
  const name: Obj = {}, two = of("config").find((c) => c.id === "people") ?? {}, ppl = of("people");
  for (const p of ppl.length ? ppl : [{ id: "a", name: two.a }, { id: "b", name: two.b }]) name[p.id] = p.name;
  return { tasks: of("tasks"), folder, name };
}
// Una tarea puede ser de varias personas: «whos» son todas y «who», la primera.
const whos = (t: Obj): string[] => Array.isArray(t.whos) && t.whos.includes(t.who) ? t.whos : t.who && t.who !== "n" ? [t.who] : [];
const line = (t: Obj, folder: Obj, extra = "") => `• ${esc(cut(t.title, 70))}${folder[t.folder] ? ` <i>(${esc(cut(folder[t.folder], 30))})</i>` : ""}${extra}`;
const list = (h: string, l: string[]) => l.length ? `\n\n<b>${h}</b>\n${l.slice(0, 7).join("\n")}${l.length > 7 ? `\n… y ${l.length - 7} más` : ""}` : "";

function diario(b: { tasks: Obj[]; folder: Obj }, person: string) {
  const t0 = iso(new Date()), open = b.tasks.filter((t) => t.status !== "done"), mine = open.filter((t) => whos(t).includes(person));
  const late = mine.filter((t) => okd(t.due) && t.due < t0), today = mine.filter((t) => t.due === t0), stop = mine.filter((t) => t.block);
  const free = open.filter((t) => t.due === t0 && !whos(t).length);
  return list("Para hoy", today.map((t) => line(t, b.folder, t.block ? " — frenada" : t.urgent ? " — urgente" : ""))) +
    list("Atrasadas", late.map((t) => line(t, b.folder, `, era para el ${fmt(t.due)}`))) +
    list("Frenadas", stop.map((t) => line(t, b.folder, `: ${stopText(t)}`))) +
    list("Para hoy y sin asignar", free.map((t) => line(t, b.folder)));
}
// Mismo cálculo que la web: cada fecha prevista es un compromiso.
function semanal(b: { tasks: Obj[]; folder: Obj }) {
  const t0 = iso(new Date()), w = wk(t0), why: Obj = {};
  let n = 0, ok = 0, pend = 0;
  const cause = (x: unknown) => { if (x) why[String(x)] = (why[String(x)] ?? 0) + 1; };
  for (const t of b.tasks) {
    for (const s of Array.isArray(t.slips) ? t.slips : []) if (okd(s?.due) && wk(s.due) === w) { n++; cause(s.why); }
    if (okd(t.due) && wk(t.due) === w) {
      n++;
      if (t.status !== "done") pend++;
      else if (!t.doneAt || iso(new Date(t.doneAt)) <= t.due) ok++;
      else cause(t.lateWhy);
    }
  }
  const top = Object.entries(why).sort((a, c) => c[1] - a[1])[0], next = b.tasks.filter((t) => okd(t.due) && wk(t.due) === add(w, 7)).length;
  return "<b>Resumen de la semana</b>\n" + (n ? `${ok} de ${n} tareas cumplidas (${Math.round(ok / n * 100)} %).` : "No había tareas con fecha esta semana.") +
    (pend ? `\nSin terminar: ${pend}.` : "") + (top ? `\nCausa de retraso más repetida: ${esc(top[0])} (${top[1]}).` : "") +
    `\n\nPara la semana que viene hay ${next} ${next === 1 ? "tarea planificada" : "tareas planificadas"}.\n<a href="${WEB}#semana">Planificar la semana</a>`;
}

async function interno(b: Obj) {
  if (b.kind === "salud") { const r = await tg("getMe"); return { bot: r.result?.username ?? null }; }
  const links = must(await admin.from("telegram_links").select("user_id,chat_id,person")) as Obj[];
  if (!links.length) return { sent: 0 };
  let sent = 0;
  if (b.kind === "asignada" || b.kind === "frenada") {
    const t = b.task as Obj, to = links.filter((l) => (Array.isArray(b.to) ? b.to : whos(t)).includes(l.person) && l.user_id !== b.actor);
    if (!to.length) return { sent };
    const { folder, name } = await board(), stop = t.block ? `\nFrenada: ${stopText(t)}` : "";
    const others = (p: string) => whos(t).filter((k) => k !== p && name[k]).map((k) => esc(cut(name[k], 30))).join(", ");
    const text = (p: string) => (b.kind === "asignada" ? "<b>Te han asignado una tarea</b>\n" : "<b>Han frenado una tarea tuya</b>\n") + line(t, folder).slice(2) +
      (t.urgent ? "\nUrgente" : "") + (okd(t.due) ? `\nPara el ${fmt(t.due)}` : "") + (others(p) ? `\nCompartida con ${others(p)}` : "") + stop + `\n<a href="${WEB}">Abrir el tablón</a>`;
    for (const l of to) if (await send(l.chat_id, text(l.person))) sent++;
  } else if (b.kind === "diario" || b.kind === "semanal") {
    const d = await board();
    for (const l of links) {
      const body = b.kind === "semanal" ? semanal(d) : diario(d, l.person);
      if (body && await send(l.chat_id, b.kind === "semanal" ? body : `<b>Buenos días</b>${body}\n\n<a href="${WEB}">Abrir el tablón</a>`)) sent++;
    }
  }
  return { sent };
}

async function mensaje(u: Obj) {
  const m = u.message, chat = m?.chat?.id;
  if (!chat || m.chat.type !== "private") return;
  const [cmd, arg] = String(m.text ?? "").trim().split(/\s+/);
  if (cmd === "/start" && arg) {
    const c = (must(await admin.from("telegram_codes").delete().eq("code_hash", await hash(arg)).gt("expires_at", new Date().toISOString()).select("user_id,person")) as Obj[])[0];
    if (!c) { await send(chat, "Este enlace ha caducado. Pulsa otra vez «Conectar Telegram» en Configuración."); return; }
    must(await admin.from("telegram_links").delete().eq("chat_id", chat));
    must(await admin.from("telegram_links").upsert({ user_id: c.user_id, chat_id: chat, person: c.person }));
    await send(chat, "<b>Conectado al tablón.</b>\nTe avisaré cuando te asignen o te frenen una tarea, cada mañana laborable a las 7:30 y los viernes a las 14:00 con el resumen.\n\n/hoy: ver tus tareas ahora\n/parar: dejar de recibir avisos");
    return;
  }
  const l = (must(await admin.from("telegram_links").select("person").eq("chat_id", chat)) as Obj[])[0];
  if (!l) { await send(chat, `Para conectarte, entra en el <a href="${WEB}#configuracion">tablón</a>, ve a Configuración y pulsa «Conectar Telegram».`); return; }
  if (cmd === "/hoy") await send(chat, (diario(await board(), l.person) || "No tienes nada para hoy, ni atrasado ni frenado.").trim());
  else if (cmd === "/parar") { must(await admin.from("telegram_links").delete().eq("chat_id", chat)); await send(chat, "Hecho, no recibirás más avisos. Puedes volver a conectarte desde Configuración."); }
  else await send(chat, "/hoy: ver tus tareas ahora\n/parar: dejar de recibir avisos");
}

async function persona(req: Request, b: Obj) {
  const { data } = await admin.auth.getUser((req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, ""));
  if (!data?.user) throw new Aviso("Vuelve a iniciar sesión.");
  const id = data.user.id;
  if (!must(await admin.from("members").select("user_id").eq("user_id", id).eq("role", "editor").maybeSingle())) throw new Aviso("Tu correo no tiene acceso a este tablón.");
  const link = () => admin.from("telegram_links").select("chat_id,person").eq("user_id", id).maybeSingle();
  if (b.action === "estado") { const l = must(await link()) as Obj | null; return { person: l?.person ?? null }; }
  if (b.action === "desconectar") { must(await admin.from("telegram_links").delete().eq("user_id", id)); return { ok: true }; }
  if (b.action === "prueba") {
    const l = must(await link()) as Obj | null;
    if (!l || !(await send(l.chat_id, "Mensaje de prueba del tablón. Los avisos funcionan."))) throw new Aviso("No se ha podido enviar. Vuelve a conectar Telegram.");
    return { ok: true };
  }
  if (b.action === "conectar") {
    const person = String(b.person ?? "").slice(0, 64);
    if (!person || person === "n") throw new Aviso("Elige antes tu nombre en «Soy».");
    const me = await tg("getMe");
    const w = await tg("setWebhook", { url: `${URL_SB}/functions/v1/telegram`, secret_token: await hash("webhook:" + token()), allowed_updates: ["message"] });
    if (!me.ok || !w.ok) throw new Error("Telegram no acepta la configuración: " + w.description);
    const code = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, "0")).join("");
    must(await admin.from("telegram_codes").delete().eq("user_id", id));
    must(await admin.from("telegram_codes").insert({ code_hash: await hash(code), user_id: id, person, expires_at: new Date(Date.now() + 15 * 6e4).toISOString() }));
    return { url: `https://t.me/${me.result.username}?start=${code}` };
  }
  throw new Aviso("Acción desconocida.");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const out = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { ...cors, "Content-Type": "application/json" } });
  try {
    if (req.method !== "POST") return out({ error: "Método no permitido." }, 405);
    const b: Obj = await req.json().catch(() => ({})) ?? {};
    const hook = req.headers.get("x-telegram-bot-api-secret-token"), key = req.headers.get("x-avisos-key");
    if (hook !== null) {
      if (!token() || hook !== await hash("webhook:" + token())) return out({ error: "No autorizado." }, 401);
      // Siempre 200: si no, Telegram repetiría el mensaje.
      try { await mensaje(b); } catch (e) { console.error(e); }
      return out({ ok: true });
    }
    if (key !== null) {
      if (!must(await admin.rpc("check_avisos_key", { k: key }))) return out({ error: "No autorizado." }, 401);
      return out(await interno(b));
    }
    return out(await persona(req, b));
  } catch (e) {
    if (e instanceof Aviso) return out({ error: e.message }, 400);
    console.error(e);
    return out({ error: "Ha fallado el servidor. Inténtalo de nuevo en un momento." }, 500);
  }
});
