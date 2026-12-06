const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const data = await fetch(
  "https://api.music.yandex.net/artists/611169/tracks?page=0&pageSize=200",
  { headers: { "user-agent": UA, accept: "application/json" } },
).then((r) => r.json());
const tracks = data.result.tracks;
for (const title of ["Blinding Lights", "Save Your Tears", "Starboy", "Die For You", "Often"]) {
  const track = tracks.find((item) => item.title === title);
  if (!track) {
    console.log(title, "not found");
    continue;
  }
  console.log("\n", title);
  console.log(" coverUri:", track.coverUri);
  console.log(" albums:", (track.albums ?? []).map((album) => ({
    id: album.id,
    title: album.title,
    year: album.year,
    trackCount: album.trackCount,
    coverUri: album.coverUri,
  })));
}
