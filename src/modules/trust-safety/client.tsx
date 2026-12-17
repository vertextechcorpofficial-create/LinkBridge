"use client";
import { useEffect, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Flag, LockKeyhole, UploadCloud, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useAuthSession } from "@/hooks/useAuthSession";
import { explain, portal, reasons, type Target } from "./policy";
export const inputStyle =
  "rounded-lg border bg-background px-3 py-2 text-sm min-w-0 focus-visible:ring-2 focus-visible:ring-primary";
export const box = "rounded-xl border bg-card p-4 shadow-xs";
export const date = (v?: string | null) => (v ? v.slice(0, 16).replace("T", " ") : "—");
export async function api<T>(path: string, data?: unknown, key?: string): Promise<T> {
  const form = data instanceof FormData;
  const r = await fetch("/api/" + path, {
    cache: "no-store",
    ...(data !== undefined
      ? {
          method: "POST",
          headers: {
            ...(!form ? { "Content-Type": "application/json" } : {}),
            "Idempotency-Key": key || crypto.randomUUID(),
          },
          body: form ? data : JSON.stringify(data),
        }
      : {}),
  });
  const result = await r.json().catch(() => null);
  if (!r.ok || result === null)
    throw Object.assign(new Error(result?.error || "This service is unavailable. Please retry."), {
      report: result?.report_id,
      code: result?.code,
    });
  return result;
}
export function useData<T>(path: string, tick = 0): { data?: T; error?: string } {
  const [value, set] = useState<{ path: string; data?: T; error?: string }>();
  useEffect(() => {
    if (!path) return;
    let live = true;
    api<T>(path)
      .then((data) => {
        if (live) set({ path, data });
      })
      .catch((e) => {
        if (live) set((prev) => ({ path, error: e.message, data: prev?.path === path ? prev.data : undefined }));
      });
    return () => {
      live = false;
    };
  }, [path, tick]);
  return value?.path === path ? value : {};
}
export function Media({ ids }: { ids: number[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {ids.map((id) => (
        <a
          key={id}
          href={"/api/shared/reports/evidence/" + id}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-lg border p-1"
        >
          <Image
            width={88}
            height={72}
            unoptimized
            className="h-20 object-cover rounded"
            alt={"Open evidence " + id}
            src={"/api/shared/reports/evidence/" + id}
          />
        </a>
      ))}
    </div>
  );
}
type Props = {
  path: string;
  title: string;
  target?: Target;
  targetId?: number;
  label: string;
  onDone?: () => void;
  icon?: boolean;
  onDismiss?: () => void;
};
type FileItem = { file: File; url: string; id?: number };
export function Submission({ path, title, target, targetId, label, onDone, icon, onDismiss }: Props) {
  const { role } = useAuthSession();
  const [open, setOpen] = useState(!!onDismiss),
    [busy, setBusy] = useState(false),
    [code, select] = useState(""),
    [details, write] = useState(""),
    [files, setFiles] = useState<FileItem[]>([]),
    [key, setKey] = useState<string>(() => (onDismiss ? crypto.randomUUID() : ""));
  const [view, setView] = useState<number>();
  const dirty = !!(details || files.length || code);
  function close() {
    for (const f of files) URL.revokeObjectURL(f.url);
    setFiles([]);
    write("");
    select("");
    setView(undefined);
    setOpen(false);
    onDismiss?.();
  }
  function add(input: FileList | null) {
    if (!input || busy) return;
    const batch = Array.from(input);
    if (
      files.length + batch.length > 3 ||
      batch.some((f) => f.size > 5242880 || !["image/png", "image/jpeg", "image/webp"].includes(f.type))
    )
      return toast.error("Choose up to three PNG, JPEG or WebP files, each up to 5 MB.");
    setFiles([...files, ...batch.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  }
  async function send() {
    if (busy) return;
    setBusy(true);
    try {
      const evidence = [];
      for (const file of files) {
        let id = file.id;
        if (!id) {
          const form = new FormData();
          form.append("file", file.file);
          id = (await api<{ id: number }>("shared/reports/evidence", form)).id;
          setFiles((prev) => prev.map((f) => (f.url === file.url ? { ...f, id } : f)));
        }
        evidence.push(id);
      }
      await api(path, { target_type: target, target_id: targetId, reason_code: code, details, evidence }, key);
      close();
      toast.success(target ? "Report submitted" : "Information submitted");
      onDone?.();
    } catch (e) {
      if (e instanceof Error) {
        toast.error(e.message);
        if ("report" in e) setView(Number(e.report));
      }
    } finally {
      setBusy(false);
    }
  }
  const required = path.endsWith("/appeal");
  return (
    <>
      {!onDismiss && (
        <Button
          type="button"
          size={icon ? "icon" : "sm"}
          variant={target ? "ghost" : "outline"}
          title={label}
          aria-label={label}
          className={target ? "text-muted-foreground hover:text-destructive" : ""}
          onClick={() => {
            setKey(crypto.randomUUID());
            setOpen(true);
          }}
        >
          {target && <Flag className="size-4" />}
          {!icon && label}
        </Button>
      )}
      <Dialog
        open={open}
        onOpenChange={(v) => {
          if (!v && !busy && (!dirty || confirm("Discard your unsent information?"))) close();
        }}
      >
        <DialogContent className="flex flex-col max-h-[90dvh] p-0 gap-0 overflow-hidden sm:max-w-lg">
          <DialogHeader className="px-6 pt-6 pb-4">
            <DialogTitle>{label}</DialogTitle>
            <DialogDescription>
              {target
                ? "Help us keep LinkBridge safe."
                : "Your information will be sent privately to Trust & Safety."}
            </DialogDescription>
          </DialogHeader>
          <div className="px-6 pb-4 min-h-0 overflow-y-auto space-y-4 text-sm">
            <p className="rounded-lg bg-muted p-3 font-medium break-words">{title}</p>
            {target && (
              <div className="space-y-2">
                <p className="font-medium">Reason for reporting *</p>
                <SearchableSelect
                  options={reasons(target)}
                  value={code}
                  onValueChange={select}
                  disabled={busy}
                  placeholder="Select a reason"
                  ariaLabel="Reason for reporting"
                />
              </div>
            )}
            <label className="block font-medium">
              {required ? "Appeal statement *" : "Additional details (optional)"}
              <textarea
                className={inputStyle + " w-full mt-2 min-h-24 font-normal"}
                maxLength={2000}
                value={details}
                onChange={(e) => write(e.target.value)}
                disabled={busy}
                placeholder="Tell us what happened…"
              />
              <span className="block text-right text-xs font-normal text-muted-foreground">
                {details.length} / 2,000
              </span>
            </label>
            <label
              className="flex flex-col items-center gap-1 p-4 rounded-xl border border-dashed cursor-pointer focus-within:ring-2"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                add(e.dataTransfer.files);
              }}
            >
              <UploadCloud className="size-5" />
              Add or drop screenshots
              <span className="text-xs text-muted-foreground">Up to 3 PNG, JPEG or WebP files • 5 MB each</span>
              <input
                className="sr-only"
                type="file"
                multiple
                accept="image/png,image/jpeg,image/webp"
                disabled={busy}
                onChange={(e) => {
                  add(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              {files.map((f) => (
                <div key={f.url} className="relative">
                  <Image
                    src={f.url}
                    unoptimized
                    alt={f.file.name}
                    width={92}
                    height={76}
                    className="h-20 rounded-lg object-cover"
                  />
                  <button
                    className="absolute right-0 top-0 bg-background rounded-full p-1"
                    aria-label={"Remove " + f.file.name}
                    disabled={busy}
                    onClick={() => {
                      URL.revokeObjectURL(f.url);
                      setFiles(files.filter((x) => x !== f));
                    }}
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ))}
            </div>
            {target && (
              <p className="flex items-center gap-2 text-xs text-muted-foreground">
                <LockKeyhole className="size-4" />
                Your identity will remain confidential.
              </p>
            )}
            {view && (
              <a className="text-primary underline" href={"/linkbridge/" + portal(role) + "/reports?id=" + view}>
                View Report
              </a>
            )}
          </div>
          <div className="flex shrink-0 justify-end border-t p-4 gap-2">
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                if (!dirty || confirm("Discard your unsent information?")) close();
              }}
            >
              Cancel
            </Button>
            <Button
              disabled={busy || (target ? !code : !details.trim() && (required || !files.length))}
              onClick={send}
            >
              {busy ? "Submitting…" : target ? "Submit Report" : "Submit"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
export function ReportButton({
  type,
  id,
  title,
  icon = false,
}: {
  type: Target;
  id: unknown;
  title: string;
  icon?: boolean;
}) {
  const session = useAuthSession();
  const { data } = useData<{ eligible: boolean }>(
    session.userId && id && !(type === "PROFILE" && Number(id) === Number(session.userId))
      ? "shared/reports?type=" + type + "&id=" + Number(id) + "&viewer=" + session.userId
      : "",
  );
  if (!data?.eligible) return null;
  return (
    <Submission
      target={type}
      targetId={Number(id)}
      title={title}
      label={"Report " + explain(type)}
      path="shared/reports"
      icon={icon}
    />
  );
}
