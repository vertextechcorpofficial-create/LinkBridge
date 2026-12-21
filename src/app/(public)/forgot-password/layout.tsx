import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset Password | LinkBridge",
  description:
    "Reset your LinkBridge account password securely using email verification.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function ForgotPasswordLayout({ children }: { readonly children: React.ReactNode }) {
  return children;
}
