import type { Category } from "@/lib/categories";

export type EntityKind = "TRACK" | "ARTIST";

export type PublicTrack = {
  id: string;
  title: string;
  artist: string;
  subtitle?: string | null;
  coverUrl: string;
  category: Category;
  platformId?: string | null;
  artistPlatformId?: string | null;
  previewPlatformId?: string | null;
  kind?: EntityKind;
};

export type VisibleTrack = PublicTrack & { streams: number };

export type RoundResponse = {
  roundId: string;
  kind?: "TRACKS" | "ARTISTS";
  left: VisibleTrack;
  right: PublicTrack;
};

export type GuessDirection = "HIGHER" | "LOWER";

export type GuessResponse = {
  correct: boolean;
  actual: number;
  leftStreams: number;
  answer: GuessDirection;
  right: VisibleTrack;
};

export type LastResult = {
  answer: GuessDirection;
  guess: GuessDirection;
  leftTitle: string;
  leftArtist: string;
  leftStreams: number;
  rightTitle: string;
  rightArtist: string;
  rightStreams: number;
};

export type LeaderboardRow = {
  userId: string;
  name: string;
  username: string;
  avatar: string | null;
  score: number;
  date: string;
};
