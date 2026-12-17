import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JMAPClient } from '@zaur/mail-core';

const URN = 'urn:ietf:params:jmap:filenode';

/** A client whose session offers files, answering every request with `answer` and keeping what it was asked. */
function client(answer: unknown[], atType = false) {
	const sent: unknown[][] = [];
	const it = Object.create(JMAPClient.prototype) as JMAPClient;
	// The private fields a connected client would have set, and a stand-in for the network.
	const inside = it as unknown as Record<string, unknown>;
	inside.accountId = 'me';
	inside.session = {
		capabilities: { [URN]: {} },
		primaryAccounts: { [URN]: 'me' },
		accounts: { me: { accountCapabilities: { [URN]: atType ? { supportedNodeTypes: ['Directory', 'File'] } : {} } } }
	};
	inside.request = async (calls: unknown[][]) => {
		sent.push(...calls);
		return { methodResponses: [answer] };
	};
	return { it, sent };
}

test('several moves and deletes go in one FileNode/set', async () => {
	const { it, sent } = client(['FileNode/set', { updated: { a: null, b: null }, destroyed: ['c'] }, 'fnb']);
	const result = await it.setFileNodes({ update: { a: { parentId: 'f' }, b: { parentId: 'f' } }, destroy: ['c'], onDestroyRemoveChildren: true });
	assert.deepEqual(result, { notUpdated: {}, notDestroyed: {} });
	assert.equal(sent.length, 1);
	const [name, args] = sent[0] as [string, Record<string, unknown>];
	assert.equal(name, 'FileNode/set');
	assert.deepEqual(args, {
		accountId: 'me',
		update: { a: { parentId: 'f' }, b: { parentId: 'f' } },
		destroy: ['c'],
		onDestroyRemoveChildren: true
	});
});

test('what the server refuses comes back by id, and one already gone is not refused', async () => {
	const { it } = client([
		'FileNode/set',
		{
			notUpdated: { a: { type: 'invalidProperties', description: 'A folder cannot go inside itself' } },
			notDestroyed: { b: { type: 'notFound' }, c: { type: 'forbidden' } }
		},
		'fnb'
	]);
	const result = await it.setFileNodes({ update: { a: { parentId: 'a' } }, destroy: ['b', 'c'] });
	assert.deepEqual(result, {
		notUpdated: { a: 'A folder cannot go inside itself' },
		notDestroyed: { c: 'forbidden' }
	});
});

test('a failure of the whole call throws, and nothing asked sends nothing', async () => {
	const { it } = client(['error', { type: 'accountReadOnly' }, 'fnb']);
	await assert.rejects(it.setFileNodes({ destroy: ['x'] }), /accountReadOnly/);
	const quiet = client(['FileNode/set', {}, 'fnb']);
	assert.deepEqual(await quiet.it.setFileNodes({}), { notUpdated: {}, notDestroyed: {} });
	assert.equal(quiet.sent.length, 0);
});
