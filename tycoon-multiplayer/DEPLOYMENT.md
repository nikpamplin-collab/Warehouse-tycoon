# Multiplayer beta deployment

This branch is the only source for the separate `warehouse-tycoon-duel` Worker. Keep Workers Free, use the `tycoon-multiplayer` build root, and leave non-production builds off. The solo Pages deployment remains on `main`.

After publishing, confirm `/api/version` reports `warehouse-tycoon-duel` with beta 1. Use two separate browser profiles to check joining, sealed bids, reconnect and one settlement before sharing a link. On the phone, verify no horizontal scrolling and that a private recovery link restores the correct seat.
