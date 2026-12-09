/**
 * Bundled commodity photographs.
 *
 * Supplied photo set (v9: user-supplied and Unsplash-licensed), centre-cropped square so the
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
  "ajwain": require("@/assets/images/commodities/ajwain.jpg"),
  "bajra": require("@/assets/images/commodities/bajra.jpg"),
  "barley": require("@/assets/images/commodities/barley.jpg"),
  "black-pepper": require("@/assets/images/commodities/black-pepper.jpg"),
  "castor-seed": require("@/assets/images/commodities/castor-seed.jpg"),
  "chana": require("@/assets/images/commodities/chana.jpg"),
  "chana-dal": require("@/assets/images/commodities/chana-dal.jpg"),
  "coriander-seed": require("@/assets/images/commodities/coriander-seed.jpg"),
  "cotton": require("@/assets/images/commodities/cotton.jpg"),
  "cottonseed-oil": require("@/assets/images/commodities/cottonseed-oil.jpg"),
  "cowpea": require("@/assets/images/commodities/cowpea.jpg"),
  "dry-ginger": require("@/assets/images/commodities/dry-ginger.jpg"),
  "fennel": require("@/assets/images/commodities/fennel.jpg"),
  "finger-millet": require("@/assets/images/commodities/finger-millet.jpg"),
  "flaxseed": require("@/assets/images/commodities/flaxseed.jpg"),
  "green-peas": require("@/assets/images/commodities/green-peas.jpg"),
  "groundnut": require("@/assets/images/commodities/groundnut.jpg"),
  "groundnut-oil": require("@/assets/images/commodities/groundnut-oil.jpg"),
  "guar-seed": require("@/assets/images/commodities/guar-seed.jpg"),
  "isabgol": require("@/assets/images/commodities/isabgol.jpg"),
  "jeera": require("@/assets/images/commodities/jeera.jpg"),
  "jowar": require("@/assets/images/commodities/jowar.jpg"),
  "kabuli-chana": require("@/assets/images/commodities/kabuli-chana.jpg"),
  "kapas-narma": require("@/assets/images/commodities/kapas-narma.jpg"),
  "maize": require("@/assets/images/commodities/maize.jpg"),
  "masoor": require("@/assets/images/commodities/masoor.jpg"),
  "masoor-dal": require("@/assets/images/commodities/masoor-dal.jpg"),
  "methi": require("@/assets/images/commodities/methi.jpg"),
  "moong": require("@/assets/images/commodities/moong.jpg"),
  "moong-dal": require("@/assets/images/commodities/moong-dal.jpg"),
  "moth-beans": require("@/assets/images/commodities/moth-beans.jpg"),
  "mustard": require("@/assets/images/commodities/mustard.jpg"),
  "mustard-oil": require("@/assets/images/commodities/mustard-oil.jpg"),
  "nigella": require("@/assets/images/commodities/nigella.jpg"),
  "paddy": require("@/assets/images/commodities/paddy.jpg"),
  "palm-oil": require("@/assets/images/commodities/palm-oil.jpg"),
  "rajma": require("@/assets/images/commodities/rajma.jpg"),
  "red-chilli": require("@/assets/images/commodities/red-chilli.jpg"),
  "rice": require("@/assets/images/commodities/rice.jpg"),
  "safflower": require("@/assets/images/commodities/safflower.jpg"),
  "sesame": require("@/assets/images/commodities/sesame.jpg"),
  "soya-doc": require("@/assets/images/commodities/soya-doc.jpg"),
  "castor-doc": require("@/assets/images/commodities/soya-doc.jpg"),
  "groundnut-doc": require("@/assets/images/commodities/soya-doc.jpg"),
  "mustard-doc": require("@/assets/images/commodities/soya-doc.jpg"),
  "soybean": require("@/assets/images/commodities/soybean.jpg"),
  "soybean-oil": require("@/assets/images/commodities/soybean-oil.jpg"),
  "sugar": require("@/assets/images/commodities/sugar.jpg"),
  "sunflower": require("@/assets/images/commodities/sunflower.jpg"),
  "sunflower-oil": require("@/assets/images/commodities/sunflower-oil.jpg"),
  "taramira": require("@/assets/images/commodities/taramira.jpg"),
  "tur-arhar": require("@/assets/images/commodities/tur-arhar.jpg"),
  "tur-dal": require("@/assets/images/commodities/tur-dal.jpg"),
  "turmeric": require("@/assets/images/commodities/turmeric.jpg"),
  "urad": require("@/assets/images/commodities/urad.jpg"),
  "urad-dal": require("@/assets/images/commodities/urad-dal.jpg"),
  "wheat": require("@/assets/images/commodities/wheat.jpg"),
  "yellow-peas": require("@/assets/images/commodities/yellow-peas.jpg"),
};

export function bundledPhoto(slug?: string | null) {
  return slug ? COMMODITY_PHOTOS[slug] : undefined;
}
