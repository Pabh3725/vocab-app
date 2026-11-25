// Cài đặt gộp theo từng ô, máy khách và máy chủ dùng chung. Ô lồng (bands, known) tách theo loại nội dung: "known.words".
const PATH = /^[A-Za-z]{1,20}(\.[A-Za-z]{1,20})?$/;
const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
export const isPath = (p) => PATH.test(p);
export function flatten(v) {
  const out = new Map();
  for (const [k, x] of Object.entries(v || {})) {
    if (isObj(x)) { for (const [d, y] of Object.entries(x)) if (isPath(k + "." + d)) out.set(k + "." + d, y); }
    else if (isPath(k)) out.set(k, x);
  }
  return out;
}
export function unflatten(map) {
  const out = new Map();
  for (const [p, x] of map) { const [k, d] = p.split("."); if (d === undefined) out.set(k, x); else { if (!(out.get(k) instanceof Map)) out.set(k, new Map()); out.get(k).set(d, x); } }
  return Object.fromEntries([...out].map(([k, x]) => [k, x instanceof Map ? Object.fromEntries(x) : x]));
}
// Các ô khác nhau giữa hai bản.
export function changedPaths(prev, next) {
  const a = flatten(prev), b = flatten(next);
  return [...b.keys()].filter((p) => JSON.stringify(a.get(p)) !== JSON.stringify(b.get(p)));
}
// base, inc: { v, at, ats }. Ô không có thời điểm riêng thì theo at chung. Ô nào inc mới hơn thì lấy; gói có ats chỉ tính các ô trong ats.
export function mergeSettings(base, inc) {
  const out = flatten(base.v), ats = new Map([...out.keys()].map((p) => [p, at(base, p)])), changed = [];
  for (const [p, x] of flatten(inc.v)) {
    if (inc.ats && !Object.hasOwn(inc.ats, p)) continue;
    const t = at(inc, p);
    if (ats.has(p) && t <= ats.get(p)) continue;
    out.set(p, x); ats.set(p, t); changed.push(p);
  }
  return { v: unflatten(out), ats: Object.fromEntries(ats), at: Math.max(0, ...ats.values()), changed };
}
function at(s, p) { return s.ats && Object.hasOwn(s.ats, p) ? s.ats[p] : s.at || 0; }
