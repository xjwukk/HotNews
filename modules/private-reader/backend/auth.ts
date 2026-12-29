// Owner-only sign-in for the private reader: password hashing, signed session cookies and the
// environment settings it reads. No registration and no users table; one owner account lives in .env.
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { credential } from "@aihot/backend/config";

export const SESSION_COOKIE = "private_reader_session";
export const SESSION_TTL_SECONDS = 30 * 24 * 3600;

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const KEY_LENGTH = 64;

export interface ReaderConfig {
  username: string;
  passwordHash: string;
  sessionSecret: string;
}

/** Read from the environment on each request so a test or restart can change it without reloading. */
export function readerConfig(): ReaderConfig | null {
  const username = credential("auth", "PRIVATE_READER_USERNAME");
  const passwordHash = credential("auth", "PRIVATE_READER_PASSWORD_HASH");
  const sessionSecret = credential("auth", "PRIVATE_READER_SESSION_SECRET");
  if (!username || !passwordHash || !sessionSecret) return null;
  if (sessionSecret.length < 16) return null;
  return { username, passwordHash, sessionSecret };
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, KEY_LENGTH, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: 64 * 1024 * 1024 });
  return `scrypt$${salt.toString("hex")}$${hash.toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = Buffer.from(parts[1]!, "hex");
  const expected = Buffer.from(parts[2]!, "hex");
  if (salt.length === 0 || expected.length !== KEY_LENGTH) return false;
  const actual = scryptSync(password, salt, KEY_LENGTH, { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: 64 * 1024 * 1024 });
  return timingSafeEqual(actual, expected);
}

/** Equal-time comparison for strings (hashing first hides their length). */
export function sameText(a: string, b: string): boolean {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}

function signature(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createSessionToken(username: string, secret: string, now = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ sub: username, exp: Math.floor(now / 1000) + SESSION_TTL_SECONDS })).toString("base64url");
  return `${payload}.${signature(payload, secret)}`;
}

export function verifySessionToken(token: string, secret: string, expectedUsername: string, now = Date.now()): boolean {
  const dot = token.indexOf(".");
  if (dot <= 0 || dot !== token.lastIndexOf(".")) return false;
  const payload = token.slice(0, dot);
  const given = token.slice(dot + 1);
  const expected = signature(payload, secret);
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { sub?: unknown; exp?: unknown };
    return parsed.sub === expectedUsername && typeof parsed.exp === "number" && parsed.exp * 1000 > now;
  } catch {
    return false;
  }
}

export function readCookie(header: string | undefined, name: string): string | null {
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i <= 0 || part.slice(0, i).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(i + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}
