// SPDX-FileCopyrightText: 2026 Curtis Galloway
// SPDX-License-Identifier: Apache-2.0
//
// Shapes the answer of memory_context: the profile and preferences notes in
// full, then as much of a catalog of the other notes as the size cap allows.
// Pure; the store supplies the rows.

/**
 * The design caps the answer at "about 2,000 tokens". A token is roughly four
 * characters of English text, so the cap is 8,000 characters of the JSON answer.
 */
export const CONTEXT_CAP_CHARS = 8000;

/** Folders whose notes are returned in full. */
export const PINNED_FOLDERS = ["profile/", "preferences/"];

export interface PinnedNote {
	path: string;
	title: string;
	text: string;
}

export interface CatalogEntry {
	path: string;
	title: string;
	summary: string;
}

export interface ContextAnswer {
	/** Profile and preferences notes, in full. */
	notes: PinnedNote[];
	/** Profile and preferences notes left out to stay under the cap; read them with memory_read. */
	not_included?: { path: string; title: string }[];
	/** How many more left-out profile and preferences notes are not named in not_included. */
	not_included_more?: number;
	/** Every other note, when the list fits. */
	catalog?: CatalogEntry[];
	/** Note counts by folder, when the list of notes does not fit. */
	folders?: { folder: string; notes: number }[];
	total_notes: number;
	hint?: string;
}

export function isPinned(path: string): boolean {
	return PINNED_FOLDERS.some((folder) => path.startsWith(folder));
}

function countBy(others: CatalogEntry[], key: (path: string) => string) {
	const counts = new Map<string, number>();
	for (const note of others) {
		const folder = key(note.path);
		counts.set(folder, (counts.get(folder) ?? 0) + 1);
	}
	return [...counts.entries()]
		.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
		.map(([folder, notes]) => ({ folder, notes }));
}

const FOLDER_HINT =
	"Too many notes to list here. Use memory_search, or memory_list with a folder.";

const PINNED_HINT =
	"Some profile and preferences notes are left out. Find them with memory_list on the " +
	"profile/ or preferences/ folder, then read them with memory_read.";

/** A title longer than this is cut in a not_included entry, so one entry stays small. */
export const OMITTED_TITLE_CHARS = 120;

type Omitted = { path: string; title: string };

function describe(note: PinnedNote): Omitted {
	const title =
		note.title.length > OMITTED_TITLE_CHARS
			? `${note.title.slice(0, OMITTED_TITLE_CHARS - 1)}\u2026`
			: note.title;
	return { path: note.path, title };
}

export function buildContext(
	pinned: PinnedNote[],
	others: CatalogEntry[],
	cap: number = CONTEXT_CAP_CHARS,
): ContextAnswer {
	const total = pinned.length + others.length;
	const size = (answer: ContextAnswer) => JSON.stringify(answer).length;
	const slash = (path: string) => path.lastIndexOf("/");
	// Three forms of the catalog, richest first; the last is the smallest.
	const forms: Partial<ContextAnswer>[] = [
		{ catalog: others },
		{
			folders: countBy(others, (p) => (slash(p) < 0 ? "" : p.slice(0, slash(p)))),
			hint: FOLDER_HINT,
		},
		{
			folders: countBy(others, (p) => (slash(p) < 0 ? "" : p.slice(0, p.indexOf("/")))),
			hint: FOLDER_HINT,
		},
	];
	const smallest = forms[forms.length - 1];
	// Left-out pinned notes are named while they fit; the rest are only counted, and a
	// fixed hint says where to find them, so the answer stays bounded however many
	// pinned notes there are.
	const assemble = (
		notes: PinnedNote[],
		named: Omitted[],
		more: number,
		form: Partial<ContextAnswer>,
	): ContextAnswer => {
		const omitted = named.length + more > 0;
		const hint = [form.hint, omitted ? PINNED_HINT : undefined].filter(Boolean).join(" ");
		return {
			notes,
			...(named.length > 0 ? { not_included: named } : {}),
			...(more > 0 ? { not_included_more: more } : {}),
			...form,
			total_notes: total,
			...(hint ? { hint } : {}),
		};
	};

	// 1. Pinned notes go in whole, in path order, while the answer still fits with the
	// smallest catalog and the notes not yet placed counted (not named).
	const notes: PinnedNote[] = [];
	const left: PinnedNote[] = [];
	for (const [i, note] of pinned.entries()) {
		const unplaced = left.length + (pinned.length - i - 1);
		if (size(assemble([...notes, note], [], unplaced, smallest)) <= cap) {
			notes.push(note);
		} else {
			left.push(note);
		}
	}
	// 2. Name the left-out notes, in path order, while the answer fits; count the rest.
	const named: Omitted[] = [];
	for (const note of left) {
		const candidate = [...named, describe(note)];
		if (size(assemble(notes, candidate, left.length - candidate.length, smallest)) > cap) break;
		named.push(candidate[candidate.length - 1]);
	}
	const more = left.length - named.length;
	// 3. The richest catalog that still fits.
	for (const form of forms) {
		const answer = assemble(notes, named, more, form);
		if (size(answer) <= cap) return answer;
	}
	return assemble(notes, named, more, smallest);
}
