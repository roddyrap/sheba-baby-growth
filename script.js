console.log("Enhanced script: GA days + bilinear interpolation");

let growthData = [];
let chart;
const ctx = document.getElementById("growthChart").getContext("2d");

document.getElementById("growthForm").addEventListener("submit", async e => {
  e.preventDefault();

  const birthType = document.getElementById("birthType").value; // singleton | twin
  const sex = document.getElementById("sex").value;            // male | female
  // Read both inputs explicitly as numbers
  const weeksInput = document.getElementById("gaWeeks").value;
  const daysInput  = document.getElementById("gaDays").value;
  // Convert; treat blanks or NaN safely as 0
  const weeks = Number(weeksInput) || 0;
  const days  = Number(daysInput)  || 0;
  // Compute fractional gestational age in weeks
  const ga = weeks + days / 7;
  const wt = parseFloat(document.getElementById("weight").value);

  const fileName = `data/dollberg_${birthType}_${sex}.json`;
  console.log("Selected dataset:", fileName, "GA:", ga.toFixed(2));

  try {
    const res = await fetch(fileName);
    if (!res.ok) throw new Error("Cannot load " + fileName);
    growthData = await res.json();
  } catch (err) {
    console.error(err);
    alert("Dataset load failed");
    return;
  }

  const percentile = estimatePercentileBilinear(ga, wt, growthData);
  const z = estimateZfromBilinear(ga, wt, growthData);

  const out = document.getElementById("output");
  out.style.display = "block";
  out.innerHTML = `
    <strong>Birth Type:</strong> ${birthType}<br>
    <strong>Sex:</strong> ${sex}<br>
    <strong>Gestational Age:</strong> ${weeks} wk + ${days} d&nbsp;(${ga.toFixed(2)} weeks)<br>
    <strong>Weight:</strong> ${wt.toLocaleString()} g<br>
    <strong>Estimated Percentile:</strong> ${percentile.toFixed(1)} th<br>
    <strong>Z‑score (approx):</strong> ${z.toFixed(2)}<br>
    <em>Dollberg 2005 (${birthType}, ${sex}) – bilinear model</em>
  `;

  drawChart(growthData, ga, wt, birthType, sex);
});

/* -------------------  Bilinear percentile estimator  ------------------- */
function estimatePercentileBilinear(ga, wt, data) {
  // find surrounding gestational ages
  const sorted = data.sort((a,b)=>a.ga-b.ga);
  let low = sorted[0], high = sorted[sorted.length-1];
  for (let i=0;i<sorted.length-1;i++){
    if (ga >= sorted[i].ga && ga <= sorted[i+1].ga){
      low = sorted[i]; high = sorted[i+1];
      break;
    }
  }
  const g1 = low.ga, g2 = high.ga;
  const fracG = (ga - g1) / (g2 - g1);

  // interpolate curve weights for each percentile key
  const percKeys = Object.keys(low.weight);
  const weightAtGA = {};
  percKeys.forEach(k=>{
    const p = k.slice(1);
    const val = low.weight[k] + fracG*(high.weight[k]-low.weight[k]);
    weightAtGA["p"+p] = val;
  });

  // now interpolate between surrounding percentile weights (linear in weight)
  const ps = percKeys.map(k=>parseInt(k.slice(1))).sort((a,b)=>a-b);
  for(let i=0;i<ps.length-1;i++){
    const p1=ps[i], p2=ps[i+1];
    const w1=weightAtGA["p"+p1], w2=weightAtGA["p"+p2];
    if (wt>=w1 && wt<=w2){
      const f=(wt-w1)/(w2-w1);
      return p1 + f*(p2-p1);
    }
  }
  if (wt<weightAtGA["p3"])  return 2.0;
  if (wt>weightAtGA["p97"]) return 98.0;
  return 50.0;
}

/* -------------------  Bilinear Z‑score estimator  ------------------- */
function estimateZfromBilinear(ga, wt, data){
  const sorted = data.sort((a,b)=>a.ga-b.ga);
  let low = sorted[0], high = sorted[sorted.length-1];
  for (let i=0;i<sorted.length-1;i++){
    if (ga >= sorted[i].ga && ga <= sorted[i+1].ga){
      low = sorted[i]; high = sorted[i+1];
      break;
    }
  }
  const g1 = low.ga, g2 = high.ga;
  const fracG = (ga - g1) / (g2 - g1);
  const interp = (key) => low.weight[key] + fracG*(high.weight[key]-low.weight[key]);

  const sd = (interp("p90") - interp("p10")) / 2.56;
  return (wt - interp("p50")) / sd;
}

/* -------------------  Chart (unchanged)  ------------------- */
function drawChart(data, ga, wt, birthType, sex){
  const titleText = `Dollberg 2005 – ${capitalize(birthType)} ${capitalize(sex)} Weight Percentiles`;
  const labels = data.map(d=>d.ga);
  const percentiles = ["p3","p5","p10","p25","p50","p75","p90","p95","p97"];
  const colors = ["#660000","#993300","#ff9900","#ccaa00",
                  "#0066cc","#33cc33","#009966","#336666","#003366"];

  const datasets = percentiles.map((p,i)=>({
    label:p.replace("p","")+"th %",
    data:data.map(d=>d.weight[p]),
    borderColor:colors[i],
    borderWidth:1,
    fill:false,
    tension:0.3
  }));

  datasets.push({
    label:"Observed",
    data:[{x:ga,y:wt}],
    type:"scatter",
    backgroundColor:"red",
    pointRadius:6
  });

  if (chart) chart.destroy();
  chart = new Chart(ctx,{
    type:"line",
    data:{labels,datasets},
    options:{
      responsive:true,
      plugins:{
        title:{display:true,text:titleText},
        legend:{position:"bottom"}
      },
scales:{
  x:{
    type: "linear",
    title:{display:true,text:"Gestational Age (weeks)"},
    ticks:{stepSize:1}
  },
  y:{
    title:{display:true,text:"Birthweight (g)"}
  }
}
    }
  });
}

function capitalize(s){ return s.charAt(0).toUpperCase() + s.slice(1); }
