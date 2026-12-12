// Exact Inferential Statistics & Sample Size Solvers (Zero Dependencies)

export const StatMath = (() => {
  const g = 7;
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7
  ];

  function lgamma(z) {
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z);
    z -= 1;
    let x = p[0];
    for (let i = 1; i < g + 2; i++) x += p[i] / (z + i);
    const t = z + g + 0.5;
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
  }

  function gammaincP(a, x) {
    if (x <= 0) return 0;
    if (x < a + 1) {
      let ap = a, term = 1 / a, sum = term;
      for (let i = 0; i < 300; i++) {
        ap += 1;
        term *= x / ap;
        sum += term;
        if (Math.abs(term) < Math.abs(sum) * 1e-14) break;
      }
      return Math.min(1, Math.max(0, sum * Math.exp(-x + a * Math.log(x) - lgamma(a))));
    }
    return 1 - gammaincQ(a, x);
  }

  function gammaincQ(a, x) {
    if (x <= 0) return 1;
    if (x < a + 1) return 1 - gammaincP(a, x);
    const fpmin = 1e-300;
    let b = x + 1 - a, c = 1 / fpmin, d = 1 / b, h = d;
    for (let i = 1; i < 300; i++) {
      const an = -i * (i - a);
      b += 2;
      d = an * d + b; if (Math.abs(d) < fpmin) d = fpmin;
      c = b + an / c; if (Math.abs(c) < fpmin) c = fpmin;
      d = 1 / d;
      const delta = d * c;
      h *= delta;
      if (Math.abs(delta - 1) < 1e-14) break;
    }
    return Math.min(1, Math.max(0, Math.exp(-x + a * Math.log(x) - lgamma(a)) * h));
  }

  function betacf(a, b, x) {
    const fpmin = 1e-300;
    const qab = a + b, qap = a + 1, qam = a - 1;
    let c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < fpmin) d = fpmin;
    d = 1 / d;
    let h = d;
    for (let m = 1; m < 300; m++) {
      const m2 = 2 * m;
      let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < fpmin) d = fpmin;
      c = 1 + aa / c; if (Math.abs(c) < fpmin) c = fpmin;
      d = 1 / d;
      h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < fpmin) d = fpmin;
      c = 1 + aa / c; if (Math.abs(c) < fpmin) c = fpmin;
      d = 1 / d;
      const delta = d * c;
      h *= delta;
      if (Math.abs(delta - 1) < 1e-14) break;
    }
    return h;
  }

  function betainc(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return bt * betacf(a, b, x) / a;
    return 1 - bt * betacf(b, a, 1 - x) / b;
  }

  function erf(x) {
    const sign = x < 0 ? -1 : 1;
    x = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * x);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
    return sign * y;
  }

  function normCdf(z) { return 0.5 * (1 + erf(z / Math.SQRT2)); }
  function normPdf(z) { return Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI); }

  function chi2Cdf(x, df) { return gammaincP(df / 2, x / 2); }
  function chi2Ppf(p, df) {
    let lo = 0, hi = Math.max(df * 10, 50);
    while (chi2Cdf(hi, df) < p) hi *= 2;
    for (let i = 0; i < 90; i++) {
      const mid = 0.5 * (lo + hi);
      if (chi2Cdf(mid, df) < p) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  function fCdf(x, d1, d2) {
    if (x <= 0) return 0;
    return betainc(d1 / 2, d2 / 2, (d1 * x) / (d1 * x + d2));
  }
  function fPpf(p, d1, d2) {
    let lo = 0, hi = 10;
    while (fCdf(hi, d1, d2) < p) hi *= 2;
    for (let i = 0; i < 90; i++) {
      const mid = 0.5 * (lo + hi);
      if (fCdf(mid, d1, d2) < p) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  function tCdf(t, df) {
    const x = df / (df + t * t);
    const ib = betainc(df / 2, 0.5, x);
    return t >= 0 ? 1 - 0.5 * ib : 0.5 * ib;
  }
  function tPpf(p, df) {
    if (p === 0.5) return 0;
    if (p < 0.5) return -tPpf(1 - p, df);
    let lo = 0, hi = 10;
    while (tCdf(hi, df) < p) hi *= 2;
    for (let i = 0; i < 90; i++) {
      const mid = 0.5 * (lo + hi);
      if (tCdf(mid, df) < p) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  function sdCiBounds(s, df, alpha = 0.05) {
    const lo = s * Math.sqrt(df / chi2Ppf(1 - alpha / 2, df));
    const hi = s * Math.sqrt(df / chi2Ppf(alpha / 2, df));
    return { lo, hi };
  }

  function grubbsCrit(n, alpha = 0.05) {
    if (n < 3) return Infinity;
    const t = tPpf(1 - alpha / (2 * n), n - 2);
    return ((n - 1) / Math.sqrt(n)) * Math.sqrt((t * t) / (n - 2 + t * t));
  }

  // Exact non-central bivariate normal hit probability inside circle of radius R
  function hitProbCircle(R, sx, sy, dx = 0, dy = 0, steps = 160) {
    if (R <= 0) return 0;
    sx = Math.max(sx, 1e-6);
    sy = Math.max(sy, 1e-6);
    const n = steps % 2 === 0 ? steps : steps + 1;
    const a = -Math.PI / 2, b = Math.PI / 2;
    const h = (b - a) / n;
    let total = 0;
    for (let i = 0; i <= n; i++) {
      const th = a + i * h;
      const c = Math.cos(th);
      const x = R * Math.sin(th);
      const ymax = R * c;
      const px = normPdf((x - dx) / sx) / sx;
      const py = normCdf((ymax - dy) / sy) - normCdf((-ymax - dy) / sy);
      const w = (i === 0 || i === n) ? 1 : (i % 2 === 1 ? 4 : 2);
      total += w * px * py * R * c;
    }
    return Math.min(1, Math.max(0, total * h / 3));
  }

  // Exact Gamma unbiasing constant c(df) = sqrt(2/df) * Gamma((df+1)/2) / Gamma(df/2)
  function unbiasC(df) {
    if (df <= 0) return 1;
    return Math.sqrt(2 / df) * Math.exp(lgamma((df + 1) / 2) - lgamma(df / 2));
  }

  return { lgamma, normCdf, normPdf, chi2Cdf, chi2Ppf, fCdf, fPpf, tCdf, tPpf, sdCiBounds, grubbsCrit, hitProbCircle, unbiasC };
})();

export const SampleSize = (() => {
  function fTestPower(n, ratio, alpha, tails, is2D) {
    const df = is2D ? 2 * (n - 1) : (n - 1);
    const fCrit = StatMath.fPpf(1 - alpha / tails, df, df);
    const pUpper = 1 - StatMath.fCdf(fCrit / (ratio * ratio), df, df);
    const pLower = tails === 2 ? StatMath.fCdf(1 / (fCrit * ratio * ratio), df, df) : 0;
    return Math.min(1, pUpper + pLower);
  }

  function solveFTestN(ratio, alpha, targetPower, tails, is2D) {
    if (ratio <= 1.001) return { n: 500, capped: true, power: 0 };
    if (fTestPower(500, ratio, alpha, tails, is2D) < targetPower) {
      return { n: 500, capped: true, power: fTestPower(500, ratio, alpha, tails, is2D) };
    }
    let lo = 3, hi = 500;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (fTestPower(mid, ratio, alpha, tails, is2D) >= targetPower) hi = mid;
      else lo = mid + 1;
    }
    return { n: lo, capped: false, power: fTestPower(lo, ratio, alpha, tails, is2D) };
  }

  function tTestPower(n, d, alpha, tails, design) {
    const df = design === 'base30' ? (n + 30 - 2) : (2 * n - 2);
    const seFactor = design === 'base30' ? Math.sqrt(1 / n + 1 / 30) : Math.sqrt(2 / n);
    const ncp = d / seFactor;
    const tc = StatMath.tPpf(1 - alpha / tails, df);
    const zUpper = (tc * (1 - 1 / (4 * df)) - ncp) / Math.sqrt(1 + (tc * tc) / (2 * df));
    let pwr = 1 - StatMath.normCdf(zUpper);
    if (tails === 2) {
      const zLower = (-tc * (1 - 1 / (4 * df)) - ncp) / Math.sqrt(1 + (tc * tc) / (2 * df));
      pwr += StatMath.normCdf(zLower);
    }
    return Math.min(1, Math.max(0, pwr));
  }

  function solveTTestN(dV, sdV, alpha, targetPower, tails, design) {
    const d = Math.abs(dV) / Math.max(sdV, 1e-6);
    if (d <= 0.01) return { n: 500, capped: true, power: 0 };
    if (tTestPower(500, d, alpha, tails, design) < targetPower) {
      return { n: 500, capped: true, power: tTestPower(500, d, alpha, tails, design) };
    }
    let lo = 3, hi = 500;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (tTestPower(mid, d, alpha, tails, design) >= targetPower) hi = mid;
      else lo = mid + 1;
    }
    return { n: lo, capped: false, power: tTestPower(lo, d, alpha, tails, design) };
  }

  function solveCiWidthN(marginPct, alpha, is2D) {
    const targetMult = 1 + marginPct / 100;
    const upperMult = n => {
      const df = is2D ? 2 * (n - 1) : (n - 1);
      return Math.sqrt(df / StatMath.chi2Ppf(alpha / 2, df));
    };
    if (upperMult(500) > targetMult) {
      return { n: 500, capped: true, ci: StatMath.sdCiBounds(1, is2D ? 998 : 499, alpha) };
    }
    let lo = 3, hi = 500;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (upperMult(mid) <= targetMult) hi = mid;
      else lo = mid + 1;
    }
    const df = is2D ? 2 * (lo - 1) : (lo - 1);
    return { n: lo, capped: false, ci: StatMath.sdCiBounds(1, df, alpha) };
  }

  return { fTestPower, solveFTestN, tTestPower, solveTTestN, solveCiWidthN };
})();

export function parseVelocities(str) {
  const lines = str.trim().split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length === 0) return [];
  const sep = lines[0].includes('\t') ? '\t' : (lines[0].includes(',') ? ',' : null);
  if (sep && lines.length >= 2) {
    const headers = lines[0].split(sep).map(h => h.trim().toLowerCase());
    const velCol = headers.findIndex(h => /vel|fps|speed|mv/.test(h));
    if (velCol >= 0) {
      const out = [];
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(sep);
        const v = parseFloat(cols[velCol]);
        if (Number.isFinite(v)) out.push(v);
      }
      if (out.length > 0) return out;
    }
    const twoCol = lines.map(l => l.split(sep).map(x => parseFloat(x.trim())));
    if (twoCol.every(r => r.length >= 2 && Number.isFinite(r[0]) && Number.isFinite(r[1])) &&
        twoCol.every((r, idx) => r[0] === idx + 1 && r[1] > 500)) {
      return twoCol.map(r => r[1]);
    }
  }
  return str.split(/[\s,;]+/).map(Number).filter(v => Number.isFinite(v));
}
