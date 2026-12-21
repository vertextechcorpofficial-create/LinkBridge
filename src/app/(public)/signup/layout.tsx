import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign Up | LinkBridge",
  description:
    "Create your free LinkBridge account as a job seeker or verified employer to discover opportunities and connect with trusted talent.",
  alternates: {
    canonical: "/signup",
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default function SignupLayout({ children }: { readonly children: React.ReactNode }) {
  return children;
}
