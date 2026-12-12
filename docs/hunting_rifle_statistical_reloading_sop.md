# Statistical Reloading & Load Development SOP
**Platform:** Bolt-Action Hunting Rifle (Light / Medium Contour Barrel — Field & Cold-Bore Priority)  
**Scope:** Cartridge-Agnostic, Reusable Standard Operating Procedure  
**Bench & Range Instrumentation:** Athlon Rangecraft Velocity PRO Radar Chronograph · Frankford Arsenal Digital Scale (0.1 gr) · Coordinate Target App (Ballistic-X / OnTarget / SubMOA) · NZ Maker DIY Induction Annealer · RCBS Summit Single-Stage Press

---

## 1. Executive Summary & Core Philosophy

Traditional handloading methods—3-shot group ladders, 5-shot Optimal Charge Weight (OCW) strings, and 1-shot Satterlee velocity "flat spot" tests—fail on basic inferential statistics. Under an isotropic bivariate normal dispersion model, small sample sizes create **massive sampling noise** that routinely fabricates phantom "accuracy nodes" and "velocity flat spots" out of pure random chance, wasting barrel life and masking real hunting risks (such as cold-bore shift, thermal walk, or pressure margins).

This SOP replaces folklore with **modern statistical experimental design** tailored specifically to lightweight/medium-contour hunting rifles:

1. **Control bench variance first (SPC)** using your analytical balance, annealer, and seating-force press so bench noise does not masquerade as rifle dispersion.
2. **Test the right response variables**: Track **Pooled Radial Standard Deviation ($\hat{\sigma}$)**, **Mean Radius (MR)**, **95% Containment Radius ($R_{95}$)**, **Velocity SD ($s_v$)**, and **Cold-Bore Offset ($\delta_{\text{CB}}$)**—never cherry-picked 3-shot Extreme Spread (ES).
3. **Respect barrel thermodynamics via Composite Testing**: Instead of overheating a sporter barrel with continuous 20-shot strings, aggregate **cooled hunting-length strings (3–5 shots)** anchored to each target's exact **Point of Aim (POA)**.
4. **Prevent confounding with Blocking & Randomization**: Whenever comparing two loads (seating depth, powder charge, primer), fire them **interleaved in randomized blocks** rather than sequentially.
5. **Use pre-registered Pass / Tune / Abort decision gates**: Typical total round count from bare components to verified hunting load is **65–115 rounds**, preserving barrel life by aborting poor bullet/barrel matches after just 10 screening shots.

```mermaid
flowchart TD
    P0["Phase 0: Mechanical Audit & Engineering Spec"] --> P1["Phase 1: Pressure & Velocity Slope (10-12 rds)"]
    P1 --> P2["Phase 2: Viability Screening (10 rds, Cooled Strings)"]
    P2 --> G1{"Decision Gate 1 (95% CI on MR & Vel SD)"}
    G1 -->|"PASS (Meets Spec)"| P4["Phase 4: 30-Rd Composite Validation & Cold-Bore Study"]
    G1 -->|"MARGINAL (Close to Spec)"| P3["Phase 3: Blocked Tuning — Coarse Jump / Macro Charge (30 rds)"]
    G1 -->|"FAIL (95% LCL > Limit)"| SW["Abort Early: Change Bullet (1st) or Powder (2nd)"]
    SW --> P1
    P3 --> G2{"Decision Gate 2 (F-Test & Robustness Check)"}
    G2 -->|"PASS"| P4
    G2 -->|"FAIL"| SW
    P4 --> P5["Phase 5: Temp Sensitivity, Mag Creep & Ballistic Truing (15-20 rds)"]
    P5 --> P6["Phase 6: Production SPC & Lot-to-Lot Control"]
```

---

## 2. Statistical Foundations: Why Small Samples Lie

### 2.1 The 2D Dispersion Model (Bivariate Normal / Rayleigh)
Model shot impacts relative to true Point of Impact (POI) as independent normal errors $(X, Y) \sim \mathcal{N}((\mu_x, \mu_y), \sigma^2 I_2)$. The radial distance $R = \sqrt{(X-\mu_x)^2 + (Y-\mu_y)^2}$ follows a **Rayleigh($\sigma$)** distribution with exact population metrics:

| Metric | Formula | Multiplier of $\sigma$ | Practical Meaning |
| :--- | :--- | :---: | :--- |
| **Radial Sigma ($\hat{\sigma}$)** | $\sqrt{\dfrac{\sum_{i=1}^n \left[(x_i-\bar{x})^2 + (y_i-\bar{y})^2\right]}{2(n-1)}}$ | $1.000\,\sigma$ | Fundamental dispersion parameter ($df = 2(n-1)$) |
| **CEP50** | $\sigma\sqrt{2\ln 2}$ | $1.177\,\sigma$ | Radius containing 50% of shots |
| **Mean Radius (MR)** | $\sigma\sqrt{\pi/2}$ | $1.253\,\sigma$ | Average distance from group centroid (uses all $n$ shots) |
| **R90** | $\sigma\sqrt{2\ln 10}$ | $2.146\,\sigma$ | Radius containing 90% of shots |
| **R95** | $\sigma\sqrt{2\ln 20}$ | $2.448\,\sigma$ | Radius containing 95% of shots (vital-zone planning) |
| **Extreme Spread (ES)** | $\max_{i,j}\sqrt{(x_i-x_j)^2+(y_i-y_j)^2}$ | Grows with $n$! | Noisy order statistic; discards $n-2$ shots |

> [!IMPORTANT]
> **Why Mean Radius & $\hat{\sigma}$ beat Extreme Spread:** ES grows mechanically as sample size increases—for the *exact same rifle* ($\sigma = 1.0$), expected ES jumps from $2.41\,\sigma$ ($n=3$) to $3.07\,\sigma$ ($n=5$) to $3.81\,\sigma$ ($n=10$) to $4.80\,\sigma$ ($n=30$). Meanwhile, $\hat{\sigma}$ and MR converge steadily toward fixed true values and leverage **every shot** with $df = 2(n-1)$ degrees of freedom.

### 2.2 Exact Confidence Intervals & Statistical Power Reference Table
All values below are exact Chi-Square / F-distribution limits (verified analytically; ES percentiles verified via 20,000-trial Monte Carlo for $\sigma = 1.0$).

| Shots ($n$) | Velocity SD 95% CI ($df=n-1$) | 2D Radial $\hat{\sigma}$ 95% CI ($df=2n-2$) | Expected ES ($\sigma=1$) [5th–95th %] | Min Ratio for $p<0.05$ (2D Dispersion / 1D Vel SD) | Ratio Needed for 80% Power (2D / 1D) |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **3** | $[0.52\,s,\; 6.29\,s]$ | $[0.60\,\hat{\sigma},\; 2.87\,\hat{\sigma}]$ | $2.41\;[1.08,\; 3.98]$ | $3.10\times$ / $6.24\times$ | $4.88\times$ / $12.49\times$ |
| **5** | $[0.60\,s,\; 2.87\,s]$ | $[0.68\,\hat{\sigma},\; 1.92\,\hat{\sigma}]$ | $3.07\;[1.79,\; 4.52]$ | $2.11\times$ / $3.10\times$ | $2.87\times$ / $4.88\times$ |
| **10** | $[0.69\,s,\; 1.83\,s]$ | $[0.76\,\hat{\sigma},\; 1.48\,\hat{\sigma}]$ | $3.81\;[2.67,\; 5.11]$ | $1.61\times$ / $2.01\times$ | $1.97\times$ / $2.68\times$ |
| **15** | $[0.73\,s,\; 1.58\,s]$ | $[0.79\,\hat{\sigma},\; 1.35\,\hat{\sigma}]$ | — | $1.46\times$ / $1.73\times$ | $1.71\times$ / $2.17\times$ |
| **20** | $[0.76\,s,\; 1.46\,s]$ | $[0.82\,\hat{\sigma},\; 1.29\,\hat{\sigma}]$ | $4.45\;[3.42,\; 5.62]$ | $1.38\times$ / $1.59\times$ | $1.58\times$ / $1.93\times$ |
| **30** | $[0.80\,s,\; 1.34\,s]$ | $[0.85\,\hat{\sigma},\; 1.22\,\hat{\sigma}]$ | $4.80\;[3.84,\; 5.89]$ | $1.30\times$ / $1.45\times$ | $1.45\times$ / $1.70\times$ |
| **50** | $[0.84\,s,\; 1.25\,s]$ | $[0.88\,\hat{\sigma},\; 1.16\,\hat{\sigma}]$ | — | $1.22\times$ / $1.33\times$ | $1.33\times$ / $1.50\times$ |

**Two critical takeaways from this table:**
1. **Why 1-shot velocity ladders fail:** If a rifle has a realistic $\sigma_v = 12\text{ fps}$ and powder sensitivity is $25\text{ fps/gr}$, a $0.2\text{ gr}$ charge step adds $+5\text{ fps}$ of true signal, while the difference between two single shots has random noise $\text{SD}(\Delta V) = \sqrt{2}\cdot 12 = 17.0\text{ fps}$ ($3.4\times$ larger than the signal). Over **38%** of consecutive pairs will randomly invert or appear "flat."
2. **Why $n=10$ is the minimum screening unit and $n=30$ is the validation standard:** At $n=10$, a 95% CI on radial dispersion is tight enough ($\pm\sim 25\text{–}48\%$) to kill bad loads immediately; at $n=30$, both dispersion ($[0.85, 1.22]$) and velocity SD ($[0.80, 1.34]$) are tightly pinned down without burning out a hunting barrel.

### 2.3 POA-Anchored vs. Centroid-Anchored Composite Analysis (Lightweight Barrel Solution)
To reach $n=10$ or $n=30$ without overheating a sporter barrel, fire $k$ cooled strings of $m$ shots (e.g., $10\times 3$ or $6\times 5$) onto separate POA-matched targets and record $(x_{gi}, y_{gi})$ relative to each target's exact **Point of Aim (POA)**:

- **Total POA-Anchored Radial Sigma** (captures intrinsic rifle dispersion **plus** zero/cold-bore/thermal drift across strings):
  $$\hat{\sigma}_{\text{POA}} = \sqrt{\frac{1}{2N}\sum_{g=1}^{k}\sum_{i=1}^{n_g}\left(x_{gi}^2 + y_{gi}^2\right)} \quad (df = 2N,\;\text{or }\hat{\sigma}_{\text{total}}\text{ around grand mean with }df=2N-2)$$
- **Pooled Within-String Radial Sigma** (isolates pure intrinsic dispersion by centering each string on its own mean $(\bar{x}_g, \bar{y}_g)$):
  $$\hat{\sigma}_{\text{within}} = \sqrt{\frac{1}{2(N-k)}\sum_{g=1}^{k}\sum_{i=1}^{n_g}\left[(x_{gi}-\bar{x}_g)^2 + (y_{gi}-\bar{y}_g)^2\right]} \quad (df = 2(N-k))$$
- **Drift Diagnostic (One-Way ANOVA F-test on String Centroids):** If between-string variance significantly exceeds within-string variance ($p < 0.05$), stop blaming powder charges—you have **scope mount shift, action bedding stress, parallax/shooter inconsistency, or barrel thermal walk**.

### 2.4 Sample Size Planning Equations (Implemented in Tab 3 of the Calculator)
Before loading test ammo, size your experiment ($n$ shots per candidate load) to avoid running underpowered coin flips or burning unnecessary barrel life:

1. **A/B 2D Dispersion Comparison** (detect true ratio $r = \sigma_{\text{worse}} / \sigma_{\text{better}}$ at significance $\alpha$ and power $1-\beta$):
   $$\text{Find smallest } n \ge 3 \text{ with } df = 2(n-1) \text{ such that } 1 - F_{\text{CDF}}\!\left(\frac{F_{\text{crit}}(\alpha, df, df)}{r^2},\; df,\; df\right) \ge 1 - \beta$$
2. **A/B 1D Velocity SD Comparison** (detect true ratio $r = s_{\text{worse}} / s_{\text{better}}$):
   $$\text{Same exact F-power inequality using } df = n - 1 \text{ (requires roughly } 2\times \text{ as many shots as 2D dispersion!)}$$
3. **Mean Velocity Shift / Lot-Change Test** (detect true MV shift $\Delta V$ given expected $\sigma_v$):
   $$n_{\text{per load}} \ge 2\left(t_{1-\alpha/2,\,2n-2} + t_{1-\beta,\,2n-2}\right)^2 \left(\frac{\sigma_v}{\Delta V}\right)^2 \quad (\text{or half for 1-sample vs. fixed } n_0\text{ baseline})$$
4. **Precision Estimation Width (95% CI Upper-Bound Margin $+\delta\%$):**
   $$\text{Find smallest } n \text{ such that } \sqrt{\frac{df}{\chi^2_{\alpha/2,\,df}}} \le 1 + \delta \quad (df = 2(n-1) \text{ for 2D MR/}\hat{\sigma},\;\; df = n-1 \text{ for 1D Vel SD})$$

---

## 3. Bench-Side Statistical Process Control (SPC)

Before firing a test round, lock down bench inputs so ammunition manufacturing variance is $<10\%$ of total system variance.

### 3.1 Hunting Component Selection (Terminal Performance First)
- **Bullet**: Choose based on **terminal impact velocity** at your maximum ethical hunting distance (not just BC):
  - Monolithic copper (Barnes LRX/TTSX, Hammer, Cutting Edge): target $\ge 1,800\text{–}2,000\text{ fps}$ impact velocity.
  - Bonded / heavy cup-and-core (AccuBond, Terminal Ascent, ELD-X, Berger Hybrid Hunter): target $\ge 1,600\text{–}1,800\text{ fps}$ impact velocity.
  - Verify gyroscopic stability $SG \ge 1.5$ at coldest expected hunting temperature and lowest elevation (highest air density).
- **Powder (Use Tab 1: Powder Selector)**: Select a **temperature-stable** propellant matched to your cartridge's overbore–mass ratio ($V_{\text{H}_2\text{O}}\cdot W / d^4$) and barrel length—either from the full 42-powder database or from **your available powder shelf**.
  - Prioritize **single-base extruded** (e.g., Hodgdon Extreme H4350/Varget/H1000/H4831SC at $\sim 0.14\text{ fps}/^\circ\text{F}$, Vihtavuori N1xx) or **temp-stabilized ball / modern Vihtavuori N5xx** (Winchester StaBALL Match / 6.5 / HD, N555 / N565 / N568) over high-nitroglycerin double-base/standard ball powders ($0.8\text{–}1.5\text{ fps}/^\circ\text{F}$ and sub-zero grain embrittlement risk). Note that **Alliant Reloder** canister powders remain scarce due to 2024–2026 military allocation.
  - *Fill-Ratio Evidence (Applied Ballistics Vol. 2):* Target **88%–102% case fill** for velocity efficiency and ignition uniformity, but do **not** dogmatically reject an 82%–87% fill load if Phase 2/4 velocity SD passes spec (controlled testing across 5 cartridges showed mixed SD outcomes between 80% and 100% fill). Avoid heavily compressed loads that creep COAL in hunting magazines.
- **Brass**: Single manufacturer, **single lot**, identical firing count. Never mix headstamps or firing counts in a statistical test.

### 3.2 Standardized Brass Prep & Loading Tolerances
| Process Step | Target Specification (Hunting Rifle) | Rationale & SPC Check |
| :--- | :--- | :--- |
| **Annealing (NZ Maker DIY Induction)** | Calibrate dwell time with **750°F Tempilaq** inside neck on 3 sacrificial cases per brass lot; anneal **every firing** | Controlled 2026 160-round 7.62×51 testing confirmed every-firing annealing tightens seating/extraction force and lowers MV SD by ~15–20%. |
| **Full-Length Sizing (RCBS Summit)** | **0.002"–0.003" shoulder bump** from fire-formed chamber baseline | Hunting reliability beats tight 0.001" benchrest bump—prevents hard bolt lift in freezing/dusty conditions. Use positive shellholder stop & verify on 5 cases with stripped bolt. |
| **Neck Expansion (Mandrel)** | Sizing die + expander mandrel **0.002"–0.003" under bullet diameter** | Applied Ballistics Vol. 2 found minimal MV SD sensitivity across moderate neck tension; prioritize **0.002"–0.003" interference** to prevent magazine recoil bullet creep. |
| **Trimming & Chamfering** | Trim to SAAMI Trim-to-Length whenever longest case exceeds max minus 0.005"; uniform VLD inner chamfer | Keeps neck contact length consistent and prevents carbon ring pinch at throat. |
| **Priming** | Consistent crush depth **0.002"–0.005" below flush** | High primers cause misfires and velocity spikes; verify flush/sub-flush by touch or depth gauge. Use magnum primers for ball or slow magnum powders in cold weather. |
| **Powder Charging (Frankford Arsenal 0.1 gr)** | **$\pm 0.1\text{ gr}$** on warmed-up scale, verified with check weight every 10–15 rounds | Pure $\pm 0.1\text{ gr}$ quantization adds ~0.2–0.5 fps in quadrature; AB Vol. 2 live-fire testing measured a real-world **1–3 fps SD** edge for 0.02 gr scales due to dispenser overthrows/drift—which our check-weight & pan-lift protocol directly mitigates. |
| **Bullet Seating (RCBS Summit Tactile QC)** | Micrometer seater with sliding alignment sleeve; **segregate any tactile force outlier** (noticeably stiff or loose feel on handle) | Direct-feel overhead linkage makes neck-tension outliers obvious by hand. Segregated rounds become fouling/sighter shots, keeping test data clean. |
| **Seating Depth (CBTO)** | Hold **$\pm 0.001"$** via bullet comparator (spot-check every 5–10 rounds); magazine clearance **$\ge 0.020"$** | Catches compressed-powder springback or stop drift; guarantees reliable feeding under hunting stress. |

### 3.3 Equipment-Specific SPC Protocols (Your Bench & Range Gear)
- **Homemade Induction Annealer (NZ Maker / ZVS Plan — Thermal & Concentricity SPC):**
  1. **Lot-Specific Tempilaq Calibration:** Because a DIY ZVS induction annealer uses timed open-loop power rather than real-time inductive coupling sensing, **calibrate every brass brand/headstamp/lot** with **750°F Tempilaq** painted *inside* the neck (and optionally 450°F–500°F below the shoulder to confirm case-head safety) on 3 sacrificial cases. Dial timer in **0.1-second steps** until 750°F melts cleanly at the neck/shoulder junction. Never judge by red glow under shop lights (ambient light shifts perceived color by $\pm 150^\circ\text{F}$).
  2. **Concentricity & Depth Insert:** Radial off-centering inside a helical ZVS work coil alters eddy-current heating dramatically. Use a snug, caliber-specific non-conductive collar/insert (ceramic/PTFE/glass tube) and repeatable base stop so every neck sits identically centered and at identical depth inside the coil.
  3. **ZVS Thermal & PSU Stabilization:** Power supply voltage sag and coil/MOSFET heating can shift output over a batch. Run **3–5 dummy warm-up cycles** (and confirm cooling water circulation if water-cooled) before annealing test brass. Anneal the entire test batch in **one continuous session** at a steady cadence (e.g., 1 case every 6–8 sec), and spot-check the last sacrificial case with 750°F Tempilaq on batches $>50$ cases.
- **RCBS Summit Single-Stage Press (Overhead C-Frame SPC):**
  1. **Positive-Stop Shoulder Bump Repeatability:** Because the Summit's overhead die linkage has a softer bottom-of-stroke feel than a cam-over O-frame press, eliminate lever-force variation by setting your FL sizing die for **firm positive shellholder contact** and dialing your exact $0.002"\text{–}0.003"$ bump with **Redding Competition Shellholders** (or careful die-stop indexing). Audit shoulder bump with a headspace comparator on the **1st, 5th, 15th, and last case** of every batch ($\pm 0.0005"$ target).
  2. **Die Alignment & Concentricity:** Take advantage of the stationary shellholder base by tightening the die lock ring *while the die is fully seated over a sized case* (or using a floating die lock ring / O-ring under the lock ring) and pairing it with a sliding-sleeve micrometer seating die (Forster Ultra / Redding Competition / SAC).
  3. **Tactile Seating-Force Outlier Screening:** Using the direct-feel lever (especially the short handle if equipped), pay close attention to seating effort on every round. Immediately pull any noticeably stiff or unusually light round into a separate "Foulers / Sighters" tray—never let a suspected neck-tension outlier contaminate a Phase 2–4 statistical test string.
- **Frankford Arsenal Digital Scale (Intellidropper / DS-750 / Platinum — Strain-Gauge SPC):**
  1. **Warm-up & Environment:** Power on **15–30 minutes** before charging; keep clear of cell phones, fluorescent fixtures, HVAC vents, and bench vibration.
  2. **Check-Weight Drift Audit:** Strain-gauge cells can drift $0.2\text{–}0.5\text{ gr}$ over a session. Place a calibrated check weight near your target charge (e.g., 50 gr / 5 g) every **10–15 rounds**; re-zero/re-calibrate immediately if drift exceeds $\pm 0.1\text{ gr}$.
  3. **Defeat Auto-Zero Deadband:** When hand-trickling on a 0.1 gr strain-gauge scale, tiny single-kernel drops can be absorbed by auto-zero tracking. Lift the pan briefly and set it back down to confirm the final reading, or run the Intellidropper powder-calibration routine and spot-check overthrows.
  4. **Statistical Reality Check:** Pure $\pm 0.1\text{ gr}$ quantization adds only $\sim 0.2\text{–}0.5\text{ fps}$ in quadrature, while Applied Ballistics Vol. 2 live-fire tests showed a real-world **1–3 fps SD** gap vs. 0.02 gr lab balances when dispenser overthrows/drift go unchecked. Checking zero every 10–15 rounds closes most of that gap at zero equipment cost.
- **Athlon Rangecraft Velocity PRO Radar Chronograph (Zero-Contact Advantage):**
  1. **Simultaneous Paired Data:** Zero barrel attachment means zero barrel harmonic or POI shift. Run it continuously during **every shot of Phases 1–6** so velocity $(v_i)$ and target coordinates $(x_i, y_i)$ are always paired on the exact same shots.
  2. **Placement & Muzzle Brake Blast:** Position 6–15 inches to the side and slightly behind muzzle-brake ports so lateral blast does not rock the tripod or trigger false reads. Select the Rifle velocity profile (1,700–5,000 fps) and enter exact bullet weight.
  3. **Direct CSV Export:** Export session shot strings from the Athlon app and paste directly into **Tab 2** of the interactive HTML calculator (which auto-detects CSV velocity columns).

---

## 4. The 6-Phase Statistically Gated Load Development Plan

### Phase 0: Mechanical Audit & Pre-Registered Engineering Spec (0 Load-Dev Rounds)
1. **Rifle Audit**: Torque action screws and scope rings/base to manufacturer spec with a calibrated torque wrench; witness-mark screws with a paint pen. Confirm barrel free-float clearance under bipod load (dollar-bill/business-card check).
2. **Bore State & New-Barrel Speed-Up Gate**: Start from a known, repeatable bore condition (clean to bare metal, then fire **5–10 fouling shots** to settle copper equilibrium). **Brand-new barrels** commonly accelerate by **30–80+ fps** over their first **100–200 rounds**; do not finalize long-range ballistic dope until velocity stabilizes (re-verify MV over the Athlon Rangecraft at ~150 rounds).
3. **Measure Physical Constraints**:
   - **Magazine Max COAL** (measure internal box length minus $0.020"$ feeding clearance).
   - **Touch/Jam CBTO**: Use the stripped-bolt (Wheeler) method repeated **5 times** on separate bullets to verify $\pm 0.001"$ repeatability.
4. **Pre-Register Pass/Fail Acceptance Criteria** (write these down *before* shooting to prevent p-hacking):

| Parameter | Typical Hunting Rifle Spec (≤500 yds) | Extended-Range Hunting Spec (500–800 yds) |
| :--- | :---: | :---: |
| **True Mean Radius (MR)** | $\le 0.45\text{ MOA}$ ($\hat{\sigma} \le 0.36\text{ MOA}$) | $\le 0.35\text{ MOA}$ ($\hat{\sigma} \le 0.28\text{ MOA}$) |
| **95% Containment Radius ($R_{95}$)** | $\le 0.88\text{ MOA}$ (1.76 MOA diam.) | $\le 0.69\text{ MOA}$ (1.37 MOA diam.) |
| **Velocity SD ($s_v$)** | $\le 15\text{ fps}$ (95% UCL $\le 20\text{ fps}$) | $\le 10\text{ fps}$ (95% UCL $\le 14\text{ fps}$) |
| **Cold-Bore Shift ($\delta_{\text{CB}}$)** | $\le 0.35\text{ MOA}$ (or characterized & zeroed to CB) | $\le 0.25\text{ MOA}$ (characterized & zeroed to CB) |
| **Pressure Safety Margin** | $\ge 2.5\text{–}3.0\%$ charge below first pressure sign | $\ge 2.5\text{–}3.0\%$ charge below first pressure sign |

---

### Phase 1: Safe Pressure Ceiling & Velocity Slope Discovery (10–12 Rounds)
**Objective:** Measure empirical velocity-per-grain slope ($\beta_1$) and locate the safe working pressure ceiling. **Do NOT look for accuracy nodes or velocity flat spots here.**

1. **Seating Depth**: Start at a conservative, magazine-compatible jump—**0.020"–0.030" off lands** for lead-core bullets, or **0.050" off lands** for monolithic copper bullets (or Max Mag COAL $- 0.020"$, whichever is shorter).
2. **Charge Matrix**: Load **1 round per charge weight** in **~0.8%–1.0% increments** (e.g., 0.3 gr in a 35 gr case; 0.5 gr in a 60 gr case) from book mid-low load up to published max (+1–2% *only* if brass/bolt/velocity remain well within safe margins).
3. **Range Execution**: Fire slowest to fastest over the chronograph. Cool barrel slightly every 3–4 shots so chamber heat does not artificially spike pressure on top charges. Inspect **every fired case** before firing the next charge:
   - **Hard STOP signs**: Heavy bolt lift / "clicker" at top of bolt throw, bright ejector swipe/smear, flattened/cratered primer edges with zero radius, case-head expansion $\ge 0.0005"$ above mid-charge baseline, or sudden non-linear velocity jump above book max.
4. **Statistical Output**:
   - Fit Ordinary Least Squares (OLS) line $V = \beta_0 + \beta_1 W$ using the interactive calculator. Record $\beta_1$ ($\text{fps/gr}$) and $R^2$ (typically $>0.95$).
   - Define **Safe Working Ceiling** = **2.5%–3.0% charge weight below the first pressure sign** (or published SAAMI max if no sign appeared).
   - Select **Candidate Charge $W_0$** near your target terminal velocity window inside the safe ceiling (typically 92–100% case fill).

---

### Phase 2: Rapid Viability Screening — Component Pair Check (10 Rounds)
**Objective:** Determine quickly whether this **bullet + powder + primer** combination is capable of meeting spec before spending 30–60 rounds tuning it.

1. **Load**: 10 rounds at Candidate Charge $W_0$ and default seating depth. Segregate any tactile seating-force outliers on the RCBS Summit into your fouler box.
2. **Thermal Protocol (Hunting Barrel)**: Fire in **cooled strings** (e.g., 3+3+4 shots or 2×5 shots) on separate POA-matched bullseyes. Wait between strings until the barrel ahead of the chamber returns to comfortable bare-hand hold ($\le \text{ambient} + 15^\circ\text{F}$; an IR thermometer or battery chamber chiller speeds this up).
3. **Measurement**: Capture chronograph velocity for all 10 shots and $(x_i, y_i)$ coordinates relative to each target's exact POA.
4. **Decision Gate 1 (Computed in HTML Calculator):**
   - **GREEN — PASS**: Observed $\text{MR} \le \text{Spec}$ (and 95% UCL is within $1.25\times$ Spec) **AND** Velocity SD $s_v \le \text{Spec}$.  
     *Action:* Skip unnecessary tuning! Advance directly to **Phase 4** (or run a quick 2-level seating depth robustness check if desired).
   - **YELLOW — MARGINAL**: Observed MR is within $1.0\times\text{–}1.35\times$ Spec, or Velocity SD is $15\text{–}22\text{ fps}$, while 95% CI still spans your target Spec.  
     *Action:* Advance to **Phase 3** structured tuning.
   - **RED — ABORT EARLY**: **95% Lower Confidence Limit (LCL) on Mean Radius already exceeds your maximum acceptable Spec** (meaning even if you were unlucky, the true capability of this combo cannot pass).  
     *Action:* **Stop immediately.** Do not waste 50 rounds tweaking 0.2 gr increments. Switch **bullet first** (different ogive/jacket/brand—the #1 driver of precision) or **powder second** (if velocity SD $> 25\text{ fps}$ with good brass prep), and re-enter Phase 1.

---

### Phase 3: Statistically Powered Tuning (Only If Needed — 30 Rounds per Factor)
> [!CAUTION]
> **Never tune in 0.2 gr charge steps or 0.003" seating steps.** Throat erosion advances the lands ~0.001"–0.002" every 50–100 hunting rounds, and small charge differences are statistically undetectable without $n > 100$ rounds per level. Tune only **macro, physically meaningful factors** using a **Randomized Complete Block Design (RCBD)**.

#### Sub-Phase 3A: Coarse Seating Depth Robustness Sweep (30 Rounds: 3 Depths × 10 Shots)
- **Factor Levels**: Choose 3 coarse jump depths spaced **0.030"–0.040" apart** (e.g., **0.020"**, **0.050"**, **0.080"** off lands; or if magazine-limited, Max Mag minus 0.020", 0.050", 0.080").
- **RCBD Firing Protocol**: Set up 3 identical POA targets (A, B, C) side-by-side at 100 yards. Fire **10 thermal blocks of 3 rounds**:
  - In each block, fire **1 shot of A, 1 shot of B, 1 shot of C** in a randomized permutation (e.g., Block 1: B–A–C; Block 2: C–B–A; etc.).
  - Cool the barrel to baseline between every 3-shot block.
  - *Why this works:* Every depth experiences the **exact same wind shifts, light changes, mirage, fouling progression, and shooter fatigue**, completely eliminating time-order confounding.
- **Statistical Decision Gate**:
  - Compare $\hat{\sigma}_A, \hat{\sigma}_B, \hat{\sigma}_C$ using the two-sided **F-test** ($df_1 = df_2 = 18$). **Multiple-Comparisons Guard:** Testing 3 pairwise comparisons inflates family-wise false-positive error to $14.3\%$ at $\alpha = 0.05$; apply **Bonferroni adjustment** ($\alpha_{\text{adj}} = 0.05/3 = 0.0167$, requiring $\hat{\sigma}_{\text{worse}}/\hat{\sigma}_{\text{better}} \ge 1.81\times$ at $n=10$, or size $n$ with the Bonferroni toggle in Tab 4).
  - **Robustness Rule (Hunting Priority):** If two adjacent depths (e.g., 0.050" and 0.080") are statistically indistinguishable and both meet spec, **choose the shorter jump (0.050")** so throat erosion naturally wears the chamber *into* the forgiving window over the barrel's life!

#### Sub-Phase 3B: Macro Charge or Primer A/B Test (Only if Velocity SD or Dispersion Still Marginal — 30 Rounds: 2 Levels × 15 Shots)
- **Factor Choice**:
  - If **Velocity SD is the bottleneck** ($s_v > 15\text{ fps}$): Keep charge fixed and compare **2 different primers** (e.g., match standard vs. magnum primer, or Fed 210M vs. CCI BR2), OR test a macro charge jump (**$-1.5\%$ to $-2.0\%$** vs. $W_0$) to check case-fill / pressure ignition stability.
  - Fire **15 interleaved blocks of 2 shots** (or 5 randomized blocks of 3+3 with cooling).
- **Statistical Test**: Run a two-sided **F-test** on velocity variance ($df=14,14$; requires SD ratio $\ge 1.73\times$ for $p<0.05$) and 2D radial variance ($df=28,28$; requires $\hat{\sigma}$ ratio $\ge 1.46\times$ for $p<0.05$). First check **Skewness & Excess Kurtosis** in Tab 2—if heavily skewed or outlier-contaminated, investigate bench/ignition causes before trusting an F-test variance ratio.

---

### Phase 4: 30-Round Composite Validation & Cold-Bore Study (30 Rounds)
**Objective:** Establish high-confidence true population parameters ($\text{MR}, \hat{\sigma}, R_{95}, \bar{v}, s_v$) and rigorously quantify **Cold-Bore Shift** and **Zero Stability**.

1. **Protocol**: Load 30 identical rounds of your winning recipe. Shoot them across **2–3 separate range sessions** as **10 cooled 3-shot strings** (or **6 cooled 5-shot strings**).
   - **Bore-State Tagging**:
     - Tag **Shot #1 of each cold string** as `CB-F` (Fouled Cold Bore) or `CB-C` (Clean Cold Bore, if the barrel was chemically cleaned prior to the session).
     - Tag Shots #2, #3, … as `WB` (Warm Bore).
   - **POA Discipline**: Shoot every string at an identical target bullseye at 100 yds (no dial adjustments during the 30-round test!). Record exact $(x_i, y_i)$ from POA and velocity $v_i$ for all 30 rounds.
2. **Statistical Analysis (Run all 4 checks in the HTML Calculator)**:
   - **Check 1 — Bias-Corrected Precision & Satterthwaite CIs**: Tab 3 applies exact Gamma unbiasing $c(df)$ to $\hat{\sigma}$, $\sqrt{n/(n-1)}$ bias correction to empirical Mean Radius, and **Welch–Satterthwaite effective $df_{\text{eff}}$** (with an Anisotropy F-test on $s_x$ vs. $s_y$) so wind or vertical stringing never produces falsely narrow CIs.
   - **Check 2 — Outlier & Normality Audit (Grubbs' Test + Kurtosis)**: Check if any velocity or radial impact is a statistical outlier ($p < 0.05$). **Never silently delete fliers**—correlate them against tactile seating feel, annealing batch notes, wind flags, or shooter call. Unexplained fliers count as part of your hunting rifle's real error budget!
   - **Check 3 — Cold-Bore Shift Test (Hotelling's $T^2$ / Two-Sample Welch $t$-Test)**:
     - Compare the centroid of Cold-Bore shots ($n_c = 6\text{–}10$) against Warm-Bore shots ($n_w = 20\text{–}24$) in both Windage ($X$) and Elevation ($Y$).
     - Also compare mean cold-bore velocity $\bar{v}_{\text{CB}}$ vs. warm-bore $\bar{v}_{\text{WB}}$ via Welch's $t$-test.
     - **Hunting Zeroing Rule**: If Cold-Bore shift is statistically significant ($p < 0.05$) and practically meaningful ($> 0.25\text{ MOA}$), **zero your hunting rifle to the Fouled Cold-Bore centroid** and hunt on a fouled bore! (Never hunt on an unverified freshly cleaned bore.)
   - **Check 4 — Zero / Session Drift Test**: Compare $\hat{\sigma}_{\text{POA}}$ vs. $\hat{\sigma}_{\text{within}}$. If $\hat{\sigma}_{\text{POA}} > 1.25\,\hat{\sigma}_{\text{within}}$ (confirmed by ANOVA $p < 0.05$), inspect scope mounts, parallax, stock bedding, and suppressor/brake repeatability before trusting the rifle on game.

---

### Phase 5: Environmental, Mechanical & Field Stress Verification (15–20 Rounds)
A load that shoots great at 70°F off a concrete bench can fail on a cold ridge or in a hot desert canyon.

1. **Temperature Sensitivity & High-Temp Pressure Safety (10 Rounds)**:
   - Place 5 rounds in a sealed Ziploc inside a cooler/ice pack (~35–40°F) for 60 min; place 5 rounds in a warm insulated box (~95–105°F) for 60 min.
   - **Chamber Heat-Soak Guard:** Fire all 5 **cold** rounds FIRST from a **cold chamber** with **$< 5\text{ seconds}$** from bolt close to trigger break (with 45–60 s open-bolt cooling between shots so steel chamber heat never warms the brass). Then let the rifle reach ambient and fire the 5 **hot** rounds identically.
   - Compute empirical temp sensitivity: $\gamma_T = \dfrac{\bar{v}_{\text{hot}} - \bar{v}_{\text{cold}}}{T_{\text{hot}} - T_{\text{cold}}}\;(\text{fps}/^\circ\text{F})$, with Welch's $t$-test to confirm significance.
   - Verify **zero pressure signs** on all 5 hot rounds. Enter $\gamma_T$ into your ballistic solver.
2. **Magazine Recoil Creep Test (3 Fired + 3 Measured Rounds)**:
   - Measure and record exact CBTO of 3 rounds; load them into the magazine. Fire 3 separate rounds single-fed (or cycle 3 from the top) so the test rounds absorb 3 full recoil impulses in the magazine.
   - Re-measure CBTO. **Pass Criterion:** $|\Delta \text{CBTO}| \le 0.002"$. If creep exceeds $0.003"$, increase neck tension (step mandrel down by $0.001"$) or add a light Lee Factory Crimp and re-verify velocity SD.
3. **Distance Ballistic Truing & Hunting WEZ Check (5–10 Rounds at 400–600 yds)**:
   - Zero to your Phase 4 centroid, verify chronograph MV, and fire 5–10 shots at 400–600 yds (calm wind) with exact atmospherics (station pressure, temperature, humidity).
   - **Truing Rule**: Trust your calibrated Athlon Rangecraft Doppler chronograph for Muzzle Velocity; adjust **Ballistic Coefficient ($G7$ / Custom Drag Model scale factor)** to match observed drop—never fudge MV to fix drop at distance.
   - Enter your verified $\hat{\sigma}$, $s_v$, cold-bore offset, **hunting Density Altitude (ft)**, and realistic field positional/wind error into **Tab 6 (Hunting WEZ)** of the interactive calculator to determine your **true maximum ethical shot distance** (recommended threshold: **$P_{\text{hit}} \ge 90\%$** on an 8" deer/pronghorn or 10" elk vital circle).

---

### Phase 6: Production Loading & Lot-to-Lot SPC
1. **Lock the Master Recipe Card**: Document exact lot numbers (powder, primer, bullet, brass), firing count, NZ Maker annealer timer & Tempilaq verification, RCBS Summit shellholder/die witness marks, mandrel size, CBTO, charge weight, and verified Phase 4 baseline ($\bar{v}_0, s_{v0}, \hat{\sigma}_0$).
2. **Lot-Change Verification Gate (10 Rounds)**:
   - Whenever changing **powder lot, primer lot, or bullet lot**, load 10 rounds at the master recipe and compare against your Phase 4 baseline ($n_0 = 30$) using:
     - **Welch's $t$-test** on Mean Velocity ($\bar{v}_{\text{new}}$ vs. $\bar{v}_0$): If $p < 0.05$ AND $|\Delta \bar{v}| > 15\text{ fps}$, adjust charge weight by $\Delta W = -\Delta \bar{v} / \beta_1$ (using Phase 1 slope $\beta_1$) and confirm with 10 rounds.
     - **F-test** on 2D Radial Dispersion ($\hat{\sigma}_{\text{new}}$ vs. $\hat{\sigma}_0$): Confirm no statistically significant degradation ($p > 0.05$).
3. **Throat Erosion Tracking**: Re-measure Touch CBTO every **150–200 rounds**. Because Phase 3A selected a forgiving jump window, you typically won't need to chase the lands until throat wear exceeds $0.025"\text{–}0.035"$.

---

## 5. Round-Count Budget Summary

| Phase | Purpose | Rounds (Best Case) | Rounds (If Tuning Needed) |
| :--- | :--- | :---: | :---: |
| **Phase 0** | Mechanical audit & bore fouling | 5–10 (foulers) | 5–10 (foulers) |
| **Phase 1** | Safe pressure ceiling & velocity slope | 10–12 | 10–12 |
| **Phase 2** | Rapid viability screen (10-shot cooled composite) | 10 | 10 |
| **Phase 3A** | Coarse seating depth RCBD (3 × 10) | *Skipped* | 30 |
| **Phase 3B** | Primer / macro-charge A/B (2 × 15) | *Skipped* | *0–30* |
| **Phase 4** | 30-rd composite validation & cold-bore study | 30 | 30 |
| **Phase 5** | Temp sensitivity (10), mag creep (3), truing (5–7) | 18 | 18 |
| **Total** | **From bare components to field-verified hunting load** | **~68–70 test rds** | **~98–128 test rds** |

---

## 6. Reusable Master Load Recipe & Range Log Template

```text
========================================================================
MASTER HUNTING LOAD RECIPE & STATISTICAL VALIDATION CARD
========================================================================
Rifle / Barrel:  ____________________  Twist: 1:___"  Length: ____"
Cartridge:       ____________________  Chamber CBTO Touch: ______"
Max Mag COAL:    ______"               Target COAL / CBTO: ______" / ______"

COMPONENTS (LOT NUMBERS LOCKED)
  Bullet:  __________________________  Lot#: __________  Jump: _____"
  Powder:  __________________________  Lot#: __________  Charge: _____ gr (±0.1, check-wt)
  Primer:  __________________________  Lot#: __________  Depth:  _____"
  Brass:   __________________________  Lot#: __________  Firings: ___
  Anneal:  NZ Maker Timer: ____ s (750°F Tempilaq verified) | Insert: _______
  Press:   RCBS Summit | Shellholder: ______ | Bump: ___" | Mandrel: ___"

STATISTICAL BASELINE (PHASE 4, n = 30 COOLED COMPOSITE)
  Mean MV:       ______ fps   | Vel SD: ____ fps  (95% CI: [____, ____])
  Radial Sigma:  _____ MOA    | Mean Radius: ____ MOA (95% CI: [____, ____])
  R95 Radius:    _____ MOA    | POA vs Within F-test p-val: _____
  Cold-Bore Shift (dX, dY): (____, ____) MOA | Hotelling T² p-val: _____
  Temp Sensitivity: _____ fps/°F | Mag Recoil Creep: _____ in
  Trued G7 BC / CDM Factor: ______ | Max Ethical Range (P_hit >= 90%): ____ yds
========================================================================
```
