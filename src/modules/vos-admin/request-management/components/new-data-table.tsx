"use client";

import * as React from "react";
import { DataTable as SharedDataTable } from "@/components/ui/new-data-table";

export function DataTable<TData, TValue>(
  props: React.ComponentProps<typeof SharedDataTable<TData, TValue>>
) {
  return <SharedDataTable showViewOptions={false} {...props} />;
}
