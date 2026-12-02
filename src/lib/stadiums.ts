/**
 * Stadium photos for the featured matchup card on the home page.
 *
 * A photo shows only when the game's venue has an entry here; otherwise the card stays plain.
 * To add one: put a landscape JPEG or WebP (about 1600px wide, under 300 KB) that ES has the right to
 * publish in `public/stadiums/`, then add the venue name exactly as the stats provider sends it.
 * `credit` is shown on the card, so fill it in whenever the licence asks for attribution.
 * Never add a photo for a demo (fictional) venue.
 */
export interface StadiumPhoto { src: string; credit?: string }

const PHOTOS: Record<string, StadiumPhoto> = {
  // "MetLife Stadium": { src: "/stadiums/metlife-stadium.jpg", credit: "Photo: Name / Agency" },
};

export function stadiumPhoto(venue: string | null | undefined): StadiumPhoto | null {
  return (venue && PHOTOS[venue.trim()]) || null;
}
