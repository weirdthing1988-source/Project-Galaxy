# Project Galaxy

An independent tabletop comedy sci-fi RPG prototype. Explore a reproducible universe from a browser without hand-painted maps or 3D assets. No dependencies on SMB D&D or other games. This milestone is groundwork, not a finished multiplayer RPG.

## Run locally

Install Node.js 20 or later. From this folder:

```sh
npm test
npm start
```

Open http://127.0.0.1:8080. No dependencies, Cloudflare account or internet requests are needed for local play. The navigation prototype saves the campaign state locally in the browser. Change the seed to generate a different three-armed spiral galaxy with an inaccessible central core, select a star, travel, land, move to adjacent passable surface hexes, write a survey note, return to the landing zone and launch. Export save for backup/inspection. Starting a new campaign replaces local progress after confirmation.

## Architecture

- `public/lib/world.js`: deterministic generator. A string universe seed, explicit generator version and hierarchical coordinate keys derive independent random streams for star systems, orbital planets and planetary surface tiles. At most 331 galaxy hexes and 127 surface cells are generated per view; only the selected planet surface needs to be constructed.
- `public/lib/campaign.js`: shared command validation, movement, visits and notes. Commands update campaign revision and never mutate base geography. Browser uses the module in local mode; server uses the same module authoritatively.
- `public/app.js`: flat vector hex map and navigation UI. No asset images, animation libraries or remote APIs.
- `src/worker.js`: separate Cloudflare Worker with one SQLite-backed Durable Object per campaign. Includes initial campaign creation, authoritative state fetch and revision-checked mutation. Default API is disabled and browser remains local-only; do not expose the development API publicly until authenticated player/GM roles are in place.
- `wrangler.jsonc`: separate Cloudflare deployment name and namespace binding. No deployment performed.
- `tests/`: deterministic generation and rules regression tests.

## Optional Worker local development

Install the declared Wrangler development dependency with `npm install`, then run `npx wrangler dev --var ENABLE_UNAUTHENTICATED_DEV_API:true`. This opt-in is exclusively for local development. Do not set it in production. HTTP endpoints under `/api/campaigns/<campaign-id>/`: POST `init` with {"seed":"example"}, GET `state`, POST `command` with a command including expected revision. IDs must contain 16–64 ASCII letters/digits/underscore/hyphen. State returned on conflict enables resync. No browser multiplayer transport implemented yet.

## Next milestones

1. Character and ship sheets, party membership, GM role/permissions and authenticated campaign access.
2. WebSocket hibernation and small revision-tagged state deltas; browser reconnects using snapshot + revision. Use stable command receipts to prevent actions being applied twice after lost replies.
3. Ship travel ranges, local encounters, fog of war and genuinely hidden GM notes. Do not treat a shared client-visible seed as secret information.
4. Alien species and professions, comedic mission generator, crew stations and ship-to-ship game rules.
5. GM editing tools for authored changes; save import/versioned migrations, campaign export and backups.

Generator v2 is the default for new campaigns: a seeded three-armed spiral, a 19-hex inaccessible galactic core, and a deterministic outer-arm starting system. Existing generator-v1 campaigns retain their exact original maps and remain playable. Keep old generation versions compatible; introduce a new version for changed geometry. Pin each campaign to its original generator version. Persist campaign seed, discoveries and authored changes rather than each unvisited hex. A small campaign can use one Durable Object; only split by system if measured usage justifies it. No live Cloudflare requests are required for this starter.
