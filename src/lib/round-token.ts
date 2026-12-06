import { createHmac, timingSafeEqual } from "node:crypto";

import type { Category } from "@/lib/categories";
import type { GameKind } from "@/lib/game-config";

const TTL_MS = 15 * 60 * 1000;

export type RoundPayload = {
  leftId: string;
  rightId: string;
  category: Category;
  kind: GameKind;
  expiresAt: number;
  /** Set for playlist rounds, which may pair tracks from two platforms. */
  playlist?: boolean;
  rightCategory?: Category;
};

type RoundTokenOptions = {
  playlist?: boolean;
  rightCategory?: Category;
};

function secret(): string {
  return process.env.NEXTAUTH_SECRET || "local-development-secret-change-me";
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

export function createRoundToken(
  leftId: string,
  rightId: string,
  category: Category,
  kind: GameKind = "TRACKS",
  options: RoundTokenOptions = {},
): string {
  const payload: RoundPayload = {
    leftId,
    rightId,
    category,
    kind,
    expiresAt: Date.now() + TTL_MS,
  };
  if (options.playlist) payload.playlist = true;
  if (options.rightCategory) payload.rightCategory = options.rightCategory;
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifyRoundToken(token: string): RoundPayload | null {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;

  const expected = sign(encoded);
  const expectedBuffer = Buffer.from(expected);
  const actualBuffer = Buffer.from(signature);
  if (expectedBuffer.length !== actualBuffer.length) return null;
  if (!timingSafeEqual(expectedBuffer, actualBuffer)) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as RoundPayload;
    if (!payload.leftId || !payload.rightId) return null;
    if (payload.category !== "SPOTIFY" && payload.category !== "YANDEX") return null;
    if (payload.kind !== "ARTISTS") payload.kind = "TRACKS";
    if (
      payload.rightCategory !== undefined &&
      payload.rightCategory !== "SPOTIFY" &&
      payload.rightCategory !== "YANDEX"
    ) {
      delete payload.rightCategory;
    }
    if (payload.playlist !== true) delete payload.playlist;
    if (!payload.expiresAt || payload.expiresAt < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
