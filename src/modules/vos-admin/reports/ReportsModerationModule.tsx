"use client";

import { useState } from "react";
import { Flag, MessageSquareWarning, RefreshCw, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { refreshPending, useReportsPending } from "./hooks/useReportsPending";
import { MessageReportsTab } from "./components/MessageReportsTab";
import { ReviewReportsTab } from "./components/ReviewReportsTab";

export function ReportsModerationModule() {
  const pending = useReportsPending();
  const [revision, setRevision] = useState(0);
  return (
    <div className="mx-auto min-h-0 w-full max-w-[1600px] space-y-6 overflow-y-auto p-4 md:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b pb-5">
        <div className="flex items-center gap-3">
          <Flag className="size-11 shrink-0 rounded-2xl border border-primary/20 bg-primary/10 p-2.5 text-primary" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Reports &amp; Moderation</h1>
            <p className="mt-1 text-sm text-muted-foreground">Review reported conversations and company reviews, then record your decision.</p>
          </div>
        </div>
        <Button variant="outline" className="rounded-full" onClick={() => { setRevision(n => n + 1); void refreshPending(); }}>
          <RefreshCw /> Refresh
        </Button>
      </header>
      <Tabs defaultValue="messages" className="gap-5">
        <TabsList aria-label="Report queues" className="grid w-full grid-cols-2 rounded-xl p-1 group-data-[orientation=horizontal]/tabs:h-auto sm:w-fit">
          {([
            ["messages", MessageSquareWarning, "Messages & Conversations", pending?.messagesPending],
            ["reviews", Star, "Company Reviews", pending?.reviewsPending],
          ] as const).map(([key, Icon, label, count]) => (
            <TabsTrigger key={key} value={key} className="gap-2 rounded-lg py-2.5 text-xs whitespace-normal sm:px-5 sm:text-sm">
              <Icon className="hidden sm:block" /> {label}
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                {count ?? "—"}<span className="sr-only"> pending</span>
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="messages"><MessageReportsTab revision={revision} /></TabsContent>
        <TabsContent value="reviews"><ReviewReportsTab revision={revision} /></TabsContent>
      </Tabs>
    </div>
  );
}
