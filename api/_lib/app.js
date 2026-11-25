// Bộ định tuyến API. Không phụ thuộc Vercel hay Neon: nhận pool kiểu node-postgres, nên test chạy được trên PGlite.
import { timingSafeEqual, createHash } from "node:crypto";
import { createAuth, fakeEmail, USERNAME, PASSWORD } from "./auth.js";
import { ensureSchema } from "./schema.js";
import { invalid, sync, resetLearner } from "./sync.js";

const MAX_BODY = 1_500_000, MIN = 60_000;
const json = (status, body, headers) => {
  const h = new Headers(headers); h.set("content-type", "application/json; charset=utf-8"); h.set("cache-control", "no-store");
  return new Response(JSON.stringify(body), { status, headers: h });
};
const fail = (status, error) => json(status, { error });
const same = (a, b) => timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export function createApp({ pool, secret, baseURL, invites = [] }) {
  const auth = createAuth({ pool, secret, baseURL });
  let ready = null;
  const prepare = () => (ready ??= ensureSchema(pool).catch((e) => { ready = null; throw e; }));

  // Đếm số lần thử trong một khoảng thời gian; true nếu vượt giới hạn.
  async function tooMany(key, limit, windowMs) {
    const now = Date.now();
    const { rows } = await pool.query(`insert into attempts (key, started, n) values ($1, $2, 1)
      on conflict (key) do update set n = case when attempts.started < $3 then 1 else attempts.n + 1 end, started = case when attempts.started < $3 then $2 else attempts.started end returning n`, [key, now, now - windowMs]);
    if (Math.random() < 0.01) await pool.query("delete from attempts where started < $1", [now - 24 * 60 * MIN]);
    return rows[0].n > limit;
  }
  const clear = (key) => pool.query("delete from attempts where key = $1", [key]);
  const ipOf = (req) => (req.headers.get("x-real-ip") || (req.headers.get("x-forwarded-for") || "").split(",")[0] || "local").trim().slice(0, 60);
  const current = async (req) => (await auth.api.getSession({ headers: req.headers }))?.user || null;
  const cookies = (headers) => { const h = new Headers(); for (const c of headers.getSetCookie()) h.append("set-cookie", c); return h; };
  const view = (u) => ({ id: u.id, username: u.username });
  const codeOf = (e) => (e && e.body && typeof e.body.code === "string" ? e.body.code : null);

  const routes = {
    "GET me": async (req) => {
      const r = await auth.api.getSession({ headers: req.headers, returnHeaders: true });
      return r.response ? json(200, { user: view(r.response.user) }, cookies(r.headers)) : fail(401, "signed_out");
    },
    "POST signup": async (req, b) => {
      const name = String(b.username ?? "").trim().toLowerCase(), password = String(b.password ?? ""), invite = String(b.invite ?? "").trim();
      if (await tooMany("signup:" + ipOf(req), 20, 60 * MIN)) return fail(429, "too_many");
      if (!invites.length || !invites.some((x) => same(x, invite))) return fail(403, "bad_invite");
      if (!USERNAME.test(name)) return fail(400, "bad_username");
      if (password.length < PASSWORD.min || password.length > PASSWORD.max) return fail(400, "bad_password");
      try {
        const r = await auth.api.signUpEmail({ body: { email: fakeEmail(name), password, name, username: name }, headers: req.headers, returnHeaders: true });
        return json(200, { user: { id: r.response.user.id, username: name } }, cookies(r.headers));
      } catch (e) {
        const code = codeOf(e);
        if (code && /ALREADY/.test(code)) return fail(409, "username_taken");
        throw e;
      }
    },
    "POST signin": async (req, b) => {
      const name = String(b.username ?? "").trim().toLowerCase().slice(0, 40), password = String(b.password ?? "");
      const ip = ipOf(req), one = "in:" + name + ":" + ip;
      if (await tooMany("in:" + ip, 60, 15 * MIN) || await tooMany("in:" + name, 100, 60 * MIN) || await tooMany(one, 10, 15 * MIN)) return fail(429, "too_many");
      if (!USERNAME.test(name) || !password || password.length > PASSWORD.max) return fail(401, "wrong");
      try {
        const r = await auth.api.signInUsername({ body: { username: name, password }, headers: req.headers, returnHeaders: true });
        if (!r.response) return fail(401, "wrong");
        await clear(one);
        return json(200, { user: view(r.response.user) }, cookies(r.headers));
      } catch (e) { if (codeOf(e)) return fail(401, "wrong"); throw e; }
    },
    "POST signout": async (req) => {
      try { const r = await auth.api.signOut({ headers: req.headers, returnHeaders: true }); return json(200, { ok: true }, cookies(r.headers)); } catch (e) { if (codeOf(e) || e.status) return json(200, { ok: true }); throw e; }
    },
    "POST password": async (req, b) => {
      const u = await current(req); if (!u) return fail(401, "signed_out");
      if (await tooMany("pw:" + u.id, 10, 15 * MIN)) return fail(429, "too_many");
      const next = String(b.next ?? ""); if (next.length < PASSWORD.min || next.length > PASSWORD.max) return fail(400, "bad_password");
      try {
        const r = await auth.api.changePassword({ body: { currentPassword: String(b.current ?? ""), newPassword: next, revokeOtherSessions: true }, headers: req.headers, returnHeaders: true });
        await clear("pw:" + u.id);
        return json(200, { ok: true }, cookies(r.headers));
      } catch (e) { if (codeOf(e)) return fail(403, "wrong"); throw e; }
    },
    "POST delete": async (req, b) => {
      const u = await current(req); if (!u) return fail(401, "signed_out");
      if (await tooMany("pw:" + u.id, 10, 15 * MIN)) return fail(429, "too_many");
      try { await auth.api.verifyPassword({ body: { password: String(b.password ?? "") }, headers: req.headers }); } catch (e) { if (codeOf(e) || e.status) return fail(403, "wrong"); throw e; }
      const out = await auth.api.signOut({ headers: req.headers, returnHeaders: true }).catch(() => null);
      await pool.query("delete from users where id = $1", [u.id]); // tiến độ xoá theo (on delete cascade)
      return json(200, { ok: true }, out ? cookies(out.headers) : undefined);
    },
    "POST reset": async (req, b) => {
      const u = await current(req); if (!u) return fail(401, "signed_out");
      if (b.user !== u.id) return fail(409, "other_user");
      return json(200, await resetLearner(pool, u.id));
    },
    "POST sync": async (req, b) => {
      const r = await auth.api.getSession({ headers: req.headers, returnHeaders: true });
      if (!r.response) return fail(401, "signed_out");
      const u = r.response.user, bad = invalid(b);
      if (b.user !== u.id) return fail(409, "other_user"); // máy đang giữ dữ liệu của tài khoản khác
      if (bad) return fail(400, "bad_" + bad.replace(/ /g, "_"));
      return json(200, await sync(pool, u.id, b), cookies(r.headers));
    },
  };

  return async function handle(req) {
    const url = new URL(req.url), path = (url.searchParams.get("p") ?? url.pathname.replace(/^\/api\/?/, "")).replace(/^\/+|\/+$/g, "");
    const route = routes[req.method + " " + path];
    if (!route) return fail(404, "not_found");
    try {
      let body = {};
      if (req.method === "POST") {
        // Chặn trang khác gửi lệnh hộ (CSRF): phải cùng nguồn và là JSON.
        const origin = req.headers.get("origin"), host = req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host;
        let from = null; try { from = origin && new URL(origin).host; } catch (e) {}
        if (!from || from !== host || !(req.headers.get("content-type") || "").startsWith("application/json")) return fail(403, "bad_origin");
        const text = await req.text();
        if (text.length > MAX_BODY) return fail(413, "too_big");
        try { body = JSON.parse(text || "{}"); } catch (e) { return fail(400, "bad_json"); }
        if (!body || typeof body !== "object") return fail(400, "bad_json");
      }
      await prepare();
      return await route(req, body);
    } catch (e) {
      console.error("api", path, e && e.message);
      return fail(503, "server");
    }
  };
}
