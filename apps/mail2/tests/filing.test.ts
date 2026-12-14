import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filingTargets } from '../src/lib/mail/folders.ts';
import type { MailboxDTO } from '../src/lib/mail/types.ts';

const box = (kind: string, name = kind) => ({ id: name, name, kind, unread: 0, parentId: null, depth: 0 }) as unknown as MailboxDTO;
const boxes = [box('inbox'), box('archive'), box('junk'), box('trash'), box('sent'), box('folder', 'Work')];

test('archive and spam have controls of their own; the rest are the Move to list', () => {
	const { archive, spam, junk, folders } = filingTargets(boxes, boxes[0]!);
	assert.equal(archive?.id, 'archive');
	assert.equal(spam?.id, 'junk');
	assert.equal(junk, false);
	assert.ok(folders.some((f) => f.id === 'Work'));
	assert.ok(!folders.some((f) => ['inbox', 'archive', 'junk', 'trash', 'sent'].includes(f.id)));
});

test('in Junk the spam control goes back to the inbox, and Archive offers no Archive', () => {
	assert.equal(filingTargets(boxes, boxes[2]!).spam?.id, 'inbox');
	assert.equal(filingTargets(boxes, boxes[1]!).archive, undefined);
});
