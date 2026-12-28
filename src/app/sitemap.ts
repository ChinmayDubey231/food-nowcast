import type { MetadataRoute } from "next";

import { pages, site } from "@/data/site";
import { items } from "@/data/items";
import { itemsWithPages } from "@/lib/pipeline/item";
import { pipelineData } from "@/lib/pipeline/load";
import { dataMode } from "@/lib/pipeline/mode";

export default function sitemap(): MetadataRoute.Sitemap {
  const slugs =
    dataMode() === "pipeline" ? itemsWithPages(pipelineData()).map((i) => i.slug) : Object.keys(items);
  const routes = [...pages.map((p) => p.href), ...slugs.map((i) => `/drivers/${i}`)];
  return routes.map((r) => ({ url: `${site.url}${r === "/" ? "" : r}`, changeFrequency: "daily" }));
}
