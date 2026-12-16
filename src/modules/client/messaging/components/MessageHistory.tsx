"use client";

import { useEffect, useState } from "react";
import type { Conversation } from "../types";

interface Hit { id: number; conversationId: number; excerpt: string; date: string }

export function MessageHistory({ query, archived, conversations, onOpen }: {
  query: string;
  archived: boolean;
  conversations: Conversation[];
  onOpen: (thread: Conversation, id: number) => void;
}) {
  const [hits, setHits] = useState<Hit[]>([]);
  const [before, setBefore] = useState<number | null>(null);
  const [next, setNext] = useState<number | null>(null);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (query.length < 2 || query.length > 100) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/client/messaging/history", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query, archived, before }), signal: controller.signal,
        });
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (controller.signal.aborted) return;
        setHits((prev) => [...prev, ...data.results]);
        setNext(data.before);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }, before ? 0 : 400);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [archived, query, before, retry]);

  const valid = query.length >= 2 && query.length <= 100;
  const threads = new Map(conversations.map((thread) => [thread.conversation_id, thread]));
  const visibleHits = hits.filter((hit) => threads.has(hit.conversationId));
  return (
    <div className="divide-y text-xs">
      <p className="p-4 text-muted-foreground" role="status">
        {!valid ? "Enter 2–100 characters to search message text." : busy ? "Searching history…"
          : failed ? "Could not search messages." : visibleHits.length === 1 ? "1 matching message"
          : visibleHits.length ? `${visibleHits.length} matching messages`
          : next ? "No matches in this part of the history." : "No matching messages."}
      </p>
      {visibleHits.map((hit) => {
        const thread = threads.get(hit.conversationId);
        return thread && (
          <button type="button" key={hit.id} onClick={() => onOpen(thread, hit.id)}
            className="block w-full space-y-1 p-4 text-left hover:bg-muted focus-visible:bg-muted">
            <span className="block truncate font-semibold">{thread.other_party_name} · {hit.date.slice(0, 10)}</span>
            <span className="block truncate text-primary">{thread.job_title || "Direct message"}</span>
            <span className="block break-words text-muted-foreground">{hit.excerpt}</span>
          </button>
        );
      })}
      {!busy && (failed || next) && (
        <button type="button" className="w-full p-3 font-medium text-primary" onClick={() => {
          setBusy(true);
          if (failed) { setFailed(false); setRetry((n) => n + 1); }
          else setBefore(next);
        }}>{failed ? "Try again" : "Search older messages"}</button>
      )}
    </div>
  );
}
