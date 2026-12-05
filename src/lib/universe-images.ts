import type { UniverseKey } from "./universe-sections";

export type CampaignPhoto = { jpg: string; webp: string };

/**
 * Campaign photographs, per universe.
 *
 * A universe with a photograph of its own shows it instead of the first
 * piece's cutout: `hero` is the landscape panel of the universe page, `card`
 * the 3:4 portrait of the home doorway. Both come from the same file in
 * `public/campaign`, cropped in the shape each slot draws.
 */
export const UNIVERSE_CAMPAIGN: Partial<
  Record<UniverseKey, { hero: CampaignPhoto; card: CampaignPhoto }>
> = {
  anime: {
    hero: { jpg: "/campaign/anime-section.jpg", webp: "/campaign/anime-section.webp" },
    card: { jpg: "/campaign/anime-world.jpg", webp: "/campaign/anime-world.webp" },
  },
  algeria: {
    hero: { jpg: "/campaign/algeria-section.jpg", webp: "/campaign/algeria-section.webp" },
    card: { jpg: "/campaign/algeria-world.jpg", webp: "/campaign/algeria-world.webp" },
  },
  streetwear: {
    hero: { jpg: "/campaign/streetwear-section.jpg", webp: "/campaign/streetwear-section.webp" },
    card: { jpg: "/campaign/streetwear-world.jpg", webp: "/campaign/streetwear-world.webp" },
  },
  football: {
    hero: { jpg: "/campaign/football-section.jpg", webp: "/campaign/football-section.webp" },
    card: { jpg: "/campaign/football-world.jpg", webp: "/campaign/football-world.webp" },
  },
  fitness: {
    hero: { jpg: "/campaign/fitness-section.jpg", webp: "/campaign/fitness-section.webp" },
    card: { jpg: "/campaign/fitness-world.jpg", webp: "/campaign/fitness-world.webp" },
  },
};
