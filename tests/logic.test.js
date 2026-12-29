import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as L from "../js/logic.js";
import { MERGED, mergeProgress } from "../js/merged.js";

const read = (n) => JSON.parse(readFileSync(new URL("../data/" + n, import.meta.url)));
const items = L.normalizeItems(read("vocab.json"), read("phrases.json"));
const byId = Object.fromEntries(items.map((x) => [x.id, x]));
const T = "2026-11-25";
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

test("chỉ lấy mục đã duyệt", () => {
  assert.equal(items.filter((x) => x.deck === "words").length, 4244);
  assert.equal(items.filter((x) => x.deck === "phrases").length, 3089);
  assert.deepEqual(L.normalizeItems([{ id: "x", approved: false }], []), []);
});
test("addDays qua tháng, năm", () => {
  assert.equal(L.addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(L.addDays("2026-03-01", -1), "2026-02-28");
});
const OPTS = { canListen: true }, MUTE = { canListen: false };
const word = items.find((x) => x.deck === "words" && L.cloze(x)), phrase = items.find((x) => x.deck === "phrases" && L.cloze(x) && L.arrangeUnits(x));
test("từ vựng: mỗi dạng 2 điểm mới qua Stage, không lấy dạng này bù dạng kia; sai không trừ điểm", () => {
  const ans = (p, kind, ok, opts = OPTS) => L.applyAnswer(p, ok, T, { it: word, kind, opts });
  let p = L.finishIntro();
  p = ans(p, "w2m", false); assert.equal(p.s, 2); assert.equal(p.k.w2m, 0);
  for (let i = 0; i < 9; i++) p = ans(p, "w2m", true);
  assert.equal(p.s, 2); assert.equal(p.k.w2m, 2); assert.ok(p.p <= 4);
  p = ans(p, "m2w", true); p = ans(p, "w2m", false); assert.deepEqual([p.k.w2m, p.k.m2w], [2, 1], "sai không trừ điểm");
  p = ans(p, "listen", true); p = ans(p, "listen", true);
  assert.equal(p.s, 2, "còn thiếu m2w"); p = ans(p, "m2w", true); assert.deepEqual(p, { s: 3, p: 0 });
  p = ans(p, "typeMeaning", true); assert.equal(p.s, 3); p = ans(p, "typeMeaning", true);
  assert.equal(p.s, 4); assert.equal(p.iv, 3); assert.equal(p.due, "2026-11-28");
});
test("từ vựng: Stage 3 và 4 chỉ nghĩa → gõ từ, không có nghe → gõ từ", () => {
  assert.deepEqual(L.stageKinds(word, 3, OPTS), ["typeMeaning"]);
  for (const st of [0, 6]) for (let i = 0; i < 40; i++) assert.equal(L.pickKind(word, { s: 4, st }, OPTS, rnd), "typeMeaning");
  let p = { s: 3, p: 0 }; for (let i = 0; i < 2; i++) p = L.applyAnswer(p, true, T, { it: word, kind: "typeMeaning", opts: MUTE });
  assert.equal(p.s, 4);
  const old = { s: 3, p: 1, k: { typeMeaning: 1, typeListen: 1 } };
  assert.equal(L.applyAnswer(old, true, T, { it: word, kind: "typeMeaning", opts: OPTS }).s, 4, "điểm nghe → gõ từ cũ không chặn lên Stage");
});
test("từ vựng: hỏi dạng còn thiếu điểm trước", () => {
  for (let i = 0; i < 40; i++) assert.equal(L.pickKind(word, { s: 2, p: 4, k: { w2m: 2, m2w: 2, listen: 1 } }, OPTS, rnd, "listen"), "listen");
});
test("từ vựng không có câu điền vào câu ở Stage 2, 3, 4 và luyện thêm; điểm cũ của dạng này không chặn lên Stage", () => {
  for (const x of items.filter((x) => x.deck === "words")) for (const st of [2, 3, 4]) assert.ok(!L.stageKinds(x, st, OPTS).includes("blank"), x.text);
  for (let i = 0; i < 60; i++) assert.notEqual(L.pickFreeKind(word, OPTS, rnd), "blank");
  assert.equal(L.needOf(word, undefined, OPTS), 9); assert.equal(L.needOf(word, undefined, MUTE), 7);
  const old = { s: 2, p: 4, k: { w2m: 2, m2w: 2, listen: 1, blank: 0 } };
  assert.deepEqual(L.applyAnswer(old, true, T, { it: word, kind: "listen", opts: OPTS }), { s: 3, p: 0 });
  assert.ok(phrases.every((x) => !L.stageKinds(x, 2, OPTS).includes("blank") && !L.stageKinds(x, 4, OPTS).includes("blank")) && phrases.filter((x) => L.stageKinds(x, 3, OPTS).includes("blank")).length > 1100, "cụm từ điền câu ở Stage 3, không ở Stage 2 và 4");
});
test("tiến độ cũ ở Stage 2–3 giữ Stage, điểm chia vào các dạng, chưa tự qua", () => {
  for (const s of [2, 3]) for (let p = 0; p < 5; p++) {
    const kinds = L.stageKinds(word, s, OPTS), pts = L.kindPoints({ s, p }, kinds), sum = Object.values(pts).reduce((a, n) => a + n, 0);
    assert.equal(sum, Math.min(p, kinds.length * 2 - 1)); assert.ok(L.needOf(word, { s, p }, OPTS) >= 1);
    assert.equal(L.applyAnswer({ s, p }, false, T, { it: word, kind: kinds[0], opts: OPTS }).s, s);
  }
});
const phrases = items.filter((x) => x.deck === "phrases"), P = (t) => phrases.find((x) => x.text === t);
// Họ từ gắn trên một bản riêng của kho, để các test khác giữ từ vựng chỉ có nghĩa → gõ từ.
const fItems = L.normalizeItems(read("vocab.json"), read("phrases.json")), fams = L.attachFamilies(fItems, read("families.json"));
const F = (t) => fItems.find((x) => x.text === t);
test("họ từ: mỗi từ trong kho thuộc tối đa một họ, từ cơ bản không có trong kho", () => {
  const seen = new Set(), texts = new Set(fItems.map((x) => x.text.toLowerCase()));
  for (const f of fams) for (const m of f.members) {
    if (m.id) { assert.ok(!seen.has(m.id), m.text); seen.add(m.id); assert.equal(F(m.text).fam, f); }
    else assert.ok(!texts.has(m.text.toLowerCase()) && m.pos, "từ cơ bản: " + m.text);
  }
  assert.ok(seen.size > 550);
  assert.deepEqual(fams.filter((f) => f.root === "tract").map((f) => f.members[0].text), ["attract", "distract", "extract", "contract", "intractable"]);
  assert.equal(F("attractive").fam.rootVi, "kéo");
  const roots = fams.map((f) => f.root);
  for (const r of new Set(roots.filter(Boolean))) assert.equal(roots.lastIndexOf(r) - roots.indexOf(r), roots.filter((x) => x === r).length - 1, "các họ gốc " + r + " liền nhau");
});
test("họ từ: dạng đúng của từ che từ trong câu ví dụ, gợi ý bằng từ đầu họ", () => {
  const cz = L.formCloze(F("attractive"));
  assert.equal(cz.hint, "attract"); assert.equal(cz.answer, "attractive"); assert.ok(L.isCorrectForm(" Attractive ", cz) && !L.isCorrectForm("attraction", cz));
  assert.deepEqual(L.formOptions(F("attractive")).map((m) => m.text), ["attract", "attraction", "unattractive"]);
  assert.equal(L.formCloze(F("attract")), null, "không hỏi từ đầu họ");
  assert.equal(L.formCloze(F("depend on")), null, "gợi ý depend đã là đáp án");
  assert.equal(L.formCloze(F("salary")), null, "từ không có họ");
  assert.ok(L.formOptions(F("unexpected")).some((m) => m.text === "expect"), "đáp án sai có cả từ đầu họ");
  assert.equal(L.formCloze(F("developed")).hint, "develop");
  const th = F("threaten"), tz = L.formCloze(th);
  assert.equal(tz.answer, "threatens"); assert.ok(!L.isCorrectForm("threaten", tz) && L.isCorrectForm("threatens", tz));
  assert.ok(L.isBareForm(th, "Threaten", tz), "gõ từ chưa chia: cho gõ lại"); assert.ok(!L.isBareForm(th, "threat", tz));
  assert.ok(!L.isBareForm(F("attractive"), "attractive", L.formCloze(F("attractive"))), "câu dùng đúng dạng gốc thì không cần báo");
});
test("họ từ: Stage 3 thêm dạng đúng của từ (trắc nghiệm nếu đủ đáp án), Stage 4 tự gõ", () => {
  assert.deepEqual(L.stageKinds(F("attractive"), 3, OPTS), ["typeMeaning", "form"]);
  assert.deepEqual(L.stageKinds(F("attractive"), 4, OPTS), ["typeMeaning", "typeForm"]);
  assert.deepEqual(L.stageKinds(F("attract"), 3, OPTS), ["typeMeaning"]);
  assert.deepEqual(L.stageKinds(F("supporters") || F("supporter"), 3, OPTS), ["typeMeaning", "typeForm"], "câu dùng số nhiều: chỉ cho gõ");
  for (const x of fItems.filter((y) => y.fam && L.formCloze(y))) {
    const k3 = L.stageKinds(x, 3, OPTS);
    assert.equal(k3[1], L.formOptions(x) ? "form" : "typeForm", x.text);
    assert.ok(L.formOptions(x) === null || L.formOptions(x).length >= 2);
  }
  let p = { s: 3, p: 0 }; const it = F("attractive");
  for (const kind of ["typeMeaning", "typeMeaning", "form"]) p = L.applyAnswer(p, true, T, { it, kind, opts: OPTS });
  assert.equal(p.s, 3, "còn thiếu dạng đúng của từ"); p = L.applyAnswer(p, true, T, { it, kind: "form", opts: OPTS }); assert.equal(p.s, 4);
  assert.equal(L.needOf(it, undefined, OPTS), 9, "thêm 2 câu dạng đúng của từ, bớt 2 câu nghe so với từ không có họ");
  assert.deepEqual(L.stageKinds(it, 2, OPTS), ["w2m", "m2w"], "từ thuộc một họ bỏ câu nghe ở Stage 2");
  assert.deepEqual(L.stageKinds(F("salary"), 2, OPTS), ["w2m", "m2w", "listen"], "từ không có họ vẫn có câu nghe");
});
test("học theo họ: kéo xuống tối đa 1 bậc band; cùng band thì cùng chủ đề, đứng liền nhau; mỗi từ một mục", () => {
  const g = L.groupFamilies(fItems.slice());
  assert.equal(g.length, fItems.length);
  for (const f of fams) {
    const its = f.members.filter((m) => m.id).map((m) => F(m.text));
    if (!its.length) continue;
    const at = (b) => L.BANDS.indexOf(b), lo = Math.min(...its.map((x) => at(x.ownBand)));
    for (const x of its) assert.equal(at(x.band), Math.max(lo, at(x.ownBand) - L.FAMILY_PULL), x.text);
    for (const b of new Set(its.map((x) => x.band))) {
      const xs = its.filter((x) => x.band === b), pos = xs.map((x) => g.indexOf(x)).sort((p, q) => p - q);
      assert.ok(xs.every((x) => x.topic === xs[0].topic), "cùng chủ đề: " + f.members[0].text);
      assert.equal(pos[pos.length - 1] - pos[0], pos.length - 1, "liền nhau: " + f.members[0].text);
    }
  }
  assert.equal(F("opportunism").ownBand, "8.0+"); assert.equal(F("opportunism").band, "7.5-8.0", "từ khó chỉ xuống 1 bậc");
  assert.equal(F("productivity").band, "5.0-6.0", "productivity 6.0–6.5 không về 4.0–5.0 cùng produce");
  assert.equal(F("unattractive").ownBand, "5.0-6.0"); assert.equal(F("unattractive").band, "4.0-5.0");
  assert.equal(F("salary").ownBand, undefined, "từ không có họ giữ band");
  // Mục mới lấy theo chủ đề ra cả họ; giới hạn mỗi ngày tính từng từ, phần còn lại của họ ra đầu tiên hôm sau.
  const band = g.filter((x) => x.deck === "words" && x.band === "4.0-5.0"), topics = L.buildTopics(band);
  const t = topics.find((t) => t.ids.some((id) => byIdOf(g)[id].text === "attract"));
  const first = Math.min(...["attract", "attraction", "attractive", "unattractive"].map((w) => t.ids.indexOf(F(w).id))), fam = t.ids.slice(first, first + 4).map((id) => byIdOf(g)[id].text);
  assert.deepEqual(fam.sort(), ["attract", "attraction", "attractive", "unattractive"]);
  const progress = Object.fromEntries(t.ids.slice(0, first + 2).map((id) => [id, { s: 2, p: 0 }]));
  assert.deepEqual(L.nextNewIds([t], progress, 2), t.ids.slice(first + 2, first + 4), "hai từ còn lại của họ attract");
});
const byIdOf = (list) => Object.fromEntries(list.map((x) => [x.id, x]));
test("giải thích nghĩa không lộ từ đang học hay từ cùng họ (hiện ở câu nghĩa → từ)", () => {
  const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const has = (text, w) => new RegExp("(?<![\\p{L}])" + esc(w) + "(?![\\p{L}])", "iu").test(text);
  for (const x of fItems.filter((y) => y.explain)) {
    for (const w of [x.text, ...(x.fam ? x.fam.members.map((m) => m.text) : [])]) assert.ok(!has(x.explain, w), x.text + ": giải thích chứa " + w);
    assert.ok(x.usage, x.text + ": có giải thích thì có cả cách dùng");
  }
});
test("từ mới thêm cho họ từ: câu ví dụ chứa đúng từ", () => {
  for (const x of fItems.filter((y) => y.deck === "words" && Number(y.id.slice(1)) > 5177)) assert.ok(L.cloze(x), x.text);
});

test("cụm từ: chia nhóm và dạng câu", () => {
  const n = { A: 0, B: 0, C: 0 }; for (const x of phrases) n[L.phraseGroup(x)]++;
  assert.deepEqual(n, { A: 2801, B: 121, C: 167 });
  for (const x of phrases) for (const opts of [OPTS, MUTE]) {
    const k2 = L.stageKinds(x, 2, opts), k3 = L.stageKinds(x, 3, opts), g = L.phraseGroup(x);
    assert.ok(k2.length >= 2 && k3.length >= 1 && new Set([...k2, ...k3]).size === k2.length + k3.length, x.text);
    assert.deepEqual(k2, ["w2m", "m2w"], x.text); assert.equal(k3.includes("frame"), g === "C" && !!L.frameCloze(x), x.text);
    const k4 = L.stageKinds(x, 4, opts), whole = g === "A" ? "typeMeaning" : L.arrangeUnits(x) ? "arrange" : "typeMeaning", gap = L.gapSpots(x).length > 0;
    if (g === "C") { assert.deepEqual(k3, [gap ? "typeGap" : "typeMeaning", "frame"], x.text); assert.deepEqual(k4, ["typeMeaning"], "khung không xếp từ: " + x.text); continue; }
    const cz = x.exs.some((_, i) => L.cloze(x, i)); // có câu ví dụ nào ra được bài điền câu
    if (cz) assert.deepEqual(k3, [g === "A" && gap ? "typeGap" : whole, "blank"], x.text); else assert.deepEqual(k3, gap ? ["typeGap", whole] : [whole], x.text);
    assert.ok(!k4.includes("typeGap") && !k4.includes("blank") && k4[0] === whole, "Stage 4 bỏ gõ từ còn thiếu: " + x.text);
    for (const st of [0, 6]) assert.ok(k4.includes(L.pickKind(x, { s: 4, st }, opts, rnd)));
    assert.equal(L.stageKinds(x, 4, opts).includes("typeBlank"), cz, x.text);
  }
  assert.ok(phrases.filter((x) => L.isFrame(x) && L.frameCloze(x)).length >= 125);
});
test("cụm từ: mỗi dạng 2 điểm, qua hết tới Stage 4", () => {
  for (const x of [phrase, phrases.find((y) => L.phraseGroup(y) === "B"), phrases.find((y) => L.isFrame(y) && L.frameCloze(y) && L.arrangeUnits(y))]) {
    let p = L.finishIntro(), n = 0; const total = L.needOf(x, p, OPTS);
    while (p.s < 4 && n < 100) { p = L.applyAnswer(p, true, T, { it: x, kind: L.pickKind(x, p, OPTS, rnd), opts: OPTS }); n++; }
    assert.equal(n, total, x.text); assert.equal(p.iv, 3);
  }
  assert.equal(L.needOf(P("build trust"), undefined, OPTS), 9);
});
test("gõ từ còn thiếu: ghép lại đúng cụm; phrasal verb che tiểu từ", () => {
  for (const x of phrases) { if (!L.gapSpots(x).length) continue; for (let i = 0; i < 3; i++) {
    const g = L.pickGap(x, rnd); assert.equal(g.before + g.answer + g.after, x.text.split(/\s+/).join(" ")); assert.ok(/\p{L}/u.test(g.answer), x.text);
    assert.ok(L.isCorrectGap(x, g.answer.toUpperCase(), g)); assert.ok(L.isCorrectGap(x, x.text, g)); assert.ok(!L.isCorrectGap(x, "zzz", g)); } }
  const g = L.pickGap(P("get up"), rnd); assert.equal(g.answer, "up"); assert.ok(g.particle);
  // Collocation che từ đi kèm đứng trước, không che từ chính.
  assert.equal(L.pickGap(P("build trust"), () => 0.9).answer, "build"); assert.equal(L.pickGap(P("heavy traffic"), () => 0.9).answer, "heavy");
  // Gõ cụm vào câu ở Stage 4: đúng dạng trong câu hoặc dạng gốc; phrasal verb bị tách gõ hai phần.
  const gm = P("get married"), cg = L.cloze(gm); assert.equal(L.blankAnswer(cg), "got married");
  assert.ok(L.isCorrectBlank(gm, "Got married", cg) && L.isCorrectBlank(gm, "get married", cg) && !L.isCorrectBlank(gm, "got", cg));
  const pa = P("put away"), cp = L.cloze(pa); assert.ok(L.isCorrectBlank(pa, "put away", cp) && !L.isCorrectBlank(pa, "away", cp));
});
test("xếp từ: đủ ô, ghép lại đúng, khung giữ chỗ …", () => {
  for (const x of phrases) { const a = L.arrangeUnits(x); if (!a) continue;
    assert.equal(a.pattern.filter((v) => !v).length, a.units.length);
    let i = 0; const full = a.pattern.map((v) => v || a.units[i++]).join(" "); assert.equal(L.normalizeAnswer(full), L.normalizeAnswer(x.text)); }
});
test("khung trong câu ví dụ: ghép lại đúng câu, phần che đúng là khung", () => {
  for (const x of phrases.filter(L.isFrame)) { const f = L.frameCloze(x); if (!f) continue;
    assert.equal(f.map((v) => v.text).join(""), x.en); assert.ok(f.some((v) => v.gap) && f.some((v) => !v.gap));
    assert.equal(L.normalizeAnswer(f.filter((v) => v.gap).map((v) => v.text).join(" ")).replace(/['’]/g, "'"), L.normalizeAnswer(x.text).replace(/[,]/g, ""), x.text); }
});
test("phrasal verb tách rời vẫn có câu điền", () => {
  const c = L.cloze(P("put away")); assert.deepEqual([c.answer.toLowerCase(), c.answer2], ["put", "away"]); assert.match(c.mid, /toys/);
});
test("chấm cụm từ: co rút, sb, one's; không chấp nhận sai từ", () => {
  const ok = (text, v) => L.isCorrectTyped({ deck: "phrases", type: "phrase", text }, v);
  assert.ok(ok("I'm afraid so", "I am afraid so")); assert.ok(ok("I do not mind", "I don't mind")); assert.ok(ok("be out of one's depth", "be out of my depth")); assert.ok(ok("tell somebody off", "tell sb off")); assert.ok(ok("Let's go", "let us go"));
  assert.ok(!ok("lose confidence", "lose confident")); assert.ok(!ok("get up", "get off")); assert.ok(!ok("in my view", "in your view")); assert.ok(!L.isCorrectTyped({ deck: "words", type: "word", text: "sb" }, "somebody"));
});
test("đáp án nhiễu của cụm: 3 cái, khác nghĩa, có cụm dễ nhầm", () => {
  let near = 0, pv = 0;
  phrases.filter((_, i) => i % 9 === 0).forEach((x) => { const d = L.distractors(x, items, rnd); assert.equal(d.length, 3, x.text); assert.equal(new Set([x.text, ...d.map((y) => y.text)]).size, 4);
    assert.ok(d.every((y) => L.isFrame(y) === L.isFrame(x)), x.text);
    if (L.isFrame(x)) { const parts = (y) => y.text.split(/\.\.\.|…/).filter((t) => /\p{L}/u.test(t)).length; assert.ok(d.every((y) => parts(y) === parts(x)), "khung: đáp án sai cùng số chỗ trống: " + x.text); }
    if (x.pos === "phrasal verb") { pv++; const e = (y) => { const w = L.normalizeAnswer(y.text).split(" "); return [w[0], w.at(-1)]; }; if (d.some((y) => e(y)[0] === e(x)[0] || e(y)[1] === e(x)[1])) near++; } });
  assert.ok(near / pv > 0.9, near + "/" + pv);
});
test("mỗi set chỉ một phrasal verb mới cho mỗi động từ; vẫn học hết", () => {
  const get = phrases.filter((x) => x.pos === "phrasal verb" && x.text.startsWith("get ")).slice(0, 6), topics = [{ name: "t", ids: get.map((x) => x.id) }];
  const plan = L.dayPlan({ progress: {}, topics, today: T, daily: null, newPerDay: 10, byId, opts: OPTS });
  const set = L.buildSet(plan, 30); assert.equal(set.filter((t) => t.type === "intro").length, 1);
  assert.equal(plan.fresh.length, 6);
});
test("gõ đúng từ khác cùng nghĩa thì không chấm", () => {
  const a = items.find((x) => x.deck === "words" && x.text === "achieve"), b = items.find((x) => x.deck === "words" && x.text === "attain");
  assert.equal(L.sameMeaning(a, "Attain", items).id, b.id);
  assert.equal(L.sameMeaning(a, "achieve", items), null); assert.equal(L.sameMeaning(a, "family", items), null); assert.equal(L.sameMeaning(a, "  ", items), null);
});
test("Stage 4 FSRS: luôn đúng thì 3-14-57-180 rồi đã xong", () => {
  let p = L.startReview(T), day = T; const gaps = [];
  while (p.s === 4) { gaps.push(p.iv); assert.equal(p.due, L.addDays(day, p.iv)); day = p.due; p = L.applyAnswer(p, true, day); }
  assert.deepEqual(gaps, [3, 14, 57, 180]); assert.deepEqual(L.reviewChain(), gaps); assert.deepEqual(p, { s: 5, p: 0 });
});
test("Stage 4 sai: ôn lại sớm, không xong ở mốc 180 nếu sai", () => {
  let p = L.startReview(T); for (let i = 0; i < 3; i++) p = L.applyAnswer(p, true, p.due);
  assert.equal(p.iv, 180); assert.equal(p.rd, p.rv);
  // Mục cũ đang ở mốc 90: đúng thì chưa xong, hẹn tiếp tới 180.
  const at90 = { s: 4, p: 0, iv: 90, rv: "2026-08-27", due: T, sb: 100, df: 5 }; assert.equal(L.applyAnswer(at90, true, T).s, 4);
  const q = L.applyAnswer(p, false, p.due);
  assert.equal(q.s, 4); assert.ok(q.iv < 10 && q.iv >= 1); assert.equal(q.rv, p.due);
});
test("đã biết: Stage 4, 8 ngày", () => { const p = L.markKnown(T); assert.deepEqual([p.s, p.iv, p.due], [4, 8, "2026-12-03"]); });
test("tiến độ cũ theo mốc: giữ ngày ôn, lần ôn kế chuyển sang FSRS", () => {
  [1, 3, 6, 10, 15, 25, 40].forEach((iv, st) => {
    const old = { s: 4, p: 0, st, due: T }, f = L.fsrsOf(old);
    assert.equal(f.rv, L.addDays(T, -iv)); assert.equal(f.s, iv);
    assert.deepEqual(L.dueIds({ a: old }, T), ["a"]);
    const ok = L.applyAnswer(old, true, T), no = L.applyAnswer(old, false, T);
    assert.ok(ok.s === 4 && ok.iv > iv && ok.iv <= 180, "đúng " + iv + " → " + ok.iv);
    assert.ok(no.s === 4 && no.iv <= Math.max(1, iv), "sai " + iv + " → " + no.iv);
    for (const r of [ok, no]) { assert.ok(r.st >= 0 && r.st <= 6); assert.match(r.due, /^\d{4}-\d\d-\d\d$/); assert.deepEqual(JSON.parse(JSON.stringify(r)), r); }
  });
  assert.equal(L.applyAnswer({ s: 4 , st: 9, due: T }, true, T).s, 4);
});
test("daysBetween qua tháng, năm, đổi giờ", () => {
  assert.equal(L.daysBetween("2026-12-30", "2027-01-02"), 3); assert.equal(L.daysBetween("2026-03-28", "2026-03-30"), 2); assert.equal(L.daysBetween(T, T), 0);
});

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
  for (const it of items) { const c = L.cloze(it); if (c) { n++; assert.equal((c.before + c.answer + (c.mid || "") + (c.answer2 || "") + c.after).length, it.en.length); } }
  assert.ok(n > 5700, "cloze " + n); console.log("cloze", n, "/", items.length);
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

// Chạy mô phỏng một set như app: bỏ task không còn hợp Stage, trả lời, hỏi lại câu sai.
const band3 = L.buildTopics(items.filter((x) => x.deck === "words" && x.band === "4.0-5.0"));
function planOf(progress, st) { return L.dayPlan({ progress, topics: band3, today: T, daily: st.daily, newPerDay: 10, byId, opts: OPTS }); }
function runSet(progress, st, size, accuracy) {
  let tasks = L.buildSet(planOf(progress, st), size); const planned = tasks.length;
  const last = {}, lastKind = {}, order = []; let pos = 0;
  while (tasks.length && pos < 3000) {
    const i = L.nextTaskIndex(tasks, pos, last), t = tasks[i], it = byId[t.id], pr = progress[t.id] || { s: 0, p: 0 };
    tasks = tasks.filter((_, k) => k !== i);
    if (t.type === "intro" ? pr.s > 1 : t.type === "practice" ? !L.asksPractice(pr, T) : pr.s !== 4) continue;
    order.push(t);
    if (t.type === "intro") { progress[t.id] = { ...L.finishIntro(), nd: T }; st.daily.n++; }
    else {
      const ok = rnd() < accuracy;
      if (!(t.type === "review" && t.retry)) { const kind = (lastKind[t.id] = L.pickKind(it, pr, OPTS, rnd, lastKind[t.id])); progress[t.id] = L.carry(pr, { ...L.applyAnswer(pr, ok, T, { it, kind, opts: OPTS }), last: String(1e6 + st.clock++) }, T); }
      if (!ok) tasks = L.addRetry(tasks, t, pos);
    }
    last[t.id] = pos++;
  }
  assert.ok(pos < 3000, "set phải kết thúc");
  return { order, planned };
}
const SIZES = [10, 20, 30, 40, 50, 100];
const state0 = () => ({ daily: { n: 0 }, clock: 0 });
const mixed = () => {
  const progress = {}, ws = items.filter((x) => x.deck === "words").slice(1000, 1060);
  ws.slice(0, 30).forEach((x) => (progress[x.id] = { s: 4, p: 0, st: 1, due: T })); ws.slice(30, 50).forEach((x) => (progress[x.id] = { s: 2, p: 0 })); ws.slice(50).forEach((x) => (progress[x.id] = { s: 3, p: 1 }));
  return progress;
};
test("mọi cỡ set: không quá cỡ đã chọn, đủ cả ôn, luyện, mới và trộn đều", () => {
  for (const size of SIZES) {
    const progress = mixed(), tasks = L.buildSet(planOf(progress, state0()), size);
    assert.equal(tasks.length, size);
    const kind = (t) => (t.type === "review" ? "r" : progress[t.id] ? "p" : "n"), halves = [tasks.slice(0, size / 2), tasks.slice(size / 2)].map((h) => h.map(kind));
    for (const k of ["r", "p", "n"]) { const [x, y] = halves.map((h) => h.filter((v) => v === k).length); assert.ok(x + y >= 2, size + k); assert.ok(Math.abs(x - y) <= 2, size + k + x + "/" + y); }
  }
});
test("set đầu tiên của người mới: thẻ trước câu hỏi, rồi luyện Stage 2 cho đủ set", () => {
  const { order, planned } = runSet({}, state0(), 20, 1);
  assert.equal(planned, 20); assert.equal(new Set(order.map((t) => t.id)).size, 5);
  for (const id of new Set(order.map((t) => t.id))) assert.deepEqual(order.filter((t) => t.id === id).slice(0, 2).map((t) => t.type + (t.first ? "1" : "")), ["intro", "practice1"]);
});
test("cả ngày qua nhiều set: số câu đúng như kế hoạch, học hết tới Stage 4, không giới hạn ngày", () => {
  for (const size of SIZES) {
    const progress = mixed(), st = state0(), total = planOf(progress, st).questions; let n = 0, sets = 0;
    while (planOf(progress, st).questions > 0 && sets < 400) { const before = planOf(progress, st).questions, r = runSet(progress, st, size, 1); assert.ok(r.order.length <= size * 1.3); assert.ok(r.order.length > 0); assert.equal(planOf(progress, st).questions, before - r.order.length); n += r.order.length; sets++; }
    assert.equal(n, total); assert.equal(st.daily.n, 10);
    assert.ok(Object.values(progress).every((p) => p.s === (p.nd ? 3 : 4)), "mục mới dừng ở Stage 3, mục cũ tới Stage 4"); assert.equal(planOf(progress, st).waiting, 10); assert.ok(sets <= L.setCount(total, size) + 1, size + ": " + sets + " set / " + total);
  }
});
test("set nào cũng có nhiều từ: còn mục mới thì ít nhất 2 mục mới, không có set cuối chỉ một câu", () => {
  for (const size of [10, 20, 30]) for (let run = 0; run < 5; run++) {
    const progress = {}, st = state0(); let first = true;
    for (let k = 0; k < 60; k++) {
      const plan = planOf(progress, st); if (!plan.questions) break;
      const fresh = plan.fresh.length, { order } = runSet(progress, st, size, 1), ids = new Set(order.map((t) => t.id)), news = new Set(order.filter((t) => t.type === "intro").map((t) => t.id));
      assert.ok(news.size >= Math.min(2, fresh), size + ": " + news.size + " từ mới"); assert.ok(ids.size >= (first ? 3 : 4), size + ": set chỉ " + ids.size + " từ"); first = false;
    }
  }
  assert.deepEqual([0, 1, 20, 26, 27, 46, 47].map((n) => L.setCount(n, 20)), [0, 1, 1, 1, 2, 2, 3]);
  const almost = Object.fromEntries(items.slice(0, 2).map((x) => [x.id, { s: 3, p: 3, k: { typeMeaning: 1 } }])), st = { daily: { n: 10 } };
  assert.equal(L.tailSet(planOf(almost, st), 20).length, 2); assert.equal(L.tailSet(planOf(mixed(), st), 20).length, 0);
  assert.deepEqual([10, 35, 100, 5, 101, 20.5, "20", undefined].map(L.setSizeOf), [10, 35, 100, 20, 20, 20, 20, 20]);
});
test("trả lời sai nhiều vẫn kết thúc; ôn hết trong các set đầu", () => {
  const progress = mixed(), st = state0(); let sets = 0, reviewsDone = 0;
  while (planOf(progress, st).questions > 0 && sets < 400) { runSet(progress, st, 20, 0.75); sets++; if (!reviewsDone && L.dueIds(progress, T).length === 0) reviewsDone = sets; }
  assert.ok(sets < 120, "số set " + sets); assert.ok(reviewsDone > 0 && reviewsDone <= 4, "ôn xong ở set " + reviewsDone);
});
test("cùng từ cách ≥ 3 câu; hỏi lại sau 3–8 câu", () => {
  const { order: o } = runSet(mixed(), state0(), 50, 0.8), lastPos = {}; let tight = 0;
  o.forEach((t, i) => { if (lastPos[t.id] !== undefined && i < o.length - 12) { const gap = i - lastPos[t.id] - 1; if (gap < 3) tight++; if (t.retry) assert.ok(gap <= 8, "gap " + gap); } lastPos[t.id] = i; });
  assert.equal(tight, 0);
});
test("hết hạn mức từ mới và không còn việc thì set rỗng", () => {
  assert.equal(L.buildSet(planOf({}, { daily: { n: 10 } }), 20).length, 0);
});

test("band đã học: che tiến độ, bỏ đánh dấu thì trở lại", () => {
  assert.deepEqual(L.knownBands("6.5-7.0"), ["4.0-5.0", "5.0-6.0", "6.0-6.5", "6.5-7.0"]);
  assert.deepEqual(L.knownBands(null), []);
  assert.deepEqual(L.knownBands(["7.0-7.5", "4.0-5.0", "lạ"]), ["4.0-5.0", "7.0-7.5"]);
  // Tên band cũ đổi sang bộ mới, 3.0-3.5 không còn.
  assert.deepEqual(L.knownBands("5.0"), ["4.0-5.0", "5.0-6.0"]);
  assert.deepEqual(L.knownBands("6.0-6.5"), ["4.0-5.0", "5.0-6.0", "6.0-6.5"]);
  assert.deepEqual(L.knownBands(["3.0-3.5", "7.0+", "7.5", "8.0+"]), ["6.5-7.0", "7.0-7.5", "8.0+"]);
  const raw = { a: { s: 4, st: 1, due: T }, b: { s: 2, p: 1, x: 1 }, c: { s: 0, p: 0, x: 1 } };
  const copy = structuredClone(raw), e = L.effectiveProgress(raw, ["a", "b", "c", "d"]);
  assert.deepEqual([e.a.s, e.b.s, e.c.s, e.d.s], [5, 2, 0, 5]);
  assert.deepEqual(L.dueIds(e, T), []);
  assert.deepEqual(raw, copy);
  assert.deepEqual(L.clearOverrides(raw, ["b", "c"]), { a: raw.a, b: { s: 2, p: 1 } });
});
test("mức từng từ; mức 0 vẫn là từ mới", () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((n) => L.setLevel(n, T).s), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual([L.setLevel(4, T).due, L.setLevel(4, T).iv], [T, 8]); assert.deepEqual(L.dueIds({ a: L.knownToday(T) }, T), ["a"]);
  const r = L.applyAnswer(L.knownToday(T), true, T, { it: word, kind: "typeMeaning", opts: OPTS }); assert.equal(r.s, 4); assert.ok(r.iv >= 8 && r.due > T, "đúng ngay hôm đó thì hẹn lần sau " + r.iv);
  assert.ok(L.applyAnswer(L.knownToday(T), false, T, { it: word, kind: "typeMeaning", opts: OPTS }).iv < 8);
  assert.deepEqual(L.nextNewIds([{ ids: ["a", "b", "c"] }], { a: { s: 0 }, b: { s: 1 } }, 5), ["a", "c"]);
});
test("luyện riêng: tối đa 20 mục, không trùng", () => {
  const t = L.buildFreeSession(items.slice(0, 50).map((x) => x.id), rnd);
  assert.equal(t.length, 20); assert.equal(new Set(t.map((x) => x.id)).size, 20);
});
test("nhóm lọc Kho từ: mỗi Stage thuộc đúng một nhóm", () => {
  assert.deepEqual([undefined, 0, 1, 2, 3, 4, 5].map(L.groupOf), ["new", "new", "active", "active", "active", "review", "done"]);
});
test("cụm đã gộp: ẩn khỏi danh mục, tiến độ chuyển sang cụm giữ lại", () => {
  // Đích gộp có thể đang ẩn (approved = false) sau khi lọc cụm từ; tiến độ vẫn chuyển sang đó.
  const raw = new Set([...read("vocab.json"), ...read("phrases.json")].map((x) => x.id));
  for (const [a, b] of Object.entries(MERGED)) { assert.ok(!byId[a], a); assert.ok(raw.has(b), b); }
  assert.deepEqual(mergeProgress({ p1031: { s: 4, p: 0, iv: 14 }, p0001: { s: 1, p: 0 } }), { p0084: { s: 4, p: 0, iv: 14 }, p0001: { s: 1, p: 0 } });
  assert.deepEqual(mergeProgress({ p1031: { s: 2, p: 1 }, p0084: { s: 3, p: 0 } }), { p0084: { s: 3, p: 0 } });
  assert.deepEqual(mergeProgress({ p1031: { s: 5, p: 0 }, p0084: { s: 3, p: 0 } }), { p0084: { s: 5, p: 0 } });
  // Cụm trùng với từ vựng: tiến độ sang từ, học tiếp được dù dạng câu khác nhau.
  const w = mergeProgress({ p1481: { s: 3, p: 2, k: { typeGap: 2 } } }); assert.deepEqual(Object.keys(w), ["w1429"]);
  assert.equal(L.needOf(byId.w1429, w.w1429, OPTS), 2); assert.equal(L.pickKind(byId.w1429, w.w1429, OPTS, rnd), "typeMeaning");
  const same = { p0084: { s: 1, p: 0 } }; assert.equal(mergeProgress(same), same);
});

const wordBands = L.BANDS.map((band) => ({ band, ids: items.filter((x) => x.deck === "words" && x.band === band).map((x) => x.id) })).filter((b) => b.ids.length);
const learner = (progress = {}, known = [], band = "4.0-5.0") => ({ progress, days: {}, settings: { known: { words: known, phrases: [] }, bands: { words: band, phrases: "4.0-5.0" } } });
const markW = (st, targets, action) => L.markBands(st, { deck: "words", bands: wordBands, targets, action, today: T });
test("đánh dấu band: từng band riêng, chuyển band đang học, tiến độ gốc giữ nguyên", () => {
  const [a, b] = wordBands, st = learner({ [a.ids[0]]: { s: 2, p: 0 }, [a.ids[1]]: { s: 3, p: 0, x: 1 } });
  const { state: d } = markW(st, [a.band], "done"); assert.deepEqual(d.settings.known, { words: [a.band], phrases: [] }); assert.equal(d.settings.bands.words, b.band);
  assert.deepEqual(d.progress[a.ids[0]], { s: 2, p: 0 }); assert.equal(d.progress[a.ids[1]].x, undefined); assert.equal(Object.values(L.effectiveProgress(d.progress, a.ids)).filter((p) => p.s === 5).length, a.ids.length);
  const { state: g } = markW(d, [wordBands[2].band], "done"); assert.deepEqual(g.settings.known.words, [a.band, wordBands[2].band], "đánh dấu cách quãng được"); assert.equal(g.settings.bands.words, b.band);
  const { state: u } = markW(g, [a.band], "unmark"); assert.deepEqual(u.settings.known.words, [wordBands[2].band]); assert.equal(u.settings.bands.words, a.band); assert.equal(u.progress[a.ids[0]].s, 2);
  const { state: r } = markW(g, [a.band], "reset"); assert.deepEqual(r.progress, {}); assert.deepEqual(r.settings.known.words, [wordBands[2].band]); assert.equal(r.settings.bands.words, a.band);
  assert.deepEqual(st.settings.known.words, [], "không sửa trạng thái cũ");
});
test("đánh dấu band, ôn ở Stage 4: rải 20 mục mỗi ngày tính cả lịch đang có, mục đã ở Stage 4–5 giữ nguyên", () => {
  const a = wordBands[0], keep = { s: 4, p: 0, st: 1, due: "2026-11-26", iv: 14, rv: T, sb: 14, df: 2 }, st = learner({ [a.ids[0]]: keep, [a.ids[1]]: { s: 5, p: 0 }, [a.ids[2]]: { s: 2, p: 1, x: 1 } }, [a.band]);
  const { state: r, spread } = markW(st, [a.band], "review"), load = {};
  assert.equal(spread.n, a.ids.length - 2); assert.equal(r.progress[a.ids[0]], keep); assert.equal(r.progress[a.ids[1]].s, 5); assert.equal(r.settings.known.words.length, 0);
  for (const id of a.ids) if (r.progress[id].s === 4) load[r.progress[id].due] = (load[r.progress[id].due] || 0) + 1;
  const days = Object.keys(load).sort(); assert.equal(days[0], "2026-11-26"); assert.equal(days.at(-1), spread.last); assert.ok(Math.max(...Object.values(load)) === 20); assert.equal(days.length, Math.ceil((a.ids.length - 1) / 20)); assert.equal(L.dueIds(r.progress, T).length, 0);
  const late = L.applyAnswer(r.progress[a.ids.at(-1)], true, spread.last, { it: byId[a.ids.at(-1)], kind: "typeMeaning", opts: OPTS }); assert.equal(late.s, 4, "đúng một lần chưa tính là thuộc"); assert.ok(late.iv > 8);
});
test("hoàn tác: trả lại đúng mức và cài đặt cũ, mục đã học tiếp thì giữ", () => {
  const a = wordBands[0], at = "2026-11-25T03:00:00.000Z", st = learner({ [a.ids[0]]: { s: 2, p: 1, k: { w2m: 1 } }, [a.ids[1]]: { s: 5, p: 0 } });
  for (const [action, to] of [["done", undefined], ["review", 4], ["reset", 0], ["unmark", undefined]]) {
    const { state: n } = markW(st, [a.band], action), e = JSON.parse(JSON.stringify(L.undoEntry(st, n, { text: "x", at, deck: "words", to }))), back = L.undoChange(n, e);
    assert.deepEqual(back.state, st, action); assert.equal(back.skipped, 0);
  }
  const { state: n } = markW(st, [a.band], "review"), e = L.undoEntry(st, n, { text: "x", at, deck: "words", to: 4 });
  const studied = { ...n, progress: { ...n.progress, [a.ids[5]]: { ...n.progress[a.ids[5]], last: "2026-11-25T04:00:00.000Z" }, [a.ids[6]]: { s: 5, p: 0 } } }, back = L.undoChange(studied, e);
  assert.equal(back.skipped, 2); assert.equal(back.state.progress[a.ids[6]].s, 5); assert.equal(back.state.progress[a.ids[7]], undefined);
  const { state: z } = markW(st, [a.band], "reset"), e0 = L.undoEntry(st, z, { text: "x", at, deck: "words", to: 0 }), again = L.undoChange({ ...z, progress: { [a.ids[0]]: { s: 1, p: 0 } } }, e0); assert.equal(again.state.progress[a.ids[0]].s, 1); assert.equal(again.state.progress[a.ids[1]].s, 5);
});

test("mỗi loại + band là một lộ trình: set chỉ gồm mục của lộ trình đó, ôn lấy mọi band cùng loại", () => {
  const of = (deck, band) => items.filter((x) => x.deck === deck && x.band === band).map((x) => x.id), progress = {};
  for (const [d, b] of [["words", "4.0-5.0"], ["words", "5.0-6.0"], ["phrases", "A2"]]) { const ids = of(d, b); ids.slice(0, 5).forEach((id) => (progress[id] = { s: 2, p: 0, nd: T })); ids.slice(5, 8).forEach((id) => (progress[id] = { s: 4, p: 0, st: 1, due: T })); }
  const plan = (deck, band) => L.dayPlan({ progress, topics: L.buildTopics(items.filter((x) => x.deck === deck && x.band === band)), today: T, daily: { n: L.newToday(progress, of(deck, band), T) }, newPerDay: 10, byId, opts: OPTS, deck, band });
  const seen = [];
  for (const [deck, band, due] of [["words", "4.0-5.0", 6], ["words", "5.0-6.0", 6], ["words", "7.0-7.5", 6], ["phrases", "A2", 3], ["phrases", "B1", 3]]) {
    const p = plan(deck, band), has = progress[of(deck, band)[0]] ? 5 : 0, set = L.buildSet(p, 20);
    assert.equal(p.due.length, due); assert.equal(p.practice.length, has); assert.equal(p.fresh.length, 10 - has, "mục mới tính riêng từng lộ trình");
    for (const t of set) { assert.equal(byId[t.id].deck, deck); if (t.type !== "review") assert.equal(byId[t.id].band, band); }
    if (deck === "words") for (const t of set) assert.ok(!L.stageKinds(byId[t.id], 2, OPTS).includes("blank"));
    seen.push([...new Set(set.filter((t) => t.type !== "review").map((t) => t.id))].sort().join());
  }
  assert.equal(new Set(seen).size, 5, "đổi loại hay band thì set khác nhau");
  const o = L.otherPaths({ progress, byId, today: T, deck: "words", bands: { words: "4.0-5.0", phrases: "B1" } });
  assert.deepEqual(o, [{ deck: "words", band: "5.0-6.0", active: 5, due: 0 }, { deck: "phrases", band: "A2", active: 5, due: 0 }, { deck: "phrases", band: "B1", active: 0, due: 3 }]);
  assert.deepEqual(L.carry({ s: 1, x: 1, nd: T }, { s: 2, p: 0 }, T), { s: 2, p: 0, x: 1, nd: T }); assert.deepEqual(L.carry({ s: 1, nd: "2026-11-24" }, { s: 2, p: 0 }, T), { s: 2, p: 0 }); assert.deepEqual(L.carry(undefined, L.startItem(), T), { s: 1, p: 0 });
});

test("câu chèn giãn set không lấy mục đã xong (vừa chọn \"Tôi đã biết\" → không học nữa)", () => {
  const progress = { a: { s: 2, p: 0 }, b: { s: 4, due: T }, c: { s: 5, p: 0 }, d: { s: 1, p: 0 } };
  assert.deepEqual(L.fillerPool(["a", "b", "c", "d", "e"], progress), ["a", "b"]);
});
test("trộn thẻ: không xoay vòng, thẻ mới rải ra, ít lặp cặp, cuối set không hỏi liền một mục", () => {
  const styleOf = (t) => t.type; let repeat = 0, n = 0;
  seed = 1; // cố định, không phụ thuộc các test trước; hiếm khi (~0,25% mỗi set) cuối set vẫn hỏi liền một mục
  for (let run = 0; run < 40; run++) {
    const tasks0 = L.buildSet(planOf({}, state0()), 20, rnd), sizes = {};
    for (const t of tasks0) sizes[t.type] = (sizes[t.type] || 0) + 1;
    assert.deepEqual(sizes, { intro: 5, practice: 15 });
    let tasks = tasks0, pos = 0, prev = null, streak = 0; const last = {}, pairs = new Set(), step = {};
    while (tasks.length) {
      const i = L.nextTaskIndex(tasks, pos, last, { rnd, prev, pairs, styleOf }), t = tasks[i]; tasks = tasks.filter((_, k) => k !== i);
      streak = t.type === "intro" ? streak + 1 : 0; assert.ok(streak <= 4, "thẻ mới liền nhau " + streak);
      const at = t.type === "intro" ? 0 : t.first ? 1 : 2; assert.ok(at >= (step[t.id] || 0), "đúng thứ tự trong một mục"); step[t.id] = at;
      if (prev) { n++; assert.notEqual(prev.id, t.id); if (pairs.has(prev.id + ">" + t.id)) repeat++; pairs.add(prev.id + ">" + t.id); }
      last[t.id] = pos++; prev = t;
    }
  }
  assert.ok(repeat / n < 0.4, "cặp lặp " + repeat / n);
  const orders = new Set(Array.from({ length: 10 }, () => L.buildSet(planOf(mixed(), state0()), 30, rnd).map((t) => t.id).join())); assert.ok(orders.size >= 9, "mỗi lần một thứ tự");
  const t = { id: "a", type: "practice" };
  assert.equal(L.fillerId(t, ["a", "b", "c"], 10, { a: 9, b: 8, c: 5 }, rnd), "c"); assert.equal(L.fillerId(t, ["a", "b"], 10, { a: 6, b: 2 }, rnd), null); assert.equal(L.fillerId(t, ["a"], 10, { a: 9 }, rnd), null);
  for (let i = 0; i < 40; i++) assert.notEqual(L.pickKind(word, { s: 2, p: 0 }, OPTS, rnd, "w2m", "m2w"), "m2w");
});

test("ngày đầu chỉ Stage 1 và 2, hôm sau học Stage 3; từ và cụm như nhau", () => {
  const next = "2026-11-26";
  for (const x of [word, phrase]) {
    const plan = (progress, day, n = 1) => L.dayPlan({ progress, topics: [{ name: "a", ids: [x.id] }], today: day, daily: { n: 0 }, newPerDay: n, byId, opts: OPTS });
    const first = plan({}, T); assert.equal(first.questions, 1 + L.stageKinds(x, 2, OPTS).length * 2);
    let p = { ...L.finishIntro(), nd: T }, n = 0; while (p.s === 2 && n++ < 50) p = L.carry(p, L.applyAnswer(p, true, T, { it: x, kind: L.pickKind(x, p, OPTS, rnd), opts: OPTS }), T);
    assert.deepEqual([p.s, p.nd], [3, T]); assert.ok(L.waiting(p, T)); assert.deepEqual([plan({ [x.id]: p }, T).questions, plan({ [x.id]: p }, T).waiting], [0, 1]); assert.equal(L.buildSet(plan({ [x.id]: p }, T), 20).length, 0);
    assert.equal(plan({ [x.id]: p }, next).questions, L.stageKinds(x, 3, OPTS).length * 2); assert.equal(plan({ [x.id]: p }, next).waiting, 0);
    p = L.carry(p, L.applyAnswer(p, true, next, { it: x, kind: L.pickKind(x, p, OPTS, rnd), opts: OPTS }), next); assert.equal(p.nd, undefined);
    assert.equal(plan({ [x.id]: { s: 3, p: 0 } }, T).waiting, 0, "mục ở Stage 3 sẵn vẫn học"); assert.ok(plan({ [x.id]: { s: 2, p: 0 } }, T).questions > plan({ [x.id]: { s: 2, p: 0, nd: T } }, T).questions);
    assert.deepEqual(L.otherPaths({ progress: { [x.id]: { s: 3, p: 0, nd: T } }, byId, today: T, deck: "words", bands: { words: "8.0+", phrases: "8.0+" } }), []);
  }
});

test("Stage 1 chỉ có thẻ giới thiệu; cụm từ không có câu nghe; câu đầu tiên hỏi nghĩa", () => {
  for (const deck of ["words", "phrases"]) {
    const band = "4.0-5.0", topics = L.buildTopics(items.filter((x) => x.deck === deck && x.band === band)), plan = L.dayPlan({ progress: {}, topics, today: T, daily: { n: 0 }, newPerDay: 10, byId, opts: OPTS, deck, band });
    assert.ok(L.buildSet(plan, 20, rnd).every((t) => t.type === "intro" || t.type === "practice"));
    for (const id of plan.fresh) assert.equal(plan.need[id], 1 + L.stageKinds(byId[id], 2, OPTS).length * 2);
  }
  for (const x of phrases) for (const st of [2, 3]) assert.ok(!L.stageKinds(x, st, OPTS).some((k) => k === "listen" || k === "typeListen"), x.text);
  assert.ok(L.stageKinds(word, 2, OPTS).includes("listen"));
  for (let i = 0; i < 40; i++) { assert.equal(L.pickKind(word, L.finishIntro(), OPTS, rnd, undefined, "w2m"), "w2m"); assert.notEqual(L.pickKind(word, L.finishIntro(), OPTS, rnd, "w2m"), "w2m"); }
  assert.deepEqual([...new Set(phrases.map((x) => L.needOf(x, undefined, OPTS)))], [9]);
  const old = { s: 2, p: 4, k: { w2m: 2, m2w: 2, listen: 1, blank: 1 } }; assert.equal(L.applyAnswer(old, true, T, { it: phrase, kind: "blank", opts: OPTS }).s, 3, "điểm câu nghe cũ của cụm không chặn lên Stage");
});

test("ôn tối đa theo giới hạn mỗi ngày, ưu tiên mục sắp quên; tồn nhiều thì bớt mục mới", () => {
  // Tự động: 10 lần số mục mới, ít nhất 50; người học đặt riêng (20–500) thì theo người học.
  assert.deepEqual([L.reviewCapOf(10, 0), L.reviewCapOf(20, 0), L.reviewCapOf(0, 0), L.reviewCapOf(3, 0), L.reviewCapOf(10, 150), L.reviewCapOf(10, 7)], [100, 200, 50, 50, 150, 100]);
  const ids = items.filter((x) => x.deck === "words" && x.band === "5.0-6.0").map((x) => x.id);
  const plan = (progress) => L.dayPlan({ progress, topics: band3, today: T, daily: { n: 0 }, newPerDay: 10, reviewMax: 60, byId, opts: OPTS, deck: "words" });
  const due = (n) => Object.fromEntries(ids.slice(0, n).map((id, i) => [id, { s: 4, p: 0, iv: 10, sb: 10, df: 5, rv: L.addDays(T, -10 - i), due: L.addDays(T, -i) }]));
  let p = plan(due(80));
  assert.deepEqual([p.due.length, p.held, p.cut, p.fresh.length], [60, 20, "none", 0]);
  assert.equal(p.due[0], ids[79], "quá hạn lâu nhất (sắp quên nhất) lên trước");
  p = plan(due(40)); assert.deepEqual([p.due.length, p.held, p.cut, p.fresh.length], [40, 0, "half", 5]);
  p = plan(due(10)); assert.deepEqual([p.due.length, p.held, p.cut, p.fresh.length], [10, 0, null, 10]);
  // Đã ôn đủ 60 mục hôm nay: phần còn lại để mai; vào Stage 4 hôm nay không tính là ôn.
  const done = Object.fromEntries(ids.slice(100, 160).map((id) => [id, { s: 4, p: 0, iv: 5, sb: 5, df: 5, rv: T, rd: T, due: L.addDays(T, 5) }]));
  p = plan({ ...done, ...due(10) }); assert.deepEqual([p.due.length, p.held, p.cut], [0, 10, "none"]);
  const entered = Object.fromEntries(ids.slice(100, 160).map((id) => [id, L.startReview(T)]));
  assert.equal(plan({ ...entered, ...due(10) }).due.length, 10);
  // Không truyền giới hạn: tự tính theo số mục mới (10 → 100), 80 mục đến hạn ôn hết, học nửa số mục mới.
  const auto = L.dayPlan({ progress: due(80), topics: band3, today: T, daily: { n: 0 }, newPerDay: 10, byId, opts: OPTS, deck: "words" });
  assert.deepEqual([auto.due.length, auto.held, auto.cut, auto.fresh.length], [80, 0, "half", 5]);
});
test("gõ sai một chữ ở đáp án dài: gần đúng, cho gõ lại; nhầm sang mục khác thì không", () => {
  const pool = items;
  assert.ok(L.nearMiss("enviroment", ["environment"], pool)); assert.ok(L.nearMiss("enviornment", ["environment"], pool));
  assert.ok(L.nearMiss("environments", ["environment"], pool)); assert.ok(L.nearMiss("Get Mrried", ["get married"], pool));
  assert.ok(!L.nearMiss("envirment", ["environment"], pool), "sai hai chữ"); assert.ok(!L.nearMiss("hte", ["the"], pool), "đáp án ngắn");
  assert.ok(!L.nearMiss("effect", ["affect"], pool), "effect là một mục khác trong kho"); assert.ok(!L.nearMiss("environment", ["environment"], pool));
});

test("câu ví dụ: điền câu / chọn khung lấy câu 2, 3; chỉ có câu ở thẻ giới thiệu thì giấu bản dịch", () => {
  const raw = (x) => ({ id: x.id, phrase: x.text, kind: x.pos, meaning_vi: x.vi, example_en: x.en, example_vi: x.exVi, band: x.band, topic: x.topic, approved: true });
  const base = P("get up"), one = L.normalizeItems([], [raw(base)])[0];
  assert.deepEqual(L.pickExample(one, "blank", rnd), { i: 0, hideVi: true }); assert.equal(L.pickExample(one, "typeMeaning", rnd), null);
  const three = L.normalizeItems([], [{ ...raw(base), example2_en: "We got up early.", example2_vi: "Chúng tôi dậy sớm.", example3_en: "She gets up late on Sundays.", example3_vi: "Chủ nhật cô ấy dậy muộn." }])[0];
  assert.equal(three.exs.length, 3); assert.equal(L.cloze(three, 1).answer, "got up"); assert.equal(L.cloze(three, 2).answer, "gets up");
  for (let i = 0; i < 30; i++) { const e = L.pickExample(three, i % 2 ? "blank" : "typeBlank", rnd); assert.ok(e.i > 0 && !e.hideVi); }
  for (let i = 0; i < 30; i++) assert.equal(L.pickExample(three, "blank", rnd, 1).i, 2, "tránh câu vừa hỏi");
  assert.equal(L.exampleAt(three, { i: 2 }).vi, "Chủ nhật cô ấy dậy muộn."); assert.equal(L.exampleAt(three, null).en, base.en);
  const bad = L.normalizeItems([], [{ ...raw(base), example2_en: "No phrase here." }])[0];
  assert.deepEqual(L.pickExample(bad, "blank", rnd), { i: 0, hideVi: true }, "câu không chứa cụm thì không dùng");
  const fr = phrases.find((x) => x.text === "Neither ... nor ..."), f3 = L.normalizeItems([], [{ ...raw(fr), example2_en: "Neither Tom nor Anna came.", example2_vi: "Cả Tom và Anna đều không đến." }])[0];
  assert.deepEqual(L.pickExample(f3, "frame", rnd), { i: 1, hideVi: true });
});

test("gợi ý khi gõ cụm: chữ cái đầu mỗi từ và số chữ", () => {
  assert.equal(L.maskHint("caught a cold"), "c_____ a c___");
  assert.equal(L.maskHint("keep in touch"), "k___ i_ t____");
  assert.equal(L.maskHint("one's own"), "o__'_ o__");
  assert.equal(L.maskHint("well-being"), "w___-_____");
  assert.equal(L.maskHint("not only ... but also"), "n__ o___ … b__ a___");
});
