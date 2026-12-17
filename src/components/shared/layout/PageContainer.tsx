// src/components/shared/layout/PageContainer.tsx
import * as React from "react";
import { cn } from "@/lib/utils";

interface PageContainerProps extends React.HTMLAttributes<HTMLDivElement> {
    /**
     * "default" centres the content and caps it at 1440px so it stays readable on wide
     * monitors; "full" lets it use the whole width (e.g. for tables or boards).
     */
    width?: "default" | "full";
}

/**
 * The scrolling content area under a portal page header. Rendered as a <div> so it does not
 * nest a second <main> inside SidebarInset's <main> landmark, while keeping id="main-content"
 * and full-bleed backdrop styling. Server-component friendly (no hooks).
 */
export function PageContainer({ width = "default", className, children, ...props }: PageContainerProps) {
    return (
        <div
            id="main-content"
            className={cn(
                "client-canvas min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden md:[scrollbar-gutter:stable]",
                className
            )}
            {...props}
        >
            <div className={cn("w-full p-4 sm:p-8", width === "default" && "mx-auto max-w-[1440px]")}>
                {children}
            </div>
        </div>
    );
}
