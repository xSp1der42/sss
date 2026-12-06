export type CommunityPlaylistStats = {
  saves: number;
  likes: number;
  plays: number;
};

/**
 * Lightweight social score shown next to community playlists. Saves and likes
 * are worth more than a single launch so the rating reflects real interest.
 */
export function playlistReputation(stats: CommunityPlaylistStats): number {
  return Math.max(0, stats.likes) * 3 + Math.max(0, stats.saves) * 2 + Math.max(0, stats.plays);
}

export function communityPlaylistPlayHref(playlist: {
  id: string;
  name: string;
  trackIds: string[];
  mode: string;
  rounds: number;
  lives: number;
}): string {
  const params = new URLSearchParams();
  params.set("ids", playlist.trackIds.join(","));
  params.set("name", playlist.name);
  params.set("mode", playlist.mode);
  params.set("rounds", String(playlist.rounds));
  params.set("lives", String(playlist.lives));
  params.set("community", playlist.id);
  return `/playlists/play?${params.toString()}`;
}
