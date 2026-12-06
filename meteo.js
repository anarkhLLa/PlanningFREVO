/* Météo : bandeau fin au-dessus de chaque jour (Open-Meteo, gratuit, sans clé, modèles Météo-France pour la France) */
const WX_KEY = 'planning.meteo';
const WX_TTL = 2 * 3600e3;
const WX_CODES = {
  0: ['sun', 'Ciel dégagé'], 1: ['sun', 'Peu nuageux'], 2: ['part', 'Éclaircies'], 3: ['cloud', 'Couvert'],
  45: ['fog', 'Brouillard'], 48: ['fog', 'Brouillard givrant'],
  51: ['rain', 'Bruine légère'], 53: ['rain', 'Bruine'], 55: ['rain', 'Bruine forte'], 56: ['rain', 'Bruine verglaçante'], 57: ['rain', 'Bruine verglaçante'],
  61: ['rain', 'Pluie faible'], 63: ['rain', 'Pluie'], 65: ['rain', 'Pluie forte'], 66: ['rain', 'Pluie verglaçante'], 67: ['rain', 'Pluie verglaçante'],
  71: ['snow', 'Neige faible'], 73: ['snow', 'Neige'], 75: ['snow', 'Neige forte'], 77: ['snow', 'Grésil'],
  80: ['rain', 'Averses'], 81: ['rain', 'Averses'], 82: ['rain', 'Fortes averses'], 85: ['snow', 'Averses de neige'], 86: ['snow', 'Averses de neige'],
  95: ['storm', 'Orage'], 96: ['storm', 'Orage et grêle'], 99: ['storm', 'Orage et grêle']
};
const WX_ICON = {
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  part: '<path d="M8.5 3.5v1.6M3.2 8.8h1.6M4.8 5.1l1.1 1.1M12.2 5.1l-1.1 1.1"/><path d="M5.6 11.2a3.4 3.4 0 0 1 5.9-3"/><path d="M8 19h9a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.2A2.9 2.9 0 0 0 8 19z"/>',
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .5-8 5.8 5.8 0 0 0-11.2 1.4A3.3 3.3 0 0 0 7 18.5z"/>',
  fog: '<path d="M4 9h16M3 13h18M5 17h14"/>',
  rain: '<path d="M7 14.5h10.5a3.8 3.8 0 0 0 .5-7.5 5.5 5.5 0 0 0-10.6 1.3A3.1 3.1 0 0 0 7 14.5z"/><path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5"/>',
  snow: '<path d="M7 14h10.5a3.8 3.8 0 0 0 .5-7.5 5.5 5.5 0 0 0-10.6 1.3A3.1 3.1 0 0 0 7 14z"/><path d="M8.5 18h.01M12 20h.01M15.5 18h.01" stroke-width="2.6"/>',
  storm: '<path d="M7 14h10.5a3.8 3.8 0 0 0 .5-7.5 5.5 5.5 0 0 0-10.6 1.3A3.1 3.1 0 0 0 7 14z"/><path d="M12.5 15l-2 3.2h3l-2 3.3"/>'
};
let WX = (() => { try { return JSON.parse(localStorage.getItem(WX_KEY)) || null; } catch (e) { return null; } })();
let wxBusy = false;

const wxCfg = () => S.settings.wx || (S.settings.wx = { on: true });
function wxStrip(day) {
  const c = wxCfg();
  if (!c.on) return '';
  if (c.lat == null) return day === today() ? `<div class="wx wx-set" data-act="wx-setup">Météo : choisir une ville dans les réglages</div>` : '';
  const d = WX && WX.loc === wxLocKey() && WX.days[day];
  if (!d) return '';
  const [k, label] = WX_CODES[d.c] || ['cloud', '—'];
  const extra = [];
  if (d.pp != null && d.pp >= 20) extra.push(`${d.pp} %`);
  if (d.mm >= 0.5) extra.push(`${Math.round(d.mm)} mm`);
  if (d.w >= 30) extra.push(`vent ${Math.round(d.w)} km/h`);
  return `<div class="wx k-${k}" title="${label}${d.pp != null ? ' · pluie ' + d.pp + ' %' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true">${WX_ICON[k]}</svg><span class="wx-l">${label}</span><b>${Math.round(d.tx)}°</b><small>${Math.round(d.tn)}°</small>${extra.length ? `<span class="wx-x">${extra.join(' · ')}</span>` : ''}</div>`;
}
const wxLocKey = () => { const c = wxCfg(); return c.lat == null ? '' : c.lat.toFixed(2) + ',' + c.lon.toFixed(2); };
async function wxRefresh(force) {
  const c = wxCfg();
  if (!c.on || c.lat == null || wxBusy || !navigator.onLine) return;
  if (!force && WX && WX.loc === wxLocKey() && Date.now() - WX.at < WX_TTL) return;
  wxBusy = true;
  try {
    const u = `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max&timezone=auto&past_days=7&forecast_days=16`;
    const r = await fetch(u); if (!r.ok) throw new Error(r.status);
    const j = await r.json(), D = j.daily, days = {};
    D.time.forEach((t, i) => { days[t] = { c: D.weather_code[i], tx: D.temperature_2m_max[i], tn: D.temperature_2m_min[i], pp: D.precipitation_probability_max?.[i], mm: D.precipitation_sum?.[i] || 0, w: D.wind_speed_10m_max?.[i] || 0 }; });
    WX = { loc: wxLocKey(), at: Date.now(), days };
    try { localStorage.setItem(WX_KEY, JSON.stringify(WX)); } catch (e) {}
    if (['planning', 'settings'].includes(S.settings.view)) render();
  } catch (e) { if (force) toast('Météo indisponible pour le moment'); }
  wxBusy = false;
}
function wxSetLoc(lat, lon, name) {
  Object.assign(wxCfg(), { lat: +lat, lon: +lon, name, on: true });
  save(); render(); wxRefresh(true);
}
function wxLocate() {
  if (!navigator.geolocation) { toast('Position indisponible ici'); return; }
  toast('Recherche de ta position…');
  navigator.geolocation.getCurrentPosition(p => wxSetLoc(p.coords.latitude, p.coords.longitude, 'Ma position'),
    () => toast('Position refusée : entre plutôt une ville'), { timeout: 15000, maximumAge: 3600e3 });
}
async function wxCity(q) {
  q = (q || '').trim(); if (!q) return;
  try {
    const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=fr&format=json`);
    const j = await r.json(), x = j.results && j.results[0];
    if (!x) { toast('Ville introuvable'); return; }
    wxSetLoc(x.latitude, x.longitude, x.name + (x.admin2 ? ' (' + x.admin2 + ')' : ''));
    toast('Météo : ' + x.name);
  } catch (e) { toast('Recherche impossible (hors ligne ?)'); }
}
function wxSettingsHTML() {
  const c = wxCfg();
  return `<div class="card"><h3>Météo</h3>
    <p>Un bandeau fin au-dessus de chaque jour du planning (prévisions sur 16 jours, Open-Meteo / Météo-France). ${c.lat != null ? `Lieu : <b>${esc(c.name || 'Ma position')}</b>` : '<b>Aucun lieu choisi.</b>'}</p>
    <form id="wxForm" class="cat-add" autocomplete="off"><input name="city" placeholder="Ville (ex. Agen)" maxlength="80"><button class="btn primary">Choisir</button></form>
    <button class="btn" data-act="wx-pos">Utiliser ma position</button><button class="btn" data-act="wx-toggle">${c.on ? 'Masquer la météo' : 'Afficher la météo'}</button></div>`;
}
function wxAct(a) {
  if (a === 'wx-pos') { wxLocate(); return true; }
  if (a === 'wx-toggle') { const c = wxCfg(); c.on = !c.on; save(); render(); wxRefresh(); return true; }
  if (a === 'wx-setup') { S.settings.view = 'settings'; save(); render(false); setTimeout(() => document.getElementById('wxForm')?.scrollIntoView({ block: 'center' }), 50); return true; }
  return false;
}
