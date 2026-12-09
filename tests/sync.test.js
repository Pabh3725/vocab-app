import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { pglitePool } from "./pglite.mjs";
import { ensureSchema } from "../api/_lib/schema.js";
import { invalid, sync, resetLearner } from "../api/_lib/sync.js";
import { openAccount, dropAccount, undoKey } from "../js/sync.js";

const pool = await pglitePool(); await ensureSchema(pool); await ensureSchema(pool);
async function newUser() { const id = randomUUID(); await pool.query("insert into users (id, name, email) values ($1, 'x', $2)", [id, id + "@x.invalid"]); return { id, username: "x" }; }
const memory = () => { const m = new Map(); return { m, getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
// Một máy: chạy với máy chủ thật trên PGlite; net.on = false là mất mạng.
function machine(user, device, storage = memory(), clock = { t: 1000 }) {
  const net = { on: true, status: 0, calls: 0, sent: [] };
  const call = async (method, path, body) => {
    net.calls++; if (!net.on) throw new TypeError("mất mạng"); if (net.status) return { status: net.status, body: {} };
    if (path === "reset") return { status: 200, body: await resetLearner(pool, body.user) };
    body = JSON.parse(JSON.stringify(body)); net.sent.push(body); const bad = invalid(body); if (bad) return { status: 400, body: { error: bad } };
    return { status: 200, body: JSON.parse(JSON.stringify(await sync(pool, user.id, body))) };
  };
  const acc = openAccount({ user, device, storage, call, now: () => clock.t, setTimer: () => 0, clearTimer: () => {} });
  const st = () => acc.load().state;
  return { acc, net, storage, clock, st, set(id, d) { clock.t++; const s = st(); acc.save({ ...s, progress: { ...s.progress, [id]: d } }); }, day(d, n, a) { const s = st(), c = s.days[d] || { n: 0, a: 0 }; acc.save({ ...s, days: { ...s.days, [d]: { n: c.n + n, a: c.a + a } } }); } };
}
const D = "2026-11-25";

test("học trên máy này, mở máy kia thấy đủ: mục, số câu, cài đặt", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa"), b = machine(u, "device-bbbb");
  a.set("w001", { s: 2, p: 1, k: { w2m: 1 } }); a.day(D, 1, 5); a.acc.save({ ...a.st(), settings: { ...a.st().settings, newPerDay: 15, welcomed: true } });
  assert.equal(a.acc.pending(), 3); assert.equal(await a.acc.sync(), true); assert.equal(a.acc.pending(), 0); assert.equal(a.acc.status().kind, "ok");
  let seen = 0; b.acc.onChange(() => seen++); assert.equal(await b.acc.sync(), true);
  assert.deepEqual(b.st().progress.w001, { s: 2, p: 1, k: { w2m: 1 } }); assert.deepEqual(b.st().days[D], { n: 1, a: 5 }); assert.equal(b.st().settings.newPerDay, 15); assert.equal(seen, 1);
  await b.acc.sync(); assert.equal(seen, 1, "không có gì mới thì không vẽ lại");
});
test("mất mạng vẫn lưu trong máy, tắt mở lại vẫn còn, có mạng thì gửi bù", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa"); a.net.on = false;
  a.set("w001", { s: 1, p: 0 }); a.day(D, 1, 3); assert.equal(await a.acc.sync(), false); assert.equal(a.acc.status().kind, "offline");
  a.acc.close(); const a2 = machine(u, "device-aaaa", a.storage, a.clock);
  assert.deepEqual(a2.st().progress.w001, { s: 1, p: 0 }); assert.equal(a2.acc.pending(), 2);
  assert.equal(await a2.acc.sync(), true); const b = machine(u, "device-bbbb"); await b.acc.sync(); assert.equal(b.st().progress.w001.s, 1); assert.deepEqual(b.st().days[D], { n: 1, a: 3 });
});
test("hai máy cùng học khi mất mạng: mục khác nhau giữ cả hai, cùng mục lấy bản mới hơn, số câu cộng lại", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa", memory(), { t: 1000 }), b = machine(u, "device-bbbb", memory(), { t: 2000 });
  a.set("w001", { s: 2, p: 0 }); a.set("w002", { s: 2, p: 0 }); a.day(D, 2, 10); b.set("w003", { s: 3, p: 0 }); b.set("w002", { s: 3, p: 0 }); b.day(D, 1, 7);
  await b.acc.sync(); await a.acc.sync(); await b.acc.sync();
  for (const m of [a, b]) { assert.deepEqual(Object.fromEntries(Object.entries(m.st().progress).map(([k, v]) => [k, v.s])), { w001: 2, w002: 3, w003: 3 }); assert.deepEqual(m.st().days[D], { n: 3, a: 17 }); assert.equal(m.acc.pending(), 0); }
  a.day(D, 0, 1); await a.acc.sync(); await b.acc.sync(); await a.acc.sync(); assert.deepEqual([a.st().days[D], b.st().days[D]], [{ n: 3, a: 18 }, { n: 3, a: 18 }], "gửi nhiều lần không cộng trùng");
});
test("đồng hồ máy chạy chậm: câu trả lời sau khi đã thấy bản kia vẫn thắng", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa", memory(), { t: 9e6 }), b = machine(u, "device-bbbb", memory(), { t: 10 });
  a.set("w001", { s: 2, p: 0 }); await a.acc.sync(); await b.acc.sync(); b.set("w001", { s: 3, p: 0 }); await b.acc.sync(); await a.acc.sync(); assert.equal(a.st().progress.w001.s, 3);
});
test("trả lời tiếp trong lúc đang gửi: không mất câu mới", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa"); a.set("w001", { s: 2, p: 0 });
  const p = a.acc.sync(); a.set("w001", { s: 2, p: 1 }); a.set("w002", { s: 1, p: 0 }); await p; await a.acc.sync();
  const b = machine(u, "device-bbbb"); await b.acc.sync(); assert.deepEqual(b.st().progress, { w001: { s: 2, p: 1 }, w002: { s: 1, p: 0 } });
});
test("xoá tiến độ một mục lan sang máy kia", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa"), b = machine(u, "device-bbbb"); a.set("w001", { s: 2, p: 0 }); await a.acc.sync(); await b.acc.sync();
  const s = b.st(), { w001, ...rest } = s.progress; b.clock.t = 5000; b.acc.save({ ...s, progress: rest }); await b.acc.sync(); await a.acc.sync(); assert.deepEqual(a.st().progress, {});
});
test("hai tab cùng máy: không ghi đè nhau", async () => {
  const u = await newUser(), mem = memory(), clock = { t: 1 }, x = machine(u, "device-aaaa", mem, clock), y = machine(u, "device-aaaa", mem, clock);
  const xs = x.st(), ys = y.st(); // cả hai tab đang cầm bản cũ
  x.acc.save({ ...xs, progress: { ...xs.progress, w001: { s: 1, p: 0 } }, days: { [D]: { n: 1, a: 1 } } }); clock.t++;
  let seen = null; y.acc.onChange((s) => (seen = s)); y.acc.save({ ...ys, progress: { ...ys.progress, w002: { s: 1, p: 0 } }, days: { [D]: { n: 1, a: 1 } } });
  assert.deepEqual(Object.keys(seen.progress).sort(), ["w001", "w002"]); assert.deepEqual(seen.days[D], { n: 2, a: 2 });
  x.acc.storageEvent({ key: "vocab-app-v1:" + u.id, newValue: mem.getItem("vocab-app-v1:" + u.id) }); assert.deepEqual(Object.keys(x.st().progress).sort(), ["w001", "w002"]);
  await x.acc.sync(); const b = machine(u, "device-bbbb"); await b.acc.sync(); assert.deepEqual(b.st().days[D], { n: 2, a: 2 }); assert.equal(Object.keys(b.st().progress).length, 2);
});
test("hết phiên đăng nhập: giữ phần chưa gửi, đăng nhập lại thì gửi", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa"); a.set("w001", { s: 4, p: 0 }); a.net.status = 401; assert.equal(await a.acc.sync(), false); assert.equal(a.acc.status().kind, "signed_out"); assert.equal(a.acc.pending(), 1);
  a.net.status = 0; const a2 = machine(u, "device-aaaa", a.storage); assert.equal(await a2.acc.sync(), true); assert.equal(a2.acc.pending(), 0);
  a2.set("w002", { s: 1, p: 0 }); a2.net.status = 503; await a2.acc.sync(); assert.equal(a2.acc.status().kind, "offline"); a2.net.status = 400; await a2.acc.sync(); assert.equal(a2.acc.status().kind, "error"); assert.equal(a2.acc.pending(), 1);
});
test("đưa tiến độ cũ vào tài khoản: lấy bên tiến xa hơn, cộng số câu, hơn 1.500 mục vẫn gửi hết", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa"); a.set("w001", { s: 5, p: 0 }); a.day(D, 1, 2);
  const old = { progress: Object.fromEntries([["w001", { s: 2, p: 0 }], ["w002", { s: 4, p: 0, iv: 3 }], ...Array.from({ length: 4000 }, (_, i) => ["p" + (1000 + i), { s: 1, p: 0 }])]), days: { [D]: { n: 3, a: 4 }, "2026-11-24": { n: 1, a: 1 } }, settings: { ...a.st().settings, newPerDay: 20, welcomed: true } };
  a.acc.importState(old); assert.equal(await a.acc.sync(), true); assert.ok(a.net.sent.length >= 3);
  const b = machine(u, "device-bbbb"); await b.acc.sync(); assert.equal(Object.keys(b.st().progress).length, Object.keys(a.st().progress).length); assert.equal(b.st().progress.w001.s, 5); assert.equal(b.st().progress.w002.s, 4); assert.deepEqual(b.st().days[D], { n: 4, a: 6 }); assert.equal(b.st().settings.newPerDay, 20);
});
test("cụm đã gộp: tiến độ chuyển và gửi lên, cả khi đến từ máy chủ", async () => {
  const u = await newUser(); await sync(pool, u.id, { since: 0, device: "device-old1", items: [{ id: "p1031", d: { s: 4, p: 0, iv: 14 }, at: 5 }], days: [], settings: null });
  const a = machine(u, "device-aaaa"); await a.acc.sync(); assert.deepEqual(a.st().progress, { p0084: { s: 4, p: 0, iv: 14 } });
  const b = machine(u, "device-bbbb"); await b.acc.sync(); assert.deepEqual(b.st().progress, { p0084: { s: 4, p: 0, iv: 14 } });
  const mem = memory(), v = await newUser(); mem.setItem("vocab-app-v1:" + v.id, JSON.stringify({ progress: { p1031: { s: 2, p: 0 } }, days: {}, settings: {} })); const c = machine(v, "device-cccc", mem); assert.deepEqual(Object.keys(c.st().progress), ["p0084"]); assert.equal(c.acc.pending(), 2);
});
test("hai tài khoản chung máy không lẫn; xoá khỏi máy khi đăng xuất; máy không cho lưu vẫn gửi được", async () => {
  const mem = memory(), u = await newUser(), v = await newUser(), a = machine(u, "device-aaaa", mem), b = machine(v, "device-aaaa", mem); a.set("w001", { s: 3, p: 0 }); assert.deepEqual(b.st().progress, {});
  dropAccount(mem, u.id); assert.ok([...mem.m.keys()].every((k) => !k.includes(u.id)));
  const w = await newUser(), full = { getItem: () => null, setItem: () => { throw new Error("đầy"); }, removeItem() {} }, c = machine(w, "device-cccc", full); c.set("w001", { s: 2, p: 0 }); assert.equal(c.acc.load().ok, false); assert.equal(await c.acc.sync(), true);
  const d = machine(w, "device-dddd"); await d.acc.sync(); assert.equal(d.st().progress.w001.s, 2);
});

test("đặt lại từ đầu: mọi máy về chưa học gì, phần máy khác chưa gửi cũng bỏ, học tiếp bình thường", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa"), b = machine(u, "device-bbbb");
  a.set("w001", { s: 4, p: 0 }); a.day(D, 3, 9); a.acc.save({ ...a.st(), settings: { ...a.st().settings, newPerDay: 25, welcomed: true, known: { words: ["5.0"], phrases: [] } } });
  await a.acc.sync(); await b.acc.sync(); b.net.on = false; b.set("w002", { s: 3, p: 0 }); b.day(D, 1, 1); a.storage.setItem(undoKey(u.id), "[]");
  let seen = null; a.acc.onChange((s) => (seen = s)); assert.equal((await a.acc.reset()).status, 200);
  assert.deepEqual(a.st().progress, {}); assert.deepEqual(a.st().days, {}); assert.equal(a.st().settings.welcomed, false); assert.equal(a.st().settings.newPerDay, 10); assert.equal(seen, a.st()); assert.equal(a.acc.pending(), 0); assert.equal(a.storage.getItem(undoKey(u.id)), null);
  b.net.on = true; assert.equal(await b.acc.sync(), true); assert.deepEqual([b.st().progress, b.st().days, b.st().settings.welcomed, b.acc.pending()], [{}, {}, false, 0]); assert.equal(b.acc.backup().n, 2, "máy kia cũng giữ bản sao");
  a.set("w003", { s: 1, p: 0 }); a.day(D, 1, 2); await a.acc.sync(); await b.acc.sync(); assert.deepEqual(b.st().progress, { w003: { s: 1, p: 0 } }); assert.deepEqual(b.st().days[D], { n: 1, a: 2 });
  const c = machine(u, "device-cccc"); assert.equal(await c.acc.sync(), true); assert.deepEqual(c.st().progress, { w003: { s: 1, p: 0 } }); assert.equal(c.acc.backup(), null);
});
test("khôi phục sau khi đặt lại: về như cũ trên mọi máy; phần học sau đó được giữ nếu xa hơn", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa"), b = machine(u, "device-bbbb");
  a.set("w001", { s: 4, p: 0, iv: 14 }); a.set("w002", { s: 2, p: 0 }); a.day(D, 3, 9); a.acc.save({ ...a.st(), settings: { ...a.st().settings, newPerDay: 25, welcomed: true } }); await a.acc.sync(); await b.acc.sync();
  const old = structuredClone(a.st()); await a.acc.reset(); assert.equal(a.acc.backup().n, 2);
  a.clock.t += 10; a.set("w002", { s: 3, p: 0 }); a.day(D, 0, 1); await a.acc.sync(); await b.acc.sync();
  assert.equal(a.acc.restore(), true); assert.equal(a.acc.backup(), null); assert.equal(a.acc.restore(), false); await a.acc.sync(); await b.acc.sync();
  for (const m of [a, b]) { assert.deepEqual(m.st().progress, { ...old.progress, w002: { s: 3, p: 0 } }); assert.deepEqual(m.st().days, old.days); assert.deepEqual(m.st().settings, old.settings); }
});
test("đặt lại: mất mạng thì giữ nguyên; gói đang gửi từ trước không đưa tiến độ cũ trở lại; máy đầy thì hỏi lại", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa"); a.set("w001", { s: 4, p: 0 }); a.net.on = false;
  await assert.rejects(a.acc.reset()); assert.equal(a.st().progress.w001.s, 4); a.net.on = true;
  const p = a.acc.sync(); await a.acc.reset(); await p; await a.acc.sync(); assert.deepEqual(a.st().progress, {});
  const r = await sync(pool, u.id, { since: 0, epoch: 0, device: "device-old1", items: [{ id: "w001", d: { s: 4, p: 0 }, at: 9e9 }], days: [], settings: null }); assert.equal(r.reset, true);
  await a.acc.sync(); assert.deepEqual(a.st().progress, {});
  const w = await newUser(), full = { getItem: () => null, setItem: () => { throw new Error("đầy"); }, removeItem() {} }, c = machine(w, "device-cccc", full); c.set("w001", { s: 2, p: 0 }); await c.acc.sync();
  assert.equal((await c.acc.reset()).body.error, "no_backup"); assert.equal(c.st().progress.w001.s, 2); assert.equal((await c.acc.reset({ force: true })).status, 200); assert.deepEqual(c.st().progress, {});
});
test("bảng cũ chưa có epoch được nâng cấp, dữ liệu giữ nguyên", async () => {
  const old = await pglitePool(); await ensureSchema(old); await old.query("alter table learners drop column epoch"); await old.query("alter table learners drop column settings_ats");
  const id = randomUUID(); await old.query("insert into users (id, name, email) values ($1, 'x', 'x@x.invalid')", [id]); await old.query("insert into learners (user_id, rev) values ($1, 7)", [id]);
  await ensureSchema(old); await ensureSchema(old); assert.deepEqual((await old.query("select rev, epoch, settings_ats from learners")).rows.map((x) => [Number(x.rev), x.epoch, x.settings_ats]), [[7, 0, null]]);
});
test("cài đặt cũ \"đã học đến band\" đổi thành danh sách band", async () => {
  const u = await newUser(), mem = memory(); mem.setItem("vocab-app-v1:" + u.id, JSON.stringify({ progress: {}, days: {}, settings: { known: { words: "5.0", phrases: null }, welcomed: true } }));
  const st = machine(u, "device-aaaa", mem).st().settings;
  assert.deepEqual(st.known, { words: ["4.0-5.0", "5.0-6.0"], phrases: [] }); // tên band cũ đổi sang bộ mới, 3.0-3.5 không còn
  assert.deepEqual(st.bands, { words: "4.0-5.0", phrases: "4.0-5.0", talk: "A2" });
});

test("hai tab cùng đổi cài đặt: giữ cả hai, bản trả về là bản đã gộp", async () => {
  const u = await newUser(), mem = memory(), clock = { t: 1 }, x = machine(u, "device-aaaa", mem, clock), y = machine(u, "device-aaaa", mem, clock);
  const xs = x.st(), ys = y.st(); // cả hai tab đang cầm bản cũ
  x.acc.save({ ...xs, settings: { ...xs.settings, deck: "phrases", known: { ...xs.settings.known, words: ["5.0-6.0"] }, bands: { ...xs.settings.bands, words: "6.0-6.5" } } }); clock.t++;
  let seen = null; y.acc.onChange((s) => (seen = s)); y.acc.save({ ...ys, settings: { ...ys.settings, setSize: 35, known: { ...ys.settings.known, phrases: ["4.0-5.0"] } } });
  const want = { ...xs.settings, deck: "phrases", setSize: 35, known: { words: ["5.0-6.0"], phrases: ["4.0-5.0"] }, bands: { ...xs.settings.bands, words: "6.0-6.5" } };
  assert.deepEqual(seen.settings, want); assert.deepEqual(x.st().settings, want); await y.acc.sync();
  const b = machine(u, "device-bbbb"); await b.acc.sync(); assert.deepEqual(b.st().settings, want);
});

test("hai máy cùng đổi cài đặt: ô khác nhau giữ cả hai, cùng ô lấy bản đổi sau", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa", memory(), { t: 1000 }), b = machine(u, "device-bbbb", memory(), { t: 1000 }), set = (m, patch) => { const s = m.st(); m.acc.save({ ...s, settings: { ...s.settings, ...patch } }); };
  set(a, { welcomed: true }); await a.acc.sync(); await b.acc.sync();
  a.net.on = b.net.on = false; a.clock.t = 2000; b.clock.t = 3000;
  set(a, { known: { ...a.st().settings.known, words: ["4.0-5.0"] }, newPerDay: 25, deck: "phrases" }); set(b, { setSize: 40, known: { ...b.st().settings.known, phrases: ["5.0-6.0"] }, newPerDay: 15 });
  a.net.on = b.net.on = true; await b.acc.sync(); await a.acc.sync(); await b.acc.sync();
  for (const m of [a, b]) { const s = m.st().settings; assert.deepEqual([s.known, s.setSize, s.newPerDay, s.deck], [{ words: ["4.0-5.0"], phrases: ["5.0-6.0"] }, 40, 15, "phrases"]); assert.equal(m.acc.pending(), 0); }
  a.clock.t = 10; set(a, { newPerDay: 5 }); await a.acc.sync(); await b.acc.sync(); assert.equal(b.st().settings.newPerDay, 5, "đồng hồ chậm nhưng đã thấy bản kia thì vẫn thắng");
  let seen = 0; b.acc.onChange(() => seen++); await b.acc.sync(); assert.equal(seen, 0);
});
test("cài đặt: đổi tiếp khi đang gửi không mất; bản lưu kiểu cũ chưa gửi vẫn gửi", async () => {
  const u = await newUser(), a = machine(u, "device-aaaa"), set = (m, patch) => { const s = m.st(); m.acc.save({ ...s, settings: { ...s.settings, ...patch } }); };
  set(a, { setSize: 30 }); const p = a.acc.sync(); a.clock.t += 5; set(a, { setSize: 35, newPerDay: 20 }); await p; await a.acc.sync();
  const b = machine(u, "device-bbbb"); await b.acc.sync(); assert.deepEqual([b.st().settings.setSize, b.st().settings.newPerDay], [35, 20]);
  const v = await newUser(), mem = memory(); mem.setItem("vocab-app-v1:" + v.id, JSON.stringify({ progress: {}, days: {}, settings: { newPerDay: 30, setSize: 50, welcomed: true } })); mem.setItem("vocab-app-sync:" + v.id, JSON.stringify({ rev: 0, synced: true, setAt: 500, setDirty: true }));
  const c = machine(v, "device-cccc", mem); assert.equal(c.acc.pending(), 1); await c.acc.sync(); assert.equal(c.acc.pending(), 0); const d = machine(v, "device-dddd"); await d.acc.sync(); assert.deepEqual([d.st().settings.newPerDay, d.st().settings.setSize], [30, 50]);
});
test("dữ liệu cài đặt trên máy chủ từ trước (chưa có thời điểm từng ô) vẫn dùng được", async () => {
  const u = await newUser(); await pool.query("insert into learners (user_id, rev, settings, settings_at, settings_rev) values ($1, 3, $2, 100, 3)", [u.id, JSON.stringify({ deck: "words", newPerDay: 15, setSize: 30, welcomed: true, known: { words: "4.0-4.5", phrases: null }, bands: { words: "5.0", phrases: "5.0" } })]);
  const a = machine(u, "device-aaaa"); await a.acc.sync(); assert.deepEqual([a.st().settings.newPerDay, a.st().settings.known.words, a.st().settings.bands], [15, ["4.0-5.0"], { words: "5.0-6.0", phrases: "5.0-6.0", talk: "A2" }]);
  a.acc.save({ ...a.st(), settings: { ...a.st().settings, newPerDay: 20 } }); await a.acc.sync(); const b = machine(u, "device-bbbb"); await b.acc.sync(); assert.deepEqual(b.st().settings, a.st().settings); assert.equal(b.st().settings.setSize, 30);
});

test("số mục mới riêng từ vựng / cụm từ: bản cũ dùng chung thì chép sang cả hai; hai máy đổi hai ô giữ cả hai", async () => {
  const u = await newUser(); await pool.query("insert into learners (user_id, rev, settings, settings_at, settings_rev) values ($1, 3, $2, 100, 3)", [u.id, JSON.stringify({ deck: "words", newPerDay: 15, welcomed: true })]);
  const a = machine(u, "device-aaaa"), b = machine(u, "device-bbbb"), set = (m, d, n) => { const s = m.st(); m.acc.save({ ...s, settings: { ...s.settings, perDay: { ...s.settings.perDay, [d]: n } } }); };
  await a.acc.sync(); await b.acc.sync(); assert.deepEqual(a.st().settings.perDay, { words: 15, phrases: 15, talk: 15 });
  a.clock.t = b.clock.t = 2000; set(a, "words", 20); await a.acc.sync(); const c = machine(u, "device-cccc"); await c.acc.sync(); assert.deepEqual(c.st().settings.perDay, { words: 20, phrases: 15, talk: 15 });
  set(b, "phrases", 0); await b.acc.sync(); await a.acc.sync(); await c.acc.sync(); for (const m of [a, b, c]) assert.deepEqual(m.st().settings.perDay, { words: 20, phrases: 0, talk: 15 });
  await a.acc.reset(); assert.deepEqual(a.st().settings.perDay, { words: 10, phrases: 10, talk: 10 });
});
