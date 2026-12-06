const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const norm = (value) =>
  value.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9а-яё]+/gi, "");
const titleKey = (value) => norm(value.replace(/\s*[\(\[].*?[\)\]]/g, " ").replace(/\s+-\s+.*$/, " "));
const artistTokens = (value) => value.split(/\s*(?:,|&|;|\+|\bfeat\.?\b|\bft\.?\b|\bx\b|\band\b)\s*/i).map(norm).filter(Boolean);
function artistMatches(left, right) {
  const a = artistTokens(left), b = artistTokens(right);
  for (const one of a) for (const two of b) {
    if (one === two) return true;
    if (Math.min(one.length, two.length) >= 4 && (one.includes(two) || two.includes(one))) return true;
  }
  return false;
}

const html = await fetch("https://kworb.net/spotify/country/global_daily_totals.html", { headers: { "user-agent": UA } }).then((r) => r.text());
const all = [];
for (const row of html.split("<tr>").slice(1)) {
  const track = row.match(/\/track\/([A-Za-z0-9]{22})\.html">([^<]+)</);
  const artist = row.match(/\/artist\/[A-Za-z0-9]{22}\.html">([^<]+)</);
  if (!track || !artist) continue;
  const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
  const total = Number((cells[cells.length - 1] ?? "").replace(/[^\d]/g, ""));
  if (total >= 1_000_000) all.push({ title: track[2], artist: artist[1], total });
}
console.log("catalogue", all.length);

const sample = [];
const step = Math.floor(all.length / 100);
for (let i = 0; i < 100; i += 1) sample.push(all[(i * step + 7) % all.length]);

const stats = { exact: 0, titleOnly: 0, none: 0, cover: 0, direct: 0 };
const misses = [];
const started = Date.now();
for (const item of sample) {
  await sleep(200);
  const data = await fetch(
    `https://api.music.yandex.net/search?text=${encodeURIComponent(`${item.artist} ${item.title}`)}&type=track&page=0&no-correct=1`,
    { headers: { "user-agent": UA, accept: "application/json" } },
  ).then((r) => r.json()).catch(() => null);
  const tracks = data?.result?.tracks?.results ?? [];
  if (!tracks.length) { stats.none += 1; misses.push([item.title, item.artist]); continue; }
  const exact = tracks.find((t) => titleKey(t.title) === titleKey(item.title) && (t.artists ?? []).some((a) => artistMatches(a.name, item.artist)));
  const titleOnly = tracks.find((t) => titleKey(t.title) === titleKey(item.title));
  const found = exact ?? titleOnly;
  if (found?.coverUri) stats.cover += 1;
  const first = tracks[0];
  if (first?.coverUri && first?.albums?.[0]?.coverUri && first.coverUri !== first.albums[0].coverUri) stats.direct += 1;
  if (exact) stats.exact += 1;
  else if (titleOnly) { stats.titleOnly += 1; misses.push([item.title, item.artist, titleOnly.artists?.map((a) => a.name).join(", ")]); }
  else { stats.none += 1; misses.push([item.title, item.artist]); }
}
console.log({ ...stats, ms: Date.now() - started });
console.log("misses", misses.slice(0, 20));
