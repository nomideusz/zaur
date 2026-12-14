import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toggleSelection } from '../src/lib/mail/selection.ts';

const order = ['a', 'b', 'c', 'd', 'e'];

test('a range follows list order and preserves other ticks', () => {
	const current = new Set(['e', 'a']);
	const next = toggleSelection(current, order, 'c', true);
	assert.deepEqual([...next], ['e', 'a', 'b', 'c']);
	assert.deepEqual([...current], ['e', 'a']);
});

test('a backwards range leaves its endpoint as the next anchor', () => {
	const selected = toggleSelection(new Set(['e']), order, 'c', true);
	assert.deepEqual([...selected], ['e', 'd', 'c']);
	assert.deepEqual([...toggleSelection(selected, order, 'a', true)], ['e', 'd', 'c', 'b', 'a']);
});

test('a missing anchor and a plain click only toggle the target', () => {
	assert.deepEqual([...toggleSelection(new Set(), order, 'c', true)], ['c']);
	assert.deepEqual([...toggleSelection(new Set(['gone']), order, 'c', true)], ['gone', 'c']);
	assert.equal(toggleSelection(new Set(['c']), order, 'c', false).size, 0);
});
