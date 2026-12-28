import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as L from "../js/logic.js";

const read = (n) => JSON.parse(readFileSync(new URL("../data/" + n, import.meta.url)));
const rows = read("talk.json"), sits = read("talk-situations.json"), spell = read("us-spelling.json");
const items = L.normalizeItems(read("vocab.json"), read("phrases.json"), rows);
const talk = L.buildTalk(items, rows, sits);
const byId = Object.fromEntries(items.map((x) => [x.id, x]));
const mine = items.filter((x) => x.deck === "talk");
const T = "2026-12-09", OPTS = { canListen: true };
let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

test("dữ liệu Giao tiếp: mục mới deck talk, band là cấp; ref gắn cách viết, IPA Mỹ vào mục có sẵn", () => {
  assert.ok(mine.length > 0);
  for (const x of mine) { assert.ok(L.LEVELS.includes(x.band), x.id); assert.equal(x.type, x.pos === "noun" || x.pos === "adjective" || x.pos === "adverb" || x.pos === "verb" ? "word" : "phrase", x.id); }
  for (const r of rows.filter((r) => r.kind === "ref")) { assert.ok(byId[r.id], r.id); assert.equal(byId[r.id].us.ipa, r.ipa); assert.notEqual(byId[r.id].deck, "talk"); }
  assert.equal(byId.w041.deck, "words", "mục dùng chung giữ nguyên id và deck, tiến độ chung");
});

test("lộ trình: cấp → tình huống theo thứ tự file, mục theo thứ tự dòng; tình huống chưa soạn thì bỏ", () => {
  assert.deepEqual(talk.levels.map((l) => l.band), ["A2", "B1", "B2"]);
  const t = talk.topics.A2;
  assert.ok(t.every((x) => x.ids.length > 0));
  assert.equal(t[0].name, "greetings");
  assert.deepEqual(t[0].ids, rows.filter((r) => r.situation === "greetings").map((r) => r.id));
  assert.equal(talk.levelOf.w041, "A2");
  assert.equal(byId.w041.talk.sit, "greetings");
  assert.equal(talk.levels[0].total, t.reduce((a, x) => a + x.ids.length, 0));
});

test("hội thoại: lượt nói gắn mục; điền vào hội thoại có ngữ cảnh và 3 đáp án sai khác nhau", () => {
  const it = byId.t0013, g = L.dialogGap(it, rnd);
  assert.equal(g.lines.filter((l) => l.gap).length, 1);
  assert.equal(g.lines.find((l) => l.gap).en, g.line.en);
  assert.ok(g.lines.length >= 2 && g.lines.length <= 5);
  const o = L.dialogOptions(g, talk.lines, rnd);
  assert.equal(o.length, 3); assert.equal(new Set([g.line.en, ...o]).size, 4);
  assert.equal(L.dialogGap(byId.t0003, rnd), null, "mục không có trong hội thoại");
});

test("dạng câu: mẫu câu có câu người kia nói thêm chọn câu đáp ở Stage 2; mục có trong hội thoại thêm điền vào hội thoại ở Stage 3", () => {
  assert.ok(L.stageKinds(byId.t0002, 2, OPTS).includes("reply"));
  assert.ok(L.stageKinds(byId.p5445, 2, OPTS).includes("reply"), "mục dùng chung mang câu người kia nói từ dòng ref");
  assert.equal(byId.p5445.register, "trung tính"); assert.equal(L.replyOptions(byId.p5445, items, rnd).length, 3);
  assert.ok(!L.stageKinds(byId.t0009, 2, OPTS).includes("reply"));
  assert.ok(L.stageKinds(byId.t0013, 3, OPTS).includes("dialog"));
  assert.ok(!L.stageKinds(byId.t0013, 4, OPTS).includes("dialog"), "Stage 4 không trắc nghiệm");
  assert.ok(L.stageKinds(byId.t0003, 2, OPTS).includes("listen"), "từ của Giao tiếp học như từ vựng");
  const ielts = items.find((x) => x.deck === "phrases" && !x.talk);
  assert.ok(!L.stageKinds(ielts, 3, OPTS).includes("dialog"));
  for (const x of mine.filter((x) => x.cue)) {
    const o = L.replyOptions(x, items, rnd);
    assert.equal(o.length, 3, x.text); assert.ok(o.every((c) => c.deck === "talk" && !L.isFrame(c) && c.id !== x.id), x.text);
    assert.ok(o.every((c) => !c.loose), "câu đáp dùng được nhiều nơi không làm đáp án sai: " + x.text);
    if (!x.cue.en.endsWith("?")) assert.ok(o.every((c) => !c.text.endsWith("?")), "người kia không hỏi thì đáp án sai không là câu hỏi: " + x.text);
  }
});

test("mẫu câu, cụm của Giao tiếp: mọi câu ví dụ đều điền được (bài điền câu / chọn khung)", () => {
  for (const x of mine.filter((x) => x.type === "phrase")) for (let i = 0; i < x.exs.length; i++) assert.ok(L.isFrame(x) ? L.frameCloze(x, i) : L.cloze(x, i), x.text + " · câu " + (i + 1));
  for (const x of mine.filter((x) => x.type === "word")) assert.ok(!x.explain.toLowerCase().includes(x.text.toLowerCase()), "giải thích không chứa chính từ: " + x.text);
});

test("chính tả Mỹ: đổi chữ giữ chữ hoa; Giao tiếp hiện cách viết Mỹ, gõ cách viết Anh vẫn đúng", () => {
  assert.equal(L.toUS("My favourite Colour is grey.", spell), "My favorite Color is gray.");
  const it = { ...items.find((x) => x.text === "neighbourhood") }, us = L.viewItem(it, spell, true);
  assert.equal(us.text, "neighborhood"); assert.ok(!/neighbour/.test(us.en)); assert.ok(L.cloze(us, 0) || !L.cloze(it, 0), "câu ví dụ đổi theo nên vẫn điền được");
  assert.ok(L.isCorrectTyped(us, "neighbourhood")); assert.ok(L.isCorrectTyped(us, "neighborhood"));
  const uk = L.viewItem(it, spell, false);
  assert.equal(uk.text, "neighbourhood"); assert.ok(L.isCorrectTyped(uk, "neighborhood"), "IELTS: gõ cách viết Mỹ cũng đúng");
  assert.equal(L.viewItem(byId.w041, spell, false), byId.w041, "không khác cách viết thì giữ nguyên mục");
  assert.equal(L.viewItem(byId.w041, spell, true).ipa, "/ˈkɑːliːɡ/", "IPA Mỹ");
  assert.ok(L.isCorrectTyped(L.viewItem(byId.t0026, spell, true), "neighbour"), "cột uk chỉ khác chính tả thì cũng chấm đúng");
  assert.ok(!L.isCorrectTyped(L.viewItem(byId.t0018, spell, true), "flatmate"), "từ Anh-Anh khác hẳn thì không");
});

test("kế hoạch hôm nay của lộ trình Giao tiếp: mục mới theo tình huống, bỏ qua mục đã học bên IELTS; ôn mọi mục của lộ trình", () => {
  const inDeck = (id) => Object.hasOwn(talk.levelOf, id), inBand = (id) => talk.levelOf[id] === "A2";
  const ids = talk.topics.A2[0].ids, shared = ids.find((id) => !id.startsWith("t"));
  const progress = { [shared]: { s: 5, p: 0 }, [ids[0]]: { s: 2, p: 0 }, w5178: { s: 4, p: 0, due: T, iv: 3, rv: "2026-12-06", sb: 3, df: 5 }, t0030: { s: 4, p: 0, due: T, iv: 3, rv: "2026-12-06", sb: 3, df: 5 } };
  const plan = L.dayPlan({ progress, topics: talk.topics.A2, today: T, daily: { n: 0 }, newPerDay: 10, byId, opts: OPTS, deck: "talk", band: "A2", inDeck, inBand });
  assert.ok(!plan.fresh.includes(shared), "đã học xong bên IELTS thì không giới thiệu lại");
  assert.deepEqual(plan.fresh, ids.filter((id) => id !== shared && id !== ids[0] && id !== "t0030").slice(0, 10));
  assert.deepEqual(plan.practice, [ids[0]]);
  assert.deepEqual(plan.due, ["t0030"], "ôn mục của lộ trình, không ôn từ IELTS không thuộc Giao tiếp");
  const o = L.otherPaths({ progress: { t0002: { s: 2, p: 0 } }, byId, today: T, deck: "words", bands: { words: "4.0-5.0", phrases: "4.0-5.0", talk: "A2" } });
  assert.deepEqual(o, [{ deck: "talk", band: "A2", active: 1, due: 0 }]);
});
