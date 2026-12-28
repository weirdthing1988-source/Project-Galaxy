# Project Galaxy

An independent tabletop comedy sci-fi RPG prototype. Explore a reproducible universe from a browser without hand-painted maps or 3D assets. No dependencies on SMB D&D or other games. This milestone includes a local planetary exploration loop, not a finished multiplayer RPG.

## Run locally

Install Node.js 20 or later. From this folder:

```sh
npm test
npm start
```

Open http://127.0.0.1:8080. No dependencies, Cloudflare account or internet requests are needed for local play. The navigation prototype saves the campaign state locally in the browser. Change the seed to generate a different three-armed spiral galaxy with an inaccessible central core, select a star, travel, select a planet, open its orbital chart, launch survey probes, choose a safe region to land in, explore its hexes, write survey notes, cross regional borders, then return to the ship and launch. Export save for backup/inspection. Starting a new campaign replaces local progress after confirmation.

## Architecture

- `public/lib/world.js`: deterministic generator. A string universe seed, explicit generator version and hierarchical coordinate keys derive independent random streams for star systems, orbital planets and planetary surface tiles. At most 331 galaxy hexes, 108 coarse regions for the selected planet, or 127 detailed surface hexes per active region are generated. A continuous seeded spherical field gives the orbital chart continental regions, oceans, polar bands and climate variation. Only scanned or entered regions generate their detailed hex maps.
- `public/lib/campaign.js`: shared command validation, movement, visits and notes. Commands update campaign revision and never mutate base geography. Browser uses the module in local mode; server uses the same module authoritatively.
- `public/app.js`: flat vector hex map and navigation UI. No asset images, animation libraries or remote APIs.
- `src/worker.js`: separate Cloudflare Worker with one SQLite-backed Durable Object per campaign. Includes initial campaign creation, authoritative state fetch and revision-checked mutation. Default API is disabled and browser remains local-only; do not expose the development API publicly until authenticated player/GM roles are in place.
- `wrangler.jsonc`: separate Cloudflare deployment name and namespace binding. No deployment performed.
- `tests/`: deterministic generation and rules regression tests.

## Planetary exploration (v0.3)

New campaigns use generator v3, preserving the v2 galaxy layout and star/planet catalogue for the same seed. The orbital chart has 12 longitude columns and nine latitude bands (108 regions), including north/south polar bands. Terrain follows the planet's biome and a coherent seeded elevation and moisture field. Longitudes wrap; north and south stop at their polar bands. Barren worlds need not have oceans; ocean worlds retain at least one safe land region.

From a system choose a planet and **View planet**. Select a region; the chart shows its broad terrain, climate and preliminary landing suitability. The campaign starts with eight finite survey probes. **Launch survey probe** reveals pre-existing points of interest, including their local hex coordinates; repeated surveys do not consume a second probe. Probe resupply awaits ship inventories. The prototype's seed and data are client-visible, so it is not a secure fog-of-war system yet.

Choose **Land in this region** on solid terrain. Unsafe ocean/sea-ice regions cannot accept a ship. Each solid region has a deterministic central landing site with a passable immediate neighbourhood. The ship stays where it landed; its position is saved independently of the crew. Walk to a cardinal edge to cross into an adjacent region, if the entry hex is passable. East/west wrap; north/south cannot skip the poles. Return to the exact ship region and tile before launching. You can then choose another region, including the poles. Notes and visits are stored per region and tile; geography is never overwritten by exploring or landing.

Existing v1/v2 saves remain playable using their original local surface maps. To try the new planetary chart, start a new campaign (export an existing save first if desired). Your previous galaxy layout is reproduced from the same v2 seed. No data is sent to a live campaign API in this prototype.

## Optional Worker local development

Install the declared Wrangler development dependency with `npm install`, then run `npx wrangler dev --var ENABLE_UNAUTHENTICATED_DEV_API:true`. This opt-in is exclusively for local development. Do not set it in production. HTTP endpoints under `/api/campaigns/<campaign-id>/`: POST `init` with {"seed":"example"}, GET `state`, POST `command` with a command including expected revision. IDs must contain 16–64 ASCII letters/digits/underscore/hyphen. State returned on conflict enables resync. No browser multiplayer transport implemented yet.

## Next milestones

1. Character and ship sheets, party membership, GM role/permissions and authenticated campaign access.
2. WebSocket hibernation and small revision-tagged state deltas; browser reconnects using snapshot + revision. Use stable command receipts to prevent actions being applied twice after lost replies.
3. Ship travel ranges, local encounters, fog of war and genuinely hidden GM notes. Do not treat a shared client-visible seed as secret information.
4. Alien species and professions, comedic mission generator, crew stations and ship-to-ship game rules.
5. GM editing tools for authored changes; save import/versioned migrations, campaign export and backups.

Generator v2 introduced: a seeded three-armed spiral, a 19-hex inaccessible galactic core, and a deterministic outer-arm starting system. Generator v3 keeps v2 galaxy geometry and adds regional surfaces. Existing generator-v1 and v2 campaigns retain their exact original maps and remain playable. Keep old generation versions compatible; introduce a new version for changed geometry. Pin each campaign to its original generator version. Persist campaign seed, discoveries and authored changes rather than each unvisited hex. A small campaign can use one Durable Object; only split by system if measured usage justifies it. No live Cloudflare requests are required for this starter.
