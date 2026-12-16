// src/modules/vos-admin/landing-content/LandingContentModule.tsx
"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  Layers,
  HelpCircle,
  Map as MapIcon,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { TrustedEmployersConfigurator } from "./components/TrustedEmployersConfigurator";
import { FeaturedJobsConfigurator } from "./components/FeaturedJobsConfigurator";
import type {
  AudienceRole,
  FaqPageSlug,
  PublicFaqRecord,
  PublicPageSectionRecord,
  PublicPageSlug,
  PublicRoleGuideStepRecord,
  RoleGuideKey,
} from "@/modules/public/landing-content/types";

type AdminSection = PublicPageSectionRecord & { source?: "database" | "default" };
type AdminStep = PublicRoleGuideStepRecord & { source?: "database" | "default" };

const PAGE_LABELS: Record<PublicPageSlug, { label: string; route: string }> = {
  home: { label: "Homepage", route: "/" },
  "how-it-works": { label: "How It Works", route: "/how-it-works" },
  "about-us": { label: "About Us", route: "/about-us" },
  companies: { label: "Companies", route: "/companies" },
  "career-advice": { label: "Career Advice", route: "/career-advice" },
  "contact-us": { label: "Contact Us", route: "/contact-us" },
  "find-jobs": { label: "Find Jobs", route: "/find-jobs" },
};

const ROLE_LABELS: Record<RoleGuideKey, string> = {
  employee: "Job Seeker / Employee",
  employer: "Employer / Company",
  school: "School / Institution",
};

const FAQ_PAGE_OPTIONS: Array<{ value: FaqPageSlug; label: string }> = [
  { value: "all", label: "All Ecosystem Pages" },
  { value: "home", label: "Homepage (/)" },
  { value: "how-it-works", label: "How It Works" },
  { value: "contact-us", label: "Contact Us" },
  { value: "about-us", label: "About Us" },
];

const AUDIENCE_OPTIONS: Array<{ value: AudienceRole; label: string }> = [
  { value: "general", label: "General (All Roles)" },
  { value: "employee", label: "Job Seekers" },
  { value: "employer", label: "Employers" },
  { value: "school", label: "Schools" },
];

export default function LandingContentModule() {
  const [activeTab, setActiveTab] = useState("sections");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Tables availability flags
  const [tablesReady, setTablesReady] = useState({
    sections: true,
    faqs: true,
    roleGuides: true,
  });

  // 1. Page Sections state
  const [sections, setSections] = useState<AdminSection[]>([]);
  const [selectedPage, setSelectedPage] = useState<PublicPageSlug>("home");
  const [selectedSectionKey, setSelectedSectionKey] = useState<string>("hero");
  const [sectionForm, setSectionForm] = useState<{
    badge_text: string;
    title: string;
    subtitle: string;
    is_visible: boolean;
    status: "PUBLISHED" | "DRAFT";
    display_order: number;
    contentJsonText: string;
  }>({
    badge_text: "",
    title: "",
    subtitle: "",
    is_visible: true,
    status: "PUBLISHED",
    display_order: 0,
    contentJsonText: "{}",
  });

  // 2. FAQs state
  const [faqs, setFaqs] = useState<PublicFaqRecord[]>([]);
  const [editingFaqId, setEditingFaqId] = useState<number | "new" | null>(null);
  const [faqForm, setFaqForm] = useState<{
    page_slug: FaqPageSlug;
    audience_role: AudienceRole;
    question: string;
    answer: string;
    display_order: number;
    is_active: boolean;
  }>({
    page_slug: "all",
    audience_role: "general",
    question: "",
    answer: "",
    display_order: 1,
    is_active: true,
  });

  // 3. Role Guides state
  const [stepsByRole, setStepsByRole] = useState<Record<RoleGuideKey, AdminStep[]>>({
    employee: [],
    employer: [],
    school: [],
  });
  const [selectedGuideRole, setSelectedGuideRole] = useState<RoleGuideKey>("employee");
  const [selectedStepNum, setSelectedStepNum] = useState<number>(1);
  const [stepForm, setStepForm] = useState<{
    title: string;
    status_chip: string;
    estimated_time: string;
    description: string;
    outcome: string;
    requirementsText: string;
    cta_label: string;
    cta_route: string;
    illustration_slug: string;
    is_active: boolean;
  }>({
    title: "",
    status_chip: "",
    estimated_time: "",
    description: "",
    outcome: "",
    requirementsText: "",
    cta_label: "",
    cta_route: "",
    illustration_slug: "",
    is_active: true,
  });

  const hydrateSectionForm = useCallback((sec?: AdminSection) => {
    if (!sec) return;
    setSectionForm({
      badge_text: sec.badge_text ?? "",
      title: sec.title ?? "",
      subtitle: sec.subtitle ?? "",
      is_visible: sec.is_visible !== false,
      status: sec.status === "DRAFT" ? "DRAFT" : "PUBLISHED",
      display_order: sec.display_order ?? 0,
      contentJsonText: JSON.stringify(sec.content_json ?? {}, null, 2),
    });
  }, []);

  const hydrateStepForm = useCallback((step?: AdminStep) => {
    if (!step) return;
    setStepForm({
      title: step.title ?? "",
      status_chip: step.status_chip ?? "",
      estimated_time: step.estimated_time ?? "",
      description: step.description ?? "",
      outcome: step.outcome ?? "",
      requirementsText: (step.requirements ?? []).join("\n"),
      cta_label: step.cta_label ?? "",
      cta_route: step.cta_route ?? "",
      illustration_slug: step.illustration_slug ?? "",
      is_active: step.is_active !== false,
    });
  }, []);

  const fetchCmsData = useCallback(async () => {
    const [secRes, faqRes, guideRes] = await Promise.all([
      fetch("/api/vos-admin/landing-content/sections", { cache: "no-store" }),
      fetch("/api/vos-admin/landing-content/faqs", { cache: "no-store" }),
      fetch("/api/vos-admin/landing-content/role-guides", { cache: "no-store" }),
    ]);

    const [secJson, faqJson, guideJson] = await Promise.all([
      secRes.json().catch(() => ({})),
      faqRes.json().catch(() => ({})),
      guideRes.json().catch(() => ({})),
    ]);

    return {
      loadedSections: (Array.isArray(secJson.sections) ? secJson.sections : []) as AdminSection[],
      loadedFaqs: (Array.isArray(faqJson.faqs) ? faqJson.faqs : []) as PublicFaqRecord[],
      loadedSteps: (guideJson.stepsByRole || {
        employee: [],
        employer: [],
        school: [],
      }) as Record<RoleGuideKey, AdminStep[]>,
      ready: {
        sections: Boolean(secJson.tableReady),
        faqs: Boolean(faqJson.tableReady),
        roleGuides: Boolean(guideJson.tableReady),
      },
    };
  }, []);

  const applyCmsData = useCallback(
    (
      data: Awaited<ReturnType<typeof fetchCmsData>>,
      resetSelections: boolean
    ) => {
      setSections(data.loadedSections);
      setFaqs(data.loadedFaqs);
      setStepsByRole(data.loadedSteps);
      setTablesReady(data.ready);

      if (resetSelections) {
        const initialSec =
          data.loadedSections.find((s) => s.page_slug === "home" && s.section_key === "hero") ??
          data.loadedSections[0];
        if (initialSec) {
          setSelectedPage(initialSec.page_slug);
          setSelectedSectionKey(initialSec.section_key);
          hydrateSectionForm(initialSec);
        }

        const initialStep = data.loadedSteps.employee?.[0];
        if (initialStep) {
          setSelectedGuideRole("employee");
          setSelectedStepNum(initialStep.step_number);
          hydrateStepForm(initialStep);
        }
      }
    },
    [hydrateSectionForm, hydrateStepForm]
  );

  const loadAll = useCallback(async (rehydrateCurrent = false) => {
    setLoading(true);
    try {
      const data = await fetchCmsData();
      applyCmsData(data, false);
      if (rehydrateCurrent) {
        const refreshedSec =
          data.loadedSections.find(
            (s) => s.page_slug === selectedPage && s.section_key === selectedSectionKey
          ) ?? data.loadedSections.find((s) => s.page_slug === selectedPage);
        if (refreshedSec) hydrateSectionForm(refreshedSec);

        const refreshedStep = (data.loadedSteps[selectedGuideRole] ?? []).find(
          (s) => s.step_number === selectedStepNum
        );
        if (refreshedStep) hydrateStepForm(refreshedStep);
      }
    } catch (err) {
      console.error("Failed to load landing CMS data:", err);
      toast.error("Failed to load landing page content.");
    } finally {
      setLoading(false);
    }
  }, [
    fetchCmsData,
    applyCmsData,
    selectedPage,
    selectedSectionKey,
    selectedGuideRole,
    selectedStepNum,
    hydrateSectionForm,
    hydrateStepForm,
  ]);

  useEffect(() => {
    let cancelled = false;
    fetchCmsData()
      .then((data) => {
        if (!cancelled) applyCmsData(data, true);
      })
      .catch((err) => {
        console.error("Failed to load landing CMS data:", err);
        if (!cancelled) toast.error("Failed to load landing page content.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [fetchCmsData, applyCmsData]);

  const sectionsForSelectedPage = useMemo(
    () => sections.filter((s) => s.page_slug === selectedPage),
    [sections, selectedPage]
  );

  const currentSection = useMemo(
    () =>
      sectionsForSelectedPage.find((s) => s.section_key === selectedSectionKey) ??
      sectionsForSelectedPage[0],
    [sectionsForSelectedPage, selectedSectionKey]
  );

  const isJsonValid = useMemo(() => {
    try {
      const parsed = JSON.parse(sectionForm.contentJsonText || "{}");
      return Boolean(parsed && typeof parsed === "object" && !Array.isArray(parsed));
    } catch {
      return false;
    }
  }, [sectionForm.contentJsonText]);

  const handleSelectPage = (slug: PublicPageSlug) => {
    setSelectedPage(slug);
    const pageSecs = sections.filter((s) => s.page_slug === slug);
    const first = pageSecs[0];
    if (first) {
      setSelectedSectionKey(first.section_key);
      hydrateSectionForm(first);
    }
  };

  const handleSelectSectionKey = (key: string) => {
    setSelectedSectionKey(key);
    const found = sectionsForSelectedPage.find((s) => s.section_key === key);
    if (found) hydrateSectionForm(found);
  };

  const handleSaveSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentSection) return;
    if (!isJsonValid) {
      toast.error("Structured content JSON is invalid. Please fix syntax errors before saving.");
      return;
    }

    setSaving(true);
    try {
      const contentJson = JSON.parse(sectionForm.contentJsonText || "{}");
      const res = await fetch("/api/vos-admin/landing-content/sections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          page_slug: currentSection.page_slug,
          section_key: currentSection.section_key,
          badge_text: sectionForm.badge_text.trim() || null,
          title: sectionForm.title.trim() || null,
          subtitle: sectionForm.subtitle.trim() || null,
          is_visible: sectionForm.is_visible,
          status: sectionForm.status,
          display_order: Number(sectionForm.display_order) || 0,
          content_json: contentJson,
          ...(currentSection.source === "database"
            ? { expected_version: currentSection.content_version }
            : {}),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not save section.");
        return;
      }
      toast.success("Section saved & published cache refreshed!", {
        description: json.warning || `${PAGE_LABELS[currentSection.page_slug].label} (${currentSection.section_key}) updated.`,
      });
      await loadAll(true);
    } catch {
      toast.error("Network error while saving section.");
    } finally {
      setSaving(false);
    }
  };

  const handleResetSectionToDefault = async () => {
    if (!currentSection?.section_id) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/vos-admin/landing-content/sections/${currentSection.section_id}`,
        { method: "DELETE" }
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not reset section.");
        return;
      }
      toast.success("Section reverted to default content.");
      await loadAll(true);
    } catch {
      toast.error("Network error while resetting section.");
    } finally {
      setSaving(false);
    }
  };

  const handleOpenNewFaq = () => {
    setEditingFaqId("new");
    setFaqForm({
      page_slug: "all",
      audience_role: "general",
      question: "",
      answer: "",
      display_order: faqs.length + 1,
      is_active: true,
    });
  };

  const handleEditFaq = (faq: PublicFaqRecord) => {
    setEditingFaqId(faq.faq_id && faq.faq_id > 0 ? faq.faq_id : "new");
    setFaqForm({
      page_slug: faq.page_slug,
      audience_role: faq.audience_role,
      question: faq.question,
      answer: faq.answer,
      display_order: faq.display_order,
      is_active: faq.is_active,
    });
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = typeof editingFaqId === "number" && editingFaqId > 0;
      const url = isEdit
        ? `/api/vos-admin/landing-content/faqs/${editingFaqId}`
        : "/api/vos-admin/landing-content/faqs";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(faqForm),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not save FAQ.");
        return;
      }
      toast.success(isEdit ? "FAQ updated!" : "FAQ created!");
      setEditingFaqId(null);
      await loadAll();
    } catch {
      toast.error("Network error while saving FAQ.");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFaq = async (faqId?: number) => {
    if (!faqId || faqId <= 0) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/vos-admin/landing-content/faqs/${faqId}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not remove FAQ.");
        return;
      }
      toast.success("FAQ removed.");
      await loadAll();
    } catch {
      toast.error("Network error while removing FAQ.");
    } finally {
      setSaving(false);
    }
  };

  const handleSelectGuideRole = (role: RoleGuideKey) => {
    setSelectedGuideRole(role);
    const list = stepsByRole[role] ?? [];
    if (list[0]) {
      setSelectedStepNum(list[0].step_number);
      hydrateStepForm(list[0]);
    }
  };

  const handleSelectStepNum = (stepNum: number) => {
    setSelectedStepNum(stepNum);
    const found = (stepsByRole[selectedGuideRole] ?? []).find(
      (s) => s.step_number === stepNum
    );
    if (found) hydrateStepForm(found);
  };

  const handleSaveStep = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const requirements = stepForm.requirementsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);

      const res = await fetch("/api/vos-admin/landing-content/role-guides", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role_key: selectedGuideRole,
          step_number: selectedStepNum,
          title: stepForm.title.trim(),
          status_chip: stepForm.status_chip.trim() || null,
          estimated_time: stepForm.estimated_time.trim() || null,
          description: stepForm.description.trim(),
          outcome: stepForm.outcome.trim() || null,
          requirements,
          cta_label: stepForm.cta_label.trim() || null,
          cta_route: stepForm.cta_route.trim() || null,
          illustration_slug: stepForm.illustration_slug.trim() || null,
          is_active: stepForm.is_active,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not save role guide step.");
        return;
      }
      toast.success(`Saved ${ROLE_LABELS[selectedGuideRole]} Step #${selectedStepNum}!`);
      await loadAll();
    } catch {
      toast.error("Network error while saving role guide step.");
    } finally {
      setSaving(false);
    }
  };

  const anyTableMissing =
    !tablesReady.sections || !tablesReady.faqs || !tablesReady.roleGuides;

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary mb-1">
            <Layers className="w-4 h-4" />
            <span>Public Content Management</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Landing Pages CMS
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage editable sections, FAQs, and role onboarding steps across all public LinkBridge pages. Brand identity and core values continue to be managed in{" "}
            <Link href="/linkbridge/admin/platform-company" className="text-primary underline underline-offset-2">
              Platform Company
            </Link>
            .
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadAll(true)}
            disabled={loading}
            className="rounded-xl cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button asChild size="sm" variant="outline" className="rounded-xl">
            <Link href={PAGE_LABELS[selectedPage].route} target="_blank">
              Preview {PAGE_LABELS[selectedPage].label}
              <ExternalLink className="w-3.5 h-3.5 ml-1.5" />
            </Link>
          </Button>
        </div>
      </div>

      {/* Table setup reminder if SQL DDL hasn't been executed yet */}
      {!loading && anyTableMissing && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs sm:text-sm text-foreground space-y-1 wrap-anywhere">
            <p className="font-semibold">
              Database CMS tables are not exposed in Directus yet — showing built-in defaults.
            </p>
            <p className="text-muted-foreground">
              Run <code className="px-1.5 py-0.5 rounded bg-background/70">scripts/sql/landing-content-cms.sql</code> in MySQL and register{" "}
              <code className="px-1 py-0.5 rounded bg-background/70">vs_public_page_section</code>,{" "}
              <code className="px-1 py-0.5 rounded bg-background/70">vs_public_faq</code>, and{" "}
              <code className="px-1 py-0.5 rounded bg-background/70">vs_public_role_guide_step</code> in Directus to persist edits. Every save is automatically logged to the Audit Trail.
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground gap-2">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Loading landing content...</span>
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid grid-cols-3 w-full max-w-lg rounded-xl">
            <TabsTrigger value="sections" className="rounded-lg gap-1.5 cursor-pointer">
              <Layers className="w-4 h-4" />
              Page Sections
            </TabsTrigger>
            <TabsTrigger value="faqs" className="rounded-lg gap-1.5 cursor-pointer">
              <HelpCircle className="w-4 h-4" />
              Public FAQs
            </TabsTrigger>
            <TabsTrigger value="guides" className="rounded-lg gap-1.5 cursor-pointer">
              <MapIcon className="w-4 h-4" />
              Role Guides
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: PAGE SECTIONS */}
          <TabsContent value="sections" className="space-y-5">
            {/* Page Selector Pills */}
            <div className="flex flex-wrap gap-2">
              {(Object.keys(PAGE_LABELS) as PublicPageSlug[]).map((slug) => (
                <button
                  key={slug}
                  type="button"
                  onClick={() => handleSelectPage(slug)}
                  className={`px-3.5 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    selectedPage === slug
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-card border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {PAGE_LABELS[slug].label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Section List */}
              <div className="lg:col-span-4 space-y-2">
                {sectionsForSelectedPage.map((sec) => {
                  const isActive = sec.section_key === currentSection?.section_key;
                  return (
                    <button
                      key={sec.section_key}
                      type="button"
                      onClick={() => handleSelectSectionKey(sec.section_key)}
                      className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                        isActive
                          ? "bg-primary/10 border-primary text-foreground shadow-xs"
                          : "bg-card border-border/80 text-foreground hover:border-primary/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider">
                          {sec.section_key.replace(/_/g, " ")}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {((selectedPage === "companies" && sec.section_key === "trusted_employers") ||
                            (selectedPage === "home" && sec.section_key === "verified_network")) && (
                            <Badge
                              variant="outline"
                              className="text-[10px] border-primary/30 text-primary"
                            >
                              Company Picker
                            </Badge>
                          )}
                          {selectedPage === "home" &&
                            (sec.section_key === "hero" || sec.section_key === "featured_jobs") && (
                              <Badge
                                variant="outline"
                                className="text-[10px] border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                              >
                                Job Picker
                              </Badge>
                            )}
                          <Badge
                            variant="outline"
                            className={`text-[10px] ${
                              sec.source === "database"
                                ? "border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                                : "border-border text-muted-foreground"
                            }`}
                          >
                            {sec.source === "database" ? `DB v${sec.content_version}` : "Default"}
                          </Badge>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                        {sec.title || "Structured content block"}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Section Editor Form */}
              <form
                onSubmit={handleSaveSection}
                className="lg:col-span-8 bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
                  <div>
                    <h2 className="text-base font-bold text-foreground">
                      {PAGE_LABELS[selectedPage].label} — {currentSection?.section_key}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Changes publish immediately and invalidate the 60-second public cache.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Switch
                        id="section-visible"
                        checked={sectionForm.is_visible}
                        onCheckedChange={(v) => setSectionForm((p) => ({ ...p, is_visible: v }))}
                      />
                      <Label htmlFor="section-visible" className="text-xs cursor-pointer">
                        Visible
                      </Label>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Badge Text</Label>
                    <Input
                      value={sectionForm.badge_text}
                      onChange={(e) =>
                        setSectionForm((p) => ({ ...p, badge_text: e.target.value }))
                      }
                      placeholder="e.g. Verified Ecosystem"
                      className="rounded-xl text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Display Order</Label>
                    <Input
                      type="number"
                      min={0}
                      max={999}
                      value={sectionForm.display_order}
                      onChange={(e) =>
                        setSectionForm((p) => ({ ...p, display_order: Number(e.target.value) || 0 }))
                      }
                      className="rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Section Title</Label>
                  <Input
                    value={sectionForm.title}
                    onChange={(e) => setSectionForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Section heading..."
                    className="rounded-xl text-sm"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Section Subtitle / Description</Label>
                  <Textarea
                    value={sectionForm.subtitle}
                    onChange={(e) => setSectionForm((p) => ({ ...p, subtitle: e.target.value }))}
                    placeholder="Supporting description..."
                    className="rounded-xl text-xs min-h-[72px]"
                  />
                </div>

                {selectedPage === "home" &&
                  (currentSection?.section_key === "hero" ||
                    currentSection?.section_key === "featured_jobs") && (
                    <FeaturedJobsConfigurator
                      variant={currentSection.section_key === "hero" ? "floating" : "grid"}
                      contentJsonText={sectionForm.contentJsonText}
                      onChangeContentJsonText={(nextJsonText) =>
                        setSectionForm((p) => ({ ...p, contentJsonText: nextJsonText }))
                      }
                    />
                  )}

                {((selectedPage === "companies" && currentSection?.section_key === "trusted_employers") ||
                  (selectedPage === "home" && currentSection?.section_key === "verified_network")) && (
                  <TrustedEmployersConfigurator
                    contentJsonText={sectionForm.contentJsonText}
                    onChangeContentJsonText={(nextJsonText) =>
                      setSectionForm((p) => ({ ...p, contentJsonText: nextJsonText }))
                    }
                    showMarqueeControls={
                      selectedPage === "companies" &&
                      currentSection?.section_key === "trusted_employers"
                    }
                    defaultMaxCompanies={selectedPage === "home" ? 6 : 20}
                  />
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Structured Section Payload (JSON)</Label>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant="outline"
                        className={`text-[10px] ${
                          isJsonValid
                            ? "border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                            : "border-destructive/40 text-destructive"
                        }`}
                      >
                        {isJsonValid ? "Valid JSON" : "Invalid JSON"}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => {
                          try {
                            const formatted = JSON.stringify(
                              JSON.parse(sectionForm.contentJsonText || "{}"),
                              null,
                              2
                            );
                            setSectionForm((p) => ({ ...p, contentJsonText: formatted }));
                          } catch {
                            toast.error("Cannot format invalid JSON.");
                          }
                        }}
                        className="text-[11px] text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" /> Format
                      </button>
                    </div>
                  </div>
                  <Textarea
                    value={sectionForm.contentJsonText}
                    onChange={(e) =>
                      setSectionForm((p) => ({ ...p, contentJsonText: e.target.value }))
                    }
                    className="font-mono text-xs min-h-[200px] rounded-xl"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border">
                  {currentSection?.section_id ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={saving}
                      onClick={handleResetSectionToDefault}
                      className="rounded-xl text-xs cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 mr-1.5" />
                      Reset to Default
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                      Logged automatically to Audit Trail
                    </span>
                  )}

                  <Button
                    type="submit"
                    disabled={saving || !isJsonValid}
                    className="rounded-xl px-5 cursor-pointer"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    Save & Publish Section
                  </Button>
                </div>
              </form>
            </div>
          </TabsContent>

          {/* TAB 2: PUBLIC FAQS */}
          <TabsContent value="faqs" className="space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">Public FAQs</h2>
                <p className="text-xs text-muted-foreground">
                  Shared across Homepage, How It Works, About Us, and Contact Us.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={handleOpenNewFaq}
                className="rounded-xl cursor-pointer"
              >
                <Plus className="w-4 h-4 mr-1.5" />
                Add FAQ
              </Button>
            </div>

            {editingFaqId !== null && (
              <form
                onSubmit={handleSaveFaq}
                className="bg-card border border-primary/30 rounded-2xl p-5 space-y-4 shadow-sm"
              >
                <h3 className="text-sm font-bold text-foreground">
                  {editingFaqId === "new" ? "New Public FAQ" : `Edit FAQ #${editingFaqId}`}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Target Page</Label>
                    <select
                      value={faqForm.page_slug}
                      onChange={(e) =>
                        setFaqForm((p) => ({ ...p, page_slug: e.target.value as FaqPageSlug }))
                      }
                      className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs"
                    >
                      {FAQ_PAGE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Audience Role</Label>
                    <select
                      value={faqForm.audience_role}
                      onChange={(e) =>
                        setFaqForm((p) => ({
                          ...p,
                          audience_role: e.target.value as AudienceRole,
                        }))
                      }
                      className="w-full h-9 rounded-xl border border-input bg-background px-3 text-xs"
                    >
                      {AUDIENCE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Display Order</Label>
                    <Input
                      type="number"
                      min={0}
                      value={faqForm.display_order}
                      onChange={(e) =>
                        setFaqForm((p) => ({
                          ...p,
                          display_order: Number(e.target.value) || 0,
                        }))
                      }
                      className="h-9 rounded-xl text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Question</Label>
                  <Input
                    required
                    value={faqForm.question}
                    onChange={(e) => setFaqForm((p) => ({ ...p, question: e.target.value }))}
                    placeholder="e.g. How long does verification take?"
                    className="rounded-xl text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Answer</Label>
                  <Textarea
                    required
                    value={faqForm.answer}
                    onChange={(e) => setFaqForm((p) => ({ ...p, answer: e.target.value }))}
                    placeholder="Clear, user-friendly answer..."
                    className="rounded-xl text-xs min-h-[90px]"
                  />
                </div>
                <div className="flex items-center justify-between pt-2">
                  <div className="flex items-center gap-2">
                    <Switch
                      id="faq-active"
                      checked={faqForm.is_active}
                      onCheckedChange={(v) => setFaqForm((p) => ({ ...p, is_active: v }))}
                    />
                    <Label htmlFor="faq-active" className="text-xs cursor-pointer">
                      Active on public pages
                    </Label>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setEditingFaqId(null)}
                      className="rounded-xl cursor-pointer"
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={saving} className="rounded-xl cursor-pointer">
                      {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
                      Save FAQ
                    </Button>
                  </div>
                </div>
              </form>
            )}

            <div className="space-y-3">
              {faqs.map((faq, idx) => (
                <div
                  key={faq.faq_id ?? idx}
                  className="bg-card border border-border rounded-2xl p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 wrap-anywhere"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="secondary" className="text-[10px]">
                        {faq.page_slug}
                      </Badge>
                      <Badge variant="outline" className="text-[10px] capitalize">
                        {faq.audience_role === "employee" ? "Job Seeker" : faq.audience_role}
                      </Badge>
                      {!faq.is_active && (
                        <Badge variant="destructive" className="text-[10px]">
                          Hidden
                        </Badge>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-foreground">{faq.question}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{faq.answer}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleEditFaq(faq)}
                      className="rounded-xl text-xs cursor-pointer"
                    >
                      Edit
                    </Button>
                    {faq.faq_id && faq.faq_id > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={saving}
                        onClick={() => handleDeleteFaq(faq.faq_id)}
                        className="rounded-xl text-destructive hover:text-destructive cursor-pointer"
                        aria-label="Delete FAQ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </TabsContent>

          {/* TAB 3: ROLE GUIDES */}
          <TabsContent value="guides" className="space-y-5">
            <div className="flex flex-wrap gap-2">
              {(["employee", "employer", "school"] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => handleSelectGuideRole(role)}
                  className={`px-4 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                    selectedGuideRole === role
                      ? "bg-primary text-primary-foreground border-primary shadow-xs"
                      : "bg-card border-border text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {ROLE_LABELS[role]}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 space-y-2">
                {(stepsByRole[selectedGuideRole] ?? []).map((step) => (
                  <button
                    key={step.step_number}
                    type="button"
                    onClick={() => handleSelectStepNum(step.step_number)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                      selectedStepNum === step.step_number
                        ? "bg-primary/10 border-primary text-foreground"
                        : "bg-card border-border/80 hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-primary">
                        Step {step.step_number}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {step.source === "database" ? "DB" : "Default"}
                      </Badge>
                    </div>
                    <p className="text-sm font-semibold text-foreground mt-1 line-clamp-1">
                      {step.title}
                    </p>
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleSaveStep}
                className="lg:col-span-8 bg-card border border-border rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <div className="flex items-center justify-between pb-3 border-b border-border">
                  <h2 className="text-base font-bold text-foreground">
                    {ROLE_LABELS[selectedGuideRole]} — Step {selectedStepNum}
                  </h2>
                  <div className="flex items-center gap-2">
                    <Switch
                      id="step-active"
                      checked={stepForm.is_active}
                      onCheckedChange={(v) => setStepForm((p) => ({ ...p, is_active: v }))}
                    />
                    <Label htmlFor="step-active" className="text-xs cursor-pointer">
                      Active
                    </Label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Step Title</Label>
                    <Input
                      required
                      value={stepForm.title}
                      onChange={(e) => setStepForm((p) => ({ ...p, title: e.target.value }))}
                      className="rounded-xl text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Status Chip</Label>
                    <Input
                      value={stepForm.status_chip}
                      onChange={(e) =>
                        setStepForm((p) => ({ ...p, status_chip: e.target.value }))
                      }
                      placeholder="e.g. Verification"
                      className="rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Estimated Time</Label>
                    <Input
                      value={stepForm.estimated_time}
                      onChange={(e) =>
                        setStepForm((p) => ({ ...p, estimated_time: e.target.value }))
                      }
                      placeholder="e.g. 3 - 4 business days"
                      className="rounded-xl text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Illustration Slug</Label>
                    <Input
                      value={stepForm.illustration_slug}
                      onChange={(e) =>
                        setStepForm((p) => ({ ...p, illustration_slug: e.target.value }))
                      }
                      placeholder="e.g. register, verify, profile"
                      className="rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Description</Label>
                  <Textarea
                    required
                    value={stepForm.description}
                    onChange={(e) =>
                      setStepForm((p) => ({ ...p, description: e.target.value }))
                    }
                    className="rounded-xl text-xs min-h-[72px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Outcome (&ldquo;Why this step matters&rdquo;)</Label>
                  <Textarea
                    value={stepForm.outcome}
                    onChange={(e) => setStepForm((p) => ({ ...p, outcome: e.target.value }))}
                    className="rounded-xl text-xs min-h-[60px]"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Checklist Requirements (one per line)</Label>
                  <Textarea
                    value={stepForm.requirementsText}
                    onChange={(e) =>
                      setStepForm((p) => ({ ...p, requirementsText: e.target.value }))
                    }
                    className="rounded-xl text-xs min-h-[90px]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Optional CTA Label</Label>
                    <Input
                      value={stepForm.cta_label}
                      onChange={(e) => setStepForm((p) => ({ ...p, cta_label: e.target.value }))}
                      placeholder="e.g. Register your school"
                      className="rounded-xl text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Optional CTA Route</Label>
                    <Input
                      value={stepForm.cta_route}
                      onChange={(e) => setStepForm((p) => ({ ...p, cta_route: e.target.value }))}
                      placeholder="e.g. /school-register"
                      className="rounded-xl text-xs"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2 border-t border-border">
                  <Button type="submit" disabled={saving} className="rounded-xl px-5 cursor-pointer">
                    {saving ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    Save Step
                  </Button>
                </div>
              </form>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
