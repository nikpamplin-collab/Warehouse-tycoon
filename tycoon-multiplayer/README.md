# Warehouse Tycoon: Online Duel beta

This is deliberately separate from the solo game and its save. A match is two players, one Midlands site each, a shared tender list, sealed quotes and twelve in-game months. Both start with the same small anchor contract, one site, four racks, four staff, three forklifts and £190k. The existing trading, tender, staffing, lease and incident rules calculate the result. Most cash at the end wins among solvent companies. This is a short browser match, not every solo feature: no territory expansion, external chat, accounts, or matchmaking. Each room lasts fourteen days. Nothing imports or overwrites the existing solo save.

## Cloudflare Workers Builds

- Free Workers plan, with a SQLite Durable Object for each match. Do not enable paid billing or buy a domain.
- Connect **only** the Warehouse-tycoon repository. Select the dedicated beta branch, not main, as the production branch for this Worker.
- Worker name: `warehouse-tycoon-duel`; root directory: `tycoon-multiplayer`.
- Build command: `npm run build && npm test`. Deploy command: `npm run deploy`.
- Use Node 22.16 or later. Disable non-production branch builds; do not connect the deployment to the solo branch. Keep the default workers.dev address.
- Before issuing any workmate invites: open /api/version and the home page; create a room, join with a second browser profile or phone, test sealed prices, lock each player, refresh/resume each seat, and inspect the result. If deployment or verification fails, do not share the link.
- Keep earlier Git commits. Use a separate Worker for experimental storage/schema changes. Do not remove/rename deployed Durable Object classes casually or reset live room storage on rollback.

## Local checks

Use Node 22.16 or later. From this directory: `npm install`, `npm run build`, `npm test`, `npm run dev`. The engine build reads the solo source in the parent directory, excludes browser boot, and adds an explicit two-seat settlement adapter. It does not evaluate untrusted input as code. An alternate solo checkout for local tests only can be set using WT_BUILD_DIR. The tests run the real Worker handlers through a Node SQLite storage adapter and cover the core match flow; Cloudflare-hosted and phone smoke tests are separate.
