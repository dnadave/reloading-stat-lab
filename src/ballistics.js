// G7 Point-Mass RK2 Trajectory Integrator with ICAO Density Altitude Scaling

export const Ballistics = (() => {
  const G7 = [
    [0.00, 0.1198], [0.50, 0.1197], [0.70, 0.1196], [0.80, 0.1194],
    [0.85, 0.1194], [0.90, 0.1200], [0.925, 0.1210], [0.95, 0.1260],
    [0.975, 0.1500], [1.00, 0.2500], [1.025, 0.3500], [1.05, 0.3800],
    [1.10, 0.4015], [1.15, 0.4043], [1.20, 0.4034], [1.30, 0.3940],
    [1.40, 0.3810], [1.50, 0.3663], [1.60, 0.3520], [1.80, 0.3255],
    [2.00, 0.3016], [2.20, 0.2810], [2.40, 0.2625], [2.60, 0.2460],
    [2.80, 0.2310], [3.00, 0.2175], [3.50, 0.1890], [4.00, 0.1670]
  ];

  function cdG7(mach) {
    if (mach <= G7[0][0]) return G7[0][1];
    for (let i = 1; i < G7.length; i++) {
      if (mach <= G7[i][0]) {
        const t = (mach - G7[i - 1][0]) / (G7[i][0] - G7[i - 1][0]);
        return G7[i - 1][1] + t * (G7[i][1] - G7[i - 1][1]);
      }
    }
    return G7[G7.length - 1][1];
  }

  const K_DRAG_SL = 0.0023769 * Math.PI * 32.17405 / (8 * 144);
  const A_SOUND_SL = 1116.45;
  const G_ACCEL = 32.17405;

  function simulate(mv, bcG7, maxYds, fixedZeroSlope = null, densityAltFt = 0) {
    const h = Math.max(-2000, Math.min(20000, densityAltFt || 0));
    const tRatio = 1 - 6.8755856e-6 * h;
    const rhoRatio = Math.pow(tRatio, 4.25588);
    const kDrag = K_DRAG_SL * rhoRatio;
    const aSound = A_SOUND_SL * Math.sqrt(tRatio);

    const dt = 0.002;
    let x = 0, y = 0, vx = mv, vy = 0, t = 0;
    const targetFt = maxYds * 3;
    let y100 = null;

    while (x < targetFt && t < 5.0) {
      const v = Math.hypot(vx, vy);
      const drag1 = kDrag * cdG7(v / aSound) * v / bcG7;
      const ax1 = -drag1 * vx;
      const ay1 = -drag1 * vy - G_ACCEL;
      const vxMid = vx + 0.5 * ax1 * dt;
      const vyMid = vy + 0.5 * ay1 * dt;
      const vMid = Math.hypot(vxMid, vyMid);
      const drag2 = kDrag * cdG7(vMid / aSound) * vMid / bcG7;
      const ax2 = -drag2 * vxMid;
      const ay2 = -drag2 * vyMid - G_ACCEL;

      const xNext = x + vxMid * dt;
      const yNext = y + vyMid * dt;
      if (y100 === null && xNext >= 300) {
        const f = (300 - x) / (xNext - x);
        y100 = y + f * (yNext - y);
      }
      if (xNext >= targetFt) {
        const f = (targetFt - x) / (xNext - x);
        const yEnd = y + f * (yNext - y);
        const tEnd = t + f * dt;
        const vEnd = v + f * (Math.hypot(vx + ax2 * dt, vy + ay2 * dt) - v);
        const shFt = 1.5 / 12;
        const zeroSlope = fixedZeroSlope !== null
          ? fixedZeroSlope
          : (((y100 !== null ? y100 : yEnd) - shFt) / 300);
        const relYFt = yEnd - (shFt + zeroSlope * targetFt);
        const lagTime = Math.max(0, tEnd - targetFt / mv);
        const windInPerMph = 1.46667 * lagTime * 12;
        return { distYds: maxYds, tof: tEnd, vImpact: vEnd, dropIn: -relYFt * 12, windInPerMph, zeroSlope, rhoRatio };
      }
      x = xNext; y = yNext;
      vx += ax2 * dt; vy += ay2 * dt;
      t += dt;
    }
    return { distYds: maxYds, tof: t, vImpact: Math.hypot(vx, vy), dropIn: 0, windInPerMph: 0, zeroSlope: 0, rhoRatio };
  }

  function analyzeAt(mv, bcG7, distYds, densityAltFt = 0) {
    const base = simulate(mv, bcG7, distYds, null, densityAltFt);
    const plus = simulate(mv + 10, bcG7, distYds, base.zeroSlope, densityAltFt);
    const minus = simulate(Math.max(500, mv - 10), bcG7, distYds, base.zeroSlope, densityAltFt);
    const dDropPerFps = Math.abs(minus.dropIn - plus.dropIn) / 20;
    return { ...base, dDropPerFps };
  }

  return { analyzeAt };
})();
