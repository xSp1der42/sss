import type { Category } from "@/lib/categories";
import type { GameFeed, GameKind, GameMode } from "@/lib/game-config";
import type { GuessDirection } from "@/lib/types";

export type OnlineRoomConfig = {
  feed: GameFeed;
  kind: GameKind;
  mode: GameMode;
  rounds: number;
  lives: number;
  roundTime: number;
  playlistIds: string[];
};

export type OnlinePlayer = {
  id: string;
  name: string;
  joinedAt: number;
  score: number;
  answered: boolean;
  guess?: GuessDirection;
  correct?: boolean;
};

export type OnlineRoundPublic = {
  index: number;
  roundId: string;
  category: Category;
  left: {
    id: string;
    title: string;
    artist: string;
    coverUrl: string;
    category: Category;
    platformId: string | null;
    artistPlatformId: string | null;
    streams: number;
  };
  right: {
    id: string;
    title: string;
    artist: string;
    coverUrl: string;
    category: Category;
    platformId: string | null;
    artistPlatformId: string | null;
  };
  startedAt: number;
  endsAt: number;
};

export type OnlineRoundResult = {
  leftStreams: number;
  rightStreams: number;
  answer: GuessDirection;
  players: { id: string; name: string; guess?: GuessDirection; correct: boolean }[];
};

export type OnlineRoomStatus = "lobby" | "playing" | "reveal" | "finished";

export type OnlineRoom = {
  code: string;
  hostId: string;
  config: OnlineRoomConfig;
  players: OnlinePlayer[];
  status: OnlineRoomStatus;
  roundNumber: number;
  totalRounds: number | null;
  currentRound: (OnlineRoundPublic & { roundId: string }) | null;
  roundResult: OnlineRoundResult | null;
  revealEndsAt: number | null;
  seenIds: string[];
  roundTime: number;
  createdAt: number;
  updatedAt: number;
};

const rooms = new Map<string, OnlineRoom>();

function globalRooms(): Map<string, OnlineRoom> {
  const g = globalThis as unknown as { __holOnlineRooms?: Map<string, OnlineRoom> };
  if (!g.__holOnlineRooms) g.__holOnlineRooms = new Map();
  return g.__holOnlineRooms;
}

const STORE = globalRooms();

export function getRoom(code: string): OnlineRoom | null {
  return STORE.get(code.toUpperCase()) ?? null;
}

export function createRoom(
  code: string,
  hostId: string,
  hostName: string,
  config: OnlineRoomConfig,
): OnlineRoom {
  const now = Date.now();
  const room: OnlineRoom = {
    code: code.toUpperCase(),
    hostId,
    config,
    players: [{ id: hostId, name: hostName, joinedAt: now, score: 0, answered: false }],
    status: "lobby",
    roundNumber: 0,
    totalRounds:
      config.mode === "MARATHON"
        ? config.rounds
        : null,
    currentRound: null,
    roundResult: null,
    revealEndsAt: null,
    seenIds: [],
    roundTime: config.roundTime,
    createdAt: now,
    updatedAt: now,
  };
  STORE.set(room.code, room);
  return room;
}

export function joinRoom(
  code: string,
  playerId: string,
  name: string,
): { room: OnlineRoom; player: OnlinePlayer } | { error: string } {
  const room = getRoom(code);
  if (!room) return { error: "Комната не найдена" };
  if (room.status !== "lobby") return { error: "Игра уже началась" };
  if (room.players.length >= 10) return { error: "В комнате уже 10 игроков" };
  const existing = room.players.find((player) => player.id === playerId);
  if (existing) {
    existing.name = name || existing.name;
    room.updatedAt = Date.now();
    return { room, player: existing };
  }
  const player: OnlinePlayer = {
    id: playerId,
    name: name || `Игрок ${room.players.length + 1}`,
    joinedAt: Date.now(),
    score: 0,
    answered: false,
  };
  room.players.push(player);
  room.updatedAt = Date.now();
  return { room, player };
}

export function updateRoomConfig(
  code: string,
  hostId: string,
  config: OnlineRoomConfig,
): OnlineRoom | null {
  const room = getRoom(code);
  if (!room || room.hostId !== hostId || room.status !== "lobby") return null;
  room.config = config;
  room.totalRounds = config.mode === "MARATHON" ? config.rounds : null;
  room.roundTime = config.roundTime;
  room.updatedAt = Date.now();
  return room;
}

export function setRoomRound(
  code: string,
  round: OnlineRoundPublic & { roundId: string },
): OnlineRoom | null {
  const room = getRoom(code);
  if (!room) return null;
  room.currentRound = round;
  room.roundNumber += 1;
  room.roundResult = null;
  room.revealEndsAt = null;
  for (const player of room.players) {
    player.answered = false;
    player.guess = undefined;
    player.correct = undefined;
  }
  room.status = "playing";
  room.updatedAt = Date.now();
  return room;
}

export function submitAnswer(
  code: string,
  playerId: string,
  guess: GuessDirection,
): OnlineRoom | null {
  const room = getRoom(code);
  if (!room || room.status !== "playing" || !room.currentRound) return null;
  const player = room.players.find((item) => item.id === playerId);
  if (!player || player.answered) return room;
  player.answered = true;
  player.guess = guess;
  room.updatedAt = Date.now();
  return room;
}

export function finalizeRound(code: string): OnlineRoom | null {
  const room = getRoom(code);
  if (!room || room.status !== "playing" || !room.currentRound) return null;
  // Only finalize when all answered or time expired.
  const allAnswered = room.players.length > 0 && room.players.every((p) => p.answered);
  const expired = Date.now() >= room.currentRound.endsAt;
  if (!allAnswered && !expired) return room;

  // Result will be filled by API route (needs guess endpoint). Here just mark reveal with placeholder?
  room.status = "reveal";
  room.updatedAt = Date.now();
  return room;
}

export function setRoundResult(code: string, result: OnlineRoundResult, revealMs = 4000): OnlineRoom | null {
  const room = getRoom(code);
  if (!room) return null;
  room.roundResult = result;
  room.revealEndsAt = Date.now() + revealMs;
  // update scores
  for (const player of room.players) {
    const pr = result.players.find((item) => item.id === player.id);
    if (pr?.correct) player.score += 1;
    player.correct = pr?.correct;
  }
  room.status = "reveal";
  room.updatedAt = Date.now();
  return room;
}

export function advanceRound(code: string): OnlineRoom | null {
  const room = getRoom(code);
  if (!room) return null;
  if (room.status !== "reveal") return room;
  if (room.revealEndsAt && Date.now() < room.revealEndsAt) return room;

  const isUnlimited = room.totalRounds === null;
  const finished =
    !isUnlimited && room.roundNumber >= (room.totalRounds ?? 0);
  if (finished) {
    room.status = "finished";
    room.updatedAt = Date.now();
    return room;
  }
  // Signal to API to generate next round by setting status to "playing"? We'll handle in API.
  room.status = "lobby"; // temporary? Better use a flag.
  room.updatedAt = Date.now();
  return room;
}

export function finishRoom(code: string): OnlineRoom | null {
  const room = getRoom(code);
  if (!room) return null;
  room.status = "finished";
  room.updatedAt = Date.now();
  return room;
}

export function removeRoom(code: string) {
  STORE.delete(code.toUpperCase());
}
