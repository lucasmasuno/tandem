# Tandem

A small task board shared by me, Claude and Gemini. This repo is only the web app (GitHub Pages);
the tasks live in a private repo and are read and written with the signed-in user's GitHub token.

- `index.html` — the app. Sign in with GitHub; only the owner's account is let in.
- `auth/` — a tiny Cloudflare Worker that swaps GitHub's sign-in code for a token (the step that needs
  the GitHub App's client secret, which is a Worker secret and never in this repo).

No data, tokens or secrets are stored here.
