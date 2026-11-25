// Lưu tiến độ trong trình duyệt (localStorage).
import { mergeProgress } from "./merged.js";

const KEY = "vocab-app-v1";
export const EMPTY = { progress: {}, days: {}, settings: { deck: "words", bands: { words: "3.0-3.5", phrases: "3.0-3.5" }, known: { words: null, phrases: null }, newPerDay: 10, setSize: 20, welcomed: false } };

// Cài đặt cũ chỉ có một band chung; ai đã học thì không hỏi lại màn chào.
function upgrade(d) {
  const s = d.settings || {}, b = s.band || "3.0-3.5";
  return {
    progress: mergeProgress(d.progress), days: d.days || {},
    settings: {
      ...EMPTY.settings, welcomed: Object.keys(d.progress).length > 0, ...s,
      bands: { words: b, phrases: b, ...s.bands }, known: { ...EMPTY.settings.known, ...s.known },
    },
  };
}

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch (e) { return { state: EMPTY, ok: false }; }
  if (raw === null) return { state: EMPTY, ok: true };
  try {
    const d = JSON.parse(raw);
    if (!d || typeof d.progress !== "object" || !d.progress) throw new Error("bad data");
    return { state: upgrade(d), ok: true };
  } catch (e) {
    // Dữ liệu hỏng: giữ lại bản gốc để còn cứu, rồi bắt đầu lại.
    try { localStorage.setItem(KEY + "-broken-" + Date.now(), raw); } catch (e2) { return { state: EMPTY, ok: false }; }
    return { state: EMPTY, ok: true };
  }
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch (e) { return false; }
}
export function onOtherTab(cb) {
  window.addEventListener("storage", (e) => { if (e.key === KEY && e.newValue) cb(); });
}
export function getPref(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
export function setPref(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
