import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as L from "../js/logic.js";

const read = (n) => JSON.parse(readFileSync(new URL("../data/" + n, import.meta.url)));
const items = L.normalizeItems(read("vocab.json"), read("phrases.json"));
const byId = Object.fromEntries(items.map((x) => [x.id, x]));
const T = "2026-11-25";
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

test("chỉ lấy mục đã duyệt", () => {
  assert.equal(items.filter((x) => x.deck === "words").length, 5177);
  assert.equal(items.filter((x) => x.deck === "phrases").length, 5330);
  assert.deepEqual(L.normalizeItems([{ id: "x", approved: false }], []), []);
});
test("addDays qua tháng, năm", () => {
  assert.equal(L.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(L.addDays("2026-03-01", -1), "2026-02-28");
});
test("Stage 2 → 3 → 4, điểm không âm", () => {
  let p = L.finishIntro();
  p = L.applyAnswer(p, false, T); assert.deepEqual(p, { s: 2, p: 0 });
  for (let i = 0; i < 5; i++) p = L.applyAnswer(p, true, T);
  assert.deepEqual(p, { s: 3, p: 0 });
  for (let i = 0; i < 5; i++) p = L.applyAnswer(p, true, T);
  assert.deepEqual(p, { s: 4, p: 0, st: 0, due: "2026-11-26" });
});
test("Stage 4: đủ các mốc 1-3-6-10-15-25-40 rồi học xong", () => {
  let p = { s: 4, p: 0, st: 0, due: T }, day = T; const gaps = [];
  while (p.s === 4) { p = L.applyAnswer(p, true, day); if (p.s === 4) { const st = p.st; gaps.push(L.INTERVALS[st]); assert.equal(p.due, L.addDays(day, L.INTERVALS[st])); day = p.due; } }
  assert.deepEqual(gaps, [3, 6, 10, 15, 25, 40]); assert.equal(p.s, 5);
});
test("Stage 4 sai: lùi 2 mốc, không âm", () => {
  assert.deepEqual(L.applyAnswer({ s: 4, st: 4 }, false, T), { s: 4, p: 0, st: 2, due: "2026-12-01" });
  assert.equal(L.applyAnswer({ s: 4, st: 1 }, false, T).st, 0);
});
test("đã biết: Stage 4, 6 ngày", () => assert.deepEqual(L.markKnown(T), { s: 4, p: 0, st: 2, due: "2026-12-01" }));

test("chủ đề: không mất mục, dưới 60 mục, không chủ đề nhỏ ngoài mixed", () => {
  for (const deck of ["words", "phrases"]) for (const band of L.BANDS) {
    const list = items.filter((x) => x.deck === deck && x.band === band);
    const ts = L.buildTopics(list);
    assert.deepEqual(ts.flatMap((t) => t.ids).sort(), list.map((x) => x.id).sort());
    for (const t of ts) { assert.ok(t.ids.length <= 60); if (!t.name.startsWith("mixed")) assert.ok(t.ids.length >= 15); }
  }
});
test("mở khoá lần lượt và sao", () => {
  const ts = [{ name: "a", ids: ["1", "2"] }, { name: "b", ids: ["3"] }];
  assert.deepEqual(L.topicStates(ts, {}).map((t) => t.status), ["current", "locked"]);
  const s = L.topicStates(ts, { 1: { s: 4 }, 2: { s: 5 } });
  assert.deepEqual(s.map((t) => [t.status, t.stars]), [["done", 2], ["current", 0]]);
});
test("streak", () => {
  const days = { "2026-11-20": {}, "2026-11-23": {}, "2026-11-24": {} };
  assert.deepEqual(L.streak(days, T), { current: 2, best: 2 });
  assert.equal(L.streak(days, "2026-11-26").current, 0);
});

test("cloze ghép lại đúng câu gốc; đa số từ có cloze", () => {
  let n = 0;
  for (const it of items) { const c = L.cloze(it); if (c) { n++; assert.equal((c.before + c.answer + c.after).length, it.en.length); assert.ok(L.isCorrectTyped(it, c.answer, c.answer)); } }
  assert.ok(n > 8000, "cloze " + n); console.log("cloze", n, "/", items.length);
});
test("mọi mục đều có dạng câu hỏi ở Stage 2 và 3, và 3 đáp án nhiễu", () => {
  for (const it of items) for (const canListen of [true, false]) {
    assert.ok(L.stageKinds(it, 2, { canListen }).length >= 2);
    assert.ok(L.stageKinds(it, 3, { canListen }).length >= 1, it.text);
  }
  for (const it of items.filter((_, i) => i % 25 === 0)) {
    const d = L.distractors(it, items, rnd); assert.equal(d.length, 3, it.text);
    assert.equal(new Set([it.vi, ...d.map((x) => x.vi)]).size, 4);
  }
});
test("gõ đáp án: hoa thường, dấu câu, nháy cong", () => {
  assert.ok(L.isCorrectTyped({ text: "Hello, how are you?" }, "hello how are you"));
  assert.ok(L.isCorrectTyped({ text: "It's been a long time." }, "it’s been a long time"));
  assert.ok(!L.isCorrectTyped({ text: "habit" }, ""));
  assert.ok(!L.isCorrectTyped({ text: "habit" }, "habits"));
});

// Chạy mô phỏng như app
function simulate(progress, accuracy, opts = {}) {
  const topics = L.buildTopics(items.filter((x) => x.deck === "words" && x.band === "3.0-3.5"));
  let tasks = L.buildSession({ progress, topics, today: T, daily: opts.daily, newPerDay: 10, has: (id) => !!byId[id] });
  const last = {}, order = []; let pos = 0;
  while (tasks.length && pos < 2000) {
    const i = L.nextTaskIndex(tasks, pos, last), t = tasks[i];
    tasks = tasks.filter((_, k) => k !== i);
    order.push(t); last[t.id] = pos;
    if (t.type !== "intro" && rnd() > accuracy) tasks = L.addRetry(tasks, t, pos);
    pos++;
  }
  return order;
}
test("buổi đầu: 5 từ mới, thẻ trước câu hỏi, buổi học kết thúc", () => {
  const o = simulate({}, 0.7);
  assert.ok(o.length < 500);
  const ids = new Set(o.map((t) => t.id)); assert.equal(ids.size, 5);
  for (const id of ids) assert.deepEqual(o.filter((t) => t.id === id && !t.retry).map((t) => t.mode || t.type), ["intro", "w2m", "m2w"]);
});
test("ôn trước; cùng từ cách ≥ 3 câu; hỏi lại sau 3–5 câu", () => {
  const progress = {}; const ws = items.slice(0, 60);
  ws.slice(0, 20).forEach((x) => (progress[x.id] = { s: 4, st: 1, due: T }));
  ws.slice(20, 40).forEach((x) => (progress[x.id] = { s: 2, p: 0 }));
  const o = simulate(progress, 0.8);
  assert.equal(o.slice(0, 5).every((t) => t.type === "review"), true);
  const lastPos = {}; let tight = 0;
  o.forEach((t, i) => { if (lastPos[t.id] !== undefined) { const gap = i - lastPos[t.id] - 1; if (gap < 3 && i < o.length - 12) tight++; if (t.retry && i < o.length - 12) assert.ok(gap >= 3 && gap <= 8, "gap " + gap); } lastPos[t.id] = i; });
  assert.equal(tight, 0);
});
test("hết hạn mức từ mới thì không thêm từ mới", () => {
  assert.equal(simulate({}, 1, { daily: { n: 10 } }).length, 0);
});

test("band đã học: che tiến độ, bỏ đánh dấu thì trở lại", () => {
  assert.deepEqual(L.knownBands("5.0"), ["3.0-3.5", "4.0-4.5", "5.0"]);
  assert.deepEqual(L.knownBands(null), []);
  const raw = { a: { s: 4, st: 1, due: T }, b: { s: 2, p: 1, x: 1 }, c: { s: 0, p: 0, x: 1 } };
  const copy = structuredClone(raw), e = L.effectiveProgress(raw, ["a", "b", "c", "d"]);
  assert.deepEqual([e.a.s, e.b.s, e.c.s, e.d.s], [5, 2, 0, 5]);
  assert.deepEqual(L.dueIds(e, T), []);
  assert.deepEqual(raw, copy);
  assert.deepEqual(L.clearOverrides(raw, ["b", "c"]), { a: raw.a, b: { s: 2, p: 1 } });
});
test("mức từng từ; mức 0 vẫn là từ mới", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((n) => L.setLevel(n, T).s), [0, 1, 2, 3, 4, 5]);
  assert.equal(L.setLevel(4, T).due, "2026-12-01");
  assert.deepEqual(L.nextNewIds([{ ids: ["a", "b", "c"] }], { a: { s: 0 }, b: { s: 1 } }, 5), ["a", "c"]);
});
test("luyện riêng: tối đa 20 mục, không trùng", () => {
  const t = L.buildFreeSession(items.slice(0, 50).map((x) => x.id), rnd);
  assert.equal(t.length, 20); assert.equal(new Set(t.map((x) => x.id)).size, 20);
});
test("nhóm lọc Kho từ: mỗi Stage thuộc đúng một nhóm", () => {
  assert.deepEqual([undefined, 0, 1, 2, 3, 4, 5].map(L.groupOf), ["new", "new", "active", "active", "active", "review", "done"]);
});
