import { test } from 'node:test';
import assert from 'node:assert/strict';
import { warmThreads } from '../src/lib/mail/warm.ts';

function fake() {
	const loads: string[] = [];
	const made = new Map<string, { current: unknown; loading: boolean; error: unknown; refreshes: number; refresh(): Promise<void> }>();
	const warm = warmThreads((id, account) => {
		const key = `${account ?? ''}/${id}`;
		loads.push(key);
		const resource = {
			current: [] as unknown,
			loading: false,
			error: undefined as unknown,
			refreshes: 0,
			async refresh() {
				this.refreshes += 1;
			}
		};
		made.set(key, resource);
		return resource;
	}, 2);
	return { warm, loads, made };
}

test('a held conversation is loaded once, and again only after mail changed', () => {
	const { warm, loads, made } = fake();
	warm.hold('a');
	warm.hold('a');
	assert.deepEqual(loads, ['/a']);
	assert.equal(made.get('/a')!.refreshes, 0);
	warm.expire();
	warm.hold('a');
	warm.hold('a');
	assert.equal(made.get('/a')!.refreshes, 1);
});

test('one that failed is tried again; one on its way is left alone', () => {
	const { warm, made } = fake();
	warm.hold('a');
	const a = made.get('/a')!;
	a.error = new Error('offline');
	a.loading = true;
	warm.hold('a');
	assert.equal(a.refreshes, 0);
	a.loading = false;
	warm.hold('a');
	assert.equal(a.refreshes, 1);
});

test('the longest untouched is let go, and a shared mailbox keeps its own', () => {
	const { warm, loads } = fake();
	warm.hold('a');
	warm.hold('a', 'team');
	warm.hold('a');
	warm.hold('b');
	warm.hold('a');
	warm.hold('a', 'team');
	assert.deepEqual(loads, ['/a', 'team/a', '/b', 'team/a']);
});
