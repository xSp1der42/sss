import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

import { AuthForm } from "@/components/auth/auth-form";
import { AuthShell } from "@/components/auth/auth-shell";
import { authOptions } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Регистрация — БОЛЬШЕ / МЕНЬШЕ",
  description: "Создайте бесплатный аккаунт и сохраняйте свои рекорды в игре.",
};

export const dynamic = "force-dynamic";

function safeCallback(value: unknown): string {
  if (typeof value !== "string") return "/profile";
  if (!value.startsWith("/") || value.startsWith("//")) return "/profile";
  return value;
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: { callbackUrl?: string };
}) {
  const session = await getServerSession(authOptions);
  if (session?.user) redirect("/profile");

  return (
    <AuthShell>
      <AuthForm mode="register" callbackUrl={safeCallback(searchParams.callbackUrl)} />
    </AuthShell>
  );
}
