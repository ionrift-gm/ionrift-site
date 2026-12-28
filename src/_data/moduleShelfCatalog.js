/**
 * Modules listed on the Module Shelf (Foundry install desk + searchable workshop catalogue).
 */
import { readFileSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { webp } from "../../lib/webp.js";

const modules = JSON.parse(
  readFileSync(join(dirname(fileURLToPath(import.meta.url)), "modules.json"), "utf8"),
);

export default function () {
  return modules
    .filter((m) => m.status !== "retired")
    .sort((a, b) => {
      const roadA = a.status === "roadmap" ? 1 : 0;
      const roadB = b.status === "roadmap" ? 1 : 0;
      if (roadA !== roadB) return roadA - roadB;
      return (a.shelfOrder ?? a.order ?? 0) - (b.shelfOrder ?? b.order ?? 0);
    })
    .map((m) => {
      const method = m.install?.method || null;
      const packageId = m.install?.moduleId || `ionrift-${m.id}`;
      return {
        id: m.id,
        packageId,
        name: m.name,
        tagline: m.tagline || "",
        description: m.description || "",
        highlights: Array.isArray(m.highlights) ? m.highlights : [],
        compatibility: m.compatibility || null,
        status: m.status || "released",
        tier: m.tier || "free",
        icon: webp(m.icon) || null,
        accent: m.accent || null,
        method,
        minTier: m.install?.minTier || (method === "patreon-manifest" ? "Acolyte" : null),
        label: m.install?.label || "Install",
        manifest: m.install?.manifest || null,
        foundryPackage: m.links?.foundryPackage || null,
        github: m.links?.github || null,
        patreon: m.links?.patreon || null,
        detailUrl: m.detailUrl || (m.detail ? `/modules/${m.id}/` : null),
        accessLabel: m.accessLabel || null,
      };
    });
}
