import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { authOptions } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Вход — БОЛЬШЕ / МЕНЬШЕ",
  description: "Войдите в аккаунт, чтобы сохранять серии и попасть в лидерборд.",
};

export const dynamic = "force-dynamic";

function safeCallback(value: unknown): string {
  if (typeof value !== "string") return "/profile";
  if (!value.startsWith("/") || value.startsWith("//")) return "/profile";
  return value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: { callbackUrl?: string };
}) {
  const session = await getServerSession(authOptions);
  if (session?.user) redirect("/profile");

  return (
    <AuthShell>
      <AuthForm mode="login" callbackUrl={safeCallback(searchParams.callbackUrl)} />
    </AuthShell>
  );
}
