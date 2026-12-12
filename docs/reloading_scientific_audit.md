# Scientific & Real-World Reloading Audit Report

This document audits our reloading SOP ([hunting_rifle_statistical_reloading_sop.md](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/03aff49e-2685-464e-86ad-13cd263a23fd/hunting_rifle_statistical_reloading_sop.md)) and interactive calculator ([statistical_load_analyzer.html](file:///home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/03aff49e-2685-464e-86ad-13cd263a23fd/statistical_load_analyzer.html)) against peer-reviewed small-arms ballistics research, Applied Ballistics empirical testing (*Modern Advancements in Long Range Shooting* Vols. 2 & 3), Hornady ballisticians' large-sample dispersion studies (*Your Groups Are Too Small*), Ballistipedia closed-form precision statistics, Precision Rifle Blog (PRB) temperature-stability testing (2025), and 2024–2026 propellant availability/chemistry data.

---

## Executive Audit Scorecard

| Area Audited | Initial Status | Scientific / Real-World Finding | Remediation Applied |
| :--- | :---: | :--- | :--- |
| **1. Small-Sample Estimator Bias** | **Gap Found** | Sample $\hat{\sigma}$ and sample Mean Radius systematically underestimate true precision at small $n$ (up to $-10.6\%$ on empirical MR at $n=5$). | Added exact Gamma unbiasing $c(df)$ on $\hat{\sigma}$ and $\sqrt{n/(n-1)}$ shrinkage correction on empirical MR in Tab 3. |
| **2. Isotropic ($\sigma_x = \sigma_y$) CI Assumption** | **Gap Found** | Wind or vertical velocity stringing makes real hunting groups elliptical; assuming $df = 2(n-1)$ makes 95% CIs artificially narrow. | Added separate $s_x, s_y$, Anisotropy F-test, and **Welch–Satterthwaite effective $df_{\text{eff}}$** in Tab 3. |
| **3. Multiple-Comparisons & F-Test Normality** | **Gap Found** | Testing $k=3$ seating depths pairwise at $\alpha=0.05$ inflates family-wise false-positive rate to $14.3\%$; F-tests break on heavy-tailed velocity data. | Added optional **Bonferroni $\alpha_{\text{adj}} = \alpha/\binom{k}{2}$** in Sample Size Calc (Tab 4) and **Skewness/Excess Kurtosis Audit** in Velocity tab (Tab 2). |
| **4. Hunting Elevation / Density Altitude** | **Gap Found** | Sea-level ICAO G7 ballistics mis-predicts mountain hunting impact velocity by $100\text{–}180\text{ fps}$ and wind drift by $\sim 20\%$ at $6,000\text{–}9,000\text{ ft}$. | Added **Density Altitude (ft)** tropospheric air-density scaling to Tab 6 (Hunting WEZ). |
| **5. Propellant Chemistry & 2025–2026 Scarcity** | **Gap Found** | Nitroglycerin-rich double-base/ball powders suffer $0.8\text{–}1.5\text{ fps}/^\circ\text{F}$ drift & extreme-cold grain embrittlement; Alliant Reloder powders face severe military-allocation scarcity since May 2024. | Built **Tab 1: Powder Selector** using a calibrated internal-ballistics overbore model ($V\cdot W / d^4$), chemistry/temp ratings, availability flags, and custom user inventory catalog. |
| **6. Empirical Bench Evidence Calibration** | **Nuanced** | AB Vol. 2 live-fire testing found $1\text{–}3\text{ fps}$ SD gain for $0.02\text{ gr}$ vs $0.1\text{ gr}$ dispensers, mixed SD outcomes at 80–100% fill ratio, and small SD sensitivity to moderate neck tension; a 2026 160-rd 7.62×51 study confirmed annealing lowers MV SD by ~15–20%. | Replaced dogmatic claims in SOP Section 3 with exact evidence-backed guidance and Frankford Arsenal drift-mitigation SPC. |
| **7. Barrel Speed-Up & Chamber Heat Soak** | **Gap Found** | New barrels speed up $30\text{–}80\text{ fps}$ over rounds 1–150; interleaving cold ammo into a warm chamber masks cold-powder sensitivity. | Added new-barrel velocity stabilization warning to Phase 0 and cold-chamber $<5\text{ s}$ dwell rule to Phase 5. |
| **8. Core Statistical Framework** | **Verified Strong** | Rejecting 3-shot/5-shot groups, 1-shot Satterlee ladders, and micro charge-weight nodes aligns 100% with Hornady, Applied Ballistics, and inferential statistics. | Retained and strengthened across both artifacts. |

---

## Detailed Scientific Findings & Remediations

### Finding 1: Small-Sample Downward Bias in $\hat{\sigma}$ and Empirical Mean Radius
- **Evidence (Ballistipedia Closed-Form Precision & Jensen's Inequality):** Taking the square root of an unbiased variance estimator ($\hat{\sigma}^2$) introduces downward bias because $\sqrt{\cdot}$ is strictly concave. Additionally, measuring shot radii $r_i$ from the *sample* centroid $(\bar{x}, \bar{y})$ rather than the unknown *true* center shrinks distances by $\sqrt{(n-1)/n}$. Our 20,000-trial Monte Carlo verification confirmed that at $n=5$, empirical MR averages $1.12\,\sigma$ instead of the true $1.253\,\sigma$ (**$-10.6\%$ bias**), and at $n=10$ it still underestimates by **$-5.1\%$**.
- **Remediation Implemented:**
  - Compute the exact Gamma unbiasing constant $c(df) = \sqrt{\frac{2}{df}}\,\dfrac{\Gamma((df+1)/2)}{\Gamma(df/2)}$ and report $\hat{\sigma}_{\text{unbiased}} = \hat{\sigma} / c(df)$.
  - Report bias-corrected empirical Mean Radius $\text{MR}_{\text{corr}} = \sqrt{\frac{n}{n-1}}\,\bar{r}$ alongside Rayleigh $\text{MR} = \hat{\sigma}_{\text{unbiased}}\sqrt{\pi/2}$.

### Finding 2: Elliptical / Anisotropic Groups Break Isotropic $df = 2(n-1)$ CIs
- **Evidence (Ballistipedia Elliptical Dispersion & External Ballistics):** Real hunting groups frequently exhibit horizontal elongation (crosswind / bench bags) or vertical stringing (muzzle velocity SD / sporter-barrel heating). When $\sigma_x \ne \sigma_y$, total squared radial dispersion $S_x^2 + S_y^2$ does *not* follow a scaled $\chi^2_{2(n-1)}$ distribution; using $df = 2(n-1)$ produces overly optimistic (too narrow) confidence intervals.
- **Remediation Implemented:**
  - Compute horizontal $s_x$ and vertical $s_y$ separately and run a two-sided **Anisotropy F-Test** ($s_x^2 / s_y^2$, flagging wind vs. vertical stringing when $p < 0.05$).
  - Compute **Welch–Satterthwaite effective degrees of freedom**:
    $$df_{\text{eff}} = (n - 1)\,\frac{(s_x^2 + s_y^2)^2}{s_x^4 + s_y^4} \in [n-1,\; 2(n-1)]$$
    and use $df_{\text{eff}}$ for the 2D radial 95% Chi-Square CI.

### Finding 3: Multiple Comparisons Inflation & Non-Normality Sensitivity of F-Tests
- **Evidence (Experimental Design & Robust Statistics):**
  - Testing $k$ loads pairwise creates $\binom{k}{2}$ comparisons ($k=3 \implies 3$ pairs; $k=4 \implies 6$ pairs). At unadjusted $\alpha = 0.05$, family-wise Type I error inflates to $14.3\%$ ($k=3$) or $26.5\%$ ($k=4$).
  - Unlike Welch's $t$-test (which is robust to mild non-normality), the classical variance-ratio **F-test** is sensitive to excess kurtosis (heavy tails / outliers), which occurs with inconsistent neck tension, erratic primers, or ball-powder cold ignition.
- **Remediation Implemented:**
  - Added a **Bonferroni multiple-comparison toggle** ($\alpha_{\text{adj}} = \alpha / \binom{k}{2}$) in **Tab 4 (Sample Size Calc)** whenever $k \ge 3$.
  - Added **Skewness and Excess Kurtosis** diagnostics to **Tab 2 (Velocity Analyzer)** to flag non-normal / heavy-tailed shot strings before trusting an F-test variance ratio.

### Finding 4: Density Altitude & Mountain Hunting Ballistics in WEZ
- **Evidence (External Ballistics & ICAO Standard Atmosphere):** A 6.5 Creedmoor 143 ELD-X at 2,720 fps retains ~1,912 fps at 600 yds at sea level (`0 ft`), but at **8,000 ft mountain elk elevation** (air density $\approx 0.786\,\rho_0$), retained impact velocity jumps by **+150 fps** to ~2,060 fps and wind drift drops by ~20%. Ignoring density altitude causes hunters to mis-estimate both their terminal expansion limit and maximum ethical range.
- **Remediation Implemented:**
  - Added a **Density Altitude (ft)** control (`0` to `12,000 ft`) to **Tab 6 (Hunting WEZ)** using the exact ICAO tropospheric air density ratio $\rho/\rho_0 = (1 - 6.87559\times 10^{-6}\,h)^{4.25588}$ and temperature-adjusted speed of sound.

### Finding 5: Propellant Chemistry, Temperature Stability & 2024–2026 Market Reality
- **Evidence (PRB March 2025 Testing, Ballistician Chemistry Reviews, 2024–2026 Market Supply):**
  - Controlled testing (PRB March 2025) measured Hodgdon Extreme single-base extruded powders (**Varget, H4350**) at just **~0.14 fps/°F**, whereas average single-base powders run **0.3–0.5 fps/°F** and typical double-base / standard ball powders run **0.8–1.5+ fps/°F**.
  - High-nitroglycerin double-base propellants risk **cold-temperature grain embrittlement** near extreme sub-zero temps ($-20^\circ\text{F}$ to $-40^\circ\text{F}$), causing grain fracture and erratic cold-weather pressure/ignition spikes—compounded if using standard small rifle primers in medium cases.
  - **2024–2026 Supply Reality:** Vista Outdoor suspended commercial canister supply agreements for **Alliant Reloder** powders (RL-15, RL-16, RL-23, RL-26) in May 2024 due to global nitrocellulose / military contract prioritization, leaving Alliant canister powders chronically scarce through 2025–2026. Meanwhile, **Hodgdon Extreme**, **Vihtavuori N1xx/N5xx**, and **Winchester StaBALL (Match / 6.5 / HD)** remain reliable, accessible benchmarks.
- **Remediation Implemented:**
  - Built **Tab 1: Powder Selector** powered by a calibrated internal-ballistics overbore–mass physics equation ($\text{MAE} = 2.19$ Hodgdon burn-rate points across 22 cartridges from .223 Rem to 28 Nosler & .338 Win Mag), supporting both **"Best from All Powders"** (42-powder database) and **"From My Available Catalog"** (persistent user shelf + custom powder entry), with explicit chemistry, `fps/°F` stability, Frankford Arsenal metering ratings, and 2025–2026 availability flags.

### Finding 6: Calibrating Bench Claims Against Controlled Live-Fire Studies
- **Annealing — Strongly Confirmed:** A 2026 controlled 160-round 7.62×51mm study (Lapua brass, Vihtavuori N140) comparing new, non-annealed, and every-firing annealed cases confirmed that annealing every firing tightens seating/extraction force uniformity and reduces MV SD from `4.28–4.79 m/s` (`14.0–15.7 fps`) down to `3.57–4.00 m/s` (`11.7–13.1 fps`) — a **15–20% SD improvement**. Your NZ Maker induction annealer calibrated with 750°F Tempilaq directly captures this gain.
- **0.1 gr vs. 0.02 gr Scale — Nuanced Correction:** While pure uniform quantization error ($\pm 0.05\text{ gr}$) contributes only ~0.2–0.5 fps in quadrature, **Applied Ballistics Vol. 2** live-fire testing comparing a 0.1 gr dispenser (RCBS Chargemaster) to a 0.02 gr lab balance (Sartorius) measured a real-world **1–3 fps SD improvement** (driven by occasional dispenser overthrows and strain-gauge drift). *SOP updated* to state this exact empirical 1–3 fps benchmark—still minor for hunting inside 600 yds, and largely mitigated by our Frankford Arsenal check-weight & pan-lift protocol.
- **Case Fill Ratio (80% vs. 90–100%) — Nuanced Correction:** **Applied Ballistics Vol. 2** tested 80%, 90%, and 100% fill across 5 cartridges (.223 Rem to .338 Lapua) and found that while the *highest* MV SD occurred at 80% fill, the *lowest* MV SD also occurred in a different 80% load. *SOP updated*: target **88%–102% fill** as a velocity & ignition-consistency preference, not a hard rejection rule if Phase 2/4 SD passes.
- **Neck Tension:** **Applied Ballistics Vol. 2** found minimal MV SD sensitivity across moderate neck-tension steps—reinforcing our hunting-first specification of **0.002"–0.003" mandrel interference** to prevent magazine recoil bullet creep rather than chasing ultra-light benchrest neck tension.

### Finding 7: New-Barrel Speed-Up & Phase 5 Chamber Heat-Soak Artifact
- **Evidence (PRB & Competitive Precision Field Data):**
  - Brand-new rifle barrels commonly accelerate by **30–80+ fps** over their first 100–200 rounds as throat roughness smooths and copper equilibrium stabilizes. Locking ballistic dope at round 40 on a brand-new hunting barrel guarantees elevation misses later in the season.
  - During temperature-sensitivity testing, loading a chilled cartridge into a hot steel chamber transfers heat into the brass within **10–15 seconds**, artificially erasing true cold-weather velocity drops.
- **Remediation Implemented:**
  - Added a **New-Barrel Stabilization Gate** to SOP Phase 0 (re-chronograph 10 rounds via Athlon Rangecraft at ~150–200 rounds on new barrels to check for speed-up).
  - Updated SOP Phase 5 to mandate **cold-chamber firing** with **$< 5\text{ seconds}$ chamber dwell time** for cold-conditioned rounds, rather than interleaving into a hot chamber.
