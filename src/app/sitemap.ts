import type { MetadataRoute } from "next";

import { pages, site } from "@/data/site";
import { items } from "@/data/items";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = [...pages.map((p) => p.href), ...Object.keys(items).map((i) => `/drivers/${i}`)];
  return routes.map((r) => ({ url: `${site.url}${r === "/" ? "" : r}`, changeFrequency: "daily" }));
}
