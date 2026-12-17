"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  EyeOff,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { ReportResponseTemplate, ReviewDecision } from "../types/reports.types";
import { REPORT_STATUS_META, REVIEW_DECISION_META } from "../services/reports.helpers";
import { useResponseTemplates, type SaveTemplateInput } from "../hooks/useResponseTemplates";
import { StatusBadge, Tag } from "./ReportQueue";

const EMPTY_FORM: SaveTemplateInput = {
  template_key: "",
  title: "",
  body: "",
  suggested_status: "ACTIONED",
  suggested_decision: "VALID",
  is_active: true,
  sort_order: 100,
};

export function ResponseTemplatesConfigTab({ revision }: { revision: number }) {
  const {
    templates,
    error,
    loading,
    saving,
    refresh,
    createTemplate,
    updateTemplate,
    deleteTemplate,
  } = useResponseTemplates(revision);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ReportResponseTemplate | null>(null);
  const [form, setForm] = useState<SaveTemplateInput>(EMPTY_FORM);
  const [deleteTarget, setDeleteTarget] = useState<ReportResponseTemplate | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (statusFilter === "ACTIVE" && !tpl.is_active) return false;
      if (statusFilter === "INACTIVE" && tpl.is_active) return false;
      if (!q) return true;
      return (
        tpl.title.toLowerCase().includes(q) ||
        tpl.template_key.toLowerCase().includes(q) ||
        tpl.body.toLowerCase().includes(q)
      );
    });
  }, [templates, query, statusFilter]);

  const activeCount = useMemo(() => templates.filter((t) => t.is_active).length, [templates]);

  const reviewDecisionOptions = useMemo(
    () =>
      (Object.entries(REVIEW_DECISION_META) as [ReviewDecision, string][]).map(([value, label]) => ({
        value,
        label,
      })),
    [],
  );

  function openCreate() {
    const nextOrder =
      templates.length > 0 ? Math.max(...templates.map((t) => t.sort_order)) + 10 : 10;
    setEditing(null);
    setForm({ ...EMPTY_FORM, sort_order: nextOrder });
    setEditorOpen(true);
  }

  function openEdit(tpl: ReportResponseTemplate) {
    setEditing(tpl);
    setForm({
      template_key: tpl.template_key,
      title: tpl.title,
      body: tpl.body,
      suggested_status: tpl.suggested_status,
      suggested_decision: tpl.suggested_decision,
      is_active: tpl.is_active,
      sort_order: tpl.sort_order,
    });
    setEditorOpen(true);
  }

  async function handleSave() {
    if (!form.title.trim() || !form.body.trim()) return;
    if (editing) {
      const ok = await updateTemplate(editing.template_id, {
        title: form.title.trim(),
        body: form.body.trim(),
        suggested_status: form.suggested_status,
        suggested_decision: form.suggested_decision,
        is_active: form.is_active,
        sort_order: Number(form.sort_order) || 0,
      });
      if (ok) {
        setEditorOpen(false);
        setEditing(null);
      }
      return;
    }

    const payload: SaveTemplateInput = {
      title: form.title.trim(),
      body: form.body.trim(),
      suggested_status: form.suggested_status,
      suggested_decision: form.suggested_decision,
      is_active: form.is_active,
      sort_order: Number(form.sort_order) || 0,
    };
    if (form.template_key?.trim()) {
      payload.template_key = form.template_key.trim();
    }
    const ok = await createTemplate(payload);
    if (ok) {
      setEditorOpen(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    const ok = await deleteTemplate(deleteTarget.template_id);
    if (ok) setDeleteTarget(null);
  }

  const formInvalid =
    saving ||
    form.title.trim().length < 2 ||
    form.body.trim().length < 10 ||
    form.body.trim().length > 1500;

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border bg-card p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <h2 className="text-base font-semibold tracking-tight sm:text-lg">
              Public Admin Response Templates
            </h2>
            <p className="text-xs text-muted-foreground sm:text-sm">
              Manage neutral response messages shown to reporters on the My Reports page. Changes appear immediately in every moderation review modal.
            </p>
          </div>
          <Button
            className="w-full shrink-0 sm:w-auto"
            onClick={openCreate}
            disabled={saving}
            title="Add a new reusable response template"
          >
            <Plus className="size-4" /> Add template
          </Button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl border bg-muted/20 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Total</p>
            <p className="mt-1 text-xl font-bold">{templates.length}</p>
          </div>
          <div className="rounded-xl border bg-muted/20 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Active</p>
            <p className="mt-1 text-xl font-bold text-emerald-700 dark:text-emerald-300">
              {activeCount}
            </p>
          </div>
          <div className="rounded-xl border bg-muted/20 p-3">
            <p className="text-[11px] font-medium text-muted-foreground">Hidden</p>
            <p className="mt-1 text-xl font-bold text-muted-foreground">
              {templates.length - activeCount}
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-3 flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive sm:flex-row sm:items-center sm:justify-between">
            <span className="inline-flex items-center gap-1.5 wrap-anywhere">
              <AlertCircle className="size-4 shrink-0" />
              {error}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() => void refresh()}
            >
              Retry
            </Button>
          </div>
        )}
      </div>

      <div className="rounded-2xl border bg-card p-3.5 shadow-xs sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by title, key, or response text..."
              aria-label="Search response templates"
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-1.5">
            {(["ALL", "ACTIVE", "INACTIVE"] as const).map((tab) => (
              <Button
                key={tab}
                type="button"
                size="sm"
                variant={statusFilter === tab ? "default" : "outline"}
                className="flex-1 rounded-full text-xs sm:flex-none"
                onClick={() => setStatusFilter(tab)}
              >
                {tab === "ALL" ? "All" : tab === "ACTIVE" ? "Active" : "Inactive"}
              </Button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-muted-foreground">
            Loading response templates...
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <FileText className="size-8 text-muted-foreground/60" />
            <p className="text-sm font-medium">
              {templates.length === 0
                ? "No response templates yet."
                : "No response templates match your filter."}
            </p>
            <p className="text-xs text-muted-foreground">
              {templates.length === 0
                ? "Add your first response template so admins can reuse it when resolving reports."
                : "Try clearing your search or create a new template."}
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-3">
            {filtered.map((tpl) => (
              <div
                key={tpl.template_id}
                className="flex flex-col gap-3 rounded-xl border bg-background p-3.5 transition-colors hover:bg-muted/20 sm:p-4"
              >
                <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-semibold wrap-anywhere sm:text-base">
                        {tpl.title}
                      </h3>
                      {tpl.is_active ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          <CheckCircle2 className="size-3" /> Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          <EyeOff className="size-3" /> Hidden
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <StatusBadge status={tpl.suggested_status} />
                      <Tag>{REVIEW_DECISION_META[tpl.suggested_decision]}</Tag>
                      <Tag>Order {tpl.sort_order}</Tag>
                      <span className="font-mono text-[11px] text-muted-foreground wrap-anywhere">
                        {tpl.template_key}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="flex-1 text-xs sm:flex-none"
                      disabled={saving}
                      onClick={() =>
                        void updateTemplate(tpl.template_id, { is_active: !tpl.is_active })
                      }
                    >
                      {tpl.is_active ? "Disable" : "Enable"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="flex-1 text-xs sm:flex-none"
                      disabled={saving}
                      onClick={() => openEdit(tpl)}
                    >
                      <Pencil className="size-3.5" /> Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      disabled={saving}
                      aria-label={`Delete ${tpl.title}`}
                      onClick={() => setDeleteTarget(tpl)}
                    >
                      <Trash2 className="size-3.5" />
                      <span className="sm:hidden">Delete</span>
                    </Button>
                  </div>
                </div>

                <p className="rounded-lg border bg-muted/20 p-3 text-xs leading-relaxed whitespace-pre-wrap wrap-anywhere text-foreground sm:text-sm">
                  {tpl.body}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create / Edit Template Modal */}
      <Dialog
        open={editorOpen}
        onOpenChange={(open) => {
          if (!open && !saving) {
            setEditorOpen(false);
            setEditing(null);
          }
        }}
      >
        <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
          <DialogHeader className="border-b px-4 py-4 sm:px-6">
            <DialogTitle>{editing ? "Edit response template" : "Add response template"}</DialogTitle>
            <DialogDescription>
              Keep responses neutral and professional. Reporters see this text on their My Reports page—never include confidential investigation notes.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-6">
            <div className="space-y-1.5">
              <label htmlFor="tpl-title" className="text-xs font-medium text-muted-foreground">
                Template title
              </label>
              <Input
                id="tpl-title"
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g., Valid Report — Action Taken"
              />
            </div>

            {!editing ? (
              <div className="space-y-1.5">
                <label htmlFor="tpl-key" className="text-xs font-medium text-muted-foreground">
                  Template key (optional)
                </label>
                <Input
                  id="tpl-key"
                  maxLength={64}
                  value={form.template_key ?? ""}
                  onChange={(e) => setForm((prev) => ({ ...prev, template_key: e.target.value }))}
                  placeholder="Auto-generated from title if left blank (e.g., spam_removed)"
                />
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-lg border bg-muted/20 px-3 py-2 text-xs">
                <span className="text-muted-foreground">Template key</span>
                <code className="font-mono font-medium wrap-anywhere">{editing.template_key}</code>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-muted-foreground">
                  Suggested report status
                </span>
                <Select
                  value={form.suggested_status}
                  onValueChange={(value) =>
                    setForm((prev) => ({
                      ...prev,
                      suggested_status: value as "ACTIONED" | "DISMISSED",
                    }))
                  }
                >
                  <SelectTrigger className="w-full" aria-label="Suggested report status">
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value="ACTIONED">{REPORT_STATUS_META.ACTIONED}</SelectItem>
                    <SelectItem value="DISMISSED">{REPORT_STATUS_META.DISMISSED}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-muted-foreground">
                  Suggested review decision
                </span>
                <SearchableSelect
                  options={reviewDecisionOptions}
                  value={form.suggested_decision}
                  ariaLabel="Suggested review decision"
                  placeholder="Select review decision…"
                  searchPlaceholder="Search review decision…"
                  onValueChange={(value) =>
                    setForm((prev) => ({
                      ...prev,
                      suggested_decision: value as ReviewDecision,
                    }))
                  }
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="tpl-order" className="text-xs font-medium text-muted-foreground">
                  Display order
                </label>
                <Input
                  id="tpl-order"
                  type="number"
                  min={0}
                  max={10000}
                  value={form.sort_order}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, sort_order: Number(e.target.value) || 0 }))
                  }
                />
              </div>

              <div className="flex items-end">
                <label className="flex h-9 w-full cursor-pointer items-center justify-between rounded-md border px-3 text-xs font-medium">
                  <span>Show in moderation modal</span>
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={form.is_active}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, is_active: e.target.checked }))
                    }
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="tpl-body" className="text-xs font-medium text-muted-foreground">
                Public response message
              </label>
              <Textarea
                id="tpl-body"
                rows={6}
                maxLength={1500}
                value={form.body}
                onChange={(e) => setForm((prev) => ({ ...prev, body: e.target.value }))}
                placeholder="Write the neutral message that will be displayed to the reporter..."
              />
              <p className="text-right text-[11px] text-muted-foreground">
                {form.body.length}/1500
              </p>
            </div>
          </div>

          <DialogFooter className="flex-col-reverse gap-2 border-t px-4 py-3 sm:flex-row sm:px-6">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={saving}
              onClick={() => {
                setEditorOpen(false);
                setEditing(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="w-full sm:w-auto"
              disabled={formInvalid}
              onClick={() => void handleSave()}
            >
              {saving ? "Saving..." : editing ? "Save changes" : "Create template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !saving) setDeleteTarget(null);
        }}
      >
        <DialogContent className="w-[calc(100vw-1.5rem)] max-w-md">
          <DialogHeader>
            <DialogTitle>Delete response template?</DialogTitle>
            <DialogDescription>
              This removes <strong className="text-foreground">{deleteTarget?.title}</strong> from the moderation template picker. Previously resolved reports keep their saved responses unchanged.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              disabled={saving}
              onClick={() => setDeleteTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="w-full sm:w-auto"
              disabled={saving}
              onClick={() => void handleConfirmDelete()}
            >
              {saving ? "Deleting..." : "Delete template"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
