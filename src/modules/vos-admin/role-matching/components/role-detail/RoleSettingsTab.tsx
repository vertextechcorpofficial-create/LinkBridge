"use client";

// src/modules/vos-admin/role-matching/components/role-detail/RoleSettingsTab.tsx

import React from "react";
import { motion } from "framer-motion";
import { Loader2, Power } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import type { ExperienceLevel, JobCategory, StandardRole } from "../../types";

const EXPERIENCE_LEVEL_OPTIONS = [
  { value: "ENTRY", label: "Entry Level" },
  { value: "MID", label: "Mid Level" },
  { value: "SENIOR", label: "Senior Level" },
  { value: "LEAD", label: "Lead / Manager" },
  { value: "EXECUTIVE", label: "Executive / Director" },
];

export interface RoleSettingsTabProps {
  role: StandardRole;
  categories: JobCategory[];
  roleNameInput: string;
  onRoleNameChange: (value: string) => void;
  catIdInput: number;
  onCatIdChange: (value: number) => void;
  expLevelInput: ExperienceLevel;
  onExpLevelChange: (value: ExperienceLevel) => void;
  roleSaving: boolean;
  onToggleRoleActive: () => void;
  onSaveRole: () => void;
}

export function RoleSettingsTab({
  role,
  categories,
  roleNameInput,
  onRoleNameChange,
  catIdInput,
  onCatIdChange,
  expLevelInput,
  onExpLevelChange,
  roleSaving,
  onToggleRoleActive,
  onSaveRole,
}: RoleSettingsTabProps) {
  return (
    <motion.div
      key="tab-settings"
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.14 }}
      className="space-y-4 max-w-lg"
    >
      <div className="space-y-1.5">
        <label className="font-semibold text-foreground">Standard Role Name</label>
        <Input
          value={roleNameInput}
          onChange={(e) => onRoleNameChange(e.target.value)}
          placeholder="e.g. Frontend Developer"
          className="h-9 text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <label className="font-semibold text-foreground">Category</label>
        <SearchableSelect
          value={String(catIdInput)}
          onValueChange={(val) => onCatIdChange(Number(val))}
          options={categories.map((c) => ({
            value: String(c.category_id),
            label: c.category_name,
          }))}
          placeholder="Select category"
          triggerClassName="h-9 text-xs w-full"
        />
      </div>

      <div className="space-y-1.5">
        <label className="font-semibold text-foreground">Experience Level</label>
        <SearchableSelect
          value={expLevelInput}
          onValueChange={(val) => onExpLevelChange(val as ExperienceLevel)}
          options={EXPERIENCE_LEVEL_OPTIONS}
          placeholder="Select experience level"
          triggerClassName="h-9 text-xs w-full"
        />
      </div>

      <div className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-muted/40">
        <div className="space-y-0.5">
          <label className="text-xs font-bold text-foreground">Role Status</label>
          <p className="text-[11px] text-muted-foreground">
            {role.is_active !== false
              ? "Active: Included in match simulation and candidate scoring."
              : "Inactive: Excluded from matching and sorted to the bottom."}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={roleSaving}
          onClick={onToggleRoleActive}
          className={`h-8 px-3 text-xs font-bold gap-1.5 rounded-xl ${
            role.is_active !== false
              ? "text-amber-700 border-amber-300 dark:text-amber-400 dark:border-amber-700 hover:bg-amber-50 dark:hover:bg-amber-950/40"
              : "text-emerald-700 border-emerald-300 dark:text-emerald-400 dark:border-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
          }`}
        >
          <Power className="h-3.5 w-3.5" />
          {role.is_active !== false ? "Deactivate Role" : "Activate Role"}
        </Button>
      </div>

      <Button
        onClick={onSaveRole}
        disabled={roleSaving || !roleNameInput.trim()}
        className="h-9 px-4 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
      >
        {roleSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
        Save Role Settings
      </Button>
    </motion.div>
  );
}
