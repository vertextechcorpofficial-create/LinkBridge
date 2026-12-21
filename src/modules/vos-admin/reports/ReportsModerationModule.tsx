"use client";

import { useState } from "react";
import {
  Briefcase,
  Building2,
  MessageSquareWarning,
  RefreshCw,
  ShieldAlert,
  SlidersHorizontal,
  Star,
  UserRound,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { refreshPending, useReportsPending } from "./hooks/useReportsPending";
import { refreshResponseTemplates } from "./hooks/useResponseTemplates";
import { ContentReportsTab } from "./components/ContentReportsTab";
import { MessageReportsTab } from "./components/MessageReportsTab";
import { ReviewReportsTab } from "./components/ReviewReportsTab";
import { ResponseTemplatesConfigTab } from "./components/ResponseTemplatesConfigTab";

export function ReportsModerationModule() {
  const pending = useReportsPending();
  const [revision, setRevision] = useState(0);

  const queueTabs = [
    ["jobs", Briefcase, "Jobs", pending?.jobsPending],
    ["companies", Building2, "Companies", pending?.companiesPending],
    ["profiles", UserRound, "Profiles", pending?.profilesPending],
    ["messages", MessageSquareWarning, "Messages", pending?.messagesPending],
    ["reviews", Star, "Company Reviews", pending?.reviewsPending],
  ] as const;

  return (
    <div className="mx-auto min-h-0 w-full max-w-[1600px] space-y-5 overflow-y-auto p-3.5 sm:space-y-6 sm:p-6 md:p-8">
      <header className="flex flex-col gap-3 border-b pb-4 sm:flex-row sm:items-center sm:justify-between sm:pb-5">
        <div className="flex items-start gap-3 sm:items-center">
          <ShieldAlert className="size-10 shrink-0 rounded-2xl border border-primary/20 bg-primary/10 p-2 text-primary sm:size-11 sm:p-2.5" />
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight sm:text-3xl">Trust &amp; Safety</h1>
            <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
              Monitor reported jobs, companies, user profiles, messages, and company reviews — including AI policy flags — and configure response templates.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          className="w-full rounded-full sm:w-auto"
          onClick={() => {
            setRevision((n) => n + 1);
            void refreshPending();
            void refreshResponseTemplates(true);
          }}
        >
          <RefreshCw /> Refresh
        </Button>
      </header>
      <Tabs defaultValue="jobs" className="gap-4 sm:gap-5">
        <div className="-mx-3.5 overflow-x-auto px-3.5 pb-1 sm:mx-0 sm:overflow-visible sm:px-0 sm:pb-0">
          <TabsList
            aria-label="Trust and safety sections"
            className="inline-flex h-auto w-max min-w-full flex-nowrap justify-start gap-1 rounded-xl p-1 sm:flex sm:w-fit sm:min-w-0 sm:flex-wrap"
          >
            {queueTabs.map(([key, Icon, label, count]) => (
              <TabsTrigger
                key={key}
                value={key}
                className="gap-1.5 rounded-lg px-2.5 py-2 text-xs whitespace-nowrap sm:gap-2 sm:px-4 sm:text-sm"
              >
                <Icon className="hidden size-4 sm:block" /> {label}
                {typeof count === "number" && count > 0 && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                    {count}
                    <span className="sr-only"> pending</span>
                  </span>
                )}
              </TabsTrigger>
            ))}
            <TabsTrigger
              value="configuration"
              className="gap-1.5 rounded-lg px-2.5 py-2 text-xs whitespace-nowrap sm:gap-2 sm:px-4 sm:text-sm"
            >
              <SlidersHorizontal className="size-3.5 sm:size-4" /> Configuration
            </TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="jobs">
          <ContentReportsTab targetType="JOB" revision={revision} />
        </TabsContent>
        <TabsContent value="companies">
          <ContentReportsTab targetType="COMPANY" revision={revision} />
        </TabsContent>
        <TabsContent value="profiles">
          <ContentReportsTab targetType="PROFILE" revision={revision} />
        </TabsContent>
        <TabsContent value="messages">
          <MessageReportsTab revision={revision} />
        </TabsContent>
        <TabsContent value="reviews">
          <ReviewReportsTab revision={revision} />
        </TabsContent>
        <TabsContent value="configuration">
          <ResponseTemplatesConfigTab revision={revision} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
