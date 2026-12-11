---
name: deploy-memory-5000
description: Walk the user through deploying their own memory-5000 server on Cloudflare and connecting their AI clients to it. Use when the user wants to set up, install, deploy or self-host memory-5000 or a shared memory for their AI clients, or when the shared-memory skill finds no server yet.
---

<!--
SPDX-FileCopyrightText: 2026 Curtis Galloway
SPDX-License-Identifier: Apache-2.0
-->

# Deploy memory-5000

The repository README's "Deploy your own" section is the source of truth for the steps.
Read it from the checkout before you start and follow it, not this file, where the two
differ. This skill adds what an agent needs on top: who does each step, what to check
after it, and what never to touch.

## Before you start

Tell the user, in one message:

- **Time:** about 20 minutes, most of it in two browser sign-ins and one GitHub form.
- **They need:** a Cloudflare account on the Workers Paid plan (Artifacts requires it),
  a GitHub account, and Node.js 22 or newer.
- **Their first action:** run `npx wrangler login` and finish the browser sign-in.

Check the tools yourself: `node --version` (22 or newer) and `gh --version` (optional,
for the account ID). If the checkout is missing, clone it.

## Who does each step

| Step (README numbering) | Who | Check after it |
| --- | --- | --- |
| 1. Clone, `npm ci`, `wrangler login` | Agent runs the commands; the user finishes the browser sign-in | `npx wrangler whoami` shows their account |
| 2. Create the notes repo and KV namespace | Agent | Note the KV `id` it prints. Do not save or repeat the repo token it prints |
| 3. Find the Worker address | User reads their subdomain from the Cloudflare dashboard, or agent reads it from `wrangler whoami` output if shown | An address of the form `https://memory-5000.<subdomain>.workers.dev` |
| 4. Create the GitHub OAuth app | User, in the browser. Give them the exact Homepage URL and callback URL to paste | They tell you the Client ID. The secret stays with them |
| 5. Write `deploy/<name>.json` | Agent | No `REPLACE-WITH` left: `grep REPLACE deploy/<name>.json` prints nothing |
| 6. `npm run deploy -- <name>` | Agent | The command ends without an error and names the Worker |
| 7. `wrangler secret put GITHUB_CLIENT_SECRET` | **User**, in their own terminal | `npx wrangler secret list --config wrangler.<name>.jsonc` shows the name |
| 8. Unauthenticated POST to `/mcp` | Agent | HTTP 401. Anything else means stop and read the deploy output |

Do one step at a time and show the check's result before moving on.

## Never

- Never ask for, paste, echo or store the GitHub client secret or an Artifacts repo
  token. Step 7 is the user's to run, because the command reads the secret from their
  keyboard.
- Never commit anything under `deploy/` except `deploy/example.json`, or any
  `wrangler.<name>.jsonc`.
- Never write the server's address into a public repository or a shared plugin.

## After it is up

1. Connect each client the user names, using the README's "Connect your clients"
   section. Each one signs in through GitHub once.
2. Install this plugin on each client (README, "Teach the client to use it") so the
   `shared-memory` skill is there.
3. In a new session, call `memory_context`. An empty store answers with no notes; that
   is success.
4. Offer to save the user's first preference note, for example how they like answers,
   so every client starts from it.
