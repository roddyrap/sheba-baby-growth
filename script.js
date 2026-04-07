console.log("Script loaded…");

// Global vars
let dollbergData = [];
let chart;
const ctx = document.getElementById("growthChart").getContext("2d");

// === Load Dataset ===
console.log("Fetching dataset JSON…");
fetch("data/dollberg_male_singleton.json")
  .then(r => {
    console.log("Fetch status:", r.status);
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  })
  .then(data => {
    dollbergData = data;
    console.log("Dataset loaded. Number of weeks:", dollbergData.length);
    console.log("First entry:", dollbergData[0]);
  })
  .catch(err => {
    console.error("Error loading dataset:", err);
    alert("Dataset could not be loaded. Check console.");
  });

// === Form submission ===
document.getElementById("growthForm").addEventListener("submit", e => {
  e.preventDefault();
  const ga = parseFloat(document.getElementById("ga").value);
  const wt = parseFloat(document.getElementById("weight").value);
  console.log("Form submitted - GA:", ga, "Weight:", wt);

  if (!dollbergData || dollbergData.length === 0) {
    alert("Dataset not loaded yet. Wait a few seconds and retry.");
    return;
  }

  const ref = findNearestWeek(dollbergData, ga);
  console.log("Reference week:", ref.ga, ref.weight);

  const percentile = estimatePercentile(wt, ref.weight);
  const z = estimateZ(wt, ref.weight);

  console.log("Calculated percentile:", percentile, "Z:", z);

  const out = document.getElementById("output");
  out.style.display = "block";
  out.innerHTML = `
    <strong>Gestational Age:</strong> ${ga.toFixed(1)} weeks<br>
    <strong>Weight:</strong> ${wt.toLocaleString()} g<br>
    <strong>Estimated Percentile:</strong> ${percentile.toFixed(1)} th<br>
    <strong>Z‑score (approx):</strong> ${z.toFixed(2)}<br>
    <em>Dataset: Dollberg et al. 2005 (Male Singleton)</em>
  `;

  drawChart(dollbergData, ga, wt);
});

// === Helper functions ===
function findNearestWeek(arr, ga) {
  return arr.reduce((a, b) =>
    Math.abs(b.ga - ga) < Math.abs(a.ga - ga) ? b : a
  );
}

function estimatePercentile(weight, set) {
  const percKeys = Object.keys(set).map(k => parseInt(k.slice(1))).sort((a, b) => a - b);
  for (let i = 0; i < percKeys.length - 1; i++) {
    const p1 = percKeys[i], p2 = percKeys[i + 1];
    const w1 = set["p" + p1], w2 = set["p" + p2];
    if (weight >= w1 && weight <= w2) {
      const frac = (weight - w1) / (w2 - w1);
      return p1 + frac * (p2 - p1);
    }
  }
  if (weight < set.p3) return 2.0;
  if (weight > set.p97) return 98.0;
  return 50.0;
}

function estimateZ(weight, set) {
  const sd = (set.p90 - set.p10) / 2.56;
  return (weight - set.p50) / sd;
}

function drawChart(data, ga, wt){
  console.log("Drawing all 9 percentile curves…");

  const labels = data.map(d => d.ga);

  // Build dataset list dynamically from all available percentiles
  const percentileKeys = ["p3","p5","p10","p25","p50","p75","p90","p95","p97"];
  const colors = [
    "#660000", "#993300", "#ff9900", "#cccc00",
    "#0066cc", "#33cc33", "#009966", "#336666", "#003366"
  ];

  const datasets = percentileKeys.map((key,i) => ({
    label: key.replace("p","")+"th %",
    data: data.map(d => ({ x: d.ga, y: d.weight[key] })),
    borderColor: colors[i % colors.length],
    borderWidth: 1,
    fill: false,
    tension: 0.3
  }));

  // Add observed point
  datasets.push({
    label: "Observed",
    data: [{x: ga, y: wt}],
    type: "scatter",
    backgroundColor: "red",
    pointRadius: 6
  });

  if (chart) chart.destroy();
  chart = new Chart(ctx, {
    type: "line",
    data: { datasets },
    options: {
      responsive: true,
      plugins: {
        title: {
          display: true,
          text: "Dollberg 2005 – Male Singleton Weight Percentiles (3‑97)"
        },
        legend: { position: "bottom" }
      },
      scales: {
        x: { type: "linear", title: { display: true, text: "Gestational Age (weeks)" } },
        y: { title: { display: true, text: "Birthweight (g)" } }
      }
    }
  });

  console.log("All percentile curves drawn.");
}

