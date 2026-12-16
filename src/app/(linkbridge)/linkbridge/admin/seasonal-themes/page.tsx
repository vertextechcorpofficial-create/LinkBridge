// src/app/(linkbridge)/linkbridge/admin/seasonal-themes/page.tsx
import type { Metadata } from "next";
import { SeasonalThemesPage } from "@/modules/vos-admin/seasonal-themes";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Seasonal Themes | LinkBridge Admin",
  description: "Schedule holiday and event color themes across LinkBridge.",
};

export default function AdminSeasonalThemesPage() {
  return <SeasonalThemesPage />;
}
