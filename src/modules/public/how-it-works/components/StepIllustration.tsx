// src/modules/public/how-it-works/components/StepIllustration.tsx
"use client";

import Image from "next/image";
import { ROLE_THEME } from "../theme";
import type { RoleKey } from "../types";

interface Props {
  src: string;
  alt: string;
  roleKey: RoleKey;
}

export function StepIllustration({ src, alt, roleKey }: Props) {
  return (
    <div
      className={`relative w-full aspect-[4/3] max-h-80 overflow-hidden rounded-3xl border border-border/80 bg-gradient-to-br ${ROLE_THEME[roleKey].panel} dark:from-slate-900/80 dark:via-card/85 dark:to-slate-900/70 backdrop-blur-xl p-5 sm:p-6 group shadow-[0_8px_28px_rgba(0,0,0,0.05)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.35)]`}
    >
      <div className="relative w-full h-full rounded-2xl bg-white/75 dark:bg-slate-950/55 border border-white/50 dark:border-white/10 p-3 flex items-center justify-center overflow-hidden">
        <div className="relative w-full h-full">
          <Image
            src={src}
            alt={alt}
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-contain transition-transform duration-300 motion-safe:group-hover:scale-105 dark:brightness-95 dark:contrast-95"
          />
        </div>
      </div>
    </div>
  );
}
