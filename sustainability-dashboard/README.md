# Sustainability Dashboard (Textile Manufacturing)

A clean, single-page dashboard that implements the **must-have** features from your spec:
- Filters with persistence (date, unit, department, machine, shift)
- KPI tiles (Energy, Water, Waste, Emissions) + Overall Performance
- Click-to-explore insights pages
- Alerts panel with severity
- Trend lines, hotspot comparisons, simple heatmap
- Goals tracker
- Export to **CSV** (filtered rows) & **PDF** (summary report)
- Manual refresh

> This project is **static** (no backend) and uses mock data generated from realistic patterns. You can host it on GitHub Pages or any static host.

## Quick Start

1. Download and unzip the project.
2. Open `index.html` directly in your browser **or** use a local server (recommended for best experience).
   - With VS Code, install **Live Server** and click *Go Live* on `index.html`.
3. You’re set. Filters persist in `localStorage`.

## Tech

- Vanilla HTML/CSS/JS
- [Chart.js](https://www.chartjs.org/) via CDN
- [jsPDF](https://github.com/parallax/jsPDF) via CDN (for PDF export)

## Structure

```
sustainability-dashboard/
├── index.html
├── style.css
├── app.js
├── data.js             # embedded mock dataset
├── assets/             # (placeholder for logos, etc.)
└── README.md
```

## Notes

- Replace the mock dataset in `data.js` with your real data shape if needed.
- Thresholds for alerts/goals are easy to adjust inside `app.js` (search for `CONFIG`).
- You can customize colors/branding in `style.css`.
