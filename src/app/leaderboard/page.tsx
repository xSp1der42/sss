import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { ArrowLeft, Layers, Trophy } from "lucide-react";

import { authOptions } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { getLeaderboard } from "@/lib/leaderboard";
import { FEED_META, type GameFeed } from "@/lib/game-config";

export const metadata: Metadata = {
  title: "Лидерборд — БОЛЬШЕ / МЕНЬШЕ",
};

export const dynamic = "force-dynamic";

type Board = Awaited<ReturnType<typeof getLeaderboard>>;

const BOARDS: Array<{
  feed: GameFeed;
  title: string;
  caption: string;
  dotClass: string;
  textClass: string;
}> = [
  {
    feed: "SPOTIFY",
    title: "Топ Spotify",
    caption: "Стримы и артисты",
    dotClass: "bg-spotify",
    textClass: "text-spotify",
  },
  {
    feed: "YANDEX",
    title: "Топ Яндекс Музыка",
    caption: "Слушатели",
    dotClass: "bg-yandex",
    textClass: "text-yandex",
  },
];

function BoardCard({
  rows,
  totalPlayers,
  title,
  caption,
  dotClass,
  textClass,
}: Pick<Board, "rows" | "totalPlayers"> & {
  title: string;
  caption: string;
  dotClass: string;
  textClass: string;
}) {
  return (
    <div className="rounded-[24px] border border-white/[0.08] bg-[#0c0e12]/85 p-4 backdrop-blur-md sm:rounded-[32px] sm:p-6">
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-3 sm:pb-4">
        <h2 className="flex min-w-0 items-center gap-2 text-[16px] font-bold text-white sm:text-[18px]">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotClass}`} />
          <span className="truncate">{title}</span>
        </h2>
        <span className="shrink-0 text-[11px] text-white/40 sm:text-[12px]">{caption}</span>
      </div>

      <div className="mt-4 space-y-2">
        {rows.length > 0 ? (
          rows.map((row) => (
            <div
              key={row.userId}
              className="flex items-center justify-between gap-2 rounded-2xl bg-white/[0.02] p-3 text-[14px]"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="w-5 shrink-0 font-mono font-bold text-white/40">
                  {row.rank}
                </span>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/[0.08] text-[12px] font-bold">
                  {row.name[0]}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-white">
                    {row.name}
                  </span>
                  <span className="block truncate text-[11px] text-white/35">
                    @{row.username}
                  </span>
                </span>
              </div>
              <span
                className={`shrink-0 font-mono text-[16px] font-black tabular ${textClass}`}
              >
                {formatNumber(row.score)}
              </span>
            </div>
          ))
        ) : (
          <p className="py-8 text-center text-[12px] text-white/30">
            Пока нет сохранённых серий
          </p>
        )}
      </div>

      <p className="mt-4 border-t border-white/[0.06] pt-3 text-[11px] text-white/35">
        {totalPlayers > 0
          ? `Игроков в зачёте: ${formatNumber(totalPlayers)}`
          : "Станьте первым в этом зачёте"}
      </p>
    </div>
  );
}

export default async function LeaderboardPage() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  const boards = await Promise.all(
    BOARDS.map((entry) => getLeaderboard(entry.feed, userId, 50)),
  );

  return (
    <div className="shell pb-16 pt-6 sm:pb-14 sm:pt-8">
      {/* Заголовок */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider text-white/45 hover:text-white"
          >
            <ArrowLeft size={13} />
            На главную
          </Link>
          <h1 className="mt-2 font-display text-[clamp(36px,5vw,64px)] font-black italic text-white">
            Лидерборд
          </h1>
          <p className="max-w-[620px] text-[15px] text-white/55">
            Лучшие серии за всё время: Spotify и Яндекс Музыка.
          </p>
        </div>

        <div className="hidden items-center gap-2 rounded-full border border-yandex/30 bg-yandex/10 px-5 py-2.5 text-[14px] font-bold text-yandex sm:flex">
          <Trophy size={16} />
          <span>Глобальный топ</span>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <Link
          href="/modes"
          className="btn h-10 rounded-full border border-white/[0.08] bg-white/[0.03] px-4 text-[12px] font-semibold text-white/65 hover:border-white/[0.16] hover:text-white"
        >
          <Layers size={14} />
          Выбрать режим
        </Link>
        <span className="inline-flex h-10 items-center rounded-full border border-white/[0.06] bg-white/[0.015] px-4 text-[11px] text-white/35">
          Рекорды сохраняются после входа в аккаунт
        </span>
      </div>

      {/* Таблицы рекордов */}
      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {BOARDS.map((entry, index) => (
          <BoardCard
            key={entry.feed}
            rows={boards[index].rows}
            totalPlayers={boards[index].totalPlayers}
            title={entry.title}
            caption={FEED_META[entry.feed].shortLabel}
            dotClass={entry.dotClass}
            textClass={entry.textClass}
          />
        ))}
      </div>
    </div>
  );
}
