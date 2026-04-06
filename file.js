let whoData = [], fentonData = [];
let chart;
const ctx = document.getElementById('growthChart').getContext('2d');

// Load growth chart JSON files
Promise.all([
  fetch('data/who_term.json').then(r=>r.json()),
  fetch('data/fenton_preterm.json').then(r=>r.json())
]).then(([who, fenton]) => {
  whoData = who;
  fentonData = fenton;
});

document.getElementById('growthForm').addEventListener('submit', e=>{
  e.preventDefault();

  const sex = document.getElementById('sex').value;
  const ga = parseFloat(document.getElementById('ga').value);
  const weight = parseFloat(document.getElementById('weight').value);
  const length = parseFloat(document.getElementById('length').value);
  const head = parseFloat(document.getElementById('head').value);

  const isPreterm = ga < 37;
  const chartUsed = isPreterm ? 'Fenton (Preterm)' : 'WHO (Term)';
  const refData = isPreterm ? fentonData : whoData;

  const record = refData.find(r=>r.ga===Math.round(ga)&&r.sex===sex);
  if(!record){alert('No data for that gestational age.');return;}

  const output = document.getElementById('output');
  output.style.display='block';
  output.innerHTML = `<strong>Chart used:</strong> ${chartUsed}<br>`;

  const inputs = {weight, length, head};
  const results = {};

  for(const [metric,val] of Object.entries(inputs)){
    if(!val) continue;
    results[metric] = computeZandPercentile(val, record[metric]);
    output.innerHTML += `${metric.charAt(0).toUpperCase()+metric.slice(1)}: z=${results[metric].z}, ${results[metric].percentile}th percentile<br>`;
  }

  // Show tabs
  const tabs = document.getElementById('metricTabs');
  tabs.style.display='flex';
  tabs.querySelectorAll('button').forEach(btn=>{
    btn.classList.toggle('active',btn.dataset.metric==='weight');
    btn.onclick = ()=>{
      tabs.querySelectorAll('button').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      drawGrowthChart(refData,sex,btn.dataset.metric,isPreterm,ga,inputs[btn.dataset.metric]);
    };
  });

  drawGrowthChart(refData,sex,'weight',isPreterm,ga,weight);
});

function computeZandPercentile(value, data){
  const mean = data.p50;
  const sd = (data.p90 - data.p10)/2.56; // approximate SD
  const z = (value - mean)/sd;
  const percentile = 0.5*(1+erf(z/Math.sqrt(2)))*100;
  return {z:z.toFixed(2),percentile:percentile.toFixed(1)};
}

function erf(x){
  const sign=Math.sign(x);x=Math.abs(x);
  const a1=0.254829592,a2=-0.284496736,a3=1.421413741,a4=-1.453152027,a5=1.061405429,p=0.3275911;
  const t=1/(1+p*x);
  const y=1-((((a5*t+a4)*t+a3)*t+a2)*t+a1)*t*Math.exp(-x*x);
  return sign*y;
}

function drawGrowthChart(data,sex,metric,isPreterm,ga,obsVal){
  const subset = data.filter(r=>r.sex===sex).sort((a,b)=>a.ga-b.ga);
  const labels=subset.map(r=>r.ga);
  const p10=subset.map(r=>r[metric].p10);
  const p50=subset.map(r=>r[metric].p50);
  const p90=subset.map(r=>r[metric].p90);
  const obs=obsVal?{x:ga,y:obsVal}:null;

  if(chart) chart.destroy();
  chart=new Chart(ctx,{
    type:'line',
    data:{
      labels,
      datasets:[
        {label:'10th percentile',data:p10,borderColor:'#FFA600',fill:false},
        {label:'50th percentile',data:p50,borderColor:'#0077cc',fill:false},
        {label:'90th percentile',data:p90,borderColor:'#00b24f',fill:false},
        ...(obs?[{label:'Observed',data:[obs],type:'scatter',borderColor:'red',backgroundColor:'red',pointRadius:6}]:[])
      ]
    },
    options:{
      responsive:true,maintainAspectRatio:false,
      plugins:{title:{display:true,text:`${metric[0].toUpperCase()+metric.slice(1)} vs GA (${isPreterm?'Fenton':'WHO'})`}},
      scales:{x:{title:{display:true,text:'Gestational Age (weeks)'}},
              y:{title:{display:true,text:`${metric==='head'?'Head Circumference (cm)':metric.charAt(0).toUpperCase()+metric.slice(1)+(metric==='weight'?' (g)':' (cm)')}`}}}
    }
  });
}
