const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function clean(value) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9а-яё]+/gi, "");
}

async function getJson(url) {
  const response = await fetch(url, {
    headers: { "user-agent": UA, accept: "application/json" },
    signal: AbortSignal.timeout(20000),
  });
  const text = await response.text();
  return { status: response.status, data: response.ok ? JSON.parse(text) : null };
}

console.log("--- artist tracks ---");
for (const artist of ["The Weeknd", "Taylor Swift", "John Mayer"]) {
  const search = await getJson(
    `https://api.music.yandex.net/search?text=${encodeURIComponent(artist)}&type=artist&page=0&no-correct=1`,
  );
  const results = search.data?.result?.artists?.results ?? [];
  const match = results.find((item) => clean(item.name) === clean(artist)) ?? results[0];
  if (!match) {
    console.log(artist, "not found");
    continue;
  }
  const tracks = await getJson(
    `https://api.music.yandex.net/artists/${match.id}/tracks?page=0&pageSize=200`,
  );
  const list = tracks.data?.result?.tracks ?? [];
  console.log(artist, match.id, "tracks:", list.length);
  for (const wanted of ["Blinding Lights", "As It Was", "Shape of You", "Shouldn't Matter but It Does", "Anti-Hero"]) {
    const found = list.find((item) => clean(item.title) === clean(wanted));
    if (found) console.log("  ", wanted, "=>", found.coverUri?.replace("%%", "1000x1000"));
  }
  await sleep(400);
}

console.log("--- paced rate ---");
let ok = 0;
let failed = 0;
const statuses = {};
const started = Date.now();
for (let i = 0; i < 40; i += 1) {
  const { status } = await getJson(
    `https://api.music.yandex.net/search?text=${encodeURIComponent(`artist ${i}`)}&type=artist&page=0&no-correct=1`,
  );
  statuses[status] = (statuses[status] ?? 0) + 1;
  if (status === 200) ok += 1;
  else failed += 1;
  await sleep(200);
}
console.log({ ok, failed, statuses, ms: Date.now() - started });
