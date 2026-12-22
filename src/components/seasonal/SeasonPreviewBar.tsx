// src/components/seasonal/SeasonPreviewBar.tsx
"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import { Eye, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export function SeasonPreviewBar({ seasonKey }: { seasonKey: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const [exiting, setExiting] = React.useState(false);

  if (pathname?.startsWith("/linkbridge/admin/seasonal-themes")) {
    return null;
  }

  const handleExit = async () => {
    setExiting(true);
    try {
      const res = await fetch("/api/vos-admin/seasonal-themes/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ season_key: null }),
      });
      if (!res.ok) {
        // Fallback for non-admin dev cookie preview (?theme=default clears unsigned cookie)
        if (process.env.NODE_ENV !== "production") {
          window.location.href = `${window.location.pathname}?theme=default`;
          return;
        }
        toast.error("Could not exit preview.");
        return;
      }
      toast.success("Exited theme preview.");
      router.refresh();
    } catch {
      toast.error("Network error while exiting preview.");
    } finally {
      setExiting(false);
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex items-center gap-2.5 rounded-full border border-amber-500/40 bg-background/95 px-3.5 py-1.5 text-xs shadow-lg backdrop-blur-md"
    >
      <Eye className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
      <span className="text-foreground">
        Previewing: <code className="font-mono font-semibold">{seasonKey}</code>
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={exiting}
        onClick={handleExit}
        className="h-6 rounded-full px-2 text-xs gap-1 hover:bg-amber-500/15"
      >
        {exiting ? (
          <Loader2 className="h-3 w-3 animate-spin" />
        ) : (
          <X className="h-3 w-3" />
        )}
        Exit preview
      </Button>
    </div>
  );
}
