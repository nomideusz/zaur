# Zaur

Monorepo for the Zaur suite — Mail, Meet and Music.

> The pixel-dinosaur app (`dino` / `dino-archive` / `music`) was extracted to
> its own repo at `../dino`.

The suite lives across subdomains: **Mail** (`register.zaur.app` + `mail.zaur.app`),
**Meet** (LiveKit Cloud, joined from webmail `/meet/{group}`) and **Music** (`music.zaur.app`).
The [zaur.app portfolio](https://github.com/nomideusz/zaur-web) and [Stats](https://github.com/nomideusz/zaur-stats) live in separate repositories. Mail, Music and Register serve local copies of the Stats tracker. Run `pnpm test:tracker` after updating those files and the pinned checksum in `infra/stats`.

## Apps

| App | Package | URL | Deploy |
|-----|---------|-----|--------|
| **Webmail** | `@zaur/mail2` | [mail.zaur.app](https://mail.zaur.app) (webmail.zaur.app and mail2.zaur.app redirect) | By hand |
| **Music** | `@zaur/music` | [music.zaur.app](https://music.zaur.app) | By hand |
| **Register** | `@zaur/register` | [register.zaur.app](https://register.zaur.app) | By hand |
| **Native Mail** (planned) | `apps/mobile` | iOS + Android | App Store + Google Play |

Mail server (`mail.zaur.app`) is Stalwart — config and ops notes live in [`infra/mail/`](infra/mail/).
Video calls use LiveKit Cloud; webmail mints a token on `/meet/{group}` when
`LIVEKIT_URL` / `LIVEKIT_API_KEY` / `LIVEKIT_API_SECRET` are set. The old Galene
stack on Contabo (`infra/meet/`) can be stopped.

## Packages

| Package | Purpose |
|---------|---------|
| `@zaur/ui` | The suite's design system: tokens, primitives and fonts for Mail, Register and Music (see `DESIGN.md`) |

## Native mobile

ZAUR Mail will ship platform-native iOS and Android clients alongside the webmail. Kotlin
Multiplatform shares the JMAP, OAuth, offline data, and synchronization core; SwiftUI provides the
iOS interface and Jetpack Compose provides the Android interface. This is a sibling client
initiative, not a rewrite or retirement of the SvelteKit webmail.

See [ADR-0001](docs/decisions/0001-native-mobile-architecture.md) for the decision and
[the mobile integration roadmap](docs/mobile.md) for boundaries and milestones.

## Setup

```sh
pnpm install
```

### Development

```sh
pnpm dev:mail2         # http://localhost:5175 (mail.zaur.app)
pnpm dev:music         # http://localhost:5176 (Zaur Music, over Navidrome)
pnpm dev:register       # http://localhost:3000
```

### Build & check

```sh
pnpm build:mail2
pnpm check:mail2
pnpm test:mail2
```

## Structure

```
apps/
  mail2/         SvelteKit JMAP client, serves mail.zaur.app (see docs/decisions/0005-mail-2.0.md)
  music/         Zaur Music PWA over Navidrome, with Add from YouTube
  register/      Stalwart account registration portal
  mobile/        Planned KMP core + native SwiftUI and Compose clients
packages/
  ui/            Shared design system (tokens, CSS, cn utility)
  mail-core/     Platform-agnostic JMAP client and mail domain logic (mail2, planned native clients)
  server-auth/   Shared session, OAuth, and Stalwart auth server code
docs/
  decisions/     Architecture decision records
  mobile.md      Native client integration contract and roadmap
infra/
  auth/          Stalwart identity architecture and retired Logto notes
  mail/          Stalwart ops notes
  meet/          Self-hosted Galene ops notes
  deploy/        Legacy auth/Logto provisioning scripts
```

## Deploy

Since 2026-12-23 the apps no longer run on Dokploy, and a push to `main` does
not deploy anything: each app's image is built from a commit and switched on
the server by hand. Webmail CI gates changes with checks, unit tests and a
production build; see [Deploying](apps/mail2/README.md#deploying) for Webmail.

## License

Licensed under the [GNU AGPL-3.0](LICENSE). You can self-host and modify freely; if you run a modified version as a service, you must share your changes.
