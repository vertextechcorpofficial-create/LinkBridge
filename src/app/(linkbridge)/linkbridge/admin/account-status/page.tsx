// src/app/(linkbridge)/linkbridge/admin/account-status/page.tsx
import type { Metadata } from "next";
import { AccountStatusManagementPage } from "@/modules/vos-admin";

export const metadata: Metadata = {
  title: "Account Status Management | LinkBridge Admin",
  description: "Review user account status, restrictions, appeals, and deactivations.",
};

export default function AccountStatusPage() {
  return <AccountStatusManagementPage />;
}
