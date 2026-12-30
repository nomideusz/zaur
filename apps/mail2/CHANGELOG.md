# Changelog

Each version's section becomes its GitHub release. See "Releases" in the README.

## 2.10.1

- Schedule send works on accounts that have no Scheduled folder, as new Stalwart accounts don't. The first scheduled message creates it. A folder of your own called Scheduled is left as it is.

## 2.10.0

- Focus opens a conversation on its own in the centre, with the rest of Mail dimmed behind it. Use the Focus button beside the subject; Escape or a click outside goes back. Phones already show a conversation this way.
- An event shows who organises it again on Stalwart 1.4, which marks the organiser differently. Earlier versions work as before.

## 2.9.0

- New messages open in the centre. Replies and forwards sit beside the original when there’s room. Subject has its own labelled field below the recipients.
- Tab accepts a recipient and moves to the next field. Cancelling the empty-subject warning takes you back to Subject. The New message button stays available on tablets and with the sidebar closed.
- The checkbox above the list selects all loaded conversations. Its menu selects groups such as unread or flagged mail. Ctrl+A or ⌘A works when the list has focus.
- Bulk actions share a compact toolbar, along the bottom on touchscreens. Open More actions for Flag, Important and Spam. Selecting mail in Trash keeps the rows in place and shows a reminder that deletion is permanent.

## 2.8.5

- An event with a Zoom, Microsoft Teams, Google Meet, Webex, Jitsi or Whereby link gets the Video call card with Join, in the event and in the line at the foot of Calendar, whether the link is in the location or only in the notes, as Teams and Google invitations put it. The card names the app, and a room typed as the place still shows under Where
- A Teams or Webex link with `/meet/` in it no longer gets a Join that opens a Zaur Meet room of the same name

## 2.8.4

- An event booked through a booking page or settled by a poll on Zaur's server shows its video call with a Join button, in the event and in the line at the foot of Calendar, as a call made in Mail does. A booking's link had shown as plain text, and a poll's not at all
- So does an invitation from another calendar app that carries its call apart from the place (a conference link), and the place still shows under Where

## 2.8.3

- A big upload to Files no longer fails file after file once the server's hourly allowance is used (1 GB or 1000 files an hour on mail.zaur.app). It waits, says when it carries on, and does by itself, with the count where it was. Compose's attachments say why too, rather than "Upload failed"

## 2.8.2

- Uploads to Files carry on when you leave Files, and the count goes on where it was rather than starting again. Leaving while they run asks first, the foot of the left column shows how far they have got, and closing the tab asks too
- A file whose name is already in the folder asks before anything happens: Replace it (the same file, so where it is and who it is shared with stay), keep both, or cancel. Stop leaves the rest of a batch unsent

## 2.8.1

- The space left in your account shows for every account on Zaur's server. Stalwart only reports the quota when asked together with the mail and files it counts, so 2.8.0's meter, and the storage line in Settings and at the foot of Mail, stayed empty there

## 2.8.0

- The space left in your account is always in view, at the foot of the left column in every section and in a phone's menu: how much is free, with a bar that turns amber when it runs low and red when it is full. Mail and Files share it, and it moves as soon as you upload or delete
- Files does several at once. Tick files and folders with the box over their icon (Shift for a range, Select on a phone, Ctrl/⌘ A for all), then download them as one .zip, move them to a folder, or delete them together. Esc lets go and Delete deletes
- Drag a file or folder, or everything ticked, onto a folder, onto a step of the path above the list, or onto a folder in the left column to move it there
- A folder downloads whole as a .zip, from Download in its heading
- Sort Files by name, date or size from the column headings; the order is remembered on that device
- Uploading a file whose name is already in the folder keeps both: the new one is named “report (2).pdf”, and Files says so

## 2.7.1

- Password & sign-in, App passwords and Devices load again in Settings. They had failed with “Could not load…” since the SvelteKit update of 11 December, for accounts signed in through Stalwart on a server with passkeys

## 2.7.0

- On a phone nothing is docked along the bottom any more: the list and the message run to the edge of the screen. Mail, Contacts, Calendar, Files, Settings and the account are in the drawer behind the first button, which is the same in every section and also holds that section's own places
- Reading on a phone has one bar, with Back, Archive, Delete and a menu for the rest. It slides away as you read down and comes back when you scroll up, or when a new reply arrives
- On a phone Reply and Forward are at the end of the message, and Reply all joins them when it would reach someone else

## 2.6.1

- Messages open smoothly: no grey placeholder and no jump once the mail has loaded. Who it is from, the subject and the buttons are there at once, and the text fades in at its final size without waiting for its images. A slow one shows a thin moving line under the subject
- The messages next to the open one, and the one you point at, are loaded ahead, and the ones you just read are kept, so going from one to the next takes a moment
- Reply, Reply all and Forward can be pressed while a message is still loading
- A conversation that fails to refresh stays on screen instead of giving way to an error

## 2.6.0

- A new look: light graphite panels split by thin seams, with colour kept for state (Important, Flagged, categories). Mail, Contacts, Calendar, Files and Settings share one frame, with each section's places on the left and its New button at the head of the list
- The list is denser, and one menu at its head filters a folder: All, Unseen, Important, Flagged, Attachments (new), and the categories the folder holds
- Select several conversations with their boxes, Shift for a range, or Select on a phone. Archive, read, flag, important, move and spam act on all of them from one bar that stays put while you scroll. The same tools sit above an open letter, not inside it
- The letter is held to a readable column, and HTML mail follows the dark theme where its design allows
- Compose: the subject goes in the window's title bar, Focus replaces Maximize, and formatting is a row of its own behind Aa. Tab runs To, Subject, message, then Send. Send asks before going without a subject or a mentioned attachment. The signature is not spell-checked
- Files takes uploads up to 512 MB, and shows how far an upload has got, then that it is being saved. The image's `BODY_SIZE_LIMIT` is 512M; the server's own upload limit still applies
- Video and audio attachments stream: they start playing before they have arrived and seek straight to a point. Needs Stalwart 1.2.2 or later; older servers send the whole file first
- Files updates live, and a new reply to the open conversation is announced with a pill that loads it when asked
- Notifications for mail that arrived while Mail was restarting are no longer lost. Only the last 24 hours are announced
- Links to the mail server's booking, poll, invitation-reply and video-join pages (Stalwart 1.3) open those pages, not Mail, when both share a host
- SvelteKit 3.5.2 and DOMPurify 3.5.1, for their security fixes

## 2.5.0

- Rules and the auto-reply no longer switch each other off. On Stalwart 1.2 they were separate scripts and only one could run, so turning the auto-reply on stopped your rules, and saving rules turned the auto-reply off. Rules are now kept as the mail server's own mail rules, next to the auto-reply. Needs Stalwart 1.2 or later
- Existing rules move over by themselves the first time you open Rules or change the auto-reply. The old script is kept on the server, switched off. The auto-reply stays as it is shown
- Rules made in Stalwart's web admin or in Outlook are listed and left as they are when you save here
- An unfinished rule has to be finished or removed before saving: the server only keeps rules that can run

## 2.4.0

- When Mail is served on the mail server's own origin (as on `mail.zaur.app`), passkeys work on Mail's own pages: "Sign in with a passkey" asks for one right on the sign-in page, the address field offers your passkeys in its autofill, and Password & sign-in adds a passkey itself (your password, then your device's prompt). Elsewhere it still goes through the mail server's pages
- A passkey that is no longer on any account says so, and supporting browsers stop offering it

## 2.3.1

- A browser that turns notifications on again (say on a new host for Mail) replaces its earlier subscription instead of being notified twice. Its muted accounts carry over
- With `CANONICAL_ORIGIN` set, Android WebViews are not redirected, so installed builds of the Android shell keep working on the old host

## 2.3.0

- Mail can share a host with Stalwart (as on `mail.zaur.app`). Its own paths that clashed with Stalwart's moved: sign-in is `/signin`, and the app's endpoints are under `/z/` (`/login`, `/api/…` and `/auth/claim|return` before). The old paths still work on a host of Mail's own
- Passkey sign-in now comes back to `https://<host>/z/oauth/callback`: add it as a redirect URI of Mail's OAuth client before updating. Password sign-in is unchanged
- New optional `CANONICAL_ORIGIN` (page loads on any other host go there) and `OIDC_ISSUER` (where other apps sign in through Mail; `/oidc/*` elsewhere goes there). Unset, nothing changes

## 2.2.0

- Sign in with a passkey, on Stalwart 1.1 and later. The button sends you to the mail server's own sign-in page, where the passkey is asked for, and back signed in. Add the host Mail runs on as a redirect URI of its OAuth client (`https://<host>/api/auth/oauth/callback`)
- Password & sign-in lists your passkeys and removes them, and links to the mail server's account page to add one

## 2.1.2

- App passwords and API keys can be created again on Stalwart 1.0.3, which refused them with "You are not authorized to grant permissions". A new one gets what your sign-in holds (mail, contacts, calendars and files), and cannot change your password or manage credentials. Existing ones keep working

## 2.1.1

- Works with Stalwart 1.0.3, which removed the First-party setting from OAuth clients and holds tokens to the scopes they ask for. Mail now also asks for files and security, so Files and the security settings keep working
- On Stalwart 1.0.3, list mail, contacts, calendars, files and security on Mail's OAuth client before updating, or sign-in fails with `invalid_scope`. Sessions from before Stalwart 1.0.3 sign in again once

## 2.1.0

- Works with Stalwart 1.0 as well as 0.16. Stalwart 1.0 refuses unregistered OAuth clients, so register Mail's before moving (README)
- A session the server no longer accepts goes back to sign-in, instead of leaving the app on its loading placeholders
- New-mail notifications stop asking the server about an account it has refused, until that account signs in again

## 2.0.0

First numbered release of Mail 2, the client behind the JMAP Webmail template on Railway.

- Mail, contacts, calendar, files and server-side filter rules
- Sign-in for Stalwart (password or OAuth), Cyrus and Apache James (basic) and Fastmail (API token)
- Installs as a PWA, with drafts and an outbox that work offline, live updates over JMAP push and optional new-mail notifications
- `/health` reports the running version
