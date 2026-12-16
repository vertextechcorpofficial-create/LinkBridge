"use client";

// src/modules/vos-admin/role-matching/components/role-detail/RoleDetailModals.tsx

import React from "react";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  Bot,
  Check,
  Loader2,
  Pencil,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SearchableSelect } from "@/components/ui/searchable-select";
import type {
  MasterSkill,
  RoleSkillMapping,
  SearchKeyword,
  StandardRole,
} from "../../types";

export interface AiSuggestionItem {
  label: string;
  weight: number;
  is_required?: boolean;
  matched_master_id?: number | null;
  is_new?: boolean;
}

export interface RoleDetailModalsProps {
  role: StandardRole;
  masterSkills: MasterSkill[];
  roleSkills: RoleSkillMapping[];
  roleKeywords: SearchKeyword[];

  // Add Skill Modal
  skillModalOpen: boolean;
  setSkillModalOpen: (open: boolean) => void;
  selectedSkillId: number | "";
  setSelectedSkillId: (val: number | "") => void;
  customSkillName: string;
  setCustomSkillName: (val: string) => void;
  skillWeight: string;
  setSkillWeight: (val: string) => void;
  isSkillRequired: boolean;
  setIsSkillRequired: (val: boolean) => void;
  skillSaving: boolean;
  onCreateSkill: () => void;

  // Add Keyword Modal
  keywordModalOpen: boolean;
  setKeywordModalOpen: (open: boolean) => void;
  aliasNameInput: string;
  setAliasNameInput: (val: string) => void;
  keywordWeight: string;
  setKeywordWeight: (val: string) => void;
  isKeywordPrimary: boolean;
  setIsKeywordPrimary: (val: boolean) => void;
  keywordSaving: boolean;
  onCreateKeyword: () => void;

  // AI Suggest Modal
  aiModalOpen: boolean;
  closeAiModal: (open: boolean) => void;
  aiType: "SKILLS" | "KEYWORDS";
  aiLoading: boolean;
  aiError: string | null;
  aiItems: AiSuggestionItem[];
  selectedAiItems: Set<string>;
  setSelectedAiItems: React.Dispatch<React.SetStateAction<Set<string>>>;
  aiBulkSaving: boolean;
  onRegenerateAi: (type: "SKILLS" | "KEYWORDS", force?: boolean) => void;
  onAiBulkApply: () => void;

  // Edit Skill Modal
  editingSkillTarget: RoleSkillMapping | null;
  setEditingSkillTarget: (target: RoleSkillMapping | null) => void;
  editSkillWeight: string;
  setEditSkillWeight: (val: string) => void;
  editSkillRequired: boolean;
  setEditSkillRequired: (val: boolean) => void;
  editSkillSaving: boolean;
  onSaveEditSkill: () => void;

  // Edit Keyword Modal
  editingKeywordTarget: SearchKeyword | null;
  setEditingKeywordTarget: (target: SearchKeyword | null) => void;
  editAliasName: string;
  setEditAliasName: (val: string) => void;
  editKeywordWeight: string;
  setEditKeywordWeight: (val: string) => void;
  editKeywordPrimary: boolean;
  setEditKeywordPrimary: (val: boolean) => void;
  editKeywordSaving: boolean;
  onSaveEditKeyword: () => void;

  // Delete Modals
  isDeletingItem: boolean;
  deleteSkillTarget: RoleSkillMapping | null;
  setDeleteSkillTarget: (target: RoleSkillMapping | null) => void;
  onConfirmDeleteSkill: () => void;

  bulkDeleteSkillsConfirmOpen: boolean;
  setBulkDeleteSkillsConfirmOpen: (open: boolean) => void;
  selectedSkillCount: number;
  isBulkDeletingSkills: boolean;
  onConfirmBulkDeleteSkills: () => void;

  deleteKeywordTarget: SearchKeyword | null;
  setDeleteKeywordTarget: (target: SearchKeyword | null) => void;
  onConfirmDeleteKeyword: () => void;

  bulkDeleteKwConfirmOpen: boolean;
  setBulkDeleteKwConfirmOpen: (open: boolean) => void;
  selectedKwCount: number;
  isBulkDeletingKws: boolean;
  onConfirmBulkDeleteKeywords: () => void;
}

export function RoleDetailModals({
  role,
  masterSkills,
  roleSkills,
  roleKeywords,
  skillModalOpen,
  setSkillModalOpen,
  selectedSkillId,
  setSelectedSkillId,
  customSkillName,
  setCustomSkillName,
  skillWeight,
  setSkillWeight,
  isSkillRequired,
  setIsSkillRequired,
  skillSaving,
  onCreateSkill,
  keywordModalOpen,
  setKeywordModalOpen,
  aliasNameInput,
  setAliasNameInput,
  keywordWeight,
  setKeywordWeight,
  isKeywordPrimary,
  setIsKeywordPrimary,
  keywordSaving,
  onCreateKeyword,
  aiModalOpen,
  closeAiModal,
  aiType,
  aiLoading,
  aiError,
  aiItems,
  selectedAiItems,
  setSelectedAiItems,
  aiBulkSaving,
  onRegenerateAi,
  onAiBulkApply,
  editingSkillTarget,
  setEditingSkillTarget,
  editSkillWeight,
  setEditSkillWeight,
  editSkillRequired,
  setEditSkillRequired,
  editSkillSaving,
  onSaveEditSkill,
  editingKeywordTarget,
  setEditingKeywordTarget,
  editAliasName,
  setEditAliasName,
  editKeywordWeight,
  setEditKeywordWeight,
  editKeywordPrimary,
  setEditKeywordPrimary,
  editKeywordSaving,
  onSaveEditKeyword,
  isDeletingItem,
  deleteSkillTarget,
  setDeleteSkillTarget,
  onConfirmDeleteSkill,
  bulkDeleteSkillsConfirmOpen,
  setBulkDeleteSkillsConfirmOpen,
  selectedSkillCount,
  isBulkDeletingSkills,
  onConfirmBulkDeleteSkills,
  deleteKeywordTarget,
  setDeleteKeywordTarget,
  onConfirmDeleteKeyword,
  bulkDeleteKwConfirmOpen,
  setBulkDeleteKwConfirmOpen,
  selectedKwCount,
  isBulkDeletingKws,
  onConfirmBulkDeleteKeywords,
}: RoleDetailModalsProps) {
  return (
    <>
      {/* ── SUB-MODAL: Add Skill ───────────────────────────────────────────── */}
      <Dialog open={skillModalOpen} onOpenChange={setSkillModalOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">Add Core Skill to Role</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div className="space-y-1">
              <label className="font-semibold">Select Master Skill</label>
              <SearchableSelect
                value={selectedSkillId ? String(selectedSkillId) : ""}
                onValueChange={(val) => setSelectedSkillId(val ? Number(val) : "")}
                options={masterSkills.map((m) => ({
                  value: String(m.id),
                  label: m.skill_name,
                }))}
                placeholder="Choose master skill..."
                triggerClassName="h-9 text-xs w-full"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold">Or Create New Skill</label>
              <Input
                value={customSkillName}
                onChange={(e) => setCustomSkillName(e.target.value)}
                placeholder="e.g. Next.js"
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold">Importance Weight (0.0 – 1.0)</label>
              <Input
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={skillWeight}
                onChange={(e) => setSkillWeight(e.target.value)}
                className="h-9 text-xs font-mono"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="skill-req-check"
                checked={isSkillRequired}
                onChange={(e) => setIsSkillRequired(e.target.checked)}
                className="rounded border-input text-violet-600 focus:ring-violet-500 h-4 w-4"
              />
              <label htmlFor="skill-req-check" className="font-medium text-foreground cursor-pointer">
                Mark as Required Skill (Mandatory for role matching)
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" size="sm" onClick={() => setSkillModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={onCreateSkill}
              disabled={skillSaving}
              className="bg-violet-600 hover:bg-violet-700 text-white"
            >
              {skillSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
              Save Skill
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── SUB-MODAL: Add Keyword ─────────────────────────────────────────── */}
      <Dialog open={keywordModalOpen} onOpenChange={setKeywordModalOpen}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold">Add Search Keyword / Synonym</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div className="space-y-1">
              <label className="font-semibold">Keyword Alias</label>
              <Input
                value={aliasNameInput}
                onChange={(e) => setAliasNameInput(e.target.value)}
                placeholder="e.g. Front End Engineer"
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold">Match Weight (0.0 – 1.0)</label>
              <Input
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={keywordWeight}
                onChange={(e) => setKeywordWeight(e.target.value)}
                className="h-9 text-xs font-mono"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="kw-primary-check"
                checked={isKeywordPrimary}
                onChange={(e) => setIsKeywordPrimary(e.target.checked)}
                className="rounded border-input text-emerald-600 focus:ring-emerald-500 h-4 w-4"
              />
              <label htmlFor="kw-primary-check" className="font-medium text-foreground cursor-pointer">
                Primary Role Keyword
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" size="sm" onClick={() => setKeywordModalOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={onCreateKeyword}
              disabled={keywordSaving}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {keywordSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
              Save Keyword
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── SUB-MODAL: AI Suggest Additional Skills / Keywords ────────────── */}
      <Dialog open={aiModalOpen} onOpenChange={closeAiModal}>
        <DialogContent className="sm:max-w-xl rounded-2xl max-h-[85vh] flex flex-col p-6 gap-4">
          <DialogHeader className="flex flex-row items-center justify-between gap-2 border-b pb-3">
            <div>
              <DialogTitle className="text-sm font-bold flex items-center gap-2 text-foreground">
                <Bot className="h-4 w-4 text-violet-500" />
                Suggest Additional {aiType === "SKILLS" ? "Skills" : "Keywords"} for {role.role_name}
              </DialogTitle>
              <p className="text-xs text-muted-foreground mt-0.5">
                AI suggestions are deduplicated against current mappings and cross-referenced with the Master Taxonomy.
              </p>
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={aiLoading}
              onClick={() => onRegenerateAi(aiType, true)}
              className="h-8 text-xs gap-1.5 font-medium shrink-0 border-zinc-200 dark:border-zinc-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${aiLoading ? "animate-spin text-violet-600" : ""}`} />
              Regenerate
            </Button>
          </DialogHeader>

          {/* Context Section: Existing Mapped Items */}
          <div className="rounded-xl p-3 bg-muted/40 border border-border text-xs space-y-1.5">
            <div className="flex items-center justify-between text-muted-foreground font-medium">
              <span>Existing {aiType === "SKILLS" ? "Role Skills" : "Keywords"} (Protected & Excluded):</span>
              <span className="font-mono">
                {aiType === "SKILLS" ? roleSkills.length : roleKeywords.length} mapped
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
              {aiType === "SKILLS" ? (
                roleSkills.length === 0 ? (
                  <span className="text-muted-foreground italic">None mapped yet</span>
                ) : (
                  roleSkills.map((s) => (
                    <span
                      key={s.id}
                      className="px-2 py-0.5 rounded-md bg-background border border-border text-muted-foreground text-[11px] font-medium"
                    >
                      ✓ {s.skill_name || `Skill #${s.skill_id}`}
                    </span>
                  ))
                )
              ) : roleKeywords.length === 0 ? (
                <span className="text-muted-foreground italic">None mapped yet</span>
              ) : (
                roleKeywords.map((k) => (
                  <span
                    key={k.alias_id}
                    className="px-2 py-0.5 rounded-md bg-background border border-border text-muted-foreground text-[11px] font-medium"
                  >
                    ✓ {k.alias_name}
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Graceful Error Display */}
          {aiError && (
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 text-xs flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
                <span>{aiError}</span>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onRegenerateAi(aiType, true)}
                className="h-7 text-xs px-2.5 font-bold border-amber-300 text-amber-800 dark:text-amber-200"
              >
                Try Again
              </Button>
            </div>
          )}

          {/* Suggestions List */}
          <div className="flex-1 overflow-y-auto space-y-2 text-xs pr-1 min-h-[160px]">
            {aiLoading ? (
              <div className="p-8 text-center text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin text-violet-500 mx-auto mb-2" />
                Analyzing job taxonomy & deduplicating suggestions…
              </div>
            ) : aiItems.length === 0 && !aiError ? (
              <div className="p-8 text-center text-muted-foreground">
                <p>No new unique suggestions found.</p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onRegenerateAi(aiType, true)}
                  className="mt-3 text-xs gap-1.5"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Force Generate Fresh Ideas
                </Button>
              </div>
            ) : (
              aiItems.map((item, idx) => {
                const isChecked = selectedAiItems.has(item.label);
                return (
                  <motion.div
                    key={item.label}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.12, delay: idx * 0.02 }}
                    onClick={() => {
                      setSelectedAiItems((prev) => {
                        const next = new Set(prev);
                        if (next.has(item.label)) next.delete(item.label);
                        else next.add(item.label);
                        return next;
                      });
                    }}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                      isChecked
                        ? "border-violet-500 bg-violet-50/50 dark:bg-violet-950/20"
                        : "border-border hover:bg-muted/30"
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`h-4 w-4 rounded flex items-center justify-center border transition-colors ${
                          isChecked
                            ? "bg-violet-600 border-violet-600 text-white"
                            : "border-input"
                        }`}
                      >
                        {isChecked && <Check className="h-3 w-3" />}
                      </div>
                      <span className="font-semibold text-foreground">{item.label}</span>

                      {aiType === "SKILLS" && (
                        item.matched_master_id || !item.is_new ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                            Master Skill
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                            New Skill
                          </span>
                        )
                      )}

                      {Boolean(item.is_required) && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300">
                          Required
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-xs font-semibold text-muted-foreground">
                      {Math.round(item.weight * 100)}%
                    </span>
                  </motion.div>
                );
              })
            )}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between pt-3 border-t">
            <span className="text-xs text-muted-foreground">
              {selectedAiItems.size} of {aiItems.length} selected
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => closeAiModal(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                onClick={onAiBulkApply}
                disabled={aiBulkSaving || selectedAiItems.size === 0}
                className="bg-violet-600 hover:bg-violet-700 text-white"
              >
                {aiBulkSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
                Apply Selected ({selectedAiItems.size})
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Skill Modal */}
      <Dialog open={Boolean(editingSkillTarget)} onOpenChange={(open) => !open && setEditingSkillTarget(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <Pencil className="h-4 w-4 text-violet-600" />
              Edit Skill: {editingSkillTarget?.skill_name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-foreground">Importance Weight (0.0 – 1.0)</label>
              <Input
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={editSkillWeight}
                onChange={(e) => setEditSkillWeight(e.target.value)}
                className="h-9 text-xs font-mono"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="edit-skill-req-check"
                checked={editSkillRequired}
                onChange={(e) => setEditSkillRequired(e.target.checked)}
                className="rounded border-input text-violet-600 focus:ring-violet-500 h-4 w-4 cursor-pointer"
              />
              <label htmlFor="edit-skill-req-check" className="font-medium text-foreground cursor-pointer select-none">
                Mark as Required Skill (Mandatory for role matching)
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" size="sm" onClick={() => setEditingSkillTarget(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={onSaveEditSkill}
              disabled={editSkillSaving}
              className="bg-violet-600 hover:bg-violet-700 text-white"
            >
              {editSkillSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
              Save Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Keyword Modal */}
      <Dialog open={Boolean(editingKeywordTarget)} onOpenChange={(open) => !open && setEditingKeywordTarget(null)}>
        <DialogContent className="sm:max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-sm font-bold flex items-center gap-2">
              <Pencil className="h-4 w-4 text-emerald-600" />
              Edit Search Keyword / Synonym
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div className="space-y-1">
              <label className="font-semibold text-foreground">Keyword Alias</label>
              <Input
                value={editAliasName}
                onChange={(e) => setEditAliasName(e.target.value)}
                placeholder="e.g. Front End Engineer"
                className="h-9 text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="font-semibold text-foreground">Match Weight (0.0 – 1.0)</label>
              <Input
                type="number"
                step="0.05"
                min="0"
                max="1"
                value={editKeywordWeight}
                onChange={(e) => setEditKeywordWeight(e.target.value)}
                className="h-9 text-xs font-mono"
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="edit-kw-primary-check"
                checked={editKeywordPrimary}
                onChange={(e) => setEditKeywordPrimary(e.target.checked)}
                className="rounded border-input text-emerald-600 focus:ring-emerald-500 h-4 w-4 cursor-pointer"
              />
              <label htmlFor="edit-kw-primary-check" className="font-medium text-foreground cursor-pointer select-none">
                Primary Role Keyword
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" size="sm" onClick={() => setEditingKeywordTarget(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={onSaveEditKeyword}
              disabled={editKeywordSaving}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {editKeywordSaving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
              Save Changes
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Skill Confirmation Modal */}
      <Dialog
        open={Boolean(deleteSkillTarget)}
        onOpenChange={(open) => !open && setDeleteSkillTarget(null)}
      >
        <DialogContent className="sm:max-w-md sm:gap-2 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-rose-600" />
              Confirm Skill Deletion
            </DialogTitle>
          </DialogHeader>
          <div className="py-2 text-xs space-y-2 text-muted-foreground">
            <p>
              Are you sure you want to permanently delete the skill mapping{" "}
              <strong className="text-foreground">
                &quot;{deleteSkillTarget?.skill_name}&quot;
              </strong>?
            </p>
            <p className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 text-amber-800 dark:text-amber-300 text-[11px]">
              <strong>Data Safeguard:</strong> This operation deletes the skill mapping from this role. Candidates requiring this skill will no longer match against this requirement.
            </p>
          </div>
          <div className="flex items-center justify-end sm:gap-2 gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isDeletingItem}
              onClick={() => setDeleteSkillTarget(null)}
              className="h-9 px-3 rounded-xl text-xs"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={isDeletingItem}
              onClick={onConfirmDeleteSkill}
              className="h-9 px-3 rounded-xl text-xs bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isDeletingItem ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
              Delete Skill
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Skills Confirmation Modal */}
      <Dialog open={bulkDeleteSkillsConfirmOpen} onOpenChange={setBulkDeleteSkillsConfirmOpen}>
        <DialogContent className="sm:max-w-md sm:gap-2 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-rose-600" />
              Confirm Bulk Skill Deletion
            </DialogTitle>
          </DialogHeader>
          <div className="py-2 text-xs space-y-2 text-muted-foreground">
            <p>
              Are you sure you want to delete <strong className="text-foreground">{selectedSkillCount}</strong> selected skill mapping{selectedSkillCount > 1 ? "s" : ""}?
            </p>
            <p className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 text-amber-800 dark:text-amber-300 text-[11px]">
              <strong>Data Safeguard:</strong> This operation deletes all selected skill mappings from this role. Candidates requiring these skills will no longer match against these requirements.
            </p>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isBulkDeletingSkills}
              onClick={() => setBulkDeleteSkillsConfirmOpen(false)}
              className="h-9 px-3 rounded-xl text-xs"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={isBulkDeletingSkills}
              onClick={onConfirmBulkDeleteSkills}
              className="h-9 px-3 rounded-xl text-xs bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isBulkDeletingSkills ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
              Delete {selectedSkillCount} Skills
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Keyword Confirmation Modal */}
      <Dialog
        open={Boolean(deleteKeywordTarget)}
        onOpenChange={(open) => !open && setDeleteKeywordTarget(null)}
      >
        <DialogContent className="sm:max-w-md sm:gap-2 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-rose-600" />
              Confirm Keyword Deletion
            </DialogTitle>
          </DialogHeader>
          <div className="py-2 text-xs space-y-2 text-muted-foreground">
            <p>
              Are you sure you want to permanently delete the keyword/synonym{" "}
              <strong className="text-foreground">
                &quot;{deleteKeywordTarget?.alias_name}&quot;
              </strong>?
            </p>
            <p className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 text-amber-800 dark:text-amber-300 text-[11px]">
              <strong>Data Safeguard:</strong> This removes this search alias/synonym from the role&apos;s lexical index.
            </p>
          </div>
          <div className="flex items-center justify-end sm:gap-2 gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isDeletingItem}
              onClick={() => setDeleteKeywordTarget(null)}
              className="h-9 px-3 rounded-xl text-xs"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={isDeletingItem}
              onClick={onConfirmDeleteKeyword}
              className="h-9 px-3 rounded-xl text-xs bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isDeletingItem ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
              Delete Keyword
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Bulk Delete Keywords Confirmation Modal */}
      <Dialog open={bulkDeleteKwConfirmOpen} onOpenChange={setBulkDeleteKwConfirmOpen}>
        <DialogContent className="sm:max-w-md sm:gap-2 rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-destructive flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-rose-600" />
              Confirm Bulk Keyword Deletion
            </DialogTitle>
          </DialogHeader>
          <div className="py-2 text-xs space-y-2 text-muted-foreground">
            <p>
              Are you sure you want to delete <strong className="text-foreground">{selectedKwCount}</strong> selected keyword{selectedKwCount > 1 ? "s" : ""}?
            </p>
            <p className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 text-amber-800 dark:text-amber-300 text-[11px]">
              <strong>Data Safeguard:</strong> This removes all selected search aliases/synonyms from the role&apos;s lexical index.
            </p>
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              disabled={isBulkDeletingKws}
              onClick={() => setBulkDeleteKwConfirmOpen(false)}
              className="h-9 px-3 rounded-xl text-xs"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={isBulkDeletingKws}
              onClick={onConfirmBulkDeleteKeywords}
              className="h-9 px-3 rounded-xl text-xs bg-rose-600 hover:bg-rose-700 text-white"
            >
              {isBulkDeletingKws ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
              Delete {selectedKwCount} Keywords
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
