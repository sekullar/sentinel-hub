const fs = require('fs');

const HEADERS = { 'User-Agent': 'SentinelHub' };

function pickInstaller(assets) {
  const exes = assets.filter((a) => /\.exe$/i.test(a.name));
  const asset = exes.find((a) => /setup/i.test(a.name)) || exes[0];
  if (!asset) throw new Error('NO_ASSET');
  return asset;
}

// Latest release through the public web pages. The API allows only 60 anonymous requests per hour per IP
// (shared Wi-Fi networks use that up quickly); these pages are not covered by that limit.
async function latestReleaseWeb(repo) {
  const res = await fetch(`https://github.com/${repo}/releases/latest`, { headers: HEADERS, redirect: 'manual' });
  const loc = res.headers.get('location') || '';
  const m = /\/releases\/tag\/([^/?#]+)/.exec(loc);
  if (res.status === 404) throw new Error('NO_RELEASE');
  if (!m) throw new Error(`GitHub web ${res.status}`);
  const tag = decodeURIComponent(m[1]);
  const page = await fetch(`https://github.com/${repo}/releases/expanded_assets/${encodeURIComponent(tag)}`, { headers: HEADERS });
  if (!page.ok) throw new Error(`GitHub web ${page.status}`);
  const html = await page.text();
  const prefix = `/${repo}/releases/download/${encodeURIComponent(tag)}/`;
  const assets = [...html.matchAll(/href="([^"]+)"/g)]
    .map((x) => x[1])
    .filter((href) => href.startsWith(prefix))
    .map((href) => ({ name: decodeURIComponent(href.slice(prefix.length)), browser_download_url: `https://github.com${href}` }));
  return { version: tag, asset: pickInstaller(assets) };
}

// Latest GitHub release of a repo and its Windows installer. Prefers the asset named "...Setup...".
// Falls back to the web pages when the API is rate limited (403/429) or unreachable.
async function latestRelease(repo) {
  let res;
  try {
    res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { ...HEADERS, Accept: 'application/vnd.github+json' },
    });
  } catch {
    return latestReleaseWeb(repo);
  }
  if (res.status === 404) throw new Error('NO_RELEASE');
  if (res.status === 403 || res.status === 429) return latestReleaseWeb(repo);
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  const rel = await res.json();
  return { version: rel.tag_name, asset: pickInstaller(rel.assets || []) };
}

async function download(url, dest, onPercent) {
  const res = await fetch(url, { headers: HEADERS });
  if (!res.ok) throw new Error(`Download ${res.status}`);
  const total = Number(res.headers.get('content-length')) || 0;
  const out = fs.createWriteStream(dest);
  let got = 0;
  for await (const chunk of res.body) {
    out.write(chunk);
    got += chunk.length;
    if (total) onPercent(Math.round((got / total) * 100));
  }
  await new Promise((resolve, reject) => out.end((err) => (err ? reject(err) : resolve())));
}

function parseVersion(v) {
  return String(v).replace(/^v/i, '').split(/[.-]/).map((n) => parseInt(n, 10) || 0);
}

function isNewer(latest, current) {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const diff = (a[i] || 0) - (b[i] || 0);
    if (diff) return diff > 0;
  }
  return false;
}

module.exports = { latestRelease, download, isNewer };
