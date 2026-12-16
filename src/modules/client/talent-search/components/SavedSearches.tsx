"use client";

import { useEffect, useRef, useState } from "react";
import { SavedFilters, useSavedFilters, type SavedFilter } from "../../components/SavedFilters";
import { newMatchCount } from "../utils/newMatches";

export function SavedSearches({ snapshot, restore }: {
  snapshot: { query: string; matches?: string[] } | null;
  restore: (query: string) => Promise<string[] | undefined>;
}) {
  const store = useSavedFilters("searches");
  const [counts, setCounts] = useState(new Map<string, number>());
  const [notice, setNotice] = useState<{ name: string; query: string; text: string }>();
  const { entries } = store;
  const latest = useRef(entries);
  useEffect(() => { latest.current = entries; }, [entries]);

  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    async function check() {
      for (const item of entries.filter((entry) => entry.alerts && entry.matches)) {
        try {
          const params = new URLSearchParams(item.query);
          params.set("snapshot", "1");
          params.set("page", "1");
          const res = await fetch("/api/client/talent-search?" + params, { signal });
          const data = await res.json();
          if (signal.aborted) return;
          if (!res.ok || !Array.isArray(data.match_keys) || data.warnings?.length) {
            throw new Error();
          }
          const count = newMatchCount(item.matches, data.match_keys);
          setCounts((prev) => new Map(prev).set(item.name, count));
        } catch {
          if (signal.aborted) return;
          setCounts((prev) => new Map(prev).set(item.name, -1));
        }
      }
    }
    const timer = setTimeout(check, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [entries]);

  async function open(item: SavedFilter) {
    setNotice(undefined);
    const matches = await restore(item.query);
    if (!matches || !latest.current.includes(item)) return;
    const count = newMatchCount(item.matches, matches);
    setNotice({ name: item.name, query: item.query, text: item.matches
      ? `${count} new ${count === 1 ? "match" : "matches"} since you last opened this search`
      : "New matches will be counted from this visit." });
    setCounts((prev) => new Map(prev).set(item.name, 0));
    store.change(item.name, { ...item, matches });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SavedFilters store={store} current={snapshot} counts={counts} onOpen={open} />
      {entries.filter((item) => item.alerts && counts.get(item.name))
        .map((item) => (
          <button key={item.name} type="button" className="rounded-full bg-primary/10 px-3 py-1.5 text-xs font-medium"
            onClick={() => void open(item)}>
            {item.name} · {counts.get(item.name) === -1 ? "Check unavailable" : counts.get(item.name) + " new"}
          </button>
        ))}
      {notice && snapshot?.query === notice.query && entries.some((item) => item.name === notice.name) &&
        <div role="status" className="text-xs text-muted-foreground">
          {notice.name} · {notice.text}
          <button type="button" aria-label="Dismiss match count" className="px-2" onClick={() => setNotice(undefined)}>×</button>
        </div>}
    </div>
  );
}
