"use client";

import {
  Check,
  Image as ImageIcon,
  Loader2,
  Palette,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";

import { formatNumber, initials } from "@/lib/format";
import {
  ACCENT_PRESETS,
  BACKGROUND_PRESETS,
  DEFAULT_CUSTOMIZATION,
  accentGradientCss,
  applyCustomization,
  backgroundPreviewCss,
  buttonGradientCss,
  readCustomization,
  writeCustomization,
  type CustomizationSettings,
} from "@/lib/customization";

type SettingsUser = {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar: string | null;
  bio: string | null;
  createdAt: string;
};

type Tab = "profile" | "accent" | "background" | "interface";

const TABS: { id: Tab; label: string; icon: typeof UserRound }[] = [
  { id: "profile", label: "Профиль", icon: UserRound },
  { id: "accent", label: "Кастомизация", icon: Palette },
  { id: "background", label: "Фон", icon: ImageIcon },
  { id: "interface", label: "Интерфейс", icon: SlidersHorizontal },
];

const AVATAR_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"];
const AVATAR_MAX_BYTES = 8 * 1024 * 1024;

async function fileToAvatar(file: File): Promise<string> {
  if (file.size > AVATAR_MAX_BYTES) {
    throw new Error("Файл больше 8 МБ");
  }
  const type = file.type || "";
  if (type && !AVATAR_TYPES.includes(type)) {
    throw new Error("Поддерживаются PNG, JPG, WEBP, GIF и AVIF");
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Не удалось прочитать файл"));
    reader.readAsDataURL(file);
  });

  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Не удалось открыть изображение"));
    img.src = dataUrl;
  });

  // Crop to a square and downscale so the data URL stays small.
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  if (!context) return dataUrl;

  const scale = Math.max(size / image.width, size / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);

  const compressed = canvas.toDataURL("image/webp", 0.88);
  return compressed.length > 20 && compressed.length < dataUrl.length ? compressed : dataUrl;
}

export function ProfileSettings({
  open,
  onClose,
  user,
  rating,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  user: SettingsUser;
  rating: number;
  onSaved: (user: SettingsUser) => void;
}) {
  const [tab, setTab] = useState<Tab>("profile");
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio ?? "");
  const [avatar, setAvatar] = useState(user.avatar ?? "");
  const [custom, setCustom] = useState<CustomizationSettings>(DEFAULT_CUSTOMIZATION);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [avatarMessage, setAvatarMessage] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setName(user.name);
    setUsername(user.username);
    setBio(user.bio ?? "");
    setAvatar(user.avatar ?? "");
    setMessage(null);
    setAvatarMessage(null);
    setAvatarBusy(false);
    setTab("profile");
    setCustom(readCustomization());
  }, [open, user.name, user.username, user.bio, user.avatar]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const updateCustom = (patch: Partial<CustomizationSettings>) => {
    const next = { ...custom, ...patch };
    setCustom(next);
    writeCustomization(next);
    applyCustomization(next);
  };

  const resetCustom = () => {
    setCustom(DEFAULT_CUSTOMIZATION);
    writeCustomization(DEFAULT_CUSTOMIZATION);
    applyCustomization(DEFAULT_CUSTOMIZATION);
  };

  const handleAvatarFile = async (file: File | undefined) => {
    if (!file) return;
    setAvatarMessage(null);
    setAvatarBusy(true);
    try {
      const next = await fileToAvatar(file);
      setAvatar(next);
      setAvatarMessage("Готово — не забудьте сохранить профиль");
    } catch (error) {
      setAvatarMessage(error instanceof Error ? error.message : "Не удалось загрузить файл");
    } finally {
      setAvatarBusy(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const saveProfile = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          username: username.trim().toLowerCase(),
          bio: bio.trim() === "" ? null : bio.trim(),
          avatar: avatar.trim() === "" ? null : avatar.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Не удалось сохранить");
      onSaved(data.user);
      onClose();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Ошибка");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onClick={onClose}
    >
      <div
        className="relative flex h-[min(730px,92svh)] w-full max-w-[800px] flex-col overflow-hidden rounded-t-2xl border border-white/[0.08] bg-[#0b0b0c] shadow-2xl sm:h-[min(730px,90vh)] sm:rounded-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.06] px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-[16px] font-semibold text-white">Настройки</h2>
            <p className="mt-0.5 text-[12px] text-white/35">Профиль и оформление сайта</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="-mr-1 grid h-10 w-10 place-items-center rounded-lg text-white/35 transition hover:bg-white/[0.06] hover:text-white active:scale-95"
            title="Закрыть"
          >
            <X size={16} />
          </button>
        </div>

        <div className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-white/[0.06] px-3 sm:px-5">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={clsx(
                  "relative flex h-11 shrink-0 items-center gap-2 px-3 text-[12px] font-medium transition",
                  active ? "text-white" : "text-white/35 hover:text-white/70",
                )}
              >
                <Icon size={14} />
                {item.label}
                <span
                  className={clsx(
                    "absolute inset-x-2 bottom-0 h-px transition",
                    active ? "bg-white/70" : "bg-transparent",
                  )}
                />
              </button>
            );
          })}
        </div>

        <div className="scroll-contain flex-1 overflow-auto px-5 py-5 sm:px-6">
          {tab === "profile" ? (
            <section className="space-y-5">
              <div>
                <h3 className="text-[14px] font-semibold text-white">Профиль</h3>
                <p className="mt-0.5 text-[11.5px] text-white/35">
                  Как вас видят другие игроки
                </p>
              </div>

              <div className="flex flex-col gap-4 rounded-xl border border-white/[0.06] p-4 sm:flex-row sm:items-center">
                <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border border-white/[0.08] bg-white/[0.04] text-[22px] font-semibold text-white/75">
                  {avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatar} alt="" className="h-full w-full object-cover" />
                  ) : (
                    initials(name || user.name)
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={avatarBusy}
                      className="btn btn-ghost h-9 rounded-lg px-3.5 text-[12px] font-semibold"
                    >
                      {avatarBusy ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Upload size={14} />
                      )}
                      Загрузить аватар
                    </button>
                    {avatar ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatar("");
                          setAvatarMessage(null);
                        }}
                        className="text-[11px] font-medium text-white/35 transition hover:text-white/75"
                      >
                        Удалить
                      </button>
                    ) : null}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={AVATAR_TYPES.join(",")}
                      className="hidden"
                      onChange={(event) => void handleAvatarFile(event.target.files?.[0])}
                    />
                  </div>
                  <p className="mt-2 text-[10.5px] leading-relaxed text-white/30">
                    PNG, JPG, WEBP или GIF · до 8 МБ. Картинка обрежется под круг.
                  </p>
                  {avatarMessage ? (
                    <p
                      className={clsx(
                        "mt-1.5 text-[11px]",
                        avatarMessage.startsWith("Готово") ? "text-white/55" : "text-red-300/90",
                      )}
                    >
                      {avatarMessage}
                    </p>
                  ) : null}
                </div>
              </div>

              <label className="block">
                <span className="text-[11px] text-white/40">Имя</span>
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="field mt-1.5 text-[13px]"
                  placeholder="Как вас называть"
                  maxLength={40}
                />
              </label>

              <label className="block">
                <span className="text-[11px] text-white/40">Никнейм</span>
                <div className="relative mt-1.5">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-white/30">
                    @
                  </span>
                  <input
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    className="field pl-8 text-[13px]"
                    placeholder="musicfan"
                    minLength={3}
                    maxLength={20}
                  />
                </div>
                <span className="mt-1 block text-[10px] text-white/25">
                  3–20 символов: буквы, цифры и подчёркивание. По нему можно входить.
                </span>
              </label>

              <label className="block">
                <span className="text-[11px] text-white/40">О себе</span>
                <textarea
                  value={bio}
                  onChange={(event) => setBio(event.target.value)}
                  rows={3}
                  maxLength={280}
                  className="field mt-1.5 resize-none text-[13px]"
                  placeholder="Пара слов о себе"
                />
                <span className="mt-1 block text-right text-[10px] text-white/25">
                  {bio.length}/280
                </span>
              </label>

              <div className="grid gap-1.5 rounded-xl border border-white/[0.06] px-4 py-3 text-[11px] sm:grid-cols-3 sm:gap-3">
                <div className="flex items-center justify-between gap-3 sm:block">
                  <span className="text-white/30">Почта</span>
                  <p className="truncate text-white/60 sm:mt-1">{user.email}</p>
                </div>
                <div className="flex items-center justify-between gap-3 sm:block">
                  <span className="text-white/30">С нами с</span>
                  <p className="text-white/60 sm:mt-1">
                    {new Date(user.createdAt).toLocaleDateString("ru-RU")}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3 sm:block">
                  <span className="text-white/30">Рейтинг</span>
                  <p className="font-mono text-white/60 sm:mt-1">{formatNumber(rating)}</p>
                </div>
              </div>
            </section>
          ) : null}

          {tab === "accent" ? (
            <section className="space-y-5">
              <div>
                <h3 className="text-[14px] font-semibold text-white">Кастомизация</h3>
                <p className="mt-0.5 text-[11.5px] text-white/35">
                  Акцент, кнопки и подсветка — всё в двух цветах
                </p>
              </div>

              <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.06] p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="h-10 w-10 shrink-0 rounded-full border border-white/10"
                    style={{ background: accentGradientCss(custom) }}
                  />
                  <div className="min-w-0">
                    <p className="text-[12px] font-medium text-white/75">Предпросмотр</p>
                    <p className="mt-0.5 truncate text-[10.5px] text-white/30">
                      {custom.accentGradient
                        ? `${custom.accentColor} → ${custom.accentColor2}`
                        : custom.accentColor}
                    </p>
                  </div>
                </div>
                <span
                  className="shrink-0 rounded-lg px-4 py-2 text-[12px] font-semibold"
                  style={{
                    background: buttonGradientCss(custom),
                    color: "var(--button-text)",
                  }}
                >
                  Кнопка
                </span>
              </div>

              <div className="space-y-3 rounded-xl border border-white/[0.06] p-4">
                <div>
                  <p className="text-[12px] font-semibold text-white/80">Акцент</p>
                  <p className="mt-0.5 text-[10.5px] text-white/35">
                    Ссылки, иконки, активные элементы и подсветка
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {ACCENT_PRESETS.map((preset) => {
                    const selected =
                      custom.accentColor.toLowerCase() === preset.from.toLowerCase() &&
                      custom.accentColor2.toLowerCase() === preset.to.toLowerCase() &&
                      custom.accentGradient === preset.gradient;
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() =>
                          updateCustom({
                            accentColor: preset.from,
                            accentColor2: preset.to,
                            accentGradient: preset.gradient,
                          })
                        }
                        className={clsx(
                          "flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition",
                          selected
                            ? "border-white/25 bg-white/[0.05] text-white"
                            : "border-white/[0.06] text-white/55 hover:border-white/15 hover:text-white/80",
                        )}
                      >
                        <span
                          className="h-5 w-5 shrink-0 rounded-full border border-white/10"
                          style={{
                            background: preset.gradient
                              ? `linear-gradient(135deg, ${preset.from}, ${preset.to})`
                              : preset.from,
                          }}
                        />
                        <span className="truncate text-[11.5px]">{preset.name}</span>
                        {selected ? <Check size={12} className="ml-auto shrink-0" /> : null}
                      </button>
                    );
                  })}
                </div>

                <SwitchRow
                  label="Градиент акцента"
                  value={custom.accentGradient}
                  onChange={(value) => updateCustom({ accentGradient: value })}
                />

                <DualColorField
                  label="Два цвета акцента"
                  from={custom.accentColor}
                  to={custom.accentColor2}
                  onFrom={(value) => updateCustom({ accentColor: value })}
                  onTo={(value) => updateCustom({ accentColor2: value })}
                />
              </div>

              <div className="space-y-3 rounded-xl border border-white/[0.06] p-4">
                <div>
                  <p className="text-[12px] font-semibold text-white/80">Кнопки</p>
                  <p className="mt-0.5 text-[10.5px] text-white/35">
                    Главные кнопки, «Играть» и кнопки сохранения
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ACCENT_PRESETS.map((preset) => {
                    const selected =
                      custom.buttonColor.toLowerCase() === preset.from.toLowerCase() &&
                      custom.buttonColor2.toLowerCase() === preset.to.toLowerCase() &&
                      custom.buttonGradient === preset.gradient;
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        title={preset.name}
                        onClick={() =>
                          updateCustom({
                            buttonColor: preset.from,
                            buttonColor2: preset.to,
                            buttonGradient: preset.gradient,
                          })
                        }
                        className={clsx(
                          "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition",
                          selected
                            ? "border-white/25 text-white"
                            : "border-white/[0.06] text-white/45 hover:border-white/15 hover:text-white/75",
                        )}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-white/10"
                          style={{
                            background: preset.gradient
                              ? `linear-gradient(135deg, ${preset.from}, ${preset.to})`
                              : preset.from,
                          }}
                        />
                        {preset.name}
                      </button>
                    );
                  })}
                </div>

                <SwitchRow
                  label="Градиент кнопок"
                  value={custom.buttonGradient}
                  onChange={(value) => updateCustom({ buttonGradient: value })}
                />

                <DualColorField
                  label="Два цвета кнопок"
                  from={custom.buttonColor}
                  to={custom.buttonColor2}
                  onFrom={(value) => updateCustom({ buttonColor: value })}
                  onTo={(value) => updateCustom({ buttonColor2: value })}
                />

                <SwitchRow
                  label="Авто-цвет текста"
                  value={custom.buttonTextAuto}
                  onChange={(value) => updateCustom({ buttonTextAuto: value })}
                />

                {!custom.buttonTextAuto ? (
                  <ColorField
                    label="Цвет текста на кнопках"
                    value={custom.buttonText}
                    onChange={(value) => updateCustom({ buttonText: value })}
                  />
                ) : null}

                <SwitchRow
                  label="Свечение"
                  value={custom.neon}
                  onChange={(value) => updateCustom({ neon: value })}
                />
              </div>
            </section>
          ) : null}

          {tab === "background" ? (
            <section className="space-y-5">
              <div>
                <h3 className="text-[14px] font-semibold text-white">Фон</h3>
                <p className="mt-0.5 text-[11.5px] text-white/35">
                  Градиент на заднем плане и его насыщенность
                </p>
              </div>

              <div
                className="h-28 w-full rounded-xl border border-white/[0.06]"
                style={{ background: backgroundPreviewCss(custom) }}
              />

              <div>
                <p className="text-[11px] text-white/40">Готовые фоны</p>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {BACKGROUND_PRESETS.map((preset) => {
                    const selected =
                      custom.backgroundFrom.toLowerCase() === preset.from.toLowerCase() &&
                      custom.backgroundTo.toLowerCase() === preset.to.toLowerCase() &&
                      custom.backgroundBase.toLowerCase() === preset.base.toLowerCase();
                    return (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() =>
                          updateCustom({
                            backgroundFrom: preset.from,
                            backgroundTo: preset.to,
                            backgroundBase: preset.base,
                          })
                        }
                        className={clsx(
                          "overflow-hidden rounded-xl border text-left transition",
                          selected
                            ? "border-white/25 bg-white/[0.05]"
                            : "border-white/[0.06] hover:border-white/15",
                        )}
                      >
                        <span
                          className="block h-10 w-full"
                          style={{
                            background: backgroundPreviewCss({
                              ...custom,
                              backgroundFrom: preset.from,
                              backgroundTo: preset.to,
                              backgroundBase: preset.base,
                            }),
                          }}
                        />
                        <span className="flex items-center justify-between gap-2 px-3 py-2">
                          <span className="text-[11.5px] text-white/70">{preset.name}</span>
                          {selected ? <Check size={12} className="text-white/60" /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <SliderRow
                label="Насыщенность"
                value={custom.backgroundIntensity}
                min={0}
                max={100}
                suffix="%"
                onChange={(value) => updateCustom({ backgroundIntensity: value })}
              />

              <DualColorField
                label="Два цвета фона"
                from={custom.backgroundFrom}
                to={custom.backgroundTo}
                onFrom={(value) => updateCustom({ backgroundFrom: value })}
                onTo={(value) => updateCustom({ backgroundTo: value })}
              />

              <ColorField
                label="Базовый цвет"
                value={custom.backgroundBase}
                onChange={(value) => updateCustom({ backgroundBase: value })}
              />
            </section>
          ) : null}

          {tab === "interface" ? (
            <section className="space-y-5">
              <div>
                <h3 className="text-[14px] font-semibold text-white">Интерфейс</h3>
                <p className="mt-0.5 text-[11.5px] text-white/35">
                  Плотность, границы и скругления
                </p>
              </div>

              <div className="space-y-2">
                <SliderRow
                  label="Прозрачность карточек"
                  value={custom.cardOpacity}
                  min={30}
                  max={100}
                  suffix="%"
                  onChange={(value) => updateCustom({ cardOpacity: value })}
                />
                <SliderRow
                  label="Границы"
                  value={custom.borderIntensity}
                  min={0}
                  max={30}
                  suffix="%"
                  onChange={(value) => updateCustom({ borderIntensity: value })}
                />
                <SliderRow
                  label="Размытие"
                  value={custom.blur}
                  min={0}
                  max={24}
                  suffix="px"
                  onChange={(value) => updateCustom({ blur: value })}
                />
                <SliderRow
                  label="Скругление"
                  value={custom.borderRadius}
                  min={8}
                  max={32}
                  suffix="px"
                  onChange={(value) => updateCustom({ borderRadius: value })}
                />
              </div>

              <div>
                <SwitchRow
                  label="Анимации"
                  value={custom.animations}
                  onChange={(value) => updateCustom({ animations: value })}
                />
              </div>

              <button
                type="button"
                onClick={resetCustom}
                className="btn btn-ghost h-10 w-full rounded-lg text-[12px] font-semibold"
              >
                <RotateCcw size={14} />
                Сбросить оформление
              </button>
            </section>
          ) : null}
        </div>

        <div
          className="flex items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-3 sm:px-6 sm:py-4"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <p className="min-w-0 truncate text-[11px] text-white/40">
            {message ?? "Оформление применяется сразу"}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className="btn h-10 rounded-lg px-3.5 text-[12px] font-semibold text-white/45 hover:text-white active:scale-95 sm:h-9"
            >
              Отмена
            </button>
            <button
              type="button"
              onClick={() => void saveProfile()}
              disabled={saving}
              className="btn btn-primary h-10 rounded-lg px-4 text-[12px] font-semibold active:scale-95 sm:h-9"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              Сохранить
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SwitchRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/[0.06] px-4 py-3">
      <span className="text-[12.5px] text-white/70">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label={label}
        onClick={() => onChange(!value)}
        className={clsx(
          "relative h-6 w-10 shrink-0 rounded-full transition",
          value ? "bg-white/80" : "bg-white/[0.1]",
        )}
      >
        <span
          className={clsx(
            "absolute top-1 h-4 w-4 rounded-full transition-all",
            value ? "left-5 bg-[#0b0b0c]" : "left-1 bg-white/45",
          )}
        />
      </button>
    </div>
  );
}

function SliderRow({
  label,
  value,
  min,
  max,
  suffix = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  onChange: (value: number) => void;
}) {
  return (
    <div className="rounded-xl border border-white/[0.06] px-4 py-3">
      <div className="flex items-center justify-between text-[12px]">
        <span className="text-white/60">{label}</span>
        <span className="font-mono text-[11px] text-white/35">
          {value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        style={{ accentColor: "var(--theme-accent)" }}
        className="mt-2.5 w-full"
      />
    </div>
  );
}

function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] px-4 py-2.5">
      <span className="text-[12px] text-white/60">{label}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-[10.5px] uppercase text-white/30">{value}</span>
        <span className="relative h-6 w-6 overflow-hidden rounded-full border border-white/15">
          <span className="absolute inset-0" style={{ background: value }} />
          <input
            type="color"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label={label}
          />
        </span>
      </span>
    </label>
  );
}

function DualColorField({
  label,
  from,
  to,
  onFrom,
  onTo,
}: {
  label: string;
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
}) {
  return (
    <div>
      <p className="text-[11px] text-white/40">{label}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <ColorSwatch label="Цвет 1" value={from} onChange={onFrom} />
        <ColorSwatch label="Цвет 2" value={to} onChange={onTo} />
      </div>
    </div>
  );
}

function ColorSwatch({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex min-w-0 cursor-pointer items-center gap-2.5 rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2 transition hover:border-white/15">
      <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-md border border-white/15">
        <span className="absolute inset-0" style={{ background: value }} />
        <input
          type="color"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
          aria-label={`${label}: ${value}`}
        />
      </span>
      <span className="min-w-0">
        <span className="block text-[10px] text-white/35">{label}</span>
        <span className="block truncate font-mono text-[10.5px] uppercase text-white/55">
          {value}
        </span>
      </span>
    </label>
  );
}
