import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { friendActionSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function findFriendship(a: string, b: string) {
  return prisma.friendship.findFirst({
    where: {
      OR: [
        { requesterId: a, addresseeId: b },
        { requesterId: b, addresseeId: a },
      ],
    },
  });
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Нужно войти в аккаунт" }, { status: 401 });
  }
  const userId = session.user.id;

  const [accepted, incoming, outgoing] = await Promise.all([
    prisma.friendship.findMany({
      where: {
        status: "ACCEPTED",
        OR: [{ requesterId: userId }, { addresseeId: userId }],
      },
      include: {
        requester: { select: { id: true, name: true, avatar: true } },
        addressee: { select: { id: true, name: true, avatar: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.friendship.findMany({
      where: { addresseeId: userId, status: "PENDING" },
      include: {
        requester: { select: { id: true, name: true, avatar: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.friendship.findMany({
      where: { requesterId: userId, status: "PENDING" },
      include: {
        addressee: { select: { id: true, name: true, avatar: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return NextResponse.json({
    accepted: accepted.map((item) => {
      const friend =
        item.requesterId === userId ? item.addressee : item.requester;
      return {
        id: item.id,
        friend,
        createdAt: item.createdAt.toISOString(),
      };
    }),
    incoming: incoming.map((item) => ({
      id: item.id,
      user: item.requester,
      createdAt: item.createdAt.toISOString(),
    })),
    outgoing: outgoing.map((item) => ({
      id: item.id,
      user: item.addressee,
      createdAt: item.createdAt.toISOString(),
    })),
  });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Нужно войти в аккаунт" }, { status: 401 });
  }
  const userId = session.user.id;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });
  }

  const parsed = friendActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Проверьте данные" },
      { status: 400 },
    );
  }

  const action = parsed.data.action;

  if (action === "request") {
    const target = await prisma.user.findFirst({
      where: {
        OR: [
          { email: parsed.data.query.toLowerCase() },
          { username: parsed.data.query.trim().toLowerCase() },
          { name: { contains: parsed.data.query } },
        ],
      },
      select: { id: true, name: true, username: true, email: true, avatar: true },
    });

    if (!target) {
      return NextResponse.json({ error: "Пользователь не найден" }, { status: 404 });
    }
    if (target.id === userId) {
      return NextResponse.json({ error: "Нельзя добавить себя" }, { status: 400 });
    }

    const existing = await findFriendship(userId, target.id);
    if (existing) {
      if (existing.status === "ACCEPTED") {
        return NextResponse.json({ status: "accepted", user: target });
      }
      if (existing.requesterId === target.id && existing.addresseeId === userId) {
        await prisma.friendship.update({
          where: { id: existing.id },
          data: { status: "ACCEPTED" },
        });
        return NextResponse.json({ status: "accepted", user: target });
      }
      return NextResponse.json({ status: "pending", user: target });
    }

    await prisma.friendship.create({
      data: { requesterId: userId, addresseeId: target.id, status: "PENDING" },
    });
    return NextResponse.json({ status: "pending", user: target }, { status: 201 });
  }

  if (action === "accept") {
    const requestRow = await prisma.friendship.findUnique({
      where: { id: parsed.data.requestId },
    });
    if (!requestRow || requestRow.addresseeId !== userId || requestRow.status !== "PENDING") {
      return NextResponse.json({ error: "Заявка не найдена" }, { status: 404 });
    }
    await prisma.friendship.update({
      where: { id: requestRow.id },
      data: { status: "ACCEPTED" },
    });
    return NextResponse.json({ status: "accepted" });
  }

  if (action === "decline" || action === "cancel") {
    const requestRow = await prisma.friendship.findUnique({
      where: { id: parsed.data.requestId },
    });
    if (!requestRow) {
      return NextResponse.json({ error: "Заявка не найдена" }, { status: 404 });
    }
    if (
      (action === "decline" && requestRow.addresseeId !== userId) ||
      (action === "cancel" && requestRow.requesterId !== userId)
    ) {
      return NextResponse.json({ error: "Нет прав" }, { status: 403 });
    }
    await prisma.friendship.delete({ where: { id: requestRow.id } });
    return NextResponse.json({ status: "removed" });
  }

  if (action === "remove") {
    const existing = await findFriendship(userId, parsed.data.userId);
    if (!existing || existing.status !== "ACCEPTED") {
      return NextResponse.json({ error: "Дружба не найдена" }, { status: 404 });
    }
    await prisma.friendship.delete({ where: { id: existing.id } });
    return NextResponse.json({ status: "removed" });
  }

  return NextResponse.json({ error: "Неизвестное действие" }, { status: 400 });
}