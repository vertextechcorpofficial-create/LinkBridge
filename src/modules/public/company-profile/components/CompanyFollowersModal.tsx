"use client";

import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Loader2, Users } from "lucide-react";

interface FollowerItem {
  freelancer_user_id: number;
  full_name: string;
  email_masked: string;
  profile_image_url: string | null;
  profile_headline: string | null;
  city: string | null;
  province: string | null;
  is_mutual: boolean;
  created_at: string | null;
}

interface CompanyFollowersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  companyName: string;
  isOwnCompany: boolean;
  followerCount: number;
}

export function CompanyFollowersModal({
  open,
  onOpenChange,
  companyName,
  isOwnCompany,
  followerCount,
}: CompanyFollowersModalProps) {
  const [followers, setFollowers] = useState<FollowerItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !isOwnCompany) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      setError("");
      try {
        const res = await fetch("/api/client/following", { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!active) return;
        if (!res.ok) {
          setError(json.error || "Unable to load follower list.");
          return;
        }
        setFollowers(json.followers ?? []);
      } catch {
        if (active) setError("Unable to load follower list.");
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [open, isOwnCompany]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md sm:max-w-lg rounded-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            {companyName} Followers ({followerCount})
          </DialogTitle>
          <DialogDescription>
            {isOwnCompany
              ? "Verified view of freelancers following your company."
              : "Total number of freelancers following this company."}
          </DialogDescription>
        </DialogHeader>

        {!isOwnCompany ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            Follower details are only visible to the verified company team.
          </div>
        ) : loading ? (
          <div className="py-8 flex items-center justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <div className="py-6 text-center text-sm text-destructive">{error}</div>
        ) : followers.length === 0 ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            No visible followers yet.
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto divide-y divide-border pr-1">
            {followers.map((item) => (
              <div key={item.freelancer_user_id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-semibold truncate">{item.full_name}</p>
                    {item.is_mutual && (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        Mutual
                      </Badge>
                    )}
                  </div>
                  {item.profile_headline && (
                    <p className="text-xs text-muted-foreground truncate">{item.profile_headline}</p>
                  )}
                  <p className="text-[11px] text-muted-foreground/80">{item.email_masked}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
