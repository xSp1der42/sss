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
];

console.log("--- deezer artist top ---");
for (const [title, artist] of samples) {
  const found = await fetch(
    `https://api.deezer.com/search/artist?q=${encodeURIComponent(artist)}&limit=5`,
  ).then((r) => r.json());
  const artistMatch = (found.data ?? []).find(
    (item) => clean(item.name) === clean(artist) || clean(item.name).includes(clean(artist)),
  ) ?? found.data?.[0];
  if (!artistMatch) {
    console.log(title, "=> artist not found");
    continue;
  }
  const top = await fetch(
    `https://api.deezer.com/artist/${artistMatch.id}/top?limit=100`,
  ).then((r) => r.json());
  const track = (top.data ?? []).find((item) => clean(item.title) === clean(title));
  console.log(
    title,
    "=>",
    track
      ? `${track.artist?.name} — ${track.title} | ${track.album?.cover_xl ?? track.album?.cover_big}`
      : `missing in top ${top.data?.length ?? 0} (artist ${artistMatch.name})`,
  );
}

console.log("--- theaudiodb ---");
for (const [title, artist] of samples.slice(0, 5)) {
  const data = await fetch(
    `https://www.theaudiodb.com/api/v1/json/2/searchtrack.php?s=${encodeURIComponent(artist)}&t=${encodeURIComponent(title)}`,
  ).then((r) => r.json()).catch(() => null);
  const track = data?.track?.[0];
  console.log(title, "=>", track ? `${track.strArtist} — ${track.strTrack} | ${track.strTrackThumb ?? track.strAlbumThumb}` : "none");
}
