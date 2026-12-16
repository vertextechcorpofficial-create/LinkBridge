// src/components/public/PublicBootstrapProvider.tsx
"use client";

import React, { createContext, useContext } from "react";
import type { PlatformCompany } from "@/modules/vos-admin/platform-company/types/platformCompany.types";
import type { AuthSessionState } from "@/hooks/useAuthSession";

export interface PublicBootstrapValue {
  hasInitialCompany: boolean;
  initialCompany: PlatformCompany | null;
  hasInitialSession: boolean;
  initialSession: AuthSessionState | null;
}

const PublicBootstrapContext = createContext<PublicBootstrapValue>({
  hasInitialCompany: false,
  initialCompany: null,
  hasInitialSession: false,
  initialSession: null,
});

export function PublicBootstrapProvider({
  initialCompany,
  initialSession,
  children,
}: {
  initialCompany: PlatformCompany | null;
  initialSession: AuthSessionState | null;
  children: React.ReactNode;
}) {
  return (
    <PublicBootstrapContext.Provider
      value={{
        hasInitialCompany: true,
        initialCompany,
        hasInitialSession: initialSession !== null,
        initialSession,
      }}
    >
      {children}
    </PublicBootstrapContext.Provider>
  );
}

export function usePublicBootstrap(): PublicBootstrapValue {
  return useContext(PublicBootstrapContext);
}
