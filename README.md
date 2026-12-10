# Quiet Minutes

A one-minute reset for Even Realities G2 glasses, taken together. Every hour there is a shared minute; you can
also take one alone at any time. A different mindfulness game comes up each time.

## What it does

- **Shared minute** on every hour, with a 60 s heads-up and a live count of who is taking it with you.
- **Six games**: Breathe, Far gaze, Stretch, Five senses, Stillness (motion sensor), Time sense.
- **Focus** (25 or 50 min) that keeps shared minutes quiet until you finish.
- **Streaks and stats**, forgiving one missed day in seven.
- **Dashboard widget** and **reminder notifications** (default 09:00, 13:00, 17:00).
- The minutes, focus and streaks work offline. The live count, totals, widget and reminders need the server.

## Controls

| Where | Swipe | Tap | Double tap |
| --- | --- | --- | --- |
| Home | choose | open | exit |
| Heads-up | change game | I'm ready | skip |
| During a minute | | depends on the game | leave |
| Focus picker | choose a length | start | back |
| Focus running | | ask "End focus?" | home |
| Focus done | | take your minute | home |
| Stats, result | | back | back |

The glasses show no gesture legend. The contextual menu offers the actions for the current page, **Gestures**
(a card explaining the current page; any gesture closes it), and every page. The device adds its own Close row.

## Run it

```bash
npm install
npm run server     # local Worker on :3001
npm run dev        # Vite on :5173, proxies /api to the Worker
npm run emulator   # Even Hub simulator
npm run qr         # QR code for the Even Realities App
```

Local secrets go in `.dev.vars` (ignored by git): `ALLOW_ANY_SLOT=1` to join any hour's room.

In development the URL accepts `?clock=14:59:30` (shift the clock), `?game=breathe` and `?reset`.

## Check it

```bash
npm run typecheck
npm test
npm run sim:audit      # drives the simulator and saves frames to .docs/reports/screens
npm run spike:rooms    # load test of the shared count
npm run pack           # build quiet-minutes.ehpk
```

The simulator has no motion sensor and cannot show widgets or notifications. Those need real hardware and an
installed build.

## Layout

```
src/app/        startup: bridge, storage, dev params, widget mirror
src/games/      one folder per game: config, engine, hud, index
src/core/       controller (state machine), saved data, rotation
src/glasses/    screens (one per page), render, menus, input
src/phone/      shell, screens, components, styles
src/net/        room socket and API
server/         Worker: routes, objects (Durable Objects), lib, shared
tests/          mirrors src/ and server/; fixtures in tests/support/
public/widget/  Dashboard widget and notification manifest
```

The rules behind this layout are in the monorepo's `ARCHITECTURE.md`.

### Add a game

Create `src/games/<id>/` with `config.ts` (names, gestures, text), `engine.ts` (the rules), `hud.ts` (what the
glasses show) and `index.ts` (assembles the `Game`), then add it to `GAMES` in `src/games/index.ts`.

## Server

`wrangler.toml` defines the Worker.

The app and widget point at `https://quiet-minutes-even.plungarini.workers.dev`. If the Worker is deployed under
another address, change it in `src/net/config.ts`, `app.json` and `public/widget/manifest.json`.

## Backend limits

Per client address (CF-Connecting-IP). Counters live in the `Stats` Durable Object (SQLite) under a salted hash of
the address (`RATE_SALT`, set it as a secret in production), with a cheap in-memory pre-check per isolate.
Over a limit the Worker answers `429` with `Retry-After`.

| What | Limit |
| --- | --- |
| Room joins | 120 per minute |
| `POST /minutes` | 120 per 10 minutes |
| `GET /widget` | 300 per 10 minutes |
| Counted minutes | 200 per UTC day, whatever the ids |
| Minutes per batch | 24 (batch read up to 50 items, 20 kB) |
| Counted minutes per id | 1 per hourly slot; a resend is a no-op |

`POST /minutes` answers `200` with `{ accepted, duplicate, rejected, rejections: [{ index, reason }] }`. Reasons:
`malformed`, `too_old` (over 7 days), `in_future` (phone clock ahead), `batch_limit`, `daily_cap`.

Room ownership: on join the room issues a random per-join token (stored with the participant, never logged). The
client keeps it in memory and sends it again on reconnect and with `leave`. A reconnect with a wrong token is
refused with `403`, and a `leave` with a wrong or missing token changes nothing and closes the socket with code
4403. The right token takes over the old socket. An id that joins without a token while it is still present is only
a viewer of the count; it becomes a new participant (with a new token) only once the stored one is gone. A page
reload loses the in-memory token, so a minute resumed after a reload cannot be left early (it stays counted).

See [PRIVACY.md](PRIVACY.md). A short pause, not medical advice.
