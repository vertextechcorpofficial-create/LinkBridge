"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Bell, BellOff, Building2, ExternalLink, Loader2, Users } from "lucide-react";
import { toast } from "sonner";

export interface FreelancerFollowItem {
  company_id: number;
  company_name: string;
  company_code: string | null;
  company_logo: string | null;
  verification_status: string | null;
  notify_new_jobs?: boolean;
  is_mutual: boolean;
  created_at: string | null;
}

interface FreelancerFollowingModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab: "following" | "followers";
  onCountsChange?: (followingCount: number, followersCount: number) => void;
}

export function FreelancerFollowingModal({
  open,
  onOpenChange,
  initialTab,
  onCountsChange,
}: FreelancerFollowingModalProps) {
  const [selectedTab, setSelectedTab] = useState<"following" | "followers" | null>(null);
  const [following, setFollowing] = useState<FreelancerFollowItem[]>([]);
  const [followers, setFollowers] = useState<FreelancerFollowItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmUnfollow, setConfirmUnfollow] = useState<FreelancerFollowItem | null>(null);

  const activeTab = selectedTab ?? initialTab;

  useEffect(() => {
    if (!open) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setLoading(true);
      try {
        const res = await fetch("/api/freelancer/following", { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        if (!active) return;
        const fList = (json.following ?? []) as FreelancerFollowItem[];
        const rList = (json.followers ?? []) as FreelancerFollowItem[];
        setFollowing(fList);
        setFollowers(rList);
        onCountsChange?.(fList.length, rList.length);
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [open, onCountsChange]);

  const handleToggleAlert = async (item: FreelancerFollowItem) => {
    const nextVal = !item.notify_new_jobs;
    setBusyId(item.company_id);
    setFollowing((prev) =>
      prev.map((c) =>
        c.company_id === item.company_id ? { ...c, notify_new_jobs: nextVal } : c
      )
    );
    try {
      const res = await fetch(`/api/freelancer/following/${item.company_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notify_new_jobs: nextVal }),
      });
      if (!res.ok) {
        setFollowing((prev) =>
          prev.map((c) =>
            c.company_id === item.company_id ? { ...c, notify_new_jobs: !nextVal } : c
          )
        );
        toast.error("Failed to update job alert preference.");
        return;
      }
      toast.success(nextVal ? "New job alerts enabled." : "New job alerts muted.");
    } catch {
      setFollowing((prev) =>
        prev.map((c) =>
          c.company_id === item.company_id ? { ...c, notify_new_jobs: !nextVal } : c
        )
      );
      toast.error("Failed to update job alert preference.");
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmUnfollow = async () => {
    if (!confirmUnfollow) return;
    const target = confirmUnfollow;
    setConfirmUnfollow(null);
    setBusyId(target.company_id);
    try {
      const res = await fetch(`/api/freelancer/following/${target.company_id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Failed to unfollow company.");
        return;
      }
      const next = following.filter((c) => c.company_id !== target.company_id);
      setFollowing(next);
      onCountsChange?.(next.length, followers.length);
      toast.success(`Unfollowed ${target.company_name}.`);
    } catch {
      toast.error("Failed to unfollow company.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSelectedTab(null);
          onOpenChange(nextOpen);
        }}
      >
        <DialogContent className="max-w-md sm:max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              Following & Followers
            </DialogTitle>
            <DialogDescription>
              Manage companies you follow and see verified companies following you.
            </DialogDescription>
          </DialogHeader>

          <Tabs value={activeTab} onValueChange={(v) => setSelectedTab(v as "following" | "followers")}>
            <TabsList className="grid w-full grid-cols-2 rounded-xl">
              <TabsTrigger value="following" className="rounded-lg">
                Following ({following.length})
              </TabsTrigger>
              <TabsTrigger value="followers" className="rounded-lg">
                Followers ({followers.length})
              </TabsTrigger>
            </TabsList>

            {loading ? (
              <div className="py-10 flex items-center justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <TabsContent value="following" className="mt-3 max-h-80 overflow-y-auto divide-y divide-border pr-1">
                  {following.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      You are not following any companies yet.
                    </p>
                  ) : (
                    following.map((item) => (
                      <div
                        key={item.company_id}
                        className="py-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4 text-muted-foreground" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {item.company_code ? (
                                <Link
                                  href={`/companies/${item.company_code}`}
                                  className="text-sm font-semibold truncate hover:underline inline-flex items-center gap-1"
                                  onClick={() => onOpenChange(false)}
                                >
                                  {item.company_name}
                                  <ExternalLink className="w-3 h-3 shrink-0" />
                                </Link>
                              ) : (
                                <span className="text-sm font-semibold truncate">
                                  {item.company_name}
                                </span>
                              )}
                              {item.is_mutual && (
                                <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                  Mutual
                                </Badge>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            variant="outline"
                            size="icon"
                            className="h-8 w-8 rounded-lg"
                            disabled={busyId === item.company_id}
                            title={item.notify_new_jobs ? "Mute job alerts" : "Enable job alerts"}
                            onClick={() => void handleToggleAlert(item)}
                          >
                            {item.notify_new_jobs ? (
                              <Bell className="w-3.5 h-3.5 text-primary" />
                            ) : (
                              <BellOff className="w-3.5 h-3.5 text-muted-foreground" />
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 rounded-lg text-xs"
                            disabled={busyId === item.company_id}
                            onClick={() => setConfirmUnfollow(item)}
                          >
                            Unfollow
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </TabsContent>

                <TabsContent value="followers" className="mt-3 max-h-80 overflow-y-auto divide-y divide-border pr-1">
                  {followers.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      No companies are following you yet.
                    </p>
                  ) : (
                    followers.map((item) => (
                      <div
                        key={item.company_id}
                        className="py-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4 text-muted-foreground" />
                          </div>
                          <div className="min-w-0 flex items-center gap-1.5">
                            {item.company_code ? (
                              <Link
                                href={`/companies/${item.company_code}`}
                                className="text-sm font-semibold truncate hover:underline inline-flex items-center gap-1"
                                onClick={() => onOpenChange(false)}
                              >
                                {item.company_name}
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </Link>
                            ) : (
                              <span className="text-sm font-semibold truncate">
                                {item.company_name}
                              </span>
                            )}
                            {item.is_mutual && (
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                Mutual
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </TabsContent>
              </>
            )}
          </Tabs>
        </DialogContent>
      </Dialog>

      <Dialog open={!!confirmUnfollow} onOpenChange={(o) => !o && setConfirmUnfollow(null)}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle>Unfollow {confirmUnfollow?.company_name}?</DialogTitle>
            <DialogDescription>
              You will stop receiving new job alerts from this company.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirmUnfollow(null)}
              className="rounded-xl"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => void handleConfirmUnfollow()}
              className="rounded-xl"
            >
              Unfollow
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
