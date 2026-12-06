const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

function clean(value) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9а-яё]+/gi, "");
}

const samples = [
  ["Blinding Lights", "The Weeknd"],
  ["As It Was", "Harry Styles"],
  ["Shape of You", "Ed Sheeran"],
  ["Sweater Weather", "The Neighbourhood"],
  ["Die With A Smile", "Lady Gaga"],
  ["Sunflower", "Post Malone"],
  ["Believer", "Imagine Dragons"],
  ["Bad Guy", "Billie Eilish"],
  ["Senorita", "Shawn Mendes"],
  ["Levitating", "Dua Lipa"],
  ["Тополиный пух", "Иванушки International"],
  ["Сансара", "Баста"],
  ["Genghis Khan", "Miike Snow"],
  ["Shouldn't Matter but It Does", "John Mayer"],
];

console.log("--- quality ---");
for (const [title, artist] of samples) {
  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(artist)}&entity=song&limit=200&country=US`;
  const response = await fetch(url, { headers: { "user-agent": UA } });
  const data = await response.json().catch(() => null);
  const results = data?.results ?? [];
  const exact = results.find(
    (item) =>
      clean(item.trackName ?? "") === clean(title) &&
      clean(item.artistName ?? "").includes(clean(artist)),
  );
  const loose = results.find((item) => clean(item.trackName ?? "") === clean(title));
  const match = exact ?? loose;
  console.log(
    response.status,
    title,
    "=>",
    match
      ? `${match.artistName} — ${match.trackName} | exact=${Boolean(exact)} | ${match.artworkUrl100?.replace("100x100bb", "1000x1000bb")}`
      : `no match (${results.length} results)`,
  );
}

console.log("--- rate ---");
const ids = Array.from({ length: 300 }, (_, i) => i);
let ok = 0;
let failed = 0;
const statuses = {};
const started = Date.now();
async function worker() {
  while (ids.length) {
    const i = ids.shift();
    try {
      const url = `https://itunes.apple.com/search?term=${encodeURIComponent(`artist ${i}`)}&entity=song&limit=5`;
      const response = await fetch(url, { headers: { "user-agent": UA } });
      statuses[response.status] = (statuses[response.status] ?? 0) + 1;
      if (response.ok) ok += 1;
      else failed += 1;
    } catch {
      failed += 1;
    }
  }
}
await Promise.all(Array.from({ length: 5 }, () => worker()));
console.log({ ok, failed, statuses, ms: Date.now() - started });
