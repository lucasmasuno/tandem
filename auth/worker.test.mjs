// Run: node --test auth/worker.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { allowed, teamMember } from "./worker.js";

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

const reply = (status, body) => async () => ({ ok: status === 200, json: async () => body });

test("team: active member is in, pending or missing is not", async () => {
  const env = { ALLOWED_TEAM: "tandem-org/board" };
  assert.equal(await teamMember(env, "t", "second-user", reply(200, { state: "active" })), true);
  assert.equal(await teamMember(env, "t", "second-user", reply(200, { state: "pending" })), false);
  assert.equal(await teamMember(env, "t", "third", reply(404, {})), false);
});

test("team: asks the right URL with the person's token", async () => {
  let seen;
  const get = async (u, o) => { seen = [u, o.headers.authorization]; return { ok: true, json: async () => ({ state: "active" }) }; };
  await teamMember({ ALLOWED_TEAM: " tandem-org/board " }, "tok", "Second-User", get);
  assert.deepEqual(seen, ["https://api.github.com/orgs/tandem-org/teams/board/memberships/Second-User", "Bearer tok"]);
});

test("team: no team set, bad setting, no login or network error lets nobody in", async () => {
  const never = async () => { throw new Error("should not be called"); };
  assert.equal(await teamMember({}, "t", "x", never), false);
  assert.equal(await teamMember({ ALLOWED_TEAM: "just-org" }, "t", "x", never), false);
  assert.equal(await teamMember({ ALLOWED_TEAM: "o/t" }, "t", "", never), false);
  assert.equal(await teamMember({ ALLOWED_TEAM: "o/t" }, "t", "x", async () => { throw new Error("down"); }), false);
});
