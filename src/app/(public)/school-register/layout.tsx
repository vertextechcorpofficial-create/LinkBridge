import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Register Your School | LinkBridge",
  description:
    "Partner your academic institution with LinkBridge to verify student credentials, host campus career fairs, and connect graduates with employers.",
  alternates: {
    canonical: "/school-register",
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default function SchoolRegisterLayout({ children }: { readonly children: React.ReactNode }) {
  return children;
}
