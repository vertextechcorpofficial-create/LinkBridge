"use client";

import { useEffect, useMemo, useState } from "react";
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
import { ChevronLeft, ChevronRight, Loader2, Search, User, Users, X } from "lucide-react";

const PAGE_SIZE = 10;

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

function resolveAvatarUrl(raw: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("/")) {
    return trimmed;
  }
  return `/api/assets/${encodeURIComponent(trimmed)}`;
}

function FollowerAvatar({ src, name }: { src: string | null; name: string }) {
  const [failed, setFailed] = useState(false);
  const resolved = resolveAvatarUrl(src);
  if (!resolved || failed) {
    return (
      <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center shrink-0">
        <User className="w-4 h-4 text-muted-foreground" />
      </div>
    );
  }
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={resolved}
      alt={name}
      onError={() => setFailed(true)}
      className="w-10 h-10 rounded-full object-cover border border-border shrink-0 bg-muted"
    />
  );
}

export function CompanyFollowersModal({
  open,
  onOpenChange,
  companyName,
  isOwnCompany,
  followerCount,
}: CompanyFollowersModalProps) {
  const [followers, setFollowers] = useState<FollowerItem[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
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

  const filteredFollowers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return followers;
    return followers.filter(
      (item) =>
        item.full_name.toLowerCase().includes(q) ||
        (item.profile_headline ?? "").toLowerCase().includes(q) ||
        (item.email_masked ?? "").toLowerCase().includes(q)
    );
  }, [followers, search]);

  const totalPages = Math.max(1, Math.ceil(filteredFollowers.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedFollowers = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredFollowers.slice(start, start + PAGE_SIZE);
  }, [filteredFollowers, currentPage]);
  const rangeStart = filteredFollowers.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, filteredFollowers.length);

  return (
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
            {companyName} Followers ({followerCount})
          </DialogTitle>
          <DialogDescription>
            {isOwnCompany
              ? "Verified view of freelancers following your company."
              : "Total number of freelancers following this company."}
          </DialogDescription>
        </DialogHeader>

        {!isOwnCompany ? (
          <div className="py-8 text-center text-sm text-muted-foreground">
            Follower details are only visible to the verified company team.
          </div>
        ) : (
          <>
            {/* Searchbar Filter */}
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search followers by name, headline, or email..."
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
            ) : error ? (
              <div className="py-8 text-center text-sm text-destructive">{error}</div>
            ) : followers.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No visible followers yet.
              </div>
            ) : filteredFollowers.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                No matching followers found.
              </div>
            ) : (
              <>
                <div className="max-h-[420px] overflow-y-auto pr-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {paginatedFollowers.map((item) => (
                      <div
                        key={item.freelancer_user_id}
                        className="p-3 rounded-xl border border-border bg-card flex items-center gap-3 min-w-0"
                      >
                        <FollowerAvatar src={item.profile_image_url} name={item.full_name} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <p className="text-sm font-semibold truncate">{item.full_name}</p>
                            {item.is_mutual && (
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0 shrink-0">
                                Mutual
                              </Badge>
                            )}
                          </div>
                          {item.profile_headline && (
                            <p className="text-xs text-muted-foreground truncate">
                              {item.profile_headline}
                            </p>
                          )}
                          <p className="text-[11px] text-muted-foreground/80 truncate">
                            {item.email_masked}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {filteredFollowers.length > PAGE_SIZE && (
                  <div className="flex items-center justify-between pt-2 border-t border-border text-xs text-muted-foreground">
                    <span>
                      Showing {rangeStart}–{rangeEnd} of {filteredFollowers.length}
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
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
