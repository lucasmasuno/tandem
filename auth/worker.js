// Tandem sign-in helper (Cloudflare Worker). The only server piece of Tandem.
// It swaps GitHub's sign-in code for a token, because that step needs the GitHub App's client secret,
// which must never be in the public web page. It stores nothing.
// Settings (wrangler.toml vars + secret): GH_CLIENT_ID, GH_CLIENT_SECRET (secret), APP_URL, ALLOWED_LOGINS
// (comma-separated GitHub logins; the older single ALLOWED_LOGIN still works) and ALLOWED_TEAM ("org/team-slug":
// active members of that GitHub team may sign in too; needs the GitHub App installed on the org with Members: read).
const json = (o, s = 200, h = {}) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", ...h } });

async function exchange(env, params) {
  const r = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json", "user-agent": "tandem-auth" },
    body: JSON.stringify({ client_id: env.GH_CLIENT_ID, client_secret: env.GH_CLIENT_SECRET, ...params }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(j.error || "exchange failed");
  return j;
}
// Is this GitHub login on the list? Case-insensitive; ALLOWED_LOGINS wins over the older ALLOWED_LOGIN.
export function allowed(env, who) {
  const list = (env.ALLOWED_LOGINS || env.ALLOWED_LOGIN || "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return !!who && list.includes(who.toLowerCase());
}
// This login's state in ALLOWED_TEAM: "active", "pending" (invited, not accepted) or "" (not in it / unknown).
// Asked with the person's own token; any failure means "".
export async function teamState(env, at, who, get = fetch) {
  const [org, team] = (env.ALLOWED_TEAM || "").trim().split("/");
  if (!org || !team || !who) return "";
  const path = [org, "teams", team, "memberships", who].map(encodeURIComponent).join("/");
  try {
    const r = await get("https://api.github.com/orgs/" + path, { headers: { authorization: "Bearer " + at, accept: "application/vnd.github+json", "user-agent": "tandem-auth" } });
    return r.ok ? String((await r.json()).state || "") : "";
  } catch (e) { return ""; }
}
export const teamMember = async (env, at, who, get = fetch) => (await teamState(env, at, who, get)) === "active";
async function login(at) {
  const r = await fetch("https://api.github.com/user", { headers: { authorization: "Bearer " + at, "user-agent": "tandem-auth" } });
  return r.ok ? (await r.json()).login : "";
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const app = new URL(env.APP_URL);
    const cors = { "access-control-allow-origin": app.origin, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type" };

    if (url.pathname === "/login") {
      const state = crypto.randomUUID();
      const gh = new URL("https://github.com/login/oauth/authorize");
      gh.searchParams.set("client_id", env.GH_CLIENT_ID);
      gh.searchParams.set("redirect_uri", url.origin + "/callback");
      gh.searchParams.set("state", state);
      return new Response(null, { status: 302, headers: { location: gh, "set-cookie": `st=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600` } });
    }

    if (url.pathname === "/callback") {
      const back = (frag) => new Response(null, { status: 302, headers: { location: env.APP_URL + "#" + frag, "set-cookie": "st=; Path=/; Max-Age=0" } });
      const cookie = (req.headers.get("cookie") || "").match(/(?:^|;\s*)st=([^;]+)/);
      if (!cookie || cookie[1] !== url.searchParams.get("state")) return back("error=" + encodeURIComponent("Sign-in expired, try again"));
      try {
        const t = await exchange(env, { code: url.searchParams.get("code") });
        const who = await login(t.access_token);
        if (!allowed(env, who)) {
          const st = await teamState(env, t.access_token, who);
          if (st === "pending") { const org = env.ALLOWED_TEAM.split("/")[0].trim(); return back(new URLSearchParams({ error: "You're invited to " + org + " but haven't accepted yet", invite: org }).toString()); }
          if (st !== "active") return back("error=" + encodeURIComponent("This board belongs to another account"));
        }
        return back(new URLSearchParams({ at: t.access_token, rt: t.refresh_token || "", exp: String(t.expires_in || 28800) }).toString());
      } catch (e) { return back("error=" + encodeURIComponent("Sign-in failed")); }
    }

    if (url.pathname === "/refresh") {
      if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
      if (req.method !== "POST" || req.headers.get("origin") !== app.origin) return json({ error: "forbidden" }, 403, cors);
      try {
        const { refresh_token } = await req.json();
        const t = await exchange(env, { grant_type: "refresh_token", refresh_token });
        // check again on every renewal, so removing someone from the list or the team ends their access within a day
        const who = await login(t.access_token);
        if (!allowed(env, who) && !(await teamMember(env, t.access_token, who))) return json({ error: "no longer allowed" }, 401, cors);
        return json({ access_token: t.access_token, refresh_token: t.refresh_token, expires_in: t.expires_in }, 200, cors);
      } catch (e) { return json({ error: "refresh failed" }, 401, cors); }
    }
    return new Response("Tandem sign-in helper", { status: 200 });
  },
};
