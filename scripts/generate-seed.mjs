/**
 * Generates prisma/data/tracks.ts from live public sources.
 *
 * Sources
 *  - Spotify charts: https://kworb.net/spotify/country/global_daily_totals.html
 *    Every track with at least 50,000,000 cumulative chart streams.
 *  - Covers: Yandex Music public API (it has a large international catalogue).
 *    Spotify's oEmbed endpoint is aggressively rate limited, so it is not used.
 *  - Yandex Music: https://api.music.yandex.net (search, chart, artist tracks)
 *    and https://music.yandex.ru/artist/:id (monthly listeners).
 *    Tracks are taken from artists with at least 1,000,000 monthly listeners.
 *
 * Run: node scripts/generate-seed.mjs
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const MIN_SPOTIFY_STREAMS = 50_000_000;
const MIN_YANDEX_LISTENERS = 1_000_000;
const YANDEX_REQUESTS_PER_SECOND = 4;
const SPOTIFY_REQUESTS_PER_SECOND = 4;
const TOP_SPOTIFY_ARTISTS_FOR_YANDEX = 400;
const YANDEX_TRACKS_PER_ARTIST = 30;

const COMPILATION_ALBUM =
  /\b(greatest|highlights|best of|essential|collection|anthology|compilation|playlist|singles|hits)\b/i;

const COVER_CACHE_PATH =
  process.env.COVER_CACHE_PATH ||
  path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    ".cache",
    "spotify-covers.json",
  );

const YANDEX_ARTISTS = [
  "MACAN",
  "INSTASAMKA",
  "Big Baby Tape",
  "Miyagi & Andy Panda",
  "Скриптонит",
  "Баста",
  "MORGENSHTERN",
  "Markul",
  "Boulevard Depo",
  "Хаски",
  "Элджей",
  "ЛСП",
  "Три дня дождя",
  "Zivert",
  "JONY",
  "Niletto",
  "The Weeknd",
  "Drake",
  "Eminem",
  "Billie Eilish",
  "Ariana Grande",
  "Taylor Swift",
  "Ed Sheeran",
  "Post Malone",
  "Coldplay",
  "Imagine Dragons",
  "Dua Lipa",
  "Rihanna",
  "Beyoncé",
  "Lady Gaga",
  "Bruno Mars",
  "Kanye West",
  "Travis Scott",
  "Kendrick Lamar",
  "SZA",
  "Bad Bunny",
  "BTS",
  "BLACKPINK",
  "Stray Kids",
  "Lana Del Rey",
  "Arctic Monkeys",
  "Radiohead",
  "Nirvana",
  "Linkin Park",
  "System Of A Down",
  "Metallica",
  "Green Day",
  "Red Hot Chili Peppers",
  "Mumiy Troll",
  "Земфира",
  "t.A.T.u.",
  "Руки Вверх!",
  "Дима Билан",
  "Полина Гагарина",
  "Нюша",
  "Ёлка",
  "Макс Корж",
  "Валентин Стрыкало",
  "Пошлая Молли",
  "Даня Милохин",
  "GONE.Fludd",
  "FACE",
  "PHARAOH",
  "Scriptonite",
  "Miyagi",
];

const FALLBACK_COVERS = [
  "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?q=80&w=1200&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?q=80&w=1200&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=1200&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1516280440614-37939bbacd81?q=80&w=1200&auto=format&fit=crop",
  "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?q=80&w=1200&auto=format&fit=crop",
];

const norm = (value) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9а-яё]+/gi, "");

const titleKey = (value) =>
  norm(
    value
      .replace(/\s*[\(\[].*?[\)\]]/g, " ")
      .replace(/\s+-\s+.*$/, " "),
  );

const artistTokens = (value) =>
  value
    .split(/\s*(?:,|&|;|\+|\bfeat\.?\b|\bft\.?\b|\bx\b|\band\b)\s*/i)
    .map(norm)
    .filter(Boolean);

function artistMatches(left, right) {
  const a = artistTokens(left);
  const b = artistTokens(right);
  for (const one of a) {
    for (const two of b) {
      if (one === two) return true;
      if (
        Math.min(one.length, two.length) >= 4 &&
        (one.includes(two) || two.includes(one))
      ) {
        return true;
      }
    }
  }
  return false;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url, as = "text", attempts = 3) {
  let lastError = null;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: {
          "user-agent": UA,
          accept: as === "json" ? "application/json" : "*/*",
          "accept-language": "ru,en;q=0.9",
        },
        signal: AbortSignal.timeout(25_000),
      });
      if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText} for ${url}`);
      }
      return as === "json" ? response.json() : response.text();
    } catch (error) {
      lastError = error;
      if (attempt < attempts - 1) await sleep(400 * (attempt + 1));
    }
  }

  throw lastError;
}

// A shared, global throttle keeps Yandex requests below its rate limit. The
// limiter is additive: every caller reserves the next free slot, so parallel
// workers never exceed YANDEX_REQUESTS_PER_SECOND in total.
let yandexNextAt = 0;
const YANDEX_INTERVAL = 1000 / YANDEX_REQUESTS_PER_SECOND;

async function yandexThrottle() {
  const now = Date.now();
  const wait = Math.max(0, yandexNextAt - now);
  yandexNextAt = Math.max(now, yandexNextAt) + YANDEX_INTERVAL;
  if (wait > 0) await sleep(wait);
}

async function yandexRequest(url, as = "json", attempts = 6) {
  let lastError = null;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    await yandexThrottle();

    try {
      const response = await fetch(url, {
        headers: {
          "user-agent": UA,
          accept: as === "json" ? "application/json" : "*/*",
          "accept-language": "ru,en;q=0.9",
        },
        signal: AbortSignal.timeout(30_000),
      });

      if (response.status === 429) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const delay =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? retryAfter * 1000
            : 2_000 * (attempt + 1);
        lastError = new Error(`429 Too Many Requests for ${url}`);
        await sleep(Math.min(delay, 20_000));
        continue;
      }

      if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText} for ${url}`);
      }

      return as === "json" ? response.json() : response.text();
    } catch (error) {
      lastError = error;
      if (attempt < attempts - 1) await sleep(800 * (attempt + 1));
    }
  }

  throw lastError;
}

async function mapLimit(items, limit, mapper, label, every = 200) {
  const results = new Array(items.length);
  let next = 0;
  let completed = 0;

  async function worker() {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await mapper(items[index], index);
      completed += 1;
      if (completed % every === 0 || completed === items.length) {
        console.log(`${label}: ${completed}/${items.length}`);
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => worker()),
  );
  return results;
}

function parseKworb(html) {
  const rows = html.split("<tr>").slice(1);
  const tracks = [];
  for (const row of rows) {
    const track = row.match(/\/track\/([A-Za-z0-9]{22})\.html">([^<]+)</);
    const artist = row.match(/\/artist\/[A-Za-z0-9]{22}\.html">([^<]+)</);
    if (!track || !artist) continue;
    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((m) =>
      m[1].replace(/<[^>]+>/g, "").trim(),
    );
    const totalRaw = cells[cells.length - 1] ?? "";
    const total = Number(totalRaw.replace(/[^\d]/g, ""));
    if (!Number.isFinite(total) || total < MIN_SPOTIFY_STREAMS) continue;
    tracks.push({
      platformId: track[1],
      title: decodeEntities(track[2]),
      artist: decodeEntities(artist[1]),
      streams: total,
    });
  }
  return tracks;
}

function decodeEntities(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function yandexCover(track) {
  const uri = track?.coverUri ?? track?.albums?.[0]?.coverUri ?? null;
  return uri ? `https://${uri.replace("%%", "1000x1000")}` : null;
}

// Artist lookups are cached and shared by the cover resolver and the Yandex
// catalogue builder, so the same name is never searched twice.
const artistCache = new Map();

async function yandexArtist(name) {
  const key = norm(name);
  if (!key) return null;
  if (artistCache.has(key)) return artistCache.get(key);

  let artist = null;
  try {
    const data = await yandexRequest(
      `https://api.music.yandex.net/search?text=${encodeURIComponent(name)}&type=artist&page=0&no-correct=1`,
    );
    const results = data?.result?.artists?.results ?? [];
    const direct =
      results.find((item) => norm(item.name) === key) ??
      results.find(
        (item) =>
          Math.min(norm(item.name).length, key.length) >= 4 &&
          (norm(item.name).includes(key) || key.includes(norm(item.name))),
      );
    artist = direct ?? results[0] ?? null;
  } catch {
    artist = null;
  }

  artistCache.set(key, artist);
  return artist;
}

async function yandexArtistTracks(artistId, page = 0) {
  const data = await yandexRequest(
    `https://api.music.yandex.net/artists/${artistId}/tracks?page=${page}&pageSize=200`,
  );
  return data?.result?.tracks ?? [];
}

async function yandexTrackSearch(title, artist) {
  try {
    const data = await yandexRequest(
      `https://api.music.yandex.net/search?text=${encodeURIComponent(`${artist} ${title}`)}&type=track&page=0&no-correct=1`,
    );
    const tracks = data?.result?.tracks?.results ?? [];
    const wanted = titleKey(title);
    return (
      tracks.find(
        (track) =>
          titleKey(track.title ?? "") === wanted &&
          (track.artists ?? []).some((item) =>
            artistMatches(item.name ?? "", artist),
          ),
      ) ?? null
    );
  } catch {
    return null;
  }
}

async function yandexMonthlyListeners(artistId) {
  const html = await yandexRequest(`https://music.yandex.ru/artist/${artistId}`, "text");
  const match = html.match(/"lastMonthListeners":(\d+)/);
  return match ? Number(match[1]) : 0;
}

function yandexArtistCover(artist) {
  const uri = artist?.cover?.uri ?? null;
  return uri ? `https://${uri.replace("%%", "1000x1000")}` : null;
}

// Spotify oEmbed is exact but rate limits aggressively on bursts. At a steady
// 4 requests/second it behaves well; on the first 429 we stop using it for the
// rest of the run and fall back to Yandex.
let spotifyNextAt = 0;
let spotifyBlocked = false;
const SPOTIFY_INTERVAL = 1000 / SPOTIFY_REQUESTS_PER_SECOND;

async function spotifyThrottle() {
  const now = Date.now();
  const wait = Math.max(0, spotifyNextAt - now);
  spotifyNextAt = Math.max(now, spotifyNextAt) + SPOTIFY_INTERVAL;
  if (wait > 0) await sleep(wait);
}

async function spotifyOembedCover(platformId) {
  if (spotifyBlocked) return null;

  await spotifyThrottle();

  try {
    const trackUrl = `https://open.spotify.com/track/${platformId}`;
    const response = await fetch(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(trackUrl)}`,
      {
        headers: { "user-agent": UA, accept: "application/json" },
        signal: AbortSignal.timeout(15_000),
      },
    );

    if (response.status === 429) {
      spotifyBlocked = true;
      return null;
    }
    if (!response.ok) return null;

    const data = await response.json();
    const thumbnail = data?.thumbnail_url;
    if (!thumbnail) return null;

    // oEmbed returns the 300px variant; the same image is available at 640px.
    return thumbnail.includes("ab67616d00001e02")
      ? thumbnail.replace("ab67616d00001e02", "ab67616d0000b273")
      : thumbnail;
  } catch {
    return null;
  }
}

let coverCacheDirty = 0;
let coverSaveQueue = Promise.resolve();

async function loadCoverCache() {
  try {
    return JSON.parse(await readFile(COVER_CACHE_PATH, "utf8"));
  } catch {
    return {};
  }
}

function persistCoverCache(cache) {
  coverSaveQueue = coverSaveQueue
    .then(async () => {
      await mkdir(path.dirname(COVER_CACHE_PATH), { recursive: true });
      await writeFile(COVER_CACHE_PATH, JSON.stringify(cache), "utf8");
      coverCacheDirty = 0;
    })
    .catch((error) => {
      console.warn(`! Cover cache: ${error.message}`);
    });
  return coverSaveQueue;
}

function rememberCover(cache, platformId, cover) {
  if (!cover || cover.includes("images.unsplash.com")) return;
  if (cache[platformId] === cover) return;
  cache[platformId] = cover;
  coverCacheDirty += 1;
}

async function resolveSpotifyCovers(tracks) {
  console.log("Resolving Spotify covers...");

  const cache = await loadCoverCache();
  const alreadyCached = tracks.filter((track) => cache[track.platformId]).length;
  console.log(`Cover cache: ${alreadyCached}/${tracks.length} already saved`);

  const groups = new Map();
  for (const track of tracks) {
    if (cache[track.platformId]) continue;
    const key = norm(track.artist);
    const group = groups.get(key);
    if (group) {
      group.tracks.push(track);
    } else {
      groups.set(key, { artist: track.artist, tracks: [track] });
    }
  }

  const entries = [...groups.values()];
  const pending = [];

  // For artists with several charting tracks it is cheaper to download their
  // track list (one or two requests) than to search every title separately.
  await mapLimit(
    entries,
    3,
    async (group) => {
      if (group.tracks.length < 2) {
        pending.push(...group.tracks);
        return;
      }

      const artist = await yandexArtist(group.artist);
      if (!artist) {
        pending.push(...group.tracks);
        return;
      }

      const firstPage = await yandexArtistTracks(artist.id, 0);
      const pages = [...firstPage];
      if (firstPage.length === 200) {
        pages.push(...(await yandexArtistTracks(artist.id, 1)));
      }

      const byTitle = new Map();
      for (const item of pages) {
        const cover = yandexCover(item);
        const key = titleKey(item.title ?? "");
        if (!cover || !key || byTitle.has(key)) continue;
        byTitle.set(key, {
          cover,
          albumTitle: item.albums?.[0]?.title ?? "",
        });
      }

      for (const track of group.tracks) {
        const hit = byTitle.get(titleKey(track.title));
        if (hit && !COMPILATION_ALBUM.test(hit.albumTitle)) {
          rememberCover(cache, track.platformId, hit.cover);
        } else {
          pending.push(track);
        }
      }

      if (coverCacheDirty >= 150) await persistCoverCache(cache);
    },
    "Spotify artist groups",
    100,
  );

  await persistCoverCache(cache);
  console.log(`Spotify group covers done, remaining: ${pending.length}`);

  const unresolved = [];
  await mapLimit(
    pending,
    3,
    async (track) => {
      let cover = await spotifyOembedCover(track.platformId);

      if (!cover) {
        const found = await yandexTrackSearch(track.title, track.artist);
        cover = found ? yandexCover(found) : null;
      }

      if (!cover) {
        const artist = await yandexArtist(track.artist);
        cover = artist ? yandexArtistCover(artist) : null;
      }

      if (cover) {
        rememberCover(cache, track.platformId, cover);
        if (coverCacheDirty >= 150) await persistCoverCache(cache);
      } else {
        unresolved.push(track);
      }
    },
    "Spotify missing covers",
    100,
  );

  await persistCoverCache(cache);

  const resolved = tracks.filter((track) => cache[track.platformId]).length;
  console.log(
    `Spotify covers: ${resolved}/${tracks.length}, fallback: ${unresolved.length}${
      spotifyBlocked ? " (Spotify stopped after 429)" : ""
    }`,
  );

  return tracks.map((track, index) => ({
    ...track,
    coverUrl:
      cache[track.platformId] ??
      FALLBACK_COVERS[index % FALLBACK_COVERS.length],
  }));
}

async function buildSpotify() {
  console.log(
    `Fetching Spotify chart (>= ${MIN_SPOTIFY_STREAMS.toLocaleString("ru-RU")} streams)...`,
  );
  const html = await get("https://kworb.net/spotify/country/global_daily_totals.html");
  const tracks = parseKworb(html);

  const seenIds = new Set();
  const seenNames = new Set();
  const unique = [];

  for (const track of tracks) {
    if (seenIds.has(track.platformId)) continue;
    const nameKey = `${norm(track.title)}|${norm(track.artist)}`;
    if (seenNames.has(nameKey)) continue;
    seenIds.add(track.platformId);
    seenNames.add(nameKey);
    unique.push(track);
  }

  console.log(`Spotify tracks: ${unique.length}`);
  return resolveSpotifyCovers(unique);
}

async function yandexChartArtists() {
  try {
    const data = await yandexRequest("https://api.music.yandex.net/landing3/chart");
    const chartTracks = data?.result?.chart?.tracks ?? [];
    const artists = [];
    const seen = new Set();

    for (const item of chartTracks) {
      for (const artist of item?.track?.artists ?? []) {
        const key = norm(artist.name);
        if (!key || seen.has(key)) continue;
        seen.add(key);
        artists.push({ id: artist.id, name: artist.name });
      }
    }

    return artists;
  } catch (error) {
    console.warn(`! Yandex chart: ${error.message}`);
    return [];
  }
}

function topSpotifyArtists(spotifyTracks) {
  const totals = new Map();

  for (const track of spotifyTracks) {
    const key = norm(track.artist);
    if (!key) continue;
    const current = totals.get(key);
    if (!current || track.streams > current.streams) {
      totals.set(key, { name: track.artist, streams: track.streams });
    }
  }

  return [...totals.values()]
    .sort((a, b) => b.streams - a.streams)
    .slice(0, TOP_SPOTIFY_ARTISTS_FOR_YANDEX);
}

async function buildYandex(spotifyTracks) {
  console.log("Building Yandex Music artist list...");

  const candidates = new Map();

  function addCandidate(name, id) {
    const key = norm(name);
    if (!key) return;
    const current = candidates.get(key);
    if (current) {
      if (!current.id && id) current.id = id;
      return;
    }
    candidates.set(key, { id: id ?? null, name });
  }

  for (const name of YANDEX_ARTISTS) addCandidate(name);
  for (const artist of await yandexChartArtists()) addCandidate(artist.name, artist.id);
  for (const artist of topSpotifyArtists(spotifyTracks)) addCandidate(artist.name);

  console.log(`Yandex artist candidates: ${candidates.size}`);

  const resolved = await mapLimit(
    [...candidates.values()],
    3,
    async (candidate) => {
      try {
        let artistId = candidate.id;
        let artistName = candidate.name;

        if (!artistId) {
          const artist = await yandexArtist(candidate.name);
          if (!artist) return null;
          artistId = artist.id;
          artistName = artist.name;
        }

        const listeners = await yandexMonthlyListeners(artistId);
        if (listeners < MIN_YANDEX_LISTENERS) return null;

        return {
          artistId: String(artistId),
          artistName,
          listeners,
        };
      } catch {
        return null;
      }
    },
    "Yandex artists",
    100,
  );

  const artists = resolved
    .filter(Boolean)
    .sort((a, b) => b.listeners - a.listeners);

  console.log(
    `Yandex artists with >= ${MIN_YANDEX_LISTENERS.toLocaleString("ru-RU")} monthly listeners: ${artists.length}`,
  );

  const groups = await mapLimit(
    artists,
    3,
    async (artist) => {
      try {
        // Fetch the full track list so tracks that charted but are not in the
        // first page still make it into the seed.
        const tracks = await yandexRequest(
          `https://api.music.yandex.net/artists/${artist.artistId}/tracks?page=0&pageSize=1000`,
        ).then((data) => data?.result?.tracks ?? []);

        const picked = [];
        const seenTitles = new Set();
        const candidates = tracks.filter(
          (track) =>
            track?.id &&
            track.title &&
            (track.durationMs ?? 0) > 90_000 &&
            track.available !== false,
        );
        // Real per-track numbers only exist for charted tracks, so those are
        // always kept before filling the rest of the artist quota.
        const ordered = [
          ...candidates.filter((track) => (track.chart?.listeners ?? 0) > 0),
          ...candidates.filter((track) => !((track.chart?.listeners ?? 0) > 0)),
        ];

        for (const track of ordered) {
          const key = norm(track.title);
          if (!key || seenTitles.has(key)) continue;
          seenTitles.add(key);

          picked.push({
            platformId: String(track.id),
            artistPlatformId: artist.artistId,
            title: track.title,
            artist: artist.artistName,
            coverUrl:
              yandexCover(track) ??
              FALLBACK_COVERS[picked.length % FALLBACK_COVERS.length],
            streams: track.chart?.listeners ?? 0,
            artistListeners: artist.listeners,
          });

          if (picked.length >= YANDEX_TRACKS_PER_ARTIST) break;
        }

        return picked;
      } catch {
        return [];
      }
    },
    "Yandex track lists",
    50,
  );

  const byId = new Map();
  for (const track of groups.flat()) {
    const current = byId.get(track.platformId);
    if (!current || track.streams > current.streams) {
      byId.set(track.platformId, track);
    }
  }

  const byName = new Map();
  for (const track of [...byId.values()].sort((a, b) => b.streams - a.streams)) {
    const key = `${norm(track.title)}|${norm(track.artist)}`;
    if (!byName.has(key)) byName.set(key, track);
  }

  const result = [...byName.values()].sort(
    (a, b) =>
      (b.artistListeners ?? 0) - (a.artistListeners ?? 0) ||
      b.streams - a.streams,
  );
  console.log(`Yandex tracks: ${result.length}`);
  return result;
}

const main = async () => {
  const spotify = await buildSpotify();
  const yandex = await buildYandex(spotify);

  const header = `// AUTO-GENERATED by scripts/generate-seed.mjs
// Snapshot: ${new Date().toISOString()}
// Spotify - every available track with >= 50,000,000 cumulative chart streams (Kworb).
// Yandex Music - tracks by artists with >= 1,000,000 monthly listeners.
// Yandex \`streams\` are the track's own chart listeners (0 when the public API
// exposes no per-track value); \`artistListeners\` keeps the artist audience.

export type SeedTrack = {
  title: string;
  artist: string;
  coverUrl: string;
  platformId: string;
  artistPlatformId?: string;
  streams: number;
  artistListeners?: number;
};

`;

  const body =
    `export const spotifyTracks: SeedTrack[] = ${JSON.stringify(spotify, null, 2)};\n\n` +
    `export const yandexTracks: SeedTrack[] = ${JSON.stringify(yandex, null, 2)};\n`;

  const out = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
    "prisma",
    "data",
    "tracks.ts",
  );
  await writeFile(out, header + body, "utf8");
  console.log(
    `Wrote ${out} (Spotify: ${spotify.length}, Yandex: ${yandex.length})`,
  );
};

export {
  artistMatches,
  resolveSpotifyCovers,
  spotifyOembedCover,
  titleKey,
  yandexArtist,
  yandexArtistTracks,
  yandexCover,
  yandexTrackSearch,
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
