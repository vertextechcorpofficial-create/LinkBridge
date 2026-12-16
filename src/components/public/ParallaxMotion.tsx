// src/components/public/ParallaxMotion.tsx
"use client";

import React, { useEffect, useRef, useSyncExternalStore } from "react";
import {
  motion,
  useScroll,
  useTransform,
  useSpring,
  useMotionValue,
  useMotionTemplate,
  useReducedMotion,
  useInView,
  animate,
} from "framer-motion";

// Centralized tuning profile (Balanced / Smooth)
const MOTION_TUNING = {
  spring: { stiffness: 140, damping: 24, mass: 0.35 },
  tiltSpring: { stiffness: 260, damping: 24, mass: 0.4 },
  maxTiltDeg: 3.5,
  heroLiftPx: 48,
  orbPrimaryTravelPx: 75,
  orbSecondaryTravelPx: -46,
  scaleRevealStart: 0.95,
  scaleRevealLiftPx: 28,
} as const;

function subscribeDesktopMedia(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(min-width: 768px)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getDesktopMediaSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(min-width: 768px)").matches;
}

function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopMediaSnapshot,
    () => false
  );
}

/**
 * Slim glowing gradient scroll progress beam pinned at the top edge of the viewport.
 */
export function ScrollProgressBeam() {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  if (prefersReduced) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="fixed top-0 left-0 right-0 h-[2.5px] origin-left z-50 pointer-events-none bg-gradient-to-r from-primary via-[var(--season-via)] to-[var(--season-to)] shadow-[0_0_12px_var(--season-glow)]"
    />
  );
}

/**
 * Multi-layer parallax hero stage: content gently elevates & scales as you scroll
 * past the fold while subtle translucent glass depth rings drift at opposing speeds
 * over the existing NetworkBackground canvas.
 */
export function ParallaxHeroStage({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const isDesktop = useIsDesktop();
  const active = !prefersReduced && isDesktop;

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const smoothProgress = useSpring(scrollYProgress, MOTION_TUNING.spring);
  const contentY = useTransform(
    smoothProgress,
    [0, 1],
    [0, -MOTION_TUNING.heroLiftPx]
  );
  const contentScale = useTransform(smoothProgress, [0, 1], [1, 0.965]);
  const contentOpacity = useTransform(smoothProgress, [0, 0.85, 1], [1, 0.82, 0.45]);

  const orbLeftY = useTransform(
    smoothProgress,
    [0, 1],
    [0, MOTION_TUNING.orbPrimaryTravelPx]
  );
  const orbRightY = useTransform(
    smoothProgress,
    [0, 1],
    [0, MOTION_TUNING.orbSecondaryTravelPx]
  );
  const ringRotate = useTransform(smoothProgress, [0, 1], [0, 28]);

  return (
    <div ref={containerRef} className={`relative overflow-x-clip ${className}`}>
      {/* Subtle opposing-speed translucent glass rings/auras harmonizing with NetworkBackground */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden -z-10"
      >
        <motion.div
          style={active ? { y: orbLeftY } : undefined}
          className="absolute -top-20 -left-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-gradient-to-br from-blue-500/12 via-sky-400/8 to-transparent blur-3xl will-change-transform"
        />
        <motion.div
          style={active ? { y: orbRightY } : undefined}
          className="absolute top-12 -right-24 w-80 h-80 sm:w-[26rem] sm:h-[26rem] rounded-full bg-gradient-to-bl from-purple-500/12 via-indigo-500/8 to-transparent blur-3xl will-change-transform"
        />
        <motion.div
          style={active ? { y: orbLeftY, rotate: ringRotate } : undefined}
          className="hidden md:block absolute top-10 left-1/2 -translate-x-1/2 w-[38rem] h-[38rem] rounded-full border border-primary/[0.07] dark:border-sky-400/[0.08] will-change-transform"
        />
      </div>

      <motion.div
        style={
          active
            ? { y: contentY, scale: contentScale, opacity: contentOpacity }
            : undefined
        }
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Scroll-linked vertical parallax wrapper for differential column depth.
 * Automatically disables on mobile (< md) and prefers-reduced-motion.
 */
export function ParallaxDepth({
  children,
  offset = 24,
  className = "",
}: {
  children: React.ReactNode;
  offset?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const isDesktop = useIsDesktop();
  const active = !prefersReduced && isDesktop;

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const smooth = useSpring(scrollYProgress, MOTION_TUNING.spring);
  const y = useTransform(smooth, [0, 1], [offset, -offset]);

  return (
    <div ref={ref} className={className}>
      <motion.div style={active ? { y } : undefined} className="h-full will-change-transform">
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Continuous scroll-driven reveal that smoothly brings centerpiece glass
 * containers into focus (scale + lift + opacity) as they enter the viewport.
 */
export function ParallaxScaleReveal({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "start 0.65"],
  });

  const smooth = useSpring(scrollYProgress, MOTION_TUNING.spring);
  const scale = useTransform(smooth, [0, 1], [MOTION_TUNING.scaleRevealStart, 1]);
  const y = useTransform(smooth, [0, 1], [MOTION_TUNING.scaleRevealLiftPx, 0]);
  const opacity = useTransform(smooth, [0, 0.5, 1], [0.45, 0.88, 1]);

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={ref} className={className}>
      <motion.div
        style={{ scale, y, opacity }}
        className="will-change-transform"
      >
        {children}
      </motion.div>
    </div>
  );
}

/**
 * Interactive frosted-glass card surface with cursor-tracking specular sheen
 * and optional micro-3D tilt (desktop mouse only; zero React re-renders).
 */
export function GlassSpotlightCard({
  children,
  className = "",
  enableTilt = true,
}: {
  children: React.ReactNode;
  className?: string;
  enableTilt?: boolean;
}) {
  const prefersReduced = useReducedMotion();
  const isDesktop = useIsDesktop();
  const interactive = !prefersReduced && isDesktop;

  const mouseX = useMotionValue(50);
  const mouseY = useMotionValue(50);
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const sheenOpacity = useMotionValue(0);

  const rotateX = useSpring(rawRotateX, MOTION_TUNING.tiltSpring);
  const rotateY = useSpring(rawRotateY, MOTION_TUNING.tiltSpring);

  const spotlightBg = useMotionTemplate`radial-gradient(360px circle at ${mouseX}% ${mouseY}%, var(--season-glow), transparent 65%)`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || e.pointerType !== "mouse") return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const px = ((e.clientX - rect.left) / rect.width) * 100;
    const py = ((e.clientY - rect.top) / rect.height) * 100;
    mouseX.set(px);
    mouseY.set(py);
    sheenOpacity.set(1);

    if (enableTilt) {
      const normX = (px - 50) / 50; // -1 to 1
      const normY = (py - 50) / 50; // -1 to 1
      rawRotateY.set(normX * MOTION_TUNING.maxTiltDeg);
      rawRotateX.set(-normY * MOTION_TUNING.maxTiltDeg);
    }
  };

  const handlePointerLeave = () => {
    sheenOpacity.set(0);
    rawRotateX.set(0);
    rawRotateY.set(0);
  };

  return (
    <motion.div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={
        interactive && enableTilt
          ? {
              rotateX,
              rotateY,
              transformPerspective: 950,
            }
          : undefined
      }
      className={`relative overflow-hidden will-change-transform ${className}`}
    >
      {interactive && (
        <motion.div
          aria-hidden="true"
          style={{
            background: spotlightBg,
            opacity: sheenOpacity,
          }}
          className="pointer-events-none absolute inset-0 z-20 rounded-[inherit] transition-opacity duration-300"
        />
      )}
      {children}
    </motion.div>
  );
}

/**
 * Smoothly counts up live numeric metrics when scrolled into view using direct
 * textContent updates (zero React re-renders per frame). Passes non-numeric
 * custom labels through untouched.
 */
export function AnimatedMetricValue({
  value,
  isLive,
  className = "",
}: {
  value: string;
  isLive: boolean;
  className?: string;
}) {
  const spanRef = useRef<HTMLSpanElement>(null);
  const inView = useInView(spanRef, { once: true, amount: "some" });
  const prefersReduced = useReducedMotion();

  const numericTarget = isLive ? Number(value.replace(/,/g, "")) : NaN;
  const shouldAnimate =
    isLive &&
    !prefersReduced &&
    Number.isFinite(numericTarget) &&
    numericTarget > 0;

  useEffect(() => {
    if (!inView || !shouldAnimate || !spanRef.current) return;
    const node = spanRef.current;

    const controls = animate(0, numericTarget, {
      duration: 0.9,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (latest) => {
        node.textContent = Math.round(latest).toLocaleString();
      },
      onComplete: () => {
        node.textContent = numericTarget.toLocaleString();
      },
    });

    return () => controls.stop();
  }, [inView, shouldAnimate, numericTarget]);

  return (
    <span ref={spanRef} className={className}>
      {value}
    </span>
  );
}
