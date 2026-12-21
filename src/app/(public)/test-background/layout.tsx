import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Background Preview | LinkBridge",
  robots: {
    index: false,
    follow: false,
  },
};

export default function TestBackgroundLayout({ children }: { readonly children: React.ReactNode }) {
  return children;
}
