import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	createMeetingUrl,
	extractMeetingGroup,
	extractVideoLink,
	isMeetGroupId,
	meetingJoinHref,
	isMeetingUrl,
	meetingJoinPath,
	normalizeMeetBaseUrl
} from '../src/utils/meet.ts';

describe('meet helpers', () => {
	it('normalizes base URLs', () => {
		assert.equal(normalizeMeetBaseUrl('https://meet.zaur.app/'), 'https://meet.zaur.app');
		assert.equal(normalizeMeetBaseUrl('meet.zaur.app'), 'https://meet.zaur.app');
		assert.equal(normalizeMeetBaseUrl('  '), '');
		assert.equal(normalizeMeetBaseUrl('ftp://meet.zaur.app'), '');
	});

	it('accepts room ids and rejects path tricks', () => {
		assert.equal(isMeetGroupId('zaur-abc123def456'), true);
		assert.equal(isMeetGroupId('zaur-room1'), true);
		assert.equal(isMeetGroupId('a'), true);
		assert.equal(isMeetGroupId('../etc'), false);
		assert.equal(isMeetGroupId('a/b'), false);
		assert.equal(isMeetGroupId(''), false);
	});

	it('recognizes webmail join URLs and legacy Galene group URLs', () => {
		assert.equal(isMeetingUrl('https://webmail.zaur.app/meet/zaur-abc123def456'), true);
		assert.equal(isMeetingUrl('https://webmail.zaur.app/meet/zaur-abc123def456/'), true);
		assert.equal(isMeetingUrl('https://meet.zaur.app/group/zaur-abc123def456/'), true);
		assert.equal(isMeetingUrl('https://meet.zaur.app/group/zaur-abc123def456'), true);
		assert.equal(isMeetingUrl('https://meet.jit.si/zaur-abc123'), false);
		assert.equal(isMeetingUrl('https://meet.zaur.app/'), false);
		assert.equal(isMeetingUrl('Studio A'), false);
	});

	it('extracts a group id from plain location text', () => {
		assert.equal(
			extractMeetingGroup('https://webmail.zaur.app/meet/zaur-room1'),
			'zaur-room1'
		);
		assert.equal(
			extractMeetingGroup('Join at https://webmail.zaur.app/meet/zaur-room1 please'),
			'zaur-room1'
		);
		assert.equal(extractMeetingGroup('https://meet.zaur.app/group/zaur-room1/'), 'zaur-room1');
		assert.equal(extractMeetingGroup('Studio A'), null);
	});

	it('creates a same-origin join URL', () => {
		const url = createMeetingUrl('https://webmail.zaur.app/');
		assert.match(url, /^https:\/\/webmail\.zaur\.app\/meet\/zaur-[a-z0-9]{12}$/);
		assert.equal(isMeetingUrl(url), true);
		const group = extractMeetingGroup(url);
		assert.ok(group);
		assert.equal(meetingJoinPath(group), `/meet/${group}`);
	});

	it("finds Stalwart's booking and poll /video/ links", () => {
		const token = 'AbC_d-0123456789xyzXYZ0123456789abcdEFGH';
		const link = `https://mail.zaur.app/video/${token}`;
		assert.equal(extractVideoLink(link), link);
		assert.equal(extractVideoLink(` ${link} `), link);
		assert.equal(extractVideoLink(`Call: ${link}, see you`), link);
		assert.equal(extractVideoLink('https://mail.zaur.app/video/short'), null);
		assert.equal(extractVideoLink('https://example.com/video/cats-and-dogs'), null);
		assert.equal(extractVideoLink(`https://mail.zaur.app/videos/${token}`), null);
		assert.equal(extractVideoLink(`javascript:alert(1)//x/video/${token}`), null);
		assert.equal(extractVideoLink('Studio A'), null);
		assert.equal(extractVideoLink(undefined), null);
		// Not a room of ours: Join goes to the link, not to /meet/.
		assert.equal(extractMeetingGroup(link), null);
	});

	it('joins a Meet link in Meet and a /video/ link as it is', () => {
		const token = 'AbC_d-0123456789xyzXYZ0123456789abcdEFGH';
		assert.equal(meetingJoinHref('https://mail.zaur.app/meet/z288m7lfp8c1w935019aa'), '/meet/z288m7lfp8c1w935019aa');
		assert.equal(meetingJoinHref(`https://mail.zaur.app/video/${token}`), `https://mail.zaur.app/video/${token}`);
		assert.equal(meetingJoinHref('Studio A'), null);
		assert.equal(meetingJoinHref(''), null);
	});

	it("falls back on the event's conference link when the location has no call", () => {
		const token = 'AbC_d-0123456789xyzXYZ0123456789abcdEFGH';
		const poll = `https://mail.zaur.app/video/${token}`;
		assert.equal(meetingJoinHref('Café Rio', poll), poll);
		assert.equal(meetingJoinHref(undefined, 'https://mail.zaur.app/meet/z288m7lfp8c1w935019aa'), '/meet/z288m7lfp8c1w935019aa');
		assert.equal(meetingJoinHref(undefined, 'https://call.example.com/r/abc'), 'https://call.example.com/r/abc');
		// The location's own call wins.
		assert.equal(meetingJoinHref('https://mail.zaur.app/meet/zaur-room1', poll), '/meet/zaur-room1');
		assert.equal(meetingJoinHref(undefined, 'tel:+48123456789'), null);
		assert.equal(meetingJoinHref(undefined, 'javascript:alert(1)'), null);
		assert.equal(meetingJoinHref('Studio A', ''), null);
	});
});
