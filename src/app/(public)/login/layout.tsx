import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Log In | LinkBridge",
  description:
    "Sign in to your LinkBridge account to manage job applications, verified employer hiring pipelines, or partner school records.",
  alternates: {
    canonical: "/login",
  },
  robots: {
    index: false,
    follow: true,
  },
  referrer: "no-referrer",
};

export default function LoginLayout({ children }: { readonly children: React.ReactNode }) {
  return children;
}
