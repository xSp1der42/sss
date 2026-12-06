import { spotifyTracks, yandexTracks } from "../prisma/data/tracks";

function report(name: string, tracks: typeof spotifyTracks, minStreams: number) {
  const exact = new Set<string>();
  const ids = new Set<string>();
  let duplicates = 0;
  let duplicateIds = 0;
  let empty = 0;
  let badCover = 0;
  let fallbackCovers = 0;
  let belowMin = 0;

  for (const track of tracks) {
    if (!track.title?.trim() || !track.artist?.trim() || !track.platformId) empty += 1;
    if (!track.coverUrl?.startsWith("https://")) badCover += 1;
    if (track.coverUrl?.includes("images.unsplash.com")) fallbackCovers += 1;
    if (track.streams < minStreams) belowMin += 1;

    const key = `${track.title}\u0000${track.artist}`;
    if (exact.has(key)) duplicates += 1;
    exact.add(key);
    if (ids.has(track.platformId)) duplicateIds += 1;
    ids.add(track.platformId);
  }

  const artists = new Set(tracks.map((track) => track.artist));
  const min = Math.min(...tracks.map((track) => track.streams));
  const max = Math.max(...tracks.map((track) => track.streams));

  console.log(`\n=== ${name} ===`);
  console.log({
    total: tracks.length,
    artists: artists.size,
    duplicates,
    duplicateIds,
    empty,
    badCover,
    fallbackCovers,
    belowMin,
    minStreams: min,
    maxStreams: max,
  });
  console.log("top:", tracks.slice(0, 2).map((track) => `${track.artist} — ${track.title} (${track.streams})`));
  console.log("bottom:", tracks.slice(-2).map((track) => `${track.artist} — ${track.title} (${track.streams})`));
}

report("Spotify", spotifyTracks, 50_000_000);
report("Yandex", yandexTracks, 1_000_000);

const spotifyIdsValid = spotifyTracks.every((track) => /^[A-Za-z0-9]{22}$/.test(track.platformId));
const yandexIdsValid = yandexTracks.every((track) => /^\d+$/.test(track.platformId));
const yandexArtistIdsValid = yandexTracks.every((track) => /^\d+$/.test(track.artistPlatformId ?? ""));
console.log({ spotifyIdsValid, yandexIdsValid, yandexArtistIdsValid });

const byArtist = new Map<string, number>();
for (const track of yandexTracks) byArtist.set(track.artist, (byArtist.get(track.artist) ?? 0) + 1);
console.log("Yandex tracks per artist min/max:", Math.min(...byArtist.values()), Math.max(...byArtist.values()));
console.log("Yandex sample artists:", [...byArtist.entries()].slice(0, 10));
