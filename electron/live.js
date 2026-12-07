// Ekosistem sayfasının canlı verisi: uygulamaların kendi yerel arayüzlerinden (keşif dosyaları, yerel API'ler) okunur.
// Hiçbiri uygulamayı değiştirmez; yalnızca 127.0.0.1'e ve kullanıcının kendi klasörlerine bakar.
const fs = require('original-fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const ECO = path.join(os.homedir(), '.dynbar-ecosystem');
const lower = (s) => String(s).toLowerCase();

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
function alive(pid) {
  try { process.kill(pid, 0); return true; } catch { return false; }
}
async function get(port, p, token, ms = 1500) {
  try {
    const r = await fetch('http://127.0.0.1:' + port + p, { headers: token ? { authorization: 'Bearer ' + token } : {}, signal: AbortSignal.timeout(ms) });
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}
async function up(port, p = '/', ms = 1200) {
  try {
    const r = await fetch('http://127.0.0.1:' + port + p, { signal: AbortSignal.timeout(ms) });
    return r.status < 500;
  } catch { return false; }
}
function images() {
  return new Promise((resolve) => {
    execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, out) => {
      const s = new Set();
      if (!err) for (const l of String(out).split(/\r?\n/)) { const m = /^"([^"]+)"/.exec(l); if (m) s.add(lower(m[1])); }
      resolve(s);
    });
  });
}

// Pyramid: notlar düz .md dosyaları. En son değişen notun başlığı ve ilk satırları.
function latestNote() {
  const dir = process.env.PYRAMID_NOTES_DIR || path.join(os.homedir(), 'Documents', 'Pyramid');
  let best = null;
  const walk = (d, depth) => {
    let ents;
    try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (e.name.startsWith('.')) continue;
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (depth < 3 && !/^(recycle|trash|geri)/i.test(e.name)) walk(p, depth + 1); }
      else if (/\.md$/i.test(e.name)) {
        try { const t = fs.statSync(p).mtimeMs; if (!best || t > best.t) best = { p, t }; } catch { /* yok say */ }
      }
    }
  };
  walk(dir, 0);
  if (!best) return null;
  try {
    let txt = fs.readFileSync(best.p, 'utf8').replace(/\r\n/g, '\n');
    txt = txt.replace(/^---\n[\s\S]*?\n---\n/, '');
    const lines = txt.split('\n').map((x) => x.trim()).filter(Boolean);
    const title = (lines[0] || path.basename(best.p, '.md')).replace(/^#+\s*/, '').slice(0, 80);
    const body = lines.slice(1, 4).map((x) => x.replace(/^[#>*\-\s]+/, '')).join(' ').slice(0, 160);
    return { title, body, when: best.t };
  } catch { return null; }
}

// installed: { id: exePath } (Hub kayıtlarından)
async function probe(installed) {
  const running = {};
  const imgs = await images();
  for (const [id, exe] of Object.entries(installed || {})) running[id] = imgs.has(lower(path.basename(exe)));

  const dbf = readJson(path.join(ECO, 'dynamic-bar.json'));
  const phf = readJson(path.join(ECO, 'phoneix.json'));
  const snf = readJson(path.join(ECO, 'sentinel.json'));
  const [dyn, phx, sentinel, vr, sdesk] = await Promise.all([
    dbf && alive(dbf.pid) ? get(dbf.port, '/status', dbf.token) : null,
    phf && alive(phf.pid) ? get(phf.port, '/status', phf.token) : null,
    up(8765, '/'),
    up(5050, '/'),
    snf && alive(snf.pid) ? get(snf.port, '/status', snf.token) : null,
  ]);
  return { running, dynbar: dyn, phoneix: phx, sentinel: { up: sentinel, ...(sdesk || {}), desk: !!sdesk }, vrmon: { up: vr }, pyramid: latestNote(), at: Date.now() };
}

// Sentinel masaüstü köprüsüne komut: path '/shortcut' {accelerator} ya da '/wake'
async function sentinelCall(p, body) {
  const f = readJson(path.join(ECO, 'sentinel.json'));
  if (!f || !alive(f.pid)) return { ok: false, error: 'Sentinel masaüstü çalışmıyor ya da güncel değil' };
  try {
    const r = await fetch('http://127.0.0.1:' + f.port + p, { method: 'POST', headers: { authorization: 'Bearer ' + f.token, 'content-type': 'application/json' }, body: JSON.stringify(body || {}), signal: AbortSignal.timeout(3000) });
    return await r.json();
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}

module.exports = { probe, sentinelCall };
