// src/app/layout.tsx
import type { Metadata } from "next"
import { headers } from "next/headers"
import { Geist, Geist_Mono } from "next/font/google"
import "sonner/dist/styles.css"
import "./globals.css"
import { config } from '@fortawesome/fontawesome-svg-core'
import '@fortawesome/fontawesome-svg-core/styles.css'
config.autoAddCss = false

import ThemeProvider from "@/components/theme/ThemeProvider"
import ThemeSettingsProvider from "@/components/theme/ThemeSettingsProvider"
import { RealtimeProvider } from "@/modules/shared/providers/RealtimeProvider"
import { Toaster } from "@/components/ui/sonner"
import TopProgressBar from "@/components/shared/TopProgressBar"
import RouteFetchGuard from "@/components/shared/RouteFetchGuard"
import { NonceProvider } from "@/components/shared/NonceProvider"
import { SeasonPreviewBar } from "@/components/seasonal/SeasonPreviewBar"
import { getActiveSeason } from "@/modules/public/site-season/site-season.service"
import { resolveMetadataBase } from "@/lib/seo"

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
})

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
})

export const metadata: Metadata = {
    metadataBase: resolveMetadataBase(),
    title: "LinkBridge",
    description: "Connect with verified employers, explore job openings across the Philippines, and build your verified career profile on LinkBridge.",
    icons: {
        icon: [
            { url: "/favicon.ico", sizes: "any" },
            { url: "/favicon-96x96.png", type: "image/png", sizes: "96x96" },
        ],
        apple: [
            { url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" },
        ],
    },
}

export default async function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode
}>) {
    const nonce = (await headers()).get("x-nonce") ?? undefined
    const activeSeason = await getActiveSeason()

    return (
        <html
            lang="en"
            data-palette={activeSeason?.paletteKey}
            data-season-decor={activeSeason?.decorEnabled ? "on" : undefined}
            suppressHydrationWarning
        >
            <head>
                {activeSeason?.customCss && (
                    <style
                        id="lb-custom-season"
                        nonce={nonce}
                        dangerouslySetInnerHTML={{ __html: activeSeason.customCss }}
                    />
                )}
            </head>
            <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
                <NonceProvider nonce={nonce}>
                    <ThemeProvider nonce={nonce}>
                    <TopProgressBar />
                    <RouteFetchGuard />
                    <ThemeSettingsProvider
                        seasonKey={activeSeason?.seasonKey ?? null}
                        seasonId={activeSeason?.paletteKey ?? null}
                        seasonMotif={activeSeason?.motifKey ?? null}
                        seasonMotifConfig={activeSeason?.motifConfig ?? null}
                        seasonDecorEnabled={activeSeason?.decorEnabled ?? false}
                        seasonColorSignature={
                            activeSeason
                                ? `${activeSeason.paletteKey}:${activeSeason.customCss ?? ""}`
                                : null
                        }
                    >
                        <RealtimeProvider>
                            {children}
                        </RealtimeProvider>
                        {activeSeason?.isPreview && (
                            <SeasonPreviewBar seasonKey={activeSeason.seasonKey} />
                        )}
                    </ThemeSettingsProvider>

                    {/* Global toast host (Sonner / shadcn) — offset below sticky mobile header */}
                    <Toaster
                        position="top-right"
                        mobileOffset={{ top: "4.5rem", left: "1rem", right: "1rem" }}
                    />
                    </ThemeProvider>
                </NonceProvider>
            </body>
        </html>
    )
}
