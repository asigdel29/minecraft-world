<!-- Trust boundaries and controls for the public editable park. -->
# Security

The frontend is static. The relay accepts anonymous visitors.
Any visitor can change unprotected blocks, including the house.
This is a shared creative space with no account permissions or ownership claims.

## Input validation

- The relay accepts the v2 WebSocket path `/party/world?v=2`.
- Client binary messages have known types and exact lengths.
- Movement requires finite coordinates within the world border and height.
- Edits require integer coordinates, valid block IDs and unprotected cells.
- Placement cannot overlap a known visitor position.
- Text messages have a 2,048-character parse limit.
- Chat has a 120-character limit. Names have a 16-character limit.
- Character colors must use six-digit hexadecimal values.
- React renders user text as text. The client does not evaluate chat as markup or code.

The relay trusts client movement within these bounds.
It does not enforce reach, speed or authoritative collision.
Local slash commands are explicit visitor actions. Remote chat cannot execute them.

## Limits

Each socket has independent token buckets.

| Input | Sustained rate per second | Initial burst |
| --- | ---: | ---: |
| Edits | 20 | 40 |
| Movement | 30 | 60 |
| Profile and chat | 2 | 8 |
| Column queries | 120 | 1,024 |
| Ping | 1 | 4 |

An edit or query flood closes the socket.
Excess movement, text and ping messages are ignored.
The edit limit applies before terrain generation or database queries.
Old edit sequences cannot produce another write, including after a profile change or room hibernation.
Reconnect starts a new socket identity and requests fresh snapshots.

These are per-socket limits. They do not prevent a visitor from opening many sockets.
There is no service-level connection quota or interest management in this version.
Large rooms still require quadratic pose delivery. See [load measurements](LOAD.md).

## Persistence and owner reset

SQLite stores block overrides and operation numbers.
The relay does not store a history of visitor identities, positions or chat.
Open socket attachments retain only the data needed to resume those connections.

`POST /admin/reset` requires `Authorization: Bearer <ADMIN_TOKEN>`.
An absent secret disables the endpoint.
The relay hashes both tokens and compares their fixed-length digests with a timing-safe comparison.
The endpoint advances the epoch and broadcasts a reset.
Older rows remain stored but no longer appear in column snapshots.
This endpoint has no public UI.

Store local secrets in `.dev.vars`. Configure a deployed secret through the hosting platform's secret facility.
Never put `ADMIN_TOKEN` in a `VITE_` variable, frontend code or a committed file.
Deploy credentials belong in repository secrets.

## Browser and analytics

`vercel.json` defines the CSP, HSTS, MIME and referrer headers.
The production socket origin is restricted to the configured public relay.
A relay host change also needs a CSP change.
The existing CSP retains `unsafe-eval` and `blob:` allowances.
The voxel renderer no longer needs the old model decoders.
Check analytics and worker behavior before tightening those allowances.

PostHog is optional. Its public project key is visible in the client.
The canvas preserves its draw buffer and permits canvas replay when enabled in the project.
Chat is visible in the scene and can appear in analytics captures.
Vercel Analytics and Speed Insights retain their existing behavior.

## Release checks

Run the repository gate and inspect the production asset list.
Deploy only `dist/`.
The static asset list is in `vite.config.js`. Keep retired models, audio and game fonts out of both the checkout and the build.
Run dependency audits against the current lockfile; earlier audit counts are not current evidence.
