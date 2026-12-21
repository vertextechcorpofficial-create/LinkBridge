import type { Metadata } from "next";
import PrivacyPolicy from "@/modules/privacy-policy";

export const metadata: Metadata = {
  title: "Privacy Policy | LinkBridge",
  description: "Read the Privacy Policy of LinkBridge. Learn how we collect, protect, and use your personal information on our platform.",
  alternates: {
    canonical: "/privacy-policy",
  },
};

export default function PrivacyPolicyPage() {
  return <PrivacyPolicy />;
}
