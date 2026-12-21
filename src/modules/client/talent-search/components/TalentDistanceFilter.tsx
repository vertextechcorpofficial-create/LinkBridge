"use client";

import { useId, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import type { DistanceFilter } from "../types";
import { MAX_RADIUS_KM, normalizePlace, referenceLocations } from "../utils/distance";
import { filterAndRank } from "../utils/filterMatching";

function ReferencePicker({ value, onSelect }: { value: string; onSelect: (location: string) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(50);
  const resetQuery = (text: string) => {
    setQuery(text);
    setLimit(50);
  };
  const choices = open && query.trim()
    ? filterAndRank(referenceLocations, normalizePlace, normalizePlace(query), limit)
    : referenceLocations.slice(0, limit);

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs text-muted-foreground">Reference Location</label>
      <Popover open={open} onOpenChange={(next) => { setOpen(next); resetQuery(""); }}>
        <PopoverTrigger asChild>
          <button
            type="button"
            id={id}
            className="flex min-h-9 w-full items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 text-left text-xs font-medium hover:bg-muted"
          >
            {value || "Select city or municipality"}
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-(--radix-popover-trigger-width) p-0">
          <Command shouldFilter={false} label="Reference location">
            <CommandInput placeholder="Search city or municipality…" value={query} onValueChange={resetQuery} />
            <CommandList
              className="max-h-52"
              onScroll={({ currentTarget }) => {
                const { scrollHeight, scrollTop, clientHeight } = currentTarget;
                if (choices.length === limit && scrollHeight - scrollTop - clientHeight < 64) {
                  setLimit(limit + 50);
                }
              }}
            >
              <CommandEmpty>No matching locations</CommandEmpty>
              {choices.map((location) => (
                <CommandItem
                  key={location}
                  value={location}
                  className="text-xs"
                  onSelect={() => { onSelect(location); setOpen(false); }}
                >
                  {location}
                  {location === value && <Check className="ml-auto size-3.5" />}
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}

const PRESETS = ["any", "same-city", 10, 25, 50, MAX_RADIUS_KM] as const;

function rangeLabel(range: DistanceFilter["range"]) {
  if (range === "any") return "Any";
  if (range === "same-city") return "Same city";
  return `${range} km`;
}

export default function TalentDistanceFilter({ value, onChange }: {
  value: DistanceFilter;
  onChange: (next: DistanceFilter) => void;
}) {
  const { referenceLocation, range } = value;

  return (
    <section className="space-y-3 pt-1 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h3 className="font-semibold uppercase tracking-wide text-foreground/85">Distance</h3>
        <span className="rounded-md bg-primary/10 px-2 py-1 text-[11px] font-semibold text-primary">
          {range === "any" ? "Any distance" : rangeLabel(range)}
        </span>
      </div>
      <ReferencePicker
        value={referenceLocation}
        onSelect={(location) => onChange({ ...value, referenceLocation: location })}
      />
      <div role="group" aria-label="Distance from reference location" className="grid grid-cols-3 gap-1.5">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            disabled={!referenceLocation && preset !== "any"}
            aria-pressed={range === preset}
            onClick={() => onChange({ ...value, range: preset })}
            className={cn(
              "min-h-8 rounded-lg border text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 max-md:min-h-10",
              range === preset
                ? "border-primary bg-primary font-semibold text-primary-foreground"
                : "bg-muted/40 hover:bg-muted"
            )}
          >
            {rangeLabel(preset)}
          </button>
        ))}
      </div>
      {!referenceLocation && (
        <p className="text-[11px] text-muted-foreground">Choose a reference location to filter by distance.</p>
      )}
      {range !== "any" && (
        <p className="text-[11px] text-muted-foreground">
          {range === "same-city"
            ? "Only candidates in the selected city or municipality."
            : "Distances are estimates between cities or municipalities."}
        </p>
      )}
    </section>
  );
}
