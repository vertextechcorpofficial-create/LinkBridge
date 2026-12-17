"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ShareProfileButtonProps {
  /** Public relative path to share (e.g. "/freelancer/123"). Defaults to current page URL. */
  path?: string;
  label?: string;
  className?: string;
}

export function ShareProfileButton({
  path,
  label = "Share",
  className,
}: ShareProfileButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    if (typeof window === "undefined") return;
    const shareUrl = path ? `${window.location.origin}${path}` : window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      toast.success("Public profile link copied to clipboard.");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the profile link.");
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => void handleCopy()}
      className={cn("gap-1.5 text-xs", className)}
      title="Copy public profile link"
    >
      {copied ? <Check className="size-3.5 text-emerald-600" /> : <Share2 className="size-3.5" />}
      <span>{copied ? "Copied" : label}</span>
    </Button>
  );
}
