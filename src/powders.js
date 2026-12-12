// 42-Powder Real-World Rifle Propellant Database & Overbore-Mass Burn-Rate Model

export const BASE_POWDERS = [
  { id: 'h322',    name: 'Hodgdon H322',             idx: 85,  chem: 'Single-Base Extruded', temp: 5, fpsF: '~0.15', meter: 4, vel: 4, avail: 'High',     note: 'Extreme short-cut; .223 light/mid bullets.' },
  { id: 'bench',   name: 'Hodgdon Benchmark',        idx: 89,  chem: 'Single-Base Extruded', temp: 5, fpsF: '~0.15', meter: 4, vel: 4, avail: 'High',     note: 'Extreme short-cut; meters well, fast short-action.' },
  { id: 'h335',    name: 'Hodgdon H335',             idx: 94,  chem: 'Standard Ball',        temp: 2, fpsF: '~0.90', meter: 5, vel: 4, avail: 'High',     note: 'Easy metering; temp-sensitive, use mag primer in cold.' },
  { id: 'xbr8208', name: 'IMR 8208 XBR',             idx: 96,  chem: 'Single-Base Extruded', temp: 5, fpsF: '~0.15', meter: 4, vel: 4, avail: 'Moderate', note: 'Superb temp stability & short-cut grain for .223/.308.' },
  { id: 'n135',    name: 'Vihtavuori N135',          idx: 98,  chem: 'Single-Base Extruded', temp: 4, fpsF: '~0.30', meter: 3, vel: 4, avail: 'High',     note: 'Very clean burning single-base; great for light .308/.223.' },
  { id: 'tac',     name: 'Ramshot TAC',              idx: 100, chem: 'Standard Ball',        temp: 2, fpsF: '~0.85', meter: 5, vel: 5, avail: 'High',     note: 'Top velocity & metering; moderate-high temp drift.' },
  { id: 'h4895',   name: 'Hodgdon H4895',            idx: 102, chem: 'Single-Base Extruded', temp: 5, fpsF: '~0.15', meter: 3, vel: 4, avail: 'High',     note: 'Extreme series; versatile youth/reduced & full-power hunting.' },
  { id: 'imr4064', name: 'IMR 4064',                 idx: 107, chem: 'Single-Base Extruded', temp: 3, fpsF: '~0.45', meter: 2, vel: 4, avail: 'High',     note: 'Long stick grain (bridges slightly on throwers); classic .308.' },
  { id: 'n140',    name: 'Vihtavuori N140',          idx: 108, chem: 'Single-Base Extruded', temp: 4, fpsF: '~0.25', meter: 3, vel: 4, avail: 'High',     note: 'Ultra-clean single-base; benchmark Varget alternative.' },
  { id: 'varget',  name: 'Hodgdon Varget',           idx: 110, chem: 'Single-Base Extruded', temp: 5, fpsF: '~0.14', meter: 3, vel: 4, avail: 'High',     note: 'Gold-standard Extreme stability (PRB ~0.14 fps/°F).' },
  { id: 'rl15',    name: 'Alliant Reloder 15',       idx: 112, chem: 'Double-Base Extruded', temp: 3, fpsF: '~0.65', meter: 3, vel: 5, avail: 'Scarce',   note: 'High velocity; chronically scarce (2024–26 mil allocation).' },
  { id: 'stmatch', name: 'Winchester StaBALL Match', idx: 115, chem: 'Temp-Stable Ball',     temp: 4, fpsF: '~0.30', meter: 5, vel: 5, avail: 'High',     note: 'Copper-fouling reducer; meters effortlessly; mag primer in sub-zero.' },
  { id: 'rl155',   name: 'Alliant Reloder 15.5 TS',  idx: 116, chem: 'Double-Base Extruded', temp: 5, fpsF: '~0.20', meter: 3, vel: 5, avail: 'Scarce',   note: 'Temp-stable TS line; scarce retail supply.' },
  { id: 'n540',    name: 'Vihtavuori N540',          idx: 117, chem: 'Double-Base Extruded', temp: 3, fpsF: '~0.50', meter: 3, vel: 5, avail: 'High',     note: 'High-energy N500 series; adds +40–60 fps over N140.' },
  { id: 'cfe223',  name: 'Hodgdon CFE 223',          idx: 118, chem: 'Standard Ball',        temp: 2, fpsF: '~1.00', meter: 5, vel: 5, avail: 'High',     note: 'Copper eraser & top MV; noticeable cold/hot velocity swing.' },
  { id: 'biggame', name: 'Ramshot Big Game',         idx: 120, chem: 'Standard Ball',        temp: 2, fpsF: '~0.85', meter: 5, vel: 5, avail: 'High',     note: 'Great for 7mm-08/.308/30-06 speed; check hot-weather pressure.' },
  { id: 'n150',    name: 'Vihtavuori N150',          idx: 121, chem: 'Single-Base Extruded', temp: 4, fpsF: '~0.25', meter: 3, vel: 4, avail: 'High',     note: 'Clean, low-flame-temp single-base for .308 heavy / 6.5 light.' },
  { id: 'w760',    name: 'Winchester 760 / H414',    idx: 123, chem: 'Standard Ball',        temp: 2, fpsF: '~1.05', meter: 5, vel: 4, avail: 'Moderate', note: 'Classic ball powder; significant temp drift—use mag primer.' },
  { id: 'n550',    name: 'Vihtavuori N550',          idx: 125, chem: 'Double-Base Extruded', temp: 3, fpsF: '~0.45', meter: 3, vel: 5, avail: 'High',     note: 'High-energy mid-burn; great for 6.5 CM / 30-06 / 7mm-08.' },
  { id: 'imr4350', name: 'IMR 4350',                 idx: 127, chem: 'Single-Base Extruded', temp: 3, fpsF: '~0.50', meter: 2, vel: 4, avail: 'High',     note: 'Classic hunting powder; less temp-stable than H4350.' },
  { id: 'rl16',    name: 'Alliant Reloder 16',       idx: 129, chem: 'Double-Base Extruded', temp: 5, fpsF: '~0.15', meter: 3, vel: 5, avail: 'Scarce',   note: 'Top-tier temp stability & speed; scarce retail availability.' },
  { id: 'h4350',   name: 'Hodgdon H4350',            idx: 130, chem: 'Single-Base Extruded', temp: 5, fpsF: '~0.14', meter: 3, vel: 4, avail: 'High',     note: 'Benchmark 6.5 CM / 6 CM / 30-06 Extreme powder (0.14 fps/°F).' },
  { id: 'rl17',    name: 'Alliant Reloder 17',       idx: 131, chem: 'Double-Base Extruded', temp: 2, fpsF: '~0.90', meter: 3, vel: 5, avail: 'Scarce',   note: 'Fast velocity in short-mag/6.5; temp-sensitive & scarce.' },
  { id: 'h100v',   name: 'Hodgdon Hybrid 100V',      idx: 134, chem: 'Single-Base Extruded', temp: 3, fpsF: '~0.45', meter: 4, vel: 5, avail: 'Moderate', note: 'Short-grain high velocity; moderate temp drift.' },
  { id: 'st65',    name: 'Winchester StaBALL 6.5',   idx: 135, chem: 'Temp-Stable Ball',     temp: 4, fpsF: '~0.30', meter: 5, vel: 5, avail: 'High',     note: 'Best metering in H4350 class; copper reducer; mag primer in cold.' },
  { id: 'n555',    name: 'Vihtavuori N555',          idx: 138, chem: 'Double-Base Extruded', temp: 5, fpsF: '~0.20', meter: 3, vel: 5, avail: 'High',     note: 'Specifically engineered for temp stability & 6.5 CM / 284 / 300 WSM.' },
  { id: 'hunter',  name: 'Ramshot Hunter',           idx: 139, chem: 'Standard Ball',        temp: 2, fpsF: '~0.85', meter: 5, vel: 5, avail: 'High',     note: 'High speed in 270 / 30-06 / 300 WSM; test cold-to-hot drift.' },
  { id: 'imr4831', name: 'IMR 4831',                 idx: 141, chem: 'Single-Base Extruded', temp: 3, fpsF: '~0.50', meter: 2, vel: 4, avail: 'High',     note: 'Classic .270 Win / .300 WM stick powder; moderate temp drift.' },
  { id: 'n160',    name: 'Vihtavuori N160',          idx: 143, chem: 'Single-Base Extruded', temp: 4, fpsF: '~0.25', meter: 3, vel: 4, avail: 'High',     note: 'Clean single-base; excellent for .270 / 280 AI / 6.5 PRC.' },
  { id: 'h4831sc', name: 'Hodgdon H4831SC',          idx: 146, chem: 'Single-Base Extruded', temp: 5, fpsF: '~0.15', meter: 4, vel: 4, avail: 'High',     note: 'Short-Cut Extreme; meters better than H4831, rock-solid in cold.' },
  { id: 'rl23',    name: 'Alliant Reloder 23',       idx: 147, chem: 'Double-Base Extruded', temp: 5, fpsF: '~0.18', meter: 3, vel: 5, avail: 'Scarce',   note: 'Temp-stable magnum standout; scarce 2024–26 supply.' },
  { id: 'n560',    name: 'Vihtavuori N560',          idx: 149, chem: 'Double-Base Extruded', temp: 3, fpsF: '~0.50', meter: 3, vel: 5, avail: 'High',     note: 'High-energy magnum speed for 6.5 PRC / 280 AI / 7 Rem Mag.' },
  { id: 'sthd',    name: 'Winchester StaBALL HD',    idx: 152, chem: 'Temp-Stable Ball',     temp: 4, fpsF: '~0.30', meter: 5, vel: 5, avail: 'High',     note: 'Temp-stable heavy magnum ball; great fill & metering for 6.5/7 PRC.' },
  { id: 'n165',    name: 'Vihtavuori N165',          idx: 153, chem: 'Single-Base Extruded', temp: 4, fpsF: '~0.25', meter: 3, vel: 4, avail: 'High',     note: 'Ultra-clean, low-erosion single-base magnum powder.' },
  { id: 'rl26',    name: 'Alliant Reloder 26',       idx: 155, chem: 'Double-Base Extruded', temp: 4, fpsF: '~0.30', meter: 3, vel: 5, avail: 'Scarce',   note: 'Famous velocity king for 6.5/7 PRC & 300 WM; extremely scarce.' },
  { id: 'h1000',   name: 'Hodgdon H1000',            idx: 156, chem: 'Single-Base Extruded', temp: 5, fpsF: '~0.15', meter: 3, vel: 5, avail: 'High',     note: 'Gold-standard Extreme magnum powder for 6.5/7/300 PRC & 300 WM.' },
  { id: 'n565',    name: 'Vihtavuori N565',          idx: 158, chem: 'Double-Base Extruded', temp: 5, fpsF: '~0.22', meter: 3, vel: 5, avail: 'High',     note: 'Temp-stable high-energy H1000 peer; widely available & clean.' },
  { id: 'magnum',  name: 'Ramshot Magnum',           idx: 159, chem: 'Standard Ball',        temp: 2, fpsF: '~0.85', meter: 5, vel: 5, avail: 'High',     note: 'Meters cleanly for large magnums; use LRM primer, watch temp.' },
  { id: 'n568',    name: 'Vihtavuori N568',          idx: 161, chem: 'Double-Base Extruded', temp: 5, fpsF: '~0.20', meter: 2, vel: 4, avail: 'High',     note: 'Chunky grain designed for 6.5/7/300 PRC; very low SD & temp drift.' },
  { id: 'retumbo', name: 'Hodgdon Retumbo',          idx: 163, chem: 'Single-Base Extruded', temp: 5, fpsF: '~0.16', meter: 3, vel: 5, avail: 'High',     note: 'Extreme overbore magnum benchmark (7 PRC, 300 PRC, 28 Nosler).' },
  { id: 'n570',    name: 'Vihtavuori N570',          idx: 167, chem: 'Double-Base Extruded', temp: 4, fpsF: '~0.30', meter: 2, vel: 5, avail: 'High',     note: 'Coarse extruded velocity leader for 28 Nosler / 300 PRC heavy.' },
  { id: 'us869',   name: 'Hodgdon US869',            idx: 174, chem: 'Standard Ball',        temp: 2, fpsF: '~0.90', meter: 5, vel: 5, avail: 'Moderate', note: 'Ultra-slow ball for extreme overbores (300 RUM / 28 Nosler); LRM req.' }
];

export const CARTRIDGES = [
  { id: '65cm',   name: '6.5 Creedmoor',           cap: 52.5, bore: 0.264, wt: 143, bbl: 22 },
  { id: '65prc',  name: '6.5 PRC',                 cap: 66.5, bore: 0.264, wt: 147, bbl: 24 },
  { id: '7prc',   name: '7mm PRC',                 cap: 81.0, bore: 0.284, wt: 175, bbl: 24 },
  { id: '308',    name: '.308 Winchester',         cap: 56.0, bore: 0.308, wt: 168, bbl: 20 },
  { id: '3006',   name: '.30-06 Springfield',      cap: 68.0, bore: 0.308, wt: 180, bbl: 22 },
  { id: '300wm',  name: '.300 Winchester Magnum',  cap: 92.0, bore: 0.308, wt: 200, bbl: 24 },
  { id: '300prc', name: '.300 PRC',                cap: 95.5, bore: 0.308, wt: 215, bbl: 24 },
  { id: '300wsm', name: '.300 WSM',                cap: 80.0, bore: 0.308, wt: 190, bbl: 24 },
  { id: '270win', name: '.270 Winchester',         cap: 67.0, bore: 0.277, wt: 140, bbl: 22 },
  { id: '7mm08',  name: '7mm-08 Remington',        cap: 54.0, bore: 0.284, wt: 145, bbl: 22 },
  { id: '280ai',  name: '.280 Ackley Improved',    cap: 72.0, bore: 0.284, wt: 162, bbl: 24 },
  { id: '7rm',    name: '7mm Remington Magnum',    cap: 82.0, bore: 0.284, wt: 168, bbl: 24 },
  { id: '28nos',  name: '28 Nosler',               cap: 97.0, bore: 0.284, wt: 180, bbl: 26 },
  { id: '243win', name: '.243 Winchester',         cap: 54.0, bore: 0.243, wt: 100, bbl: 22 },
  { id: '6cm',    name: '6mm Creedmoor',           cap: 51.5, bore: 0.243, wt: 108, bbl: 22 },
  { id: '2506',   name: '.25-06 Remington',        cap: 66.0, bore: 0.257, wt: 115, bbl: 24 },
  { id: '223',    name: '.223 Remington (Heavy)',  cap: 30.5, bore: 0.224, wt: 77,  bbl: 20 },
  { id: '223lt',  name: '.223 Remington (55 gr)',  cap: 30.5, bore: 0.224, wt: 55,  bbl: 20 },
  { id: '22250',  name: '.22-250 Remington',       cap: 44.5, bore: 0.224, wt: 55,  bbl: 22 },
  { id: '338wm',  name: '.338 Winchester Magnum',  cap: 86.0, bore: 0.338, wt: 225, bbl: 24 },
  { id: 'custom', name: 'Custom / Wildcat Cartridge', cap: 60.0, bore: 0.284, wt: 150, bbl: 22 }
];

export const STARTER_POWDER_IDS = [
  'varget', 'h4895', 'n140', 'stmatch', 'h4350', 'st65', 'n555',
  'h4831sc', 'n160', 'sthd', 'h1000', 'n565', 'retumbo'
];

export function idealBurnIndex(capH2O, boreIn, bulletGr, bblIn, isMono) {
  const capEff = isMono ? capH2O * 0.95 : capH2O;
  const overbore = capEff / (boreIn * boreIn);
  const sd = bulletGr / (7000 * boreIn * boreIn);
  const raw = -146.89 + 52.41 * Math.log(Math.max(100, overbore)) + 51.79 * Math.log(Math.max(0.08, sd)) + 1.02 * (bblIn - 22);
  return {
    idealIdx: Math.max(82, Math.min(174, raw)),
    overbore,
    sd
  };
}

export function scorePowder(pw, idealIdx, priority) {
  const diff = pw.idx - idealIdx;
  const absDiff = Math.abs(diff);

  let burnScore = 100 * Math.exp(-0.5 * (diff / 9.5) ** 2);
  if (diff < -10) burnScore *= 0.85;

  let fitLabel = 'Optimal Match';
  let fitClass = 'badge-pass';
  if (absDiff > 16) {
    fitLabel = diff < 0 ? 'Too Fast (Pressure/Low Fill)' : 'Too Slow (Compressed/Low MV)';
    fitClass = 'badge-fail';
  } else if (absDiff > 8) {
    fitLabel = diff < 0 ? 'Workable (Faster Side)' : 'Workable (Slower Side)';
    fitClass = 'badge-warn';
  }

  const tempScore = (pw.temp / 5) * 100;
  const meterScore = (pw.meter / 5) * 100;
  const velScore = (pw.vel / 5) * 100;
  const availScore = pw.avail === 'High' ? 100 : (pw.avail === 'Moderate' ? 75 : 25);

  const weights = {
    hunting:  { burn: 0.52, temp: 0.28, avail: 0.10, vel: 0.06, meter: 0.04 },
    velocity: { burn: 0.50, temp: 0.14, avail: 0.08, vel: 0.24, meter: 0.04 },
    metering: { burn: 0.48, temp: 0.18, avail: 0.08, vel: 0.04, meter: 0.22 },
    instock:  { burn: 0.48, temp: 0.20, avail: 0.24, vel: 0.04, meter: 0.04 }
  }[priority] || { burn: 0.52, temp: 0.28, avail: 0.10, vel: 0.06, meter: 0.04 };

  let total = weights.burn * burnScore + weights.temp * tempScore + weights.avail * availScore + weights.vel * velScore + weights.meter * meterScore;
  if (absDiff > 16) total = Math.min(total, 42);
  return { ...pw, diff, absDiff, burnScore, total, fitLabel, fitClass };
}

export function rankPowders(pool, { cap, bore, wt, bbl, isMono, priority, hideScarce, ownedSet, catalogOnly }) {
  const phys = idealBurnIndex(cap, bore, wt, bbl, isMono);
  let list = [...pool].sort((a, b) => a.idx - b.idx);
  if (catalogOnly && ownedSet) list = list.filter(p => ownedSet.has(p.id));
  if (hideScarce && !catalogOnly) list = list.filter(p => p.avail !== 'Scarce');
  const ranked = list.map(p => scorePowder(p, phys.idealIdx, priority)).sort((a, b) => b.total - a.total);
  return { phys, ranked };
}
