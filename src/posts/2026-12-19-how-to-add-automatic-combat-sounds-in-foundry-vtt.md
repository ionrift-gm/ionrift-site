---
title: "How to add automatic combat sounds in Foundry VTT"
description: "Set up Resonance so attacks, hits, misses, crits and deaths play a sound on their own, using a local sound pack, your own files or Syrinscape."
date: 2026-12-19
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
  - "combat sounds"
  - "Foundry audio module"
---

[Resonance](/modules/resonance/) plays combat sounds in Foundry VTT as the rolls happen. A sword swing sounds as the attack is rolled, the hit or miss follows when the result lands, and a critical hit or a fumble adds a stinger on top. Here is how to get it running.

## 1. Install Resonance

Resonance needs [Ionrift Library](/modules/library/) and Foundry v12 or later. Install both from the Foundry module browser, then turn them on under Game Settings > Manage Modules.

## 2. Choose where the sounds come from

Resonance does not include sound files. Open Game Settings > Module Settings > Ionrift Resonance > Configure Audio Mode and pick one of three modes:

- **Ionrift Local SFX** reads a sound pack saved under `ionrift-data/overlays/ionrift-resonance/`. Put the pack there, reload the world, select this mode and apply the preset. Resonance Core, a free pack of combat, spell and creature sounds for D&D 5e, Pathfinder 2e and Daggerheart, is on the [Packs](/overlay-shelf/) page. Its audio is AI-generated.
- **Syrinscape Web API** streams sounds from your own Syrinscape account, using your personal auth token.
- **Custom / Manual** starts with a blank setup, so you can point Resonance at your own sound files.

Save the mode when you are done.

## 3. Try it in combat

Roll an attack. You should hear the swing, then the hit or the miss. Damage, healing and deaths each have their own sound, and creatures add grunts, screams and death cries that depend on their type.

## 4. Change individual sounds

Every actor and item sheet has a Sounds button for your own bindings. For wider changes, open Resonance Calibration in the module settings, where sounds are grouped by combat events, weapon types, spells and monsters. An override on an item beats the monster family, which beats the weapon category, which beats the core fallback.

The [Resonance page](/modules/resonance/) lists the supported game systems.
