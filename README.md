# GALEANCHOR — sail a wind-skiff across 48 falling sky-isles, relight 5 beacons before the Stormheart

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/usahasampingan/galeanchor-sky-isles/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/usahasampingan/galeanchor-sky-isles/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Sail a wind-skiff across 48 falling sky-isles, relight 5 beacons before the Stormheart.**

The Stormheart — a rotating vortex at the centre of the sky — is pulling
the radial archipelago apart, island by island. You are the last
sky-courier in the red cloak. Walk the market docks on foot, board your
wing-sailed wind-skiff, steer a heading and trim the sails to the wind,
burn windcell charge on boost, fire your glowing wind-tether into
windmill towers from the helm, and spiral inward through four biome
quadrants toward the vortex. Every Sky-Beacon you relight stabilises a
whole cluster of isles and pushes the storm back a day. Light all five
before the archipelago falls into the cloud sea.

## The open world

- **Radial archipelago: 48 isles, 4 quadrants, 3 rings** — 12 isles each
  in Verdant Mesas (SW), Amber Spires (NW, strong thermals), Frost-Cloud
  Peaks (NE, stamina-draining cold) and Stormheart Ruins (SE, lightning)
  ring the Stormheart vortex at the exact centre, altitude climbing
  toward the middle. Generated from a seed (`?seed=`), every isle a named
  landmark, with 8 market docks, windmill towers, ruins and manta nests.
  The sky chart and radar draw it top-down as it truly is.
- **Wind-skiff vehicle + on-foot docks** — board at a pier (V), steer a
  chart heading, sail efficiency depends on wind angle, boost burns
  windcell charge, contract cargo slows the boat, ion storms stress the
  rigging. Moor at a dock and step ashore to walk the pier with parcels,
  work the bench and talk to dock folk.
- **18 named sky-routes (the Sky Atlas)** — spoke runs diving ring to
  ring, gate crossings between quadrants, the Beacon Ring Road and storm
  runs to the vortex: Lumen Mail Run, West Gate Crossing, Rotor Lane,
  Aurora Lane, the Pilgrim Road, the Tempest Long Haul and 12 more,
  each measured from the generated chart. Lantern buoys mark them in the
  sky, the HUD names the lane you are shadowing, every contract rides one.
- **Wind-tether + thermal gliding** — pendulum swing physics with momentum
  throws, winching, cloak gliding, rising thermal columns and weather
  shear that genuinely changes how the sky flies.
- **5-beacon campaign** — each beacon costs biome materials and heals its
  isle cluster on the map; three endings (The Sky Held / Partial Fall /
  The Long Fall) with an S–D grade.
- **Courier contracts** — timed parcel runs along the named sky-routes
  between docks, cargo weight,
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
- Under sail the HUD is three elements — quest/skiff pill, day/wind pill,
  radial radar — so the skiff, tether and Stormheart own the frame.

## How to play

| Input | Action |
|---|---|
| A/D or ←/→ | walk on foot / steer the wind-skiff |
| W or ↑ | jump / climb under sail |
| S or ↓ | descend under sail |
| Hold SPACE | open cloak and glide |
| Click or F | fire wind-tether / release for a momentum throw |
| SHIFT | winch up the tether / skiff boost |
| V | board the wind-skiff / moor and step ashore |
| E | relight beacon / talk to dock folk |
| C | take or deliver a courier contract at a dock |
| 1–8 | craft at a dock Sky-Workbench |
| M | sky chart of all 48 isles + 18 sky-routes |
| B | workbench panel |

Falling into the cloud sea wakes you at the last dock with half your loose
cargo scattered. Screenshot staging lives at `?shot=cover|worldmap|dock|storm&seed=7`.

## Run it

Static files, no network, no dependencies — any static server works:

```sh
node serve.ts        # http://localhost:8080/
node scripts/verify_open_world.mjs   # 100 headless checks: radial geometry, skiff, on-foot, physics, economy
node main.ts         # preflight + build the make.fun dossier into $MAKEFUN_OUTPUT_DIR
```

Source is split one job per file under `game/src/` (`world/`, `vehicle/`,
`player/`, `quests/`, `crafting/`, `factions/`, `enemies/`,
`progression/`, `ui/`, `render/`); the pure-logic modules run headlessly
in Node for verification.
