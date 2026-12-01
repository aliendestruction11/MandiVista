/**
 * Bundled commodity photographs.
 *
 * Freely licensed Wikimedia Commons photographs, centre-cropped square so the
 * commodity fills the round thumbnail. These are the default; a photo uploaded
 * by an admin (`photo_url` on the commodity) always wins, so any of them can be
 * replaced per commodity without a release.
 *
 * Attribution and licences: design-references/PHOTO_CREDITS.md
 *
 * React Native resolves assets at build time, so this must be a static map:
 * a computed require() would not bundle.
 */
export const COMMODITY_PHOTOS: Record<string, number> = {
  barley: require("@/assets/images/commodities/barley.jpg"),
  chana: require("@/assets/images/commodities/chana.jpg"),
  "coriander-seed": require("@/assets/images/commodities/coriander-seed.jpg"),
  fennel: require("@/assets/images/commodities/fennel.jpg"),
  jeera: require("@/assets/images/commodities/jeera.jpg"),
  maize: require("@/assets/images/commodities/maize.jpg"),
  moong: require("@/assets/images/commodities/moong.jpg"),
  "red-chilli": require("@/assets/images/commodities/red-chilli.jpg"),
  "tur-arhar": require("@/assets/images/commodities/tur-arhar.jpg"),
  turmeric: require("@/assets/images/commodities/turmeric.jpg"),
  urad: require("@/assets/images/commodities/urad.jpg"),
};

export function bundledPhoto(slug?: string | null) {
  return slug ? COMMODITY_PHOTOS[slug] : undefined;
}
