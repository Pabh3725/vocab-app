// Dạng dữ liệu tiến độ, tuỳ chọn theo máy, và tiến độ cũ từ trước khi có tài khoản.
import { mergeProgress } from "./merged.js";
import { BANDS, LEVELS, CEFR, knownBands, perDayOf, renameBand, toCefr } from "./logic.js";

const LEGACY = "vocab-app-v1"; // bản lưu trong máy trước khi có tài khoản; chỉ đọc
export const EMPTY = { progress: {}, days: {}, settings: { track: "ielts", deck: "words", bands: { words: "4.0-5.0", phrases: "A1", talk: "A2" }, known: { words: [], phrases: [] }, newPerDay: 10, perDay: { words: 10, phrases: 10, talk: 10 }, reviewMax: { words: 0, phrases: 0, talk: 0 }, setSize: 20, welcomed: false } };

// Cài đặt cũ chỉ có một band chung, một mốc "đã học đến" và một số mục mới chung (newPerDay); ai đã học thì không hỏi lại màn chào.
// Tên band cũ đổi sang bộ band mới; band không còn thì về band đầu. Cụm từ đổi sang cấp CEFR (16/12/2026).
export function upgrade(d) {
  const s = d.settings || {}, b = s.band || "3.0-3.5", bands = { words: b, phrases: b, ...s.bands };
  return {
    progress: mergeProgress(d.progress), days: d.days || {},
    settings: {
      ...EMPTY.settings, welcomed: Object.keys(d.progress).length > 0, ...s,
      bands: Object.fromEntries(Object.keys(EMPTY.settings.bands).map((d) => [d, d === "talk" ? (LEVELS.includes(bands[d]) ? bands[d] : LEVELS[0]) : d === "phrases" ? toCefr(bands[d]) || CEFR[0] : renameBand(bands[d]) || BANDS[0]])), known: Object.fromEntries(Object.keys(EMPTY.settings.known).map((d) => [d, knownBands(s.known && s.known[d], d)])),
      perDay: Object.fromEntries(Object.keys(EMPTY.settings.perDay).map((d) => [d, perDayOf((s.perDay || {})[d] ?? s.newPerDay)])),
      reviewMax: Object.fromEntries(Object.keys(EMPTY.settings.reviewMax).map((d) => [d, Number.isInteger((s.reviewMax || {})[d]) ? s.reviewMax[d] : 0])),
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
