"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { explain } from "./policy";
import { useData, api } from "./client";
export function JobSafety({ id }: { id: number }) {
  const [tick, set] = useState(0),
    [busy, wait] = useState(false);
  const { data } = useData<{ restricted: boolean; pending?: string; retry: boolean }>(
    "client/jobs/" + id + "/safety-status",
    tick,
  );
  useEffect(() => {
    if (data?.pending !== "SCREENING") return;
    const timer = setTimeout(() => set((v) => v + 1), 15000);
    return () => clearTimeout(timer);
  }, [data, tick]);
  if (!data?.pending && !data?.restricted) return null;
  return (
    <div className="my-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm space-y-1">
      <p>{data.restricted ? "Recruitment is on hold." : "Proposed revision · " + explain(data.pending || "")}</p>
      <Link className="underline underline-offset-4" href="/linkbridge/safety">
        Decisions and appeals
      </Link>
      {data.retry && (
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={async () => {
            wait(true);
            try {
              await api("client/jobs/" + id + "/safety-retry", {});
              set((v) => v + 1);
              toast.success("Screening retried");
            } catch (e) {
              if (e instanceof Error) toast.error(e.message);
            } finally {
              wait(false);
            }
          }}
        >
          Retry screening
        </Button>
      )}
    </div>
  );
}
