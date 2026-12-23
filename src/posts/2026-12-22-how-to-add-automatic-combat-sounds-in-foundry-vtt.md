---
title: "How to add automatic combat sounds in Foundry VTT"
seoTitle: "How to Add Automatic Combat Sounds in Foundry VTT | Ionrift Workshop"
description: "Install Resonance and Ionrift Library to play automatic combat sound effects on attacks, spells, hits, crits, and creature deaths in Foundry VTT."
date: 2026-12-22
layout: post.njk
permalink: "/blog/how-to-add-automatic-combat-sounds-in-foundry-vtt/"
tier: Public
type: guide
fullText: true
category: modules
moduleIds:
  - resonance
  - library
keywords:
  - "automatic combat sound effects"
  - "Foundry VTT combat sounds"
  - "Foundry audio module"
  - "Syrinscape"
---

[Resonance](/modules/resonance/) is a Foundry audio module that plays automatic combat sound effects when rolls happen at the table. Attacks, spells, hits, misses, critical hits, healing, and deaths trigger audio without manual macro wiring on every weapon.

### 1. Install Ionrift Library and Resonance

Resonance runs on Foundry VTT v12 or later (verified on v14) and requires [Ionrift Library](/modules/library/) for creature classification across systems.

1. In Foundry Setup, open **Add-on Modules > Install Module**.
2. Search for **Ionrift Library** and install it.
3. Search for **Ionrift Resonance** and install it.
4. Load the world and enable both modules under **Game Settings > Manage Modules**.

### 2. Pick an audio source

Resonance ships without audio files inside the module download so updates stay small. Open **Game Settings > Module Settings > Ionrift Resonance > Configure Audio Mode** to choose where sounds come from:

- **Ionrift Local SFX:** Reads local sound packs extracted under `ionrift-data/overlays/ionrift-resonance/` inside Foundry's `Data` folder. Download the free AI-generated **Resonance Core** pack from the [Packs](/overlay-shelf/) page, unzip it into `Data`, reload the world, and apply the preset.
- **Syrinscape Web API:** Streams cloud audio from Syrinscape using a personal Syrinscape auth token.
- **Custom / Manual:** Starts from an empty configuration for mapping local audio files already stored in Foundry.

### 3. What plays during combat

Attacks play in two steps. The swing, bow draw, or spell cast plays as the roll goes out, and the impact, miss, or critical hit / fumble stinger lands when the outcome resolves.

Damage, healing, and deaths each trigger distinct cues. Ionrift Library maps monsters across 26 creature families so skeletons rattle, beasts snarl, and humanoids grunt or cry out on heavy hits and deaths. Multiple variants can sit on the same event, picked at random on playback so repeated strikes do not loop one clip.

### 4. Override individual weapons and creatures

Resonance checks the narrowest match first: an item override takes priority over the monster family, followed by the weapon category or magic school, and then the base default.

- **Single weapon or actor:** Open any actor or item sheet and use the **Sounds** button in the window header to assign custom clips to that specific sword, spell, or boss.
- **World defaults and volume:** Open **Resonance Calibration** in Module Settings to adjust category volume sliders, timing offsets between impacts and vocals, or default clips across weapon types, spell schools, and monster families.

### 5. Supported game systems

- **D&D 5e:** Automated attack, damage, pain, and death triggers run through **Midi-QOL** (with native attack roll sounds when running core 5e alone).
- **Pathfinder 2e and Daggerheart:** Native support out of the box, including Daggerheart Duality Dice, Hope and Fear rolls, and Fear Tracker thresholds.
- **Other systems:** Pathfinder 1e, Starfinder 1e, D&D 3.5e, Old-School Essentials, Call of Cthulhu 7e, Savage Worlds, WFRP 4e, Cyberpunk RED, and Blades in the Dark work natively. The complete system list is on the [Resonance](/modules/resonance/) page.
