// severity.ts: Severity level definitions and mapping; both the alerts table and the chart under live analytics need the same severity buckets. Defining them in one shared file means the thresholds and labels stay consistent across the application.

export const SEVERITY_LEVELS = [
  { id: "high", label: "Severe (7–10)", color: "#DA291C" },
  { id: "medium", label: "Moderate (4–6)", color: "#ED8B00" },
  { id: "low", label: "Minor (0–3)", color: "#7C878E" },
] as const;

export type SeverityLevel = (typeof SEVERITY_LEVELS)[number]["id"];

export function severityLevel(severity: number): SeverityLevel {
  if (severity >= 7) return "high";
  if (severity >= 4) return "medium";
  return "low";
}