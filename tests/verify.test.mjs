import assert from 'node:assert/strict';
import fs from 'node:fs';
import { StatMath, SampleSize, parseVelocities } from '../src/math.js';
import { Ballistics } from '../src/ballistics.js';
import { BASE_POWDERS, CARTRIDGES, STARTER_POWDER_IDS, rankPowders } from '../src/powders.js';

// 1. Exact Chi-Square 95% CI multipliers
const ci3 = StatMath.sdCiBounds(1.0, 2, 0.05);
assert.ok(Math.abs(ci3.lo - 0.521) < 0.002 && Math.abs(ci3.hi - 6.285) < 0.005, 'n=3 1D CI mismatch');
const ci30 = StatMath.sdCiBounds(1.0, 58, 0.05);
assert.ok(Math.abs(ci30.lo - 0.847) < 0.002 && Math.abs(ci30.hi - 1.222) < 0.002, 'n=30 2D CI mismatch');

// 2. Gamma unbiasing factor c(df)
assert.ok(Math.abs(StatMath.unbiasC(4) - 0.9400) < 0.001, 'unbiasC(4) mismatch');
assert.ok(Math.abs(StatMath.unbiasC(18) - 0.9862) < 0.001, 'unbiasC(18) mismatch');

// 3. Exact non-central hit probability vs analytical Rayleigh isotropic case
for (const R of [1, 2, 4]) {
  const exact = 1 - Math.exp(-(R * R) / 2);
  const calc = StatMath.hitProbCircle(R, 1, 1, 0, 0);
  assert.ok(Math.abs(calc - exact) < 1e-6, `hitProbCircle R=${R} error too large`);
}

// 4. Sample Size exact solvers (alpha=0.05, 80% power, 2-sided)
assert.equal(SampleSize.solveFTestN(1.45, 0.05, 0.80, 2, true).n, 30);
assert.equal(SampleSize.solveFTestN(2.00, 0.05, 0.80, 2, true).n, 10);
assert.equal(SampleSize.solveCiWidthN(35, 0.05, false).n, 30);
assert.equal(SampleSize.solveTTestN(15, 12, 0.05, 0.80, 2, 'two').n, 12);

// 5. Athlon Rangecraft CSV parser
assert.deepEqual(parseVelocities('Shot,Velocity (fps),KE\n1,2861,2601\n2,2854,2588\n3,2869,2615'), [2861, 2854, 2869]);
assert.deepEqual(parseVelocities('1, 2861\n2, 2854\n3, 2869'), [2861, 2854, 2869]);

// 6. G7 Ballistics + Density Altitude scaling
const sl = Ballistics.analyzeAt(2720, 0.315, 600, 0);
const mtn = Ballistics.analyzeAt(2720, 0.315, 600, 8000);
assert.ok(Math.abs(sl.dropIn - 84.7) < 1.5, `Sea-level 6.5 CM 600y drop unexpected: ${sl.dropIn}`);
assert.ok(mtn.vImpact > sl.vImpact + 150, 'Mountain DA should preserve >150 fps more velocity at 600y');
assert.ok(mtn.windInPerMph < sl.windInPerMph * 0.8, 'Mountain DA should cut wind drift >20%');

// 7. Powder Selector physics & catalog mode
const cm = CARTRIDGES.find(c => c.id === '65cm');
const cmRank = rankPowders(BASE_POWDERS, {
  cap: cm.cap, bore: cm.bore, wt: cm.wt, bbl: cm.bbl, isMono: false, priority: 'hunting', hideScarce: false, catalogOnly: false
});
assert.ok(['n555', 'st65', 'h4350'].includes(cmRank.ranked[0].id), `Unexpected 6.5 CM #1: ${cmRank.ranked[0].name}`);

const prc = CARTRIDGES.find(c => c.id === '7prc');
const prcCat = rankPowders(BASE_POWDERS, {
  cap: prc.cap, bore: prc.bore, wt: prc.wt, bbl: prc.bbl, isMono: false, priority: 'hunting', hideScarce: false,
  ownedSet: new Set(STARTER_POWDER_IDS), catalogOnly: true
});
assert.equal(prcCat.ranked[0].id, 'h1000', '7 PRC starter catalog #1 should be H1000');

// 8. HTML DOM ID integrity check against src/app.js
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const appJs = fs.readFileSync(new URL('../src/app.js', import.meta.url), 'utf8');
const ids = [...new Set([...appJs.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map(m => m[1]))];
const missing = ids.filter(id => !html.includes(`id="${id}"`));
assert.deepEqual(missing, [], `Missing DOM IDs in index.html: ${missing.join(', ')}`);

console.log(`ALL TESTS PASSED (${ids.length} DOM IDs, ${BASE_POWDERS.length} powders, ${CARTRIDGES.length} cartridges, exact stats & G7 DA verified).`);
