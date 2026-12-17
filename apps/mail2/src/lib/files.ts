/**
 * Files' list rules that need no server: how a folder is sorted, what a new
 * file is called when its name is taken, and where a selection may move to.
 */

export type FileSortKey = 'name' | 'modified' | 'size';
export interface FileSort {
	key: FileSortKey;
	descending: boolean;
}

interface Sortable {
	nodeType: string;
	name: string;
	modified: string | null;
	size: number | null;
}

const byName = (a: Sortable, b: Sortable) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base', numeric: true });

/**
 * Folders first whatever the order, as a file manager does. A folder has no
 * size of its own, so by size folders keep to their names; a tie falls back
 * to the name, A to Z.
 */
export function sortFiles<T extends Sortable>(nodes: T[], sort: FileSort): T[] {
	const sign = sort.descending ? -1 : 1;
	return [...nodes].sort((a, b) => {
		const folders = Number(b.nodeType === 'directory') - Number(a.nodeType === 'directory');
		if (folders) return folders;
		let order = 0;
		if (sort.key === 'modified') order = Date.parse(a.modified ?? '') - Date.parse(b.modified ?? '') || 0;
		else if (sort.key === 'size' && a.nodeType !== 'directory') order = (a.size ?? 0) - (b.size ?? 0);
		else if (sort.key === 'name') order = byName(a, b);
		return sign * order || byName(a, b);
	});
}

/** What a click on a column's heading makes the order: that column, or the same one turned round. */
export function nextSort(current: FileSort, key: FileSortKey): FileSort {
	if (current.key === key) return { key, descending: !current.descending };
	// The newest and the biggest are what one looks for first.
	return { key, descending: key !== 'name' };
}

export function readSort(raw: string | null): FileSort {
	try {
		const parsed = JSON.parse(raw ?? '') as Partial<FileSort>;
		if (parsed.key === 'name' || parsed.key === 'modified' || parsed.key === 'size') {
			return { key: parsed.key, descending: !!parsed.descending };
		}
	} catch {
		// Nothing kept, or something else: the default.
	}
	return { key: 'name', descending: false };
}

/**
 * A name not yet in `taken` (lower-cased names), which it is then added to:
 * "Report.pdf" becomes "Report (2).pdf". A folder's file names are unique
 * whatever their case, as WebDAV clients on Windows and macOS expect.
 */
export function unclaimed(name: string, taken: Set<string>): string {
	const dot = name.lastIndexOf('.');
	const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ''];
	let candidate = name;
	for (let n = 2; taken.has(candidate.toLowerCase()); n++) candidate = `${stem} (${n})${ext}`;
	taken.add(candidate.toLowerCase());
	return candidate;
}

/**
 * The folders a selection may move into: none inside one of its own folders
 * (a folder cannot hold itself), and not the one it is already in when it is
 * all from there. `folders` is in tree order, each with its depth.
 */
export function moveTargets<T extends { id: string; depth: number }>(
	folders: T[],
	moving: { id: string; parentId: string | null }[]
): T[] {
	const ids = new Set(moving.map((node) => node.id));
	const from = new Set(moving.map((node) => node.parentId));
	const out: T[] = [];
	let skipBelow: number | null = null;
	for (const folder of folders) {
		if (skipBelow !== null && folder.depth > skipBelow) continue;
		skipBelow = null;
		if (ids.has(folder.id)) {
			skipBelow = folder.depth;
			continue;
		}
		if (from.size === 1 && from.has(folder.id)) continue;
		out.push(folder);
	}
	return out;
}
