// src/components/shared/NonceProvider.tsx
"use client";

import * as React from "react";

const NonceContext = React.createContext<string | undefined>(undefined);

export function NonceProvider({
  nonce,
  children,
}: {
  nonce?: string;
  children: React.ReactNode;
}) {
  return (
    <NonceContext.Provider value={nonce}>{children}</NonceContext.Provider>
  );
}

export function useNonce(): string | undefined {
  return React.useContext(NonceContext);
}
