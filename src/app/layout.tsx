// src/app/layout.tsx
import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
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
import { getActiveSeason } from "@/modules/public/site-season/site-season.service"

const geistSans = Geist({
    variable: "--font-geist-sans",
    subsets: ["latin"],
})

const geistMono = Geist_Mono({
    variable: "--font-geist-mono",
    subsets: ["latin"],
})

function resolveMetadataBase(): URL {
    const raw = (
        process.env.NEXT_PUBLIC_SITE_URL ||
        process.env.NEXT_PUBLIC_APP_URL ||
        "http://localhost:4000"
    )
        .split("#")[0]
        .trim()
    try {
        return new URL(raw)
    } catch {
        return new URL("http://localhost:4000")
    }
}

export const metadata: Metadata = {
    metadataBase: resolveMetadataBase(),
    title: "LinkBridge",
    description: "Connect verified employees, hiring companies, and academic institutions.",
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
                        dangerouslySetInnerHTML={{ __html: activeSeason.customCss }}
                    />
                )}
            </head>
            <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
                <ThemeProvider>
                    <TopProgressBar />
                    <RouteFetchGuard />
                    <ThemeSettingsProvider
                        seasonId={activeSeason?.paletteKey ?? null}
                        seasonMotif={activeSeason?.motifKey ?? null}
                        seasonMotifConfig={activeSeason?.motifConfig ?? null}
                        seasonDecorEnabled={activeSeason?.decorEnabled ?? false}
                    >
                        <RealtimeProvider>
                            {children}
                        </RealtimeProvider>
                    </ThemeSettingsProvider>

                    {/* Global toast host (Sonner / shadcn) — offset below sticky mobile header */}
                    <Toaster
                        position="top-right"
                        mobileOffset={{ top: "4.5rem", left: "1rem", right: "1rem" }}
                    />
                </ThemeProvider>
            </body>
        </html>
    )
}
