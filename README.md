<!--
SPDX-FileCopyrightText: 2026 Curtis Galloway
SPDX-License-Identifier: Apache-2.0
-->

# memory-5000

One shared memory for claude.ai, Claude Code, ChatGPT and other MCP clients. Memories
are Markdown files in a git repository hosted on Cloudflare Artifacts. A Cloudflare
Worker serves them as a remote MCP server with GitHub sign-in. Every change is a git
commit that names the client that made it, and a small job can keep a full copy on a
machine you own.

It is built for one person: sign-in accepts exactly one GitHub account.

This project was called memory-mcp until December 2026. An existing deployment keeps
working after the rename: its Worker name and address come from `deploy/<name>.json`,
which the rename does not touch.

**Terms** (full list in [GLOSSARY.md](GLOSSARY.md)):

- **MCP server** — a service that offers tools to an AI client. *Remote* means it runs
  on the internet, so every client you use can reach the same one.
- **Worker** — a small program Cloudflare runs for each HTTP request.
- **Artifacts** — Cloudflare's hosted git repositories (open beta as of 2026-11).
- **KV namespace** — a small Cloudflare key-value store; this server keeps sign-in
  records in one.
- **OAuth app** (GitHub) — a registration that lets this server ask GitHub who is
  signing in.
- **Environment** — one deployed copy of the server, described by a values file
  `deploy/<name>.json`.

## What a client gets

Seven tools: `memory_context` (profile, preferences and a catalog, for the start of a
conversation), `memory_search`, `memory_read`, `memory_write`, `memory_list`,
`memory_history` and `memory_delete`. Writes are checked: a stale write is refused
rather than overwriting, a near-duplicate note is reported instead of created, and text
that looks like a credential is refused. [docs/design.md](docs/design.md) has the
details.

## What you need

- A Cloudflare account on the Workers Paid plan (Artifacts requires it). Normal
  personal use stays inside the included 10,000 Artifacts operations a month.
- A GitHub account, for sign-in.
- Node.js 22 or newer.

## Deploy your own

About 20 minutes. An agent with this repo's plugin installed can walk you through it:
the `deploy-memory-5000` skill (see "Teach the client to use it" below). The steps use
the environment name `production`; any name works.

1. Get the code and sign in to Cloudflare.

   ```bash
   git clone https://github.com/curtisgalloway/memory-5000.git
   cd memory-5000
   npm ci
   npx wrangler login
   ```

2. Create the notes repo and the KV namespace. The first command prints a repo token;
   you do not need it, so do not save it. The second prints the namespace `id` you need
   in step 5.

   ```bash
   npx wrangler artifacts repos create memory --namespace memory
   npx wrangler kv namespace create memory-5000-oauth
   ```

3. Find your Worker's address. It will be
   `https://memory-5000.<your-subdomain>.workers.dev`; your subdomain is shown in the
   Cloudflare dashboard under Workers & Pages.

4. Create a GitHub OAuth app at <https://github.com/settings/developers> ("New OAuth
   App"). Set **Homepage URL** to the Worker's address and **Authorization callback
   URL** to that address followed by `/callback`. Note the **Client ID**, then generate
   a **client secret** and keep it for step 7.

5. Write the values file. Copy the example, then replace the four `REPLACE-WITH-...`
   values in `deploy/production.json`: the address followed by `/mcp`, the KV namespace
   id, the OAuth app's client ID, and your numeric GitHub account ID. The last command
   prints that ID if you use the GitHub CLI. Files in `deploy/` stay out of git.

   ```bash
   cp deploy/example.json deploy/production.json
   gh api user --jq .id
   ```

6. Deploy. This checks the values, writes `wrangler.production.jsonc`, and uploads the
   Worker.

   ```bash
   npm run deploy -- production
   ```

7. Store the OAuth app's client secret. The command asks for it; paste the secret from
   step 4.

   ```bash
   npx wrangler secret put GITHUB_CLIENT_SECRET --config wrangler.production.jsonc
   ```

8. Check that the server is up and refuses strangers. Replace the address with yours;
   the expected answer is HTTP 401.

   ```bash
   curl -s -o /dev/null -w '%{http_code}\n' -X POST https://memory-5000.YOUR-SUBDOMAIN.workers.dev/mcp
   ```

## Connect your clients

The server's MCP address is your Worker's address followed by `/mcp`. Each client
registers itself and sends you through GitHub sign-in once.

- **claude.ai:** Settings → Connectors → add a custom connector with the MCP address.
- **Claude Code:**

  ```bash
  claude mcp add --transport http --scope user memory https://memory-5000.YOUR-SUBDOMAIN.workers.dev/mcp
  ```

- **ChatGPT:** at chatgpt.com/plugins, choose **+** → **Add custom MCP server**, paste
  the MCP address, pick OAuth, and choose **Create as a plugin**. The address stays in
  your account.
- **Other clients:** add the MCP address wherever the client accepts a remote MCP
  server that uses OAuth.

Every connected client can read every note, so connecting a client shares the store
with that client's vendor.

### Teach the client to use it

A connected client gets the tools and a short set of server instructions. The
[`plugin/`](plugin/) directory adds two skills. `deploy-memory-5000` walks through the steps above.
`shared-memory` teaches the full habits: call
`memory_context` first, search before writing, and where each kind of note goes. It
carries no server address, so connect the server as above as well. Add this repository
as a plugin marketplace, then install the `memory-5000` plugin:

- **claude.ai:** in the plugin settings, add a marketplace from GitHub with
  `curtisgalloway/memory-5000`, then install `memory-5000` from it.
- **Claude Code:**

  ```bash
  claude plugin marketplace add curtisgalloway/memory-5000
  claude plugin install memory-5000@memory-5000
  ```

- **ChatGPT desktop app and Codex:** they read the same marketplace file.

  ```bash
  codex plugin marketplace add curtisgalloway/memory-5000
  ```

  Restart the ChatGPT desktop app, then install `memory-5000` from the Plugins
  Directory. Skills from your own marketplace load in the desktop app and Codex; OpenAI
  does not say whether plain web chat loads them.

`plugin/.claude-plugin/plugin.json` is the Claude manifest and `plugin/plugin.json` is
the portable one that ChatGPT and Codex prefer. Keep them in step, and bump `version` in
both whenever a skill changes; clients reinstall a plugin only when its version changes.

### Make sure it is called first

Server instructions and skills ask the client to call `memory_context` before its first
reply, but a client can still skip it, for example when it has its own memory tools with
similar names. A line in the client's standing instructions is the strongest nudge:

> At the start of every conversation, before your first reply, call `memory_context`
> from memory-5000, even for a short task.

- **claude.ai:** Settings → Profile → personal preferences. This reaches chats,
  Projects and Claude Code on the web.
- **Claude Code:** your user `CLAUDE.md`.
- **ChatGPT:** custom instructions.

## Keep your own copy

[`archive/`](archive/) is a small job for a Linux machine you own. It fetches the notes
repo every 15 minutes with a read-only token and never rewrites what it already holds.
Its [README](archive/README.md) has the install steps.

You can also clone the notes repo and edit notes with ordinary git, using a write
token; the server notices the push and updates its search index.

## Operating it

Each script takes `--env <name>` (reads `deploy/<name>.json`) or `--url <address>`, and
signs in through your browser the first time.

| Command | What it does |
|---|---|
| `node scripts/live-checks.mjs --env staging` | Checks the write rules against a deployed server. It writes and deletes test notes, so it is meant for a test environment; any environment not named `staging` needs `--writes` |
| `node scripts/timing.mjs --env staging` | Times each tool over 50 calls; the same `--writes` rule applies to its write and delete timings |
| `node scripts/reindex.mjs --env production` | Brings the search index in line with the repo; `--full` rebuilds it |
| `node scripts/operations.mjs --env production --days 30` | Counts billed Artifacts operations |

A second values file, such as `deploy/staging.json` with its own Worker name, notes
repo, KV namespace and OAuth app, gives you a separate copy to test against.

## Develop

```bash
npm ci
npm run check
npm test
uv run --with pytest pytest archive
```

`npm run dev` starts the Worker locally. Tests run in Cloudflare's local simulator and
need no account.

## Documents

- [Design](docs/design.md) — requirements, architecture and the reasons behind them
- [Glossary](GLOSSARY.md) — terms from Cloudflare, MCP and OAuth in plain language
- [Archive job](archive/README.md)

## License

Apache 2.0; see [LICENSE](LICENSE).
