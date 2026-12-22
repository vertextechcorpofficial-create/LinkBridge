// src/app/(public)/layout.tsx
import { connection } from "next/server";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { PublicMotionProvider } from "@/components/shared/MotionContainer";
import { PublicBackgroundWrapper } from "@/components/public/PublicBackgroundWrapper";
import { PublicBootstrapProvider } from "@/components/public/PublicBootstrapProvider";
import { SeasonBanner } from "@/components/public/SeasonBanner";
import { getActiveSeason } from "@/modules/public/site-season/site-season.service";
import {
  getInitialPublicAuthSession,
  getPrimaryPlatformCompanyServer,
} from "@/modules/public/landing-content/server/public-bootstrap.server";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const [initialCompany, initialSession, activeSeason] = await Promise.all([
    getPrimaryPlatformCompanyServer().catch(() => null),
    getInitialPublicAuthSession().catch(() => null),
    getActiveSeason().catch(() => null),
  ]);

  return (
    <PublicMotionProvider>
      <PublicBootstrapProvider
        initialCompany={initialCompany}
        initialSession={initialSession}
      >
        <div className="min-h-dvh text-foreground relative">
          <PublicBackgroundWrapper />
          <div className="relative z-10 flex flex-col min-h-dvh">
            <Header />
            <main className="min-h-dvh pt-24 flex-1">
              <SeasonBanner banner={activeSeason?.banner ?? null} />
              {children}
            </main>
            <Footer />
          </div>
        </div>
      </PublicBootstrapProvider>
    </PublicMotionProvider>
  );
}
