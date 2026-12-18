import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
	createMeetingUrl,
	extractMeetingGroup,
	extractVideoLink,
	isMeetGroupId,
	findEventCall,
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

	it("takes Teams' and Webex's /meet/ links for theirs, not our rooms", () => {
		assert.equal(extractMeetingGroup('https://teams.microsoft.com/meet/2847261939?p=xYz123'), null);
		assert.equal(extractMeetingGroup('https://teams.live.com/meet/9876543210'), null);
		assert.equal(extractMeetingGroup('https://acme.webex.com/meet/jkowalski'), null);
		assert.equal(meetingJoinHref('https://teams.microsoft.com/meet/2847261939?p=xYz123'), null);
		// Ours still found beside one of theirs.
		assert.equal(extractMeetingGroup('https://mail.zaur.app/meet/zaur-room1 or https://teams.live.com/meet/98765'), 'zaur-room1');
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

	it("finds an event's call in its location, its conference link, then its description", () => {
		const token = 'AbC_d-0123456789xyzXYZ0123456789abcdEFGH';
		const poll = `https://mail.zaur.app/video/${token}`;
		assert.deepEqual(findEventCall({ location: 'https://mail.zaur.app/meet/zaur-room1' }), {
			href: '/meet/zaur-room1', text: 'https://mail.zaur.app/meet/zaur-room1', provider: null, inLocation: true
		});
		assert.deepEqual(findEventCall({ location: 'Café Rio', conference: poll }), { href: poll, text: poll, provider: null, inLocation: false });
		assert.equal(findEventCall({ conference: 'https://mail.zaur.app/meet/z288m7lfp8c1w935019aa' })?.href, '/meet/z288m7lfp8c1w935019aa');
		assert.deepEqual(findEventCall({ conference: 'https://call.example.com/r/abc' }), {
			href: 'https://call.example.com/r/abc', text: 'https://call.example.com/r/abc', provider: null, inLocation: false
		});
		// The location's call wins over the others.
		assert.equal(findEventCall({ location: 'https://mail.zaur.app/meet/zaur-room1', conference: poll })?.href, '/meet/zaur-room1');
		assert.equal(findEventCall({ conference: 'tel:+48123456789' }), null);
		assert.equal(findEventCall({ conference: 'javascript:alert(1)' }), null);
		assert.equal(findEventCall({ location: 'Studio A', conference: '', description: 'Bring the backlog.' }), null);
		assert.equal(findEventCall({}), null);
	});

	it("knows other apps' join links, as their invitations write them", () => {
		const cases: Array<[string, string, string]> = [
			['Zoom', 'https://us02web.zoom.us/j/81234567890?pwd=aBcD1234', 'https://us02web.zoom.us/j/81234567890?pwd=aBcD1234'],
			['Zoom', 'Join Zoom Meeting\nhttps://zoom.us/j/123456789.\nMeeting ID: 123 456 789', 'https://zoom.us/j/123456789'],
			['Zoom', 'https://acme.zoom.us/my/jan.kowalski', 'https://acme.zoom.us/my/jan.kowalski'],
			['Microsoft Teams',
				'Join the meeting now<https://teams.microsoft.com/l/meetup-join/19%3ameeting_NjQ%40thread.v2/0?context=%7b%22Tid%22%3a%22a1%22%7d>',
				'https://teams.microsoft.com/l/meetup-join/19%3ameeting_NjQ%40thread.v2/0?context=%7b%22Tid%22%3a%22a1%22%7d'],
			['Microsoft Teams', 'https://teams.microsoft.com/meet/2847261939?p=xYz123', 'https://teams.microsoft.com/meet/2847261939?p=xYz123'],
			['Microsoft Teams', 'https://teams.live.com/meet/9876543210', 'https://teams.live.com/meet/9876543210'],
			['Google Meet', 'Join with Google Meet: https://meet.google.com/abc-defg-hij', 'https://meet.google.com/abc-defg-hij'],
			['Webex', 'https://acme.webex.com/meet/jkowalski', 'https://acme.webex.com/meet/jkowalski'],
			['Webex', 'https://acme.webex.com/acme/j.php?MTID=m1234abcd', 'https://acme.webex.com/acme/j.php?MTID=m1234abcd'],
			['Jitsi Meet', '(https://meet.jit.si/SprintReview)', 'https://meet.jit.si/SprintReview'],
			['Whereby', 'https://whereby.com/acme-standup', 'https://whereby.com/acme-standup']
		];
		for (const [provider, location, href] of cases) {
			assert.deepEqual(findEventCall({ location }), { href, text: location.trim(), provider, inLocation: true }, location);
			assert.deepEqual(findEventCall({ description: location }), { href, text: href, provider, inLocation: false }, location);
		}
	});

	it('takes no web page for a call', () => {
		for (const text of [
			'https://zoom.us/pricing',
			'https://www.zoom.com/en/products/',
			'https://teams.microsoft.com/v2/',
			'https://meet.google.com/',
			'https://meet.google.com/landing',
			'https://www.webex.com/pricing',
			'https://meet.jit.si/',
			'http://zoom.us/j/123',
			'https://zoom.us.evil.example/j/123',
			'https://example.com/?u=https://zoom.us/j/123'
		]) {
			assert.equal(findEventCall({ location: text, description: text }), null, text);
		}
	});
});
