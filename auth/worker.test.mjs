// Run: node --test auth/worker.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { allowed } from "./worker.js";

test("owner is allowed, others are not", () => {
  const env = { ALLOWED_LOGINS: "lucasmasuno" };
  assert.equal(allowed(env, "lucasmasuno"), true);
  assert.equal(allowed(env, "someone"), false);
});

test("comma-separated list with spaces and mixed case", () => {
  const env = { ALLOWED_LOGINS: " LucasMasuno , second-user ,," };
  assert.equal(allowed(env, "lucasmasuno"), true);
  assert.equal(allowed(env, "Second-User"), true);
  assert.equal(allowed(env, "third"), false);
});

test("falls back to the older ALLOWED_LOGIN", () => {
  assert.equal(allowed({ ALLOWED_LOGIN: "lucasmasuno" }, "LUCASMASUNO"), true);
  assert.equal(allowed({ ALLOWED_LOGINS: "a", ALLOWED_LOGIN: "lucasmasuno" }, "lucasmasuno"), false);
});

test("empty login or empty list lets nobody in", () => {
  assert.equal(allowed({ ALLOWED_LOGINS: "lucasmasuno" }, ""), false);
  assert.equal(allowed({}, "lucasmasuno"), false);
  assert.equal(allowed({ ALLOWED_LOGINS: " , " }, ""), false);
});
