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
  bajra: require("@/assets/images/commodities/bajra.jpg"),
  "black-pepper": require("@/assets/images/commodities/black-pepper.jpg"),
  "chana-dal": require("@/assets/images/commodities/chana-dal.jpg"),
  cotton: require("@/assets/images/commodities/cotton.jpg"),
  cowpea: require("@/assets/images/commodities/cowpea.jpg"),
  "dry-ginger": require("@/assets/images/commodities/dry-ginger.jpg"),
  "finger-millet": require("@/assets/images/commodities/finger-millet.jpg"),
  flaxseed: require("@/assets/images/commodities/flaxseed.jpg"),
  "green-peas": require("@/assets/images/commodities/green-peas.jpg"),
  groundnut: require("@/assets/images/commodities/groundnut.jpg"),
  "guar-seed": require("@/assets/images/commodities/guar-seed.jpg"),
  isabgol: require("@/assets/images/commodities/isabgol.jpg"),
  jowar: require("@/assets/images/commodities/jowar.jpg"),
  "kabuli-chana": require("@/assets/images/commodities/kabuli-chana.jpg"),
  "cottonseed-oil": require("@/assets/images/commodities/cottonseed-oil.jpg"),
  "mustard-oil": require("@/assets/images/commodities/mustard-oil.jpg"),
  nigella: require("@/assets/images/commodities/nigella.jpg"),
  paddy: require("@/assets/images/commodities/paddy.jpg"),
  rajma: require("@/assets/images/commodities/rajma.jpg"),
  rice: require("@/assets/images/commodities/rice.jpg"),
  safflower: require("@/assets/images/commodities/safflower.jpg"),
  sesame: require("@/assets/images/commodities/sesame.jpg"),
  "soya-doc": require("@/assets/images/commodities/soya-doc.jpg"),
  taramira: require("@/assets/images/commodities/taramira.jpg"),
  "urad-dal": require("@/assets/images/commodities/urad-dal.jpg"),
  wheat: require("@/assets/images/commodities/wheat.jpg"),
  "yellow-peas": require("@/assets/images/commodities/yellow-peas.jpg"),
  "kapas-narma": require("@/assets/images/commodities/cotton.jpg"),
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
