"use client";

import { usePathname } from "next/navigation";
import { NetworkBackground } from "@/components/public/NetworkBackground";
import { SeasonalBackground } from "@/components/seasonal/SeasonalBackground";
import { useThemeSettings } from "@/components/theme/useThemeSettings";

export function PublicBackgroundWrapper() {
  const pathname = usePathname();
  const {
    activeSeasonMotif,
    activeMotifConfig,
    seasonColorSignature,
    showSeasonalDecor,
  } = useThemeSettings();

  // Keep test-background sandbox isolated for evaluating distinct background variants
  if (pathname?.startsWith("/test-background")) {
    return null;
  }

  const useSeasonalBg = Boolean(
    showSeasonalDecor &&
      (activeMotifConfig
        ? activeMotifConfig.background.enabled
        : Boolean(activeSeasonMotif))
  );

  if (useSeasonalBg) {
    return (
      <SeasonalBackground
        config={activeMotifConfig}
        palette={activeSeasonMotif}
        colorSignature={seasonColorSignature}
      />
    );
  }

  return <NetworkBackground />;
}
