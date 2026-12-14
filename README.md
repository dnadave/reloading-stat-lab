# Reloading Stat Lab (Offline Hunting PWA)

Zero-dependency, offline-capable Progressive Web App (PWA) for statistically rigorous bolt-action hunting rifle load development—tailored for **Android Chrome / Pixel Fold**, **Athlon Rangecraft Velocity PRO**, **Frankford Arsenal Digital Scale**, **NZ Maker DIY Induction Annealer**, and **RCBS Summit Press**.

## Features (8 Tabs)
1. **Powder Selector:** Calibrated internal-ballistics overbore–mass burn-rate model (`MAE = 2.19` across 22 hunting cartridges + Custom/Wildcat), supporting **All Powders** (42-powder database) and **My Available Catalog** (saved locally + custom powder entry).
2. **Velocity & Ladder:** Direct **Athlon Rangecraft CSV file import**, exact Chi-Square 95% SD CIs, Grubbs' outlier test, Skewness/Kurtosis normality audit, SPC run chart, and Phase 1 OLS velocity slope + safe working ceiling.
3. **2D Group & Cold-Bore:** Exact Gamma-unbiased radial $\hat{\sigma}$, centroid-corrected Mean Radius, separate $s_x, s_y$ Anisotropy F-Test, Welch–Satterthwaite effective $df_{\text{eff}}$, String Drift ANOVA, and **Hotelling's $T^2$ cold-bore vs. warm-bore test**.
4. **Sample Size Calculator:** 4 exact solvers (2D Dispersion F-test, 1D Velocity SD F-test, MV Shift $t$-test, Chi-Square CI width) with **Bonferroni multi-load adjustment** and thermal cooling-block budgeting.
5. **A/B Test & Power:** Exact two-sided F-test, Welch's $t$-test with lot-change charge correction ($\Delta W = -\Delta\bar{v}/\beta_1$), and interactive statistical power curves.
6. **Hunting WEZ:** Exact non-central 2D vital-zone hit probability + G7 point-mass trajectory integrator with **ICAO Density Altitude (ft)** scaling and MSE variance error budget.
7. **RCBD Range Card:** Fisher–Yates randomized thermal-block firing order generator.
8. **Load Logbook & Backup:** Save verified hunting load recipes locally and export/import full JSON backups (Powder Catalog + Custom Powders + Logbook).

## Installing on Pixel Fold (Android APK or Chrome PWA)

### Option A: Sideloadable Pixel Fold Android APK (Recommended)
1. Download `reloading-stat-lab-v1.1.0-pixel-fold.apk` from the latest [GitHub Release](https://github.com/dnadave/reloading-stat-lab/releases/latest) directly on your Pixel Fold.
2. Tap the downloaded `.apk` and allow installation from your browser/Files app if prompted.
3. Bundles 100% of assets locally (`WebViewAssetLoader`, zero network permissions), adds **Jetpack WindowManager** Pixel Fold hinge/posture detection (Folded / Unfolded / Book Mode / Tabletop), native Android **Storage Access Framework** JSON backup export, and direct **Open With / Share** import for Athlon Rangecraft `.csv` exports and `.json` backups.

### Option B: Chrome PWA (GitHub Pages)
1. Open the hosted GitHub Pages URL (`https://dnadave.github.io/reloading-stat-lab/`) in Chrome.
2. Tap **Install App** in the top header (or Chrome Menu → **Add to Home screen / Install app**).
3. Once loaded once, the Service Worker (`sw.js`) caches 100% of assets—works completely offline at remote ranges with zero cell signal.
4. Supports **Dark / Light / Outdoor Sun High-Contrast** themes and automatically adapts between folded outer display (1-column) and unfolded inner display (dual-pane split).

## Development & Verification
```bash
npm test      # Runs exact math, G7 Density Altitude, powder engine, CSV, and DOM ID tests
npm run serve # Serves locally at http://localhost:8080
```
To build the Android APK locally (requires Android SDK 35 & Gradle 8.8+):
```bash
cd android && gradle assembleRelease
```

## Documentation
- [Statistical Reloading SOP](docs/hunting_rifle_statistical_reloading_sop.md)
- [Scientific & Real-World Audit Report](docs/reloading_scientific_audit.md)
