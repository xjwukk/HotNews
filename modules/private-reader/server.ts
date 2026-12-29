// Owner-only sign-in and the private full-text endpoint. Same-origin, no registration: the single
// account is configured with PRIVATE_READER_* environment variables; visitors without the session
// cookie get no article body.
import type { FastifyReply, FastifyRequest } from "fastify";
import { ARTICLE_ID_PATTERN } from "@aihot/contracts/taxonomy";
import { config as runtimeConfig } from "@aihot/backend/config";
import { defineServerModule } from "@aihot/backend/modules";
import { loadPrivateItemBody } from "@aihot/backend/publication/detail";
import {
  createSessionToken, readCookie, readerConfig, sameText, SESSION_COOKIE, SESSION_TTL_SECONDS, verifyPassword, verifySessionToken,
  type ReaderConfig,
} from "./backend/auth.ts";

const MAX_ATTEMPTS = 8;
const ATTEMPT_WINDOW_MS = 15 * 60_000;
const attempts = new Map<string, { count: number; resetAt: number }>();

function loginBlocked(ip: string, now: number): number {
  const entry = attempts.get(ip);
  if (!entry) return 0;
  if (entry.resetAt <= now) {
    attempts.delete(ip);
    return 0;
  }
  return entry.count >= MAX_ATTEMPTS ? Math.ceil((entry.resetAt - now) / 1000) : 0;
}

function recordFailure(ip: string, now: number): void {
  if (attempts.size > 5000) {
    for (const [key, entry] of attempts) if (entry.resetAt <= now) attempts.delete(key);
  }
  const entry = attempts.get(ip);
  if (!entry || entry.resetAt <= now) attempts.set(ip, { count: 1, resetAt: now + ATTEMPT_WINDOW_MS });
  else entry.count += 1;
}

function sessionCookie(value: string, maxAge: number, secure: boolean): string {
  return `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`;
}

function noStore(reply: FastifyReply): FastifyReply {
  return reply.header("Cache-Control", "private, no-store").header("Vary", "Cookie");
}

function signedIn(req: FastifyRequest, settings: ReaderConfig): boolean {
  const token = readCookie(req.headers.cookie, SESSION_COOKIE);
  return !!token && verifySessionToken(token, settings.sessionSecret, settings.username);
}

export default defineServerModule({
  name: "private-reader",
  http: (app) => {
    app.post("/api/modules/private-reader/login", async (req: FastifyRequest, reply: FastifyReply) => {
      noStore(reply);
      const settings = readerConfig();
      if (!settings) return reply.code(503).send({ error: "not_configured" });
      const now = Date.now();
      const ip = req.ip ?? "unknown";
      const retryAfter = loginBlocked(ip, now);
      if (retryAfter > 0) {
        reply.header("Retry-After", String(retryAfter));
        return reply.code(429).send({ error: "too_many_attempts" });
      }
      const body = req.body as { username?: unknown; password?: unknown } | null;
      const username = typeof body?.username === "string" ? body.username : "";
      const password = typeof body?.password === "string" ? body.password : "";
      if (!username || !password || username.length > 256 || password.length > 256) {
        return reply.code(400).send({ error: "invalid_request" });
      }
      const userOk = sameText(username, settings.username);
      const passOk = verifyPassword(password, settings.passwordHash);
      if (!userOk || !passOk) {
        recordFailure(ip, now);
        return reply.code(401).send({ error: "invalid_credentials" });
      }
      attempts.delete(ip);
      const token = createSessionToken(settings.username, settings.sessionSecret, now);
      reply.header("Set-Cookie", sessionCookie(token, SESSION_TTL_SECONDS, runtimeConfig.siteUrl.startsWith("https://")));
      return reply.send({ name: settings.username });
    });

    app.post("/api/modules/private-reader/logout", async (_req: FastifyRequest, reply: FastifyReply) => {
      noStore(reply);
      reply.header("Set-Cookie", sessionCookie("", 0, runtimeConfig.siteUrl.startsWith("https://")));
      return reply.send({ ok: true });
    });

    app.get("/api/modules/private-reader/me", async (req: FastifyRequest, reply: FastifyReply) => {
      noStore(reply);
      const settings = readerConfig();
      if (!settings) return reply.code(503).send({ error: "not_configured" });
      if (!signedIn(req, settings)) return reply.code(401).send({ error: "unauthorized" });
      return reply.send({ name: settings.username });
    });

    app.get("/api/modules/private-reader/items/:id/body", async (req: FastifyRequest, reply: FastifyReply) => {
      noStore(reply);
      const settings = readerConfig();
      if (!settings) return reply.code(503).send({ error: "not_configured" });
      if (!signedIn(req, settings)) return reply.code(401).send({ error: "unauthorized" });
      const { id } = req.params as { id?: string };
      if (!id || !ARTICLE_ID_PATTERN.test(id)) return reply.code(404).send({ error: "not_found" });
      try {
        const body = await loadPrivateItemBody(id, "zh");
        if (!body) return reply.code(404).send({ error: "not_found" });
        return reply.send(body);
      } catch (error) {
        req.log.error({ err: error, articleId: id }, "private reader body error");
        return reply.code(500).send({ error: "internal_error" });
      }
    });
  },
});
