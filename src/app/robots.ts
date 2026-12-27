import type { MetadataRoute } from "next";
import { addressForPeople } from "@/lib/app-url";

/** Pages for one person say noindex themselves. They stay open here, or Messenger could not show the preview of a team link. */
export default function robots(): MetadataRoute.Robots {
  const base = addressForPeople();
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    ...(base && { sitemap: `${base}/sitemap.xml` }),
  };
}
