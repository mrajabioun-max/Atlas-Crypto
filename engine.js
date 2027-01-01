const names = [
  "اسمارت مانی · شکار نقدینگی",
  "روند EMA 20/50",
  "مومنتوم RSI 14",
  "تقاطع MACD",
  "شکست دونچیان ۲۰",
  "بازگشت بولینگر",
  "حجم جهت‌دار OBV",
  "VWAP متحرک ۲۴",
  "ابر ایچیموکو",
  "فاندینگ خلاف‌جهت",
  "فاندامنتال کمّی",
];
const sum = (a) => a.reduce((x, y) => x + y, 0),
  avg = (a) => sum(a) / a.length,
  sg = Math.sign;
function ema(a, n) {
  let v = a[0];
  return a.map((x) => (v += ((x - v) * 2) / (n + 1)));
}
function analyze(b, funding, g) {
  const c = b.map((x) => x[4]),
    p = c.at(-1),
    a = b.at(-1),
    prev = b.slice(-21, -1),
    hi = Math.max(...prev.map((x) => x[2])),
    lo = Math.min(...prev.map((x) => x[3]));
  const atr = avg(
    b
      .slice(-14)
      .map(
        (x, i) => Math.max(x[2], c.at(i - 15)) - Math.min(x[3], c.at(i - 15)),
      ),
  );
  const delta = c.slice(-14).map((x, i) => x - c.at(i - 15)),
    r = sum(delta.map((x) => Math.max(x, 0))) / (sum(delta.map(Math.abs)) || 1);
  const fast = ema(c, 12),
    mac = ema(c, 26).map((x, i) => fast[i] - x),
    sig = ema(mac, 9);
  const mid = avg(c.slice(-20)),
    dev = Math.sqrt(avg(c.slice(-20).map((x) => (x - mid) ** 2)));
  const v = b.slice(-24),
    vw = sum(v.map((x) => x[6])) / sum(v.map((x) => x[5]));
  const center = (n) => {
    const z = b.slice(-26 - n, -26);
    return (
      (Math.max(...z.map((x) => x[2])) + Math.min(...z.map((x) => x[3]))) / 2
    );
  };
  const A = (center(9) + center(26)) / 2,
    B = center(52);
  let fundamental = null;
  if (
    g &&
    g.market_cap > 0 &&
    g.fully_diluted_valuation > 0 &&
    g.total_volume > 0
  ) {
    const ratio = g.market_cap / g.fully_diluted_valuation,
      turn = g.total_volume / g.market_cap;
    fundamental =
      ratio < 0.35 || turn < 0.005 ? -1 : ratio >= 0.75 && turn >= 0.03 ? 1 : 0;
  }
  const sweep = (a[3] < lo && p > lo ? 1 : 0) - (a[2] > hi && p < hi ? 1 : 0);
  const votes = [
    sweep,
    sg(ema(c, 20).at(-1) - ema(c, 50).at(-1)),
    r > 0.55 ? 1 : r < 0.45 ? -1 : 0,
    mac.at(-2) <= sig.at(-2) && mac.at(-1) > sig.at(-1)
      ? 1
      : mac.at(-2) >= sig.at(-2) && mac.at(-1) < sig.at(-1)
        ? -1
        : 0,
    p > hi ? 1 : p < lo ? -1 : 0,
    p < mid - 2 * dev ? 1 : p > mid + 2 * dev ? -1 : 0,
    sg(sum(delta.map((x, i) => sg(x) * b.at(i - 14)[5]))),
    sg(p - vw),
    p > Math.max(A, B) ? 1 : p < Math.min(A, B) ? -1 : 0,
    funding == null ? null : funding > 0.0005 ? -1 : funding < -0.0005 ? 1 : 0,
    fundamental,
  ];
  return { votes, atr, p };
}
function plan(data, ids) {
  const v = ids.map((i) => data.votes[i]).filter((x) => x != null),
    score = v.length ? sum(v) / v.length : 0;
  const d =
    v.length >= Math.ceil(ids.length / 2) && Math.abs(score) >= 0.4
      ? sg(score)
      : 0;
  const risk = data.atr * 1.5,
    e = data.p - d * data.atr * 0.25,
    stop = e - d * risk,
    tp = e + 2 * d * risk;
  return {
    score,
    n: v.length,
    d: risk > 0 && Math.min(stop, tp) > 0 ? d : 0,
    e,
    stop,
    tp,
  };
}
function sample(b, ids) {
  let hit = 0,
    loss = 0,
    open = 0,
    miss = 0;
  for (let i = b.length - 120; i <= b.length - 12; i += 12) {
    const { d, e, stop, tp } = plan(analyze(b.slice(0, i)), ids);
    if (!d) continue;
    let state = "miss";
    for (const x of b.slice(i, i + 12)) {
      const entered = state === "open";
      if (state === "miss" && (d > 0 ? x[3] <= e : x[2] >= e)) state = "open";
      if (state === "open") {
        if (d > 0 ? x[3] <= stop : x[2] >= stop) {
          state = "loss";
          break;
        }
        if (entered && (d > 0 ? x[2] >= tp : x[3] <= tp)) {
          state = "hit";
          break;
        }
      }
    }
    if (state === "hit") hit++;
    else if (state === "loss") loss++;
    else if (state === "open") open++;
    else miss++;
  }
  return { hit, loss, open, miss };
}
if (typeof module !== "undefined") module.exports = { analyze, plan, sample };
