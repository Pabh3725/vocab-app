// Dạng dữ liệu tiến độ, tuỳ chọn theo máy, và tiến độ cũ từ trước khi có tài khoản.
import { mergeProgress } from "./merged.js";
import { knownBands, perDayOf } from "./logic.js";

const LEGACY = "vocab-app-v1"; // bản lưu trong máy trước khi có tài khoản; chỉ đọc
export const EMPTY = { progress: {}, days: {}, settings: { deck: "words", bands: { words: "3.0-3.5", phrases: "3.0-3.5" }, known: { words: [], phrases: [] }, newPerDay: 10, perDay: { words: 10, phrases: 10 }, setSize: 20, welcomed: false } };

// Cài đặt cũ chỉ có một band chung, một mốc "đã học đến" và một số mục mới chung (newPerDay); ai đã học thì không hỏi lại màn chào.
export function upgrade(d) {
  const s = d.settings || {}, b = s.band || "3.0-3.5";
  return {
    progress: mergeProgress(d.progress), days: d.days || {},
    settings: {
      ...EMPTY.settings, welcomed: Object.keys(d.progress).length > 0, ...s,
      bands: { words: b, phrases: b, ...s.bands }, known: Object.fromEntries(Object.keys(EMPTY.settings.known).map((d) => [d, knownBands(s.known && s.known[d])])),
      perDay: Object.fromEntries(Object.keys(EMPTY.settings.perDay).map((d) => [d, perDayOf((s.perDay || {})[d] ?? s.newPerDay)])),
    },
  };
}

// Tiến độ cũ trên máy này, hoặc null nếu không có gì.
export function legacyState() {
  try {
    const d = JSON.parse(localStorage.getItem(LEGACY));
    return d && d.progress && Object.keys(d.progress).length ? upgrade(d) : null;
  } catch (e) { return null; }
}
export function getPref(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
export function setPref(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
export function dropPref(k) { try { localStorage.removeItem(k); } catch (e) {} }
