"use client";

import { Check, Mail, Send } from "lucide-react";
import { useState } from "react";

import { Modal } from "@/components/modal";

const DMCA_EMAIL = "dmca@higherlower.app";

export function DmcaModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [link, setLink] = useState("");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const subject = "DMCA / жалоба на контент — БОЛЬШЕ / МЕНЬШЕ";
    const body = [
      `Имя: ${name}`,
      `Контактный email: ${email}`,
      `Ссылка на спорный материал: ${link}`,
      "",
      "Описание жалобы:",
      message,
      "",
      "Подтверждаю, что являюсь правообладателем или уполномоченным представителем.",
    ].join("\n");

    window.location.href = `mailto:${DMCA_EMAIL}?subject=${encodeURIComponent(
      subject,
    )}&body=${encodeURIComponent(body)}`;
    setSent(true);
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="DMCA · notice & takedown"
      title="Правообладателям"
      accent="rgba(242,193,78,0.3)"
    >
      <div className="space-y-5 text-sm leading-relaxed text-white/55">
        <p>
          «БОЛЬШЕ / МЕНЬШЕ» — некоммерческий ознакомительный проект. Мы не храним
          аудиофайлы, не транслируем музыку и не продаём подписки. Названия треков,
          обложки и публичные показатели используются исключительно в информационных
          целях для сравнения статистики.
        </p>

        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/45">
            Как подать жалобу
          </p>
          <ol className="mt-3 space-y-2 text-[13px] text-white/50">
            <li className="flex gap-2.5">
              <span className="font-mono text-white/30">01</span>
              Укажите точные ссылки на спорный материал на сайте.
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono text-white/30">02</span>
              Приложите подтверждение прав: ссылку на каталог, договор или релиз.
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono text-white/30">03</span>
              Оставьте контакт для ответа и официальное заявление о требовании удаления.
            </li>
          </ol>
          <p className="mt-3 text-[12px] text-white/35">
            Мы удаляем спорный контент в течение 24 часов с момента получения
            подтверждённой жалобы. Письма без подтверждения прав рассматриваются
            индивидуально.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[13px]">
          <Mail size={14} className="text-yandex" />
          <a
            href={`mailto:${DMCA_EMAIL}`}
            className="font-medium text-paper underline decoration-white/20 underline-offset-4 transition hover:decoration-white/60"
          >
            {DMCA_EMAIL}
          </a>
          <span className="text-white/25">· ответ в течение 24 часов</span>
        </div>

        {sent ? (
          <div className="flex items-start gap-3 rounded-2xl border border-spotify/25 bg-spotify/[0.07] p-4 text-[13px] text-spotify">
            <Check size={16} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-medium text-paper">Почтовый клиент открыт</p>
              <p className="mt-1 text-white/45">
                Если письмо не сформировалось автоматически, напишите напрямую на{" "}
                <a className="underline underline-offset-2" href={`mailto:${DMCA_EMAIL}`}>
                  {DMCA_EMAIL}
                </a>
                .
              </p>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">
              Форма обращения
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className="field"
                placeholder="Имя или организация"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
              <input
                className="field"
                type="email"
                placeholder="Email для ответа"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>
            <input
              className="field"
              placeholder="Ссылка на материал на сайте"
              value={link}
              onChange={(event) => setLink(event.target.value)}
              required
            />
            <textarea
              className="field min-h-[92px] resize-y"
              placeholder="Опишите требование и приложите ссылки на подтверждение прав"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              required
            />
            <button type="submit" className="btn btn-primary w-full py-3 text-sm">
              <Send size={15} />
              Отправить обращение
            </button>
            <p className="text-center text-[11px] text-white/25">
              Откроется ваш почтовый клиент с готовым письмом.
            </p>
          </form>
        )}
      </div>
    </Modal>
  );
}
