import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Проверьте данные" },
      { status: 400 },
    );
  }

  const { name, username, email, password } = parsed.data;

  const [emailTaken, usernameTaken] = await Promise.all([
    prisma.user.findUnique({ where: { email } }),
    prisma.user.findUnique({ where: { username } }),
  ]);
  if (emailTaken) {
    return NextResponse.json(
      { error: "Аккаунт с таким email уже существует" },
      { status: 409 },
    );
  }
  if (usernameTaken) {
    return NextResponse.json(
      { error: "Этот никнейм уже занят" },
      { status: 409 },
    );
  }

  const hash = await bcrypt.hash(password, 12);

  try {
    const user = await prisma.user.create({
      data: { name, username, email, password: hash },
      select: { id: true, name: true, username: true, email: true },
    });

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: string }).code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Email или никнейм уже заняты" },
        { status: 409 },
      );
    }
    throw error;
  }
}
