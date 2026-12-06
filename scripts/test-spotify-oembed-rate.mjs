const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const html = await fetch("https://kworb.net/spotify/country/global_daily_totals.html", { headers: { "user-agent": UA } }).then((r) => r.text());
const ids = [...html.matchAll(/\/track\/([A-Za-z0-9]{22})\.html/g)].map((m) => m[1]).slice(1000, 1150);

const interval = 250;
let nextAt = 0;
let index = 0;
let ok = 0;
let failed = 0;
const statuses = {};
const started = Date.now();
async function throttle() {
  const now = Date.now();
  const wait = Math.max(0, nextAt - now);
  nextAt = Math.max(now, nextAt) + interval;
  if (wait > 0) await sleep(wait);
}
async function worker() {
  while (index < ids.length) {
    const i = index++;
    await throttle();
    try {
      const response = await fetch(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/track/${ids[i]}`)}`,
        { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) },
      );
      statuses[response.status] = (statuses[response.status] ?? 0) + 1;
      if (response.ok) { ok += 1; await response.json(); }
      else { failed += 1; await response.text(); }
    } catch { failed += 1; }
  }
}
await Promise.all(Array.from({ length: 4 }, () => worker()));
console.log({ ok, failed, statuses, ms: Date.now() - started });
