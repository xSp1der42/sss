import { NextResponse } from "next/server";

import { isCategory, type Category } from "@/lib/categories";
import {
  PLAYLIST_MIN_STREAMS_BY_CATEGORY,
  searchCatalog,
} from "@/lib/track-catalog";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = (url.searchParams.get("q") ?? "").trim();
  const categoryParam = url.searchParams.get("category");
  const category: Category | null = isCategory(categoryParam)
    ? categoryParam
    : null;

  const requestedLimit = Number(url.searchParams.get("limit") ?? 20);
  const limit = Number.isFinite(requestedLimit)
    ? Math.min(30, Math.max(1, Math.floor(requestedLimit)))
    : 20;

  const tracks = await searchCatalog(query, category, limit);

  return NextResponse.json({
    tracks,
    thresholds: PLAYLIST_MIN_STREAMS_BY_CATEGORY,
  });
}
