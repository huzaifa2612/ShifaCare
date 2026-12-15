import { randomBytes, scrypt, timingSafeEqual, createHmac } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { Problem, type DB } from "./db";
import type { User } from "./types";
const cookieName = "shifa_session";
function digest(token: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw Error("Session secret missing");
  return createHmac("sha256", secret).update(token).digest("hex");
}
export async function login(db: DB, email: string, password: string) {
  const {
    rows: [user],
  } = await db.query("select * from users where email=$1", [email]);
  const [salt, expected] = (user?.password_hash ?? "invalid:").split(":");
  const key = (await promisify(scrypt)(password, salt, 64)) as Buffer;
  if (!user || !timingSafeEqual(key, Buffer.from(expected, "hex")))
    throw new Problem("Email or password is incorrect.", 401);
  const token = randomBytes(32).toString("hex");
  const jar = await cookies();
  await db.query("delete from sessions where expires_at<=now() or digest=$1", [
    digest(jar.get(cookieName)?.value ?? ""),
  ]);
  await db.query(
    "insert into sessions values($1,$2,now()+interval '8 hours')",
    [digest(token), user.id],
  );
  jar.set(cookieName, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 28800,
  });
}
export async function logout(db: DB) {
  const jar = await cookies();
  await db.query("delete from sessions where digest=$1", [
    digest(jar.get(cookieName)?.value ?? ""),
  ]);
  jar.delete(cookieName);
}
export async function authorize(
  db: DB,
  role?: User["role"],
  lock = false,
): Promise<User> {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) throw new Problem("Please sign in.", 401);
  const {
    rows: [user],
  } = await db.query<User>(
    "select u.id,u.name,u.role from users u join sessions s on s.user_id=u.id where s.digest=$1 and s.expires_at>clock_timestamp()" +
      (lock ? " for update of u" : ""),
    [digest(token)],
  );
  if (!user) throw new Problem("Session expired. Please sign in again.", 401);
  if (role && user.role !== role)
    throw new Problem("You do not have access to this action.", 403);
  return user;
}
