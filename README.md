# Tandem

A small task board shared by me, Claude and Gemini. This repo is only the web app (GitHub Pages);
the tasks live in a private repo and are read and written with the signed-in user's GitHub token.

- `index.html` — the app. Sign in with GitHub; only the owner's account is let in.
- `auth/` — a tiny Cloudflare Worker that swaps GitHub's sign-in code for a token (the step that needs
  the GitHub App's client secret, which is a Worker secret and never in this repo).

No data, tokens or secrets are stored here.

## Letting a second person in

Sign-in lets in the logins in `ALLOWED_LOGINS` plus active members of the GitHub team in `ALLOWED_TEAM`.

Team way (chosen), one-time setup:
1. Create a GitHub organization and a team in it (done: `hachi-org`, team `hachi`).
2. In the Tandem GitHub App's settings, add the organization permission Members: read, then install the app on
   the organization.
3. Set `ALLOWED_TEAM = "org/team-slug"` in `auth/wrangler.toml` (set to `hachi-org/hachi`) and deploy the Worker (`cd auth && npx wrangler deploy`).

Then adding a person = add them to the team, and give them write access to the private tasks repo (as a
collaborator, or move the repo into the org and give the team write access) so their token can read and write
the board. Anyone else sees "This board belongs to another account".

List way: add their login to `ALLOWED_LOGINS` and deploy the Worker.

Tests for the sign-in check: `node --test auth/worker.test.mjs`.
