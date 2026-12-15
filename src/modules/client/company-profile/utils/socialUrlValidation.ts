// src/modules/client/company-profile/utils/socialUrlValidation.ts

export type CompanyUrlField =
  | "company_website"
  | "company_facebook"
  | "company_linkedin"
  | "company_instagram"
  | "company_x"
  | "company_youtube";

interface SocialRule {
  label: string;
  domains: readonly string[];
  example: string;
}

const SOCIAL_DOMAIN_RULES: Partial<Record<CompanyUrlField, SocialRule>> = {
  company_facebook: {
    label: "Facebook",
    domains: ["facebook.com", "fb.com"],
    example: "https://facebook.com/yourcompany",
  },
  company_linkedin: {
    label: "LinkedIn",
    domains: ["linkedin.com"],
    example: "https://linkedin.com/company/yourcompany",
  },
  company_instagram: {
    label: "Instagram",
    domains: ["instagram.com"],
    example: "https://instagram.com/yourcompany",
  },
  company_x: {
    label: "X (Twitter)",
    domains: ["x.com", "twitter.com"],
    example: "https://x.com/yourcompany",
  },
  company_youtube: {
    label: "YouTube",
    domains: ["youtube.com", "youtu.be"],
    example: "https://youtube.com/@yourcompany",
  },
};

function matchesAllowedDomain(hostname: string, domains: readonly string[]): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return domains.some((domain) => host === domain || host.endsWith(`.${domain}`));
}

/**
 * Validates a company website or social media URL.
 * Returns null if valid (or blank/optional), or a clear user-facing error message.
 */
export function validateCompanyUrlField(
  field: CompanyUrlField,
  rawValue: string | null | undefined
): string | null {
  const val = (rawValue ?? "").trim();
  if (!val) return null;

  const rule = SOCIAL_DOMAIN_RULES[field];
  const label = rule?.label ?? "Website";

  if (val.length > 500) {
    return `${label} URL cannot exceed 500 characters.`;
  }

  // Disallow whitespace inside URLs
  if (/\s/.test(val)) {
    return `Please enter a valid URL for ${label}.`;
  }

  let parsed: URL;
  try {
    const candidate = /^https?:\/\//i.test(val) ? val : `https://${val}`;
    parsed = new URL(candidate);
  } catch {
    return `Please enter a valid URL for ${label}.`;
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return `${label} URL must start with http:// or https://.`;
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || !host.includes(".") || host.startsWith(".") || host.endsWith(".")) {
    return `Please enter a valid URL for ${label}.`;
  }

  if (rule && !matchesAllowedDomain(host, rule.domains)) {
    return `Please enter a valid ${rule.label} URL (e.g., ${rule.example}).`;
  }

  return null;
}
