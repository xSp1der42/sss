import { z } from "zod";

import { GAME_FEEDS, GAME_KINDS, GAME_MODES } from "@/lib/game-config";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Никнейм должен быть не короче 3 символов")
  .max(20, "Никнейм должен быть не длиннее 20 символов")
  .regex(
    /^[a-zа-яё0-9_]+$/u,
    "Никнейм: только буквы, цифры и подчёркивание",
  );

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Имя должно быть не короче 2 символов")
    .max(40, "Имя должно быть не длиннее 40 символов"),
  username: usernameSchema,
  email: z.string().trim().toLowerCase().email("Введите корректный email").max(120),
  password: z
    .string()
    .min(8, "Пароль должен быть не короче 8 символов")
    .max(72, "Пароль должен быть не длиннее 72 символов"),
});

export const loginSchema = z.object({
  identifier: z.string().trim().toLowerCase().min(3, "Введите email или никнейм").max(120),
  password: z.string().min(1),
});

export const scoreSchema = z.object({
  category: z.enum(GAME_FEEDS),
  score: z.number().int().min(0).max(100_000),
  kind: z.enum(GAME_KINDS).optional(),
  mode: z.enum(GAME_MODES).optional(),
  rounds: z.number().int().min(1).max(1_000).optional(),
  lives: z.number().int().min(0).max(100).optional(),
});

export const guessSchema = z.object({
  roundId: z.string().min(10).max(2_000),
  guess: z.enum(["HIGHER", "LOWER"]),
});

export const profileUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Имя должно быть не короче 2 символов")
      .max(40, "Имя должно быть не длиннее 40 символов")
      .optional(),
    username: usernameSchema.optional(),
    bio: z.string().trim().max(280, "Описание до 280 символов").optional(),
    avatar: z
      .string()
      .max(400_000, "Аватар слишком большой")
      .refine(
        (value) =>
          value === "" ||
          value.startsWith("http://") ||
          value.startsWith("https://") ||
          value.startsWith("data:image/"),
        "Некорректная ссылка на аватар",
      )
      .optional(),
  })
  .refine(
    (value) =>
      value.name !== undefined ||
      value.username !== undefined ||
      value.bio !== undefined ||
      value.avatar !== undefined,
    "Нет данных для обновления",
  );

export const friendActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("request"),
    query: z.string().trim().min(2, "Введите ник или email").max(120),
  }),
  z.object({ action: z.literal("accept"), requestId: z.string().min(1) }),
  z.object({ action: z.literal("decline"), requestId: z.string().min(1) }),
  z.object({ action: z.literal("remove"), userId: z.string().min(1) }),
  z.object({ action: z.literal("cancel"), requestId: z.string().min(1) }),
]);

export const commentSchema = z.object({
  profileId: z.string().min(1),
  body: z
    .string()
    .trim()
    .min(1, "Комментарий не может быть пустым")
    .max(500, "Комментарий до 500 символов"),
});

export const publishPlaylistSchema = z.object({
  name: z.string().trim().min(1, "Название обязательно").max(80),
  description: z.string().trim().max(280).optional().default(""),
  sourceId: z.string().trim().min(1).max(120).optional(),
  trackIds: z.array(z.string().min(1).max(200)).min(2).max(100),
  mode: z.enum(GAME_MODES),
  rounds: z.number().int().min(1).max(100),
  lives: z.number().int().min(0).max(100),
  isPublic: z.boolean().optional().default(true),
});
