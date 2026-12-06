"use client";

import { ArrowRight, CircleAlert, Eye, EyeOff, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";

type Mode = "login" | "register";

const DEMO_EMAIL = "demo@higherlower.app";
const DEMO_PASSWORD = "demo12345";

function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-white/35"
    >
      {children}
    </label>
  );
}

export function AuthForm({
  mode,
  callbackUrl,
}: {
  mode: Mode;
  callbackUrl: string;
}) {
  const router = useRouter();
  const isLogin = mode === "login";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!isLogin && name.trim().length < 2) {
      setError("Имя должно быть не короче 2 символов");
      return;
    }
    if (!email.trim() || !password) {
      setError("Заполните email и пароль");
      return;
    }

    setPending(true);
    try {
      if (!isLogin) {
        const response = await fetch("/api/register", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ name: name.trim(), email, password }),
        });
        const data = (await response.json()) as { error?: string };
        if (!response.ok) {
          throw new Error(data.error ?? "Не удалось создать аккаунт");
        }
      }

      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
        callbackUrl,
      });

      if (!result || result.error) {
        throw new Error(
          isLogin
            ? "Неверный email или пароль"
            : "Аккаунт создан, но войти автоматически не удалось. Войдите вручную.",
        );
      }

      router.push(callbackUrl);
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Что-то пошло не так");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex h-full flex-col justify-center">
      <p className="eyebrow">{isLogin ? "Вход в аккаунт" : "Регистрация"}</p>
      <h1 className="mt-3 text-[clamp(28px,4vw,36px)] font-semibold leading-[1.02] tracking-[-0.035em] text-paper">
        {isLogin ? "С возвращением" : "Создайте аккаунт"}
      </h1>
      <p className="mt-3 max-w-sm text-[13px] leading-relaxed text-white/38">
        {isLogin
          ? "Войдите, чтобы сохранять результаты, следить за серией и попасть в глобальный лидерборд."
          : "Личный профиль, история игр и место в рейтинге — бесплатно и без подписки."}
      </p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4" noValidate>
        {!isLogin ? (
          <div>
            <FieldLabel htmlFor="name">Имя</FieldLabel>
            <input
              id="name"
              className="field"
              type="text"
              placeholder="Как вас называть"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={40}
              required
            />
          </div>
        ) : null}

        <div>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <input
            id="email"
            className="field"
            type="email"
            placeholder="you@example.com"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            maxLength={120}
            required
          />
        </div>

        <div>
          <FieldLabel htmlFor="password">Пароль</FieldLabel>
          <div className="relative">
            <input
              id="password"
              className="field pr-11"
              type={showPassword ? "text" : "password"}
              placeholder={isLogin ? "Ваш пароль" : "Минимум 8 символов"}
              autoComplete={isLogin ? "current-password" : "new-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              minLength={isLogin ? 1 : 8}
              maxLength={72}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
              className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-white/30 transition hover:bg-white/[0.05] hover:text-white/70 active:scale-95"
            >
              {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
        </div>

        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-2xl border border-red-400/20 bg-red-400/[0.05] px-3.5 py-3 text-[12px] leading-relaxed text-red-200/80"
          >
            <CircleAlert size={15} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <button
          type="submit"
          disabled={pending}
          className="btn btn-primary h-12 w-full text-sm active:scale-95"
        >
          {pending ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <ArrowRight size={15} />
          )}
          {pending
            ? isLogin
              ? "Входим…"
              : "Создаём аккаунт…"
            : isLogin
              ? "Войти"
              : "Зарегистрироваться"}
        </button>
      </form>

      {isLogin ? (
        <div className="mt-5 rounded-2xl border border-dashed border-white/[0.09] bg-white/[0.015] px-4 py-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/32">
                Демо-доступ
              </p>
              <p className="mt-1 font-mono text-[11px] text-white/55">
                {DEMO_EMAIL} · {DEMO_PASSWORD}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEmail(DEMO_EMAIL);
                setPassword(DEMO_PASSWORD);
                setError(null);
              }}
              className="rounded-full border border-white/[0.1] bg-white/[0.03] px-3 py-2 text-[10px] font-medium uppercase tracking-[0.1em] text-white/50 transition hover:border-white/20 hover:text-paper active:scale-95"
            >
              Подставить
            </button>
          </div>
        </div>
      ) : null}

      <p className="mt-6 text-center text-[12px] text-white/35">
        {isLogin ? "Ещё нет аккаунта?" : "Уже есть аккаунт?"}{" "}
        <Link
          href={isLogin ? "/register" : "/login"}
          className="font-medium text-paper underline decoration-white/20 underline-offset-4 transition hover:decoration-white/60"
        >
          {isLogin ? "Зарегистрироваться" : "Войти"}
        </Link>
      </p>
    </div>
  );
}
