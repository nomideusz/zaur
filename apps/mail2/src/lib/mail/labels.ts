import { CATEGORIES, CATEGORY_OTHER, categoryKeyword, categoryLabel } from '@zaur/mail-core';

/**
 * The list's filter: everything, only unseen, or one label. A label is a
 * keyword the message carries — your flag, the server's "important", or a
 * category (`cat.<id>`) — so it narrows the open folder rather than replacing it.
 */
export type ListFilter = 'all' | 'unseen' | 'attachment' | 'flagged' | 'important' | `cat:${string}`;

/** The labels a message can carry, in the order a row's chip ranks them. "Other" is nothing in particular. */
export const LABEL_FILTERS: ListFilter[] = [
	'important',
	'flagged',
	...CATEGORIES.filter((category) => category.id !== CATEGORY_OTHER).map(
		(category): ListFilter => `cat:${category.id}`
	)
];

/** Every way the list narrows, in the order it is offered: what you have not seen, what is marked, what it holds, what it is. */
export const LIST_FILTERS: ListFilter[] = ['unseen', 'important', 'flagged', 'attachment', ...LABEL_FILTERS.slice(2)];

/** How many messages of a folder each filter would show. */
export type FilterCounts = Record<string, number>;

/** The keyword a filter narrows to; none for All, Unseen and Attachments. */
export function filterKeyword(filter: ListFilter | undefined): string | undefined {
	if (filter === 'flagged') return '$flagged';
	if (filter === 'important') return '$important';
	if (filter?.startsWith('cat:')) return categoryKeyword(filter.slice(4));
	return undefined;
}

const NAMES: Record<string, string> = {
	all: 'All',
	unseen: 'Unseen',
	attachment: 'Attachments',
	flagged: 'Flagged',
	important: 'Important'
};

export function filterName(filter: ListFilter): string {
	return filter.startsWith('cat:') ? categoryLabel(filter.slice(4)) : (NAMES[filter] ?? filter);
}
