"use client";

import { useId, useState } from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

function StarIcon({ fill }: { fill: number }) {
  return (
    <span className="relative block size-[1em] shrink-0" aria-hidden="true">
      <Star className="size-full fill-muted text-muted-foreground/40" />
      {fill > 0 && (
        <Star
          className="absolute inset-0 size-full fill-current text-amber-500"
          style={fill < 1 ? { clipPath: "inset(0 50% 0 0)" } : undefined}
        />
      )}
    </span>
  );
}

export function RatingStars({ value, className, allowHalf = false }: {
  value: number; className?: string; allowHalf?: boolean;
}) {
  const rounded = allowHalf ? Math.round(value * 2) / 2 : Math.round(value);
  return (
    <span className={cn("inline-flex shrink-0 gap-0.5 text-sm", className)}
      role="img" aria-label={value ? `${Number(value).toFixed(1)} out of 5 stars` : "Unrated"}>
      {[0, 1, 2, 3, 4].map(index => <StarIcon key={index} fill={rounded - index} />)}
    </span>
  );
}

interface RatingPickerProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  onClear?: () => void;
  clearLabel?: string;
  allowHalf?: boolean;
}

export function RatingPicker({ label, value, onChange, onClear, clearLabel = "Clear", allowHalf = false }: RatingPickerProps) {
  const name = useId();
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value;

  return (
    <div className="flex flex-wrap items-center gap-x-2">
      <div role="radiogroup" aria-label={label} className="inline-flex" onPointerLeave={() => setHover(null)}>
        {[1, 2, 3, 4, 5].map(star => (
          <span key={star} className="relative grid h-11 w-9 place-items-center text-[1.75rem] sm:w-8 sm:text-2xl">
            <StarIcon fill={shown - star + 1} />
            {(allowHalf ? [star - 0.5, star] : [star]).map(score => (
              <label key={score} className={cn(
                "absolute inset-y-0 cursor-pointer rounded-sm has-focus-visible:ring-2 has-focus-visible:ring-ring",
                !allowHalf ? "inset-x-0" : score === star ? "right-0 w-1/2" : "left-0 w-1/2"
              )}
                onPointerEnter={e => { if (e.pointerType === "mouse") setHover(score); }}>
                <input className="sr-only" type="radio" name={name} value={score}
                  aria-label={`${score} ${score === 1 ? "star" : "stars"}`} checked={value === score}
                  onChange={() => { setHover(null); onChange(score); }} />
              </label>
            ))}
          </span>
        ))}
      </div>
      <span className="min-w-6 text-sm font-semibold tabular-nums" aria-live="polite">
        {shown ? shown.toFixed(allowHalf ? 1 : 0) : "—"}
      </span>
      {onClear && value > 0 && (
        <button type="button" onClick={onClear} aria-label={`${clearLabel} for ${label}`}
          className="min-h-8 rounded px-1 text-xs font-medium text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          {clearLabel}
        </button>
      )}
    </div>
  );
}
