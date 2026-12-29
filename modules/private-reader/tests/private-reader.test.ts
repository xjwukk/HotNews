import assert from "node:assert/strict";
import { after, test } from "node:test";
import Fastify from "fastify";
import privateReader from "../server.ts";
import {
  createSessionToken, hashPassword, readerConfig, readCookie, SESSION_COOKIE, verifyPassword, verifySessionToken,
} from "../backend/auth.ts";

const saved = {
  username: process.env.PRIVATE_READER_USERNAME,
  hash: process.env.PRIVATE_READER_PASSWORD_HASH,
  secret: process.env.PRIVATE_READER_SESSION_SECRET,
};

function restoreEnv() {
  for (const [key, value] of [
    ["PRIVATE_READER_USERNAME", saved.username],
    ["PRIVATE_READER_PASSWORD_HASH", saved.hash],
    ["PRIVATE_READER_SESSION_SECRET", saved.secret],
  ] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

after(restoreEnv);

test("password hashes verify only the original password", () => {
  const stored = hashPassword("correct horse");
  assert.equal(verifyPassword("correct horse", stored), true);
  assert.equal(verifyPassword("correct horse!", stored), false);
  assert.equal(verifyPassword("correct horse", "not-a-hash"), false);
  assert.equal(verifyPassword("correct horse", "scrypt$zz$zz"), false);
});

test("session tokens reject tampering, another user and expiry", () => {
  const now = 1_800_000_000_000;
  const token = createSessionToken("rawley", "session-secret-123456", now);
  assert.equal(verifySessionToken(token, "session-secret-123456", "rawley", now + 1000), true);
  assert.equal(verifySessionToken(token, "other-secret-123456", "rawley", now + 1000), false);
  assert.equal(verifySessionToken(token, "session-secret-123456", "someone", now + 1000), false);
  assert.equal(verifySessionToken(`${token}x`, "session-secret-123456", "rawley", now + 1000), false);
  assert.equal(verifySessionToken(token, "session-secret-123456", "rawley", now + 31 * 24 * 3600 * 1000), false);
});

test("sign-in sets an HttpOnly session cookie, /me reads it, and logout clears it", async () => {
  process.env.PRIVATE_READER_USERNAME = "rawley";
  process.env.PRIVATE_READER_PASSWORD_HASH = hashPassword("test-password-12345");
  process.env.PRIVATE_READER_SESSION_SECRET = "test-session-secret-123456";
  assert.ok(readerConfig());
  const app = Fastify();
  privateReader.http?.(app);
  after(() => app.close());

  const bad = await app.inject({ method: "POST", url: "/api/modules/private-reader/login", payload: { username: "rawley", password: "wrong" } });
  assert.equal(bad.statusCode, 401);
  assert.equal(bad.headers["cache-control"], "private, no-store");

  const ok = await app.inject({ method: "POST", url: "/api/modules/private-reader/login", payload: { username: "rawley", password: "test-password-12345" } });
  assert.equal(ok.statusCode, 200);
  const setCookie = String(ok.headers["set-cookie"] ?? "");
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Lax/);
  const token = readCookie(setCookie.split(";")[0], SESSION_COOKIE);
  assert.ok(token);

  const me = await app.inject({ method: "GET", url: "/api/modules/private-reader/me", headers: { cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}` } });
  assert.equal(me.statusCode, 200);
  assert.deepEqual(me.json(), { name: "rawley" });

  const anonymous = await app.inject({ method: "GET", url: "/api/modules/private-reader/me" });
  assert.equal(anonymous.statusCode, 401);
  const body = await app.inject({ method: "GET", url: "/api/modules/private-reader/items/mqb2q28awhheziqa22755ht8r/body" });
  assert.equal(body.statusCode, 401);

  const logout = await app.inject({ method: "POST", url: "/api/modules/private-reader/logout" });
  assert.equal(logout.statusCode, 200);
  assert.match(String(logout.headers["set-cookie"] ?? ""), /Max-Age=0/);
});
