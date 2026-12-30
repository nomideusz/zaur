# Stalwart mail server (`mail.zaur.app`)

Stalwart runs as a **deployed binary**, not application source in this repo. This folder holds configuration, upgrade notes, and operational docs for the mail server that powers JMAP/IMAP/SMTP for Zaur accounts.

## What lives elsewhere

| Concern | Location |
|---------|----------|
| Webmail client | `apps/mail2` |
| Account registration | `apps/register` |
| Stalwart | MAM, Compose service `mail` in the `zaur-mail` project, image `stalwartlabs/stalwart` |

## Current production deployment

MAM has been the only live mail host since 2026-12-23. Caddy routes requests to
Stalwart and Mail2. Use `mail-ctl ps` on MAM. The container is `zaur-mail-mail`.
The Contabo, Dokploy and Traefik instructions below describe the previous deployment.
Do not run the old backup job or start the old server. That would start a second writer.

On 2026-12-24 the host rebooted with a changed instance ID. Cloud-init regenerated
the SSH host keys, so both off-host key holders refused to send the mail encryption
key. After verifying the new host identity, both holders were updated. The existing
VM now preserves its unique host keys across instance ID changes. Keep this setting
and those keys out of VM templates. On a future boot, check both key delivery timers
and `/healthz/ready` before troubleshooting individual accounts.

## Related URLs

- **JMAP API and webmail:** `https://mail.zaur.app`
- **Registration:** `https://register.zaur.app`
- **Old webmail host:** `https://webmail.zaur.app` redirects to mail.zaur.app. It stays the OIDC issuer for the suite's other apps.

## One host, split by path (Traefik)

Since 2026-11-12, `mail.zaur.app` is shared by Stalwart and Mail (mail2). In
contabo's `/etc/dokploy/traefik/dynamic/migrated.yml`, router
`mig-mail-admin-websecure` (priority 200) sends Stalwart its own paths:
`/jmap`, `/dav`, `/.well-known`, `/auth`, `/api`, `/scim`, `/login`, `/device`,
`/form`, `/mail`, `/account`, `/admin`, `/calendar/rsvp`, the health and
metrics paths, `/robots.txt`, everything under `/ui-`, and since v1.3.1 (2026-12-17)
the public pages `/book`, `/poll`, `/rsvp` and `/video`. It also sends all of
`autoconfig.` and `autodiscover.`. `mig-mail-webmail-websecure` (priority 100)
sends everything else to mail2. A new first path segment in a Stalwart release
needs adding there, and to the `STALWART` list in mail2's service worker
(`apps/mail2/src/service-worker/index.ts`), which otherwise answers navigations to
it with mail2. To undo the split, restore `/root/migrated.yml.pre-mail-split-2026-11-12`.
See the mail2 README, "One host with Stalwart".

(The old CapRover nginx redirect of `/` to webmail is gone.)

## Mail ports are IPv4 only

Since 2026-11-26 the compose publishes 25, 465, 587, 993 and 2465 as `0.0.0.0:<port>:<port>`.
Do not shorten these to `25:25`, and do not give `mail.zaur.app` an AAAA record.

The `mail` container is on Dokploy's overlay network, which is IPv4 only. A port published on
`[::]` is served by Docker's userland proxy, which re-sends the connection over IPv4 from the
`docker_gwbridge` gateway, so Stalwart saw every IPv6 client as `172.18.0.1`. Two things followed:

- Every message arriving over IPv6 (about 15% of inbound) failed SPF and reverse DNS, worth up to
  +3.0 on the spam score (`RDNS_NONE` 2.0, `SPF_FAIL` 1.0) against a Junk threshold of 5.0.
- `172.18.0.0/16` is on Stalwart's allow list (so Traefik's hairpin traffic is never banned), which
  meant no IPv6 client could be auto-banned for password guessing or port scanning.

With the ports on IPv4 only, an IPv6 connection is refused at once and the sender falls back to
the A record. To offer real IPv6 the container would need an IPv6-enabled bridge network next to
the overlay, which also moves outbound mail to IPv6. The compose from before the change is at
`/root/mail-compose-pre-v4only.yml` on contabo (mode 600).

The AAAA record for `mail.zaur.app` was removed the same day, so senders no longer try IPv6 first
and web traffic to that host (which reached Traefik through the same proxy) is IPv4 too.

`172.18.0.1` still appears in the log, and that is expected: it is now only an app on contabo
reaching the mail ports through the public address (authenticated submission on 587 with
`EHLO localhost`). On port 25 it should never appear again.

## Managing Stalwart config

Settings live in Stalwart's RocksDB, not in a config file (`/etc/stalwart/config.json` only points at the store). Manage them from the contabo host:

```bash
ADMIN=$(docker inspect mail --format '{{range .Config.Env}}{{println .}}{{end}}' | grep STALWART_RECOVERY_ADMIN | cut -d= -f2)
export STALWART_URL=http://127.0.0.1:8082 STALWART_USER=${ADMIN%%:*} STALWART_PASSWORD=${ADMIN#*:}
sudo -E /root/.cargo/bin/stalwart-cli describe            # list object types + schemas
sudo -E /root/.cargo/bin/stalwart-cli query NetworkListener
sudo -E /root/.cargo/bin/stalwart-cli snapshot <Object>   # dump as JSON plan (shows exact field shapes)
```

Notes: JMAP set fields are maps (`"bind": {"[::]:587": true}`); `Action/ReloadSettings` does **not** bind newly created listeners — `docker restart mail` for that; `QueuedMessage.nextRetry` is mutable, so a stuck queue entry can be force-retried with `update`.

### Upload limits

Files in mail2 and WebDAV take files up to 512 MiB (2026-12-10, from Stalwart's 50 MB and 25 MiB
defaults). Four settings and two things outside Stalwart make that limit, and they move together:

| Where | Setting | Value |
|-------|---------|-------|
| `Jmap` | `maxUploadSize` | 512 MiB, what mail2 reads from the session and shows |
| `Jmap` | `uploadQuota` | 25 GiB per account per `uploadTtl` (1 h, on the hour; refused uploads count too), the largest account quota, so one batch can fill an account. 1 GiB until 2026-12-17, when a 44-file batch to Files ran into it. `maxUploadCount` stays 1000 files an hour |
| `FileStorage` | `maxSize` | 512 MiB |
| `WebDav` | `maxRequestSize` | 512 MiB |
| mail2's image | `BODY_SIZE_LIMIT` | `512M`, in `apps/mail2/Dockerfile` |
| Traefik | `websecure` `readTimeout` | `10m` in `/etc/dokploy/traefik/traefik.yml`, from the 60 s default |

A change to the Stalwart ones does nothing until `Action/ReloadSettings`. Mail itself is not
affected: SMTP still stops at 100 MiB and an attachment at 50 MB.

### Push pacing

Stalwart paces the notifications it sends down an event stream: changes within
`Jmap.eventSourceThrottle` of the last notification are held and sent together.
The default is 1000 ms, which was the largest single delay between mail
arriving and the webmail showing it. It is **250 ms** here since 2026-12-11
(measured on the server: two changes 50 ms apart were announced 1003 ms apart
before, 252 ms after). Like the limits above it lives in the settings store
(`x:Jmap/set` on `singleton`, then a `ReloadSettings` action), not in the
compose file. `websocketThrottle` is left at its default: the webmail uses the
event stream.

### Incident 2026-07-11: port 587 dead

Two config objects had vanished from the settings DB (cause unknown, possibly the 2026-06-30 license-lapse recovery):

- the `submission` NetworkListener (587/STARTTLS) — docker still mapped the port, but nothing listened inside, so connections were accepted and immediately closed;
- the `report` MtaDeliverySchedule — every outbound DMARC/TLS report failed with `Queue strategy not found` and rescheduled forever.

Both were recreated with `stalwart-cli create` (listener mirrors the 465 one with `implicitTls: false`, called `tlsImplicit` before 1.0; schedule mirrors `dsn` with `queueId` = the `report` virtual queue), followed by a container restart. If other subsystems misbehave, suspect more missing objects and audit with `snapshot`.

## Version and upgrades

Production runs [Stalwart v1.4.0](https://github.com/stalwartlabs/stalwart/releases/tag/v1.4.0)
since 2026-12-30, rehearsed first on an offline copy of the store. The first start had
`STALWART_UPDATE_ROLE_PERMISSIONS=true`, which added the calendar link permissions to the default
roles; the second start ran without it. Caddy also sends `/calfeed/*` (published calendars) to Stalwart.

- **Going back to 1.3.2 needs more than the old image.** 1.3.2 cannot read roles that hold the new
  permissions, so everyone except the recovery admin gets a 500. While 1.4.0 still runs, remove
  `calendarLinkPublish` and the five `sysCalendarLink…` permissions from the User, Group and System
  Administrator roles, then swap the image. Mail is kept. Rehearsed both ways.
- 1.4.0 answers 400 to a proxied request whose `X-Forwarded-For` is a loopback address, so a check
  through Caddy with `--resolve …:127.0.0.1` fails while the server is fine. Use the public name.

Before that, v1.3.2 ran from 2026-12-24. The pre-upgrade backup passed its seven-file restore check.
Only the mail container was recreated, with the same ports, mounts and network.
The recovery image archive and Compose configuration were updated and restored for
verification. The spam filter's `updateRules` task added the Safe Links lookup and
updated the Spamhaus IP mapping. The existing rules and scores were preserved.
Both OAuth redirect checks, SMTP TLS on 25, 465, 587 and 2465, and IMAPS on 993 passed.

### Historical Contabo upgrades

Contabo ran Stalwart v1.3.1 (v1.0.2 on 2026-11-03, moved from v0.16.27; v1.0.3 on 2026-11-05;
v1.1.0 on 2026-11-11; v1.2.0 on 2026-11-24; v1.2.1 on 2026-11-26; v1.2.4 on 2026-12-11; v1.3.1 on
2026-12-17, skipping v1.3.0). The compose lives in Dokploy
(`mail`), on contabo at `/etc/dokploy/compose/compose-synthesize-primary-system-czuxfp/code/docker-compose.yml`.
The container must stay named `mail` on `dokploy-network`, because mail2, register and
the backup script all find it by that name.

| Volume | Mount | Holds |
|--------|-------|-------|
| `stalwart-v1-config` | `/etc/stalwart` | `config.json`, which only points at the store |
| `stalwart-v1-data` | `/var/lib/stalwart-v1` | RocksDB with all settings, accounts and mail |

v0.16 to v1 cannot upgrade in place. `stalwartlabs/stalwart-migrate` copies into a new empty store
and needs a v0.16.27 source. Migration tool 1.0.5 writes a v1.0.1 store, so v1.0.1 has to boot once
before v1.0.2. What the move changed:

- OAuth tokens are not migrated, so everyone signs in again. mail2 sends a rejected session to
  `/login`; IMAP, SMTP and app passwords carry on.
- Unregistered OAuth client ids are refused. `zaur-mail2-prod` is an `x:OAuthClient`. A new mail2
  hostname needs its redirect URI added there.
- New v1.0.2 permissions (`sysEncryption*`, `sysExternalPublicKey*`, `sysSmimeTrustAnchor*`,
  `taskExternalPublicKeyMaintenance`) were granted to the System Administrator role by hand.
- The search index is rebuilt from the copied mail on first boot with Meilisearch reachable.
- 3 `x:SpamTrainingSample` objects whose blobs were already missing were not copied.

v1.0.3 removed the `firstParty` field, which the release notes do not say. What that changed:

- An OAuth client with empty `scopes` may only ask for `openid` and `offline_access`, and anything
  else fails the whole sign-in with `invalid_scope`. `zaur-mail2-prod` now allows `mail`, `contacts`,
  `calendars`, `files` and `security`. A scope mail2 requests must be listed there first.
- Tokens are limited to what they requested: without `files` or `security`, Files and Settings →
  Security disappear from the session's capabilities.
- Such a token cannot grant `Inherit` or `Disable` credential permissions, which start from the whole
  account. On that refusal mail2 reads `GET /api/account` and creates the credential with `Replace`.
- Refresh tokens issued as first-party are refused and deleted, so those sessions sign in again once.
- `GET /api/auth/client?<authorize query>` runs the same checks as a sign-in without a password.
  Probe it with mail2's scopes after any upgrade.
- Default roles took the new permissions through one restart with
  `STALWART_UPDATE_ROLE_PERMISSIONS=true`, since removed from the compose.

The old `captain--stalwart-config` and `captain--stalwart-data` volumes are the v0.16 store as of
the cutover, and `/root/mail-upgrade/state` is the migration state. Mail received since then exists
only in v1, so going back means `stalwart-migrate rollback` into a new store, not just redeploying
the old compose. The one-shot `mail-upgrade-cleanup.timer` on contabo removes all of them on
2026-11-10, after checking that `mail` is healthy on the v1 volumes. To keep them longer:
`systemctl disable --now mail-upgrade-cleanup.timer`.

v1.1.0 added passkeys. The default roles took the new `sysPasskey*` permissions through one
restart with `STALWART_UPDATE_ROLE_PERMISSIONS=true`, since removed. The OAuth password sign-in, the
`/api/auth` request shapes and the OAuth client checks did not change, and the sign-in probe passed
for both mail2 hostnames. The cache swap types lost `Redis` (now `InMemory`) and the blob
`FileSystem` tier; production has swap `Disabled`, so nothing needed changing. Passkey sign-in on
Stalwart's own login page uses the public URL's host (`mail.zaur.app`) as the relying party ID.

The old v0.16 volumes and `/root/mail-upgrade` were removed by the cleanup timer on 2026-11-10.
The compose as it was before the v1.1.0 bump is saved on contabo at `/root/mail-compose-v1.0.3.yml`
(mode 600, holds the recovery admin password).

v1.2.0 added mail rules (`x:MailRule`), blocked and safe senders, calendar settings and the
Exchange protocols (off by default). What that changed:

- The auto-reply, the sender lists and the rules are compiled into one read-only Sieve script
  named `managed`, which Stalwart activates whenever one of them changes. Only one script runs, so
  mail2 2.5.0 keeps its rules as `x:MailRule` objects instead of its own `zaur-rules` script.
- The default roles hold the new `sysMailRule*`, `sysBlockedSender*`, `sysSafeSender*`,
  `sysCalendarSettings*` and `sysExchange*` permissions (checked 2026-11-26 with
  `stalwart-cli snapshot Role --allow-unresolved Tenant`), and `STALWART_UPDATE_ROLE_PERMISSIONS`
  is not in the compose.
- Turning Exchange on would add first path segments that the Traefik split above does not route.

v1.2.1 was a patch release with no upgrade steps: a new image tag and a recreate, healthy in
about 10 s. It was done from the contabo shell, not the Dokploy UI: the tag was changed in the
on-disk compose (which Dokploy generates from its stored copy, adding the `dokploy-network`
entry), the container recreated with `docker compose -p <project> up -d mail`, and the same tag
then written into Dokploy's stored copy (`compose."composeFile"` in `dokploy-postgres`) so a later
deploy from the UI does not go back to v1.2.0. The compose as it was before is saved at
`/root/mail-compose-v1.2.0.yml` (mode 600).

v1.2.4 came straight from v1.2.1, skipping v1.2.2 and v1.2.3, the same way from the contabo shell,
with the store copied first: `docker stop mail`, `cp -a --reflink=auto` of both volumes to
`/root/mail-backup-pre-v1.2.4` (12 GB, instant on XFS), then the recreate, healthy in about 15 s.
What the three releases asked for:

- One start with `STALWART_UPDATE_ROLE_PERMISSIONS=true` for the new `sysBranding*` and
  `sysMessagingGateway*` permissions (System Administrator holds them, checked with `x:Role/get`),
  then the variable removed and a second recreate.
- `Action/UpdateApps` for WebUI 2.2.0, and a `SpamFilterMaintenance` task with
  `maintenanceType: updateRules` (v1.2.2 wants rules 3.0.5 or later).
- The first start logged `Configuration migrated from version 0 to 1`.
  `DataRetention.archiveDeletedItemsFor` came back as `archiveDeletedEmailsFor`, its value kept.
- Nothing else applied here: no relay route holds credentials (v1.2.2 drops `authUsername` and
  `authSecret`), there are no alerts, and no calendar template is overridden.
- v1.2.2 added online backups (`DataRetention.backupTarget`). It is `Disabled`, the default, so
  the scheduled `backup` task does nothing and the restic script below is still the backup.

The sign-in probe passed for both redirect URIs. The compose as it was before is at
`/root/mail-compose-v1.2.1.yml` (mode 600). Because of the configuration migration, going back
means that compose and the copied store together, and mail received since the copy is lost.
Remove `/root/mail-backup-pre-v1.2.4` once v1.2.4 has proved itself.

### v1.3.1 (applied 2026-12-17)

v1.3.0 (2026-12-14: booking pages, meeting polls and video-meeting providers, plus security fixes)
was held in case a v1.3.1 followed, as it did after 1.1.0 and 1.2.0. It did on 2026-12-16, and
production went from v1.2.4 straight to v1.3.1. 1.3.1 asks for no steps of its own; it makes RSVP
links from before 1.3.0 (`/calendar/rsvp?i=…`) work again until they expire (90 days,
`httpRsvpLinkExpiry`) and open the new RSVP page, and its Docker image applies the distribution's
pending security updates (1.3.0 shipped a glibc CVE). Checked against production beforehand
(read-only, 2026-12-14):

- Nothing here uses what 1.3.0 removed: there is no OpenID Connect directory (`trustedProvider`),
  `CalendarScheduling.httpRsvpUrl` is empty, and mail2's `/api/auth` calls come from its server as
  JSON with no `Origin` header, so the new refusal of cross-origin sign-ins does not touch them.
  mail2 frames no Stalwart page (the new `X-Frame-Options: DENY`), does not read `smtpReply`, and
  takes changes over the event stream, not the WebSocket that now closes when its token expires.
- New ACME keys are ECDSA P-384 (P-256 now). The domain's DNS is `Automatic` with `tlsa`
  published through Cloudflare, so Stalwart republishes the `3 1 1` record at the next renewal
  (the current certificate runs to 2027-02-16); the `2 1 1` records on Let's Encrypt's
  intermediates cover the change. **Check `dig TLSA _25._tcp.mail.zaur.app` after it.**
- No `STALWART_PUBLIC_URL` is set, so links in booking, poll and RSVP emails start with
  `https://<defaultHostname>`.
- 1.3.1 raises the calendar's default `maxAttendees` from 20 to 100, and CalDAV `PUT` now enforces
  it. It is not set here, so 100 applies; mail2 does not read it.

What was done, from the contabo shell, after the night's 03:30 backup had finished:

1. The compose saved to `/root/mail-compose-v1.2.4.yml` (mode 600). `docker stop mail`, then
   `cp -a --reflink=auto` of both volumes' `_data` to `/root/mail-backup-pre-v1.3.1/{config,data}`
   (12 GB, instant on XFS). Mail was down from 12:00:28 to 12:00:47 UTC.
2. The tag changed to `v1.3.1` in the on-disk compose, which was recreated with
   `STALWART_UPDATE_ROLE_PERMISSIONS: "true"`. The first start logged no configuration migration
   and no warning. All four default roles then held the new booking, poll and video-provider
   permissions (System Administrator 33, User and Group 29, Tenant Administrator 6, counted from
   `stalwart-cli snapshot Role --allow-unresolved Tenant`). The variable was removed and the
   container recreated, and the tag written into Dokploy's stored copy (`compose."composeFile"`
   in `dokploy-postgres`).
3. `Action/UpdateApps`: the WebUI comes from `webui/releases/latest`, which was v2.3.1 (1.3.0
   needs 2.3.0 or later).
4. In `migrated.yml` (copied first to `/root/migrated.yml.pre-stalwart-v1.3.1`),
   `mig-mail-admin-websecure` gained ``PathRegexp(`^/(book|poll|rsvp|video)(/|$)`)``, and
   ``PathPrefix(`/ui-`)`` replaced the `/ui-<hash>.css|js` regex (mail2 has no `/ui-` paths).
   `/calendar/rsvp` stays while old links are in circulation; 1.3.1 says a later release drops it.
5. Checked: the sign-in probe below passed for both redirect URIs; `/rsvp`, `/book/zaur.app/…` and
   `/poll/…` answer with Stalwart's pages and their `/ui-…` assets with 200 through Traefik, `/`
   still goes to mail2; IMAP 993, SMTP 465, 587 (STARTTLS) and 25 greet; sign-ins and incoming
   SMTP carried on. mail2's only errors were its event streams failing to reach `mail` during the
   recreate.

Going back is the v1.2.4 compose with the copied store; mail received after the copy is lost.
Remove `/root/mail-backup-pre-v1.3.1` once v1.3.1 has proved itself (and `/root/mail-backup-pre-v1.2.4`,
if it reappears: it was gone by 2026-12-17).

Decided 2026-12-14, for after the upgrade:

- **Booking pages and polls stay on for every account** (the default roles hold the
  permissions), but `CalendarScheduling.pollMaxInvitationsPerDay` goes from 100 to 20 (done
  2026-12-17, with `Action/ReloadSettings`). Registration is open, and poll invitations go to any address from `polls@zaur.app` under
  our DKIM. Open-link polls send nothing unasked and are not capped. Not announced to users until
  mail2 links to them; until then they live in the WebUI at `/account`.
- **Zaur Meet is the server's default video provider** (done 2026-12-17): `VideoProvider`
  `jtyqhcg1abab`, type `UrlTemplate` ("Link template"), described "Zaur Meet", `template`
  `https://mail.zaur.app/meet/{room}`, `roomPrefix` `z`, `roomNameLength` 20 (so a room such as
  `z288m7lfp8c1w935019aa` fits mail2's `MEET_GROUP_RE` and is hard to guess), no tenant, set as
  `CalendarScheduling.defaultVideoProviderId`. It is only the fallback: an account's or tenant's own
  provider wins, and only booking pages and polls that ask for a video room use it.
  It was made the default after one test booking. A throwaway account (`meet-test-…@zaur.app`,
  made with Register's `createAccount`, deleted after) got a booking page with a `Video` location
  naming the provider, and a host-made booking with `notifyBooker`. The booking's `conference` held
  `url` (the `/meet/` room), `joinUrl` and `hostUrl` (two `/video/<token>` links). The guest's
  invitation carried the join link and the host's "new booking" email the host link, and both,
  opened signed out, redirect to the same room's Meet lobby, where a guest joins with a name. Rooms
  have no host rights, as in Meet today. mail2 2.8.4 shows Join on these events: a booking's
  `/video/<token>` link is its location, and a poll's is iCalendar `CONFERENCE` (JMAP
  `virtualLocations`), with the place kept as the location.

  Registry objects over JMAP take a `list<…>` as an object keyed `"0"`, `"1"`, … (an array is
  refused with `invalidPatch` on the property), and a duration as milliseconds: a booking page is
  `durations: {"0": {"length": 1800000}}`, `locations: {"0": {"@type": "Video", "key": "video",
  "conference": {"@type": "Provider", "providerId": "…"}}}`.

The sign-in probe after an upgrade, from contabo (answers 200 with the client's name and scope
descriptions when the sign-in would be accepted, and 200 with an `error` when not):

```bash
curl -sG http://127.0.0.1:8082/api/auth/client \
  --data-urlencode response_type=code --data-urlencode client_id=zaur-mail2-prod \
  --data-urlencode redirect_uri=https://mail2.zaur.app/api/auth/oauth/callback \
  --data-urlencode 'scope=offline_access urn:ietf:params:oauth:scope:mail urn:ietf:params:oauth:scope:contacts urn:ietf:params:oauth:scope:calendars urn:ietf:params:oauth:scope:files urn:stalwart:oauth:scope:security' \
  --data-urlencode code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM \
  --data-urlencode code_challenge_method=S256 --data-urlencode state=probe
```

Run it for both registered redirect URIs: the one above (password sign-in) and
`https://mail.zaur.app/z/oauth/callback` (passkey sign-in).

`http.x-forwarded-missing` is set to debug level (`EventTracingLevel`). The listener trusts
Traefik's header, and mail2 and register call `http://mail:8080` directly without one, which logged
a warning on every call.

## Stalwart authentication

Logto and the external PostgreSQL auth directory were removed. Stalwart is the
sole authentication authority and stores account credentials in its internal
directory. The live `Authentication.directoryId` is `null`, which selects that
internal directory.

```
webmail password login → mail.zaur.app  (Basic auth; password held in sealed server-side session storage)
webmail OAuth login    → Stalwart built-in OAuth + PKCE (Bearer/refresh tokens)
Thunderbird / SMTP    → mail.zaur.app  (password or Stalwart app password)
register signup       → Stalwart account + Argon2id password credential
```

Password login (`/api/auth/login`) uses HTTP Basic directly against JMAP. OAuth
uses Stalwart's built-in provider; it does not introduce an external identity
service or change SMTP/IMAP authentication.

| Setting | Directory |
|---------|-----------|
| **Authentication → Directory** (global default) | **Internal** (`directoryId: null`) |

Accounts must already exist in Stalwart; the register app creates them through
the management JMAP API. Do not run the retired PostgreSQL or Logto migration
scripts against production.

## Backup

On MAM, `zaur-mail-backup.timer` runs at 03:30 Europe/Warsaw. The service briefly
stops Stalwart and search for a consistent copy, restarts them, then uploads an
encrypted Restic snapshot to Dedi and verifies seven restored files. Check the
service result and the timestamp in `/var/backups/zaur-mail.ok`. Restore into a
separate private directory. The staging copy shares immutable files with the live
store and must never be edited. Keep the blob key off disk.

### Retired Contabo backup procedure

Nightly at 03:30, `/root/backup_mail.sh` on contabo (`/etc/cron.d/backup-mail`, log
`/var/log/backup_mail.log`) stops the `mail` container for ~2 s, copies the
`stalwart-v1-config` and `stalwart-v1-data` volumes, restarts it, then pushes the copy
with restic over SFTP to dedi (`storage-vps` in contabo's `~/.ssh/config`), repo
`/srv/zaur/backups/mail`. Retention: 7 daily, 4 weekly, 12 monthly.

`/srv/zaur` on dedi is a fully allocated 1 TB ext4 image (`/srv/zaur.img`, loop-mounted from
fstab) — the space reserved for Zaur out of dedi's 2 TB. It is mounted `X-fstrim.notrim` on
purpose: dedi's weekly `fstrim.timer` would otherwise punch the image sparse and quietly give the
reservation back. `mkfs` does the same, so after recreating the image re-run
`fallocate -l 1T /srv/zaur.img` while it is unmounted and check `du -h` reports ~1T.

Restore: `restic -r sftp:storage-vps:/srv/zaur/backups/mail restore latest --target /` on contabo
with the `mail` container stopped (the password file path is in the script). `latest` is the v1 store;
snapshots of the `captain--` paths from before 2026-11-03 are v0.16 and need that server version.

The script names the container. It failed every night from 2026-07-08 to 2026-09-20 because it
still scaled the old CapRover swarm service after mail moved to a Dokploy compose container, and
nothing watched the log — if the container is renamed again, update the script.

### Monitor

Traceway only has pull checks (`http`/`tcp`), so the backup is exposed as one. On success the
script writes `/var/lib/backup-status/mail.ok`. Container `backup-status` (`busybox httpd`, on
`dokploy-network` only, no published port) serves `/opt/backup-status/cgi-bin/mail`, which answers
200 `fresh …` while that marker is younger than 26 h and 503 `stale` otherwise — age is computed
per request, so a cron that stops running goes red too, not just a failing script. Traceway check
"mail backup fresh (<26h)" in project *zaur webmail server* polls
`http://backup-status/cgi-bin/mail` every 5 min. Another backup gets the same treatment: one more
marker, one more file in `cgi-bin/`, one more check.

## Adding config here

When you version Stalwart settings, add files such as:

- `upgrade.md` — version bump checklist

Keep secrets out of git. Reference CapRover env vars or a secrets manager instead.
