import { spotifyTracks } from "../prisma/data/tracks";

const byArtist = new Map<string, number>();
for (const track of spotifyTracks) {
  byArtist.set(track.artist, (byArtist.get(track.artist) ?? 0) + 1);
}
const counts = [...byArtist.values()].sort((a, b) => b - a);
const singles = counts.filter((count) => count === 1).length;
const multi = counts.length - singles;
const multiTracks = counts.filter((count) => count > 1).reduce((sum, count) => sum + count, 0);
console.log({
  tracks: spotifyTracks.length,
  artists: byArtist.size,
  singles,
  multi,
  multiTracks,
  avg: (spotifyTracks.length / byArtist.size).toFixed(2),
  max: counts[0],
});
console.log("top artists:", [...byArtist.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25));

// Rough request estimates.
const directAll = spotifyTracks.length;
const hybrid =
  multi * 2 +
  counts
    .filter((count) => count > 1)
    .reduce((sum, count) => sum + Math.max(0, count - 200), 0) +
  singles;
console.log({ directAll, hybrid });
