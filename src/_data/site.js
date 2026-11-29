/**
 * Global site data. Override IONRIFT_MEDIA_BASE for a different GCS bucket or prefix.
 */
const isStaging = process.env.STAGING === "1";
const siteUrl = (
  process.env.SITE_URL ||
  (isStaging ? "https://staging.ionrift.cloud" : "https://ionrift.cloud")
).replace(/\/+$/, "");

export default {
  name: "Ionrift Workshop",
  isStaging,
  url: siteUrl,
  author: {
    name: "The Austere Maker",
    url: siteUrl,
  },
  get mediaBaseUrl() {
    return (
      process.env.IONRIFT_MEDIA_BASE ||
      "https://storage.googleapis.com/ionrift-media"
    );
  },
  get year() {
    return new Date().getFullYear();
  },
  /** GA4 measurement ID. Disabled on staging; only loaded after analytics consent in prod. */
  gaId: isStaging ? "" : "G-65B9N0FZC0",
  contactEmail: "ionrift.gm@gmail.com",
  patreonUrl: "https://www.patreon.com/c/Ionrift",
  youtube: "https://www.youtube.com/@IonRift-workshop",
  patreonPackCollectionUrl:
    "https://www.patreon.com/collection/2079931?view=expanded",
  myContentUrl: `${siteUrl}/overlay-shelf/`,
  overlayShelfUrl: `${siteUrl}/overlay-shelf/`,
};
