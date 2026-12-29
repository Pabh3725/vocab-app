// Luật học: hàm thuần, không đọc đồng hồ, không đụng trình duyệt.
import * as F from "./fsrs.js";

export const BANDS = ["4.0-5.0", "5.0-6.0", "6.0-6.5", "6.5-7.0", "7.0-7.5", "7.5-8.0", "8.0+"];
export const LEVELS = ["A2", "B1", "B2"]; // cấp của lộ trình Giao tiếp
export const CEFR = ["A1", "A2", "B1", "B2", "C1-C2"]; // cấp của cụm từ (từ 16/12/2026); C1 và C2 gộp một cấp
// Thang cấp của từng loại: từ vựng theo band IELTS, cụm từ theo CEFR, Giao tiếp theo cấp riêng.
export const scaleOf = (deck) => (deck === "phrases" ? CEFR : deck === "talk" ? LEVELS : BANDS);
// Band cũ của cụm từ → cấp CEFR (cài đặt, đánh dấu đã học từ trước khi đổi thang).
const BAND_CEFR = { "3.0-3.5": "A1", "4.0-4.5": "A2", "4.0-5.0": "A2", "5.0": "B1", "5.0-6.0": "B1", "6.0-6.5": "B2", "6.5-7.0": "C1-C2", "7.0+": "C1-C2", "7.0-7.5": "C1-C2", "7.5": "C1-C2", "7.5-8.0": "C1-C2", "8.0+": "C1-C2", C1: "C1-C2", C2: "C1-C2" };
export const toCefr = (b) => (CEFR.includes(b) ? b : BAND_CEFR[b] || null);
// Nhóm cụm từ trong mỗi cấp, theo thứ tự học (chủ đề là nhóm, chia phần nhỏ rồi xen kẽ).
export const PHRASE_GROUPS = ["phrasal verbs", "collocations", "prepositional phrases", "word patterns", "fixed phrases", "idioms", "frames"];
// Bộ band cũ (trước 26/11/2026). Tên cũ đổi sang band mới nhận phần lớn số mục của nó; 3.0-3.5 không còn
// (từ vựng đã xoá, cụm từ dồn vào 4.0-5.0) nên không coi là đã học band nào.
const OLD_BANDS = ["3.0-3.5", "4.0-4.5", "5.0", "6.0-6.5", "7.0+", "7.5", "8.0+"];
const RENAME = { "3.0-3.5": null, "4.0-4.5": "4.0-5.0", "5.0": "5.0-6.0", "7.0+": "6.5-7.0", "7.5": "7.0-7.5" };
export const renameBand = (b) => (Object.hasOwn(RENAME, b) ? RENAME[b] : b);
const OLD_INTERVALS = [1, 3, 6, 10, 15, 25, 40]; // mốc cố định của Stage 4 trước khi dùng FSRS
const OLD_POINTS = 5; // luật cũ: tổng điểm để qua Stage 2, 3 (bản cũ đọc p < 5)
export const KIND_POINTS = 2; // điểm mỗi dạng câu ở Stage 2, 3
export const LEARNED = 5;
export const MIN_GAP = 3; // số câu tối thiểu giữa 2 lần hỏi cùng một từ

// ---------- Ngày ----------
export function dayKey(date) {
  const p = (n) => String(n).padStart(2, "0");
  return date.getFullYear() + "-" + p(date.getMonth() + 1) + "-" + p(date.getDate());
}
export function addDays(key, n) {
  const [y, m, d] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12));
}

// ---------- Dữ liệu ----------
// Giao tiếp (talk): mục mới có deck "talk", band là cấp (A2…), chủ đề là tình huống; type theo kind (word / phrase / pattern).
// Dòng kind "ref" trỏ tới mục có sẵn trong kho: thêm cách viết và IPA Mỹ (it.us), và phần riêng của Giao tiếp nếu có
// (sắc thái, cách nói khác, câu người kia nói, loose, từ Anh-Anh).
const talkExtra = (x) => ({ uk: x.uk || "", register: x.register || "", others: x.others || "", cue: x.cue_en ? { en: x.cue_en, vi: x.cue_vi || "" } : null, loose: !!x.loose });
export function normalizeItems(words, phrases, talk = []) {
  const toItem = (x, deck) => ({
    id: x.id, deck, type: deck === "words" || x.kind === "word" ? "word" : "phrase",
    text: deck === "words" ? x.word : deck === "phrases" ? x.phrase : x.text, ipa: x.ipa || "",
    pos: deck === "words" ? x.part_of_speech : deck === "phrases" ? x.kind : x.pos,
    vi: x.meaning_vi, en: x.example_en, exVi: x.example_vi, note: x.note || "",
    // Từ vựng: giải thích nghĩa (tiếng Việt, không chứa từ đang học) và cách dùng (mẫu câu, từ hay đi kèm).
    explain: x.explain_vi || "", usage: x.usage || "",
    // Câu ví dụ: câu 1 ở thẻ giới thiệu; câu 2, 3 (nếu có) dùng cho bài điền câu / chọn khung.
    exs: [[x.example_en, x.example_vi], [x.example2_en, x.example2_vi], [x.example3_en, x.example3_vi]].filter(([en]) => en).map(([en, vi]) => ({ en, vi: vi || "" })),
    band: deck === "talk" ? x.level : x.band, topic: deck === "talk" ? x.situation : x.topic,
    // Giao tiếp: từ Anh-Anh tương ứng (UK flat), sắc thái, cách nói khác, câu người kia nói (để chọn câu đáp).
    ...(deck === "talk" ? talkExtra(x) : {}),
  });
  const items = [
    ...words.filter((x) => x.approved).map((x) => toItem(x, "words")),
    ...phrases.filter((x) => x.approved).map((x) => toItem(x, "phrases")),
    ...talk.filter((x) => x.approved && x.kind !== "ref").map((x) => toItem(x, "talk")),
  ];
  const byId = new Map(items.map((x) => [x.id, x]));
  for (const r of talk) if (r.kind === "ref" && byId.has(r.id)) {
    const it = byId.get(r.id), extra = talkExtra(r);
    it.us = { text: r.text || "", ipa: r.ipa || "" };
    for (const k in extra) if (extra[k]) it[k] = extra[k];
  }
  return items;
}

// ---------- Giao tiếp ----------
// Lộ trình Giao tiếp: mỗi cấp gồm các tình huống theo thứ tự trong talk-situations; trong tình huống giữ thứ tự dòng của talk.csv.
// Mục dùng chung với kho IELTS (ref) giữ nguyên id nên tiến độ chung. Một mục chỉ thuộc tình huống đầu tiên có nó.
// Gắn it.talk = { level, sit, lines }: lines là các lượt nói trong hội thoại dùng mục đó (cho bài điền vào hội thoại).
export function buildTalk(items, rows, situations) {
  const byId = new Map(items.map((x) => [x.id, x])), bySit = new Map(situations.map((s) => [s.id, []]));
  for (const r of rows) if (byId.has(r.id) && bySit.has(r.situation)) bySit.get(r.situation).push(r.id);
  const levelOf = {}, topics = {}, lines = [];
  for (const s of situations) {
    const ids = bySit.get(s.id).filter((id) => !Object.hasOwn(levelOf, id));
    if (!ids.length) continue; // tình huống chưa soạn
    for (const id of ids) { levelOf[id] = s.level; byId.get(id).talk = { level: s.level, sit: s.id, lines: [] }; }
    (topics[s.level] ||= []).push({ name: s.id, ids });
  }
  for (const s of situations) for (const d of s.dialogues || []) d.lines.forEach((l, i) => {
    const x = { d, i, sit: s.id, level: s.level, en: l.en, item: l.item || null };
    lines.push(x);
    if (l.item && byId.has(l.item) && byId.get(l.item).talk) byId.get(l.item).talk.lines.push(x);
  });
  const levels = LEVELS.filter((l) => topics[l]).map((l) => ({ band: l, ids: topics[l].flatMap((t) => t.ids), total: topics[l].reduce((a, t) => a + t.ids.length, 0) }));
  return { levels, topics, levelOf, lines, situations };
}
// Chính tả Mỹ: đổi từng từ theo bảng Anh → Mỹ (colour → color), giữ chữ hoa đầu từ.
export function toUS(s, spell) {
  return s && s.replace(/[A-Za-z]+/g, (w) => { const u = Object.hasOwn(spell, w.toLowerCase()) && spell[w.toLowerCase()]; return !u ? w : w[0] !== w[0].toLowerCase() ? u[0].toUpperCase() + u.slice(1) : u; });
}
// Cách hiện một mục theo lộ trình: Giao tiếp dùng cách viết và IPA Mỹ, IELTS giữ Anh-Anh.
// spell: cách viết còn lại, cũng chấm đúng (gõ colour khi đang hỏi color). Câu ví dụ đổi theo, để bài điền câu vẫn tìm được từ.
export function viewItem(it, spell, us) {
  const t = (s) => toUS(s, spell);
  if (!us) { const u = t(it.text); return u !== it.text ? { ...it, spell: u } : it; }
  const text = (it.us && it.us.text) || t(it.text), uk = text !== it.text ? it.text : it.uk && t(it.uk) === text ? it.uk : ""; // neighbour / neighbor
  return { ...it, text, ipa: (it.us && it.us.ipa) || it.ipa, en: t(it.en), exs: it.exs.map((e) => ({ en: t(e.en), vi: e.vi })), usage: t(it.usage), ...(uk ? { spell: uk } : {}) };
}
// Điền vào hội thoại: một lượt nói dùng mục này, kèm tối đa 3 lượt trước và 1 lượt sau. null nếu không có.
export function dialogGap(it, rnd) {
  const ls = it.talk ? it.talk.lines : [];
  if (!ls.length) return null;
  const x = ls[Math.floor(rnd() * ls.length)], from = Math.max(0, x.i - 3);
  return { line: x, title: x.d.title, lines: x.d.lines.slice(from, x.i + 2).map((l, k) => ({ ...l, gap: from + k === x.i })) };
}
// Đáp án sai của bài điền vào hội thoại: lượt nói của mục khác, ưu tiên cùng tình huống rồi cùng cấp.
export function dialogOptions(gap, lines, rnd, n = 3) {
  const out = [], seen = new Set([normalizeAnswer(gap.line.en)]);
  const ok = (x) => x.item && x.item !== gap.line.item;
  for (const list of [lines.filter((x) => x.sit === gap.line.sit), lines.filter((x) => x.level === gap.line.level), lines]) {
    for (const x of shuffle(list.filter(ok), rnd)) { if (out.length >= n) return out; const k = normalizeAnswer(x.en); if (!seen.has(k)) { seen.add(k); out.push(x.en); } }
  }
  return out;
}
// Chọn câu đáp: đáp án sai ưu tiên mẫu câu của tình huống khác cùng cấp (cùng tình huống dễ có câu cũng đáp được),
// thiếu mới lấy cùng tình huống. Không lấy: câu đáp cho cùng câu người kia nói, khung có "...", câu đáp dùng được
// trong nhiều tình huống (loose: Same here, No worries…), và câu hỏi khi người kia không hỏi (hỏi tiếp chuyện cũng là cách đáp).
const isQuestion = (s) => /\?\s*$/.test(s);
export function replyOptions(it, pool, rnd, n = 3) {
  const cue = normalizeAnswer(it.cue.en), sit = it.talk && it.talk.sit, ask = isQuestion(it.cue.en);
  const cands = pool.filter((c) => c.deck === "talk" && c.pos === "pattern" && c.id !== it.id && c.talk && !isFrame(c) && !c.loose && (ask || !isQuestion(c.text)) && !(c.cue && normalizeAnswer(c.cue.en) === cue));
  const out = [], texts = new Set([normalizeAnswer(it.text)]), other = cands.filter((c) => c.talk.sit !== sit);
  for (const list of [other.filter((c) => c.band === it.band), other, cands]) for (const c of shuffle(list, rnd)) { if (out.length >= n) return out; const k = normalizeAnswer(c.text); if (!texts.has(k)) { texts.add(k); out.push(c); } }
  return out;
}

// Họ từ: gắn vào từng mục (it.fam). Thành viên đầu là từ đầu họ; từ cơ bản không có trong kho (không id) chỉ để xem.
// Các họ cùng một gốc Latin / Hy Lạp (root) là tầng trên: attract, distract cùng gốc tract (họ chỉ có từ cơ bản vẫn giữ để xem cùng gốc).
export function attachFamilies(items, families) {
  const byId = new Map(items.map((x) => [x.id, x])), out = [];
  for (const f of families) {
    const members = f.members.map((m) => { const it = m.id && byId.get(m.id); return it ? { id: it.id, text: it.text, pos: it.pos } : m.id ? null : { text: m.word, pos: m.pos }; }).filter(Boolean);
    const fam = { id: f.id, root: f.root || "", rootVi: f.root_vi || "", note: f.note || "", members };
    for (const m of members) if (m.id) byId.get(m.id).fam = fam;
    out.push(fam);
  }
  // Các họ cùng gốc đứng liền nhau, theo thứ tự gốc xuất hiện lần đầu.
  const order = new Map();
  out.forEach((f, i) => { if (!order.has(f.root || f.id)) order.set(f.root || f.id, i); });
  return out.map((f, i) => [order.get(f.root || f.id), i, f]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
}

// Học theo họ: từ trong họ được kéo xuống học cùng từ dễ hơn, nhưng chỉ tối đa FAMILY_PULL bậc band
// (unattractive 5.0–6.0 học cùng attract 4.0–5.0; opportunism 8.0+ chỉ xuống 7.5–8.0, không kéo về 4.0–5.0 cùng opportunity).
// Các từ cùng họ học ở cùng một band thì cùng chủ đề và đứng liền nhau (bắt đầu ở chỗ từ đầu tiên của họ
// trong kho), nên mục mới lấy theo chủ đề sẽ ra cả nhóm đó. Mỗi từ vẫn là một mục.
// Band gốc của từ giữ ở ownBand. Gọi sau attachFamilies.
export const FAMILY_PULL = 1;
export function groupFamilies(items) {
  const out = [], done = new Set(), byId = new Map(items.map((x) => [x.id, x])), at = (b) => BANDS.indexOf(b);
  for (const it of items) {
    if (done.has(it.id)) continue;
    if (!it.fam) { out.push(it); continue; }
    const its = it.fam.members.filter((m) => m.id).map((m) => byId.get(m.id)), own = (x) => x.ownBand || x.band;
    const lo = Math.min(...its.map((x) => at(own(x)))), bandOf = (x) => BANDS[Math.max(lo, at(own(x)) - FAMILY_PULL)];
    // Mỗi band một nhóm: chủ đề lấy theo từ vốn thuộc band đó (từ được kéo xuống theo chủ đề của nhóm).
    const groups = new Map();
    for (const x of its) { const b = bandOf(x); if (!groups.has(b)) groups.set(b, []); groups.get(b).push(x); }
    for (const [b, xs] of groups) {
      const home = xs.find((x) => own(x) === b) || xs[0], topic = home.topic;
      for (const x of xs) { done.add(x.id); out.push(Object.assign(x, { ownBand: own(x), band: b, topic })); }
    }
  }
  return out;
}

// Chủ đề dưới 15 mục gộp vào "mixed"; trên 60 mục tách thành phần 1, 2, 3…
// order: thứ tự nhóm cố định; có order thì mỗi nhóm chia phần nhỏ (size) rồi xen kẽ: nhóm 1 phần 1, nhóm 2 phần 1, ..., nhóm 1 phần 2...
export function buildTopics(items, { order = null, size = 60 } = {}) {
  const groups = new Map();
  for (const name of order || []) groups.set(name, []);
  for (const it of items) {
    if (!groups.has(it.topic)) groups.set(it.topic, []);
    groups.get(it.topic).push(it.id);
  }
  for (const [name, ids] of groups) if (!ids.length) groups.delete(name);
  const topics = [], mixed = [];
  if (order) {
    const parts = [];
    for (const [name, ids] of groups) {
      if (ids.length < 15) { mixed.push(...ids); continue; }
      const n = Math.ceil(ids.length / size);
      parts.push(Array.from({ length: n }, (_, i) => ({ name: n > 1 ? name + " " + (i + 1) : name, ids: ids.slice(Math.floor(ids.length * i / n), Math.floor(ids.length * (i + 1) / n)) })));
    }
    if (mixed.length) parts.push([{ name: "mixed", ids: mixed }]);
    for (let i = 0; parts.some((p) => p[i]); i++) for (const p of parts) if (p[i]) topics.push(p[i]);
    return topics;
  }
  const push = (name, ids) => {
    const parts = Math.ceil(ids.length / size);
    for (let i = 0; i < parts; i++) {
      const from = Math.floor(ids.length * i / parts), to = Math.floor(ids.length * (i + 1) / parts);
      topics.push({ name: parts > 1 ? name + " " + (i + 1) : name, ids: ids.slice(from, to) });
    }
  };
  for (const [name, ids] of groups) {
    if (ids.length < 15) mixed.push(...ids); else push(name, ids);
  }
  if (mixed.length) push("mixed", mixed);
  return topics;
}

export function topicStates(topics, progress) {
  let open = true;
  return topics.map((t) => {
    const st = t.ids.map((id) => (progress[id] ? progress[id].s : 0));
    const seen = st.filter((s) => s >= 1).length;
    const total = t.ids.length;
    const stars = seen < total ? 0 : st.every((s) => s === LEARNED) ? 3 : st.every((s) => s >= 4) ? 2 : 1;
    const status = seen === total ? "done" : open ? "current" : "locked";
    if (seen < total) open = false;
    return { name: t.name, ids: t.ids, total, seen, stars, status };
  });
}

export function daysBetween(a, b) {
  const t = (k) => { const [y, m, d] = k.split("-").map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((t(b) - t(a)) / 864e5);
}

// ---------- Tiến độ một mục: { s: stage, p: điểm } ----------
// Stage 4 thêm: due ngày ôn, iv khoảng cách đã hẹn, rv ngày ôn gần nhất, sb độ bền, df độ khó (FSRS),
// và st: mốc cũ gần nhất với iv, để tab còn mở bản cũ đọc được và để chọn dạng câu.
// Nhóm lọc trong Kho từ: mỗi mục thuộc đúng một nhóm.
export const groupOf = (stage) => (!stage ? "new" : stage <= 3 ? "active" : stage === 4 ? "review" : "done");
export const startItem = () => ({ s: 1, p: 0 });
export const finishIntro = () => ({ s: 2, p: 0 });
function stage4(f, today) {
  return { s: 4, p: 0, st: Math.max(0, OLD_INTERVALS.findLastIndex((n) => n <= f.days)), due: addDays(today, f.days), iv: f.days, rv: today, sb: f.s, df: f.d };
}
export const startReview = (today) => stage4(F.first(F.GOOD), today);
export const markKnown = (today) => stage4(F.first(F.EASY), today);
// Người học chọn "đã biết, ôn ở Stage 4": vào Stage 4 và ôn ngay trong ngày.
export const knownToday = (today) => ({ ...markKnown(today), due: today });
// Trạng thái FSRS của một mục Stage 4. Mục lưu theo mốc cũ: lấy khoảng cách cũ làm độ bền, giữ nguyên ngày ôn.
export function fsrsOf(pr) {
  if (pr.sb > 0 && pr.df > 0 && pr.rv && pr.iv > 0) return { s: pr.sb, d: pr.df, rv: pr.rv, iv: pr.iv };
  const iv = OLD_INTERVALS[pr.st] || OLD_INTERVALS[0];
  return { s: iv, d: F.initDifficulty(F.GOOD), rv: addDays(pr.due, -iv), iv };
}
// Các lần ôn khi luôn trả lời đúng và đúng hẹn.
export function reviewChain() {
  let f = F.first(F.GOOD); const out = [f.days];
  while (f.days < F.MAX_DAYS) { f = F.review(f, true, f.days); out.push(f.days); }
  return out;
}
export const markLearned = () => ({ s: LEARNED, p: 0 });

// ---------- Cấp độ người học tự chọn ----------
// Mức của một mục: 0 chưa học, 1–3 vào Stage tương ứng, 4 biết rõ (FSRS Easy), 5 đã thuộc.
export function setLevel(level, today) {
  if (level === 4) return knownToday(today);
  if (level === LEARNED) return markLearned();
  return { s: level, p: 0 };
}
// Các band (cấp) đã đánh dấu học xong, theo thứ tự. Bản cũ chỉ lưu một mốc "đã học đến band".
// Cụm từ: band cũ đổi sang cấp CEFR; đã học A2 từ thời còn band thì coi như cả A1 (A1 tách từ band đầu).
export function knownBands(known, deck = "words") {
  if (deck === "talk") return Array.isArray(known) ? LEVELS.filter((b) => known.includes(b)) : [];
  if (deck === "phrases") {
    const list = Array.isArray(known) ? known : [], cefr = list.map((b) => (CEFR.includes(b) || /^[ABC][12]$/.test(b) ? toCefr(b) : null)).filter(Boolean);
    if (cefr.length === list.length && Array.isArray(known)) return CEFR.filter((b) => cefr.includes(b));
    const out = new Set([...cefr, ...knownBands(known).map(toCefr)]);
    if (out.has("A2")) out.add("A1");
    return CEFR.filter((b) => out.has(b));
  }
  if (!Array.isArray(known)) {
    const from = BANDS.includes(known) ? BANDS : OLD_BANDS, i = from.indexOf(known);
    known = i < 0 ? [] : from.slice(0, i + 1);
  }
  const names = known.map(renameBand);
  return BANDS.filter((b) => names.includes(b));
}
// Tiến độ thực dùng: band đã đánh dấu coi là học xong, trừ mục người học tự chọn mức (x).
// Không sửa tiến độ gốc, nên bỏ đánh dấu là trở lại như cũ.
export function effectiveProgress(progress, knownIds) {
  const out = { ...progress };
  for (const id of knownIds) if (!(progress[id] && progress[id].x)) out[id] = { s: LEARNED, p: 0, known: true };
  return out;
}
// Đánh dấu lại band thì bỏ cờ tự chọn của các mục trong band đó.
export function clearOverrides(progress, ids) {
  const out = { ...progress };
  for (const id of ids) if (out[id] && out[id].x) { const { x, ...rest } = out[id]; if (rest.s === 0) delete out[id]; else out[id] = rest; }
  return out;
}

// ---------- Đánh dấu cả band ----------
export const SPREAD = 20; // số mục ôn mỗi ngày khi đưa cả band vào Stage 4
// Đưa các mục chưa tới Stage 4 vào Stage 4, rải đều từ ngày mai; tính cả lịch ôn đang có.
export function spreadReview(progress, ids, today) {
  const out = { ...progress }, load = {};
  for (const id in progress) if (progress[id].s === 4) load[progress[id].due] = (load[progress[id].due] || 0) + 1;
  let n = 0, day = addDays(today, 1);
  for (const id of ids) {
    if (out[id] && out[id].s >= 4) continue;
    while ((load[day] || 0) >= SPREAD) day = addDays(day, 1);
    out[id] = { ...markKnown(today), due: day }; load[day] = (load[day] || 0) + 1; n++;
  }
  return { progress: out, n, last: n ? day : null };
}
// action: done (coi là xong) · review (ôn ở Stage 4) · reset (về chưa học) · unmark (bỏ đánh dấu, tiến độ cũ trở lại).
// bands: mọi band của loại nội dung [{ band, ids }]; targets: tên các band được chọn.
export function markBands(state, { deck, bands, targets, action, today }) {
  const ids = bands.filter((b) => targets.includes(b.band)).flatMap((b) => b.ids), { settings } = state;
  const old = knownBands(settings.known[deck], deck), known = scaleOf(deck).filter((b) => (action === "done" && targets.includes(b)) || (old.includes(b) && !targets.includes(b)));
  let progress = state.progress, spread = null;
  if (action === "done") progress = clearOverrides(progress, ids);
  else if (action === "review") { spread = spreadReview(progress, ids, today); progress = spread.progress; }
  else if (action === "reset") { progress = { ...progress }; for (const id of ids) delete progress[id]; }
  // Band đang học: xong thì sang band kế chưa học, học lại thì về band đó.
  const cur = settings.bands[deck], names = bands.map((b) => b.band);
  let band = cur;
  if (action === "reset" || action === "unmark") band = names.find((b) => targets.includes(b)) || cur;
  else if (targets.includes(cur)) { const open = names.filter((b) => !known.includes(b) && !targets.includes(b)); band = open.find((b) => names.indexOf(b) > names.indexOf(cur)) || open[0] || cur; }
  return { state: { ...state, progress, settings: { ...settings, known: { ...settings.known, [deck]: known }, bands: { ...settings.bands, [deck]: band } } }, spread };
}
// Ghi lại một lần đánh dấu để hoàn tác: mức cũ của từng mục và cài đặt cũ. to: Stage các mục được đưa tới.
export function undoEntry(before, after, { text, at, deck, to }) {
  const prev = {};
  for (const id of new Set([...Object.keys(before.progress), ...Object.keys(after.progress)])) if (before.progress[id] !== after.progress[id]) prev[id] = before.progress[id] || 0;
  return { text, at, to, prev, ...(deck ? { deck, known: before.settings.known[deck], band: before.settings.bands[deck] } : {}) };
}
// Mục đã học tiếp sau lần đánh dấu thì giữ nguyên, đếm vào skipped.
export function undoChange(state, e) {
  const progress = { ...state.progress }; let skipped = 0;
  for (const id in e.prev) {
    const cur = progress[id];
    if ((cur && cur.last && cur.last > e.at) || (e.to !== undefined && (cur ? cur.s : 0) !== e.to)) { skipped++; continue; }
    if (e.prev[id]) progress[id] = e.prev[id]; else delete progress[id];
  }
  const s = state.settings;
  return { skipped, state: { ...state, progress, settings: e.deck ? { ...s, known: { ...s.known, [e.deck]: e.known }, bands: { ...s.bands, [e.deck]: e.band } } : s } };
}

// ---------- Điểm Stage 2–3 ----------
// Mỗi dạng câu cần KIND_POINTS điểm, lưu ở k = { dạng: điểm }; p là tổng (bản cũ đọc p).
export const isWord = (it) => it.type === "word";
// Điểm từng dạng; tiến độ cũ chỉ có p thì chia lần lượt cho các dạng, luôn chừa ít nhất 1 điểm.
export function kindPoints(pr, kinds) {
  const out = Object.fromEntries(kinds.map((k) => [k, pr.k ? Math.min(KIND_POINTS, pr.k[k] || 0) : 0]));
  if (!pr.k) for (let left = Math.min(pr.p || 0, kinds.length * KIND_POINTS - 1), i = 0; left > 0; left--, i++) out[kinds[i % kinds.length]]++;
  return out;
}
const missing = (points) => Object.values(points).reduce((a, n) => a + KIND_POINTS - n, 0);
// Số câu đúng còn thiếu để mục lên Stage 4 (tính cả thẻ giới thiệu).
// firstDay: ngày đầu gặp mục, chỉ tính tới hết Stage 2.
export function needOf(it, pr, opts, firstDay = false) {
  const s = pr ? pr.s : 0;
  if (s >= 4) return 0;
  const full = (st) => stageKinds(it, st, opts).length * KIND_POINTS;
  const later = firstDay ? 0 : full(3);
  if (s < 2) return 1 + full(2) + later;
  const left = missing(kindPoints(pr, stageKinds(it, s, opts)));
  return Math.max(1, left) + (s === 2 ? later : 0);
}

// q = { it, kind, opts }: câu vừa trả lời, cần cho Stage 2–3.
export function applyAnswer(pr, ok, today, q) {
  if (pr.s === 2 || pr.s === 3) {
    const kinds = stageKinds(q.it, pr.s, q.opts), pts = kindPoints(pr, kinds);
    pts[q.kind] = Math.min(KIND_POINTS, (pts[q.kind] || 0) + (ok ? 1 : 0)); // sai không trừ điểm, chỉ hỏi lại
    if (ok && kinds.every((k) => pts[k] >= KIND_POINTS)) return pr.s === 2 ? { s: 3, p: 0 } : startReview(today);
    // Giữ điểm của dạng tạm không hỏi được (vd. máy đang không nghe được).
    const k = { ...pr.k, ...pts };
    return { s: pr.s, p: Math.min(OLD_POINTS - 1, Object.values(k).reduce((x, n) => x + n, 0)), k };
  }
  if (pr.s === 4) {
    const f = fsrsOf(pr);
    if (ok && f.iv >= F.MAX_DAYS) return markLearned();
    return { ...stage4(F.review(f, ok, daysBetween(f.rv, today)), today), rd: today }; // rd: ngày ôn thật (vào Stage 4 không tính)
  }
  return pr;
}

export function dueIds(progress, today) {
  return Object.keys(progress).filter((id) => progress[id].s === 4 && progress[id].due <= today)
    .sort((a, b) => (progress[a].due < progress[b].due ? -1 : progress[a].due > progress[b].due ? 1 : 0));
}

export function streak(days, today) {
  let cur = 0, d = days[today] ? today : addDays(today, -1);
  while (days[d]) { cur++; d = addDays(d, -1); }
  let best = 0, run = 0, prev = null;
  for (const k of Object.keys(days).sort()) {
    run = prev && addDays(prev, 1) === k ? run + 1 : 1;
    best = Math.max(best, run); prev = k;
  }
  return { current: cur, best };
}

export const minutesPerDay = (newPerDay) => (newPerDay ? Math.max(1, Math.round(newPerDay * 2)) : 0);

// ---------- Chữ và câu ----------
export const isFrame = (it) => it.text.includes("...");
export function normalizeAnswer(s) {
  return s.toLowerCase().replace(/[’‘]/g, "'").replace(/\.\.\.|…/g, " ").replace(/[.,?!;:]/g, " ").replace(/\s+/g, " ").trim();
}
const IRREGULAR = { be: "am|is|are|was|were|been|being", break: "broke|broken", bring: "brought", build: "built", buy: "bought", catch: "caught", choose: "chose|chosen", come: "came", cut: "cutting", do: "did|done|does", draw: "drew|drawn", drive: "drove|driven", fall: "fell|fallen", feel: "felt", find: "found", fly: "flew|flown|flies", get: "got|gotten|getting", give: "gave|given", go: "went|gone|goes", grow: "grew|grown", hang: "hung", have: "has|had|having", hold: "held", keep: "kept", know: "knew|known", lay: "laid", lead: "led", leave: "left", lend: "lent", lose: "lost", make: "made", meet: "met", pay: "paid", put: "putting", rise: "rose|risen", run: "ran|running", say: "said", see: "saw|seen", sell: "sold", send: "sent", set: "setting", sing: "sang|sung", speak: "spoke|spoken", spend: "spent", stand: "stood", steal: "stole|stolen", take: "took|taken", teach: "taught", tell: "told", think: "thought", throw: "threw|thrown", tooth: "teeth", win: "won|winning", write: "wrote|written", foot: "feet", child: "children", wear: "wore|worn", drink: "drank|drunk", eat: "ate|eaten", sleep: "slept", shake: "shook|shaken", strike: "struck", shine: "shone", sink: "sank|sunk", fight: "fought", seek: "sought", swim: "swam", hide: "hid|hidden", bear: "bore|borne" };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function formsOf(w) {
  const l = w.toLowerCase(), f = [esc(l) + "(?:s|es|d|ed|ing)?"];
  if (/[^aeiou]y$/.test(l)) f.push(esc(l.slice(0, -1)) + "(?:ies|ied)");
  if (/e$/.test(l)) f.push(esc(l.slice(0, -1)) + "ing");
  if (/[^aeiou][aeiou][^aeiouwxy]$/.test(l)) f.push(esc(l) + l.slice(-1) + "(?:ed|ing)");
  if (Object.hasOwn(IRREGULAR, l)) f.push(IRREGULAR[l]);
  return "(?:" + f.join("|") + ")";
}
// Câu ví dụ thứ i của mục (0: câu ở thẻ giới thiệu).
const exampleOf = (it, i) => (it.exs ? it.exs[i] : i === 0 ? { en: it.en, vi: it.exVi } : null);
const exampleCount = (it) => (it.exs ? it.exs.length : 1);
// Tách câu khá chậm, mà kế hoạch hôm nay hỏi lại sau mỗi câu trả lời: nhớ kết quả theo mục và số thứ tự câu.
const cached = (find) => { const cache = new WeakMap(); return (it, i = 0) => {
  let m = cache.get(it); if (!m) cache.set(it, (m = new Map()));
  if (!m.has(i)) { const ex = exampleOf(it, i); m.set(i, ex && ex.en ? find({ ...it, en: ex.en }) : null); }
  return m.get(i);
}; };
// Tìm đúng chỗ của từ trong câu ví dụ thứ i; null nếu không tìm thấy thì câu đó không ra bài điền câu.
export const cloze = cached(findCloze);
// Chỗ thay thế trong cụm: do your best → did her best; do someone a favor → do me a favor.
const POSSESSIVE = "(?:my|your|his|her|its|our|their|one's)", SOMEONE = "(?:[\\p{L}'-]+(?:\\s+[\\p{L}'-]+){0,2})";
const ARTICLES = new Set(["a", "an", "the"]), DETERMINER = "(?:(?:a|an|the|my|your|his|her|its|our|their|this|that|these|those|some|any|no|every)\\s+)?";
const SLOTS = { your: POSSESSIVE, "one's": POSSESSIVE, someone: SOMEONE, somebody: SOMEONE, something: SOMEONE, sb: SOMEONE, sth: SOMEONE };
function findCloze(it) {
  if (isFrame(it)) return null;
  const text = it.text.replace(/[.?!]+$/, "");
  // Collocation: mạo từ đổi được thành từ hạn định khác hoặc bỏ (keep a promise → kept her promise, solve problems).
  const det = (w, i) => it.pos === "collocation" && i > 0 && ARTICLES.has(w.toLowerCase());
  const words = text.split(/\s+/), body = words.map((w, i) => (det(w, i) ? DETERMINER : (SLOTS[w.toLowerCase()] || formsOf(w)) + (i < words.length - 1 ? "\\s+" : ""))).join("");
  const re = new RegExp("(?<![\\p{L}\\p{N}'-])" + body + "(?![\\p{L}\\p{N}-])", "iu");
  const m = re.exec(it.en.replace(/[’‘]/g, "'"));
  if (!m) return it.pos === "phrasal verb" ? splitCloze(it) : null;
  const before = it.en.slice(0, m.index), after = it.en.slice(m.index + m[0].length);
  if (!/[\p{L}]/u.test(before + after)) return null; // ví dụ chỉ là chính cụm từ
  return { before, answer: m[0], after };
}
// Phrasal verb bị tách: "put your toys away" → che cả "put" và "away".
function splitCloze(it) {
  const [verb, part, more] = it.text.split(/\s+/);
  if (!part || more) return null;
  const m = new RegExp("(?<![\\p{L}\\p{N}'-])(" + formsOf(verb) + ")((?:\\s+[\\p{L}'-]+){1,4}\\s+)(" + esc(part) + ")(?![\\p{L}\\p{N}-])", "iu").exec(it.en.replace(/[’‘]/g, "'"));
  if (!m) return null;
  const cut = it.en.slice(m.index, m.index + m[0].length), tail = cut.length - m[3].length;
  return { before: it.en.slice(0, m.index), answer: cut.slice(0, m[1].length), mid: cut.slice(m[1].length, tail), answer2: cut.slice(tail), after: it.en.slice(m.index + m[0].length) };
}

// ---------- Cụm từ ----------
// Nhóm A: ngắn (đến 4 từ) · B: dài (từ 5 từ) · C: khung có "...".
const DOTS = /\.\.\.|…/;
const fixedWords = (it) => it.text.split(/\s+/).filter((t) => !DOTS.test(t));
export const phraseGroup = (it) => (isFrame(it) ? "C" : fixedWords(it).length >= 5 ? "B" : "A");
const bare = (t) => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
const PARTICLES = new Set("up down in out on off over away back through around round about along across by for to with into after at of forward apart together ahead behind from against upon without under aside onto towards".split(" "));
// Giới từ đi kèm (interested in, lack of): che giới từ như tiểu từ của phrasal verb, vì đó là chỗ người học hay sai.
const byParticle = (it) => it.pos === "phrasal verb" || it.pos === "dependent preposition";
const SMALL = new Set("a an the of to in on at for with by from and or be is are am was were as it its it's my your one's i i'm you we they he she that this there there's do does not".split(" "));
// Các vị trí có thể che trong cụm: tiểu từ của phrasal verb, hoặc từ mang nội dung.
export function gapSpots(it) {
  const t = it.text.split(/\s+/), spots = t.map((w, i) => ({ i, w: bare(w).toLowerCase() })).filter((x) => x.w && !DOTS.test(t[x.i]));
  if (spots.length < 2) return isFrame(it) ? spots.map((x) => x.i) : [];
  if (byParticle(it)) { const p = spots.filter((x) => x.i > 0 && PARTICLES.has(x.w)); if (p.length) return p.slice(0, 2).map((x) => x.i); }
  const key = spots.filter((x) => !SMALL.has(x.w) && x.w.length > 2);
  // Collocation: che từ đi kèm đứng trước (make / raise / heavy...), từ chính thì nghĩa tiếng Việt đã lộ.
  if (it.pos === "collocation" && key.length > 1) return [key[0].i];
  return (key.length ? key : spots).map((x) => x.i);
}
export function pickGap(it, rnd) {
  const t = it.text.split(/\s+/), spots = gapSpots(it), i = spots[Math.floor(rnd() * spots.length)], answer = bare(t[i]), at = t[i].indexOf(answer);
  const before = [...t.slice(0, i), ""].join(" ") + t[i].slice(0, at), after = t[i].slice(at + answer.length) + ["", ...t.slice(i + 1)].join(" ");
  // Tiểu từ chỉ gợi ý số chữ cái: cho chữ đầu là gần như lộ đáp án.
  return { before, answer, after, particle: byParticle(it) && PARTICLES.has(answer.toLowerCase()) };
}
// Khung trong câu ví dụ: [{ text, gap }]; null nếu ví dụ không chứa đúng khung.
export const frameCloze = cached(findFrame);
function findFrame(it) {
  if (!isFrame(it)) return null;
  const parts = it.text.split(DOTS).map(bare).filter(Boolean);
  if (!parts.length) return null;
  const en = it.en.replace(/[’‘]/g, "'"), lit = (p) => "((?<![\\p{L}\\p{N}])" + p.replace(/[’‘]/g, "'").split(/\s+/).map(esc).join("\\s+") + "(?![\\p{L}\\p{N}]))";
  const m = new RegExp(parts.map(lit).join("(.*?)"), "iu").exec(en);
  if (!m) return null;
  const out = []; let at = m.index;
  const push = (text, gap) => { if (text) out.push({ text, gap }); };
  push(it.en.slice(0, at), false);
  for (let i = 1; i < m.length; i++) { push(it.en.slice(at, at + m[i].length), i % 2 === 1); at += m[i].length; }
  push(it.en.slice(at), false);
  return out.some((x) => !x.gap && /\p{L}/u.test(x.text)) ? out : null;
}

// Chấm cụm từ rộng hơn: I'm / I am, somebody / sb, one's / my / his...
function looseText(s) {
  return normalizeAnswer(s).replace(/\b(somebody|someone)\b/g, "sb").replace(/\bsomething\b/g, "sth")
    .replace(/\b(?:cannot|can not)\b/g, "can't").replace(/\bwill not\b/g, "won't").replace(/\b(do|does|did|is|are|was|were|has|have|had|would|could|should) not\b/g, "$1n't")
    .replace(/\bi am\b/g, "i'm").replace(/\b(you|we|they) are\b/g, "$1're").replace(/\b(it|that|what|there|he|she|here|who|where|how) is\b/g, "$1's")
    .replace(/\b(i|you|he|she|it|we|they) will\b/g, "$1'll").replace(/\b(i|you|he|she|it|we|they) would\b/g, "$1'd").replace(/\b(i|you|we|they) have\b/g, "$1've").replace(/\blet us\b/g, "let's");
}
function sameText(it, value, target) {
  const v = normalizeAnswer(value), t = normalizeAnswer(target);
  if (!v) return false;
  if (v === t || isWord(it)) return v === t;
  const a = looseText(value), b = looseText(target);
  return a === b || (/\bone's\b/.test(b) && a.replace(/\b(my|your|his|her|our|their|its)\b/g, "one's") === b);
}
export const isCorrectTyped = (it, value) => sameText(it, value, it.text) || (!!it.spell && sameText(it, value, it.spell));
// Gõ từ còn thiếu: chỉ từ đó, hoặc gõ lại cả cụm.
export const isCorrectGap = (it, value, gap) => normalizeAnswer(value) === normalizeAnswer(gap.answer) || sameText(it, value, it.text);
// Gõ cụm vào câu ví dụ: đúng dạng trong câu (took a photo; put … away) hoặc dạng gốc của cụm.
export const blankAnswer = (cz) => cz.answer + (cz.answer2 ? " " + cz.answer2 : "");
// Gợi ý khi gõ cụm: giữ chữ cái đầu mỗi từ, các chữ sau thành "_" để thấy số chữ (caught a cold → c_____ a c___).
export const maskHint = (text) => text.split(/\s+/).filter(Boolean).map((w) => (DOTS.test(w) ? "…" : w.replace(/[\p{L}\p{N}]/gu, (ch, i) => (/[\p{L}\p{N}]/u.test(w.slice(0, i)) ? "_" : ch)))).join(" ");
export const isCorrectBlank = (it, value, cz) => normalizeAnswer(value) === normalizeAnswer(blankAnswer(cz)) || sameText(it, value, it.text);

// Gõ sai đúng một chữ (thiếu, thừa, sai hoặc đảo hai chữ cạnh nhau) ở đáp án từ 6 chữ trở lên: báo gõ lại, không chấm.
// Không tính nếu chữ gõ ra là một mục khác trong kho (affect / effect là nhầm thật, không phải lỗi gõ).
function oneEdit(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
export function nearMiss(value, targets, pool) {
  const v = normalizeAnswer(value);
  if (!v || pool.some((x) => normalizeAnswer(x.text) === v)) return false;
  return targets.some((t) => { const n = normalizeAnswer(t); return n.replace(/ /g, "").length >= 6 && oneEdit(v, n); });
}
// Từ khác có cùng nghĩa tiếng Việt mà người học gõ đúng (vd. for example / for instance); null nếu không.
export function sameMeaning(it, value, pool) {
  const v = normalizeAnswer(value), vi = it.vi.trim().toLowerCase();
  return (v && pool.find((x) => x.id !== it.id && x.type === it.type && x.vi.trim().toLowerCase() === vi && normalizeAnswer(x.text) === v && v !== normalizeAnswer(it.text))) || null;
}
// Xếp từ thành cụm hoặc khung: pattern = từng ô, "…" là chỗ có sẵn của khung, null là ô phải xếp; units = các từ.
export function arrangeUnits(it) {
  const t = it.text.split(/\s+/), pattern = t.map((x) => (DOTS.test(x) ? "…" : null));
  const units = t.filter((x) => !DOTS.test(x)).map((x, i) => { const w = x.replace(/[.,?!;:]+$/, ""); return i || /^I\b/.test(w) ? w : w.charAt(0).toLowerCase() + w.slice(1); });
  return units.length >= 3 && units.length <= 16 ? { units, pattern } : null;
}
export function shuffle(list, rnd) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Số phần chữ của khung = số chỗ trống ở câu chọn khung (Neither ... nor ... → 2).
const frameParts = (it) => it.text.split(DOTS).map(bare).filter(Boolean).length;
const senses = (vi) => vi.toLowerCase().replace(/\(.*?\)/g, "").split(/[,;/]/).map((s) => s.trim()).filter(Boolean);
export function distractors(it, pool, rnd, n = 3) {
  // Khung: đáp án sai cùng số chỗ trống để không loại được chỉ bằng cách đếm; thiếu thì lấy thêm khung khác.
  if (isFrame(it)) {
    const k = frameParts(it), out = pickDistractors(it, pool.filter((c) => isFrame(c) && frameParts(c) === k), rnd, n);
    if (out.length < n) out.push(...pickDistractors(it, pool.filter((c) => !out.includes(c)), rnd, n - out.length, out));
    return out;
  }
  return pickDistractors(it, pool, rnd, n);
}
function pickDistractors(it, pool, rnd, n, had = []) {
  const own = new Set(senses(it.vi)), texts = new Set([it, ...had].map((x) => normalizeAnswer(x.text))), used = new Set([...own, ...had.flatMap((x) => senses(x.vi))]), out = [];
  const take = (cands) => {
    for (const c of shuffle(cands, rnd)) {
      if (out.length >= n) return;
      const s = senses(c.vi), t = normalizeAnswer(c.text);
      if (c.id === it.id || texts.has(t) || s.some((x) => used.has(x))) continue;
      texts.add(t); s.forEach((x) => used.add(x)); out.push(c);
    }
  };
  // Cụm từ: hai đáp án dễ nhầm cùng động từ / từ đầu hoặc cùng tiểu từ / từ cuối.
  if (!isWord(it)) {
    const ends = (x) => { const w = normalizeAnswer(x.text).split(" "); return [w[0], w[w.length - 1]]; }, [a, b] = ends(it);
    const near = pool.filter((c) => { if (c.deck !== it.deck || c.type !== it.type || c.pos !== it.pos || isFrame(c) !== isFrame(it)) return false; const [x, y] = ends(c); return x === a || y === b; });
    const all = n; n = 2; take(near); n = all;
  }
  const same = pool.filter((c) => c.deck === it.deck && c.type === it.type && c.band === it.band && (isWord(it) || isFrame(c) === isFrame(it)));
  take(same.filter((c) => c.pos === it.pos));
  if (out.length < n) take(same);
  if (out.length < n) take(pool.filter((c) => c.deck === it.deck && c.type === it.type));
  if (out.length < n) take(pool.filter((c) => c.type === it.type));
  return out;
}

// ---------- Dạng đúng của từ ----------
// Che từ trong câu ví dụ ở thẻ giới thiệu, gợi ý bằng từ đầu họ: "The city is very ___ (ATTRACT)" → attractive.
// Không hỏi chính từ đầu họ, hay mục mà gợi ý đã là đáp án (depend → depend on).
const hintOf = (f) => f.members[0].text.split(" ")[0];
export function formCloze(it) {
  const f = it.fam;
  if (!f || !isWord(it) || f.members[0].id === it.id || it.text.split(" ")[0].toLowerCase() === hintOf(f).toLowerCase()) return null;
  const cz = cloze(it, 0);
  return cz && !cz.answer2 ? { ...cz, hint: hintOf(f) } : null;
}
// Trắc nghiệm: đáp án sai là các từ khác trong họ (cả từ cơ bản). Cần ít nhất 2 đáp án sai,
// và câu dùng đúng dạng gốc của từ (câu dùng "employers" thì chỉ cho gõ).
export function formOptions(it) {
  const cz = formCloze(it);
  if (!cz || normalizeAnswer(cz.answer) !== normalizeAnswer(it.text)) return null;
  const others = it.fam.members.filter((m) => m.id !== it.id && normalizeAnswer(m.text) !== normalizeAnswer(it.text));
  return others.length >= 2 ? others : null;
}
export const isCorrectForm = (value, cz) => normalizeAnswer(value) === normalizeAnswer(cz.answer);
// Gõ đúng từ nhưng chưa chia cho hợp câu (threaten thay cho threatens): báo để gõ lại, không chấm.
export const isBareForm = (it, value, cz) => normalizeAnswer(value) === normalizeAnswer(it.text) && normalizeAnswer(cz.answer) !== normalizeAnswer(it.text);

// Các câu ví dụ ra được bài điền câu (blank, typeBlank) hoặc chọn khung (frame).
const usable = (it, kind) => { const f = kind === "frame" ? frameCloze : cloze, out = []; for (let i = 0; i < exampleCount(it); i++) if (f(it, i)) out.push(i); return out; };
const hasCloze = (it) => usable(it, "blank").length > 0, hasFrame = (it) => usable(it, "frame").length > 0;
// Chọn câu cho bài điền câu / chọn khung: ưu tiên câu 2, 3 (khác câu ở thẻ giới thiệu), tránh câu vừa hỏi.
// Chỉ còn câu ở thẻ giới thiệu thì giấu bản dịch, để phải nhớ cụm chứ không chỉ nhớ mặt câu.
// null nếu dạng câu không dùng câu ví dụ.
export function pickExample(it, kind, rnd, avoid) {
  if (kind !== "blank" && kind !== "typeBlank" && kind !== "frame") return null;
  const all = usable(it, kind), extra = all.filter((i) => i > 0), fresh = extra.filter((i) => i !== avoid), list = fresh.length ? fresh : extra;
  if (!list.length) return all.length ? { i: all[0], hideVi: true } : null;
  return { i: list[Math.floor(rnd() * list.length)], hideVi: kind === "frame" };
}
export const exampleAt = (it, ex) => exampleOf(it, ex ? ex.i : 0);

// ---------- Dạng câu hỏi ----------
// Giao tiếp thêm: Stage 2 chọn câu đáp (mẫu câu có câu người kia nói), Stage 3 điền vào hội thoại (mục có trong hội thoại).
export function stageKinds(it, stage, opts) {
  const kinds = baseKinds(it, stage, opts);
  if (stage === 2 && it.cue) kinds.push("reply");
  if (stage === 3 && it.talk && it.talk.lines.length) kinds.push("dialog");
  return kinds;
}
function baseKinds(it, stage, { canListen }) {
  // Từ thuộc một họ bỏ câu nghe ở Stage 2: đã có thêm câu dạng đúng của từ, học cả họ một lượt đỡ nặng.
  if (stage === 2) return ["w2m", "m2w", ...(isWord(it) && !it.fam && canListen ? ["listen"] : [])];
  // Từ có họ: thêm dạng đúng của từ, trắc nghiệm ở Stage 3 (nếu đủ đáp án), tự gõ ở Stage 4.
  if (isWord(it)) return formCloze(it) ? ["typeMeaning", stage === 3 && formOptions(it) ? "form" : "typeForm"] : ["typeMeaning"];
  const gap = gapSpots(it).length ? "typeGap" : null, whole = phraseGroup(it) !== "A" && arrangeUnits(it) ? "arrange" : "typeMeaning";
  // Khung không xếp từ: Stage 3 gõ từ còn thiếu và chọn khung cho câu (trắc nghiệm), Stage 4 gõ cả khung.
  if (isFrame(it)) return stage === 3 ? [gap || "typeMeaning", hasFrame(it) ? "frame" : gap && "typeMeaning"].filter(Boolean) : ["typeMeaning"];
  if (!hasCloze(it)) return stage === 3 && gap ? [gap, whole] : [whole];
  // Có câu ví dụ: Stage 3 cụm ngắn bỏ gõ cả cụm (còn gõ từ thiếu), cụm dài và khung bỏ gõ từ thiếu; Stage 4 bỏ gõ từ thiếu.
  // Điền câu: trắc nghiệm ở Stage 3, tự gõ ở Stage 4.
  if (stage === 3) return [phraseGroup(it) === "A" && gap ? gap : whole, "blank"];
  return [whole, "typeBlank"];
}
// avoid: dạng vừa hỏi mục này; prevKind: dạng của câu ngay trước (tránh nếu còn dạng khác).
export function pickKind(it, pr, opts, rnd, avoid, prevKind) {
  let kinds = stageKinds(it, pr.s, opts); // Stage 4 hỏi như Stage 3, trừ trắc nghiệm
  const pts = pr.s < 4 && kindPoints(pr, kinds), lack = pts ? kinds.filter((k) => pts[k] < KIND_POINTS) : [];
  if (lack.length) kinds = lack;
  if (pr.s === 2 && !avoid && !Object.values(pts).some(Boolean)) return kinds[0]; // câu đầu tiên sau thẻ giới thiệu: hỏi nghĩa
  for (const x of [avoid, prevKind]) if (x && kinds.length > 1) kinds = kinds.filter((k) => k !== x);
  return kinds[Math.floor(rnd() * kinds.length)];
}

// ---------- Kế hoạch hôm nay và các set ----------
export const PER_DAY = { min: 0, max: 100, step: 5, usual: 10 }; // số mục mới mỗi ngày, riêng từng loại
export const perDayOf = (n) => (Number.isInteger(n) && n >= PER_DAY.min && n <= PER_DAY.max ? n : PER_DAY.usual);
export const SET_SIZE = { min: 10, max: 100, step: 5, usual: 20 };
export const setSizeOf = (n) => (Number.isInteger(n) && n >= SET_SIZE.min && n <= SET_SIZE.max ? n : SET_SIZE.usual);
const SET = { reviewShare: 0.4, newShare: 0.45, newCap: 0.25, practiceMin: 0.15, perItem: 2, perItemMax: 6, tail: 0.3 };
// Phần còn lại nhỏ hơn tail thì gộp vào set trước, để không có set cuối chỉ vài câu.
export const setCount = (questions, size) => (questions ? Math.max(1, Math.ceil(questions / size - SET.tail)) : 0);

export function newLeft(daily, newPerDay) { return Math.max(0, newPerDay - (daily ? daily.n || 0 : 0)); }

// Mục mới lấy từ chủ đề đang mở của band; hết chủ đề thì sang chủ đề kế.
export function nextNewIds(topics, progress, n) {
  const out = [];
  for (const t of topics) for (const id of t.ids) { if (out.length >= n) return out; if (!progress[id] || progress[id].s === 0) out.push(id); }
  return out;
}

// Số mục mới đã gặp hôm nay trong một danh sách (nd: ngày gặp lần đầu).
export const newToday = (progress, ids, today) => ids.reduce((n, id) => n + (progress[id] && progress[id].nd === today ? 1 : 0), 0);
// Mục đổi tiến độ thì giữ cờ tự chọn mức (x); ngày gặp lần đầu chỉ cần trong chính ngày đó.
export const carry = (prev, next, today) => ({ ...next, ...(prev && prev.x ? { x: 1 } : {}), ...(prev && prev.nd === today ? { nd: today } : {}) });

// Ngày đầu chỉ học Stage 1 và 2: mục lên Stage 3 ngay trong ngày gặp lần đầu thì chờ tới hôm sau.
export const waiting = (pr, today) => !!pr && pr.s === 3 && pr.nd === today;
export const asksPractice = (pr, today) => pr.s === 2 || (pr.s === 3 && !waiting(pr, today));

// Mọi việc còn lại hôm nay của một lộ trình (loại nội dung + band). questions: số thẻ và câu nếu từ giờ đều trả lời đúng.
// Luyện và mục mới lấy đúng band; mục đến hạn ôn lấy mọi band của loại đó.
// Số mục ôn tối đa mỗi ngày của một loại nội dung: người học tự đặt, hoặc 0 = tự tính theo số mục mới mỗi ngày
// (mỗi mục được ôn khoảng 4–6 lần, nên 10 lần số mục mới đủ cho nhịp đều và còn chỗ bắt kịp).
export const REVIEW_MAX = { min: 20, max: 500, auto: 0, perNew: 10, floor: 50, choices: [50, 100, 150, 200, 300, 500] };
export const reviewCapOf = (newPerDay, custom) => (Number.isInteger(custom) && custom >= REVIEW_MAX.min && custom <= REVIEW_MAX.max ? custom : Math.max(REVIEW_MAX.floor, newPerDay * REVIEW_MAX.perNew));
// Ôn tối đa reviewMax mục mỗi ngày, ưu tiên mục sắp quên nhất; phần còn lại để hôm sau.
// Còn mục phải để hôm sau thì hôm nay không học mục mới; tồn quá nửa mức thì học nửa số mục mới.
export const reviewedToday = (progress, today, mine) => Object.keys(progress).filter((id) => mine(id) && progress[id].s === 4 && progress[id].rd === today).length;
function byRisk(progress, ids, today) {
  const r = (id) => { const f = fsrsOf(progress[id]); return F.retrievability(daysBetween(f.rv, today), f.s); };
  return ids.map((id) => [id, r(id)]).sort((a, b) => a[1] - b[1]).map((x) => x[0]);
}
// Giao tiếp: inDeck (mục thuộc lộ trình, để ôn) và inBand (mục của cấp đang chọn) thay cho deck và band.
export function dayPlan({ progress, topics, today, daily, newPerDay, reviewMax = reviewCapOf(newPerDay), byId, opts, deck, band, inDeck, inBand }) {
  const mine = inDeck ? (id) => !!byId[id] && inDeck(id) : (id) => byId[id] && (!deck || byId[id].deck === deck);
  const here = inBand || ((id) => !band || byId[id].band === band), ids = Object.keys(progress).filter((id) => mine(id) && here(id));
  const allDue = dueIds(progress, today).filter(mine), room = Math.max(0, reviewMax - reviewedToday(progress, today, mine));
  const due = allDue.length > room ? byRisk(progress, allDue, today).slice(0, room) : allDue, held = allDue.length - due.length;
  const cut = held > 0 ? "none" : allDue.length > reviewMax / 2 ? "half" : null;
  newPerDay = cut === "none" ? 0 : cut === "half" ? Math.ceil(newPerDay / 2) : newPerDay;
  const started = ids.filter((id) => progress[id].s === 1);
  const last = (id) => progress[id].last || "";
  const practice = ids.filter((id) => asksPractice(progress[id], today)).sort((a, b) => (last(a) < last(b) ? -1 : last(a) > last(b) ? 1 : 0));
  const fresh = nextNewIds(topics, progress, newLeft(daily, newPerDay)).filter((id) => byId[id]);
  const need = {};
  for (const id of [...started, ...practice, ...fresh]) need[id] = needOf(byId[id], progress[id], opts, !progress[id] || progress[id].s === 0 || progress[id].nd === today);
  const verb = {};
  for (const id of [...started, ...fresh]) if (byId[id].pos === "phrasal verb") verb[id] = byId[id].text.split(" ")[0].toLowerCase();
  return { due, held, cut, started, practice, fresh, need, verb, waiting: ids.filter((id) => waiting(progress[id], today)).length, questions: due.length + Object.values(need).reduce((a, n) => a + n, 0) };
}

// Các lộ trình khác còn việc: { deck, band, active, due }. Mục đến hạn của loại kia tính vào band đang chọn của loại đó.
export function otherPaths({ progress, byId, today, deck, bands }) {
  const m = {}, at = (d, b) => (m[d + "|" + b] ||= { deck: d, band: b, active: 0, due: 0 });
  for (const id in progress) {
    const it = byId[id], p = progress[id]; if (!it) continue;
    if (p.s >= 1 && p.s <= 3 && !waiting(p, today)) at(it.deck, it.band).active++;
    else if (p.s === 4 && p.due <= today && it.deck !== deck) at(it.deck, bands[it.deck]).due++;
  }
  delete m[deck + "|" + bands[deck]];
  return Object.values(m).sort((a, b) => (a.deck === b.deck ? scaleOf(a.deck).indexOf(a.band) - scaleOf(b.deck).indexOf(b.band) : a.deck === deck ? -1 : 1));
}

// Trộn nhiều danh sách cho đều, giữ thứ tự trong từng danh sách.
export function mix(lists) {
  const took = lists.map(() => 0), out = [];
  for (let n = lists.reduce((a, l) => a + l.length, 0); n > 0; n--) {
    let best = -1;
    lists.forEach((l, i) => { if (took[i] < l.length && (best < 0 || (took[i] + 0.5) / l.length < (took[best] + 0.5) / lists[best].length)) best = i; });
    out.push(lists[best][took[best]++]);
  }
  return out;
}

// Xáo nhẹ: mục vẫn quanh chỗ cũ (mục lâu chưa hỏi ở phía trước) nhưng không còn thứ tự cố định.
const jitter = (list, rnd) => list.map((x, i) => [i + rnd() * Math.max(3, list.length * 0.6), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
// Mục mới giới thiệu rải dần; mỗi mục: thẻ, hai câu Stage 2, rồi luyện thêm, khoảng cách tăng dần.
const NEW_AT = [0, 3, 7, 12, 17, 22, 27, 32, 37], NEW_STEP = 2, NEW_SLOT = 3; // mỗi mục mới chiếm ít nhất 3 chỗ trong set
function spaceNew(ids, extra) {
  const out = [];
  ids.forEach((id, i) => {
    const mine = [{ id, type: "intro" }, { id, type: "practice", first: true }, { id, type: "practice" }, ...extra.filter((x) => x === id).map(() => ({ id, type: "practice" }))];
    mine.forEach((t, k) => out.push([i * NEW_STEP + NEW_AT[k], t]));
  });
  return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}

// Một set gồm tối đa `size` thẻ / câu (chưa kể câu hỏi lại): ôn, luyện và mục mới trộn đều.
// Ôn được khoảng 40% để các set đầu đã ôn xong phần lớn; phần dư chuyển cho nhóm còn việc.
export function buildSet(plan, size, rnd = () => 0) {
  const all = setCount(plan.questions, size) === 1;
  if (all) size = plan.questions;
  // Mỗi set chỉ một phrasal verb mới cho mỗi động từ, để khỏi lẫn (get up / get off).
  const verbs = new Set(), newIds = [...plan.started, ...plan.fresh].filter((id) => { const v = plan.verb[id]; if (!v) return true; if (verbs.has(v)) return false; verbs.add(v); return true; });
  let nNew = Math.min(newIds.length, Math.max(1, Math.round(size * SET.newShare / NEW_SLOT)));
  // Đang có mục cần luyện thì chừa chỗ cho luyện.
  const keep = plan.practice.length ? nNew * NEW_SLOT + Math.round(size * SET.practiceMin) : 0;
  let nRev = all ? plan.due.length : Math.max(0, Math.min(plan.due.length, Math.round(size * SET.reviewShare), size - keep));
  const rounds = (ids, cap, room) => {
    const out = [];
    for (let k = 0; k < cap && out.length < room; k++) { const was = out.length; for (const id of ids) if (out.length < room && k < plan.need[id]) out.push(id); out.push(...jitter(out.splice(was), rnd)); if (out.length === was) break; }
    return out;
  };
  const room = () => Math.max(0, size - nNew * NEW_SLOT - nRev);
  let prac = rounds(plan.practice, SET.perItem, room());
  nRev += Math.min(plan.due.length - nRev, room() - prac.length);
  prac = rounds(plan.practice, all ? Infinity : SET.perItemMax, room());
  const cap = Math.max(3, Math.round(size * SET.newCap));
  while (nNew < Math.min(newIds.length, cap) && room() - prac.length >= NEW_SLOT) nNew++;
  const fresh = newIds.slice(0, nNew);
  // Còn chỗ thì luyện tiếp chính các mục vừa giới thiệu.
  const extra = []; let left = room() - prac.length;
  for (let k = 0; k < SET.perItemMax && left > 0; k++) for (const id of fresh) if (left > 0 && k < plan.need[id] - NEW_SLOT) { extra.push(id); left--; }
  return mix([
    jitter(plan.due.slice(0, nRev), rnd).map((id) => ({ id, type: "review" })),
    prac.map((id) => ({ id, type: "practice" })),
    spaceNew(fresh, extra),
  ]);
}

// Học xong set mà trong ngày chỉ còn vài câu (do trả lời sai) thì học nốt luôn.
export const TAILS = 3;
export const tailSet = (plan, size, rnd) => (plan.questions <= size * SET.tail ? buildSet(plan, size, rnd) : []);

// Luyện riêng một danh sách: không đổi điểm và lịch ôn.
export const FREE = { items: 20 };
export function buildFreeSession(ids, rnd) {
  return shuffle(ids, rnd).slice(0, FREE.items).map((id) => ({ id, type: "free" }));
}
export function pickFreeKind(it, opts, rnd, prevKind) {
  const all = [...stageKinds(it, 2, opts), ...stageKinds(it, 3, opts)], other = all.filter((k) => k !== prevKind), kinds = other.length ? other : all;
  return kinds[Math.floor(rnd() * kinds.length)];
}

// Chọn câu kế: hỏi lại đến lượt trước; còn lại chọn ngẫu nhiên trong vài câu đầu hàng để không đoán được từ kế tiếp,
// ưu tiên khác kiểu với câu trước và không lặp lại cặp từ đã đi liền nhau. Cùng một mục cách ít nhất MIN_GAP câu
// (câu đầu sau thẻ giới thiệu: 2) khi còn mục khác.
// Mục còn nhiều câu được ưu tiên, để cuối set không còn toàn một mục.
// lastAsked[id] = vị trí lần hỏi gần nhất; notBefore = vị trí sớm nhất của câu hỏi lại.
const PICK = { window: 5, order: 0.15, style: 0.6, pair: 1.2, left: 0.15 };
export function nextTaskIndex(tasks, pos, lastAsked, { rnd = () => 0, prev = null, pairs = new Set(), styleOf = null } = {}) {
  const gap = (t) => (t.first && !t.retry ? MIN_GAP - 1 : MIN_GAP);
  const ready = (t) => (t.notBefore === undefined || t.notBefore <= pos)
    && (lastAsked[t.id] === undefined || pos - lastAsked[t.id] > gap(t));
  const first = {}, left = {};
  tasks.forEach((t, i) => { if (first[t.id] === undefined) first[t.id] = i; left[t.id] = (left[t.id] || 0) + 1; });
  const ok = (t, i) => ready(t) && first[t.id] === i; // giữ thứ tự trong cùng một mục
  const retry = tasks.findIndex((t, k) => t.notBefore !== undefined && ok(t, k));
  if (retry >= 0) return retry;
  let pick = -1, low = Infinity, n = 0;
  for (let i = 0; i < tasks.length && n < PICK.window; i++) {
    if (!ok(tasks[i], i)) continue;
    const t = tasks[i], cost = rnd() + n * PICK.order - left[t.id] * PICK.left + (prev && styleOf && styleOf(t) === styleOf(prev) ? PICK.style : 0) + (prev && pairs.has(prev.id + ">" + t.id) ? PICK.pair : 0);
    if (cost < low) { low = cost; pick = i; }
    n++;
  }
  if (pick >= 0) return pick;
  let best = -1, age = -Infinity; // không đủ mục để giãn: lấy mục lâu chưa hỏi nhất
  tasks.forEach((t, k) => {
    if (first[t.id] !== k) return;
    const a = lastAsked[t.id] === undefined ? Infinity : pos - lastAsked[t.id];
    if (a > age) { age = a; best = k; }
  });
  return best;
}
// Câu sắp hỏi quá sát lần trước của chính mục đó (cuối set chỉ còn một mục): chọn mục khác đã gặp trong set
// để chen một câu luyện thêm, không tính điểm. null nếu không cần hoặc không có mục nào.
export const FILLS = 8; // tối đa mỗi set
// Mục chèn vào set để giãn câu: đã gặp trong set, đang học ở Stage 2–4 (mục đã xong, kể cả vừa chọn "Tôi đã biết", không hỏi lại).
export const fillerPool = (ids, progress) => ids.filter((id) => { const s = (progress[id] || {}).s || 0; return s >= 2 && s < LEARNED; });
export function fillerId(task, ids, pos, lastAsked, rnd) {
  const near = (id) => lastAsked[id] !== undefined && pos - lastAsked[id] <= 2;
  if (!near(task.id)) return null;
  const list = ids.filter((id) => id !== task.id && !near(id));
  return list.length ? list[Math.floor(rnd() * list.length)] : null;
}
// Trả lời sai: hỏi lại sau 4 câu, đứng trước các câu khác của cùng mục.
export function addRetry(tasks, task, pos) {
  return [{ ...task, retry: true, notBefore: pos + MIN_GAP + 1 }, ...tasks];
}
