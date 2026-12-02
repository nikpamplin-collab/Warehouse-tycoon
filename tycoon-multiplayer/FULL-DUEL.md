# Full Warehouse Tycoon Duel
- The existing public address opens the full game at /career/. The game uses pinned solo DOTv45 screens and rules. Create a Duel from the lobby, then share the two-player invitation.
- Free Play has a year-30 net-cash score and can continue past that point. The three solo scenarios and the optional First Contract guide are available in new rooms. The two players share the same open tenders and computer rivals, run separate companies and lock each month independently.
- Historic /career/ invite and recovery links remain valid. The original 12-month game remains at /classic/. Old invite and recovery links at / route there without exposing the fragment to the server.
- The Hall of Fame records full Duel and Classic Duel separately. Full Duel only publishes a player's chosen nickname and server-verified locked score on opt-in. Current positions are not published.
- Production uses the same CAREERS and MATCHES Durable Objects. Active full-game seats renew their room's inactivity window on authenticated reads. Do not migrate or wipe storage.
- Testing: npm run build && npm test in tycoon-multiplayer. tests/full-duel-worker-smoke.mjs and tests/full-duel-browser.mjs expect a local Workers preview by default.
