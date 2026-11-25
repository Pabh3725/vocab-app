// Cụm trùng đã gộp: id bỏ → id giữ lại (cụm hoặc từ) (trong dữ liệu, cụm bỏ có approved = false).
export const MERGED = {
  p1031: "p0084", p1001: "p0089", p1291: "p0113", p1447: "p0160", p1460: "p0163", p1118: "p0182", p1117: "p0185", p1116: "p0200",
  p2155: "p0318", p2094: "p0333", p1292: "p0341", p1268: "p0343", p1002: "p0350", p1149: "p0351", p1153: "p0352", p1776: "p0355",
  p1775: "p0356", p1482: "p0359", p1479: "p0365", p1492: "p0369", p1494: "p0370", p1486: "p0371", p1817: "p0545", p1639: "p0504",
  p2304: "p0508", p1365: "p1356", p1797: "p0554", p1226: "p0559", p1826: "p0573", p2045: "p0701", p2166: "p0722", p2075: "p0708",
  p1786: "p0746", p2786: "p0746", p3470: "p0886", p3820: "p0750", p5293: "p0938", p4003: "p0939", p3715: "p0954", p2873: "p0974",
  p1543: "p0990", p4045: "p1000", p1436: "p1177", p1739: "p1202", p1480: "p1469", p1819: "p1222", p1407: "p0223", p2332: "p1625",
  p2089: "p1642", p2314: "p1643", p2311: "p1644", p2986: "p2038", p2993: "p2231", p5090: "p3596", p4546: "p3678", p4548: "p3684",
  p4606: "p3863", p3976: "p4682", p4693: "p4023", p4712: "p2450", p5291: "p4067", p5298: "p4113", p4094: "p5302", p2844: "p2818",
  p4010: "p0367", p2742: "p0552", p1045: "p0679", p3992: "p4684", p4025: "p0753",
  // Cụm trùng với mục trong bộ từ vựng: giữ bên từ vựng.
  p0564: "w1859", p1146: "w2967", p1228: "w3943", p1474: "w1433", p1475: "w2999", p1481: "w1429", p1485: "w1439", p1490: "w4158",
  p1538: "w3942", p1742: "w4133", p1754: "w2963", p1755: "w3972", p2047: "w3376", p2154: "w3323", p2925: "w3192",
};

export const score = (p) => p.s * 1e4 + (p.iv || 0) * 10 + (p.p || 0);
// Chuyển tiến độ của cụm đã gộp sang cụm giữ lại; nếu cả hai đều đã học thì lấy bên tiến xa hơn.
export function mergeProgress(progress) {
  const old = Object.keys(MERGED).filter((id) => progress[id]);
  if (!old.length) return progress;
  const out = { ...progress };
  for (const id of old) {
    const to = MERGED[id];
    if (!out[to] || score(out[id]) > score(out[to])) out[to] = out[id];
    delete out[id];
  }
  return out;
}
