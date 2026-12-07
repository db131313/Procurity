/** Hide the global SiteHeader (e.g. homepage full-screen map panel). */

export function hideSiteHeader() {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.hideSiteHeader = "1";
}

export function showSiteHeader() {
  if (typeof document === "undefined") return;
  delete document.documentElement.dataset.hideSiteHeader;
}

export function isSiteHeaderHidden() {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.hideSiteHeader === "1";
}
