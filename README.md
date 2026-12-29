# PROPEL-Cancer: Prospective Cancer Proteomics and Therapeutic Discovery Atlas

Interactive web atlas for **PROPEL-Cancer** (*PROspective Proteomic Evidence Linking cancer risk to therapeutic discovery*), integrating prospective plasma proteomics across 16 cancer types in 42,614 UK Biobank participants, population-based *in silico* drug perturbation, protein-protein interaction networks, and target-trial-inspired active-comparator drug evaluation.

## Overview

- **16 cancer types & 2,920 plasma proteins** profiled across 42,614 cancer-free UK Biobank participants (6,342 incident cases)
- **6,369 concordant protein-cancer associations** (2,622 dual-FDR < 0.05), with LightGBM risk discrimination, SHAP importance rankings, reverse-time trajectories, and accelerated failure-time (AFT) models
- **1,385 prioritized associations** corroborated by independent patient plasma cohorts (U-CAN / Human Protein Atlas Disease Blood Atlas) or germline genetics (UKB-PPP *cis*-pQTL Mendelian randomization and Bayesian colocalization in FinnGen R12)
- **2,358 jointly supported drug-protein records** combining cancer-specific variational autoencoder (VAE) *in silico* drug perturbation responses with STRING v12.0 interactions and curated target databases (Open Targets, ChEMBL, DrugBank, TTD)
- **114 prioritized candidate cancer-protein-drug chains** connecting 7 cancer types to 45 candidate drugs (supported by 92 qualifying 1:1 propensity-score-matched active-comparator comparisons, with 95 chains retaining support after baseline indication adjustment)

## Repository Structure

```text
.
|-- index.html          # Pre-built modular web entry point
|-- build.js            # Build script (generates index.html, src/data/web-bundle.js, and standalone PROPEL_Cancer.html)
|-- build.html          # Browser-based single-file bundler
|-- package.json        # Build scripts for local & Vercel deployment
|-- vercel.json         # Vercel deployment & immutable asset caching headers
`-- src/
    |-- template.html   # Main HTML template
    |-- pages/          # Page partials (header, home, overview, evidence-atlas, about)
    |-- styles/         # Stylesheets (site.css, overview.css, atlas.css)
    |-- scripts/        # Interactive D3 visualizations & network explorer
    |-- assets/         # Logo, icons, Inter font, study workflow diagram, and compound SVGs
    |-- vendor/         # D3.js v7
    `-- data/           # Per-cancer atlas, overview, and AFT JSON datasets + web-bundle.js
```

## Local Preview & Build

- **Instant preview**: Open `index.html` directly in a web browser, or serve the directory with any static HTTP server (e.g., `npx serve .` or `python3 -m http.server 8080`).
- **Rebuild after editing `src/`**:
  ```bash
  npm run build
  ```
  This updates `index.html` and `src/data/web-bundle.js` (plus the single-file standalone `PROPEL_Cancer.html` locally).

## Deploying on Vercel

This repository includes a preconfigured [`vercel.json`](vercel.json):
- **Build Command**: `npm run build`
- **Output Directory**: `.`
- Static assets under `/src/assets/`, `/src/vendor/`, and `/src/data/` are served with `Cache-Control: public, max-age=31536000, immutable` and automatic content-hash query strings (`?v=<sha256>`).
