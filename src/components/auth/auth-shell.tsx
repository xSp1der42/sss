import { ArrowUpDown, Flame, Trophy } from "lucide-react";

const highlights = [
  {
    icon: <ArrowUpDown size={15} strokeWidth={1.9} />,
    title: "Два числа — один выбор",
    text: "Слева открытая статистика, справа скрытая. Угадайте, где значение выше.",
  },
  {
    icon: <Flame size={15} strokeWidth={1.9} />,
    title: "Серия растёт с каждым ответом",
    text: "Одна ошибка завершает раунд. Чем длиннее серия, тем выше место в рейтинге.",
  },
  {
    icon: <Trophy size={15} strokeWidth={1.9} />,
    title: "Рекорды сохраняются",
    text: "В аккаунте хранится история игр, личные рекорды и место в глобальном топе.",
  },
];

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="shell pt-6 sm:pt-10">
      <div className="grid overflow-hidden rounded-[24px] border border-white/[0.08] bg-[#0c0c0f] shadow-2xl md:grid-cols-[1.02fr_0.98fr]">
        <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.06] p-10 md:flex lg:p-12">
          <div className="relative">
            <p className="eyebrow">Аккаунт игрока</p>
            <h2 className="mt-4 max-w-sm text-[clamp(28px,3vw,38px)] font-bold leading-[1.04] tracking-[-0.035em] text-paper">
              Угадайте, где{" "}
              <span className="font-serif font-normal italic text-white/80">больше</span>{" "}
              — и держите серию.
            </h2>
            <p className="mt-3.5 max-w-sm text-[13px] leading-relaxed text-white/45">
              Живые данные треков и артистов. Личный профиль, рекорды и глобальный лидерборд.
            </p>

            <ul className="mt-8 space-y-4">
              {highlights.map((item) => (
                <li key={item.title} className="flex gap-3">
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-white/60">
                    {item.icon}
                  </span>
                  <div>
                    <p className="text-[12px] font-medium text-white/85">{item.title}</p>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-white/35">
                      {item.text}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mt-10 flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3">
            <div>
              <p className="text-[9px] uppercase tracking-[0.16em] text-white/35">
                База данных
              </p>
              <p className="mt-0.5 font-mono text-[14px] font-semibold text-paper tabular">
                Spotify · Яндекс Музыка
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-spotify/25 bg-spotify/[0.08] px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.12em] text-spotify">
              live
            </span>
          </div>
        </aside>

        <section className="relative p-6 sm:p-9 lg:p-12">{children}</section>
      </div>
    </div>
  );
}
