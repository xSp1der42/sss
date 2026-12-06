const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const norm = (v) => v.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9а-яё]+/gi, "");
const titleKey = (v) => norm(v.replace(/\s*[\(\[].*?[\)\]]/g, " ").replace(/\s+-\s+.*$/, " "));
const artistTokens = (v) => v.split(/\s*(?:,|&|;|\+|\bfeat\.?\b|\bft\.?\b|\bx\b|\band\b)\s*/i).map(norm).filter(Boolean);
function artistMatches(a, b) {
  const x = artistTokens(a), y = artistTokens(b);
  for (const one of x) for (const two of y) {
    if (one === two) return true;
    if (Math.min(one.length, two.length) >= 4 && (one.includes(two) || two.includes(one))) return true;
  }
  return false;
}
const cover = (t) => {
  const uri = t?.coverUri ?? t?.albums?.[0]?.coverUri;
  return uri ? `https://${uri.replace("%%", "1000x1000")}` : null;
};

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
const step = Math.floor(all.length / 100);
const sample = Array.from({ length: 100 }, (_, i) => all[(i * step + 7) % all.length]);

const groups = new Map();
for (const track of sample) {
  const key = norm(track.artist);
  if (!groups.has(key)) groups.set(key, { artist: track.artist, tracks: [] });
  groups.get(key).tracks.push(track);
}
console.log("sample", sample.length, "groups", groups.size, "multi", [...groups.values()].filter((g) => g.tracks.length >= 2).length);

const covers = new Map();
const missing = [];
const stats = { groupMatched: 0, groupMissing: 0, noArtist: 0 };
for (const group of groups.values()) {
  if (group.tracks.length < 2) { missing.push(...group.tracks); continue; }
  await sleep(200);
  const search = await fetch(
    `https://api.music.yandex.net/search?text=${encodeURIComponent(group.artist)}&type=artist&page=0&no-correct=1`,
    { headers: { "user-agent": UA, accept: "application/json" } },
  ).then((r) => r.json()).catch(() => null);
  const artists = search?.result?.artists?.results ?? [];
  const artist = artists.find((a) => norm(a.name) === norm(group.artist)) ?? artists[0];
  if (!artist) { stats.noArtist += group.tracks.length; missing.push(...group.tracks); continue; }
  await sleep(200);
  const first = await fetch(
    `https://api.music.yandex.net/artists/${artist.id}/tracks?page=0&pageSize=200`,
    { headers: { "user-agent": UA, accept: "application/json" } },
  ).then((r) => r.json()).catch(() => null);
  const list = first?.result?.tracks ?? [];
  const pages = [...list];
  if (list.length === 200) {
    await sleep(200);
    const second = await fetch(
      `https://api.music.yandex.net/artists/${artist.id}/tracks?page=1&pageSize=200`,
      { headers: { "user-agent": UA, accept: "application/json" } },
    ).then((r) => r.json()).catch(() => null);
    pages.push(...(second?.result?.tracks ?? []));
  }
  const byTitle = new Map();
  for (const item of pages) {
    const c = cover(item);
    if (!c) continue;
    const key = titleKey(item.title ?? "");
    if (key && !byTitle.has(key)) byTitle.set(key, c);
  }
  for (const track of group.tracks) {
    const c = byTitle.get(titleKey(track.title));
    if (c) { covers.set(`${track.title}|${track.artist}`, c); stats.groupMatched += 1; }
    else { missing.push(track); stats.groupMissing += 1; }
  }
}

console.log("after groups", { ...stats, covered: covers.size, toDirect: missing.length });
const stillMissing = [];
for (const track of missing) {
  await sleep(200);
  const data = await fetch(
    `https://api.music.yandex.net/search?text=${encodeURIComponent(`${track.artist} ${track.title}`)}&type=track&page=0&no-correct=1`,
    { headers: { "user-agent": UA, accept: "application/json" } },
  ).then((r) => r.json()).catch(() => null);
  const tracks = data?.result?.tracks?.results ?? [];
  const found = tracks.find((t) => titleKey(t.title) === titleKey(track.title) && (t.artists ?? []).some((a) => artistMatches(a.name, track.artist)));
  const c = found ? cover(found) : null;
  if (c) covers.set(`${track.title}|${track.artist}`, c);
  else stillMissing.push(track);
}
console.log("final", { covered: covers.size, fallback: stillMissing.length, total: sample.length });
console.log("still missing", stillMissing.slice(0, 15).map((t) => `${t.artist} - ${t.title}`));
