import type { MetadataRoute } from "next";
import { resolveSiteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = resolveSiteUrl();

  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/favicon.ico",
        "/favicon-96x96.png",
        "/apple-touch-icon.png",
        "/Link-Bridge-icon.png",
      ],
      disallow: [
        "/linkbridge/",
        "/main-dashboard/",
        "/api/",
        "/server-down",
        "/test-background",
        "/auth/",
        "/cancelled",
        "/referral/",
        "/forgot-password",
        "/student-register",
      ],
    },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
