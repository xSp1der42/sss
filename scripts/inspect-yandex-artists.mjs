const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const name of ["The Weeknd", "Ed Sheeran", "Harry Styles", "Taylor Swift"]) {
  const data = await fetch(
    `https://api.music.yandex.net/search?text=${encodeURIComponent(name)}&type=artist&page=0&no-correct=1`,
    { headers: { "user-agent": UA, accept: "application/json" } },
  ).then((r) => r.json());
  const results = data.result.artists.results;
  console.log(`\n=== ${name} (${results.length}) ===`);
  for (const artist of results.slice(0, 6)) {
    let listeners = 0;
    try {
      const html = await fetch(`https://music.yandex.ru/artist/${artist.id}`, {
        headers: { "user-agent": UA },
      }).then((r) => r.text());
      listeners = Number(html.match(/"lastMonthListeners":(\d+)/)?.[1] ?? 0);
    } catch {}
    console.log({
      id: artist.id,
      name: artist.name,
      listeners,
      albums: artist.counts?.albums,
      tracks: artist.counts?.tracks,
      ratings: artist.ratings,
      covers: artist.cover?.uri?.slice(0, 60),
    });
    await sleep(250);
  }
}
