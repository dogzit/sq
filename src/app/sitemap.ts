import type { MetadataRoute } from "next";
import { appBaseUrl } from "@/lib/app-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = appBaseUrl();
  if (!base) return [];
  return [
    { url: base, priority: 1, alternates: { languages: { mn: base, en: `${base}/?lang=en` } } },
    ...["/class", "/impact", "/help", "/register", "/login", "/terms", "/privacy"].map((path) => ({ url: `${base}${path}` })),
  ];
}
