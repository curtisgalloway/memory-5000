// SPDX-FileCopyrightText: 2026 Curtis Galloway
// SPDX-License-Identifier: Apache-2.0
//
// Estimates billed Artifacts operations from analytics event rows. Pure, so
// operations.mjs prints with it and operations.test.mjs checks it.
//
// Artifacts docs, "Pricing": a pull, push, create, fork or delete is one
// operation each; content reads are billed at 100 to 1, and repo-token
// operations at 5 to 1. Only token creation is counted here: it is the one
// token event seen in the analytics ("token_create"). Add another token event
// only after seeing its real name in the data.

export const BILLED_ONE_EACH = new Set(["push", "pull", "create", "fork", "delete"]);
export const READS_PER_OPERATION = 100;
export const TOKEN_EVENTS = new Set(["token_create"]);
export const TOKENS_PER_OPERATION = 5;

/**
 * Sums `action` rows per repo. Each row is { repo, eventKind, eventType, count }.
 * Returns { [repo]: { each, reads, tokens, billed } }, where billed rounds each
 * weighted class up, as a partial unit is still billed.
 */
export function estimateBilled(rows) {
	const perRepo = {};
	for (const { repo, eventKind, eventType, count } of rows) {
		if (eventKind !== "action") continue;
		const counts = (perRepo[repo] ??= { each: 0, reads: 0, tokens: 0, billed: 0 });
		if (BILLED_ONE_EACH.has(eventType)) counts.each += count;
		else if (eventType === "read") counts.reads += count;
		else if (TOKEN_EVENTS.has(eventType)) counts.tokens += count;
	}
	for (const counts of Object.values(perRepo)) {
		counts.billed =
			counts.each +
			Math.ceil(counts.reads / READS_PER_OPERATION) +
			Math.ceil(counts.tokens / TOKENS_PER_OPERATION);
	}
	return perRepo;
}
