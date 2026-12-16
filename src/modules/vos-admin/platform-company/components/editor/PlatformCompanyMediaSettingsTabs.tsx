"use client";

import React from "react";
import { motion } from "framer-motion";
import { Sparkles, Check, AlertCircle } from "lucide-react";
import { TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { PlatformCompanyFormData } from "../../types/platformCompany.types";
import { CharCounter } from "./editor-constants";

interface PlatformCompanySecondaryTabsProps {
  formData: PlatformCompanyFormData;
  onChange: (field: keyof PlatformCompanyFormData, value: unknown) => void;
  metadataJsonText: string;
  onMetadataJsonTextChange: (value: string) => void;
  isMetadataValid: boolean;
  onBeautifyJson: () => void;
}

export function PlatformCompanyStoryTab({
  formData,
  onChange,
}: Pick<PlatformCompanySecondaryTabsProps, "formData" | "onChange">) {
  return (
    <TabsContent value="story" className="space-y-5 m-0 pt-2">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="space-y-5"
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-medium">Comprehensive Company Narrative</Label>
            <CharCounter current={formData.company_description?.length || 0} max={2000} />
          </div>
          <Textarea
            maxLength={2000}
            value={formData.company_description || ""}
            onChange={(e) => onChange("company_description", e.target.value)}
            placeholder="Detailed narrative detailing platform journey, scope, and background..."
            className="rounded-xl text-xs min-h-[90px] transition-all"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">Mission Statement (About Us)</Label>
              <CharCounter current={formData.company_mission?.length || 0} max={500} />
            </div>
            <Textarea
              maxLength={500}
              value={formData.company_mission || ""}
              onChange={(e) => onChange("company_mission", e.target.value)}
              placeholder="e.g. To connect people and opportunities through technology that inspires growth."
              className="rounded-xl text-xs min-h-[80px] transition-all"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">Vision Statement (About Us)</Label>
              <CharCounter current={formData.company_vision?.length || 0} max={500} />
            </div>
            <Textarea
              maxLength={500}
              value={formData.company_vision || ""}
              onChange={(e) => onChange("company_vision", e.target.value)}
              placeholder="e.g. A future where connections inspire progress and everyone has the opportunity to grow."
              className="rounded-xl text-xs min-h-[80px] transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">Our Culture (About Us Highlight Card)</Label>
              <CharCounter current={formData.company_culture?.length || 0} max={800} />
            </div>
            <Textarea
              maxLength={800}
              value={formData.company_culture || ""}
              onChange={(e) => onChange("company_culture", e.target.value)}
              placeholder="Workplace culture, principles, and team ethos..."
              className="rounded-xl text-xs min-h-[80px] transition-all"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium">Platform Benefits (About Us Highlight Card)</Label>
              <CharCounter current={formData.company_benefits?.length || 0} max={800} />
            </div>
            <Textarea
              maxLength={800}
              value={formData.company_benefits || ""}
              onChange={(e) => onChange("company_benefits", e.target.value)}
              placeholder="Key platform perks and organizational advantages..."
              className="rounded-xl text-xs min-h-[80px] transition-all"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs font-medium">Mission Checkpoints & Badges (Comma-separated)</Label>
            <CharCounter current={formData.company_tags?.length || 0} max={250} />
          </div>
          <Input
            maxLength={250}
            value={formData.company_tags || ""}
            onChange={(e) => onChange("company_tags", e.target.value)}
            placeholder="Verified employers, Authentic job listings, AI-assisted talent matching, Transparent salary ranges"
            className="rounded-xl h-10 text-xs transition-all"
          />
          <p className="text-[11px] text-muted-foreground">
            Items separated by commas will be rendered as checkmarked badges under Our Mission.
          </p>
        </div>
      </motion.div>
    </TabsContent>
  );
}

export function PlatformCompanyMediaSettingsTabs({
  formData,
  onChange,
  metadataJsonText,
  onMetadataJsonTextChange,
  isMetadataValid,
  onBeautifyJson,
}: PlatformCompanySecondaryTabsProps) {
  return (
    <>
      {/* TAB 5: MEDIA & SOCIAL */}
      <TabsContent value="media" className="space-y-5 m-0 pt-2">
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="space-y-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium">Primary Logo Asset Path / URL</Label>
                <CharCounter current={formData.company_logo?.length || 0} max={500} />
              </div>
              <Input
                maxLength={500}
                value={formData.company_logo || ""}
                onChange={(e) => onChange("company_logo", e.target.value.trim())}
                placeholder="https://... or /logo.png"
                className="rounded-xl h-10 text-xs transition-all"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-medium">Hero Banner / Cover Image URL</Label>
                <CharCounter current={formData.company_cover?.length || 0} max={500} />
              </div>
              <Input
                maxLength={500}
                value={formData.company_cover || ""}
                onChange={(e) => onChange("company_cover", e.target.value.trim())}
                placeholder="https://... or /cover.jpg"
                className="rounded-xl h-10 text-xs transition-all"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <Label className="text-xs font-bold text-foreground">Official Social Media Profiles</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">LinkedIn</Label>
                  <CharCounter current={formData.company_linkedin?.length || 0} max={255} />
                </div>
                <Input
                  maxLength={255}
                  value={formData.company_linkedin || ""}
                  onChange={(e) => onChange("company_linkedin", e.target.value.trim())}
                  placeholder="https://linkedin.com/company/..."
                  className="rounded-xl h-10 text-xs transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">Facebook</Label>
                  <CharCounter current={formData.company_facebook?.length || 0} max={255} />
                </div>
                <Input
                  maxLength={255}
                  value={formData.company_facebook || ""}
                  onChange={(e) => onChange("company_facebook", e.target.value.trim())}
                  placeholder="https://facebook.com/..."
                  className="rounded-xl h-10 text-xs transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">Instagram</Label>
                  <CharCounter current={formData.company_instagram?.length || 0} max={255} />
                </div>
                <Input
                  maxLength={255}
                  value={formData.company_instagram || ""}
                  onChange={(e) => onChange("company_instagram", e.target.value.trim())}
                  placeholder="https://instagram.com/..."
                  className="rounded-xl h-10 text-xs transition-all"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">X / Twitter</Label>
                  <CharCounter current={formData.company_x?.length || 0} max={255} />
                </div>
                <Input
                  maxLength={255}
                  value={formData.company_x || ""}
                  onChange={(e) => onChange("company_x", e.target.value.trim())}
                  placeholder="https://x.com/..."
                  className="rounded-xl h-10 text-xs transition-all"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-medium">YouTube</Label>
                  <CharCounter current={formData.company_youtube?.length || 0} max={255} />
                </div>
                <Input
                  maxLength={255}
                  value={formData.company_youtube || ""}
                  onChange={(e) => onChange("company_youtube", e.target.value.trim())}
                  placeholder="https://youtube.com/@..."
                  className="rounded-xl h-10 text-xs transition-all"
                />
              </div>
            </div>
          </div>
        </motion.div>
      </TabsContent>

      {/* TAB 6: METADATA */}
      <TabsContent value="settings" className="space-y-4 m-0 pt-2">
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Label className="text-xs font-medium">Raw Extensible JSON Metadata</Label>
                {isMetadataValid ? (
                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                    <Check className="h-3 w-3" /> Valid JSON
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[10px] text-destructive bg-destructive/10 px-2 py-0.5 rounded-full border border-destructive/20 font-medium">
                    <AlertCircle className="h-3 w-3" /> Syntax Error
                  </span>
                )}
              </div>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={onBeautifyJson}
                className="text-xs px-2.5 py-1 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className="h-3 w-3" /> Format JSON
              </motion.button>
            </div>
            <Textarea
              value={metadataJsonText}
              onChange={(e) => onMetadataJsonTextChange(e.target.value)}
              placeholder='{\n  "stats": [\n    { "label": "Talent Community", "value": "20,000+" }\n  ]\n}'
              className={`font-mono text-xs min-h-[220px] rounded-xl transition-all ${
                !isMetadataValid ? "border-destructive/60 focus-visible:ring-destructive/30" : ""
              }`}
            />
            <p className="text-[11px] text-muted-foreground">
              Directly stores customizable metrics (stats, milestones, SEO attributes). Core Values and Support Hours are automatically synchronized here.
            </p>
          </div>
        </motion.div>
      </TabsContent>
    </>
  );
}
