// src/components/theme/ThemeProvider.tsx
"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { ThemeCurtainProvider } from "./ThemeCurtainProvider";

export default function ThemeProvider({
                                          children,
                                          nonce,
                                      }: {
    children: React.ReactNode;
    nonce?: string;
}) {
    return (
        <NextThemesProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
            nonce={nonce}
        >
            <ThemeCurtainProvider>
                {children}
            </ThemeCurtainProvider>
        </NextThemesProvider>
    );
}
