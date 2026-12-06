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
  ["Genghis Khan", "Miike Snow"],
  ["Shouldn't Matter but It Does", "John Mayer"],
  ["STAY", "The Kid LAROI"],
  ["Heat Waves", "Glass Animals"],
  ["Blinding Lights", "The Weeknd"],
];

for (const [title, artist] of samples) {
  const url = `https://api.music.yandex.net/search?text=${encodeURIComponent(`${artist} ${title}`)}&type=track&page=0&no-correct=1`;
  const response = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" } });
  const data = await response.json().catch(() => null);
  const tracks = data?.result?.tracks?.results ?? [];
  const match = tracks.find(
    (item) =>
      clean(item.title ?? "") === clean(title) &&
      (item.artists ?? []).some((a) => clean(a.name).includes(clean(artist)) || clean(artist).includes(clean(a.name))),
  );
  console.log(
    response.status,
    title,
    "=>",
    match
      ? `${match.artists?.map((a) => a.name).join(", ")} — ${match.title} | ${match.coverUri?.replace("%%", "1000x1000")}`
      : `no exact match (${tracks.length} results): ${tracks.slice(0, 3).map((t) => t.title).join(" / ")}`,
  );
}

console.log("--- rate ---");
const ids = Array.from({ length: 100 }, (_, i) => i);
let ok = 0;
let failed = 0;
const statuses = {};
const started = Date.now();
async function worker() {
  while (ids.length) {
    const i = ids.shift();
    try {
      const url = `https://api.music.yandex.net/search?text=${encodeURIComponent(`artist ${i}`)}&type=track&page=0&no-correct=1`;
      const response = await fetch(url, { headers: { "user-agent": UA, accept: "application/json" } });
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
