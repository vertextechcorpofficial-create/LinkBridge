// src/hooks/usePrimaryPlatformCompany.ts
"use client";

import { useState, useEffect } from "react";
import type { PlatformCompany } from "@/modules/vos-admin/platform-company/types/platformCompany.types";
import { usePublicBootstrap } from "@/components/public/PublicBootstrapProvider";

let cachedClientCompany: PlatformCompany | null = null;
let cachedAt = 0;
const CLIENT_TTL_MS = 60_000;

function isClientCacheFresh(): boolean {
  return cachedClientCompany !== null && Date.now() - cachedAt < CLIENT_TTL_MS;
}

export function usePrimaryPlatformCompany() {
  const bootstrap = usePublicBootstrap();
  const hasServerCompany = bootstrap.hasInitialCompany && bootstrap.initialCompany !== null;

  const [company, setCompany] = useState<PlatformCompany | null>(() => {
    if (hasServerCompany) return bootstrap.initialCompany;
    return cachedClientCompany;
  });
  const [loading, setLoading] = useState<boolean>(
    () => !hasServerCompany && cachedClientCompany === null
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (hasServerCompany) {
      cachedClientCompany = bootstrap.initialCompany;
      cachedAt = Date.now();
      return;
    }
    if (isClientCacheFresh()) return;

    let isMounted = true;

    async function fetchPrimaryCompany() {
      try {
        const res = await fetch("/api/public/platform-company", {
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error("Failed to load platform company");
        }
        const json = await res.json();
        if (isMounted) {
          const resolved = (json.data ?? null) as PlatformCompany | null;
          cachedClientCompany = resolved;
          cachedAt = Date.now();
          setCompany(resolved);
        }
      } catch (err: unknown) {
        if (isMounted) {
          const e = err as Error;
          setError(e.message || "Failed to load company details");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    fetchPrimaryCompany();

    return () => {
      isMounted = false;
    };
  }, [hasServerCompany, bootstrap.initialCompany]);

  return {
    company: hasServerCompany ? bootstrap.initialCompany : company,
    loading: hasServerCompany ? false : loading,
    error,
  };
}
