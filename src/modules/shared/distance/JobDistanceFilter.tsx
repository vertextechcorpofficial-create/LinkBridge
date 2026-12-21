"use client";

// src/modules/shared/distance/JobDistanceFilter.tsx

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, ChevronsUpDown, Loader2, LocateFixed, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { filterAndRank } from "@/modules/client/talent-search/utils/filterMatching";
import { cn } from "@/lib/utils";
import {
  findNearestCity,
  formatDistanceRangeLabel,
  MAX_RADIUS_KM,
  normalizePlace,
  referenceLocations,
  type DistanceFilter,
} from "./job-distance";

export interface JobDistanceFilterProps {
  value: DistanceFilter;
  onChange: (next: DistanceFilter) => void;
  variant?: "sidebar" | "popover";
  triggerClassName?: string;
  entityLabel?: string;
}

const PRESETS = ["any", "same-city", 10, 25, 50, MAX_RADIUS_KM] as const;

function DistanceFilterPanel({
  value,
  onChange,
  showHeader = true,
  entityLabel = "jobs",
}: {
  value: DistanceFilter;
  onChange: (next: DistanceFilter) => void;
  showHeader?: boolean;
  entityLabel?: string;
}) {
  const labelId = useId();
  const mountedRef = useRef(true);
  const [pickerOpen, setPickerOpen] = useState(false);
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

  const togglePicker = () => {
    setPickerOpen((prev) => {
      const next = !prev;
      resetQuery("");
      return next;
    });
  };

  const choices =
    pickerOpen && query.trim()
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

        // Option A: only update the reference location and preserve the current range.
        onChange({ ...value, referenceLocation: city });
        setPickerOpen(false);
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

  const { referenceLocation, range } = value;

  return (
    <div className="space-y-3 text-xs">
      {showHeader && (
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-primary" /> Distance
          </span>
          <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">
            {range === "any" ? "Any distance" : formatDistanceRangeLabel(range)}
          </span>
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor={labelId} className="block text-xs text-muted-foreground">
          Reference Location
        </label>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            id={labelId}
            aria-expanded={pickerOpen}
            onClick={togglePicker}
            className="flex min-h-9 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border border-border bg-muted/40 px-3 py-1.5 text-left text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <span className="truncate">
              {referenceLocation || "Select city or municipality"}
            </span>
            <ChevronDown
              className={cn(
                "size-3.5 shrink-0 text-muted-foreground transition-transform duration-150",
                pickerOpen && "rotate-180"
              )}
            />
          </button>

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            aria-label={locating ? "Detecting current location" : "Use current location"}
            title="Use current location"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/40 text-primary hover:bg-muted hover:border-primary/40 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {locating ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <LocateFixed className="size-4" />
            )}
          </button>
        </div>

        {pickerOpen && (
          <div className="overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-sm">
            <Command shouldFilter={false} label="Reference location">
              <CommandInput
                placeholder="Search city or municipality..."
                value={query}
                onValueChange={resetQuery}
                className="text-base md:text-xs h-9"
              />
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
                    className="text-xs cursor-pointer"
                    onSelect={() => {
                      onChange({ ...value, referenceLocation: location });
                      setPickerOpen(false);
                      resetQuery("");
                    }}
                  >
                    <span className="truncate">{location}</span>
                    {location === referenceLocation && <Check className="ml-auto size-3.5 shrink-0" />}
                  </CommandItem>
                ))}
              </CommandList>
            </Command>
            <p className="border-t border-border/70 px-3 py-1.5 text-[11px] text-muted-foreground">
              Locations from the Philippine Statistics Authority
            </p>
          </div>
        )}
      </div>

      <div
        role="group"
        aria-label="Distance from reference location"
        className="grid grid-cols-3 gap-1.5"
      >
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            disabled={!referenceLocation && preset !== "any"}
            aria-pressed={range === preset}
            onClick={() => onChange({ ...value, range: preset })}
            className={cn(
              "min-h-8 rounded-lg border text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50 max-md:min-h-10 cursor-pointer",
              range === preset
                ? "border-primary bg-primary font-semibold text-primary-foreground"
                : "border-border bg-muted/40 text-foreground hover:bg-muted"
            )}
          >
            {formatDistanceRangeLabel(preset)}
          </button>
        ))}
      </div>

      {!referenceLocation && (
        <p className="text-[11px] text-muted-foreground">
          Choose a reference location or use your current location to filter by distance.
        </p>
      )}
      {referenceLocation && range !== "any" && (
        <p className="text-[11px] text-muted-foreground">
          {range === "same-city"
            ? `Only ${entityLabel} in the selected city or municipality.`
            : "Distances are straight-line estimates between cities or municipalities."}
        </p>
      )}
    </div>
  );
}

export function JobDistanceFilter({
  value,
  onChange,
  variant = "sidebar",
  triggerClassName,
  entityLabel = "jobs",
}: JobDistanceFilterProps) {
  const [open, setOpen] = useState(false);

  if (variant === "sidebar") {
    return (
      <DistanceFilterPanel
        value={value}
        onChange={onChange}
        showHeader
        entityLabel={entityLabel}
      />
    );
  }

  const isActive = value.range !== "any" && Boolean(value.referenceLocation);
  const triggerLabel = isActive
    ? `${formatDistanceRangeLabel(value.range)} · ${value.referenceLocation.split(",")[0]}`
    : "Any Distance";

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-expanded={open}
          title={
            isActive
              ? `${formatDistanceRangeLabel(value.range)} from ${value.referenceLocation}`
              : `Filter ${entityLabel} by distance`
          }
          className={cn(
            "h-8 justify-between text-sm md:text-xs rounded-lg font-normal max-md:min-h-11 border-zinc-200 dark:border-zinc-800 cursor-pointer",
            !isActive && "text-muted-foreground",
            isActive && "text-foreground font-medium border-primary/40 bg-primary/5",
            triggerClassName
          )}
        >
          <span className="truncate">{triggerLabel}</span>
          <ChevronsUpDown className="ml-1.5 h-3.5 w-3.5 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-3.5">
        <DistanceFilterPanel
          value={value}
          onChange={onChange}
          showHeader
          entityLabel={entityLabel}
        />
      </PopoverContent>
    </Popover>
  );
}
