"use client";

import React from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { toast } from "sonner";
import {
  HeartHandshake,
  Plus,
  Trash2,
  Loader2,
  UploadCloud,
  RotateCcw,
} from "lucide-react";
import { formatAssetUrl } from "@/lib/utils";
import { TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import type { PlatformCompanyValue } from "../../types/platformCompany.types";
import {
  AVAILABLE_ICONS,
  COLOR_THEMES,
  CharCounter,
  isUploadedIcon,
} from "./editor-constants";

interface PlatformCompanyValuesTabProps {
  valuesList: PlatformCompanyValue[];
  maxValues: number;
  isMaxValues: boolean;
  uploadingIdx: number | null;
  onAddValue: () => void;
  onUpdateValue: (index: number, updates: Partial<PlatformCompanyValue>) => void;
  onRemoveValue: (index: number) => void;
  onUploadValueIcon: (index: number, file: File) => void;
}

export function PlatformCompanyValuesTab({
  valuesList,
  maxValues,
  isMaxValues,
  uploadingIdx,
  onAddValue,
  onUpdateValue,
  onRemoveValue,
  onUploadValueIcon,
}: PlatformCompanyValuesTabProps) {
  return (
    <TabsContent value="values" className="space-y-5 m-0 pt-2">
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-primary/5 border border-primary/10">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
                <HeartHandshake className="h-4 w-4 text-primary" /> What Guides Our Work (Core Values)
              </h3>
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                {valuesList.length} / {maxValues}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              Manage up to 4 core value cards rendered on the About Us page grid.
            </p>
          </div>
          <motion.div whileHover={{ scale: isMaxValues ? 1 : 1.04 }} whileTap={{ scale: isMaxValues ? 1 : 0.96 }}>
            <Button
              type="button"
              size="sm"
              onClick={onAddValue}
              disabled={isMaxValues}
              className="rounded-full bg-primary text-primary-foreground text-xs gap-1.5 shrink-0 disabled:opacity-50 disabled:pointer-events-none cursor-pointer shadow-sm"
            >
              <Plus className="h-3.5 w-3.5" /> {isMaxValues ? "Max 4 Reached" : "Add Value Card"}
            </Button>
          </motion.div>
        </div>

        <div className="space-y-4">
          <AnimatePresence initial={false}>
            {valuesList.map((val, idx) => (
              <motion.div
                key={val.id || idx}
                layout
                initial={{ opacity: 0, y: 14, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96, y: -10, transition: { duration: 0.2 } }}
                transition={{ duration: 0.25 }}
                className="p-4 sm:p-5 rounded-2xl border border-primary/15 bg-card/90 space-y-4 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-3">
                  <span className="text-xs font-bold text-foreground">Value #{idx + 1}</span>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2">
                      <Label htmlFor={`val-active-${idx}`} className="text-xs text-muted-foreground cursor-pointer">
                        {val.is_active !== false ? "Active" : "Hidden"}
                      </Label>
                      <Switch
                        id={`val-active-${idx}`}
                        checked={val.is_active !== false}
                        onCheckedChange={(checked) => onUpdateValue(idx, { is_active: checked })}
                      />
                    </div>
                    <motion.div whileHover={{ scale: 1.15 }} whileTap={{ scale: 0.85 }}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onRemoveValue(idx)}
                        className="text-destructive hover:bg-destructive/10 h-8 w-8 p-0 rounded-xl cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </motion.div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5 sm:col-span-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-medium">Title *</Label>
                      <CharCounter current={val.title?.length || 0} max={50} />
                    </div>
                    <Input
                      maxLength={50}
                      value={val.title}
                      onChange={(e) => onUpdateValue(idx, { title: e.target.value })}
                      placeholder="e.g. People First"
                      className="rounded-xl h-9 text-xs transition-all"
                      required
                    />
                  </div>
                  <div className="space-y-1.5 sm:col-span-1">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-medium">Icon (Max 5MB)</Label>
                      {isUploadedIcon(val.icon_name || val.icon) && (
                        <motion.button
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          type="button"
                          onClick={() => {
                            onUpdateValue(idx, {
                              icon_name: "HeartHandshake",
                              icon: "HeartHandshake",
                            });
                            toast.info("Reset icon to standard HeartHandshake.");
                          }}
                          className="text-[10px] text-muted-foreground hover:text-foreground flex items-center gap-0.5 cursor-pointer transition-colors"
                        >
                          <RotateCcw className="h-2.5 w-2.5" /> Standard
                        </motion.button>
                      )}
                    </div>

                    {isUploadedIcon(val.icon_name || val.icon) ? (
                      <div className="flex items-center gap-2">
                        <div className="h-9 w-9 rounded-xl border border-primary/20 bg-muted/40 flex items-center justify-center overflow-hidden p-1 shrink-0">
                          <Image
                            src={
                              formatAssetUrl(val.icon_name || val.icon) ||
                              (val.icon_name || val.icon)!
                            }
                            alt={val.title}
                            width={28}
                            height={28}
                            className="h-7 w-7 object-contain"
                            unoptimized
                          />
                        </div>
                        <label className="flex-1 cursor-pointer">
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) onUploadValueIcon(idx, f);
                            }}
                          />
                          <motion.div
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            className="h-9 px-3 rounded-xl border border-dashed border-primary/30 bg-primary/5 hover:bg-primary/10 flex items-center justify-center gap-1.5 text-xs text-primary transition-colors"
                          >
                            {uploadingIdx === idx ? (
                              <>
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                <span>Uploading...</span>
                              </>
                            ) : (
                              <>
                                <UploadCloud className="h-3.5 w-3.5" />
                                <span>Change Image</span>
                              </>
                            )}
                          </motion.div>
                        </label>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <select
                          value={val.icon_name || val.icon || "HeartHandshake"}
                          onChange={(e) =>
                            onUpdateValue(idx, {
                              icon_name: e.target.value,
                              icon: e.target.value,
                            })
                          }
                          className="flex-1 h-9 rounded-xl border border-primary/15 bg-background px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all cursor-pointer"
                        >
                          {AVAILABLE_ICONS.map((ic) => (
                            <option key={ic.value} value={ic.value}>
                              {ic.label}
                            </option>
                          ))}
                        </select>
                        <label className="cursor-pointer shrink-0">
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/svg+xml"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) onUploadValueIcon(idx, f);
                            }}
                          />
                          <motion.div
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            title="Upload custom image (Max 5MB)"
                            className="h-9 px-2.5 rounded-xl border border-primary/20 bg-primary/5 hover:bg-primary/10 flex items-center justify-center gap-1 text-xs text-primary transition-colors cursor-pointer"
                          >
                            {uploadingIdx === idx ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <>
                                <UploadCloud className="h-3.5 w-3.5" />
                                <span className="hidden xl:inline text-[11px]">Upload</span>
                              </>
                            )}
                          </motion.div>
                        </label>
                      </div>
                    )}
                  </div>
                  <div className="space-y-1.5 sm:col-span-1">
                    <Label className="text-xs font-medium">Color Tone</Label>
                    <select
                      value={val.color || COLOR_THEMES[0].value}
                      onChange={(e) => onUpdateValue(idx, { color: e.target.value })}
                      className="w-full h-9 rounded-xl border border-primary/15 bg-background px-3 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all cursor-pointer"
                    >
                      {COLOR_THEMES.map((theme) => (
                        <option key={theme.label} value={theme.value}>
                          {theme.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-medium">Description</Label>
                    <CharCounter current={(val.description || val.desc || "").length} max={200} />
                  </div>
                  <Textarea
                    maxLength={200}
                    value={val.description || val.desc || ""}
                    onChange={(e) =>
                      onUpdateValue(idx, {
                        description: e.target.value,
                        desc: e.target.value,
                      })
                    }
                    placeholder="Value impact narrative..."
                    className="rounded-xl text-xs min-h-[60px] transition-all"
                  />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </motion.div>
    </TabsContent>
  );
}
