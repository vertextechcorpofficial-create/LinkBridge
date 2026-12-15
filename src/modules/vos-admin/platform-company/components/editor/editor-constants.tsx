"use client";

import React from "react";
import {
  Building2,
  HeartHandshake,
  ShieldCheck,
  Zap,
  Award,
  Users,
  Star,
  Globe,
  Sparkles,
  Briefcase,
  Target,
} from "lucide-react";
import type {
  PlatformCompany,
  PlatformCompanyValue,
} from "../../types/platformCompany.types";

export const AVAILABLE_ICONS = [
  { label: "Heart Handshake", value: "HeartHandshake", icon: HeartHandshake },
  { label: "Shield Check", value: "ShieldCheck", icon: ShieldCheck },
  { label: "Zap (Speed)", value: "Zap", icon: Zap },
  { label: "Award (Quality)", value: "Award", icon: Award },
  { label: "Users (Community)", value: "Users", icon: Users },
  { label: "Star (Excellence)", value: "Star", icon: Star },
  { label: "Globe (Global)", value: "Globe", icon: Globe },
  { label: "Target (Precision)", value: "Target", icon: Target },
  { label: "Sparkles (Innovation)", value: "Sparkles", icon: Sparkles },
  { label: "Briefcase (Work)", value: "Briefcase", icon: Briefcase },
  { label: "Building (Enterprise)", value: "Building2", icon: Building2 },
];

export const COLOR_THEMES = [
  { label: "Blue", value: "bg-blue-500/10 text-blue-500 border-blue-500/20" },
  { label: "Emerald", value: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" },
  { label: "Amber", value: "bg-amber-500/10 text-amber-500 border-amber-500/20" },
  { label: "Purple", value: "bg-purple-500/10 text-purple-500 border-purple-500/20" },
  { label: "Rose", value: "bg-rose-500/10 text-rose-500 border-rose-500/20" },
  { label: "Sky", value: "bg-sky-500/10 text-sky-500 border-sky-500/20" },
];

export const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB size limit
export const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/svg+xml",
];

export const isUploadedIcon = (iconStr?: string | null): boolean => {
  if (!iconStr) return false;
  return (
    iconStr.startsWith("http://") ||
    iconStr.startsWith("https://") ||
    iconStr.startsWith("/api/assets/") ||
    iconStr.startsWith("/") ||
    iconStr.startsWith("data:") ||
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(iconStr)
  );
};

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_CHARS_REGEX = /[^0-9+\s\-()]/g;

export function extractInitialValues(company: PlatformCompany): PlatformCompanyValue[] {
  const normalize = (v: PlatformCompanyValue, idx: number): PlatformCompanyValue => ({
    id: v.id,
    company_id: v.company_id,
    title: (v.title || `Core Value #${idx + 1}`).slice(0, 50),
    description: (v.description || v.desc || "").slice(0, 200),
    desc: (v.description || v.desc || "").slice(0, 200),
    icon_name: v.icon_name || (typeof v.icon === "string" ? v.icon : "HeartHandshake"),
    icon: v.icon_name || (typeof v.icon === "string" ? v.icon : "HeartHandshake"),
    color: v.color || COLOR_THEMES[idx % COLOR_THEMES.length].value,
    display_order: typeof v.display_order === "number" ? v.display_order : idx + 1,
    is_active: v.is_active !== false && Number(v.is_active) !== 0,
  });

  if (Array.isArray(company.values) && company.values.length > 0) {
    return company.values.slice(0, 4).map(normalize);
  }
  const metaValues = (company.metadata as Record<string, unknown> | null)?.values;
  if (Array.isArray(metaValues) && metaValues.length > 0) {
    return (metaValues as PlatformCompanyValue[]).slice(0, 4).map(normalize);
  }
  return [
    {
      title: "People First",
      description: "We put job seekers and employers at the center of every product decision we make.",
      desc: "We put job seekers and employers at the center of every product decision we make.",
      icon_name: "HeartHandshake",
      icon: "HeartHandshake",
      color: "bg-rose-500/10 text-rose-500 border-rose-500/20",
      display_order: 1,
      is_active: true,
    },
    {
      title: "Trust & Safety",
      description: "Every listing is verified. We work hard to keep our platform free from scams and bad actors.",
      desc: "Every listing is verified. We work hard to keep our platform free from scams and bad actors.",
      icon_name: "ShieldCheck",
      icon: "ShieldCheck",
      color: "bg-blue-500/10 text-blue-500 border-blue-500/20",
      display_order: 2,
      is_active: true,
    },
    {
      title: "Speed Matters",
      description: "Hiring moves fast. Our platform is designed to match candidates and companies in days, not months.",
      desc: "Hiring moves fast. Our platform is designed to match candidates and companies in days, not months.",
      icon_name: "Zap",
      icon: "Zap",
      color: "bg-amber-500/10 text-amber-500 border-amber-500/20",
      display_order: 3,
      is_active: true,
    },
    {
      title: "Quality over Quantity",
      description: "Smart role matching means fewer irrelevant applications and higher placement satisfaction.",
      desc: "Smart role matching means fewer irrelevant applications and higher placement satisfaction.",
      icon_name: "Award",
      icon: "Award",
      color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
      display_order: 4,
      is_active: true,
    },
  ];
}

export function CharCounter({ current = 0, max }: { current?: number; max: number }) {
  const isNear = current > max * 0.85;
  const isMax = current >= max;
  return (
    <span
      className={`text-[10px] font-mono transition-colors ${
        isMax ? "text-destructive font-semibold" : isNear ? "text-amber-500" : "text-muted-foreground"
      }`}
    >
      {current}/{max}
    </span>
  );
}
