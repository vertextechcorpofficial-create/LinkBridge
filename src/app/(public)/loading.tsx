// src/app/(public)/loading.tsx
export default function PublicLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading page content"
      className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 md:pt-16 pb-16"
    >
      <div className="flex flex-col items-center text-center gap-5">
        <div className="h-7 w-56 rounded-full bg-muted/70 animate-pulse" />
        <div className="space-y-3 w-full max-w-3xl flex flex-col items-center">
          <div className="h-11 sm:h-14 w-4/5 rounded-xl bg-muted/70 animate-pulse" />
          <div className="h-11 sm:h-14 w-3/5 rounded-xl bg-muted/60 animate-pulse" />
        </div>
        <div className="space-y-2 w-full max-w-xl flex flex-col items-center mt-1">
          <div className="h-4 w-5/6 rounded-md bg-muted/60 animate-pulse" />
          <div className="h-4 w-2/3 rounded-md bg-muted/50 animate-pulse" />
        </div>
        <div className="mt-3 h-14 w-full max-w-4xl rounded-2xl border border-border/60 bg-card/70 animate-pulse" />
      </div>

      <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="h-40 rounded-2xl border border-border/60 bg-card/65 p-5 animate-pulse"
          >
            <div className="h-4 w-24 rounded bg-muted/70 mb-3" />
            <div className="h-5 w-3/4 rounded bg-muted/70 mb-2" />
            <div className="h-3.5 w-1/2 rounded bg-muted/50" />
          </div>
        ))}
      </div>
    </div>
  );
}
