// src/components/public/PublicFaqAccordion.tsx
"use client";

import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { HelpCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { SlideUp } from "@/components/shared/MotionContainer";
import { ParallaxScaleReveal } from "@/components/public/ParallaxMotion";
import { DEFAULT_AUDIENCE_ROLE_LABELS } from "@/modules/public/landing-content/defaults";
import type { AudienceRole, PublicFaqRecord } from "@/modules/public/landing-content/types";

interface PublicFaqAccordionProps {
  badgeText?: string | null;
  title?: string | null;
  subtitle?: string | null;
  faqs: PublicFaqRecord[];
  maxItems?: number;
  showRoleFilter?: boolean;
  defaultRole?: AudienceRole | "all";
  roleLabels?: Partial<Record<AudienceRole | "all", string>>;
  className?: string;
}

const TAB_SPRING = { type: "spring" as const, stiffness: 420, damping: 32, mass: 0.8 };

export function PublicFaqAccordion({
  badgeText,
  title,
  subtitle,
  faqs,
  maxItems,
  showRoleFilter = false,
  defaultRole = "all",
  roleLabels,
  className = "",
}: PublicFaqAccordionProps) {
  const [selectedRole, setSelectedRole] = useState<AudienceRole | "all">(defaultRole);

  const labels = useMemo(
    () => ({ ...DEFAULT_AUDIENCE_ROLE_LABELS, ...roleLabels }),
    [roleLabels]
  );

  // Deduplicate FAQs by normalized question text so no duplicate questions render
  const uniqueFaqs = useMemo(() => {
    const seen = new Set<string>();
    return faqs.filter((f) => {
      const key = f.question.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [faqs]);

  const availableRoles = useMemo(() => {
    const present = new Set<AudienceRole>(uniqueFaqs.map((f) => f.audience_role));
    const ordered: Array<AudienceRole | "all"> = ["all"];
    (["general", "employee", "employer", "school"] as const).forEach((role) => {
      if (present.has(role)) ordered.push(role);
    });
    return ordered;
  }, [uniqueFaqs]);

  const filteredFaqs = useMemo(() => {
    const list =
      selectedRole === "all"
        ? uniqueFaqs
        : uniqueFaqs.filter(
            (f) => f.audience_role === selectedRole || f.audience_role === "general"
          );
    return maxItems ? list.slice(0, maxItems) : list;
  }, [uniqueFaqs, selectedRole, maxItems]);

  if (uniqueFaqs.length === 0) return null;

  return (
    <section className={`py-14 md:py-20 ${className}`} aria-label={title || "FAQ"}>
      <SlideUp className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-8">
          {badgeText && (
            <Badge
              variant="secondary"
              className="mb-3 py-1 px-3 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold"
            >
              <HelpCircle className="w-3.5 h-3.5 mr-1.5" />
              {badgeText}
            </Badge>
          )}
          {title && (
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground wrap-anywhere">
              {title}
            </h2>
          )}
          {subtitle && (
            <p className="text-sm sm:text-base text-muted-foreground mt-2 wrap-anywhere">
              {subtitle}
            </p>
          )}
        </div>

        {showRoleFilter && availableRoles.length > 2 && (
          <div className="flex justify-center mb-6">
            <div
              role="tablist"
              aria-label="Filter questions by role"
              className="inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-full bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80"
            >
              {availableRoles.map((role) => {
                const isSelected = selectedRole === role;
                return (
                  <button
                    key={role}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedRole(role)}
                    className={`relative px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors duration-200 cursor-pointer ${
                      isSelected
                        ? "text-primary-foreground"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId="public-faq-role-pill"
                        transition={TAB_SPRING}
                        className="absolute inset-0 rounded-full bg-primary shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{labels[role]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <ParallaxScaleReveal>
        <div className="bg-white/85 dark:bg-card/75 backdrop-blur-xl border border-border/80 rounded-2xl px-5 sm:px-7 py-2 shadow-[0_8px_30px_rgba(0,0,0,0.05)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.3)] overflow-hidden">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={selectedRole}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <Accordion type="single" collapsible className="w-full">
                {filteredFaqs.map((faq, idx) => (
                  <AccordionItem
                    key={faq.faq_id ?? `${faq.page_slug}-${idx}`}
                    value={`faq-${faq.faq_id ?? idx}`}
                    className="border-border/60"
                  >
                    <AccordionTrigger className="text-left text-sm sm:text-base font-semibold text-foreground hover:no-underline py-4 wrap-anywhere cursor-pointer">
                      <span className="flex items-center gap-2.5 pr-4">
                        <span>{faq.question}</span>
                        {faq.audience_role !== "general" && (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-medium shrink-0 hidden sm:inline-flex"
                          >
                            {labels[faq.audience_role]}
                          </Badge>
                        )}
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="text-sm text-muted-foreground leading-relaxed pb-4 wrap-anywhere">
                      {faq.answer}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </motion.div>
          </AnimatePresence>
        </div>
        </ParallaxScaleReveal>
      </SlideUp>
    </section>
  );
}
