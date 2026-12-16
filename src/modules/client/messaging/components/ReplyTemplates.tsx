"use client";

import { useMemo, useRef, useState } from "react";
import {
  Copy,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  TextQuote,
  Trash2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useReplyTemplates } from "../hooks/useReplyTemplates";
import {
  MAX_TEMPLATES_PER_USER,
  STARTER_REPLY_TEMPLATES,
  TEMPLATE_BODY_MAX_LENGTH,
  TEMPLATE_TITLE_MAX_LENGTH,
  TEMPLATE_VARIABLES,
  type ReplyTemplateItem,
  interpolateReplyTemplate,
  validateReplyTemplateInput,
} from "../utils/reply-templates";

type PanelMode = "use" | "create" | "edit";

export function ReplyTemplates({
  recipient,
  job,
  insert,
  disabled,
}: {
  recipient: string;
  job?: string | null;
  insert: (text: string) => void;
  disabled: boolean;
}) {
  const {
    customTemplates,
    loading,
    saving,
    deletingId,
    loadError,
    ensureLoaded,
    createTemplate,
    updateTemplate,
    deleteTemplate,
  } = useReplyTemplates();

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<PanelMode>("use");
  const [selectedKey, setSelectedKey] = useState<string>(STARTER_REPLY_TEMPLATES[0].key);
  const [draftBody, setDraftBody] = useState<string>("");

  // Create / Edit form state
  const [editingTemplateId, setEditingTemplateId] = useState<number | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formBody, setFormBody] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReplyTemplateItem | null>(null);

  const formBodyRef = useRef<HTMLTextAreaElement>(null);

  const allTemplates = useMemo<ReplyTemplateItem[]>(
    () => [...customTemplates, ...STARTER_REPLY_TEMPLATES],
    [customTemplates]
  );

  const quickPickTemplates = useMemo<ReplyTemplateItem[]>(
    () => allTemplates.slice(0, 4),
    [allTemplates]
  );
  const overflowCount = Math.max(0, allTemplates.length - quickPickTemplates.length);

  const selectedTemplate = useMemo<ReplyTemplateItem>(
    () => allTemplates.find((t) => t.key === selectedKey) ?? STARTER_REPLY_TEMPLATES[0],
    [allTemplates, selectedKey]
  );

  const atTemplateLimit = customTemplates.length >= MAX_TEMPLATES_PER_USER;

  function selectTemplate(item: ReplyTemplateItem) {
    setSelectedKey(item.key);
    setDraftBody(interpolateReplyTemplate(item.body, recipient, job));
    setMode("use");
    setFormError(null);
    setDeleteTarget(null);
  }

  function handleOpen() {
    const initial = customTemplates[0] ?? STARTER_REPLY_TEMPLATES[0];
    selectTemplate(initial);
    setOpen(true);
    void ensureLoaded();
  }

  function startCreate(prefill?: { title?: string; body?: string }) {
    setMode("create");
    setEditingTemplateId(null);
    setFormTitle(prefill?.title ?? "");
    setFormBody(prefill?.body ?? "");
    setFormError(null);
    setDeleteTarget(null);
  }

  function startEdit(item: ReplyTemplateItem) {
    if (item.isDefault || item.templateId === null) return;
    setMode("edit");
    setEditingTemplateId(item.templateId);
    setFormTitle(item.title);
    setFormBody(item.body);
    setFormError(null);
    setDeleteTarget(null);
  }

  function insertVariableToken(token: string) {
    const el = formBodyRef.current;
    if (!el) {
      setFormBody((prev) => `${prev}${token}`);
      return;
    }
    const start = el.selectionStart ?? formBody.length;
    const end = el.selectionEnd ?? formBody.length;
    const next = `${formBody.slice(0, start)}${token}${formBody.slice(end)}`;
    setFormBody(next);
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + token.length;
      el.setSelectionRange(cursor, cursor);
    });
  }

  async function handleSaveForm() {
    const validated = validateReplyTemplateInput(formTitle, formBody);
    if (!validated.ok) {
      setFormError(validated.error);
      return;
    }
    setFormError(null);

    if (mode === "create") {
      const created = await createTemplate(validated.title, validated.body);
      if (created) {
        selectTemplate(created);
      }
      return;
    }

    if (mode === "edit" && editingTemplateId !== null) {
      const updated = await updateTemplate(editingTemplateId, validated.title, validated.body);
      if (updated) {
        selectTemplate(updated);
      }
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || deleteTarget.templateId === null) return;
    const ok = await deleteTemplate(deleteTarget.templateId, deleteTarget.title);
    if (!ok) return;
    const deletedId = deleteTarget.templateId;
    setDeleteTarget(null);
    const remaining = customTemplates.find((t) => t.templateId !== deletedId);
    selectTemplate(remaining ?? STARTER_REPLY_TEMPLATES[0]);
  }

  const liveFormPreview = useMemo(
    () => (formBody.trim() ? interpolateReplyTemplate(formBody, recipient, job) : ""),
    [formBody, recipient, job]
  );

  const isDeletingSelected =
    selectedTemplate.templateId !== null && deletingId === selectedTemplate.templateId;
  const isDeletingTarget =
    deleteTarget?.templateId !== null &&
    deleteTarget?.templateId !== undefined &&
    deletingId === deleteTarget.templateId;

  return (
    <>
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (!nextOpen) {
          setDeleteTarget(null);
          setFormError(null);
        }
      }}
    >
      <div
        role="toolbar"
        aria-label="Quick reply templates"
        className="mb-2 flex items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <button
          type="button"
          title="Browse or manage saved reply templates"
          className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"
          disabled={disabled}
          onClick={handleOpen}
        >
          <TextQuote className="size-3.5" />
          Reply templates
        </button>

        <span className="h-3.5 w-px shrink-0 bg-border/80" aria-hidden="true" />

        {quickPickTemplates.map((item) => (
          <button
            key={item.key}
            type="button"
            disabled={disabled}
            title={`Insert "${item.title}" into draft`}
            onClick={() => insert(interpolateReplyTemplate(item.body, recipient, job))}
            className="max-w-[160px] shrink-0 cursor-pointer truncate rounded-full border border-border/70 bg-muted/50 px-2.5 py-1 text-xs font-medium text-foreground transition hover:border-primary/40 hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"
          >
            {item.title}
          </button>
        ))}

        {overflowCount > 0 && (
          <button
            type="button"
            disabled={disabled}
            title="View all reply templates"
            onClick={handleOpen}
            className="shrink-0 cursor-pointer rounded-full border border-dashed border-border/80 px-2.5 py-1 text-xs font-medium text-muted-foreground transition hover:border-primary/40 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-40"
          >
            +{overflowCount} more
          </button>
        )}
      </div>

      <DialogContent className="flex h-[84dvh] max-h-[760px] flex-col gap-0 overflow-hidden p-0 sm:max-w-4xl">
        <DialogHeader className="border-b border-border/70 px-6 py-4">
          <DialogTitle>Reply templates</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            To {recipient || "Recipient"} · {job || "Direct message"}
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto md:grid-cols-[260px_1fr] md:overflow-hidden">
          {/* Left column: template list */}
          <aside
            aria-label="Template list"
            className="flex flex-col gap-3 border-b border-border/70 bg-muted/25 p-4 md:overflow-y-auto md:border-r md:border-b-0"
          >
            <Button
              type="button"
              size="sm"
              variant={mode === "create" ? "default" : "outline"}
              disabled={saving || atTemplateLimit}
              title={
                atTemplateLimit
                  ? `Limit of ${MAX_TEMPLATES_PER_USER} saved templates reached`
                  : "Create a new reusable reply template"
              }
              onClick={() => startCreate()}
              className="w-full justify-start gap-1.5"
            >
              <Plus className="size-3.5" />
              New template
            </Button>

            {/* Saved custom templates */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  My templates ({customTemplates.length})
                </span>
                {loading && <Loader2 className="size-3 animate-spin text-muted-foreground" />}
              </div>

              {loadError && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-2.5 text-xs text-destructive">
                  <p className="wrap-anywhere">{loadError}</p>
                  <button
                    type="button"
                    onClick={() => void ensureLoaded(true)}
                    className="mt-1.5 inline-flex cursor-pointer items-center gap-1 font-medium underline underline-offset-2 hover:opacity-80"
                  >
                    <RefreshCw className="size-3" />
                    Retry
                  </button>
                </div>
              )}

              {!loading && !loadError && customTemplates.length === 0 && (
                <p className="px-1 text-xs leading-relaxed text-muted-foreground">
                  No saved templates yet. Create one to reuse across conversations.
                </p>
              )}

              <div className="space-y-1">
                {customTemplates.map((item) => {
                  const active = mode !== "create" && selectedTemplate.key === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => selectTemplate(item)}
                      className={cn(
                        "w-full cursor-pointer rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition wrap-anywhere focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-transparent text-foreground hover:bg-muted"
                      )}
                    >
                      {item.title}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Read-only starter templates */}
            <div className="space-y-1.5 border-t border-border/60 pt-3">
              <span className="block px-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                Starter templates
              </span>
              <div className="space-y-1">
                {STARTER_REPLY_TEMPLATES.map((item) => {
                  const active = mode === "use" && selectedTemplate.key === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      aria-pressed={active}
                      onClick={() => selectTemplate(item)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-transparent text-foreground hover:bg-muted"
                      )}
                    >
                      <span className="min-w-0 flex-1 wrap-anywhere">{item.title}</span>
                      <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
                        Default
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          {/* Right column: use or create/edit */}
          <div className="flex min-w-0 flex-col gap-3 p-5 md:overflow-y-auto">
            {mode === "use" ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-foreground wrap-anywhere">
                        {selectedTemplate.title}
                      </h3>
                      {selectedTemplate.isDefault && (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          Default
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Review or adjust the text below before adding it to your draft.
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {selectedTemplate.isDefault ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={atTemplateLimit}
                        title="Save a customizable copy to My templates"
                        onClick={() =>
                          startCreate({
                            title: `${selectedTemplate.title} (Custom)`,
                            body: selectedTemplate.body,
                          })
                        }
                        className="h-7 gap-1 px-2 text-xs"
                      >
                        <Copy className="size-3.5" />
                        Save copy
                      </Button>
                    ) : (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={isDeletingSelected}
                          title="Edit saved template"
                          onClick={() => startEdit(selectedTemplate)}
                          className="h-7 gap-1 px-2 text-xs"
                        >
                          <Pencil className="size-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={isDeletingSelected}
                          title="Delete saved template"
                          onClick={() => setDeleteTarget(selectedTemplate)}
                          className="h-7 gap-1 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                          Delete
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-1.5">
                  <label
                    htmlFor="reply-template-draft-preview"
                    className="text-xs font-medium text-foreground"
                  >
                    Message preview
                  </label>
                  <textarea
                    id="reply-template-draft-preview"
                    className="min-h-60 w-full flex-1 resize-y rounded-lg border border-input bg-background px-3.5 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Changes made here apply only to this draft and won&apos;t modify the saved
                    template.
                  </p>
                </div>
              </>
            ) : (
              <>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    {mode === "create" ? "New reply template" : "Edit reply template"}
                  </h3>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Saved to your account so you can reuse it in any client conversation.
                  </p>
                </div>

                {formError && (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
                  >
                    {formError}
                  </p>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="reply-template-title"
                      className="text-xs font-medium text-foreground"
                    >
                      Template name
                    </label>
                    <span className="text-[11px] text-muted-foreground">
                      {formTitle.trim().length}/{TEMPLATE_TITLE_MAX_LENGTH}
                    </span>
                  </div>
                  <input
                    id="reply-template-title"
                    type="text"
                    maxLength={TEMPLATE_TITLE_MAX_LENGTH}
                    placeholder="e.g., Portfolio request"
                    value={formTitle}
                    onChange={(e) => {
                      setFormTitle(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="h-9 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="reply-template-body"
                      className="text-xs font-medium text-foreground"
                    >
                      Message body
                    </label>
                    <span className="text-[11px] text-muted-foreground">
                      {formBody.length}/{TEMPLATE_BODY_MAX_LENGTH}
                    </span>
                  </div>
                  <textarea
                    ref={formBodyRef}
                    id="reply-template-body"
                    maxLength={TEMPLATE_BODY_MAX_LENGTH}
                    placeholder="Hi {first}, thanks for applying for {role}..."
                    value={formBody}
                    onChange={(e) => {
                      setFormBody(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="min-h-48 w-full resize-y rounded-lg border border-input bg-background px-3.5 py-3 text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                  />
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span className="text-[11px] text-muted-foreground">Insert variable:</span>
                    {TEMPLATE_VARIABLES.map((v) => (
                      <button
                        key={v.token}
                        type="button"
                        title={v.description}
                        onClick={() => insertVariableToken(v.token)}
                        className="cursor-pointer rounded-md border border-border bg-muted/60 px-2 py-0.5 font-mono text-[11px] text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        + {v.token}
                      </button>
                    ))}
                  </div>
                </div>

                {liveFormPreview && (
                  <div className="rounded-lg border border-border/70 bg-muted/30 p-3">
                    <span className="block text-[11px] font-medium text-muted-foreground">
                      Preview for {recipient || "Recipient"}
                    </span>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-foreground wrap-anywhere">
                      {liveFormPreview}
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        <DialogFooter className="border-t border-border/70 bg-muted/15 px-6 py-3.5">
          {mode === "use" ? (
            <>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={disabled || !draftBody.trim()}
                onClick={() => {
                  insert(draftBody.trim());
                  setOpen(false);
                }}
              >
                Add to draft
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => selectTemplate(selectedTemplate)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={saving || !formTitle.trim() || !formBody.trim()}
                onClick={() => void handleSaveForm()}
                className="gap-1.5"
              >
                {saving && <Loader2 className="size-3.5 animate-spin" />}
                {mode === "create" ? "Save template" : "Save changes"}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>

    <Dialog
      open={deleteTarget !== null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isDeletingTarget) {
          setDeleteTarget(null);
        }
      }}
    >
      <DialogContent className="sm:max-w-md" showCloseButton={!isDeletingTarget}>
        <DialogHeader>
          <DialogTitle>Delete reply template?</DialogTitle>
          <DialogDescription className="wrap-anywhere">
            Are you sure you want to delete &ldquo;{deleteTarget?.title}&rdquo;? This action
            cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isDeletingTarget}
            onClick={() => setDeleteTarget(null)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={isDeletingTarget}
            onClick={() => void handleConfirmDelete()}
            className="gap-1.5"
          >
            {isDeletingTarget && <Loader2 className="size-3.5 animate-spin" />}
            Delete template
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}
