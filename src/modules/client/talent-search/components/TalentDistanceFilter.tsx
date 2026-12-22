"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, LocateFixed } from "lucide-react";
import { toast } from "sonner";
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { findNearestCity } from "@/modules/shared/distance/job-distance";
import type { DistanceFilter } from "../types";
import { MAX_RADIUS_KM, normalizePlace, referenceLocations } from "../utils/distance";
import { filterAndRank } from "../utils/filterMatching";

function ReferencePicker({ value, onSelect }: { value: string; onSelect: (location: string) => void }) {
  const id = useId();
  const mountedRef = useRef(true);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(50);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const resetQuery = (text: string) => {
    setQuery(text);
    setLimit(50);
  };
  const choices = open && query.trim()
    ? filterAndRank(referenceLocations, normalizePlace, normalizePlace(query), limit)
    : referenceLocations.slice(0, limit);

  const handleUseCurrentLocation = () => {
    if (
      typeof window === "undefined" ||
      !("geolocation" in navigator) ||
      !window.isSecureContext
    ) {
      toast.error("Location access requires a secure (HTTPS) connection and browser support.");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!mountedRef.current) return;
        setLocating(false);

        const city = findNearestCity(pos.coords.latitude, pos.coords.longitude, 100);
        if (!city) {
          toast.error(
            "Your current location appears to be outside the Philippines. Please select a city manually."
          );
          return;
        }

        onSelect(city);
        setOpen(false);
        resetQuery("");
        toast.success(`Reference location set to ${city}`);
      },
      (err) => {
        if (!mountedRef.current) return;
        setLocating(false);

        if (err.code === 1) {
          toast.error("Location permission was denied. Please select a city manually.");
        } else if (err.code === 2) {
          toast.error("Your current location is unavailable. Please select a city manually.");
        } else if (err.code === 3) {
          toast.error("Location request timed out. Please try again or select a city manually.");
        } else {
          toast.error("Unable to determine your location. Please select a city manually.");
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000,
      }
    );
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-xs text-muted-foreground">Reference Location</label>
      <div className="flex items-center gap-1.5">
        <Popover open={open} onOpenChange={(next) => { setOpen(next); resetQuery(""); }}>
          <PopoverTrigger asChild>
            <button
              type="button"
              id={id}
              className="flex min-h-9 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-1.5 text-left text-xs font-medium hover:bg-muted cursor-pointer"
            >
              <span className="truncate">{value || "Select city or municipality"}</span>
              <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="min-w-56 w-(--radix-popover-trigger-width) p-0">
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
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          aria-label={locating ? "Detecting current location" : "Use current location"}
          title="Use current location"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border bg-muted/40 text-primary hover:bg-muted hover:border-primary/40 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
        >
          {locating ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <LocateFixed className="size-4" />
          )}
        </button>
      </div>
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
        <p className="text-[11px] text-muted-foreground">Choose a reference location or use your current location to filter by distance.</p>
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
