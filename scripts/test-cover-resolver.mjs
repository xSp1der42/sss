import { resolveSpotifyCovers } from "./generate-seed.mjs";

const rows = [
  ["Blinding Lights", "The Weeknd"],
  ["Save Your Tears", "The Weeknd"],
  ["Starboy", "The Weeknd"],
  ["Die For You", "The Weeknd"],
  ["As It Was", "Harry Styles"],
  ["Watermelon Sugar", "Harry Styles"],
  ["Shape of You", "Ed Sheeran"],
  ["Perfect", "Ed Sheeran"],
  ["Anti-Hero", "Taylor Swift"],
  ["Blank Space", "Taylor Swift"],
  ["Shake It Off", "Taylor Swift"],
  ["Shouldn't Matter but It Does", "John Mayer"],
  ["Genghis Khan", "Miike Snow"],
  ["Heat Waves", "Glass Animals"],
  ["STAY", "The Kid LAROI"],
  ["Bad Guy", "Billie Eilish"],
  ["Levitating", "Dua Lipa"],
  ["Sunflower", "Post Malone"],
  ["Die With A Smile", "Lady Gaga"],
  ["Sweater Weather", "The Neighbourhood"],
];

const tracks = rows.map(([title, artist], index) => ({
  platformId: `test${String(index).padStart(18, "0")}`,
  title,
  artist,
  streams: 1_000_000,
}));

const started = Date.now();
const result = await resolveSpotifyCovers(tracks);
console.log("elapsed", Math.round((Date.now() - started) / 1000), "s");
for (const track of result) {
  const fallback = track.coverUrl.includes("images.unsplash.com");
  console.log(
    fallback ? "FALLBACK" : "OK      ",
    `${track.artist} - ${track.title}`,
    track.coverUrl,
  );
}
