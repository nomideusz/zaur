/** The part of a remote query this needs (Kit's resource, without depending on it). */
interface Resource {
	readonly current: unknown;
	readonly loading: boolean;
	readonly error: unknown;
	refresh(): Promise<unknown>;
}

/**
 * Conversations kept at hand, so opening one shows it at once: the ones about
 * to be opened (the row under the pointer, the neighbours of the open one) and
 * the ones just read. Kit drops a query nobody holds, so holding is all it takes.
 *
 * A kept conversation can fall behind the mailbox. `expire` marks them all, and
 * the next `hold` fetches a marked one again behind what it already shows.
 */
export function warmThreads(load: (threadId: string, account?: string) => Resource, max = 24) {
	const held = new Map<string, { resource: Resource; stale: boolean }>();

	return {
		hold(threadId: string, account?: string) {
			const key = `${account ?? ''}/${threadId}`;
			const entry = held.get(key) ?? { resource: load(threadId, account), stale: false };
			// Put back last: the first in the map is the one longest untouched.
			held.delete(key);
			held.set(key, entry);
			if (held.size > max) held.delete(held.keys().next().value!);

			const { resource } = entry;
			// Reading a query is what starts it.
			void resource.current;
			// One fetched ahead that failed is tried again, not shown as an error.
			if ((entry.stale || resource.error) && !resource.loading) {
				entry.stale = false;
				// A failure is the resource's to tell.
				resource.refresh().catch(() => {});
			}
		},
		expire() {
			for (const entry of held.values()) entry.stale = true;
		}
	};
}
