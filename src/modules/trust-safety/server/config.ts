export const on = (name: string) =>
  ["true", "1"].includes(process.env["TRUST_SAFETY_" + name]?.toLowerCase() || "");
export const enabled = () => on("ENABLED");
export const flags = () => ({
  enabled: enabled(),
  reporting: enabled() && on("REPORTING_ENABLED"),
  mine: enabled() && on("MY_REPORTS_ENABLED"),
  manual: enabled() && on("MANUAL_ENFORCEMENT_ENABLED"),
  shadow: enabled() && on("SCREENING_SHADOW"),
  holds: enabled() && on("AUTOMATIC_HOLDS_ENABLED"),
  live: enabled() && on("LIVE_QUARANTINE_ENABLED"),
});
export const folder = () => process.env.DIRECTUS_MODERATION_EVIDENCE_FOLDER_ID?.trim();
