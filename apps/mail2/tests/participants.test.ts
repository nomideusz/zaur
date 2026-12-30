import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOrganizer } from '../src/lib/calendar/participants';

test('isOrganizer: the roles map, as Stalwart before 1.4 sends it', () => {
	assert.equal(isOrganizer({ roles: { owner: true, attendee: true } }), true);
	assert.equal(isOrganizer({ roles: { chair: true } }), true);
	assert.equal(isOrganizer({ roles: { attendee: true } }), false);
	assert.equal(isOrganizer({ roles: { owner: false } }), false);
});

test('isOrganizer: isOwner and one role, as Stalwart 1.4 sends them', () => {
	assert.equal(isOrganizer({ isOwner: true }), true);
	assert.equal(isOrganizer({ isOwner: true, role: 'required', roles: { attendee: true } }), true);
	assert.equal(isOrganizer({ role: 'chair' }), true);
	assert.equal(isOrganizer({ isOwner: false, role: 'required' }), false);
	assert.equal(isOrganizer({ role: 'optional', roles: { attendee: true } }), false);
	assert.equal(isOrganizer({}), false);
});
