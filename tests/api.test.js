import test from "node:test";
import assert from "node:assert/strict";
import { pglitePool } from "./pglite.mjs";
import { createApp } from "../api/_lib/app.js";
import { resetPassword } from "../scripts/reset-password.mjs";

const ORIGIN = "http://localhost:3000", DEV = "device-aaaa", DEV2 = "device-bbbb";
const pool = await pglitePool();
const handle = createApp({ pool, secret: "only-for-tests-0123456789-0123456789", baseURL: ORIGIN, invites: ["moi-hoc-cung"] });
// Trình duyệt giả: giữ cookie.
function browser(ip = "1.1.1.1") {
  const jar = new Map();
  return async function call(method, path, body, headers = {}) {
    const h = { host: "localhost:3000", "x-real-ip": ip, cookie: [...jar].map(([k, v]) => k + "=" + v).join("; "), ...(method === "POST" ? { origin: ORIGIN, "content-type": "application/json" } : {}), ...headers };
    for (const k in h) if (h[k] === null) delete h[k];
    const res = await handle(new Request(ORIGIN + "/api/" + path, { method, headers: h, body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body ?? {})) : undefined }));
    for (const c of res.headers.getSetCookie()) { const [kv] = c.split(";"), i = kv.indexOf("="); if (/max-age=0/i.test(c)) jar.delete(kv.slice(0, i)); else jar.set(kv.slice(0, i), kv.slice(i + 1)); }
    return { status: res.status, body: await res.json(), set: res.headers.getSetCookie(), jar };
  };
}
const signup = async (name, ip) => { const b = browser(ip); const r = await b("POST", "signup", { username: name, password: "mat khau dai", invite: "moi-hoc-cung" }); assert.equal(r.status, 200, JSON.stringify(r.body)); b.user = r.body.user; return b; };
const push = (b, x) => b("POST", "sync", { user: b.user.id, device: DEV, since: 0, items: [], days: [], ...x });

test("đăng ký: cần mã mời, username và mật khẩu hợp lệ, không trùng", async () => {
  const b = browser("2.2.2.2"), up = (x) => b("POST", "signup", { username: "lan_01", password: "mat khau dai", invite: "moi-hoc-cung", ...x });
  assert.deepEqual([(await up({ invite: "sai" })).body.error, (await up({ invite: "" })).body.error], ["bad_invite", "bad_invite"]);
  assert.equal((await up({ username: "a b" })).body.error, "bad_username"); assert.equal((await up({ password: "ngan" })).body.error, "bad_password");
  const r = await up({ username: " Lan_01 " }); assert.equal(r.status, 200); assert.equal(r.body.user.username, "lan_01");
  const cookie = r.set.join("\n"); assert.match(cookie, /HttpOnly/i); assert.match(cookie, /SameSite=Lax/i);
  assert.equal((await b("GET", "me")).body.user.username, "lan_01");
  assert.equal((await browser("2.2.2.3")("POST", "signup", { username: "LAN_01", password: "mat khau dai", invite: "moi-hoc-cung" })).body.error, "username_taken");
  const { rows } = await pool.query("select password from accounts"); assert.ok(rows.every((x) => x.password && !x.password.includes("mat khau")));
});
test("không đặt mã mời thì đóng đăng ký", async () => {
  const closed = createApp({ pool, secret: "only-for-tests-0123456789-0123456789", baseURL: ORIGIN, invites: [] });
  const r = await closed(new Request(ORIGIN + "/api/signup", { method: "POST", headers: { origin: ORIGIN, host: "localhost:3000", "content-type": "application/json" }, body: JSON.stringify({ username: "ai_do", password: "mat khau dai", invite: "" }) }));
  assert.equal(r.status, 403);
});
test("đăng nhập, đăng xuất; báo sai chung; giới hạn số lần thử", async () => {
  await signup("minh_1", "3.3.3.1");
  const b = browser("3.3.3.3");
  assert.deepEqual([(await b("POST", "signin", { username: "minh_1", password: "sai" })).body, (await b("POST", "signin", { username: "khong_co", password: "sai" })).body], [{ error: "wrong" }, { error: "wrong" }]);
  assert.equal((await b("POST", "signin", { username: "Minh_1", password: "mat khau dai" })).status, 200);
  assert.equal((await b("GET", "me")).status, 200);
  const old = new Map(b && (await b("GET", "me")).jar);
  await b("POST", "signout"); assert.equal((await b("GET", "me")).status, 401);
  const again = await handle(new Request(ORIGIN + "/api/me", { headers: { cookie: [...old].map(([k, v]) => k + "=" + v).join("; ") } })); assert.equal(again.status, 401, "cookie cũ không dùng lại được sau khi đăng xuất");
  const bad = browser("3.3.3.9"); let last; for (let i = 0; i < 11; i++) last = await bad("POST", "signin", { username: "minh_1", password: "sai" + i }); assert.equal(last.status, 429);
  assert.equal((await bad("POST", "signin", { username: "minh_1", password: "mat khau dai" })).status, 429);
  assert.equal((await browser("3.3.3.10")("POST", "signin", { username: "minh_1", password: "mat khau dai" })).status, 200, "người thật ở máy khác vẫn vào được");
});
test("chặn gửi từ trang khác, JSON hỏng, đường dẫn lạ, chưa đăng nhập", async () => {
  const b = await signup("csrf_1", "4.4.4.1");
  assert.equal((await b("POST", "sync", {}, { origin: "https://evil.example" })).status, 403); assert.equal((await b("POST", "sync", {}, { origin: null })).status, 403);
  assert.equal((await b("POST", "sync", {}, { "content-type": "text/plain" })).status, 403); assert.equal((await b("POST", "sync", "{hỏng")).status, 400);
  for (const p of ["auth/sign-up/email", "auth/sign-in/email", "nope", ""]) assert.equal((await b("POST", p)).status, 404, p);
  for (const p of ["sync", "reset", "password", "delete"]) assert.equal((await browser("4.4.4.2")("POST", p)).status, 401, p);
});
test("đồng bộ: ghi, đọc phần mới, bản mới hơn thắng, xoá", async () => {
  const b = await signup("sync_1", "5.5.5.1"), it = (id, s, at) => ({ id, d: s === null ? null : { s, p: 0 }, at });
  let r = await push(b, { items: [it("w001", 2, 100), it("p0001", 1, 100)], days: [{ day: "2026-11-25", n: 2, a: 9 }], settings: { v: { newPerDay: 5 }, at: 50 } });
  assert.equal(r.status, 200); assert.equal(r.body.rev, 1); assert.equal(r.body.items.length, 2); assert.deepEqual(r.body.settings, { v: { newPerDay: 5 }, at: 50, ats: { newPerDay: 50 } });
  r = await push(b, { since: 1 }); assert.deepEqual([r.body.rev, r.body.items, r.body.days, r.body.settings], [1, [], [], null]);
  r = await push(b, { since: 1, device: DEV2, items: [it("w001", 4, 90), it("p0001", null, 120)] });
  assert.equal(r.body.rev, 2); assert.deepEqual(r.body.items, [{ id: "p0001", d: null, at: 120 }], "bản cũ hơn không ghi đè");
  r = await push(b, { since: 2, items: [it("w001", 3, 130)], settings: { v: { newPerDay: 9 }, at: 40 } }); assert.equal(r.body.items[0].d.s, 3); assert.equal(r.body.settings, null);
  r = await push(b, { since: 0, device: DEV2, days: [{ day: "2026-11-25", n: 1, a: 4 }] });
  assert.deepEqual(r.body.days.map((x) => [x.device, x.n, x.a]).sort(), [[DEV, 2, 9], [DEV2, 1, 4]]);
  r = await push(b, { since: 0, days: [{ day: "2026-11-25", n: 1, a: 3 }] }); assert.deepEqual(r.body.days.find((x) => x.device === DEV).a, 9, "số đếm không lùi");
});
test("cài đặt gộp theo từng ô; máy chạy bản cũ gửi cả gói vẫn được; ô lạ bị từ chối", async () => {
  const b = await signup("o_cai_dat", "5.5.5.2"), v = { newPerDay: 10, setSize: 20, known: { words: [], phrases: [] } }, send = (settings) => push(b, { settings });
  await send({ v, at: 10 });
  await send({ v: { ...v, newPerDay: 25 }, at: 20, ats: { newPerDay: 20 } });
  let r = (await send({ v: { ...v, setSize: 40, known: { words: ["5.0"], phrases: [] } }, at: 15, ats: { setSize: 15, "known.words": 15 } })).body.settings;
  assert.deepEqual(r.v, { newPerDay: 25, setSize: 40, known: { words: ["5.0"], phrases: [] } }); assert.deepEqual([r.ats.newPerDay, r.ats.setSize, r.ats["known.words"], r.ats["known.phrases"]], [20, 15, 15, 10]);
  r = (await send({ v: { ...v, setSize: 99 }, at: 12, ats: { setSize: 12 } })).body.settings; assert.equal(r.v.setSize, 40, "ô cũ hơn không ghi đè");
  r = (await send({ v: { ...v, newPerDay: 5 }, at: 18 })).body.settings; assert.deepEqual([r.v.newPerDay, r.v.setSize, r.v.known.words], [25, 20, []], "gói cũ: từng ô theo thời điểm chung");
  for (const ats of [{ "__proto__.x": 1 }, { "a.b.c": 1 }, { setSize: -1 }, { setSize: "1" }, [], "x"]) assert.equal((await send({ v, at: 99, ats })).status, 400, JSON.stringify(ats));
  await send({ v: { constructor: { name: "x" }, newPerDay: 30 }, at: 200, ats: { "constructor.name": 200, newPerDay: 200 } }); assert.equal(Object.name, "Object"); assert.equal((await push(b, {})).body.settings.v.newPerDay, 30);
});
test("mỗi tài khoản chỉ thấy dữ liệu của mình", async () => {
  const a = await signup("rieng_a", "6.6.6.1"), b = await signup("rieng_b", "6.6.6.2");
  await push(a, { items: [{ id: "w010", d: { s: 5, p: 0 }, at: 1 }], days: [{ day: "2026-11-25", n: 1, a: 1 }], settings: { v: { deck: "words" }, at: 1 } });
  const r = await push(b, {}); assert.deepEqual([r.body.items, r.body.days, r.body.settings], [[], [], null]);
  assert.equal((await push(b, { user: a.user.id })).body.error, "other_user");
  await push(b, { items: [{ id: "w010", d: { s: 1, p: 0 }, at: 99 }] }); assert.equal((await push(a, {})).body.items[0].d.s, 5);
});
test("từ chối dữ liệu sai dạng hoặc quá lớn", async () => {
  const b = await signup("sai_dang", "7.7.7.1"), bad = async (x) => (await push(b, x)).status;
  for (const items of [[{ id: "x1", d: { s: 1 }, at: 1 }], [{ id: "w001", d: { s: 9 }, at: 1 }], [{ id: "w001", d: "x", at: 1 }], [{ id: "w001", d: { s: 1, z: "a".repeat(700) }, at: 1 }], [{ id: "w001", d: { s: 1 }, at: -1 }], [null], "x"]) assert.equal(await bad({ items }), 400, JSON.stringify(items).slice(0, 50));
  for (const days of [[{ day: "hôm nay", n: 1, a: 1 }], [{ day: "2026-11-25", n: -1, a: 1 }], [{ day: "2026-11-25", n: 1.5, a: 1 }]]) assert.equal(await bad({ days }), 400);
  for (const x of [{ settings: { v: [], at: 1 } }, { settings: { v: { z: "a".repeat(5000) }, at: 1 } }, { device: "x" }, { since: -1 }, { since: "0" }, { items: Array(3001).fill({ id: "w001", d: { s: 1 }, at: 1 }) }]) assert.equal(await bad(x), 400, Object.keys(x)[0]);
  assert.equal((await b("POST", "sync", JSON.stringify({ z: "a".repeat(1_600_000) }))).status, 413);
});
test("gói lớn: 10.423 mục chia 4 lần, id lặp trong một gói lấy bản mới nhất", async () => {
  const b = await signup("goi_lon", "8.8.8.1"), all = Array.from({ length: 10423 }, (_, i) => ({ id: (i < 5177 ? "w" : "p") + String(i).padStart(4, "0"), d: { s: 4, p: 0, st: 3, due: "2026-12-01", iv: 14, rv: "2026-11-25", sb: 14.12345678, df: 2.11121424, last: "2026-11-25T02:26:42.742Z" }, at: 1000 + i }));
  for (let i = 0; i < all.length; i += 3000) assert.equal((await push(b, { since: 1e12, items: all.slice(i, i + 3000) })).status, 200);
  const r = await push(b, {}); assert.equal(r.body.items.length, 10423); assert.ok(JSON.stringify(r.body).length < 4_000_000, "vừa giới hạn trả về của Vercel");
  const d = await push(b, { since: r.body.rev, items: [{ id: "w0001", d: { s: 1 }, at: 5000 }, { id: "w0001", d: { s: 2 }, at: 4000 }] }); assert.equal(d.body.items[0].d.s, 1);
});
test("đổi mật khẩu: cần mật khẩu cũ, đăng xuất máy khác; xoá tài khoản xoá hết dữ liệu", async () => {
  const b = await signup("doi_mk", "9.9.9.1"), other = browser("9.9.9.2"); await other("POST", "signin", { username: "doi_mk", password: "mat khau dai" });
  assert.equal((await b("POST", "password", { current: "sai", next: "mat khau moi" })).status, 403); assert.equal((await b("POST", "password", { current: "mat khau dai", next: "x" })).status, 400);
  assert.equal((await b("POST", "password", { current: "mat khau dai", next: "mat khau moi" })).status, 200);
  assert.equal((await b("GET", "me")).status, 200, "máy đang dùng vẫn đăng nhập"); assert.equal((await other("GET", "me")).status, 401);
  assert.equal((await browser("9.9.9.3")("POST", "signin", { username: "doi_mk", password: "mat khau dai" })).status, 401);
  await push(b, { items: [{ id: "w001", d: { s: 1 }, at: 1 }] });
  assert.equal((await b("POST", "delete", { password: "mat khau dai" })).status, 403); assert.equal((await b("POST", "delete", { password: "mat khau moi" })).status, 200);
  assert.equal((await b("GET", "me")).status, 401);
  for (const t of ["learners", "learner_items", "sessions", "accounts"]) assert.equal((await pool.query(`select count(*)::int as n from ${t} where user_id = $1`, [b.user.id])).rows[0].n, 0, t);
  assert.equal((await pool.query("select count(*)::int as n from users where id = $1", [b.user.id])).rows[0].n, 0);
});
test("đặt lại từ đầu: chỉ của mình, cần đúng tài khoản; gói epoch cũ bị bỏ", async () => {
  const a = await signup("dat_lai_a", "9.8.8.1"), b = await signup("dat_lai_b", "9.8.8.2"), it = [{ id: "w001", d: { s: 5, p: 0 }, at: 10 }];
  await push(a, { items: it, days: [{ day: "2026-11-25", n: 1, a: 1 }], settings: { v: { deck: "words" }, at: 1 } }); await push(b, { items: it });
  assert.equal((await a("POST", "reset", { user: b.user.id })).status, 409); assert.equal((await a("POST", "reset", { user: a.user.id }, { origin: "https://evil.example" })).status, 403);
  assert.deepEqual((await a("POST", "reset", { user: a.user.id })).body, { epoch: 1 });
  assert.deepEqual((await push(a, { epoch: 0, items: it })).body, { epoch: 1, reset: true });
  const r = (await push(a, { epoch: 1 })).body; assert.deepEqual([r.items, r.days, r.settings, r.epoch], [[], [], null, 1]);
  assert.equal((await push(b, {})).body.items.length, 1); assert.equal((await push(a, { epoch: -1 })).status, 400); assert.equal((await push(a, { epoch: "1" })).status, 400);
});
test("database hỏng: trả 503, không lộ chi tiết", async () => {
  const broken = createApp({ pool: { connect: async () => { throw new Error("bí mật: mat-khau-db"); }, query: async () => { throw new Error("x"); } }, secret: "only-for-tests-0123456789-0123456789", baseURL: ORIGIN, invites: ["abcdef"] });
  const log = console.error; console.error = () => {}; const r = await broken(new Request(ORIGIN + "/api/me")); console.error = log;
  assert.equal(r.status, 503); assert.deepEqual(await r.json(), { error: "server" });
});
test("đặt lại mật khẩu: mật khẩu tạm dùng được, phiên và mật khẩu cũ hết hiệu lực", async () => {
  const b = await signup("quen_mk", "10.0.0.1"), pw = await resetPassword(pool, "quen_mk");
  assert.ok(pw.length >= 12); assert.equal(await resetPassword(pool, "khong_co"), null); assert.equal((await b("GET", "me")).status, 401);
  assert.equal((await b("POST", "signin", { username: "quen_mk", password: "mat khau dai" })).status, 401); assert.equal((await b("POST", "signin", { username: "quen_mk", password: pw })).status, 200);
});
