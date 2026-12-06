const DEFAULT_PROD_WEBSITE_URL = "https://bigg.akahelix.com";

/** Build a link back to the public BIGG marketing website using `VITE_WEBSITE_URL` when configured. */
export function getWebsiteUrl(path = "/"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const raw = (import.meta.env as Record<string, string | undefined>)["VITE_WEBSITE_URL"];
  const base = raw?.trim().replace(/\/+$/, "");
  if (base) return `${base}${normalized}`;
  if (import.meta.env.DEV) return `http://localhost:5173${normalized}`;
  return `${DEFAULT_PROD_WEBSITE_URL}${normalized}`;
}
