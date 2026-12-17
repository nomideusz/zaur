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

test('the quota is asked for with what counts against it, as Stalwart lists it only then', async () => {
	const it = Object.create(JMAPClient.prototype) as JMAPClient;
	const inside = it as unknown as Record<string, unknown>;
	let using: string[] = [];
	inside.accountId = 'me';
	inside.session = {
		capabilities: {
			'urn:ietf:params:jmap:core': {},
			'urn:ietf:params:jmap:quota': {},
			'urn:ietf:params:jmap:mail': {},
			[URN]: {},
			'urn:ietf:params:jmap:contacts': {}
		}
	};
	inside.request = async (_calls: unknown[][], asked: string[]) => {
		using = asked;
		// Stalwart's rule: nothing for a request that uses only core and quota.
		const counted = asked.some((urn) => /jmap:(mail|sieve|filenode|calendars|contacts)$/.test(urn));
		const list = counted ? [{ id: '0', resourceType: 'octets', used: 1024, hardLimit: 26843545600, scope: 'account' }] : [];
		return { methodResponses: [['Quota/get', { list }, 'q']] };
	};
	assert.deepEqual(await it.getStorageQuota(), { used: 1024, limit: 26843545600 });
	// What the server offers, and nothing it does not (no Sieve, no calendars here).
	assert.deepEqual(using, [
		'urn:ietf:params:jmap:core',
		'urn:ietf:params:jmap:quota',
		'urn:ietf:params:jmap:mail',
		URN,
		'urn:ietf:params:jmap:contacts'
	]);
});
