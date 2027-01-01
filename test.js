const assert = require("node:assert/strict");
const { analyze, plan, sample } = require("./engine");
for (const dir of [1, -1]) {
  const b = Array.from({ length: 400 }, (_, i) => {
    const p = 600 + i * dir;
    return [i, p - dir, p + 2, p - 2, p, 10, p * 10];
  });
  const a = analyze(b, 0.001, {
    market_cap: 100,
    fully_diluted_valuation: 120,
    total_volume: 5,
  });
  assert.equal(a.votes.length, 11);
  assert.equal(a.votes[1], dir);
  assert.equal(a.votes[9], -1);
  assert.equal(a.votes[10], 1);
  const p = plan(a, [1, 2, 6, 7, 8]);
  assert.equal(p.d, dir);
  assert.ok((p.tp - p.e) * dir > 0 && (p.e - p.stop) * dir > 0);
  assert.equal(plan(analyze(b), [9, 10]).d, 0);
  assert.equal(sample(b, [1]).hit, 10);
}
console.log("Engine tests passed");
