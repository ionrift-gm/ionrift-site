/**
 * Overlay id → shelf art, full cover, description, and short name from packs.json catalogKeys.
 */
import packs from "./packs.json" with { type: "json" };

/** @param {string|null|undefined} image */
function toShelfThumb(image) {
  if (!image) return null;
  const match = String(image).match(/\/img\/packs\/([^/]+?)\.(png|jpe?g|webp)$/i);
  if (!match) return image;
  return `/img/packs/thumbs/${match[1]}.jpg`;
}

const FALLBACKS = {
  "respite-core-overlay": {
    image: "/img/packs/thumbs/respite-core-art.jpg",
    cover: "/img/packs/respite-core-art.webp",
    name: "Respite Core",
    description: "Core terrains, camp events, and resting activities for Ionrift Respite.",
  },
  "respite-core-art-overlay": {
    image: "/img/packs/thumbs/respite-core-art.jpg",
    cover: "/img/packs/respite-core-art.webp",
    name: "Core pack art",
    description: "Terrain banners, station tokens, camp phase images, and crafting icons for Respite.",
  },
  "respite-cooking-overlay": {
    image: "/img/packs/thumbs/respite-core-art.jpg",
    cover: "/img/packs/respite-core-art.webp",
    name: "Core Cooking Pack",
    description: "Campfire recipes, ingredients, and meal buffs for Ionrift Respite.",
  },
  "respite-craft-professions-overlay": {
    image: "/img/packs/thumbs/craft-professions.jpg",
    cover: "/img/packs/craft-professions.webp",
    name: "Craft Professions Pack",
    description: "Downtime crafting professions, tools, and camp station projects for Respite.",
  },
  "quartermaster-core-art-overlay": {
    image: "/img/packs/thumbs/qm-core.jpg",
    cover: "/img/packs/qm-core.webp",
    name: "Quartermaster Core Art",
    description: "Painted item and container icons for Quartermaster Core treasure caches.",
  },
  "quartermaster-frost-stone-overlay": {
    image: "/img/packs/thumbs/frost-stone.jpg",
    cover: "/img/packs/frost-stone.webp",
    name: "Frost & Stone",
    description: "Alpine and subterranean containers, gems, and treasure caches for Quartermaster.",
  },
};

export default function () {
  const map = { ...FALLBACKS };

  for (const pack of packs) {
    const entry = {
      image: toShelfThumb(pack.image) || null,
      cover: pack.image || null,
      name: pack.name || null,
      description: pack.description || null,
    };
    for (const key of pack.catalogKeys || []) {
      map[key] = {
        image: entry.image || map[key]?.image || null,
        cover: entry.cover || map[key]?.cover || null,
        name: map[key]?.name || entry.name,
        description: map[key]?.description || entry.description || null,
      };
    }
  }

  return map;
}
