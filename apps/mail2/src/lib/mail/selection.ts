/** The last tick is the anchor. Ranges follow the display order, even across day headings. */
export function toggleSelection(current: Set<string>, order: string[], id: string, range: boolean) {
	const next = new Set(current);
	if (range && current.size) {
		const anchor = [...current].at(-1)!;
		const start = order.indexOf(anchor);
		const end = order.indexOf(id);
		if (start >= 0 && end >= 0 && start !== end) {
			const step = start < end ? 1 : -1;
			for (let i = start; i !== end; i += step) next.add(order[i]!);
			next.delete(id);
			next.add(id);
			return next;
		}
	}
	if (next.has(id)) next.delete(id);
	else next.add(id);
	return next;
}
