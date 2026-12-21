// Tek ortak süreç listesi: gameMode (5 sn) ve live probe (Dashboard açıkken 2,5 sn) ayrı ayrı `tasklist` çalıştırıyordu.
// Burada sonuç kısa süre önbelleğe alınır ve aynı anda gelen istekler tek `tasklist` çağrısını paylaşır.
const { execFile } = require('child_process');

const lower = (s) => String(s).toLowerCase();
let cache = { at: 0, names: new Set() };
let inflight = null;

function fetchImages() {
  return new Promise((resolve) => {
    execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, maxBuffer: 16 * 1024 * 1024 }, (err, out) => {
      const names = new Set();
      if (!err) {
        for (const line of String(out).split(/\r?\n/)) {
          const m = /^"([^"]+)"/.exec(line);
          if (m) names.add(lower(m[1]));
        }
        cache = { at: Date.now(), names };
        resolve(names);
      } else {
        resolve(names); // hata: boş küme döner, önbellek bozulmaz
      }
    });
  });
}

// maxAgeMs = 0: her zaman taze liste (oyun modu aç/kapa doğrulamaları). Büyükse o süreye kadar önbellek kullanılır.
function runningImages(maxAgeMs = 0) {
  if (maxAgeMs > 0) {
    if (Date.now() - cache.at < maxAgeMs) return Promise.resolve(cache.names);
    if (inflight) return inflight; // aynı anda gelen önbellekli istekler tek çağrıyı paylaşır
  }
  const p = fetchImages().finally(() => { if (inflight === p) inflight = null; });
  inflight = p;
  return p;
}

module.exports = { runningImages };
