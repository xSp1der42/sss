/**
 * Yandex Music data provider.
 *
 * Uses the public Yandex Music JSON API for artist search and the public artist
 * page for monthly listener statistics ("lastMonthListeners"). No OAuth token
 * is required for either call.
 */

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const API_URL = "https://api.music.yandex.net";

export type YandexArtist = {
  id: number;
  name: string;
  coverUrl: string | null;
};

function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9а-яё]+/gi, "");
}

function coverUrl(uri?: string | null): string | null {
  if (!uri) return null;
  return `https://${uri.replace("%%", "1000x1000")}`;
}

export async function searchYandexArtist(name: string): Promise<YandexArtist | null> {
  const url = new URL(`${API_URL}/search`);
  url.searchParams.set("text", name);
  url.searchParams.set("type", "artist");
  url.searchParams.set("page", "0");
  url.searchParams.set("no-correct", "1");

  const response = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Yandex artist search failed with ${response.status}`);
  }

  const data = (await response.json()) as {
    result?: {
      artists?: {
        results?: Array<{
          id: number;
          name: string;
          cover?: { uri?: string };
        }>;
      };
    };
  };

  const results = data.result?.artists?.results ?? [];
  if (!results.length) return null;

  const exact = results.find((artist) => normalize(artist.name) === normalize(name));
  const artist = exact ?? results[0];

  return {
    id: artist.id,
    name: artist.name,
    coverUrl: coverUrl(artist.cover?.uri),
  };
}

export async function fetchYandexMonthlyListeners(artistId: number | string): Promise<number> {
  const response = await fetch(`https://music.yandex.ru/artist/${artistId}`, {
    headers: {
      "user-agent": USER_AGENT,
      "accept-language": "ru-RU,ru;q=0.9,en;q=0.8",
      accept: "text/html",
    },
    signal: AbortSignal.timeout(25_000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Yandex artist page failed with ${response.status}`);
  }

  const html = await response.text();
  const match = html.match(/"lastMonthListeners":(\d+)/);
  if (!match) {
    throw new Error(`Monthly listeners were not found for artist ${artistId}`);
  }
  return Number(match[1]);
}

/**
 * Per-track chart listeners for one artist. The public API only exposes a
 * listener count for tracks that have appeared in a Yandex chart; other tracks
 * come back without `chart`, so they get no per-track value (0).
 */
export async function fetchYandexChartListeners(
  artistId: number | string,
): Promise<Map<string, number>> {
  const url = new URL(`${API_URL}/artists/${artistId}/tracks`);
  url.searchParams.set("page", "0");
  url.searchParams.set("pageSize", "1000");

  const response = await fetch(url, {
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
    signal: AbortSignal.timeout(25_000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Yandex artist tracks failed with ${response.status}`);
  }

  const data = (await response.json()) as {
    result?: {
      tracks?: Array<{
        id: number | string;
        chart?: { listeners?: number };
      }>;
    };
  };

  const listeners = new Map<string, number>();
  for (const track of data.result?.tracks ?? []) {
    const value = track.chart?.listeners;
    if (typeof value === "number" && value > 0) {
      listeners.set(String(track.id), value);
    }
  }
  return listeners;
}
