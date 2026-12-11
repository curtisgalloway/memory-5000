---
name: shared-memory
description: Use the shared memory server (memory-5000) whose tools are named memory_*. Applies only when memory_* tools are available, loaded or deferred. Load it at the start of such a session, and when the user says "remember", "save this", "what do you know about me", or asks about a preference, rule or past decision.
---

<!--
SPDX-FileCopyrightText: 2026 Curtis Galloway
SPDX-License-Identifier: Apache-2.0
-->

# Shared memory: one memory for every client

[memory-5000](https://github.com/curtisgalloway/memory-5000) is a remote MCP server that
keeps the user's memory as Markdown notes in a git repository. claude.ai, Claude Code,
Codex and any other MCP client read and write the same notes, so a rule the user gives
one client reaches all of them.

It is separate from any memory built into the client. A note in Claude Code auto-memory,
a Projects memory folder or ChatGPT memory is invisible to every other client. A note in
memory-5000 is visible to all of them.

## Requirements

The memory-5000 server, added as a connector (claude.ai) or an MCP server (Claude Code,
Codex). Its tools are `memory_context`, `memory_search`, `memory_read`, `memory_write`,
`memory_list`, `memory_history` and `memory_delete`. Some clients prefix them, for example
`mcp__memory-<id>__memory_context`. The repository's README covers setup. This plugin carries only this skill, not the
server's address: each deployment has its own.

If no `memory_*` tools are available, even after searching deferred tools, this skill does
not apply. Say nothing about it and let the client use its own memory as usual.

## At the start of a session

1. If the `memory_*` tools are deferred, load them (in Claude Code, `ToolSearch` with
   `select:` and the tool names).
2. Call `memory_context` once, before the first reply, in every session. A short task
   is no exception: "fix the broken server" needs to know which server and how the user
   wants it handled.
3. Read what it returns. `notes` holds the `profile/` (who the user is) and `preferences/`
   (how they want work done) notes that fit under the answer's size cap, in full. It is
   not always all of them:
   - `not_included` names pinned notes that did not fit. Read with `memory_read` each one
     whose title bears on the task.
   - `not_included_more` counts further pinned notes that are not even named. When it is
     present, run `memory_list` on `profile/` and `preferences/` to see them all.
   - `catalog` lists every other note, or `folders` gives counts by folder when the list
     does not fit; use `memory_search` from there.
4. Follow the `preferences/` notes as the user's standing instructions. Where the user's
   message in this session differs, the message wins.

## Finding something

- `memory_search` with plain words. Read a hit in full with `memory_read` before relying
  on it.
- `memory_list` to browse a folder.
- A note records what was true when it was written. If it names a file, command or
  setting, check that it still exists before you recommend it.

## Saving something

Save a lasting fact the user stated: a preference, a rule, a decision and its reason, a
pointer to a resource. Do not save guesses, small talk, task progress, or anything a
repository already records.

1. `memory_search` first. If a note covers the subject, `memory_read` it and update that
   note. Do not add a second note on the same subject.
2. `memory_write` with the `version` you read as `base_version`. A stale write is refused;
   read again and merge.
3. Put rules about how to work in `preferences/`, facts about the user in `profile/`, and
   everything else in a folder named for its subject.
4. Tell the user in one line what you saved and where.

Never save a secret. The server refuses text that looks like a credential.

## Which memory to use

| What it is | Where it goes |
| --- | --- |
| A preference or rule the user wants everywhere | memory-5000 `preferences/` |
| A fact about the user | memory-5000 `profile/` |
| A note that only helps future sessions in one repo | that client's own memory (for example Claude Code auto-memory) |
| Anything a repo, issue tracker or git history holds | leave it there |
