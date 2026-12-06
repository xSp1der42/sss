/**
 * Spotify data provider.
 *
 * Stream totals are not exposed by the official Spotify Web API (it only returns
 * a 0–100 popularity index), so cumulative chart streams are read from the public
 * Spotify chart aggregates published by Kworb. The official API is used for
 * metadata and covers via the Client Credentials flow.
 */

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";

const TOKEN_URL = "https://accounts.spotify.com/api/token";
const API_URL = "https://api.spotify.com/v1";
const CHART_URL = "https://kworb.net/spotify/country/global_daily_totals.html";

type TokenState = { value: string; expiresAt: number };

let tokenState: TokenState | null = null;

export function hasSpotifyCredentials(): boolean {
  return Boolean(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET);
}

async function getToken(): Promise<string> {
  if (tokenState && tokenState.expiresAt > Date.now() + 30_000) {
    return tokenState.value;
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new Error("SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET are not configured");
  }

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: {
      authorization: `Basic ${basic}`,
      "content-type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Spotify token request failed (${response.status}): ${body.slice(0, 300)}`);
  }

  const data = (await response.json()) as { access_token: string; expires_in: number };
  tokenState = {
    value: data.access_token,
    expiresAt: Date.now() + data.expires_in * 1000,
  };
  return tokenState.value;
}

export type SpotifyTrackMeta = {
  platformId: string;
  title: string;
  artist: string;
  coverUrl: string | null;
  popularity: number;
};

export async function fetchSpotifyTrack(id: string): Promise<SpotifyTrackMeta | null> {
  const token = await getToken();
  const response = await fetch(`${API_URL}/tracks/${encodeURIComponent(id)}`, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Spotify track ${id} failed with ${response.status}`);
  }

  const data = (await response.json()) as {
    id: string;
    name: string;
    popularity: number;
    artists: Array<{ name: string }>;
    album?: { images?: Array<{ url: string; width?: number }> };
  };

  const images = [...(data.album?.images ?? [])].sort((a, b) => (b.width ?? 0) - (a.width ?? 0));

  return {
    platformId: data.id,
    title: data.name,
    artist: data.artists.map((artist) => artist.name).join(", "),
    coverUrl: images[0]?.url ?? null,
    popularity: data.popularity,
  };
}

export async function searchSpotifyTrack(
  title: string,
  artist: string,
): Promise<SpotifyTrackMeta | null> {
  const token = await getToken();
  const query = `track:"${title.replace(/"/g, "")}" artist:"${artist.replace(/"/g, "")}"`;
  const url = new URL(`${API_URL}/search`);
  url.searchParams.set("q", query);
  url.searchParams.set("type", "track");
  url.searchParams.set("limit", "5");
  url.searchParams.set("market", "US");

  const response = await fetch(url, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(`Spotify search failed with ${response.status}`);
  }

  const data = (await response.json()) as {
    tracks?: {
      items?: Array<{
        id: string;
        name: string;
        popularity: number;
        artists: Array<{ name: string }>;
        album?: { images?: Array<{ url: string; width?: number }> };
      }>;
    };
  };

  const item = data.tracks?.items?.[0];
  if (!item) return null;
  const images = [...(item.album?.images ?? [])].sort((a, b) => (b.width ?? 0) - (a.width ?? 0));

  return {
    platformId: item.id,
    title: item.name,
    artist: item.artists.map((artist) => artist.name).join(", "),
    coverUrl: images[0]?.url ?? null,
    popularity: item.popularity,
  };
}

function parseCount(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return 0;
  const value = Number(digits);
  return Number.isFinite(value) ? value : 0;
}

/**
 * Downloads the daily cumulative chart once and returns a map of
 * Spotify track id → cumulative charted streams.
 */
export async function fetchSpotifyStreamTotals(
  wantedIds: Set<string>,
): Promise<Map<string, number>> {
  const response = await fetch(CHART_URL, {
    headers: { "user-agent": USER_AGENT, "accept-language": "en-US,en;q=0.9" },
    signal: AbortSignal.timeout(45_000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`Spotify chart request failed with ${response.status}`);
  }

  const html = await response.text();
  const totals = new Map<string, number>();

  for (const chunk of html.split("<tr>").slice(1)) {
    const row = chunk.split("</tr>")[0] ?? "";
    if (!row.includes("/track/")) continue;

    const idMatch = row.match(/\/track\/([A-Za-z0-9]{22})\.html/);
    if (!idMatch) continue;
    const id = idMatch[1];
    if (!wantedIds.has(id)) continue;

    const cells = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((match) =>
      match[1].replace(/<[^>]+>/g, "").trim(),
    );
    const total = parseCount(cells[cells.length - 1] ?? "");
    if (total > 0) totals.set(id, total);
  }

  return totals;
}
