// SPDX-FileCopyrightText: 2026 Curtis Galloway
// SPDX-License-Identifier: Apache-2.0
//
// Run with `node --test "scripts/**/*.test.mjs"` (part of `npm test`).
import assert from "node:assert/strict";
import { test } from "node:test";
import { estimateBilled } from "./lib/billing.mjs";

const row = (eventType, count, extra = {}) => ({
	repo: "ns/memory",
	eventKind: "action",
	eventType,
	count,
	...extra,
});

test("counts token creation at five to one (#3)", () => {
	const estimate = estimateBilled([row("pull", 10), row("push", 5), row("read", 100), row("token_create", 5)]);
	assert.deepEqual(estimate["ns/memory"], { each: 15, reads: 100, tokens: 5, billed: 17 });
});

test("rounds a partial token or read unit up", () => {
	const estimate = estimateBilled([row("read", 1), row("token_create", 1)]);
	assert.equal(estimate["ns/memory"].billed, 2);
});

test("ignores rows that are not actions and event types it does not know", () => {
	const estimate = estimateBilled([row("pull", 3, { eventKind: "other" }), row("mystery", 7), row("fork", 1)]);
	assert.deepEqual(estimate["ns/memory"], { each: 1, reads: 0, tokens: 0, billed: 1 });
});

test("keeps repos apart", () => {
	const estimate = estimateBilled([row("pull", 1), row("pull", 2, { repo: "other/memory" })]);
	assert.equal(estimate["ns/memory"].billed, 1);
	assert.equal(estimate["other/memory"].billed, 2);
});
