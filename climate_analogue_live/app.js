
const root = document.getElementById('root');

const App = () => {
  const container = document.createElement('div');
  container.className = 'bg-white p-6 rounded-2xl shadow-xl';
  container.innerHTML = `
    <h1 class="text-3xl font-bold text-center mb-4">🌍 Climate Analogue & Species Selector</h1>
    <p class="text-sm text-gray-600 text-center mb-6">Type a location (place name or coordinates). Click Auto-Fill to fetch climate normals and core variables automatically.</p>
    <div id="form-area" class="grid grid-cols-1 md:grid-cols-2 gap-4"></div>
    <div id="result-area" class="mt-6"></div>
  `;
  root.appendChild(container);

  const formArea = container.querySelector('#form-area');
  const resultArea = container.querySelector('#result-area');

  formArea.innerHTML = `
    <input id="location" placeholder="Location or 'lat,lon' (e.g., Seville, Spain or 37.3891,-5.9845)" class="p-3 border rounded-md" />
    <div class="flex gap-2">
      <button id="autofill" class="p-3 bg-emerald-600 text-white rounded-md">Auto-Fill</button>
      <button id="clear" class="p-3 bg-gray-200 rounded-md">Clear</button>
    </div>
    <input id="temp" placeholder="Mean annual temperature (°C)" class="p-3 border rounded-md" />
    <input id="rainfall" placeholder="Annual rainfall (mm)" class="p-3 border rounded-md" />
    <input id="humidity" placeholder="Mean relative humidity (%)" class="p-3 border rounded-md" />
    <input id="wind" placeholder="Mean wind speed (m/s)" class="p-3 border rounded-md" />
    <input id="pet" placeholder="Potential evapotranspiration (mm/yr) - optional" class="p-3 border rounded-md" />
    <input id="soil" placeholder="Soil type (sandy / loamy / clay / chalky)" class="p-3 border rounded-md" />
    <input id="ph" placeholder="Soil pH" class="p-3 border rounded-md" />
    <input id="recharge" placeholder="Groundwater recharge (mm/yr) - optional" class="p-3 border rounded-md" />
    <select id="year" class="p-3 border rounded-md"><option value="2050">2050</option><option value="2030">2030</option><option value="2080">2080</option></select>
    <select id="scenario" class="p-3 border rounded-md"><option>RCP4.5</option><option>RCP8.5</option><option>RCP2.6</option></select>
    <div class="md:col-span-2 text-center mt-4">
      <button id="match" class="p-3 bg-blue-600 text-white rounded-md w-full md:w-auto">Find Climate Analogue and Species</button>
    </div>
  `;

  const el = id => container.querySelector('#' + id);

  async function geocode(query) {
    // If user provided lat,lon return those
    const latlonMatch = query.trim().match(/^\s*([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)\s*$/);
    if (latlonMatch) {
      return { lat: Number(latlonMatch[1]), lon: Number(latlonMatch[2]), name: query };
    }
    // Nominatim geocoding
    const url = 'https://nominatim.openstreetmap.org/search?format=json&q=' + encodeURIComponent(query) + '&limit=1';
    const res = await fetch(url, { headers: { 'User-Agent': 'ClimateAnalogueTool/1.0 (+https://example.com)' } });
    const data = await res.json();
    if (!data || data.length === 0) throw new Error('Location not found');
    return { lat: Number(data[0].lat), lon: Number(data[0].lon), name: data[0].display_name };
  }

  async function fetchClimateNormals(lat, lon) {
    // Using Open-Meteo climate normals endpoint. This returns monthly normals for 1991-2020 by default.
    // Docs: https://open-meteo.com/en/docs/climate-api
    const url = `https://climate-api.open-meteo.com/v1/climate?latitude=${lat}&longitude=${lon}&start_year=1991&end_year=2020`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Climate API error');
    const data = await res.json();
    // We'll compute mean annual temp and total precipitation from monthly normals if available
    const temp_monthly = data?.monthly_mean_temperature_c;
    const precip_monthly = data?.monthly_total_precipitation_mm;
    const humidity_monthly = data?.monthly_mean_relative_humidity;
    const wind_monthly = data?.monthly_mean_wind_speed;
    const pet_annual = data?.annual_potential_evapotranspiration_mm || null;

    const meanTemp = temp_monthly ? (temp_monthly.reduce((a,b)=>a+b,0)/temp_monthly.length).toFixed(2) : null;
    const totalPrecip = precip_monthly ? precip_monthly.reduce((a,b)=>a+b,0).toFixed(2) : null;
    const meanHum = humidity_monthly ? (humidity_monthly.reduce((a,b)=>a+b,0)/humidity_monthly.length).toFixed(1) : null;
    const meanWind = wind_monthly ? (wind_monthly.reduce((a,b)=>a+b,0)/wind_monthly.length).toFixed(2) : null;

    return { meanTemp, totalPrecip, meanHum, meanWind, pet_annual: pet_annual || null };
  }

  async function handleAutoFill() {
    const q = el('location').value.trim();
    if (!q) return alert('Please enter a location or coordinates');
    resultArea.innerHTML = '<p class="text-sm text-gray-600">Geocoding location and fetching climate normals…</p>';
    try {
      const geo = await geocode(q);
      const normals = await fetchClimateNormals(geo.lat, geo.lon);
      // Fill form fields with fetched values if present
      if (normals.meanTemp !== null) el('temp').value = normals.meanTemp;
      if (normals.totalPrecip !== null) el('rainfall').value = normals.totalPrecip;
      if (normals.meanHum !== null) el('humidity').value = normals.meanHum;
      if (normals.meanWind !== null) el('wind').value = normals.meanWind;
      if (normals.pet_annual !== null) el('pet').value = normals.pet_annual;
      resultArea.innerHTML = `<p class="text-sm text-green-700">Auto-fill complete for <strong>${geo.name}</strong>. Adjust values if needed, then press 'Find Climate Analogue and Species'.</p>`;
    } catch (err) {
      resultArea.innerHTML = `<p class="text-sm text-red-600">Auto-fill failed: ${err.message}</p>`;
      console.error(err);
    }
  }

  function simpleAnalogue(temp, rain) {
    // Simple analogue selection based on temp and rainfall heuristics
    if (temp === null || rain === null) return { name: 'Unknown analogue - insufficient data' };
    const t = Number(temp), r = Number(rain);
    if (t < 10) return { name: 'Cool temperate (e.g., Bordeaux, France)' };
    if (t >= 10 && t < 16 && r > 900) return { name: 'Moist temperate (e.g., Ljubljana, Slovenia)' };
    if (t >= 16 && t < 22) return { name: 'Warm temperate / Mediterranean fringe (e.g., Lisbon, Portugal)' };
    if (t >= 22 && r < 500) return { name: 'Hot Mediterranean (e.g., Seville, Spain)' };
    return { name: 'General temperate (mixed)' };
  }

  const speciesDB = [
    { scientific: 'Quercus ilex', common: 'Holm oak', minTemp: 10, maxTemp:25, minRain:300, maxRain:900, soils: ['sandy','loamy'] },
    { scientific: 'Lavandula stoechas', common: 'Spanish lavender', minTemp:9, maxTemp:28, minRain:200, maxRain:800, soils: ['sandy','loamy'] },
    { scientific: 'Phillyrea angustifolia', common: 'Narrow-leaved mock privet', minTemp:8, maxTemp:26, minRain:250, maxRain:900, soils:['loamy','chalky'] },
    { scientific: 'Cistus albidus', common: 'Grey-leaved cistus', minTemp:10, maxTemp:30, minRain:200, maxRain:700, soils:['sandy','loamy'] },
    { scientific: 'Rosmarinus officinalis', common: 'Rosemary', minTemp:8, maxTemp:30, minRain:250, maxRain:800, soils:['sandy','loamy','chalky'] },
    { scientific: 'Quercus robur', common: 'English oak', minTemp:5, maxTemp:20, minRain:500, maxRain:1500, soils:['loamy','clay'] },
    { scientific: 'Betula pendula', common: 'Silver birch', minTemp:-5, maxTemp:18, minRain:400, maxRain:1400, soils:['sandy','loamy'] },
    { scientific: 'Pinus halepensis', common: 'Aleppo pine', minTemp:10, maxTemp:32, minRain:200, maxRain:800, soils:['sandy','rocky'] }
  ];

  function matches(spec, input) {
    const t = input.temp !== '' ? Number(input.temp) : null;
    const r = input.rainfall !== '' ? Number(input.rainfall) : null;
    const ph = input.ph !== '' ? Number(input.ph) : null;
    const soil = input.soil ? input.soil.toLowerCase() : '';
    if (t === null || r === null) return false;
    if (t < spec.minTemp - 1 || t > spec.maxTemp + 1) return false;
    if (r < spec.minRain - 50 || r > spec.maxRain + 100) return false;
    if (ph !== null && isFinite(ph)) {
      // skip ph matching for simplicity
    }
    if (soil && spec.soils && !spec.soils.some(s => soil.includes(s))) return false;
    return true;
  }

  function handleMatch() {
    const input = {
      temp: el('temp').value.trim(),
      rainfall: el('rainfall').value.trim(),
      humidity: el('humidity').value.trim(),
      wind: el('wind').value.trim(),
      pet: el('pet').value.trim(),
      soil: el('soil').value.trim(),
      ph: el('ph').value.trim(),
      recharge: el('recharge').value.trim(),
      year: el('year').value,
      scenario: el('scenario').value
    };
    if (!input.temp || !input.rainfall) {
      resultArea.innerHTML = '<p class="text-sm text-red-600">Please fill mean annual temperature and annual rainfall first (use Auto-Fill if needed).</p>';
      return;
    }
    const analogue = simpleAnalogue(input.temp, input.rainfall);
    const matchesList = speciesDB.filter(s => matches(s, input));
    let html = `<h2 class="text-xl font-semibold text-emerald-700">Match Result</h2>`;
    html += `<p class="mt-2">Analogue region: <strong>${analogue.name}</strong></p>`;
    html += `<div class="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">`;
    html += `<div class="bg-slate-50 p-4 rounded-md"><h3 class="font-semibold">Input (interpreted)</h3><ul>`;
    html += `<li>Mean annual temp: ${input.temp ? input.temp + ' °C' : '—'}</li>`;
    html += `<li>Annual rainfall: ${input.rainfall ? input.rainfall + ' mm' : '—'}</li>`;
    html += `<li>Soil: ${input.soil || '—'}</li>`;
    html += `<li>pH: ${input.ph || '—'}</li>`;
    html += `</ul></div>`;
    html += `<div class="bg-slate-50 p-4 rounded-md"><h3 class="font-semibold">Suggested species</h3>`;
    if (matchesList.length) {
      html += `<ul>`;
      matchesList.forEach(m => {
        html += `<li class="mt-2"><strong>${m.scientific}</strong> — ${m.common}<div class="text-xs text-gray-600">Temp range: ${m.minTemp}-${m.maxTemp} °C; Rainfall: ${m.minRain}-${m.maxRain} mm</div></li>`;
      });
      html += `</ul>`;
      html += `</div></div>`;
      html += `<div class="mt-4 flex gap-2"><button id="download" class="p-2 bg-blue-600 text-white rounded-md">Download CSV</button><button id="reset" class="p-2 bg-gray-200 rounded-md">Reset</button></div>`;
    } else {
      html += `<p class="text-sm text-gray-600">No close matches found. Try broadening input ranges or leaving soil/pH blank.</p>`;
      html += `</div></div>`;
    }
    resultArea.innerHTML = html;
    const dlBtn = document.getElementById('download');
    if (dlBtn) dlBtn.addEventListener('click', ()=> {
      const rows = matchesList.map(m => ({scientific: m.scientific, common: m.common, temp_range: m.minTemp + '-' + m.maxTemp, rainfall_range: m.minRain + '-' + m.maxRain }));
      if (!rows.length) return alert('No species to download');
      const header = Object.keys(rows[0]).join(',') + '\n';
      const body = rows.map(r => Object.values(r).map(v => '"' + String(v).replace(/"/g,'""') + '"').join(',')).join('\n');
      const blob = new Blob([header+body], {type: 'text/csv'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'species_suggestions.csv'; a.click(); URL.revokeObjectURL(url);
    });
    const resetBtn = document.getElementById('reset');
    if (resetBtn) resetBtn.addEventListener('click', ()=> { location.reload(); });
  }

  container.querySelector('#autofill').addEventListener('click', handleAutoFill);
  container.querySelector('#match').addEventListener('click', handleMatch);
  container.querySelector('#clear').addEventListener('click', ()=>{
    container.querySelectorAll('input').forEach(i=>i.value='');
    resultArea.innerHTML = '';
  });
};

App();
