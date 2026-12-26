import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { AppError, db, unwrap } from "./db";
import { DIETS, parseAllergens, type Diet } from "./guardrails";

export const profileSchema = z.object({
  diet: z.enum(DIETS),
  allergens: z.array(z.string()).max(20).default([]),
  city: z.string().trim().min(1),
  budget: z.number().positive().default(500),
  address: z.string().max(300).default(""),
});

export interface User {
  id: string; diet: Diet; allergens: string[]; city: string; budget: number;
  address: string; lat: number | null; lng: number | null; password_hash: string | null;
}

const hash = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createUser(input: unknown, email?: string, password?: string): Promise<User> {
  const p = profileSchema.parse(input);
  const city = p.city.toLowerCase() === "bangalore" ? "Bengaluru" : p.city[0].toUpperCase() + p.city.slice(1).toLowerCase();
  const res = await db().from("users").insert({
    ...p, city, allergens: parseAllergens(p.allergens),
    email: email?.toLowerCase(), password_hash: password ? await bcrypt.hash(password, 10) : null,
  }).select().single();
  if (res.error?.code === "23505") throw new AppError("EMAIL_TAKEN", "Email already registered", 409);
  return unwrap(res) as User;
}

export async function issueToken(userId: string) {
  const token = randomBytes(32).toString("base64url");
  unwrap(await db().from("auth_tokens").insert({ token_hash: hash(token), user_id: userId }));
  return token;
}

export async function login(email: string, password: string) {
  const user = unwrap(await db().from("users").select().eq("email", email.toLowerCase()).maybeSingle()) as User | null;
  if (!user?.password_hash || !(await bcrypt.compare(password, user.password_hash)))
    throw new AppError("BAD_CREDENTIALS", "Wrong email or password", 401);
  return issueToken(user.id);
}

export const tokenFrom = (req: Request) =>
  req.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1] ??
  req.headers.get("cookie")?.match(/(?:^|;\s*)tg_token=([^;]+)/)?.[1];

export async function requireUser(req: Request): Promise<User> {
  const token = tokenFrom(req);
  if (token) {
    const row = unwrap(await db().from("auth_tokens").select("users(*)")
      .eq("token_hash", hash(token)).gt("expires_at", new Date().toISOString()).maybeSingle());
    if (row?.users) return row.users as unknown as User;
  }
  throw new AppError("UNAUTHORIZED", "Missing or invalid token", 401);
}

export async function revoke(req: Request) {
  const token = tokenFrom(req);
  if (token) unwrap(await db().from("auth_tokens").delete().eq("token_hash", hash(token)));
}

export const sessionCookie = (token: string, maxAge = 2592000) =>
  `tg_token=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${process.env.NODE_ENV === "production" ? "; Secure" : ""}`;
