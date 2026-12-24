# GALEANCHOR — the sky is falling island by island

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/usahasampingan/galeanchor-sky-isles/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/usahasampingan/galeanchor-sky-isles/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Tether-swing 24 floating isles, relight 5 beacons, outfly the Stormheart.**

The Stormheart — a rotating column of storm on the horizon — is pulling the
sky apart, island by island. You are the last sky-courier in the red cloak.
Fire your glowing wind-tether into windmill towers and cliff lips, swing on
real pendulum momentum, release at the top of the arc, open your cloak into
a wing and ride the thermal ribbons between isles. Every Sky-Beacon you
relight stabilises a whole cluster of isles and pushes the storm back a
day. Light all five before the archipelago falls into the cloud sea.

## The open world

- **24 floating isles in 4 biomes** — Verdant Mesas, Amber Spires (strong
  thermals), Frost-Cloud Peaks (stamina-draining cold), Stormheart Ruins
  (lightning, magnetic stone) — generated from a seed (`?seed=`), with
  market docks, windmill towers, ruins, manta nests and named landmarks.
- **Wind-tether + thermal gliding** — pendulum swing physics with momentum
  throws, winching, cloak gliding, rising thermal columns and weather
  shear that genuinely changes how the sky flies.
- **5-beacon campaign** — each beacon costs biome materials and heals its
  isle cluster on the map; three endings (The Sky Held / Partial Fall /
  The Long Fall) with an S–D grade.
- **Courier contracts** — timed parcel runs between docks, cargo weight,
  coins and reputation with three factions (Sky-Guild, Turbine Scrappers,
  Tempest Monks) whose NPCs gossip about the weather and the dark beacons.
- **Sky-Workbench crafting** — 8 gear recipes from 5 materials (Winch Reel,
  Glider Cloth, Thermal Booster, Lightning Rod, Cargo Sling, Tether
  Splitter, Storm Lantern, Anchor Boots), each answering a named hazard.
- **Weather and day cycle** — dawn-to-night sky, Clear Draft, Golden
  Thermal, Crosswind Gale and Ion Storm (lightning rides a metal tether
  unless you crafted the rod); Sky-Manta flocks dive on nest intruders.
- **Pilot Rank 1–10** — beacons, contracts and cleared nests stretch your
  tether, steady your wing and widen your cargo capacity.
- Compass, altitude, wind, quest tracker with distance, and a radar sky
  chart with the courier route are always on the HUD.

## How to play

| Input | Action |
|---|---|
| A/D or ←/→ | run / steer |
| W or ↑ | jump |
| Hold SPACE | open cloak and glide |
| Click or F | fire wind-tether / release for a momentum throw |
| SHIFT | winch up the tether |
| E | relight beacon / talk to dock folk |
| C | take or deliver a courier contract at a dock |
| 1–8 | craft at a dock Sky-Workbench |
| M | sky chart of all 24 isles |
| B | workbench panel |

Falling into the cloud sea wakes you at the last dock with half your loose
cargo scattered. Screenshot staging lives at `?shot=cover|worldmap|dock|storm&seed=7`.

## Run it

Static files, no network, no dependencies — any static server works:

```sh
node serve.ts        # http://localhost:8080/
node scripts/verify_open_world.mjs   # headless checks: worldgen, reachability, physics, economy
node main.ts         # preflight + build the make.fun dossier into $MAKEFUN_OUTPUT_DIR
```

Source is split one job per file under `game/src/` (`world/`, `player/`,
`quests/`, `crafting/`, `factions/`, `enemies/`, `progression/`, `ui/`,
`render/`); the pure-logic modules run headlessly in Node for verification.
