"use client";

import React from "react";
import { motion } from "framer-motion";

/**
 * PublicTemplate: Provides hardware-accelerated smooth entry transitions
 * across all public pages (/find-jobs, /companies, /how-it-works, /career-advice,
 * /about-us, /contact-us, /login, /signup, etc.) without re-rendering the layout
 * or the background canvas.
 */
export default function PublicTemplate({
  children,
}: {
  readonly children: React.ReactNode;
}) {
  return (
    <motion.div
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      className="w-full flex-1 flex flex-col"
    >
      {children}
    </motion.div>
  );
}
