const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const data = await fetch(
  "https://api.music.yandex.net/artists/611169/tracks?page=0&pageSize=200",
  { headers: { "user-agent": UA, accept: "application/json" } },
).then((r) => r.json());
const tracks = data.result.tracks;
const albums = new Map();
for (const track of tracks) {
  for (const album of track.albums ?? []) {
    albums.set(album.id, { title: album.title, year: album.year, count: (albums.get(album.id)?.count ?? 0) + 1, cover: album.coverUri });
  }
}
console.log("unique albums:", albums.size);
console.log([...albums.entries()].slice(0, 20));
console.log("titles:", tracks.slice(0, 15).map((t) => t.title));

for (const title of ["Blinding Lights", "Save Your Tears", "Starboy", "Die For You"]) {
  await sleep(300);
  const search = await fetch(
    `https://api.music.yandex.net/search?text=${encodeURIComponent(`The Weeknd ${title}`)}&type=track&page=0&no-correct=1`,
    { headers: { "user-agent": UA, accept: "application/json" } },
  ).then((r) => r.json());
  const found = (search.result.tracks.results ?? []).find((t) => t.title.toLowerCase() === title.toLowerCase());
  console.log("\n", title, "=>", found ? {
    artists: found.artists?.map((a) => a.name),
    cover: found.coverUri,
    albums: found.albums?.map((a) => ({ id: a.id, title: a.title, year: a.year, cover: a.coverUri })),
  } : "not found");
}
