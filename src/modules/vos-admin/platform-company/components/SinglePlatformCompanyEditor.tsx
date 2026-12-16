"use client";

import React, { useState, useRef, useMemo } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { formatAssetUrl } from "@/lib/utils";
import {
  PlatformCompany,
  PlatformCompanyFormData,
  PlatformCompanyValue,
} from "../types/platformCompany.types";
import { toast } from "sonner";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Building2,
  FileText,
  Share2,
  Settings,
  HeartHandshake,
  Clock,
  Sparkles,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  RotateCcw,
} from "lucide-react";
import {
  COLOR_THEMES,
  MAX_IMAGE_SIZE,
  ALLOWED_IMAGE_TYPES,
  isUploadedIcon,
  EMAIL_REGEX,
  PHONE_CHARS_REGEX,
  extractInitialValues,
  CharCounter,
} from "./editor/editor-constants";
import { PlatformCompanyValuesTab } from "./editor/PlatformCompanyValuesTab";
import {
  PlatformCompanyStoryTab,
  PlatformCompanyMediaSettingsTabs,
} from "./editor/PlatformCompanyMediaSettingsTabs";

export { isUploadedIcon };

interface SinglePlatformCompanyEditorProps {
  company: PlatformCompany;
  onSave: (data: PlatformCompanyFormData) => Promise<void>;
  saving: boolean;
}

export function SinglePlatformCompanyEditor({
  company,
  onSave,
  saving,
}: SinglePlatformCompanyEditorProps) {
  const [formData, setFormData] = useState<PlatformCompanyFormData>({
    slug: company.slug || "linkbridge",
    company_code: company.company_code || "LKB",
    company_name: company.company_name || "LinkBridge",
    company_legal_name: company.company_legal_name || "LinkBridge Technologies Corporation",
    platform_name:
      company.platform_name ||
      ((company.metadata as Record<string, unknown> | null)?.platform_name as string) ||
      "LinkBridge",
    platform_icon:
      company.platform_icon ||
      ((company.metadata as Record<string, unknown> | null)?.platform_icon as string) ||
      "Briefcase",
    support_hours_days:
      company.support_hours_days ||
      ((company.metadata as Record<string, unknown> | null)?.support_hours_days as string) ||
      "Mon–Fri",
    support_hours_time:
      company.support_hours_time ||
      ((company.metadata as Record<string, unknown> | null)?.support_hours_time as string) ||
      "8am–5pm",
    support_hours_timezone:
      company.support_hours_timezone ||
      ((company.metadata as Record<string, unknown> | null)?.support_hours_timezone as string) ||
      "Philippine Time (PHT)",
    company_tagline: company.company_tagline || "Where Lines Meet.",
    year_established: company.year_established ?? 2024,
    organization_type_id: company.organization_type_id ?? null,
    industry_id: company.industry_id ?? null,
    company_size_id: company.company_size_id ?? null,
    company_address: company.company_address || "Gonzales Street",
    company_brgy: company.company_brgy || "Bonuan Boquig",
    company_city: company.company_city || "Dagupan",
    company_province: company.company_province || "Pangasinan",
    company_country: company.company_country || "PH",
    company_zipCode: company.company_zipCode || "2400",
    map_embed_url: company.map_embed_url || "",
    registration_no: company.registration_no || "",
    company_tin: company.company_tin || "",
    company_contact: company.company_contact || "+639451232521",
    company_email: company.company_email || "contact@linkbridge.com",
    support_email: company.support_email || "support@linkbridge.com",
    company_website: company.company_website || "https://linkbridge.com",
    company_logo: company.company_logo || "",
    company_cover: company.company_cover || "",
    company_facebook: company.company_facebook || "",
    company_linkedin: company.company_linkedin || "",
    company_instagram: company.company_instagram || "",
    company_x: company.company_x || "",
    company_youtube: company.company_youtube || "",
    company_short_description: company.company_short_description || "",
    company_description: company.company_description || "",
    company_mission: company.company_mission || "",
    company_vision: company.company_vision || "",
    company_culture: company.company_culture || "",
    company_benefits: company.company_benefits || "",
    company_tags: company.company_tags || "",
    metadata: company.metadata ?? null,
    is_primary: 1,
    is_active: 1,
    display_order: 1,
  });

  const [valuesList, setValuesList] = useState<PlatformCompanyValue[]>(() =>
    extractInitialValues(company)
  );

  const [metadataJsonText, setMetadataJsonText] = useState<string>(() =>
    company.metadata ? JSON.stringify(company.metadata, null, 2) : ""
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>("identity");

  // React recommended render-phase state sync when prop changes (prevents effect cascading render)
  const [prevCompany, setPrevCompany] = useState<PlatformCompany>(company);
  if (company !== prevCompany) {
    setPrevCompany(company);
    setFormData((prev) => ({
      ...prev,
      slug: company.slug || prev.slug,
      company_code: company.company_code || prev.company_code,
      company_name: company.company_name || prev.company_name,
      company_legal_name: company.company_legal_name || prev.company_legal_name,
      platform_name:
        company.platform_name ||
        ((company.metadata as Record<string, unknown> | null)?.platform_name as string) ||
        prev.platform_name,
      platform_icon:
        company.platform_icon ||
        ((company.metadata as Record<string, unknown> | null)?.platform_icon as string) ||
        prev.platform_icon,
      support_hours_days:
        company.support_hours_days ||
        ((company.metadata as Record<string, unknown> | null)?.support_hours_days as string) ||
        prev.support_hours_days,
      support_hours_time:
        company.support_hours_time ||
        ((company.metadata as Record<string, unknown> | null)?.support_hours_time as string) ||
        prev.support_hours_time,
      support_hours_timezone:
        company.support_hours_timezone ||
        ((company.metadata as Record<string, unknown> | null)?.support_hours_timezone as string) ||
        prev.support_hours_timezone,
      company_tagline: company.company_tagline ?? prev.company_tagline,
      year_established: company.year_established ?? prev.year_established,
      company_address: company.company_address ?? prev.company_address,
      company_brgy: company.company_brgy ?? prev.company_brgy,
      company_city: company.company_city ?? prev.company_city,
      company_province: company.company_province ?? prev.company_province,
      company_country: company.company_country || prev.company_country,
      company_zipCode: company.company_zipCode ?? prev.company_zipCode,
      map_embed_url: company.map_embed_url ?? prev.map_embed_url,
      registration_no: company.registration_no ?? prev.registration_no,
      company_tin: company.company_tin ?? prev.company_tin,
      company_contact: company.company_contact || prev.company_contact,
      company_email: company.company_email || prev.company_email,
      support_email: company.support_email ?? prev.support_email,
      company_website: company.company_website ?? prev.company_website,
      company_logo: company.company_logo ?? prev.company_logo,
      company_cover: company.company_cover ?? prev.company_cover,
      company_facebook: company.company_facebook ?? prev.company_facebook,
      company_linkedin: company.company_linkedin ?? prev.company_linkedin,
      company_instagram: company.company_instagram ?? prev.company_instagram,
      company_x: company.company_x ?? prev.company_x,
      company_youtube: company.company_youtube ?? prev.company_youtube,
      company_short_description: company.company_short_description ?? prev.company_short_description,
      company_description: company.company_description ?? prev.company_description,
      company_mission: company.company_mission ?? prev.company_mission,
      company_vision: company.company_vision ?? prev.company_vision,
      company_culture: company.company_culture ?? prev.company_culture,
      company_benefits: company.company_benefits ?? prev.company_benefits,
      company_tags: company.company_tags ?? prev.company_tags,
    }));
    setValuesList(extractInitialValues(company));
    setMetadataJsonText(company.metadata ? JSON.stringify(company.metadata, null, 2) : "");
  }

  const [uploadingIdx, setUploadingIdx] = useState<number | null>(null);
  const [uploadingBrandIcon, setUploadingBrandIcon] = useState<boolean>(false);
  const brandIconInputRef = useRef<HTMLInputElement>(null);

  const handleChange = (field: keyof PlatformCompanyFormData, value: unknown) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const MAX_VALUES = 4;
  const isMaxValues = valuesList.length >= MAX_VALUES;

  // Real-time metadata JSON validity check
  const isMetadataValid = useMemo(() => {
    if (!metadataJsonText.trim()) return true;
    try {
      JSON.parse(metadataJsonText);
      return true;
    } catch {
      return false;
    }
  }, [metadataJsonText]);

  const handleBeautifyJson = () => {
    if (!metadataJsonText.trim()) return;
    try {
      const parsed = JSON.parse(metadataJsonText);
      setMetadataJsonText(JSON.stringify(parsed, null, 2));
      toast.success("Metadata JSON formatted successfully.");
    } catch (e: unknown) {
      const err = e as Error;
      toast.error(`Invalid JSON syntax: ${err.message}`);
    }
  };

  const handleAddValue = () => {
    if (valuesList.length >= MAX_VALUES) return;
    setValuesList((prev) => [
      ...prev,
      {
        title: "New Company Value",
        description: "Description of this organizational value and how it impacts work.",
        desc: "Description of this organizational value and how it impacts work.",
        icon_name: "HeartHandshake",
        icon: "HeartHandshake",
        color: COLOR_THEMES[prev.length % COLOR_THEMES.length].value,
        display_order: prev.length + 1,
        is_active: true,
      },
    ]);
    toast.success("Value card added.");
  };

  const handleUpdateValue = (index: number, updates: Partial<PlatformCompanyValue>) => {
    setValuesList((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], ...updates };
      return next;
    });
  };

  const handleRemoveValue = (index: number) => {
    setValuesList((prev) => prev.filter((_, i) => i !== index));
    toast.info("Value card removed.");
  };

  // Safe file upload validation for Core Values Icon
  const handleUploadValueIcon = async (idx: number, file: File) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      const msg = "Invalid format. Please upload PNG, JPG, WEBP, or SVG.";
      setValidationError(msg);
      toast.error(msg);
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      const msg = "Image file size exceeds the 5MB limit.";
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    setUploadingIdx(idx);
    try {
      const uploadData = new FormData();
      uploadData.append("file", file);
      const res = await fetch("/api/vos-admin/platform-company/upload", {
        method: "POST",
        body: uploadData,
      });
      if (!res.ok) {
        throw new Error("Failed to upload image.");
      }
      const json = await res.json();
      const fileUrl = json.file_url || `/api/assets/${json.file_id}`;
      handleUpdateValue(idx, {
        icon_name: fileUrl,
        icon: fileUrl,
      });
      setValidationError(null);
      toast.success("Value card icon uploaded successfully.");
    } catch (err: unknown) {
      const e = err as Error;
      const msg = e.message || "Failed to upload image icon.";
      setValidationError(msg);
      toast.error(msg);
    } finally {
      setUploadingIdx(null);
    }
  };

  // Safe file upload validation for Platform Brand Icon
  const handleBrandIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      const msg = "Invalid format. Please upload PNG, JPG, WEBP, or SVG.";
      setValidationError(msg);
      toast.error(msg);
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      const msg = "Image file size exceeds the 5MB limit.";
      setValidationError(msg);
      toast.error(msg);
      return;
    }

    setUploadingBrandIcon(true);
    try {
      const uploadData = new FormData();
      uploadData.append("file", file);
      const res = await fetch("/api/vos-admin/platform-company/upload", {
        method: "POST",
        body: uploadData,
      });
      if (!res.ok) {
        throw new Error("Failed to upload brand image icon.");
      }
      const json = await res.json();
      const fileUrl = json.file_url || `/api/assets/${json.file_id}`;
      handleChange("platform_icon", fileUrl);
      setValidationError(null);
      toast.success("Brand icon uploaded successfully.");
    } catch (err: unknown) {
      const e = err as Error;
      const msg = e.message || "Failed to upload brand icon.";
      setValidationError(msg);
      toast.error(msg);
    } finally {
      setUploadingBrandIcon(false);
      if (brandIconInputRef.current) brandIconInputRef.current.value = "";
    }
  };

  // Form submit with comprehensive validation
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    // Identity validation
    if (!formData.company_name?.trim()) {
      const msg = "Company Display Name is required.";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("identity");
      return;
    }
    if (formData.company_name.trim().length > 100) {
      const msg = "Company Display Name cannot exceed 100 characters.";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("identity");
      return;
    }

    if (!formData.company_legal_name?.trim()) {
      const msg = "Legal Registered Name is required.";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("identity");
      return;
    }
    if (formData.company_legal_name.trim().length > 150) {
      const msg = "Legal Registered Name cannot exceed 150 characters.";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("identity");
      return;
    }

    if (!formData.company_code?.trim()) {
      const msg = "Company Code is required.";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("identity");
      return;
    }
    if (formData.company_code.trim().length < 2 || formData.company_code.trim().length > 10) {
      const msg = "Company Code must be between 2 and 10 alphanumeric characters.";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("identity");
      return;
    }

    if (!formData.slug?.trim()) {
      const msg = "Routing Slug is required.";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("identity");
      return;
    }
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(formData.slug.trim())) {
      const msg = "Routing Slug must contain only lowercase letters, numbers, and single hyphens.";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("identity");
      return;
    }

    if (formData.year_established) {
      const currentYear = new Date().getFullYear();
      if (formData.year_established < 1800 || formData.year_established > currentYear) {
        const msg = `Year Established must be between 1800 and ${currentYear}.`;
        setValidationError(msg);
        toast.error(msg);
        setActiveTab("identity");
        return;
      }
    }

    // Contact & Support validation
    if (!formData.company_email?.trim()) {
      const msg = "General Inquiries Email is required.";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("contact");
      return;
    }
    if (!EMAIL_REGEX.test(formData.company_email.trim())) {
      const msg = "Please enter a valid General Email address (e.g. name@domain.com).";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("contact");
      return;
    }

    if (formData.support_email?.trim() && !EMAIL_REGEX.test(formData.support_email.trim())) {
      const msg = "Please enter a valid Customer Support Email address.";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("contact");
      return;
    }

    if (!formData.company_contact?.trim()) {
      const msg = "Primary Contact Number is required.";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("contact");
      return;
    }
    const contactDigits = formData.company_contact.replace(/\D/g, "");
    if (contactDigits.length < 7 || formData.company_contact.length > 20) {
      const msg = "Primary Contact Number must contain at least 7 digits (max 20 chars).";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("contact");
      return;
    }

    if (formData.map_embed_url?.trim() && !/^https?:\/\//i.test(formData.map_embed_url.trim())) {
      const msg = "Google Maps Embed URL must begin with https://";
      setValidationError(msg);
      toast.error(msg);
      setActiveTab("contact");
      return;
    }

    // Core Values validation
    for (let i = 0; i < valuesList.length; i++) {
      const v = valuesList[i];
      if (!v.title?.trim()) {
        const msg = `Core Value #${i + 1} requires a Title.`;
        setValidationError(msg);
        toast.error(msg);
        setActiveTab("values");
        return;
      }
    }

    // Metadata JSON validation
    let parsedMetadata: Record<string, unknown> = {};
    if (metadataJsonText.trim()) {
      try {
        parsedMetadata = JSON.parse(metadataJsonText);
      } catch {
        const msg = "Invalid JSON syntax in Metadata. Please correct errors before saving.";
        setValidationError(msg);
        toast.error(msg);
        setActiveTab("settings");
        return;
      }
    } else if (formData.metadata && typeof formData.metadata === "object") {
      parsedMetadata = { ...formData.metadata };
    }

    const finalValues = valuesList.slice(0, MAX_VALUES).map((v, i) => ({
      ...v,
      company_id: company.company_id,
      title: v.title.trim().slice(0, 50),
      description: (v.description || v.desc || "").trim().slice(0, 200),
      desc: (v.description || v.desc || "").trim().slice(0, 200),
      icon_name: v.icon_name || (typeof v.icon === "string" ? v.icon : "HeartHandshake"),
      icon: v.icon_name || (typeof v.icon === "string" ? v.icon : "HeartHandshake"),
      display_order: typeof v.display_order === "number" ? v.display_order : i + 1,
    }));

    parsedMetadata.values = finalValues;
    parsedMetadata.platform_name = formData.platform_name?.trim() || "LinkBridge";
    parsedMetadata.platform_icon = formData.platform_icon?.trim() || "Briefcase";
    parsedMetadata.support_hours_days = formData.support_hours_days?.trim() || "Mon–Fri";
    parsedMetadata.support_hours_time = formData.support_hours_time?.trim() || "8am–5pm";
    parsedMetadata.support_hours_timezone = formData.support_hours_timezone?.trim() || "Philippine Time (PHT)";

    const payload: PlatformCompanyFormData = {
      ...formData,
      company_id: company.company_id,
      company_name: formData.company_name.trim(),
      company_legal_name: formData.company_legal_name.trim(),
      company_code: formData.company_code.trim(),
      slug: formData.slug.trim(),
      company_email: formData.company_email.trim(),
      support_email: formData.support_email?.trim() || "",
      company_contact: formData.company_contact.trim(),
      values: finalValues,
      metadata: parsedMetadata,
      is_primary: 1,
      is_active: 1,
      display_order: 1,
    };

    await onSave(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Animated Validation Error Banner */}
      <AnimatePresence>
        {validationError && (
          <motion.div
            initial={{ opacity: 0, y: -8, height: 0 }}
            animate={{ opacity: 1, y: 0, height: "auto" }}
            exit={{ opacity: 0, y: -8, height: 0 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="p-4 rounded-2xl bg-destructive/10 border border-destructive/25 text-destructive text-xs flex items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span className="font-medium">{validationError}</span>
              </div>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={() => setValidationError(null)}
                className="text-[11px] underline hover:no-underline font-semibold cursor-pointer shrink-0"
              >
                Dismiss
              </motion.button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Tabs Container */}
      <div className="bg-card/70 border border-primary/10 rounded-3xl p-4 sm:p-6 backdrop-blur-xl shadow-sm">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 h-auto p-1 bg-muted/40 rounded-2xl border border-border/40 gap-1">
            <TabsTrigger
              value="identity"
              className="text-xs rounded-xl gap-2 py-2.5 transition-all cursor-pointer active:scale-95 data-[state=active]:shadow-sm"
            >
              <Building2 className="h-3.5 w-3.5" /> Identity & Brand
            </TabsTrigger>
            <TabsTrigger
              value="contact"
              className="text-xs rounded-xl gap-2 py-2.5 transition-all cursor-pointer active:scale-95 data-[state=active]:shadow-sm"
            >
              <Clock className="h-3.5 w-3.5" /> Support & Contact
            </TabsTrigger>
            <TabsTrigger
              value="story"
              className="text-xs rounded-xl gap-2 py-2.5 transition-all cursor-pointer active:scale-95 data-[state=active]:shadow-sm"
            >
              <FileText className="h-3.5 w-3.5" /> Story & Copy
            </TabsTrigger>
            <TabsTrigger
              value="values"
              className="text-xs rounded-xl gap-2 py-2.5 transition-all cursor-pointer active:scale-95 data-[state=active]:shadow-sm"
            >
              <HeartHandshake className="h-3.5 w-3.5" /> Core Values
            </TabsTrigger>
            <TabsTrigger
              value="media"
              className="text-xs rounded-xl gap-2 py-2.5 transition-all cursor-pointer active:scale-95 data-[state=active]:shadow-sm"
            >
              <Share2 className="h-3.5 w-3.5" /> Media & Social
            </TabsTrigger>
            <TabsTrigger
              value="settings"
              className="text-xs rounded-xl gap-2 py-2.5 transition-all cursor-pointer active:scale-95 data-[state=active]:shadow-sm"
            >
              <Settings className="h-3.5 w-3.5" /> Metadata
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: BRANDING & IDENTITY */}
          <TabsContent value="identity" className="space-y-5 m-0 pt-2">
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="p-4 rounded-2xl bg-primary/5 border border-primary/10 space-y-4">
                <div className="flex items-center gap-2 text-primary font-semibold text-xs uppercase tracking-wider">
                  <Sparkles className="h-4 w-4" /> Platform Branding Header & Navigation
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-medium">Platform Brand Name</Label>
                      <CharCounter current={formData.platform_name?.length || 0} max={60} />
                    </div>
                    <Input
                      maxLength={60}
                      value={formData.platform_name || ""}
                      onChange={(e) => handleChange("platform_name", e.target.value)}
                      placeholder="e.g. LinkBridge"
                      className="rounded-xl h-10 text-xs transition-all"
                    />
                    <p className="text-[11px] text-muted-foreground">
                      Displayed in top navigation header, footer brand, and page titles.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-medium">Platform Brand Icon (Max 5MB)</Label>
                      {isUploadedIcon(formData.platform_icon) && (
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          type="button"
                          onClick={() => {
                            handleChange("platform_icon", "Briefcase");
                            toast.info("Reset brand icon to standard Briefcase.");
                          }}
                          className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <RotateCcw className="h-3 w-3" /> Reset to standard
                        </motion.button>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {isUploadedIcon(formData.platform_icon) ? (
                        <div className="h-10 w-10 rounded-xl border border-primary/20 bg-primary/10 flex items-center justify-center overflow-hidden p-1.5 shrink-0">
                          <Image
                            src={formatAssetUrl(formData.platform_icon) || formData.platform_icon!}
                            alt="Brand icon"
                            width={32}
                            height={32}
                            className="h-7 w-7 object-contain"
                            unoptimized
                          />
                        </div>
                      ) : (
                        <Input
                          maxLength={40}
                          value={formData.platform_icon || ""}
                          onChange={(e) => handleChange("platform_icon", e.target.value)}
                          placeholder="e.g. Briefcase"
                          className="rounded-xl h-10 text-xs flex-1 transition-all"
                        />
                      )}
                      <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={uploadingBrandIcon}
                          onClick={() => brandIconInputRef.current?.click()}
                          className="rounded-xl h-10 px-3 text-xs gap-1.5 shrink-0 cursor-pointer shadow-sm"
                        >
                          {uploadingBrandIcon ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <UploadCloud className="h-3.5 w-3.5" />
                          )}
                          {isUploadedIcon(formData.platform_icon) ? "Change Image" : "Upload Image"}
                        </Button>
                      </motion.div>
                      <input
                        ref={brandIconInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/svg+xml"
                        className="hidden"
                        onChange={handleBrandIconUpload}
                      />
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      Upload image (PNG, JPG, SVG, WEBP up to 5MB) or specify a Lucide icon identifier.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">Company Display Name *</Label>
                    <CharCounter current={formData.company_name?.length || 0} max={100} />
                  </div>
                  <Input
                    maxLength={100}
                    value={formData.company_name}
                    onChange={(e) => handleChange("company_name", e.target.value)}
                    placeholder="e.g. Vertex Technologies Corporation"
                    className="rounded-xl h-10 text-xs transition-all"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">Legal Registered Business Name *</Label>
                    <CharCounter current={formData.company_legal_name?.length || 0} max={150} />
                  </div>
                  <Input
                    maxLength={150}
                    value={formData.company_legal_name}
                    onChange={(e) => handleChange("company_legal_name", e.target.value)}
                    placeholder="Full legal entity name on corporate registrations"
                    className="rounded-xl h-10 text-xs transition-all"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">Company Code *</Label>
                    <span className="text-[10px] text-muted-foreground font-mono">UPPERCASE</span>
                  </div>
                  <Input
                    maxLength={10}
                    value={formData.company_code}
                    onChange={(e) => {
                      const uppercaseVal = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10);
                      handleChange("company_code", uppercaseVal);
                    }}
                    placeholder="e.g. VTC"
                    className="rounded-xl h-10 text-xs font-mono uppercase transition-all"
                    required
                  />
                  <p className="text-[10px] text-muted-foreground">Alphanumeric identifier (2-10 characters).</p>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">Routing Slug *</Label>
                    <span className="text-[10px] text-muted-foreground font-mono">kebab-case</span>
                  </div>
                  <Input
                    maxLength={60}
                    value={formData.slug}
                    onChange={(e) => {
                      const slugVal = e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]/g, "")
                        .replace(/--+/g, "-")
                        .slice(0, 60);
                      handleChange("slug", slugVal);
                    }}
                    placeholder="e.g. vertex-technologies"
                    className="rounded-xl h-10 text-xs font-mono transition-all"
                    required
                  />
                  <p className="text-[10px] text-muted-foreground">URL slug (lowercase letters, numbers, hyphens).</p>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Year Established</Label>
                  <Input
                    type="text"
                    inputMode="numeric"
                    maxLength={4}
                    value={formData.year_established ?? ""}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
                      handleChange("year_established", digits ? parseInt(digits, 10) : null);
                    }}
                    placeholder="e.g. 2024"
                    className="rounded-xl h-10 text-xs transition-all font-mono"
                  />
                  <p className="text-[10px] text-muted-foreground">4-digit founding year (1800–{new Date().getFullYear()}).</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">Hero Tagline / Punchy Slogan</Label>
                  <CharCounter current={formData.company_tagline?.length || 0} max={160} />
                </div>
                <Input
                  maxLength={160}
                  value={formData.company_tagline || ""}
                  onChange={(e) => handleChange("company_tagline", e.target.value)}
                  placeholder="e.g. Where Lines Meet."
                  className="rounded-xl h-10 text-xs transition-all"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">Short Introduction</Label>
                  <CharCounter current={formData.company_short_description?.length || 0} max={300} />
                </div>
                <Textarea
                  maxLength={300}
                  value={formData.company_short_description || ""}
                  onChange={(e) => handleChange("company_short_description", e.target.value)}
                  placeholder="Brief introductory summary powering landing page cards and search previews..."
                  className="rounded-xl text-xs resize-none h-20 transition-all"
                />
              </div>
            </motion.div>
          </TabsContent>

          {/* TAB 2: SUPPORT & CONTACT */}
          <TabsContent value="contact" className="space-y-5 m-0 pt-2">
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="p-4 rounded-2xl bg-info/5 border border-info/20 space-y-4">
                <div className="flex items-center gap-2 text-info font-semibold text-xs uppercase tracking-wider">
                  <Clock className="h-4 w-4" /> Customer Support Operating Hours (Contact Us Page)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Operating Days</Label>
                    <Input
                      maxLength={50}
                      value={formData.support_hours_days || ""}
                      onChange={(e) => handleChange("support_hours_days", e.target.value)}
                      placeholder="e.g. Mon–Fri"
                      className="rounded-xl h-10 text-xs transition-all"
                    />
                    <p className="text-[11px] text-muted-foreground">Days when support staff is active.</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Daily Operating Hours</Label>
                    <Input
                      maxLength={50}
                      value={formData.support_hours_time || ""}
                      onChange={(e) => handleChange("support_hours_time", e.target.value)}
                      placeholder="e.g. 8am–5pm"
                      className="rounded-xl h-10 text-xs transition-all"
                    />
                    <p className="text-[11px] text-muted-foreground">Office hours window.</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-medium">Timezone Designation</Label>
                    <Input
                      maxLength={50}
                      value={formData.support_hours_timezone || ""}
                      onChange={(e) => handleChange("support_hours_timezone", e.target.value)}
                      placeholder="e.g. Philippine Time (PHT)"
                      className="rounded-xl h-10 text-xs transition-all"
                    />
                    <p className="text-[11px] text-muted-foreground">Timezone descriptor for visitors.</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">General Inquiries Email *</Label>
                    {formData.company_email && !EMAIL_REGEX.test(formData.company_email) && (
                      <span className="text-[10px] text-destructive">Invalid email format</span>
                    )}
                  </div>
                  <Input
                    type="email"
                    maxLength={100}
                    value={formData.company_email}
                    onChange={(e) => handleChange("company_email", e.target.value.trim())}
                    placeholder="e.g. contact@linkbridge.com"
                    className="rounded-xl h-10 text-xs transition-all"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">Dedicated Customer Support Email</Label>
                    {formData.support_email && !EMAIL_REGEX.test(formData.support_email) && (
                      <span className="text-[10px] text-destructive">Invalid email format</span>
                    )}
                  </div>
                  <Input
                    type="email"
                    maxLength={100}
                    value={formData.support_email || ""}
                    onChange={(e) => handleChange("support_email", e.target.value.trim())}
                    placeholder="e.g. support@linkbridge.com"
                    className="rounded-xl h-10 text-xs transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">Primary Contact Phone / Mobile *</Label>
                    <CharCounter current={formData.company_contact?.length || 0} max={20} />
                  </div>
                  <Input
                    maxLength={20}
                    value={formData.company_contact}
                    onChange={(e) => {
                      const cleanPhone = e.target.value.replace(PHONE_CHARS_REGEX, "").slice(0, 20);
                      handleChange("company_contact", cleanPhone);
                    }}
                    placeholder="e.g. +63 945 123 2521"
                    className="rounded-xl h-10 text-xs transition-all font-mono"
                    required
                  />
                  <p className="text-[10px] text-muted-foreground">Supports +, digits, hyphens, and spaces.</p>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">Official Website</Label>
                    <CharCounter current={formData.company_website?.length || 0} max={255} />
                  </div>
                  <Input
                    maxLength={255}
                    value={formData.company_website || ""}
                    onChange={(e) => handleChange("company_website", e.target.value.trim())}
                    placeholder="e.g. https://linkbridge.com"
                    className="rounded-xl h-10 text-xs transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">Physical Street Address</Label>
                  <CharCounter current={formData.company_address?.length || 0} max={150} />
                </div>
                <Input
                  maxLength={150}
                  value={formData.company_address || ""}
                  onChange={(e) => handleChange("company_address", e.target.value)}
                  placeholder="e.g. Gonzales Street"
                  className="rounded-xl h-10 text-xs transition-all"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Barangay</Label>
                  <Input
                    maxLength={100}
                    value={formData.company_brgy || ""}
                    onChange={(e) => handleChange("company_brgy", e.target.value)}
                    placeholder="e.g. Bonuan Boquig"
                    className="rounded-xl h-10 text-xs transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">City / Municipality</Label>
                  <Input
                    maxLength={100}
                    value={formData.company_city || ""}
                    onChange={(e) => handleChange("company_city", e.target.value)}
                    placeholder="e.g. Dagupan"
                    className="rounded-xl h-10 text-xs transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">Province / State</Label>
                  <Input
                    maxLength={100}
                    value={formData.company_province || ""}
                    onChange={(e) => handleChange("company_province", e.target.value)}
                    placeholder="e.g. Pangasinan"
                    className="rounded-xl h-10 text-xs transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">ZIP Code</Label>
                    <span className="text-[10px] text-muted-foreground font-mono">4 digits</span>
                  </div>
                  <Input
                    inputMode="numeric"
                    maxLength={4}
                    value={formData.company_zipCode || ""}
                    onChange={(e) => {
                      const zipVal = e.target.value.replace(/\D/g, "").slice(0, 4);
                      handleChange("company_zipCode", zipVal);
                    }}
                    placeholder="e.g. 2400"
                    className="rounded-xl h-10 text-xs font-mono transition-all"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium">SEC / DTI Registration No.</Label>
                  <Input
                    maxLength={50}
                    value={formData.registration_no || ""}
                    onChange={(e) => handleChange("registration_no", e.target.value)}
                    placeholder="Registration number"
                    className="rounded-xl h-10 text-xs transition-all"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">Tax Identification Number (TIN)</Label>
                    <span className="text-[10px] text-muted-foreground font-mono">000-000-000-000</span>
                  </div>
                  <Input
                    maxLength={16}
                    value={formData.company_tin || ""}
                    onChange={(e) => {
                      const rawDigits = e.target.value.replace(/\D/g, "").slice(0, 12);
                      const parts: string[] = [];
                      for (let i = 0; i < rawDigits.length; i += 3) {
                        parts.push(rawDigits.slice(i, i + 3));
                      }
                      handleChange("company_tin", parts.join("-"));
                    }}
                    placeholder="000-000-000-000"
                    className="rounded-xl h-10 text-xs font-mono transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">Google Maps Embed URL</Label>
                  <CharCounter current={formData.map_embed_url?.length || 0} max={1000} />
                </div>
                <Input
                  maxLength={1000}
                  value={formData.map_embed_url || ""}
                  onChange={(e) => handleChange("map_embed_url", e.target.value.trim())}
                  placeholder="https://www.google.com/maps/embed?..."
                  className="rounded-xl h-10 text-xs transition-all"
                />
              </div>
            </motion.div>
          </TabsContent>

          {/* TAB 3: STORY & NARRATIVE */}
          <PlatformCompanyStoryTab formData={formData} onChange={handleChange} />

          {/* TAB 4: CORE VALUES (DYNAMIC CMS) */}
          <PlatformCompanyValuesTab
            valuesList={valuesList}
            maxValues={MAX_VALUES}
            isMaxValues={isMaxValues}
            uploadingIdx={uploadingIdx}
            onAddValue={handleAddValue}
            onUpdateValue={handleUpdateValue}
            onRemoveValue={handleRemoveValue}
            onUploadValueIcon={handleUploadValueIcon}
          />

          {/* TAB 5 & 6: MEDIA, SOCIAL & METADATA */}
          <PlatformCompanyMediaSettingsTabs
            formData={formData}
            onChange={handleChange}
            metadataJsonText={metadataJsonText}
            onMetadataJsonTextChange={setMetadataJsonText}
            isMetadataValid={isMetadataValid}
            onBeautifyJson={handleBeautifyJson}
          />
        </Tabs>
      </div>

      {/* Bottom Save Action Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 bg-card/80 border border-primary/10 rounded-2xl backdrop-blur-xl shadow-sm">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
          <span>Updates immediately power landing pages, About Us, and Contact sections.</span>
        </div>
        <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} className="w-full sm:w-auto">
          <Button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto rounded-full bg-gradient-to-r from-primary to-info text-primary-foreground font-semibold px-6 shadow-md hover:brightness-110 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving Changes...
              </>
            ) : (
              <>
                <Save className="h-4 w-4 mr-2" /> Save Platform Changes
              </>
            )}
          </Button>
        </motion.div>
      </div>
    </form>
  );
}

export default SinglePlatformCompanyEditor;
