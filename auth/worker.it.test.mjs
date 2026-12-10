// Integration tests: the whole Worker (login -> callback -> refresh) with GitHub simulated in-process.
// Run: node --test auth/worker.test.mjs auth/worker.it.test.mjs   (nothing leaves the machine; global fetch is replaced per test)
import test from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

const ENV = { APP_URL: "https://app.example/tandem/", GH_CLIENT_ID: "cid", GH_CLIENT_SECRET: "secret",
  ALLOWED_LOGINS: "owner", ALLOWED_TEAM: "team-org/crew" };
const BASE = "https://auth.example";

// GitHub stand-in: who the code/refresh token belongs to, and their team state
function github({ who = "owner", team = null, exchangeFails = false, userFails = false } = {}) {
  const calls = [];
  globalThis.fetch = async (u, o = {}) => {
    u = String(u); calls.push(u);
    const res = (status, body) => ({ ok: status === 200, status, json: async () => body });
    if (u === "https://github.com/login/oauth/access_token") {
      const b = JSON.parse(o.body);
      assert.equal(b.client_secret, "secret");
      if (exchangeFails) return res(200, { error: "bad_verification_code" });
      return res(200, { access_token: "at-" + who, refresh_token: "rt-" + who, expires_in: 28800 });
    }
    if (u === "https://api.github.com/user") return userFails ? res(500, {}) : res(200, { login: who });
    if (u.startsWith("https://api.github.com/orgs/team-org/teams/crew/memberships/"))
      return team ? res(200, { state: team }) : res(404, { message: "Not Found" });
    throw new Error("unexpected call " + u);
  };
  return calls;
}
const call = (path, init = {}) => worker.fetch(new Request(BASE + path, init), ENV);
async function signIn(opts) {
  github(opts);
  const r = await call("/callback?code=c1&state=s1", { headers: { cookie: "st=s1" } });
  return { status: r.status, frag: new URLSearchParams(new URL(r.headers.get("location")).hash.slice(1)), cookie: r.headers.get("set-cookie") };
}

test("IT-01 /login redirects to GitHub with a fresh state in a locked-down cookie", async () => {
  const r = await call("/login");
  assert.equal(r.status, 302);
  const to = new URL(r.headers.get("location"));
  assert.equal(to.origin + to.pathname, "https://github.com/login/oauth/authorize");
  assert.equal(to.searchParams.get("redirect_uri"), BASE + "/callback");
  const st = to.searchParams.get("state");
  assert.match(r.headers.get("set-cookie"), new RegExp(`^st=${st}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600$`));
});

test("IT-02 owner on the login list signs in; tokens go back in the #fragment only", async () => {
  const s = await signIn({ who: "owner" });
  assert.equal(s.status, 302);
  assert.equal(s.frag.get("at"), "at-owner");
  assert.equal(s.frag.get("rt"), "rt-owner");
  assert.match(s.cookie, /st=; Path=\/; Max-Age=0/);
});

test("IT-03 active member of the team signs in", async () => {
  assert.equal((await signIn({ who: "member", team: "active" })).frag.get("at"), "at-member");
});

test("IT-04 invited but not yet accepted (pending) is refused, and told to accept the invite", async () => {
  const s = await signIn({ who: "invitee", team: "pending" });
  assert.equal(s.frag.get("at"), null);
  assert.match(s.frag.get("error"), /invited to team-org/);
  assert.equal(s.frag.get("invite"), "team-org");
});

test("IT-05 stranger (no list, no team) is refused", async () => {
  assert.match((await signIn({ who: "stranger" })).frag.get("error"), /another account/);
});

test("IT-06 wrong or missing state cookie is refused before GitHub is asked", async () => {
  const calls = github();
  const r = await call("/callback?code=c1&state=s1", { headers: { cookie: "st=other" } });
  assert.match(decodeURIComponent(r.headers.get("location")), /Sign-in expired/);
  assert.equal(calls.length, 0);
});

test("IT-07 GitHub failures end in a plain error, never a token", async () => {
  assert.match((await signIn({ exchangeFails: true })).frag.get("error"), /Sign-in failed/);
  assert.match((await signIn({ userFails: true })).frag.get("error"), /another account|Sign-in failed/);
});

test("IT-08 /refresh: only the app's origin, only POST", async () => {
  github();
  assert.equal((await call("/refresh", { method: "OPTIONS" })).status, 204);
  const bad = await call("/refresh", { method: "POST", headers: { origin: "https://evil.example" }, body: "{}" });
  assert.equal(bad.status, 403);
  const get = await call("/refresh", { method: "GET", headers: { origin: "https://app.example" } });
  assert.equal(get.status, 403);
});

test("IT-09 /refresh renews tokens for someone still allowed", async () => {
  github({ who: "owner" });
  const r = await call("/refresh", { method: "POST", headers: { origin: "https://app.example", "content-type": "application/json" }, body: JSON.stringify({ refresh_token: "rt-owner" }) });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).access_token, "at-owner");
});

test("IT-10 /refresh refuses someone removed from the list and the team", async () => {
  github({ who: "removed", team: null });
  const r = await call("/refresh", { method: "POST", headers: { origin: "https://app.example", "content-type": "application/json" }, body: JSON.stringify({ refresh_token: "rt-removed" }) });
  assert.equal(r.status, 401, "a removed person can keep renewing their sign-in");
});
