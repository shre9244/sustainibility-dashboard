
/* -------------------------------------------------------
   Sustainability Dashboard — Textile Co.
   Implements must-have features from the provided spec.
---------------------------------------------------------*/

// ----------------- Data -----------------
/* DATASET is injected from data.js as a global constant. */

// ----------------- Config -----------------
const CONFIG = {
  goals: [
    { key: "energy_kwh", label: "Energy", target: 15, mode: "reduce", unit: "% vs baseline" },
    { key: "water_kl", label: "Water", target: 12, mode: "reduce", unit: "% vs baseline" },
    { key: "waste_kg", label: "Waste", target: 10, mode: "reduce", unit: "% vs baseline" },
    { key: "emissions_kgco2", label: "Emissions", target: 18, mode: "reduce", unit: "% vs baseline" },
  ],
  // alert thresholds as percent change vs previous period
  alerts: {
    highSpikePct: 25,
    medSpikePct: 12
  }
};

// ----------------- State -----------------
const state = {
  filters: {
    dateRange: "all",
    unit: "all",
    department: "all",
    machine: "all",
    shift: "all"
  },
  charts: {},
  cache: {}
};

// ----------------- Utils -----------------
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));
const fmt = (n) => Intl.NumberFormat().format(n);

// gets date range [start, end] based on selected value
function computeDateRange(value) {
  const allDates = Array.from(new Set(DATASET.map(r => r.date))).sort();
  const end = new Date(allDates[allDates.length - 1]);
  let start;
  if (value === "today") start = end;
  else if (value === "7d") start = new Date(end); start = new Date(start.setDate(end.getDate() - 6));
  if (value === "30d") { start = new Date(end); start = new Date(start.setDate(end.getDate() - 29)); }
  if (value === "ytd") start = new Date(end.getFullYear(), 0, 1);
  if (value === "all" || !start) start = new Date(allDates[0]);
  return [start.toISOString().slice(0,10), end.toISOString().slice(0,10)];
}

function persistFilters() {
  localStorage.setItem("sustDashFilters", JSON.stringify(state.filters));
}
function restoreFilters() {
  try {
    const saved = JSON.parse(localStorage.getItem("sustDashFilters"));
    if (saved) Object.assign(state.filters, saved);
  } catch(_){}
}

function unique(list, key) {
  return Array.from(new Set(list.map(r => r[key])));
}

function filterData() {
  const [start, end] = computeDateRange(state.filters.dateRange);
  return DATASET.filter(r =>
    r.date >= start && r.date <= end &&
    (state.filters.unit === "all" || r.unit === state.filters.unit) &&
    (state.filters.department === "all" || r.department === state.filters.department) &&
    (state.filters.machine === "all" || r.machine === state.filters.machine) &&
    (state.filters.shift === "all" || r.shift === state.filters.shift)
  );
}

function groupBy(list, keys) {
  const map = new Map();
  for (const item of list) {
    const k = keys.map(k => item[k]).join("|");
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(item);
  }
  return map;
}

function sumBy(list, field) {
  return list.reduce((a,b) => a + (b[field] || 0), 0);
}

function avgBy(list, field) {
  return list.length ? sumBy(list, field)/list.length : 0;
}

function slicePrevPeriod() {
  // Return current period and previous period datasets based on current range length
  const [start, end] = computeDateRange(state.filters.dateRange);
  const allDates = Array.from(new Set(DATASET.map(r => r.date))).sort();
  const idxStart = allDates.indexOf(start);
  const idxEnd = allDates.indexOf(end);
  const span = Math.max(0, idxEnd - idxStart);
  const prevStartIdx = Math.max(0, idxStart - (span+1));
  const prevEndIdx = Math.max(0, idxStart - 1);
  const prevStart = allDates[prevStartIdx];
  const prevEnd = allDates[prevEndIdx];
  const current = filterData();
  // previous with same other filters but previous dates
  const previous = DATASET.filter(r =>
    r.date >= prevStart && r.date <= prevEnd &&
    (state.filters.unit === "all" || r.unit === state.filters.unit) &&
    (state.filters.department === "all" || r.department === state.filters.department) &&
    (state.filters.machine === "all" || r.machine === state.filters.machine) &&
    (state.filters.shift === "all" || r.shift === state.filters.shift)
  );
  return { current, previous };
}

function pctChange(curr, prev) {
  if (prev === 0) return curr === 0 ? 0 : 100;
  return ((curr - prev) / prev) * 100;
}

function colorForChange(pct, invert=false) {
  // positive change is red if invert=false (means increased consumption is bad)
  const sign = Math.sign(pct);
  if (!invert) {
    if (sign > 0 && Math.abs(pct) > 0.5) return "#ef4444";
    if (sign < 0 && Math.abs(pct) > 0.5) return "#22c55e";
  } else {
    if (sign > 0 && Math.abs(pct) > 0.5) return "#22c55e";
    if (sign < 0 && Math.abs(pct) > 0.5) return "#ef4444";
  }
  return "#94a3b8";
}

function makeSparkline(ctx, labels, values) {
  return new Chart(ctx, {
    type: "line",
    data: { labels, datasets: [{ data: values, tension: 0.3 }] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { enabled: true } },
      scales: { x: { display: false }, y: { display: false } }
    }
  });
}

// ----------------- UI Init -----------------
function initFiltersUI() {
  // populate selects
  const all = DATASET;
  const units = ["all", ...unique(all, "unit")];
  const depts = ["all", ...unique(all, "department")];
  const machs = ["all", ...unique(all, "machine")];
  const shifts = ["all", ...unique(all, "shift")];

  const unitSelect = $("#unitSelect");
  const deptSelect = $("#deptSelect");
  const machineSelect = $("#machineSelect");
  const shiftSelect = $("#shiftSelect");

  unitSelect.innerHTML = units.map(u => `<option value="${u}">${u === "all" ? "All Units" : u}</option>`).join("");
  deptSelect.innerHTML = depts.map(d => `<option value="${d}">${d === "all" ? "All Departments" : d}</option>`).join("");
  machineSelect.innerHTML = machs.map(m => `<option value="${m}">${m === "all" ? "All Machines" : m}</option>`).join("");
  shiftSelect.innerHTML = shifts.map(s => `<option value="${s}">${s === "all" ? "All Shifts" : s}</option>`).join("");

  // apply restored
  $("#dateRange").value = state.filters.dateRange;
  unitSelect.value = state.filters.unit;
  deptSelect.value = state.filters.department;
  machineSelect.value = state.filters.machine;
  shiftSelect.value = state.filters.shift;

  // listeners
  $("#dateRange").addEventListener("change", e => { state.filters.dateRange = e.target.value; persistFilters(); refreshAll(); });
  unitSelect.addEventListener("change", e => { state.filters.unit = e.target.value; persistFilters(); refreshAll(); });
  deptSelect.addEventListener("change", e => { state.filters.department = e.target.value; persistFilters(); refreshAll(); });
  machineSelect.addEventListener("change", e => { state.filters.machine = e.target.value; persistFilters(); refreshAll(); });
  shiftSelect.addEventListener("change", e => { state.filters.shift = e.target.value; persistFilters(); refreshAll(); });
}

function initNav() {
  $$(".nav-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      $$(".nav-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.dataset.target;
      $$(".insight-page").forEach(p => p.classList.remove("active"));
      $("#"+target).classList.add("active");
    });
  });
}

function initTilesClick() {
  $$(".tile").forEach(tile => {
    tile.addEventListener("click", () => {
      const view = tile.dataset.view + "View";
      const btn = $(`.nav-btn[data-target="${view}"]`);
      if (btn) btn.click();
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    });
  });
}

function initHeaderActions() {
  $("#refreshBtn").addEventListener("click", refreshAll);
  $("#csvBtn").addEventListener("click", exportCSV);
  $("#exportBtn").addEventListener("click", exportPDF);

  $("#bellBtn").addEventListener("click", () => {
    $("#alertsPanel").classList.toggle("hidden");
    $("#alertDot").classList.add("hidden");
  });
  $("#closeAlerts").addEventListener("click", () => $("#alertsPanel").classList.add("hidden"));
  $("#year").textContent = new Date().getFullYear();
}

// ----------------- Metrics & Charts -----------------
function buildKpiTiles() {
  // compute series per day for filtered data
  const rows = filterData();
  const byDate = groupBy(rows, ["date"]);
  const labels = Array.from(byDate.keys()).sort();
  const sumSeries = (field) => labels.map(d => sumBy(byDate.get(d), field));

  const metrics = [
    { key: "energy_kwh", footer: "#energyFooter", canvas: "#energyChart" },
    { key: "water_kl", footer: "#waterFooter", canvas: "#waterChart" },
    { key: "waste_kg", footer: "#wasteFooter", canvas: "#wasteChart" },
    { key: "emissions_kgco2", footer: "#emissionsFooter", canvas: "#emissionsChart" },
  ];

  // Overall tile: radar of normalized averages
  const avgs = metrics.map(m => avgBy(rows, m.key));
  const overallCtx = $("#overallChart").getContext("2d");
  state.charts.overall?.destroy();
  state.charts.overall = new Chart(overallCtx, {
    type: "radar",
    data: {
      labels: ["Energy","Water","Waste","Emissions"],
      datasets: [{ data: avgs, fill: true }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { r: { angleLines: { display:false }, grid: { color: "#334155" }, pointLabels: { color: "#cbd5e1" }, ticks: { display: false } } }
    }
  });

  // compare vs previous period totals
  const { current, previous } = slicePrevPeriod();
  const compare = (field) => ({ curr: sumBy(current, field), prev: sumBy(previous, field) });

  // footer & sparklines
  metrics.forEach(m => {
    const series = sumSeries(m.key);
    const ctx = $(m.canvas).getContext("2d");
    state.charts[m.key]?.destroy();
    state.charts[m.key] = makeSparkline(ctx, labels, series);

    const { curr, prev } = compare(m.key);
    const delta = pctChange(curr, prev);
    const color = colorForChange(delta, false);
    $(m.footer).innerHTML = `<span style="color:${color}">${delta>=0?"+":""}${delta.toFixed(1)}%</span> vs prev — Total: <b>${fmt(curr.toFixed(0))}</b>`;
  });

  const overallDelta = (() => {
    const fields = metrics.map(m => m.key);
    const c = fields.reduce((a,k) => a + compare(k).curr, 0);
    const p = fields.reduce((a,k) => a + compare(k).prev, 0);
    return pctChange(c, p);
  })();
  $("#overallFooter").innerHTML = `<span style="color:${colorForChange(overallDelta)}">${overallDelta>=0?"+":""}${overallDelta.toFixed(1)}%</span> vs prev`;
}

function renderOverallInsights() {
  const rows = filterData();
  const byDate = groupBy(rows, ["date"]);
  const labels = Array.from(byDate.keys()).sort();
  const energy = labels.map(d => sumBy(byDate.get(d), "energy_kwh"));
  const water = labels.map(d => sumBy(byDate.get(d), "water_kl"));
  const waste = labels.map(d => sumBy(byDate.get(d), "waste_kg"));
  const emissions = labels.map(d => sumBy(byDate.get(d), "emissions_kgco2"));

  // Trend (stacked line-like with multiple datasets)
  const ctxTrend = $("#overallTrend").getContext("2d");
  state.charts.overallTrend?.destroy();
  state.charts.overallTrend = new Chart(ctxTrend, {
    type: "line",
    data: { labels, datasets: [
      { label: "Energy (kWh)", data: energy, tension: 0.3 },
      { label: "Water (kL)", data: water, tension: 0.3 },
      { label: "Waste (kg)", data: waste, tension: 0.3 },
      { label: "Emissions (kgCO₂)", data: emissions, tension: 0.3 },
    ]},
    options: {
      plugins: { legend: { position: "bottom" } },
      scales: { x: { grid: { color: "#1f2937" } }, y: { grid: { color: "#1f2937" } } }
    }
  });

  // Hotspots by department (sum of all metrics, for ranking)
  const byDept = groupBy(rows, ["department"]);
  const deptLabels = Array.from(byDept.keys());
  const deptTotals = deptLabels.map(dep => {
    const items = byDept.get(dep);
    return sumBy(items, "energy_kwh") + sumBy(items, "water_kl")*10 + sumBy(items, "waste_kg") + sumBy(items, "emissions_kgco2"); // composite index
  });
  const ctxHot = $("#overallHotspots").getContext("2d");
  state.charts.overallHotspots?.destroy();
  state.charts.overallHotspots = new Chart(ctxHot, {
    type: "bar",
    data: { labels: deptLabels, datasets: [{ label: "Composite impact index", data: deptTotals }] },
    options: { plugins: { legend: { display: false } } }
  });

  // Simple heatmap Units × Shifts by total energy
  const units = unique(rows, "unit");
  const shifts = ["Shift 1","Shift 2","Shift 3"];
  const heatmap = $("#overallHeatmap");
  heatmap.innerHTML = "";
  const maxEnergy = Math.max(...units.flatMap(u => shifts.map(s => sumBy(rows.filter(r => r.unit===u && r.shift===s), "energy_kwh"))));
  for (const s of shifts) {
    for (const u of units) {
      const val = sumBy(rows.filter(r => r.unit===u && r.shift===s), "energy_kwh");
      const intensity = maxEnergy ? Math.round((val / maxEnergy) * 255) : 0;
      const color = `rgb(${intensity}, ${255-intensity}, 120)`;
      const cell = document.createElement("div");
      cell.className = "cell";
      cell.style.background = color;
      cell.title = `${u} × ${s} — Energy: ${fmt(val.toFixed(0))} kWh`;
      cell.textContent = s.replace("Shift ","S") + " · " + u.split(" ").pop();
      heatmap.appendChild(cell);
    }
  }

  // Change analysis: this vs previous period (totals)
  const { current, previous } = slicePrevPeriod();
  const fields = [
    { key: "energy_kwh", label: "Energy" },
    { key: "water_kl", label: "Water" },
    { key: "waste_kg", label: "Waste" },
    { key: "emissions_kgco2", label: "Emissions" },
  ];
  const currTotals = fields.map(f => sumBy(current, f.key));
  const prevTotals = fields.map(f => sumBy(previous, f.key));
  const ctxCmp = $("#overallCompare").getContext("2d");
  state.charts.overallCompare?.destroy();
  state.charts.overallCompare = new Chart(ctxCmp, {
    type: "bar",
    data: {
      labels: fields.map(f => f.label),
      datasets: [
        { label: "Current", data: currTotals },
        { label: "Previous", data: prevTotals }
      ]
    },
    options: { responsive: true }
  });
}

function renderMetricInsights(metric) {
  const rows = filterData();
  const byDate = groupBy(rows, ["date"]);
  const labels = Array.from(byDate.keys()).sort();
  const series = labels.map(d => sumBy(byDate.get(d), metric));

  const trendCtx = $(`#${metric.replace("_","")}Trend`.replace("kgco2","").replace("kwh","")).getContext("2d");
  state.charts[metric+"Trend"]?.destroy();
  state.charts[metric+"Trend"] = new Chart(trendCtx, {
    type: "line",
    data: { labels, datasets: [{ label: metric, data: series, tension: 0.3 }] },
    options: { plugins: { legend: { display: false } } }
  });

  const byDept = groupBy(rows, ["department"]);
  const labelsDept = Array.from(byDept.keys());
  const deptVals = labelsDept.map(k => sumBy(byDept.get(k), metric));
  const hotCtx = $(`#${metric.replace("_","")}Hotspots`.replace("kgco2","").replace("kwh","")).getContext("2d");
  state.charts[metric+"Hotspots"]?.destroy();
  state.charts[metric+"Hotspots"] = new Chart(hotCtx, {
    type: "bar",
    data: { labels: labelsDept, datasets: [{ label: "By Department", data: deptVals }] },
    options: { plugins: { legend: { display: false } } }
  });
}

function buildGoals() {
  const container = $("#goalsContainer");
  container.innerHTML = "";
  // Baseline = first 30 days in dataset totals; Current = filtered period totals
  const dates = Array.from(new Set(DATASET.map(r => r.date))).sort();
  const baselineRange = [dates[0], dates[Math.min(29, dates.length-1)]];
  const baseRows = DATASET.filter(r => r.date >= baselineRange[0] && r.date <= baselineRange[1]);

  const current = filterData();
  CONFIG.goals.forEach(g => {
    const base = sumBy(baseRows, g.key) / baseRows.length;
    const curr = sumBy(current, g.key) / (current.length || 1);
    const change = pctChange(base - curr, 0) * (g.mode === "reduce" ? 1 : -1); // progress towards reduction
    const prog = Math.max(0, Math.min(100, (curr < base ? ( ( (base-curr)/base )*100 ) : 0)));
    const hit = prog >= g.target;
    const wrap = document.createElement("div");
    wrap.className = "goal";
    wrap.innerHTML = `
      <div class="meta"><span>${g.label} — target: ${g.target}%</span><span>${prog.toFixed(1)}% achieved</span></div>
      <div class="progress"><div style="width:${prog.toFixed(1)}%;"></div></div>
      <div class="meta"><span>Status: ${hit ? "On Track ✅" : "Behind ⏳"}</span><span>Unit: ${g.unit}</span></div>
    `;
    container.appendChild(wrap);
  });
}

function buildAlerts() {
  const { current, previous } = slicePrevPeriod();
  const fields = [
    { key: "energy_kwh", label: "Energy" },
    { key: "water_kl", label: "Water" },
    { key: "waste_kg", label: "Waste" },
    { key: "emissions_kgco2", label: "Emissions" },
  ];
  const items = [];
  fields.forEach(f => {
    const c = sumBy(current, f.key);
    const p = sumBy(previous, f.key);
    const delta = pctChange(c, p);
    if (Math.abs(delta) >= CONFIG.alerts.highSpikePct) {
      items.push({ sev: "high", msg: `${f.label} changed ${delta>=0?"+":""}${delta.toFixed(1)}% vs previous period`, delta });
    } else if (Math.abs(delta) >= CONFIG.alerts.medSpikePct) {
      items.push({ sev: "med", msg: `${f.label} changed ${delta>=0?"+":""}${delta.toFixed(1)}% vs previous period`, delta });
    }
  });

  const list = $("#alertsList");
  list.innerHTML = "";
  if (!items.length) {
    list.innerHTML = `<div class="alert-item"><div class="sev sev-low">OK</div><div><b>All good!</b><div>No critical alerts for the selected filters.</div></div></div>`;
    $("#alertDot").classList.add("hidden");
    return;
  }
  items.sort((a,b) => Math.abs(b.delta) - Math.abs(a.delta));
  items.forEach(it => {
    const div = document.createElement("div");
    div.className = "alert-item";
    const sevClass = it.sev === "high" ? "sev-high" : "sev-med";
    div.innerHTML = `<div class="sev ${sevClass}">${it.sev.toUpperCase()}</div><div><div><b>${it.msg}</b></div><div>Check hotspots & trend lines for details.</div></div>`;
    list.appendChild(div);
  });
  $("#alertDot").classList.remove("hidden");
}

// ----------------- Export -----------------
function exportCSV() {
  const rows = filterData();
  const fields = ["date","unit","department","machine","shift","energy_kwh","water_kl","waste_kg","emissions_kgco2"];
  const header = fields.join(",");
  const body = rows.map(r => fields.map(f => r[f]).join(",")).join("\n");
  const blob = new Blob([header + "\n" + body], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "sustainability_filtered.csv";
  a.click();
  URL.revokeObjectURL(url);
}

async function exportPDF() {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 32;
  let y = margin;

  const title = "Sustainability Report — Textile Co.";
  doc.setFont("helvetica","bold"); doc.setFontSize(16);
  doc.text(title, margin, y); y += 18;
  doc.setFontSize(10); doc.setFont("helvetica","normal");
  doc.text(`Generated: ${new Date().toLocaleString()}`, margin, y); y += 10;

  const f = state.filters;
  doc.text(`Filters — Date: ${f.dateRange} | Unit: ${f.unit} | Dept: ${f.department} | Machine: ${f.machine} | Shift: ${f.shift}`, margin, y); y += 18;

  // simple KPIs
  const rows = filterData();
  const sum = (k) => rows.reduce((a,b) => a + (b[k]||0), 0);
  const kpis = [
    ["Energy (kWh)", fmt(sum("energy_kwh").toFixed(0))],
    ["Water (kL)", fmt(sum("water_kl").toFixed(0))],
    ["Waste (kg)", fmt(sum("waste_kg").toFixed(0))],
    ["Emissions (kgCO₂)", fmt(sum("emissions_kgco2").toFixed(0))],
  ];
  doc.setFont("helvetica","bold"); doc.text("KPIs (Totals)", margin, y); y += 14;
  doc.setFont("helvetica","normal");
  kpis.forEach(([k,v]) => { doc.text(`${k}: ${v}`, margin, y); y += 12; });

  y += 12;
  doc.setFont("helvetica","bold"); doc.text("Notes", margin, y); y += 12;
  doc.setFont("helvetica","normal");
  doc.text("• Review hotspots and alerts for operational anomalies.\n• Data in this report is generated from the selected period and filters.", margin, y);

  doc.save("sustainability_report.pdf");
}

// ----------------- Refresh -----------------
function refreshAll() {
  buildKpiTiles();
  renderOverallInsights();
  renderMetricInsights("energy_kwh");
  renderMetricInsights("water_kl");
  renderMetricInsights("waste_kg");
  renderMetricInsights("emissions_kgco2");
  buildGoals();
  buildAlerts();
}

// ----------------- Boot -----------------
(function boot(){
  restoreFilters();
  initFiltersUI();
  initNav();
  initTilesClick();
  initHeaderActions();
  refreshAll();
})();
