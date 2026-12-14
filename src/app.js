import { StatMath, SampleSize, parseVelocities } from './math.js';
import { Ballistics } from './ballistics.js';
import { BASE_POWDERS, CARTRIDGES, STARTER_POWDER_IDS, rankPowders } from './powders.js';

// =========================================================================
// STORAGE KEYS & STATE
// =========================================================================
const KEYS = {
  OWNED: 'rsl_owned_powders_v1',
  CUSTOM: 'rsl_custom_powders_v1',
  LOGBOOK: 'rsl_load_logbook_v1',
  THEME: 'rsl_theme_v1'
};

let customPowders = [];
let ownedIds = new Set(STARTER_POWDER_IDS);
let logbook = [];
let pwMode = 'all';
let lastTargetSummary = { sigMoa: 0.30, cbDx: 0.05, cbDy: 0.20 };
let lastSolved2DN = 15;
let lastRcbdText = '';
let deferredInstallPrompt = null;

function loadStorage() {
  try {
    const c = JSON.parse(localStorage.getItem(KEYS.CUSTOM) || '[]');
    if (Array.isArray(c)) customPowders = c;
    const o = JSON.parse(localStorage.getItem(KEYS.OWNED) || 'null');
    if (Array.isArray(o)) ownedIds = new Set(o);
    const l = JSON.parse(localStorage.getItem(KEYS.LOGBOOK) || '[]');
    if (Array.isArray(l)) logbook = l;
  } catch (_) {}
}

function saveStorage() {
  try {
    localStorage.setItem(KEYS.OWNED, JSON.stringify([...ownedIds]));
    localStorage.setItem(KEYS.CUSTOM, JSON.stringify(customPowders));
    localStorage.setItem(KEYS.LOGBOOK, JSON.stringify(logbook));
  } catch (_) {}
}

function allPowders() {
  return [...BASE_POWDERS, ...customPowders].sort((a, b) => a.idx - b.idx);
}

// =========================================================================
// THEME & UI HELPERS
// =========================================================================
const THEMES = ['dark', 'light', 'sun'];
const THEME_LABELS = { dark: 'Theme: Dark', light: 'Theme: Light', sun: 'Theme: Sun HC' };

function applyTheme(theme) {
  const t = THEMES.includes(theme) ? theme : 'dark';
  document.documentElement.setAttribute('data-theme', t);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t === 'dark' ? '#0f172a' : '#ffffff');
  const btn = document.getElementById('btn-theme');
  if (btn) btn.textContent = THEME_LABELS[t];
  try { localStorage.setItem(KEYS.THEME, t); } catch (_) {}
  try { window.AndroidBridge?.onThemeChanged?.(t); } catch (_) {}
  redrawAll();
}

function getColors() {
  const s = getComputedStyle(document.documentElement);
  const g = (v, fb) => (s.getPropertyValue(v).trim() || fb);
  return {
    bg: g('--surface-alt', '#0b1220'),
    border: g('--border', '#334155'),
    fg: g('--fg', '#f1f5f9'),
    muted: g('--muted', '#94a3b8'),
    primary: g('--primary', '#38bdf8'),
    success: g('--success', '#22c55e'),
    warning: g('--warning', '#f59e0b'),
    error: g('--error', '#ef4444'),
    c1: g('--c1', '#38bdf8'),
    c2: g('--c2', '#10b981'),
    c3: g('--c3', '#f59e0b'),
    c4: g('--c4', '#a855f7'),
    c5: g('--c5', '#ef4444')
  };
}

function kpiCard(label, value, sub = '') {
  return `<div class="kpi"><div class="kpi-label">${label}</div><div class="kpi-val">${value}</div>${sub ? `<div class="kpi-sub">${sub}</div>` : ''}</div>`;
}

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// =========================================================================
// TAB 1: POWDER SELECTOR
// =========================================================================
function renderCatalogGrid() {
  const q = (document.getElementById('pw-search').value || '').trim().toLowerCase();
  const list = allPowders().filter(p => !q || p.name.toLowerCase().includes(q) || p.chem.toLowerCase().includes(q));
  document.getElementById('pw-cat-count').textContent = String(ownedIds.size);
  const grid = document.getElementById('pw-catalog-grid');
  grid.innerHTML = list.map(p => `<label class="catalog-item">
    <input type="checkbox" data-pwid="${esc(p.id)}" ${ownedIds.has(p.id) ? 'checked' : ''} class="pw-cat-cb" />
    <span title="${esc(p.name)} (Idx ${p.idx})">${esc(p.name)}</span>
  </label>`).join('');
  grid.querySelectorAll('.pw-cat-cb').forEach(cb => {
    cb.addEventListener('change', e => {
      const id = e.target.dataset.pwid;
      if (e.target.checked) ownedIds.add(id); else ownedIds.delete(id);
      saveStorage();
      document.getElementById('pw-cat-count').textContent = String(ownedIds.size);
      updatePowderUI();
    });
  });
}

function updatePowderUI() {
  const cap = parseFloat(document.getElementById('pw-cap').value) || 52.5;
  const bore = parseFloat(document.getElementById('pw-bore').value) || 0.264;
  const wt = parseFloat(document.getElementById('pw-bwt').value) || 143;
  const bbl = parseFloat(document.getElementById('pw-bbl').value) || 22;
  const isMono = document.getElementById('pw-btype').value === 'mono';
  const priority = document.getElementById('pw-priority').value;
  const hideScarce = document.getElementById('pw-hide-scarce').checked;

  const { phys, ranked } = rankPowders(allPowders(), {
    cap, bore, wt, bbl, isMono, priority, hideScarce, ownedSet: ownedIds, catalogOnly: pwMode === 'catalog'
  });

  document.getElementById('pw-kpis').innerHTML = [
    kpiCard('Ideal Burn Idx', phys.idealIdx.toFixed(1), `Window ${(phys.idealIdx - 7).toFixed(0)}–${(phys.idealIdx + 7).toFixed(0)}`),
    kpiCard('Overbore Ratio', phys.overbore.toFixed(0), 'gr H₂O / in²'),
    kpiCard('Sectional Dens.', phys.sd.toFixed(3), isMono ? 'Mono (−5% vol)' : 'Lead-Core'),
    kpiCard('Pool Evaluated', `${ranked.length}`, pwMode === 'all' ? 'All Powders' : 'My Catalog')
  ].join('');

  const banner = document.getElementById('pw-verdict-banner');
  const table = document.getElementById('pw-results-table');
  if (ranked.length === 0) {
    banner.className = 'banner badge-warn';
    banner.innerHTML = '<strong>Your Powder Catalog is empty.</strong> Check powders you own on the left or switch to <strong>All Powders</strong>.';
    table.innerHTML = '';
    drawSpectrum(phys.idealIdx, []);
    return;
  }

  const top = ranked[0];
  if (top.absDiff <= 8) {
    banner.className = 'banner badge-pass';
    banner.innerHTML = `<strong>TOP RECOMMENDATION (${pwMode === 'all' ? 'All Powders' : 'Your Shelf'}): ${esc(top.name)}</strong> — Score ${top.total.toFixed(0)}/100 · Burn Idx ${top.idx} (Δ${top.diff >= 0 ? '+' : ''}${top.diff.toFixed(1)}) · ${esc(top.chem)} (${esc(top.fpsF)} fps/°F). ${esc(top.note)}`;
  } else if (top.absDiff <= 16) {
    banner.className = 'banner badge-warn';
    banner.innerHTML = `<strong>WORKABLE COMPROMISE: ${esc(top.name)}</strong> — Burn Idx ${top.idx} is ${Math.abs(top.diff).toFixed(1)} pts ${top.diff < 0 ? 'faster' : 'slower'} than ideal (${phys.idealIdx.toFixed(1)}). Check published load data.`;
  } else {
    banner.className = 'banner badge-fail';
    banner.innerHTML = `<strong>NO SAFE BURN-RATE MATCH IN YOUR CATALOG:</strong> Closest (${esc(top.name)}, Idx ${top.idx}) is ${Math.abs(top.diff).toFixed(1)} pts off ideal (${phys.idealIdx.toFixed(1)}). Switch to <strong>All Powders</strong> before loading.`;
  }

  const showRows = ranked.slice(0, 10);
  table.innerHTML = `<thead><tr>
    <th>#</th><th>Powder</th><th class="ctr">Idx (Δ)</th><th>Fit</th><th>Temp (fps/°F)</th><th class="ctr">Meter</th><th class="ctr">Avail</th><th class="num">Score</th>
  </tr></thead><tbody>` + showRows.map((p, i) => {
    const availCol = p.avail === 'High' ? 'var(--success)' : (p.avail === 'Moderate' ? 'var(--warning)' : 'var(--error)');
    const star = ownedIds.has(p.id) ? ' <span style="color:var(--primary)" title="On Shelf">★</span>' : '';
    return `<tr>
      <td class="mono muted">${i + 1}</td>
      <td><strong>${esc(p.name)}</strong>${star}<div class="muted">${esc(p.chem)} · ${esc(p.note)}</div></td>
      <td class="ctr mono">${p.idx} <span class="muted">(${p.diff >= 0 ? '+' : ''}${p.diff.toFixed(0)})</span></td>
      <td><span class="badge ${p.fitClass}">${esc(p.fitLabel)}</span></td>
      <td class="mono">${'●'.repeat(p.temp)}${'○'.repeat(5 - p.temp)} <span class="muted">${esc(p.fpsF)}</span></td>
      <td class="ctr mono">${p.meter}/5</td>
      <td class="ctr" style="color:${availCol};font-weight:600">${esc(p.avail)}</td>
      <td class="num"><strong>${p.total.toFixed(0)}</strong></td>
    </tr>`;
  }).join('') + '</tbody>';

  drawSpectrum(phys.idealIdx, showRows.slice(0, 6));
}

function drawSpectrum(idealIdx, topList) {
  const cv = document.getElementById('pw-canvas');
  const ctx = cv.getContext('2d');
  const C = getColors();
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

  const pad = { l: 32, r: 32, t: 24, b: 30 };
  const pw = W - pad.l - pad.r;
  const xOf = idx => pad.l + ((Math.max(80, Math.min(176, idx)) - 80) / 96) * pw;

  ctx.fillStyle = C.warning + '22';
  ctx.fillRect(xOf(idealIdx - 14), pad.t, xOf(idealIdx + 14) - xOf(idealIdx - 14), H - pad.t - pad.b);
  ctx.fillStyle = C.success + '30';
  ctx.fillRect(xOf(idealIdx - 7), pad.t, xOf(idealIdx + 7) - xOf(idealIdx - 7), H - pad.t - pad.b);

  const midY = pad.t + (H - pad.t - pad.b) * 0.58;
  ctx.strokeStyle = C.border; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(pad.l, midY); ctx.lineTo(W - pad.r, midY); ctx.stroke();

  const xId = xOf(idealIdx);
  ctx.strokeStyle = C.success; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
  ctx.beginPath(); ctx.moveTo(xId, pad.t); ctx.lineTo(xId, H - pad.b); ctx.stroke();
  ctx.setLineDash([]);

  topList.forEach((p, idx) => {
    const x = xOf(p.idx);
    const y = midY + (idx % 2 === 0 ? -16 : 16);
    ctx.beginPath(); ctx.arc(x, midY, idx === 0 ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = p.absDiff <= 8 ? C.primary : (p.absDiff <= 16 ? C.warning : C.error);
    ctx.fill();
    if (idx < 4) {
      ctx.font = '12px sans-serif'; ctx.fillStyle = C.fg; ctx.textAlign = 'center';
      const shortName = p.name.replace(/^(Hodgdon|Vihtavuori|Winchester|Alliant|Ramshot|IMR)\s+/i, '');
      ctx.fillText(shortName, x, y + (idx % 2 === 0 ? -4 : 11));
    }
  });

  ctx.font = '12px sans-serif';
  ctx.fillStyle = C.muted; ctx.textAlign = 'left'; ctx.fillText('← Faster (85: H322)', pad.l, H - 8);
  ctx.fillStyle = C.success; ctx.textAlign = 'center'; ctx.fillText(`Ideal Target: ${idealIdx.toFixed(1)}`, xId, 15);
  ctx.fillStyle = C.muted; ctx.textAlign = 'right'; ctx.fillText('Slower (174: US869) →', W - pad.r, H - 8);
}

// =========================================================================
// TAB 2: VELOCITY & PHASE 1 LADDER
// =========================================================================
const VEL_PRESETS = {
  p30: "2861, 2854, 2869, 2858, 2863, 2849, 2871, 2860, 2855, 2866\n2862, 2850, 2873, 2859, 2865, 2852, 2868, 2861, 2857, 2864\n2853, 2867, 2858, 2860, 2870, 2856, 2862, 2848, 2865, 2861",
  p10: "2858, 2867, 2849, 2872, 2861, 2855, 2864, 2853, 2870, 2860",
  p5:  "2860, 2865, 2856, 2863, 2859"
};

const LADDER_PRESET = `40.5, 2718\n41.0, 2742\n41.5, 2758\n42.0, 2785\n42.5, 2801\n43.0, 2826\n43.5, 2851\n44.0, 2874\n44.5, 2899\n45.0, 2931`;

function updateVelocity() {
  const vals = parseVelocities(document.getElementById('vel-input').value);
  const specSd = parseFloat(document.getElementById('vel-spec-sd').value) || 12;
  const specUcl = parseFloat(document.getElementById('vel-spec-ucl').value) || 18;
  const metricsEl = document.getElementById('vel-metrics');
  const grubbsEl = document.getElementById('vel-grubbs');
  const gateEl = document.getElementById('vel-gate-box');

  if (vals.length < 3) {
    metricsEl.innerHTML = kpiCard('Shots', vals.length, 'Need ≥ 3 shots');
    grubbsEl.textContent = 'Enter at least 3 chronograph readings.';
    gateEl.className = 'banner badge-warn';
    gateEl.textContent = 'Waiting for at least 3 velocity readings.';
    return;
  }

  const n = vals.length;
  const mean = vals.reduce((a, b) => a + b, 0) / n;
  const ss = vals.reduce((a, b) => a + (b - mean) ** 2, 0);
  const sd = Math.sqrt(ss / (n - 1));
  const es = Math.max(...vals) - Math.min(...vals);
  const ci = StatMath.sdCiBounds(sd, n - 1, 0.05);
  const meanErr = StatMath.tPpf(0.975, n - 1) * sd / Math.sqrt(n);

  metricsEl.innerHTML = [
    kpiCard('Mean MV', `${mean.toFixed(1)} fps`, `±${meanErr.toFixed(1)} (95% CI)`),
    kpiCard('Sample SD', `${sd.toFixed(1)} fps`, `n = ${n} (df=${n - 1})`),
    kpiCard('SD 95% CI', `[${ci.lo.toFixed(1)}, ${ci.hi.toFixed(1)}]`, `Span ${(ci.hi / Math.max(ci.lo, 0.01)).toFixed(2)}×`),
    kpiCard('Extreme Spread', `${es.toFixed(0)} fps`, `${Math.min(...vals).toFixed(0)}–${Math.max(...vals).toFixed(0)}`)
  ].join('');

  let maxDev = 0, maxIdx = 0, m3 = 0, m4 = 0;
  vals.forEach((v, i) => {
    const dev = v - mean;
    if (Math.abs(dev) > maxDev) { maxDev = Math.abs(dev); maxIdx = i; }
    if (sd > 0) { const z = dev / sd; m3 += z ** 3; m4 += z ** 4; }
  });
  const G = sd > 0 ? maxDev / sd : 0;
  const Gcrit = StatMath.grubbsCrit(n, 0.05);
  const isOutlier = G > Gcrit;
  const skew = n >= 4 ? (n / ((n - 1) * (n - 2))) * m3 : 0;
  const exKurt = n >= 5 ? ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * m4 - (3 * (n - 1) * (n - 1)) / ((n - 2) * (n - 3)) : 0;
  const nonNormal = n >= 8 && (Math.abs(skew) > 1.0 || exKurt > 1.5);
  const normNote = n >= 5
    ? `<div class="muted mono" style="margin-top:4px;">Shape Audit: Skew ${skew >= 0 ? '+' : ''}${skew.toFixed(2)}, Ex. Kurtosis ${exKurt >= 0 ? '+' : ''}${exKurt.toFixed(2)} ${nonNormal ? '<span style="color:var(--warning);font-weight:700">⚠ Non-normal / heavy tails</span>' : '(Normal-consistent)'}</div>`
    : '';

  grubbsEl.innerHTML = (isOutlier
    ? `<span style="color:var(--error);font-weight:700">Grubbs Outlier (p &lt; 0.05):</span> Shot #${maxIdx + 1} (${vals[maxIdx]} fps, G = ${G.toFixed(2)} &gt; ${Gcrit.toFixed(2)}). Audit tactile seating, annealing, or primer.`
    : `<span style="color:var(--success);font-weight:700">Grubbs Outlier Clear:</span> Max dev Shot #${maxIdx + 1} (${vals[maxIdx]} fps, G = ${G.toFixed(2)} ≤ ${Gcrit.toFixed(2)}).`) + normNote;

  if (n < 10) {
    gateEl.className = 'banner badge-warn';
    gateEl.innerHTML = `<strong>SMALL-SAMPLE WARNING (n = ${n}):</strong> True SD could easily be <strong>${ci.hi.toFixed(1)} fps</strong> (95% UCL). Collect ≥ 10 shots to screen or 30 to validate.`;
  } else if (sd <= specSd && ci.hi <= specUcl) {
    gateEl.className = 'banner badge-pass';
    gateEl.innerHTML = `<strong>PASS (GREEN):</strong> Observed SD (${sd.toFixed(1)} ≤ ${specSd}) and 95% UCL (${ci.hi.toFixed(1)} ≤ ${specUcl}) meet spec.`;
  } else if (ci.lo > specSd) {
    gateEl.className = 'banner badge-fail';
    gateEl.innerHTML = `<strong>ABORT / REWORK (RED):</strong> 95% LCL (${ci.lo.toFixed(1)} fps) already exceeds ${specSd} fps spec.`;
  } else {
    gateEl.className = 'banner badge-warn';
    gateEl.innerHTML = `<strong>MARGINAL (YELLOW):</strong> 95% CI [${ci.lo.toFixed(1)}, ${ci.hi.toFixed(1)}] overlaps spec (${specSd} / UCL ${specUcl}).`;
  }

  drawVelocityChart(vals, mean, sd, isOutlier ? maxIdx : -1);
}

function drawVelocityChart(vals, mean, sd, outlierIdx) {
  const cv = document.getElementById('vel-canvas');
  const ctx = cv.getContext('2d');
  const C = getColors();
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

  const pad = { l: 54, r: 20, t: 22, b: 34 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const minV = Math.min(...vals, mean - 2.6 * sd) - 2;
  const maxV = Math.max(...vals, mean + 2.6 * sd) + 2;
  const yOf = v => pad.t + ph * (1 - (v - minV) / Math.max(maxV - minV, 1));
  const xOf = i => pad.l + (vals.length === 1 ? pw / 2 : (i / (vals.length - 1)) * pw);

  ctx.fillStyle = C.c1 + '22';
  ctx.fillRect(pad.l, yOf(mean + 2 * sd), pw, yOf(mean - 2 * sd) - yOf(mean + 2 * sd));

  ctx.strokeStyle = C.border; ctx.lineWidth = 1; ctx.setLineDash([4, 4]);
  [mean + 2 * sd, mean - 2 * sd].forEach(yv => {
    ctx.beginPath(); ctx.moveTo(pad.l, yOf(yv)); ctx.lineTo(W - pad.r, yOf(yv)); ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.strokeStyle = C.c1; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(pad.l, yOf(mean)); ctx.lineTo(W - pad.r, yOf(mean)); ctx.stroke();

  ctx.fillStyle = C.muted; ctx.font = '12px sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(maxV.toFixed(0), pad.l - 6, pad.t + 10);
  ctx.fillText(mean.toFixed(0), pad.l - 6, yOf(mean) + 4);
  ctx.fillText(minV.toFixed(0), pad.l - 6, H - pad.b);
  ctx.textAlign = 'center';
  ctx.fillText('Shot Sequence (SPC Run Chart — ±2σ Control Band)', pad.l + pw / 2, H - 8);

  ctx.strokeStyle = C.fg + '77'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  vals.forEach((v, i) => { const x = xOf(i), y = yOf(v); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.stroke();

  vals.forEach((v, i) => {
    ctx.beginPath(); ctx.arc(xOf(i), yOf(v), i === outlierIdx ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fillStyle = i === outlierIdx ? C.error : C.primary; ctx.fill();
  });
}

function updateLadder() {
  const lines = document.getElementById('ladder-input').value.trim().split(/\n+/);
  const pts = [];
  for (const line of lines) {
    const parts = line.split(/[\s,;]+/).map(Number).filter(Number.isFinite);
    if (parts.length >= 2) pts.push({ w: parts[0], v: parts[1] });
  }
  const marginPct = parseFloat(document.getElementById('ladder-margin').value) || 2.5;
  const statsEl = document.getElementById('ladder-stats');
  if (pts.length < 3) { statsEl.innerHTML = kpiCard('Points', pts.length, 'Need ≥ 3 steps'); return; }
  pts.sort((a, b) => a.w - b.w);
  const n = pts.length;
  const mw = pts.reduce((s, p) => s + p.w, 0) / n;
  const mv = pts.reduce((s, p) => s + p.v, 0) / n;
  let sww = 0, swv = 0, svv = 0;
  pts.forEach(p => { sww += (p.w - mw) ** 2; swv += (p.w - mw) * (p.v - mv); svv += (p.v - mv) ** 2; });
  const slope = sww > 0 ? swv / sww : 0;
  const intercept = mv - slope * mw;
  const r2 = (sww > 0 && svv > 0) ? (swv * swv) / (sww * svv) : 0;
  const resSd = Math.sqrt(pts.reduce((s, p) => s + (p.v - (intercept + slope * p.w)) ** 2, 0) / Math.max(1, n - 2));
  const maxW = pts[n - 1].w;
  const safeCeil = maxW * (1 - marginPct / 100);
  const safeVel = intercept + slope * safeCeil;

  statsEl.innerHTML = [
    kpiCard('Slope (β₁)', `${slope.toFixed(1)} fps/gr`, `R² = ${r2.toFixed(4)}`),
    kpiCard('Residual SD', `${resSd.toFixed(1)} fps`, 'Noise vs line'),
    kpiCard(`Safe Max (−${marginPct}%)`, `${safeCeil.toFixed(2)} gr`, `Top: ${maxW.toFixed(1)} gr`),
    kpiCard('Est. Safe MV', `${safeVel.toFixed(0)} fps`, 'At ceiling')
  ].join('');

  const cv = document.getElementById('ladder-canvas');
  const ctx = cv.getContext('2d');
  const C = getColors();
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

  const pad = { l: 56, r: 24, t: 22, b: 34 };
  const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const minW = pts[0].w - 0.3, maxWp = maxW + 0.3;
  const minV = Math.min(...pts.map(p => p.v)) - 15, maxV = Math.max(...pts.map(p => p.v)) + 15;
  const xOf = w => pad.l + ((w - minW) / (maxWp - minW)) * pw;
  const yOf = v => pad.t + ph * (1 - (v - minV) / (maxV - minV));

  const xSafe = xOf(safeCeil);
  ctx.fillStyle = C.success + '22';
  ctx.fillRect(pad.l, pad.t, Math.max(0, xSafe - pad.l), ph);
  ctx.strokeStyle = C.success; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.moveTo(xSafe, pad.t); ctx.lineTo(xSafe, H - pad.b); ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = C.c1; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(xOf(pts[0].w), yOf(intercept + slope * pts[0].w)); ctx.lineTo(xOf(maxW), yOf(intercept + slope * maxW)); ctx.stroke();

  pts.forEach(p => {
    const resid = Math.abs(p.v - (intercept + slope * p.w));
    ctx.beginPath(); ctx.arc(xOf(p.w), yOf(p.v), 4.5, 0, Math.PI * 2);
    ctx.fillStyle = resid > 2 * resSd ? C.warning : C.primary; ctx.fill();
  });

  ctx.fillStyle = C.muted; ctx.font = '12px sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(maxV.toFixed(0), pad.l - 6, pad.t + 10);
  ctx.fillText(minV.toFixed(0), pad.l - 6, H - pad.b);
  ctx.textAlign = 'center';
  ctx.fillText(`Charge Weight (gr)  |  Green Zone ≤ Safe Ceiling (${safeCeil.toFixed(2)} gr)`, pad.l + pw / 2, H - 8);
}

// =========================================================================
// TAB 3: 2D TARGET, UNBIASED DISPERSION, SATTERTHWAITE & HOTELLING T²
// =========================================================================
const TGT_PRESETS = {
  p30: `-0.18, 0.34, 1, CB\n0.12, -0.08, 1, WB\n-0.22, 0.14, 1, WB\n-0.05, 0.42, 2, CB\n0.28, -0.15, 2, WB\n0.04, 0.08, 2, WB\n-0.31, 0.19, 3, CB\n-0.08, -0.24, 3, WB\n0.19, 0.11, 3, WB\n0.09, 0.28, 4, CB\n-0.16, -0.05, 4, WB\n0.31, 0.21, 4, WB\n-0.12, 0.12, 5, CB\n0.05, -0.32, 5, WB\n-0.25, -0.09, 5, WB\n-0.24, 0.38, 6, CB\n0.14, 0.02, 6, WB\n0.22, -0.18, 6, WB\n0.02, 0.25, 7, CB\n-0.29, 0.09, 7, WB\n0.11, -0.12, 7, WB\n-0.19, 0.46, 8, CB\n0.25, 0.15, 8, WB\n-0.04, -0.22, 8, WB\n-0.08, 0.18, 9, CB\n-0.15, -0.19, 9, WB\n0.33, 0.04, 9, WB\n-0.21, 0.31, 10, CB\n0.09, -0.04, 10, WB\n-0.11, 0.22, 10, WB`,
  p10: `-0.14, 0.22, 1, CB\n0.18, -0.11, 1, WB\n-0.08, -0.26, 1, WB\n0.25, 0.15, 2, CB\n-0.29, 0.04, 2, WB\n0.07, -0.18, 2, WB\n-0.12, 0.31, 3, CB\n0.21, -0.05, 3, WB\n-0.03, 0.12, 3, WB\n0.15, -0.24, 3, WB`,
  drift: `-0.35, -0.25, 1, CB\n-0.22, -0.18, 1, WB\n-0.41, -0.30, 1, WB\n0.02, 0.05, 2, CB\n0.12, -0.06, 2, WB\n-0.08, 0.14, 2, WB\n0.42, 0.38, 3, CB\n0.31, 0.49, 3, WB\n0.52, 0.32, 3, WB\n0.38, 0.45, 4, CB\n0.48, 0.36, 4, WB\n0.29, 0.51, 4, WB`
};

function updateTarget() {
  const raw = document.getElementById('tgt-input').value.trim().split(/\n+/);
  const units = document.getElementById('tgt-units').value;
  const distYds = parseFloat(document.getElementById('tgt-dist').value) || 100;
  const specMr = parseFloat(document.getElementById('tgt-spec-mr').value) || 0.40;
  const inPerMoa = 1.04719755 * (distYds / 100);
  const toMoa = v => (units === 'in' ? v / inPerMoa : v);

  const shots = [];
  for (const line of raw) {
    const parts = line.split(/[,;\t]+|\s+/).filter(Boolean);
    if (parts.length < 2) continue;
    const x = parseFloat(parts[0]), y = parseFloat(parts[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    shots.push({ x: toMoa(x), y: toMoa(y), grp: parts[2] || '1', tag: (parts[3] || 'WB').toUpperCase() });
  }

  const metricsEl = document.getElementById('tgt-metrics');
  const diagEl = document.getElementById('tgt-diagnostics');
  const gateEl = document.getElementById('tgt-gate-box');
  if (shots.length < 3) { metricsEl.innerHTML = kpiCard('Shots', shots.length, 'Need ≥ 3'); return; }

  const n = shots.length;
  const mx = shots.reduce((s, p) => s + p.x, 0) / n;
  const my = shots.reduce((s, p) => s + p.y, 0) / n;
  const ssX = shots.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const ssY = shots.reduce((s, p) => s + (p.y - my) ** 2, 0);
  const varX = ssX / (n - 1), varY = ssY / (n - 1);
  const sx = Math.sqrt(varX), sy = Math.sqrt(varY);
  const ssTotal = ssX + ssY;
  const ssPoa = shots.reduce((s, p) => s + p.x ** 2 + p.y ** 2, 0);

  const dfEff = (varX + varY > 1e-12) ? (n - 1) * ((varX + varY) ** 2) / (varX * varX + varY * varY) : 2 * (n - 1);
  const sigRaw = Math.sqrt(ssTotal / (2 * (n - 1)));
  const sigTotal = sigRaw / StatMath.unbiasC(dfEff);
  const sigPoa = Math.sqrt(ssPoa / (2 * n));
  const empMr = (shots.reduce((s, p) => s + Math.hypot(p.x - mx, p.y - my), 0) / n) * Math.sqrt(n / (n - 1));
  const rayMr = sigTotal * Math.sqrt(Math.PI / 2);
  const cep50 = sigTotal * Math.sqrt(2 * Math.log(2));
  const r95 = sigTotal * Math.sqrt(2 * Math.log(20));
  const sigCi = StatMath.sdCiBounds(sigRaw, dfEff, 0.05);
  const mrCi = { lo: sigCi.lo * Math.sqrt(Math.PI / 2), hi: sigCi.hi * Math.sqrt(Math.PI / 2) };

  let es = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) es = Math.max(es, Math.hypot(shots[i].x - shots[j].x, shots[i].y - shots[j].y));

  metricsEl.innerHTML = [
    kpiCard('Unbiased σ', `${sigTotal.toFixed(3)} MOA`, `CI [${sigCi.lo.toFixed(2)}, ${sigCi.hi.toFixed(2)}]`),
    kpiCard('Mean Radius', `${rayMr.toFixed(3)} MOA`, `Emp ${empMr.toFixed(3)} · CI [${mrCi.lo.toFixed(2)}, ${mrCi.hi.toFixed(2)}]`),
    kpiCard('R95 Radius', `${r95.toFixed(2)} MOA`, `CEP50 ${cep50.toFixed(2)} MOA`),
    kpiCard('Extreme Spread', `${es.toFixed(2)} MOA`, `n=${n} (df_eff=${dfEff.toFixed(1)})`)
  ].join('');

  // Anisotropy
  const fAniso = Math.max(varX, varY) / Math.max(Math.min(varX, varY), 1e-12);
  const pAniso = Math.min(1, 2 * (1 - StatMath.fCdf(fAniso, n - 1, n - 1)));
  const anisoHtml = `<div class="${pAniso < 0.05 ? 'banner badge-warn' : 'diag-box'}">
    <strong>Axis Anisotropy (s_x vs s_y)</strong>
    <div class="mono">s_x=${sx.toFixed(3)} | s_y=${sy.toFixed(3)} | F=${fAniso.toFixed(2)}, p=${pAniso < 0.001 ? '<0.001' : pAniso.toFixed(3)}</div>
    <div>${pAniso < 0.05 ? `<strong>ELLIPTICAL (${sx > sy ? 'Horizontal Wind/Bags' : 'Vertical Vel SD/Heat'}):</strong> Satterthwaite df_eff widened CI.` : 'Circular/isotropic dispersion confirmed.'}</div>
  </div>`;

  // String Drift ANOVA
  const groups = new Map();
  shots.forEach(s => { if (!groups.has(s.grp)) groups.set(s.grp, []); groups.get(s.grp).push(s); });
  let driftHtml = '';
  const k = groups.size;
  if (k >= 2 && n > k) {
    let ssW = 0, ssB = 0;
    groups.forEach(arr => {
      const gx = arr.reduce((a, b) => a + b.x, 0) / arr.length;
      const gy = arr.reduce((a, b) => a + b.y, 0) / arr.length;
      arr.forEach(p => { ssW += (p.x - gx) ** 2 + (p.y - gy) ** 2; });
      ssB += arr.length * ((gx - mx) ** 2 + (gy - my) ** 2);
    });
    const dfW = 2 * (n - k), dfB = 2 * (k - 1);
    const sigW = Math.sqrt(ssW / dfW);
    const F = (ssB / dfB) / Math.max(ssW / dfW, 1e-12);
    const pD = 1 - StatMath.fCdf(F, dfB, dfW);
    driftHtml = `<div class="${pD < 0.05 ? 'banner badge-fail' : 'diag-box'}">
      <strong>Zero Drift ANOVA (${k} strings)</strong>
      <div class="mono">σ_within=${sigW.toFixed(3)} | σ_POA=${sigPoa.toFixed(3)} | p=${pD < 0.001 ? '<0.001' : pD.toFixed(3)}</div>
      <div>${pD < 0.05 ? '<strong>DRIFT DETECTED:</strong> Check mounts, bedding, parallax, or heat.' : 'Stable zero across strings.'}</div>
    </div>`;
  }

  // Cold-Bore Hotelling T²
  const cb = shots.filter(s => s.tag.startsWith('CB'));
  const wb = shots.filter(s => !s.tag.startsWith('CB'));
  let cbHtml = '', cbCenter = null;
  if (cb.length >= 3 && wb.length >= 3) {
    const n1 = cb.length, n2 = wb.length;
    const m1x = cb.reduce((a, b) => a + b.x, 0) / n1, m1y = cb.reduce((a, b) => a + b.y, 0) / n1;
    const m2x = wb.reduce((a, b) => a + b.x, 0) / n2, m2y = wb.reduce((a, b) => a + b.y, 0) / n2;
    cbCenter = { x: m1x, y: m1y };
    const dx = m1x - m2x, dy = m1y - m2y;
    let sxx = 0, syy = 0, sxy = 0;
    cb.forEach(p => { sxx += (p.x - m1x) ** 2; syy += (p.y - m1y) ** 2; sxy += (p.x - m1x) * (p.y - m1y); });
    wb.forEach(p => { sxx += (p.x - m2x) ** 2; syy += (p.y - m2y) ** 2; sxy += (p.x - m2x) * (p.y - m2y); });
    const dfP = n1 + n2 - 2; sxx /= dfP; syy /= dfP; sxy /= dfP;
    const det = Math.max(sxx * syy - sxy * sxy, 1e-12);
    const T2 = ((n1 * n2) / (n1 + n2)) * (dx * dx * (syy / det) - 2 * dx * dy * (sxy / det) + dy * dy * (sxx / det));
    const Fh = ((n1 + n2 - 3) / (2 * (n1 + n2 - 2))) * T2;
    const pCb = 1 - StatMath.fCdf(Fh, 2, n1 + n2 - 3);
    lastTargetSummary = { sigMoa: Number(sigTotal.toFixed(3)), cbDx: Number(dx.toFixed(2)), cbDy: Number(dy.toFixed(2)) };
    cbHtml = `<div class="${pCb < 0.05 ? 'banner badge-warn' : 'diag-box'}">
      <strong>Cold-Bore Shift (Hotelling T²)</strong>
      <div class="mono">ΔX=${dx >= 0 ? '+' : ''}${dx.toFixed(2)}, ΔY=${dy >= 0 ? '+' : ''}${dy.toFixed(2)} | r=${Math.hypot(dx, dy).toFixed(2)} MOA (p=${pCb < 0.001 ? '<0.001' : pCb.toFixed(3)})</div>
      <div>${pCb < 0.05 ? '<strong>SIGNIFICANT CB SHIFT:</strong> Zero to Cold-Bore centroid &amp; hunt fouled.' : 'No significant CB shift at α = 0.05.'}</div>
    </div>`;
  } else {
    lastTargetSummary = { sigMoa: Number(sigTotal.toFixed(3)), cbDx: Number(mx.toFixed(2)), cbDy: Number(my.toFixed(2)) };
  }

  const zeroBox = `<div class="diag-box"><strong>Scope Zero Correction</strong><div class="mono">Wind: ${mx > 0 ? 'L' : 'R'} ${Math.abs(mx).toFixed(2)} MOA | Elev: ${my > 0 ? 'D' : 'U'} ${Math.abs(my).toFixed(2)} MOA</div></div>`;
  diagEl.innerHTML = anisoHtml + driftHtml + cbHtml + zeroBox;

  if (n < 10) {
    gateEl.className = 'banner badge-warn';
    gateEl.innerHTML = `<strong>INSUFFICIENT SAMPLE (n=${n}):</strong> MR CI [${mrCi.lo.toFixed(2)}, ${mrCi.hi.toFixed(2)}] MOA. Shoot ≥10 to screen or 30 to validate.`;
  } else if (rayMr <= specMr && mrCi.hi <= specMr * 1.25) {
    gateEl.className = 'banner badge-pass';
    gateEl.innerHTML = `<strong>PASS (GREEN):</strong> Unbiased MR (${rayMr.toFixed(3)} MOA) meets ≤ ${specMr.toFixed(2)} spec.`;
  } else if (mrCi.lo > specMr) {
    gateEl.className = 'banner badge-fail';
    gateEl.innerHTML = `<strong>ABORT EARLY (RED):</strong> 95% LCL (${mrCi.lo.toFixed(2)}) exceeds ${specMr.toFixed(2)} spec. Switch bullet first!`;
  } else {
    gateEl.className = 'banner badge-warn';
    gateEl.innerHTML = `<strong>MARGINAL (YELLOW):</strong> MR ${rayMr.toFixed(3)} MOA (CI [${mrCi.lo.toFixed(2)}, ${mrCi.hi.toFixed(2)}]). Tune coarse jump or add shots.`;
  }

  drawTargetCanvas(shots, mx, my, rayMr, r95, cbCenter);
}

function drawTargetCanvas(shots, mx, my, mr, r95, cbCenter) {
  const cv = document.getElementById('tgt-canvas');
  const ctx = cv.getContext('2d');
  const C = getColors();
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);

  const maxCoord = Math.max(1.0, ...shots.map(s => Math.max(Math.abs(s.x), Math.abs(s.y))), Math.abs(mx) + r95, Math.abs(my) + r95) * 1.15;
  const cx = W / 2, cy = H / 2, scale = (Math.min(W, H) / 2 - 28) / maxCoord;
  const px = x => cx + x * scale, py = y => cy - y * scale;

  ctx.strokeStyle = C.border; ctx.lineWidth = 1;
  for (let r = 0.5; r <= maxCoord; r += 0.5) { ctx.beginPath(); ctx.arc(cx, cy, r * scale, 0, Math.PI * 2); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(20, cy); ctx.lineTo(W - 20, cy); ctx.moveTo(cx, 20); ctx.lineTo(cx, H - 20); ctx.stroke();

  ctx.strokeStyle = C.warning; ctx.lineWidth = 1.6; ctx.setLineDash([5, 4]);
  ctx.beginPath(); ctx.arc(px(mx), py(my), r95 * scale, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = C.c1; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(px(mx), py(my), mr * scale, 0, Math.PI * 2); ctx.stroke();

  shots.forEach(s => {
    ctx.beginPath();
    if (s.tag.startsWith('CB')) {
      const sx = px(s.x), sy = py(s.y), d = 5.5;
      ctx.moveTo(sx, sy - d); ctx.lineTo(sx + d, sy); ctx.lineTo(sx, sy + d); ctx.lineTo(sx - d, sy); ctx.closePath();
      ctx.fillStyle = C.error; ctx.fill();
    } else {
      ctx.arc(px(s.x), py(s.y), 4.2, 0, Math.PI * 2); ctx.fillStyle = C.primary; ctx.fill();
    }
  });

  ctx.strokeStyle = C.success; ctx.lineWidth = 2.2;
  const gx = px(mx), gy = py(my);
  ctx.beginPath(); ctx.moveTo(gx - 6, gy - 6); ctx.lineTo(gx + 6, gy + 6); ctx.moveTo(gx + 6, gy - 6); ctx.lineTo(gx - 6, gy + 6); ctx.stroke();
  if (cbCenter) { ctx.strokeStyle = C.error; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px(cbCenter.x), py(cbCenter.y), 7, 0, Math.PI * 2); ctx.stroke(); }

  ctx.font = '12px sans-serif'; ctx.textAlign = 'left';
  ctx.fillStyle = C.muted; ctx.fillText(`±${maxCoord.toFixed(1)} MOA`, 10, 18);
  ctx.fillStyle = C.primary; ctx.fillText('● WB', 10, H - 10);
  ctx.fillStyle = C.error; ctx.fillText('◆ CB', 58, H - 10);
  ctx.fillStyle = C.c1; ctx.fillText('○ MR', 108, H - 10);
  ctx.fillStyle = C.warning; ctx.fillText('◌ R95', 152, H - 10);
}

// =========================================================================
// TAB 4: SAMPLE SIZE CALCULATOR
// =========================================================================
function updateSampleSize() {
  const alpha = parseFloat(document.getElementById('ss-alpha').value) || 0.05;
  const power = parseFloat(document.getElementById('ss-power').value) || 0.80;
  const tails = parseInt(document.getElementById('ss-tails').value) || 2;
  const blkSize = parseInt(document.getElementById('ss-blocksize').value) || 3;
  const useBonf = document.getElementById('ss-bonf').checked;

  const r2d = parseFloat(document.getElementById('ss-r2d').value) || 1.45;
  const k2d = Math.max(2, Math.min(5, parseInt(document.getElementById('ss-k2d').value) || 2));
  const alpha2d = (useBonf && k2d >= 3) ? alpha / ((k2d * (k2d - 1)) / 2) : alpha;
  document.getElementById('ss-r2d-lbl').textContent = `${r2d.toFixed(2)}× (−${((1 - 1 / r2d) * 100).toFixed(0)}%)`;
  const res2d = SampleSize.solveFTestN(r2d, alpha2d, power, tails, true);
  lastSolved2DN = Math.min(20, Math.max(5, res2d.n));
  document.getElementById('ss-out-2d').innerHTML = [
    kpiCard('Shots/Load', res2d.capped ? '>500' : `${res2d.n}`, `α=${alpha2d.toFixed(3)}`),
    kpiCard(`Total (${k2d})`, res2d.capped ? '>1000' : `${res2d.n * k2d}`, `df=${2 * (res2d.n - 1)}`),
    kpiCard('Cool Blks', res2d.capped ? '—' : `${Math.ceil((res2d.n * k2d) / blkSize)}`, `${blkSize}/blk`)
  ].join('');

  const r1d = parseFloat(document.getElementById('ss-r1d').value) || 1.65;
  const k1d = Math.max(2, Math.min(5, parseInt(document.getElementById('ss-k1d').value) || 2));
  const alpha1d = (useBonf && k1d >= 3) ? alpha / ((k1d * (k1d - 1)) / 2) : alpha;
  document.getElementById('ss-r1d-lbl').textContent = `${r1d.toFixed(2)}× (−${((1 - 1 / r1d) * 100).toFixed(0)}%)`;
  const res1d = SampleSize.solveFTestN(r1d, alpha1d, power, tails, false);
  document.getElementById('ss-out-1d').innerHTML = [
    kpiCard('Shots/Load', res1d.capped ? '>500' : `${res1d.n}`, `α=${alpha1d.toFixed(3)}`),
    kpiCard(`Total (${k1d})`, res1d.capped ? '>1000' : `${res1d.n * k1d}`, `df=${res1d.n - 1}`),
    kpiCard('Cool Blks', res1d.capped ? '—' : `${Math.ceil((res1d.n * k1d) / blkSize)}`, `${blkSize}/blk`)
  ].join('');

  const dV = parseFloat(document.getElementById('ss-dv').value) || 15;
  const sdV = parseFloat(document.getElementById('ss-sdv').value) || 12;
  const tDesign = document.getElementById('ss-tdesign').value;
  const resMv = SampleSize.solveTTestN(dV, sdV, alpha, power, tails, tDesign);
  document.getElementById('ss-out-mv').innerHTML = [
    kpiCard(tDesign === 'two' ? 'Shots/Load' : 'New Lot', resMv.capped ? '>500' : `${resMv.n}`, `Pwr ${(resMv.power * 100).toFixed(0)}%`),
    kpiCard('Total Rds', resMv.capped ? '>500' : `${tDesign === 'two' ? resMv.n * 2 : resMv.n}`, tDesign === 'two' ? 'n + n' : 'vs n₀=30'),
    kpiCard('Effect (d)', `${(dV / Math.max(sdV, 0.1)).toFixed(2)}σ`, `${dV}/${sdV}`)
  ].join('');

  const marginPct = parseInt(document.getElementById('ss-margin').value) || 25;
  document.getElementById('ss-margin-lbl').textContent = `+${marginPct}% (UCL ≤ ${(1 + marginPct / 100).toFixed(2)}×)`;
  const ci2d = SampleSize.solveCiWidthN(marginPct, alpha, true);
  const ci1d = SampleSize.solveCiWidthN(marginPct, alpha, false);
  document.getElementById('ss-out-ci').innerHTML = [
    kpiCard('2D Radial σ/MR', ci2d.capped ? '>500 rds' : `${ci2d.n} rds`, `CI [${ci2d.ci.lo.toFixed(2)}×, ${ci2d.ci.hi.toFixed(2)}×]`),
    kpiCard('1D Vel SD', ci1d.capped ? '>500 rds' : `${ci1d.n} rds`, `CI [${ci1d.ci.lo.toFixed(2)}×, ${ci1d.ci.hi.toFixed(2)}×]`)
  ].join('');

  const rows = [1.20, 1.30, 1.40, 1.50, 1.75, 2.00].map(r => {
    const s2 = SampleSize.solveFTestN(r, alpha, power, tails, true);
    const s1 = SampleSize.solveFTestN(r, alpha, power, tails, false);
    return { r, imp: (1 - 1 / r) * 100, n2: s2.n, n1: s1.n, cap2: s2.capped, cap1: s1.capped };
  });

  document.getElementById('ss-matrix').innerHTML = `<thead><tr><th>Ratio</th><th>% Tighter</th><th class="num">2D (n/load)</th><th class="num">1D SD (n/load)</th></tr></thead><tbody>` +
    rows.map(row => `<tr><td class="mono"><strong>${row.r.toFixed(2)}×</strong></td><td class="muted mono">−${row.imp.toFixed(0)}%</td><td class="num">${row.cap2 ? '>500' : row.n2} rds</td><td class="num">${row.cap1 ? '>500' : row.n1} rds</td></tr>`).join('') + '</tbody>';

  const cv = document.getElementById('ss-canvas');
  const ctx = cv.getContext('2d');
  const C = getColors();
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  const pad = { l: 46, r: 16, t: 24, b: 34 }, pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const capVal = Math.min(250, Math.max(40, ...rows.map(r => Math.min(250, r.n1))));
  const yOf = n => pad.t + ph * (1 - Math.min(n, capVal) / capVal);
  const grpW = pw / rows.length, barW = Math.max(10, grpW * 0.32);

  ctx.strokeStyle = C.border; ctx.font = '12px sans-serif'; ctx.fillStyle = C.muted;
  [0, 0.5, 1].forEach(f => {
    const val = Math.round(capVal * f), y = yOf(val);
    ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
    ctx.textAlign = 'right'; ctx.fillText(String(val), pad.l - 6, y + 4);
  });
  rows.forEach((row, i) => {
    const cx = pad.l + (i + 0.5) * grpW;
    ctx.fillStyle = C.c1; ctx.fillRect(cx - barW - 2, yOf(row.n2), barW, H - pad.b - yOf(row.n2));
    ctx.fillStyle = C.c3; ctx.fillRect(cx + 2, yOf(row.n1), barW, H - pad.b - yOf(row.n1));
    ctx.fillStyle = C.muted; ctx.textAlign = 'center'; ctx.fillText(`${row.r.toFixed(2)}×`, cx, H - 12);
  });
  ctx.textAlign = 'left'; ctx.fillStyle = C.c1; ctx.fillText('■ 2D Dispersion', pad.l, 15); ctx.fillStyle = C.c3; ctx.fillText('■ 1D Vel SD', pad.l + 130, 15);
}

// =========================================================================
// TAB 5: A/B COMPARISON & POWER
// =========================================================================
function updateAB() {
  const sA = parseFloat(document.getElementById('ab-sig-a').value) || 0.35;
  const nA = Math.max(3, parseInt(document.getElementById('ab-na').value) || 10);
  const sB = parseFloat(document.getElementById('ab-sig-b').value) || 0.28;
  const nB = Math.max(3, parseInt(document.getElementById('ab-nb').value) || 10);
  const dfA = 2 * (nA - 1), dfB = 2 * (nB - 1);
  const F = sA >= sB ? (sA * sA) / (sB * sB) : (sB * sB) / (sA * sA);
  const d1 = sA >= sB ? dfA : dfB, d2 = sA >= sB ? dfB : dfA;
  const pVal = Math.min(1, 2 * (1 - StatMath.fCdf(F, d1, d2)));
  const minRatio = Math.sqrt(StatMath.fPpf(0.975, dfA, dfB));
  const dispEl = document.getElementById('ab-disp-result');
  dispEl.className = `banner ${pVal < 0.05 ? 'badge-pass' : 'badge-warn'}`;
  dispEl.innerHTML = pVal < 0.05
    ? `<strong>SIGNIFICANT (p = ${pVal < 0.001 ? '<0.001' : pVal.toFixed(3)}):</strong> ${sB < sA ? 'Load B' : 'Load A'} is ${((1 - Math.min(sA, sB) / Math.max(sA, sB)) * 100).toFixed(1)}% tighter (F=${F.toFixed(2)}).`
    : `<strong>NOT SIGNIFICANT (p = ${pVal.toFixed(3)}):</strong> Ratio ${(Math.max(sA, sB) / Math.min(sA, sB)).toFixed(2)}× &lt; required ${minRatio.toFixed(2)}× for α=0.05. Do not chase noise.`;

  const vA = parseFloat(document.getElementById('ab-va').value) || 2860;
  const sdA = parseFloat(document.getElementById('ab-sa').value) || 10;
  const vnA = Math.max(3, parseInt(document.getElementById('ab-vna').value) || 30);
  const vB = parseFloat(document.getElementById('ab-vb').value) || 2880;
  const sdB = parseFloat(document.getElementById('ab-sb').value) || 11;
  const vnB = Math.max(3, parseInt(document.getElementById('ab-vnb').value) || 10);
  const slope = parseFloat(document.getElementById('ab-slope').value) || 35;

  const dV = vB - vA;
  const se = Math.sqrt((sdA * sdA) / vnA + (sdB * sdB) / vnB);
  const tStat = Math.abs(dV) / Math.max(se, 1e-9);
  const dfW = Math.max(1, (((sdA * sdA) / vnA + (sdB * sdB) / vnB) ** 2) / ((((sdA * sdA) / vnA) ** 2) / (vnA - 1) + (((sdB * sdB) / vnB) ** 2) / (vnB - 1)));
  const pMean = Math.min(1, 2 * (1 - StatMath.tCdf(tStat, dfW)));
  const fVel = sdB >= sdA ? (sdB * sdB) / (sdA * sdA) : (sdA * sdA) / (sdB * sdB);
  const pSd = Math.min(1, 2 * (1 - StatMath.fCdf(fVel, sdB >= sdA ? vnB - 1 : vnA - 1, sdB >= sdA ? vnA - 1 : vnB - 1)));
  const sigMean = pMean < 0.05 && Math.abs(dV) > 15;
  const velEl = document.getElementById('ab-vel-result');
  velEl.className = `banner ${sigMean || pSd < 0.05 ? 'badge-warn' : 'badge-pass'}`;
  velEl.innerHTML = `<strong>ΔMV: ${dV >= 0 ? '+' : ''}${dV.toFixed(1)} fps</strong> (Welch p=${pMean < 0.001 ? '<0.001' : pMean.toFixed(3)} · SD F-test p=${pSd.toFixed(3)}). ${sigMean ? `Adjust charge by <strong>${(-dV / slope >= 0 ? '+' : '') + (-dV / slope).toFixed(2)} gr</strong> &amp; confirm with 10 rds.` : 'No charge adjustment required.'}`;

  const ratio = parseFloat(document.getElementById('pwr-ratio').value);
  const nSel = parseInt(document.getElementById('pwr-n').value);
  document.getElementById('pwr-ratio-val').textContent = `${ratio.toFixed(2)}×`;
  document.getElementById('pwr-n-val').textContent = `${nSel} rds`;
  const p2 = n => SampleSize.fTestPower(n, ratio, 0.05, 2, true);
  const p1 = n => SampleSize.fTestPower(n, ratio, 0.05, 2, false);
  const ci2 = StatMath.sdCiBounds(1, 2 * (nSel - 1)), ci1 = StatMath.sdCiBounds(1, nSel - 1);
  document.getElementById('pwr-summary').innerHTML = [
    kpiCard(`2D Power (n=${nSel})`, `${(p2(nSel) * 100).toFixed(1)}%`, `CI [${ci2.lo.toFixed(2)}σ, ${ci2.hi.toFixed(2)}σ]`),
    kpiCard(`1D SD Power (n=${nSel})`, `${(p1(nSel) * 100).toFixed(1)}%`, `CI [${ci1.lo.toFixed(2)}s, ${ci1.hi.toFixed(2)}s]`)
  ].join('');

  const cv = document.getElementById('pwr-canvas'), ctx = cv.getContext('2d'), C = getColors();
  const W = cv.width, H = cv.height;
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  const pad = { l: 46, r: 18, t: 20, b: 34 }, pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
  const xOf = n => pad.l + ((n - 3) / 37) * pw, yOf = p => pad.t + ph * (1 - p);

  ctx.strokeStyle = C.success; ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(pad.l, yOf(0.8)); ctx.lineTo(W - pad.r, yOf(0.8)); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = C.border; ctx.beginPath(); ctx.moveTo(xOf(nSel), pad.t); ctx.lineTo(xOf(nSel), H - pad.b); ctx.stroke();

  [[p2, C.c1], [p1, C.c3]].forEach(([fn, col]) => {
    ctx.strokeStyle = col; ctx.lineWidth = 2.2; ctx.beginPath();
    for (let n = 3; n <= 40; n++) { const x = xOf(n), y = yOf(fn(n)); if (n === 3) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(xOf(nSel), yOf(fn(nSel)), 4.5, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
  });
  ctx.font = '12px sans-serif'; ctx.fillStyle = C.muted; ctx.textAlign = 'right';
  ctx.fillText('100%', pad.l - 6, pad.t + 10); ctx.fillText('80%', pad.l - 6, yOf(0.8) + 4); ctx.fillText('0%', pad.l - 6, H - pad.b);
  ctx.textAlign = 'center'; ctx.fillText('Shots/Load (3–40) | Blue: 2D Dispersion · Amber: 1D SD · Green: 80%', pad.l + pw / 2, H - 8);
}

// =========================================================================
// TAB 6: HUNTING WEZ
// =========================================================================
const WEZ_PRESETS = {
  '65cm': { mv: 2720, bc: 0.315 }, '7prc': { mv: 2980, bc: 0.347 },
  '308':  { mv: 2700, bc: 0.235 }, '300wm': { mv: 2900, bc: 0.354 }
};

function updateWEZ() {
  const dist = parseFloat(document.getElementById('wez-dist').value) || 400;
  const vitalDiam = parseFloat(document.getElementById('wez-vital').value) || 8;
  const mv = parseFloat(document.getElementById('wez-mv').value) || 2860;
  const bc = parseFloat(document.getElementById('wez-bc').value) || 0.315;
  const sigRifleMoa = parseFloat(document.getElementById('wez-sig').value) || 0.30;
  const velSd = parseFloat(document.getElementById('wez-sd').value) || 10;
  const sigFieldMoa = parseFloat(document.getElementById('wez-field').value) || 0.35;
  const sigWindMph = parseFloat(document.getElementById('wez-wind').value) || 2.0;
  const oxMoa = parseFloat(document.getElementById('wez-ox').value) || 0;
  const oyMoa = parseFloat(document.getElementById('wez-oy').value) || 0;
  const minTermV = parseFloat(document.getElementById('wez-minv').value) || 1800;
  const densityAlt = parseFloat(document.getElementById('wez-da').value) || 0;

  const evalDist = d => {
    const b = Ballistics.analyzeAt(mv, bc, d, densityAlt);
    const inPerMoa = 1.04719755 * (d / 100);
    const sRifleIn = sigRifleMoa * inPerMoa, sFieldIn = sigFieldMoa * inPerMoa;
    const sVelIn = velSd * b.dDropPerFps, sWindIn = sigWindMph * b.windInPerMph;
    const oxIn = oxMoa * inPerMoa, oyIn = oyMoa * inPerMoa;
    const sx = Math.hypot(sRifleIn, sFieldIn, sWindIn), sy = Math.hypot(sRifleIn, sFieldIn, sVelIn);
    const pHit = StatMath.hitProbCircle(vitalDiam / 2, sx, sy, oxIn, oyIn);
    return { ...b, sRifleIn, sFieldIn, sVelIn, sWindIn, oxIn, oyIn, sx, sy, pHit };
  };

  const cur = evalDist(dist);
  const curve = []; let maxEthical = 100;
  for (let d = 100; d <= 800; d += 50) {
    const r = evalDist(d); curve.push(r);
    if (r.pHit >= 0.90 && r.vImpact >= minTermV) maxEthical = d;
  }

  document.getElementById('wez-kpis').innerHTML = [
    kpiCard('P(Hit)', `${(cur.pHit * 100).toFixed(1)}%`, `${vitalDiam}" @ ${dist}y`),
    kpiCard('Impact Vel', `${cur.vImpact.toFixed(0)} fps`, cur.vImpact >= minTermV ? `OK (DA ${densityAlt} ft)` : `< ${minTermV} LOW`),
    kpiCard('Total σ X/Y', `${cur.sx.toFixed(2)}"/${cur.sy.toFixed(2)}"`, `Air ρ ${(cur.rhoRatio * 100).toFixed(0)}%`),
    kpiCard('Max Ethical', `${maxEthical} yds`, '≥90% & Expand')
  ].join('');

  const vEl = document.getElementById('wez-verdict');
  if (cur.pHit >= 0.90 && cur.vImpact >= minTermV) {
    vEl.className = 'banner badge-pass'; vEl.innerHTML = `<strong>ETHICAL ENVELOPE:</strong> ${(cur.pHit * 100).toFixed(1)}% vital hit prob · ${cur.vImpact.toFixed(0)} fps impact.`;
  } else if (cur.vImpact < minTermV) {
    vEl.className = 'banner badge-fail'; vEl.innerHTML = `<strong>EXPANSION LIMIT:</strong> Impact velocity (${cur.vImpact.toFixed(0)} fps) &lt; ${minTermV} fps at ${dist} yds.`;
  } else {
    vEl.className = `banner ${cur.pHit >= 0.80 ? 'badge-warn' : 'badge-fail'}`;
    vEl.innerHTML = `<strong>${cur.pHit >= 0.80 ? 'MARGINAL' : 'BELOW ETHICAL'} (${(cur.pHit * 100).toFixed(1)}%):</strong> Stay inside ~${maxEthical} yds for ≥ 90%.`;
  }

  const vRifle = 2 * cur.sRifleIn ** 2, vField = 2 * cur.sFieldIn ** 2, vWind = cur.sWindIn ** 2, vVel = cur.sVelIn ** 2, vBias = cur.oxIn ** 2 + cur.oyIn ** 2;
  const vTot = Math.max(vRifle + vField + vWind + vVel + vBias, 1e-9);
  const items = [
    { name: 'Wind-Call Uncertainty', pct: vWind / vTot * 100, col: 'var(--c3)' },
    { name: 'Field Position Error', pct: vField / vTot * 100, col: 'var(--c4)' },
    { name: 'Rifle + Ammo Dispersion', pct: vRifle / vTot * 100, col: 'var(--c1)' },
    { name: 'Zero / Cold-Bore Offset²', pct: vBias / vTot * 100, col: 'var(--error)' },
    { name: 'Velocity SD Vertical Drop', pct: vVel / vTot * 100, col: 'var(--c2)' }
  ].sort((a, b) => b.pct - a.pct);

  document.getElementById('wez-budget').innerHTML = `<strong>Mean-Squared Error Budget at ${dist} yds</strong>` +
    items.map(it => `<div class="bar-row"><div class="bar-lbl">${it.name}</div><div class="bar-track"><div class="bar-fill" style="width:${it.pct.toFixed(1)}%;background:${it.col}"></div></div><div class="bar-val">${it.pct.toFixed(1)}%</div></div>`).join('');

  // Target canvas
  const cvT = document.getElementById('wez-target-canvas'), ctxT = cvT.getContext('2d'), C = getColors();
  const WT = cvT.width, HT = cvT.height;
  ctxT.clearRect(0, 0, WT, HT); ctxT.fillStyle = C.bg; ctxT.fillRect(0, 0, WT, HT);
  const R = vitalDiam / 2, maxSpan = Math.max(R * 1.4, Math.abs(cur.oxIn) + 2.5 * cur.sx, Math.abs(cur.oyIn) + 2.5 * cur.sy);
  const cx = WT / 2, cy = HT / 2, sc = (Math.min(WT, HT) / 2 - 22) / maxSpan;
  ctxT.fillStyle = C.success + '22'; ctxT.strokeStyle = C.success; ctxT.lineWidth = 2;
  ctxT.beginPath(); ctxT.arc(cx, cy, R * sc, 0, Math.PI * 2); ctxT.fill(); ctxT.stroke();
  ctxT.strokeStyle = C.border; ctxT.lineWidth = 1;
  ctxT.beginPath(); ctxT.moveTo(12, cy); ctxT.lineTo(WT - 12, cy); ctxT.moveTo(cx, 12); ctxT.lineTo(cx, HT - 12); ctxT.stroke();
  const ex = cx + cur.oxIn * sc, ey = cy - cur.oyIn * sc;
  ctxT.strokeStyle = C.warning; ctxT.lineWidth = 1.6; ctxT.setLineDash([4, 3]);
  ctxT.beginPath(); ctxT.ellipse(ex, ey, cur.sx * 2.448 * sc, cur.sy * 2.448 * sc, 0, 0, Math.PI * 2); ctxT.stroke(); ctxT.setLineDash([]);
  ctxT.strokeStyle = C.c1; ctxT.lineWidth = 2;
  ctxT.beginPath(); ctxT.ellipse(ex, ey, cur.sx * 1.177 * sc, cur.sy * 1.177 * sc, 0, 0, Math.PI * 2); ctxT.stroke();
  ctxT.fillStyle = C.error; ctxT.beginPath(); ctxT.arc(ex, ey, 4, 0, Math.PI * 2); ctxT.fill();
  ctxT.font = '12px sans-serif'; ctxT.fillStyle = C.muted; ctxT.textAlign = 'left'; ctxT.fillText(`Vital R=${R.toFixed(1)}"`, 10, 18);

  // Curve canvas
  const cvC = document.getElementById('wez-curve-canvas'), ctxC = cvC.getContext('2d');
  const WC = cvC.width, HC = cvC.height;
  ctxC.clearRect(0, 0, WC, HC); ctxC.fillStyle = C.bg; ctxC.fillRect(0, 0, WC, HC);
  const pad = { l: 44, r: 16, t: 22, b: 34 }, pw = WC - pad.l - pad.r, ph = HC - pad.t - pad.b;
  const xOf = d => pad.l + ((d - 100) / 700) * pw, yOf = p => pad.t + ph * (1 - p);
  ctxC.strokeStyle = C.success; ctxC.setLineDash([4, 4]);
  ctxC.beginPath(); ctxC.moveTo(pad.l, yOf(0.9)); ctxC.lineTo(WC - pad.r, yOf(0.9)); ctxC.stroke(); ctxC.setLineDash([]);
  ctxC.strokeStyle = C.primary; ctxC.lineWidth = 2.4; ctxC.beginPath();
  curve.forEach((pt, i) => { const x = xOf(pt.distYds), y = yOf(pt.pHit); if (i === 0) ctxC.moveTo(x, y); else ctxC.lineTo(x, y); });
  ctxC.stroke();
  curve.forEach(pt => {
    ctxC.beginPath(); ctxC.arc(xOf(pt.distYds), yOf(pt.pHit), 3.8, 0, Math.PI * 2);
    ctxC.fillStyle = pt.vImpact < minTermV ? C.error : (pt.pHit >= 0.9 ? C.success : C.warning); ctxC.fill();
  });
  ctxC.font = '12px sans-serif'; ctxC.fillStyle = C.muted; ctxC.textAlign = 'right';
  ctxC.fillText('100%', pad.l - 6, pad.t + 10); ctxC.fillText('90%', pad.l - 6, yOf(0.9) + 4); ctxC.fillText('0%', pad.l - 6, HC - pad.b);
  ctxC.textAlign = 'center'; ctxC.fillText('Distance (100–800 yds) · Red = < Expansion Min', pad.l + pw / 2, HC - 8);
}

// =========================================================================
// TAB 7: RCBD GENERATOR
// =========================================================================
function generateRCBD() {
  const labels = document.getElementById('rcbd-labels').value.split(',').map(s => s.trim()).filter(Boolean).slice(0, 5);
  const blocks = Math.max(5, Math.min(20, parseInt(document.getElementById('rcbd-blocks').value) || 10));
  if (labels.length < 2) return;
  const totalRounds = labels.length * blocks;
  document.getElementById('rcbd-summary').textContent = `Total: ${totalRounds} rds (${blocks} cooled blocks × ${labels.length} treatments). Cool barrel between every block.`;

  const rows = [];
  let plain = `RCBD SCHEDULE (${blocks} blocks x ${labels.length} treatments = ${totalRounds} rds)\nCool barrel to baseline after each block.\n\n`;
  for (let b = 1; b <= blocks; b++) {
    const perm = [...labels];
    for (let i = perm.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
    rows.push({ block: b, order: perm });
    plain += `Block ${String(b).padStart(2, ' ')}: ${perm.join('  ->  ')}  [Cool]\n`;
  }
  lastRcbdText = plain;
  const head = labels.map((_, i) => `<th>Shot ${i + 1}</th>`).join('');
  document.getElementById('rcbd-table').innerHTML = `<thead><tr><th>Block</th>${head}<th>Gate</th></tr></thead><tbody>` +
    rows.map(r => `<tr><td class="mono"><strong>Block ${r.block}</strong></td>${r.order.map(l => `<td>${esc(l)}</td>`).join('')}<td class="muted">Cool</td></tr>`).join('') + '</tbody>';
}

// =========================================================================
// TAB 8: LOAD LOGBOOK & FULL JSON BACKUP / RESTORE
// =========================================================================
function renderLogbook() {
  const el = document.getElementById('log-list');
  if (logbook.length === 0) {
    el.innerHTML = '<div class="diag-box muted">No saved load recipes yet. Enter a verified Phase 4 hunting recipe on the left to save it to your Pixel Fold.</div>';
    return;
  }
  el.innerHTML = logbook.map((item, idx) => `<div class="diag-box section-stack">
    <div class="row-between">
      <strong>${esc(item.rifle || 'Unnamed Rifle')} — ${esc(item.bullet || '')}</strong>
      <div class="row-wrap">
        <span class="muted mono">${esc(item.date)}</span>
        <button class="btn btn-sm log-del" data-idx="${idx}">Delete</button>
      </div>
    </div>
    <div class="mono" style="font-size:12px;">
      Powder: ${esc(item.powder)} | Primer/Brass: ${esc(item.primer)}<br/>
      Anneal (NZ Maker): ${esc(item.anneal)} | Press (Summit): ${esc(item.press)}<br/>
      Verified: ${esc(item.vel)} · ${esc(item.prec)}
    </div>
    ${item.notes ? `<div class="muted">${esc(item.notes)}</div>` : ''}
  </div>`).join('');

  el.querySelectorAll('.log-del').forEach(btn => {
    btn.addEventListener('click', () => {
      logbook.splice(parseInt(btn.dataset.idx), 1);
      saveStorage();
      renderLogbook();
    });
  });
}

function showBackupMsg(text, cls = 'badge-pass') {
  const m = document.getElementById('backup-msg');
  m.className = `banner ${cls}`;
  m.textContent = text;
  m.classList.remove('hidden');
  setTimeout(() => m.classList.add('hidden'), 4000);
}

// =========================================================================
// WIRING, PWA INSTALL & BOOTSTRAP
// =========================================================================
const tabHistory = ['powder'];

function switchTab(id, fromBack = false) {
  if (!fromBack && tabHistory[tabHistory.length - 1] !== id) {
    tabHistory.push(id);
    if (tabHistory.length > 20) tabHistory.shift();
  }
  document.querySelectorAll('[role="tab"]').forEach(btn => btn.setAttribute('aria-selected', btn.dataset.tab === id ? 'true' : 'false'));
  ['powder', 'vel', 'target', 'size', 'ab', 'wez', 'rcbd', 'log'].forEach(t => {
    document.getElementById('tab-' + t).classList.toggle('hidden', t !== id);
  });
  redrawAll();
}

window.__handleAndroidBack = () => {
  if (tabHistory.length > 1) {
    tabHistory.pop();
    switchTab(tabHistory[tabHistory.length - 1], true);
    return true;
  }
  return false;
};

function redrawAll() {
  updatePowderUI();
  updateVelocity();
  updateLadder();
  updateTarget();
  updateSampleSize();
  updateAB();
  updateWEZ();
}

function init() {
  loadStorage();

  // Populate cartridge selector
  const cartSel = document.getElementById('pw-cart');
  cartSel.innerHTML = CARTRIDGES.map(c => `<option value="${c.id}">${esc(c.name)} (${c.wt} gr · ${c.bbl}" bbl)</option>`).join('');
  cartSel.value = '65cm';
  cartSel.addEventListener('change', () => {
    const c = CARTRIDGES.find(x => x.id === cartSel.value);
    if (c && c.id !== 'custom') {
      document.getElementById('pw-cap').value = c.cap;
      document.getElementById('pw-bore').value = c.bore;
      document.getElementById('pw-bwt').value = c.wt;
      document.getElementById('pw-bbl').value = c.bbl;
    }
    updatePowderUI();
  });

  ['pw-cap', 'pw-bore', 'pw-bwt', 'pw-bbl'].forEach(id => {
    document.getElementById(id).addEventListener('input', () => { cartSel.value = 'custom'; updatePowderUI(); });
  });
  ['pw-btype', 'pw-priority', 'pw-hide-scarce'].forEach(id => document.getElementById(id).addEventListener('change', updatePowderUI));

  const setPwMode = m => {
    pwMode = m;
    document.getElementById('pw-mode-all').classList.toggle('active', m === 'all');
    document.getElementById('pw-mode-cat').classList.toggle('active', m === 'catalog');
    updatePowderUI();
  };
  document.getElementById('pw-mode-all').addEventListener('click', () => setPwMode('all'));
  document.getElementById('pw-mode-cat').addEventListener('click', () => setPwMode('catalog'));
  document.getElementById('pw-search').addEventListener('input', renderCatalogGrid);
  document.getElementById('pw-cat-starter').addEventListener('click', () => { ownedIds = new Set(STARTER_POWDER_IDS); saveStorage(); renderCatalogGrid(); updatePowderUI(); });
  document.getElementById('pw-cat-all').addEventListener('click', () => { ownedIds = new Set(allPowders().map(p => p.id)); saveStorage(); renderCatalogGrid(); updatePowderUI(); });
  document.getElementById('pw-cat-clear').addEventListener('click', () => { ownedIds = new Set(); saveStorage(); renderCatalogGrid(); updatePowderUI(); });
  document.getElementById('pw-cust-add').addEventListener('click', () => {
    const name = document.getElementById('pw-cust-name').value.trim();
    const idx = Math.max(80, Math.min(175, parseFloat(document.getElementById('pw-cust-idx').value) || 130));
    const temp = Math.max(1, Math.min(5, parseInt(document.getElementById('pw-cust-temp').value) || 4));
    const chem = document.getElementById('pw-cust-chem').value;
    if (!name) return;
    const id = 'cust_' + Date.now();
    customPowders.push({
      id, name, idx, chem, temp,
      fpsF: temp >= 5 ? '~0.15' : (temp === 4 ? '~0.28' : (temp === 3 ? '~0.50' : '~0.90')),
      meter: chem.includes('Ball') ? 5 : 3, vel: 4, avail: 'High', note: 'Custom shelf powder.'
    });
    ownedIds.add(id);
    saveStorage();
    document.getElementById('pw-cust-name').value = '';
    renderCatalogGrid();
    updatePowderUI();
  });

  // Tab navigation
  document.querySelectorAll('[role="tab"]').forEach(btn => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));

  // Tab 2 Velocity + Android CSV File Picker
  document.getElementById('vel-file').addEventListener('change', async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    document.getElementById('vel-input').value = text;
    updateVelocity();
    e.target.value = '';
  });
  document.getElementById('vel-preset-30').addEventListener('click', () => { document.getElementById('vel-input').value = VEL_PRESETS.p30; updateVelocity(); });
  document.getElementById('vel-preset-10').addEventListener('click', () => { document.getElementById('vel-input').value = VEL_PRESETS.p10; updateVelocity(); });
  document.getElementById('vel-preset-5').addEventListener('click', () => { document.getElementById('vel-input').value = VEL_PRESETS.p5; updateVelocity(); });
  ['vel-input', 'vel-spec-sd', 'vel-spec-ucl'].forEach(id => document.getElementById(id).addEventListener('input', updateVelocity));
  document.getElementById('ladder-preset').addEventListener('click', () => { document.getElementById('ladder-input').value = LADDER_PRESET; updateLadder(); });
  ['ladder-input', 'ladder-margin'].forEach(id => document.getElementById(id).addEventListener('input', updateLadder));

  // Tab 3 Target
  document.getElementById('tgt-preset-30').addEventListener('click', () => { document.getElementById('tgt-input').value = TGT_PRESETS.p30; updateTarget(); });
  document.getElementById('tgt-preset-10').addEventListener('click', () => { document.getElementById('tgt-input').value = TGT_PRESETS.p10; updateTarget(); });
  document.getElementById('tgt-preset-drift').addEventListener('click', () => { document.getElementById('tgt-input').value = TGT_PRESETS.drift; updateTarget(); });
  ['tgt-input', 'tgt-units', 'tgt-dist', 'tgt-spec-mr'].forEach(id => document.getElementById(id).addEventListener('input', updateTarget));
  document.getElementById('tgt-send-wez').addEventListener('click', () => {
    document.getElementById('wez-sig').value = lastTargetSummary.sigMoa;
    document.getElementById('wez-ox').value = lastTargetSummary.cbDx;
    document.getElementById('wez-oy').value = lastTargetSummary.cbDy;
    switchTab('wez');
  });

  // Tab 4 Sample Size
  ['ss-alpha', 'ss-power', 'ss-tails', 'ss-blocksize', 'ss-bonf', 'ss-r2d', 'ss-k2d', 'ss-r1d', 'ss-k1d', 'ss-dv', 'ss-sdv', 'ss-tdesign', 'ss-margin'].forEach(id => {
    document.getElementById(id).addEventListener('input', updateSampleSize);
    document.getElementById(id).addEventListener('change', updateSampleSize);
  });
  document.getElementById('ss-send-rcbd').addEventListener('click', () => {
    document.getElementById('rcbd-blocks').value = lastSolved2DN;
    generateRCBD();
    switchTab('rcbd');
  });

  // Tab 5 A/B
  ['ab-sig-a', 'ab-na', 'ab-sig-b', 'ab-nb', 'ab-va', 'ab-sa', 'ab-vna', 'ab-vb', 'ab-sb', 'ab-vnb', 'ab-slope', 'pwr-ratio', 'pwr-n'].forEach(id => {
    document.getElementById(id).addEventListener('input', updateAB);
  });

  // Tab 6 WEZ
  document.getElementById('wez-preset').addEventListener('change', e => {
    const pr = WEZ_PRESETS[e.target.value];
    if (pr) { document.getElementById('wez-mv').value = pr.mv; document.getElementById('wez-bc').value = pr.bc; updateWEZ(); }
  });
  ['wez-dist', 'wez-vital', 'wez-mv', 'wez-bc', 'wez-sig', 'wez-sd', 'wez-field', 'wez-wind', 'wez-ox', 'wez-oy', 'wez-minv', 'wez-da'].forEach(id => {
    document.getElementById(id).addEventListener('input', updateWEZ);
  });

  // Tab 7 RCBD
  document.getElementById('rcbd-gen').addEventListener('click', generateRCBD);
  ['rcbd-labels', 'rcbd-blocks'].forEach(id => document.getElementById(id).addEventListener('input', generateRCBD));
  document.getElementById('rcbd-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(lastRcbdText);
      const b = document.getElementById('rcbd-copy'); b.textContent = 'Copied!';
      setTimeout(() => { b.textContent = 'Copy Text Card'; }, 1500);
    } catch (_) {}
  });

  // Tab 8 Logbook & JSON Backup
  document.getElementById('log-save').addEventListener('click', () => {
    const entry = {
      date: new Date().toISOString().slice(0, 10),
      rifle: document.getElementById('log-rifle').value.trim(),
      bullet: document.getElementById('log-bullet').value.trim(),
      powder: document.getElementById('log-powder').value.trim(),
      primer: document.getElementById('log-primer').value.trim(),
      anneal: document.getElementById('log-anneal').value.trim(),
      press: document.getElementById('log-press').value.trim(),
      vel: document.getElementById('log-vel').value.trim(),
      prec: document.getElementById('log-prec').value.trim(),
      notes: document.getElementById('log-notes').value.trim()
    };
    if (!entry.rifle && !entry.powder) return;
    logbook.unshift(entry);
    saveStorage();
    renderLogbook();
    ['log-rifle', 'log-bullet', 'log-powder', 'log-primer', 'log-anneal', 'log-press', 'log-vel', 'log-prec', 'log-notes'].forEach(id => {
      document.getElementById(id).value = '';
    });
    showBackupMsg('Recipe saved to device logbook.');
  });

  const restoreBackupText = (text) => {
    try {
      const data = JSON.parse(text);
      if (Array.isArray(data.customPowders)) customPowders = data.customPowders;
      if (Array.isArray(data.ownedPowderIds)) ownedIds = new Set(data.ownedPowderIds);
      if (Array.isArray(data.logbook)) logbook = data.logbook;
      saveStorage(); renderCatalogGrid(); renderLogbook(); updatePowderUI();
      showBackupMsg(`Restored ${ownedIds.size} shelf powders & ${logbook.length} recipes.`);
      return true;
    } catch (_) {
      showBackupMsg('Invalid backup JSON file.', 'badge-fail');
      return false;
    }
  };

  document.getElementById('backup-export').addEventListener('click', () => {
    const payload = { version: 1, exportedAt: new Date().toISOString(), ownedPowderIds: [...ownedIds], customPowders, logbook };
    const filename = `reloading-stat-lab-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const json = JSON.stringify(payload, null, 2);
    if (typeof window.AndroidBridge?.exportJsonBackup === 'function') {
      window.AndroidBridge.exportJsonBackup(filename, json);
      return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    a.click(); URL.revokeObjectURL(url);
    showBackupMsg('JSON backup downloaded.');
  });

  document.getElementById('backup-import').addEventListener('change', async e => {
    const file = e.target.files?.[0]; if (!file) return;
    restoreBackupText(await file.text());
    e.target.value = '';
  });

  // Theme button
  document.getElementById('btn-theme').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme') || 'dark';
    const next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
    applyTheme(next);
  });

  // Native Android APK Bridge Callbacks (Pixel Fold posture, safe insets, SAF export, Open-With CSV/JSON)
  const isAndroidApp = typeof window.AndroidBridge !== 'undefined';
  window.__onAndroidBackupResult = (ok, msg) => {
    showBackupMsg(msg || (ok ? 'Backup saved to device.' : 'Backup canceled.'), ok ? 'badge-pass' : 'badge-warn');
  };
  window.__importExternalFile = (filename, content) => {
    const lower = String(filename || '').toLowerCase();
    const trimmed = String(content || '').trim();
    if (lower.endsWith('.json') || (trimmed.startsWith('{') && trimmed.includes('ownedPowderIds'))) {
      switchTab('log');
      restoreBackupText(trimmed);
      return;
    }
    switchTab('vel');
    document.getElementById('vel-input').value = content;
    updateVelocity();
  };
  const POSTURE_LABELS = {
    folded: 'App · Folded',
    unfolded: 'App · Unfolded',
    book: 'App · Book Mode',
    tabletop: 'App · Tabletop'
  };
  window.__applyAndroidLayout = (info) => {
    if (!info || typeof info !== 'object') return;
    const root = document.documentElement;
    if (typeof info.safeTopDp === 'number') root.style.setProperty('--android-safe-top', `${info.safeTopDp}px`);
    if (typeof info.safeRightDp === 'number') root.style.setProperty('--android-safe-right', `${info.safeRightDp}px`);
    if (typeof info.safeBottomDp === 'number') root.style.setProperty('--android-safe-bottom', `${info.safeBottomDp}px`);
    if (typeof info.safeLeftDp === 'number') root.style.setProperty('--android-safe-left', `${info.safeLeftDp}px`);
    if (info.posture) root.setAttribute('data-fold-posture', info.posture);
    if (info.hingeOrientation === 'vertical' && info.hingeLeftDp > 0) {
      root.setAttribute('data-fold-hinge', 'vertical');
      root.style.setProperty('--fold-left-pane', `${info.hingeLeftDp}px`);
      root.style.setProperty('--fold-hinge-gap', `${Math.max(0, info.hingeWidthDp || 0)}px`);
    } else {
      root.removeAttribute('data-fold-hinge');
    }
    const pill = document.getElementById('pwa-status');
    if (pill && isAndroidApp) {
      pill.textContent = POSTURE_LABELS[info.posture] || 'Offline App';
    }
    requestAnimationFrame(() => redrawAll());
  };

  // PWA Service Worker & Install Prompt (skipped inside bundled Android APK)
  if (!isAndroidApp && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
  window.addEventListener('beforeinstallprompt', e => {
    if (isAndroidApp) return;
    e.preventDefault();
    deferredInstallPrompt = e;
    document.getElementById('btn-install').classList.remove('hidden');
  });
  document.getElementById('btn-install').addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    document.getElementById('btn-install').classList.add('hidden');
  });
  const updateOnline = () => {
    const pill = document.getElementById('pwa-status');
    if (isAndroidApp) {
      const posture = document.documentElement.getAttribute('data-fold-posture');
      pill.textContent = POSTURE_LABELS[posture] || 'Offline App';
      return;
    }
    pill.textContent = navigator.onLine ? 'Offline Ready' : 'Offline Mode';
  };
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
  updateOnline();

  // Defaults
  document.getElementById('vel-input').value = VEL_PRESETS.p30;
  document.getElementById('ladder-input').value = LADDER_PRESET;
  document.getElementById('tgt-input').value = TGT_PRESETS.p30;
  renderCatalogGrid();
  renderLogbook();
  generateRCBD();
  const savedTheme = (() => { try { return localStorage.getItem(KEYS.THEME); } catch (_) { return null; } })();
  applyTheme(savedTheme || (window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  try { window.AndroidBridge?.onWebReady?.(); } catch (_) {}
}

init();
