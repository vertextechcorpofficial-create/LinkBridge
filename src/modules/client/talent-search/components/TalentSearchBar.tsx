"use client";

// src/modules/client/talent-search/components/TalentSearchBar.tsx

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Search, X, Loader2, Clock, Briefcase, Tag } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  getCachedSearchCatalog,
  loadSearchCatalog,
  searchCatalogSuggestions,
  type SearchSuggestion,
} from "@/lib/client/searchCatalog";
import type { RecentSearch } from "../hooks/useRecentSearches";

const EASE_OUT = [0.16, 1, 0.3, 1] as const;
const MAX_MATCHING_RECENT = 3;
const MAX_SUGGESTIONS = 7;

interface TalentSearchBarProps {
  keyword: string;
  jobIdForMatch: string;
  onKeywordChange: (v: string) => void;
  onJobIdChange: (v: string) => void;
  onSearch: () => void;
  onReset: () => void;
  loading: boolean;
  recentSearches?: RecentSearch[];
  onSelectRecent?: (item: RecentSearch) => void;
  onSelectSuggestion?: (value: string) => void;
  onRemoveRecent?: (query: string) => void;
  onClearRecent?: () => void;
}

function HighlightedMatch({ text, query }: { text: string; query: string }) {
  const needle = query.trim();
  if (!needle) return <>{text}</>;
  const index = text.toLowerCase().indexOf(needle.toLowerCase());
  if (index === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <span className="font-semibold text-foreground">
        {text.slice(index, index + needle.length)}
      </span>
      {text.slice(index + needle.length)}
    </>
  );
}

export default function TalentSearchBar({
  keyword,
  jobIdForMatch,
  onKeywordChange,
  onSearch,
  onReset,
  loading,
  recentSearches = [],
  onSelectRecent,
  onSelectSuggestion,
  onRemoveRecent,
  onClearRecent,
}: TalentSearchBarProps) {
  const [keywordFocused, setKeywordFocused] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void loadSearchCatalog().then((catalog) => {
      if (active && catalog) setCatalogLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  const trimmedKeyword = keyword.trim();
  const isTyping = trimmedKeyword.length >= 2;

  const visibleRecent = useMemo(() => {
    if (!isTyping) return recentSearches;
    const needle = trimmedKeyword.toLowerCase();
    return recentSearches
      .filter(
        (item) =>
          item.label.toLowerCase().includes(needle) ||
          (item.filterSummary?.toLowerCase().includes(needle) ?? false)
      )
      .slice(0, MAX_MATCHING_RECENT);
  }, [isTyping, recentSearches, trimmedKeyword]);

  const visibleSuggestions = useMemo<SearchSuggestion[]>(() => {
    if (!isTyping) return [];
    if (!catalogLoaded && !getCachedSearchCatalog()) return [];
    const recentLabels = new Set(visibleRecent.map((r) => r.label.toLowerCase()));
    return searchCatalogSuggestions(trimmedKeyword, {
      kinds: ["role", "skill"],
      limit: MAX_SUGGESTIONS + recentLabels.size,
    })
      .filter((s) => !recentLabels.has(s.label.toLowerCase()))
      .slice(0, MAX_SUGGESTIONS);
  }, [catalogLoaded, isTyping, trimmedKeyword, visibleRecent]);

  const totalItems = visibleRecent.length + visibleSuggestions.length;
  const showDropdown = dropdownOpen && totalItems > 0;
  const clampedActiveIndex = activeIndex >= totalItems ? -1 : activeIndex;

  const selectRecent = (item: RecentSearch) => {
    setDropdownOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
    onSelectRecent?.(item);
  };

  const selectSuggestion = (suggestion: SearchSuggestion) => {
    setDropdownOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
    if (onSelectSuggestion) {
      onSelectSuggestion(suggestion.value);
    } else {
      onKeywordChange(suggestion.value);
      onSearch();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      if (totalItems === 0) return;
      e.preventDefault();
      setDropdownOpen(true);
      setActiveIndex((prev) => (prev + 1) % totalItems);
      return;
    }

    if (e.key === "ArrowUp") {
      if (totalItems === 0) return;
      e.preventDefault();
      setDropdownOpen(true);
      setActiveIndex((prev) => (prev <= 0 ? totalItems - 1 : prev - 1));
      return;
    }

    if (e.key === "Enter") {
      if (showDropdown && clampedActiveIndex >= 0) {
        e.preventDefault();
        if (clampedActiveIndex < visibleRecent.length) {
          selectRecent(visibleRecent[clampedActiveIndex]);
        } else {
          const suggestion = visibleSuggestions[clampedActiveIndex - visibleRecent.length];
          if (suggestion) selectSuggestion(suggestion);
        }
        return;
      }
      setDropdownOpen(false);
      setActiveIndex(-1);
      onSearch();
      return;
    }

    if (e.key === "Escape") {
      setDropdownOpen(false);
      setActiveIndex(-1);
      inputRef.current?.blur();
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Primary search */}
      <div className="relative flex-1 flex gap-2 max-md:flex-wrap">
        <div className="relative flex-1 min-w-0 max-md:basis-full">
          <motion.span
            aria-hidden
            initial={false}
            style={{ y: "-50%" }}
            animate={{ scale: keywordFocused ? 1.12 : 1 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className="pointer-events-none absolute left-3.5 top-1/2 text-muted-foreground"
          >
            <Search className="h-4 w-4" />
          </motion.span>
          <Input
            ref={inputRef}
            id="talent-search-keyword"
            placeholder="Search by job, name, skill, title, school…"
            value={keyword}
            autoComplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={showDropdown}
            aria-controls={showDropdown ? "talent-search-dropdown" : undefined}
            onChange={(e) => {
              onKeywordChange(e.target.value);
              setDropdownOpen(true);
              setActiveIndex(-1);
            }}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              setKeywordFocused(true);
              setDropdownOpen(true);
            }}
            onClick={() => setDropdownOpen(true)}
            onBlur={() => {
              setKeywordFocused(false);
              setDropdownOpen(false);
              setActiveIndex(-1);
            }}
            className="pl-10 pr-9 h-10 rounded-xl border-border bg-background text-foreground shadow-2xs md:text-sm max-md:text-base focus-visible:border-primary/60 focus-visible:ring-0"
          />
          {/* Focus halo drawn as an overlay so it can grow without moving the box */}
          <motion.span
            aria-hidden
            initial={false}
            animate={{ opacity: keywordFocused ? 1 : 0, scale: keywordFocused ? 1 : 0.97 }}
            transition={{ duration: 0.22, ease: EASE_OUT }}
            className="pointer-events-none absolute -inset-px rounded-xl border border-primary/45 shadow-md shadow-primary/25"
          />
          <AnimatePresence>
            {keyword && (
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                whileTap={{ scale: 0.9 }}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onKeywordChange("");
                  setActiveIndex(-1);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5 rounded-full cursor-pointer"
                title="Clear input"
              >
                <X className="h-4 w-4" />
              </motion.button>
            )}
          </AnimatePresence>

          {/* Recent searches & live catalog suggestions dropdown */}
          <AnimatePresence>
            {showDropdown && (
              <motion.div
                id="talent-search-dropdown"
                role="listbox"
                aria-label={isTyping ? "Search suggestions" : "Recent searches"}
                initial={{ opacity: 0, y: -4, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.99 }}
                transition={{ duration: 0.16, ease: EASE_OUT }}
                onMouseDown={(e) => e.preventDefault()}
                className="absolute left-0 right-0 top-[calc(100%+0.5rem)] z-30 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-lg"
              >
                <div className="max-h-72 overflow-y-auto">
                  {/* Recent searches section */}
                  {visibleRecent.length > 0 && (
                    <div>
                      <div className="flex items-center justify-between border-b border-border/60 px-3 py-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Recent searches
                        </span>
                        {!isTyping && onClearRecent && (
                          <button
                            type="button"
                            onClick={() => {
                              onClearRecent();
                              setDropdownOpen(false);
                              setActiveIndex(-1);
                            }}
                            title="Clear recent search history"
                            className="text-xs font-medium text-muted-foreground transition-colors hover:text-destructive cursor-pointer"
                          >
                            Clear all
                          </button>
                        )}
                      </div>
                      <div className="p-1">
                        {visibleRecent.map((item, idx) => {
                          const isActive = clampedActiveIndex === idx;
                          return (
                            <div
                              key={item.query}
                              role="option"
                              aria-selected={isActive}
                              onMouseEnter={() => setActiveIndex(idx)}
                              className={`group flex items-center gap-1 rounded-lg transition-colors ${
                                isActive ? "bg-accent" : "hover:bg-accent/70"
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => selectRecent(item)}
                                title={`Search again for "${item.label}"`}
                                className="flex min-w-0 flex-1 items-center gap-2.5 px-2.5 py-2 text-left text-sm cursor-pointer"
                              >
                                <Clock className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                                <span className="truncate text-foreground/90">
                                  <HighlightedMatch text={item.label} query={trimmedKeyword} />
                                </span>
                                {item.filterSummary && (
                                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                    {item.filterSummary}
                                  </span>
                                )}
                              </button>
                              {onRemoveRecent && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onRemoveRecent(item.query);
                                  }}
                                  aria-label={`Remove "${item.label}" from recent searches`}
                                  title="Remove from recent searches"
                                  className="mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground opacity-60 transition-all hover:bg-muted hover:text-foreground group-hover:opacity-100 cursor-pointer"
                                >
                                  <X className="size-3.5" />
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Suggestions section */}
                  {visibleSuggestions.length > 0 && (
                    <div className={visibleRecent.length > 0 ? "border-t border-border/60" : undefined}>
                      <div className="border-b border-border/60 px-3 py-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Suggestions
                        </span>
                      </div>
                      <div className="p-1">
                        {visibleSuggestions.map((suggestion, idx) => {
                          const flatIndex = visibleRecent.length + idx;
                          const isActive = clampedActiveIndex === flatIndex;
                          const isRole = suggestion.kind === "role";
                          return (
                            <button
                              key={`${suggestion.kind}:${suggestion.value}`}
                              type="button"
                              role="option"
                              aria-selected={isActive}
                              onMouseEnter={() => setActiveIndex(flatIndex)}
                              onClick={() => selectSuggestion(suggestion)}
                              title={`Search for ${suggestion.label}`}
                              className={`group flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors cursor-pointer ${
                                isActive ? "bg-accent" : "hover:bg-accent/70"
                              }`}
                            >
                              <span className="flex min-w-0 items-center gap-2.5">
                                {isRole ? (
                                  <Briefcase className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                                ) : (
                                  <Tag className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                                )}
                                <span className="truncate text-foreground/85">
                                  <HighlightedMatch text={suggestion.label} query={trimmedKeyword} />
                                </span>
                              </span>
                              <span className="shrink-0 rounded-full bg-muted/80 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                {isRole ? "Role" : "Skill"}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <motion.div whileTap={{ scale: 0.98 }}>
          <Button
            id="talent-search-btn"
            onClick={() => {
              setDropdownOpen(false);
              setActiveIndex(-1);
              onSearch();
            }}
            disabled={loading}
            className="h-10 px-6 max-md:px-4 rounded-xl font-semibold text-sm gap-2 shrink-0 shadow-2xs"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            Search
          </Button>
        </motion.div>

        {(keyword || jobIdForMatch) && (
          <motion.div whileTap={{ scale: 0.98 }}>
            <Button
              id="talent-search-reset"
              variant="outline"
              onClick={onReset}
              className="h-10 px-4 max-md:px-3 rounded-xl text-sm max-md:text-xs shrink-0 shadow-2xs"
            >
              Clear All
            </Button>
          </motion.div>
        )}
      </div>
    </div>
  );
}
