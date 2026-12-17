// src/modules/school-admin/career-fairs/components/InviteEmployersModal.tsx
"use client";

import React, { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Briefcase, Building2, CheckCircle2, Search } from "lucide-react";
import type { VerifiedEmployerCandidate } from "../types/career-fairs.types";

interface InviteEmployersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  candidates: VerifiedEmployerCandidate[];
  isSearching: boolean;
  isSubmitting: boolean;
  onSearch: (q?: string) => Promise<void>;
  onInvite: (companyIds: number[], note: string) => Promise<boolean>;
}

export function InviteEmployersModal({
  open,
  onOpenChange,
  candidates,
  isSearching,
  isSubmitting,
  onSearch,
  onInvite,
}: InviteEmployersModalProps) {
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!open) return;
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setSelectedIds([]);
      setNote("");
      void onSearch("");
    });
    return () => {
      active = false;
    };
  }, [open, onSearch]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      void onSearch(search);
    }, 300);
    return () => clearTimeout(timer);
  }, [search, open, onSearch]);

  const toggleCompany = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = async () => {
    if (selectedIds.length === 0) return;
    const ok = await onInvite(selectedIds, note.trim());
    if (ok) {
      setSelectedIds([]);
      setNote("");
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Invite Verified Partner Employers</DialogTitle>
          <DialogDescription>
            Only active, verified companies with at least one ACTIVE job posting are eligible to
            host an event booth.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 flex-1 min-h-0 flex flex-col py-2">
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              className="pl-9"
              placeholder="Search verified companies by name, city, or province..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex-1 min-h-[220px] max-h-[300px] overflow-y-auto rounded-xl border border-border divide-y divide-border/60">
            {isSearching ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                Searching verified employers...
              </div>
            ) : candidates.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No eligible verified employers with active job postings matched your search.
              </div>
            ) : (
              candidates.map((emp) => {
                const alreadyLinked = Boolean(emp.existing_booth_status);
                const checked = selectedIds.includes(emp.company_id);
                return (
                  <label
                    key={emp.company_id}
                    className={`flex items-start gap-3 p-3 transition-colors ${
                      alreadyLinked
                        ? "opacity-60 bg-muted/20 cursor-not-allowed"
                        : "hover:bg-muted/40 cursor-pointer"
                    }`}
                  >
                    <Checkbox
                      checked={checked}
                      disabled={alreadyLinked}
                      onCheckedChange={() => !alreadyLinked && toggleCompany(emp.company_id)}
                      className="mt-1"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-foreground flex items-center gap-1.5 truncate">
                          <Building2 className="w-3.5 h-3.5 text-primary shrink-0" />
                          {emp.company_name}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Badge
                            variant="outline"
                            className="text-[11px] bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 gap-1"
                          >
                            <Briefcase className="w-3 h-3" />
                            {emp.active_jobs_count} Active Job{emp.active_jobs_count > 1 ? "s" : ""}
                          </Badge>
                          {alreadyLinked && (
                            <Badge variant="secondary" className="text-[11px] gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              {emp.existing_booth_status}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground truncate">
                        {[emp.company_city, emp.company_province].filter(Boolean).join(", ") ||
                          emp.company_email}
                      </p>
                      {emp.sample_job_titles.length > 0 && (
                        <p className="text-[11px] text-muted-foreground truncate">
                          Openings: {emp.sample_job_titles.join(" • ")}
                        </p>
                      )}
                    </div>
                  </label>
                );
              })
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cf-invite-note">Invitation Message (Optional)</Label>
            <Textarea
              id="cf-invite-note"
              rows={2}
              placeholder="Include booth setup notes or target student profiles..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button
            onClick={() => void handleSubmit()}
            disabled={isSubmitting || selectedIds.length === 0}
          >
            {isSubmitting
              ? "Sending Invites..."
              : `Send Invitation (${selectedIds.length})`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
