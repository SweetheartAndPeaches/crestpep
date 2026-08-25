/**
 * calculator page scripts
 * @package Innopeptide
 */

var syringeMax = 100; // current syringe type

// ── Core calculation ──
function calculate() {
  var vial  = parseFloat(document.getElementById('inputVial').value)  || 0;
  var water = parseFloat(document.getElementById('inputWater').value) || 0;
  var dose  = parseFloat(document.getElementById('inputDose').value)  || 0;

  if (vial <= 0 || water <= 0 || dose <= 0) return;

  var concMg  = vial / water;          // mg/ml
  var concMcg = concMg * 1000;         // mcg/ml
  var volMl   = dose / concMcg;        // ml per aliquot
  var units   = volMl * syringeMax;    // units on chosen syringe
  var doses   = Math.floor((vial * 1000) / dose);

  // Update result card
  var el = document.getElementById('resultUnits');
  el.textContent = units.toFixed(1);
  el.classList.remove('result-pop');
  void el.offsetWidth; // reflow
  el.classList.add('result-pop');

  document.getElementById('resultConc').textContent = concMg.toFixed(2) + ' mg/ml';
  document.getElementById('resultDoses').textContent = doses;
  document.getElementById('resultSyringeLabel').textContent = 'units on a ' + syringeMax + '-unit (1 ml) scale';

  // Gauge visual
  var pct = Math.min((units / syringeMax) * 100, 100);
  var fillEl = document.getElementById('gaugeFill');
  var labelEl = document.getElementById('gaugeLabel');
  var labelTextEl = document.getElementById('gaugeLabelText');
  fillEl.style.width = Math.max(pct, 1) + '%';
  labelEl.style.left = Math.max(pct, 1) + '%';

  // If fill is very small, move label outside the bar
  if (pct < 15) {
    labelTextEl.style.color = '#235497';
    labelTextEl.style.textShadow = 'none';
  } else {
    labelTextEl.style.color = '#fff';
    labelTextEl.style.textShadow = '0 1px 3px rgba(0,0,0,0.3)';
  }
  labelTextEl.textContent = units.toFixed(1) + ' u';

  // Scale labels
  document.getElementById('scaleMid').textContent = (syringeMax / 2) + ' u';
  document.getElementById('scaleMax').textContent = syringeMax + ' u';

  // Status color
  var statusEl = document.getElementById('gaugeStatus');
  if (pct > 80) {
    fillEl.style.background = 'linear-gradient(90deg, #235497, #ba1a1a)';
    statusEl.innerHTML = '<span class="w-2 h-2 rounded-full bg-error"></span><span class="font-semibold text-error">High volume — verify amount</span>';
  } else if (pct > 50) {
    fillEl.style.background = 'linear-gradient(90deg, #235497, #1a3f72)';
    statusEl.innerHTML = '<span class="w-2 h-2 rounded-full" style="background:#e8a317"></span><span class="font-semibold" style="color:#b8860b">Moderate volume</span>';
  } else {
    fillEl.style.background = 'linear-gradient(90deg, #235497, #1a3f72)';
    statusEl.innerHTML = '<span class="w-2 h-2 rounded-full bg-accent"></span><span class="font-semibold text-accent">Normal range</span>';
  }
  document.getElementById('gaugePct').textContent = pct.toFixed(0) + '% of scale';

  document.getElementById('syringeMl').textContent = volMl.toFixed(3);

  // Update range track fills
  updateRangeFill('rangeVial');
  updateRangeFill('rangeWater');
  updateRangeFill('rangeDose');
}

function updateRangeFill(id) {
  var r = document.getElementById(id);
  var pct = ((r.value - r.min) / (r.max - r.min)) * 100;
  r.style.setProperty('--pct', pct + '%');
}

// ── Sync input ↔ range ──
function syncFromRange(which) {
  var map = { vial: ['rangeVial','inputVial'], water: ['rangeWater','inputWater'], dose: ['rangeDose','inputDose'] };
  document.getElementById(map[which][1]).value = document.getElementById(map[which][0]).value;
  clearActivePreset();
  calculate();
}
function syncFromInput(which) {
  var map = { vial: ['inputVial','rangeVial'], water: ['inputWater','rangeWater'], dose: ['inputDose','rangeDose'] };
  var val = parseFloat(document.getElementById(map[which][0]).value);
  var range = document.getElementById(map[which][1]);
  if (val >= parseFloat(range.min) && val <= parseFloat(range.max)) range.value = val;
  clearActivePreset();
  calculate();
}

// ── Presets ──
function loadPreset(btn, vial, water, dose, name) {
  document.querySelectorAll('.preset-chip').forEach(function(c){ c.classList.remove('active'); });
  btn.classList.add('active');
  setValues(vial, water, dose, name);
}
function loadPresetFromTable(vial, water, dose, name) {
  document.querySelectorAll('.preset-chip').forEach(function(c){ c.classList.remove('active'); });
  setValues(vial, water, dose, name);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function setValues(vial, water, dose, name) {
  document.getElementById('inputVial').value = vial;
  document.getElementById('rangeVial').value = Math.min(vial, 100);
  document.getElementById('inputWater').value = water;
  document.getElementById('rangeWater').value = water;
  document.getElementById('inputDose').value = dose;
  document.getElementById('rangeDose').value = Math.min(dose, 5000);
  if (name) document.getElementById('pepName').value = name;
  calculate();
}
function clearActivePreset() {
  // don't clear syringe chips
}

// ── Syringe type ──
function setSyringe(max, btn) {
  syringeMax = max;
  document.querySelectorAll('#syr100,#syr50,#syr30').forEach(function(c){ c.classList.remove('active'); });
  btn.classList.add('active');
  calculate();
}

// ── Unit converter ──
function convertFrom(unit) {
  var mcg, mg, g;
  if (unit === 'mcg') {
    mcg = parseFloat(document.getElementById('convMcg').value) || 0;
    mg = mcg / 1000;
    g = mcg / 1000000;
  } else if (unit === 'mg') {
    mg = parseFloat(document.getElementById('convMg').value) || 0;
    mcg = mg * 1000;
    g = mg / 1000;
  } else {
    g = parseFloat(document.getElementById('convG').value) || 0;
    mcg = g * 1000000;
    mg = g * 1000;
  }
  if (unit !== 'mcg') document.getElementById('convMcg').value = mcg;
  if (unit !== 'mg')  document.getElementById('convMg').value = parseFloat(mg.toPrecision(8));
  if (unit !== 'g')   document.getElementById('convG').value = parseFloat(g.toPrecision(8));
}

// ── Init ──
calculate();

