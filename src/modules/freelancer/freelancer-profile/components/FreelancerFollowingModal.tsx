"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Bell, BellOff, Building2, ChevronLeft, ChevronRight, ExternalLink, Loader2, Search, Users, X } from "lucide-react";
import { toast } from "sonner";

const PAGE_SIZE = 10;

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
  mode: "following" | "followers";
  onCountsChange?: (followingCount: number, followersCount: number) => void;
}

function resolveLogoUrl(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return `/api/assets/${encodeURIComponent(trimmed)}`;
}

function CompanyAvatar({ src, name }: { src: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveLogoUrl(src);
  if (!resolved || failed) {
    return (
      <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">
        <Building2 className="w-4 h-4 text-muted-foreground" />
      </div>
    );
  }
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={resolved}
      alt={name}
      onError={() => setFailed(true)}
      className="w-10 h-10 rounded-lg object-cover border border-border shrink-0 bg-muted"
    />
  );
}

export function FreelancerFollowingModal({
  open,
  onOpenChange,
  mode,
  onCountsChange,
}: FreelancerFollowingModalProps) {
  const [following, setFollowing] = useState<FreelancerFollowItem[]>([]);
  const [followers, setFollowers] = useState<FreelancerFollowItem[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [confirmUnfollow, setConfirmUnfollow] = useState<FreelancerFollowItem | null>(null);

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

  const items = mode === "following" ? following : followers;
  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => item.company_name.toLowerCase().includes(q));
  }, [items, search]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredItems.slice(start, start + PAGE_SIZE);
  }, [filteredItems, currentPage]);
  const rangeStart = filteredItems.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, filteredItems.length);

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

  const isFollowingMode = mode === "following";

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setSearch("");
            setPage(1);
          }
          onOpenChange(nextOpen);
        }}
      >
        <DialogContent className="max-w-lg sm:max-w-2xl rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              {isFollowingMode ? `Following (${following.length})` : `Followers (${followers.length})`}
            </DialogTitle>
            <DialogDescription>
              {isFollowingMode
                ? "Companies you follow and receive new job alerts from."
                : "Verified companies that are following your profile."}
            </DialogDescription>
          </DialogHeader>

          {/* Searchbar Filter */}
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={isFollowingMode ? "Search followed companies..." : "Search followers..."}
              className="pl-9 pr-9 rounded-xl"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {loading ? (
            <div className="py-12 flex items-center justify-center">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              {isFollowingMode
                ? "You are not following any companies yet."
                : "No companies are following you yet."}
            </p>
          ) : filteredItems.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No matching companies found.
            </p>
          ) : (
            <>
              <div className="max-h-[420px] overflow-y-auto pr-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {paginatedItems.map((item) => (
                    <div
                      key={item.company_id}
                      className="p-3 rounded-xl border border-border bg-card flex flex-col justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex items-center gap-3">
                        <CompanyAvatar src={item.company_logo} name={item.company_name} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {item.company_code ? (
                              <Link
                                href={`/companies/${item.company_code}`}
                                className="text-sm font-semibold truncate hover:underline inline-flex items-center gap-1 min-w-0"
                                onClick={() => onOpenChange(false)}
                              >
                                <span className="truncate">{item.company_name}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </Link>
                            ) : (
                              <span className="text-sm font-semibold truncate">
                                {item.company_name}
                              </span>
                            )}
                          </div>
                          {item.is_mutual && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 mt-1">
                              Mutual
                            </Badge>
                          )}
                        </div>
                      </div>
                      {isFollowingMode && (
                        <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-border/60">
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
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {filteredItems.length > PAGE_SIZE && (
                <div className="flex items-center justify-between pt-2 border-t border-border text-xs text-muted-foreground">
                  <span>
                    Showing {rangeStart}–{rangeEnd} of {filteredItems.length}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-lg gap-1"
                      disabled={currentPage <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Prev
                    </Button>
                    <span className="font-medium text-foreground">
                      Page {currentPage} of {totalPages}
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 rounded-lg gap-1"
                      disabled={currentPage >= totalPages}
                      onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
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
