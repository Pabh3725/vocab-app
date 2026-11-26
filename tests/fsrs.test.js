import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as F from "../js/fsrs.js";

// fsrs-fixture.json: 60 chuỗi ôn tạo bằng ts-fsrs 6.0.0 (retention 0.9, tối đa 90 ngày, không fuzz, không short-term),
// gồm cả ôn trễ. Mỗi bước: [số ngày đã qua, đúng?, stability, difficulty, ngày ôn kế].
const chains = JSON.parse(readFileSync(new URL("./fsrs-fixture.json", import.meta.url)));
const near = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(b)), msg + ": " + a + " ≠ " + b);

test("khớp ts-fsrs: lần đầu và mọi bước ôn", () => {
  let n = 0;
  chains.forEach((c, k) => {
    let cur = F.first(c.g, 90);
    near(cur.s, c.start[0], k + " s0"); near(cur.d, c.start[1], k + " d0"); assert.equal(cur.days, c.start[2], k + " days0");
    c.steps.forEach(([el, ok, s, d, days], i) => {
      cur = F.review(cur, !!ok, el, 90); n++;
      near(cur.s, s, k + "/" + i + " s"); near(cur.d, d, k + "/" + i + " d"); assert.equal(cur.days, days, k + "/" + i + " days");
    });
  });
  assert.equal(n, 720);
});
test("còn nhớ 90% khi tới hạn, không quá trần", () => {
  assert.ok(Math.abs(F.retrievability(20, 20) - 0.9) < 1e-9);
  assert.equal(F.MAX_DAYS, 180);
  for (const c of chains) for (const st of c.steps) assert.ok(st[4] >= 1 && st[4] <= 90);
});
