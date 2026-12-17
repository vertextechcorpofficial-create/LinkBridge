"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { z } from "zod";
import { Bookmark, Trash2, Bell, BellOff } from "lucide-react";
import { toast } from "sonner";
import { useAuthSession } from "@/hooks/useAuthSession";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const entry = z.object({
  name: z.string().trim().min(1).max(48),
  query: z.string().max(4096),
  alerts: z.boolean().optional(),
  matches: z.array(z.string()).optional(),
});
export type SavedFilter = z.infer<typeof entry>;
const schema = z.array(entry).max(20);
function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener("client-filters", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("client-filters", listener);
  };
}

export function useSavedFilters(kind: "views" | "searches") {
  const session = useAuthSession();
  const key = !session.loading && session.isEmployer && session.userId
    ? ["linkbridge", kind, session.companyId, session.userId].join(":") : null;
  function read() {
    try { return key ? localStorage.getItem(key) ?? "[]" : null; }
    catch { return null; }
  }
  const raw = useSyncExternalStore(subscribe, read, () => null);
  const entries = useMemo(() => {
    try { return raw ? schema.parse(JSON.parse(raw)) : []; }
    catch { return []; }
  }, [raw]);

  function change(name: string, next?: SavedFilter) {
    try {
      if (!key) throw new Error();
      const current = schema.parse(JSON.parse(read() ?? "[]"));
      const updated = current.filter((item) => item.name !== name);
      if (next) updated.unshift(next);
      localStorage.setItem(key, JSON.stringify(schema.parse(updated)));
      window.dispatchEvent(new Event("client-filters"));
      return true;
    } catch {
      toast.error("Could not update saved filters. Check browser storage and the 20-item limit.");
      return false;
    }
  }
  return { entries, change, ready: raw !== null };
}

export function SavedFilters({ store, current, onOpen, counts }: {
  store: ReturnType<typeof useSavedFilters>;
  current: Omit<SavedFilter, "name"> | null;
  onOpen: (item: SavedFilter) => void;
  counts?: ReadonlyMap<string, number>;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [removing, setRemoving] = useState("");
  const { entries, change, ready } = store;
  const title = counts ? "Saved searches" : "Saved views";
  const label = counts ? "search" : "view";
  const duplicate = entries.find((e) => e.name.toLowerCase() === name.trim().toLowerCase());

  return (
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); setRemoving(""); setName(""); }}>
      <Button type="button" variant="outline" size="sm" className="gap-1.5 rounded-xl text-xs"
        onClick={() => { setName(""); setRemoving(""); setOpen(true); }}>
        <Bookmark className="size-4" /> {title}{entries.length > 0 && ` (${entries.length})`}
      </Button>
      <DialogContent className="max-h-[85dvh] overflow-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {counts ? "Run a search to save its filters. Enable the bell to check for new matches when you visit Talent Search."
              : "Save the job, status, stage and filters. Candidate search text stays private and is excluded."}
            {" "}Saved for this account in this browser.
          </DialogDescription>
        </DialogHeader>
        {!ready ? <p role="status" className="text-sm">Browser storage is unavailable.</p> :
          current && <form className="flex flex-wrap gap-2" onSubmit={(e) => {
            e.preventDefault();
            const title = name.trim();
            if (!title || duplicate) return;
            if (change(title, { ...current, name: title })) {
              setName("");
              toast.success(`Saved “${title}”`);
            }
          }}>
            <Input className="min-w-0 flex-1" aria-label={`New ${label} name`} placeholder={`Name this ${label}`} required maxLength={48}
              value={name} onChange={(e) => setName(e.target.value)} />
            <Button type="submit" className="shrink-0 max-sm:w-full" disabled={!name.trim() || !!duplicate}>Save {label}</Button>
          </form>}
        {duplicate && <p role="status" className="text-xs text-muted-foreground">Choose a different name.</p>}
        <div className="divide-y">
          {entries.length === 0 && <p className="py-3 text-sm text-muted-foreground">No {title.toLowerCase()} yet.</p>}
          {entries.map((item) => (
            <div key={item.name} className="flex flex-wrap items-center gap-1 py-2">
              <button className="min-w-0 flex-1 truncate rounded-md px-2 py-2 text-left text-sm font-medium hover:bg-muted"
                type="button" onClick={() => { onOpen(item); setOpen(false); }}>
                {item.name}
                {counts && !item.matches && <span className="block text-xs text-muted-foreground">Reopen to start tracking matches</span>}
                {counts && item.alerts && item.matches && <span className="ml-2 text-xs text-primary">
                  {!counts.has(item.name) ? "Checking…" : counts.get(item.name) === -1 ? "Check unavailable" : counts.get(item.name) + " new"}
                </span>}
              </button>
              <div className="flex shrink-0 items-center gap-1">
                {removing === item.name ? <>
                  <Button size="sm" variant="destructive" className="max-md:min-h-10" onClick={() => { change(item.name); setRemoving(""); }}>Remove</Button>
                  <Button size="sm" variant="ghost" className="max-md:min-h-10" onClick={() => setRemoving("")}>Cancel</Button>
                </> : <>
                  {counts && <Button size="icon" variant="ghost" className="max-md:size-10" disabled={!item.matches} aria-pressed={!!item.alerts}
                    aria-label={`New match alerts for ${item.name}`} title="Check for new matches on visit"
                    onClick={() => change(item.name, { ...item, alerts: !item.alerts })}>
                    {item.alerts ? <Bell className="text-primary" /> : <BellOff />}
                  </Button>}
                  <Button size="icon" variant="ghost" className="max-md:size-10" aria-label={`Remove ${item.name}`} onClick={() => setRemoving(item.name)}>
                    <Trash2 className="size-4" />
                  </Button>
                </>}
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
