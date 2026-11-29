// chaos.ts: headway maths and the overall Chaos score, shared by the header and the analytics charts.
import type { Alert, Prediction } from "./api/mbta";
import { severityLevel } from "./severity";

export const HEADWAY_LINES = ["Red", "Orange", "Blue", "Green"];

// Green-B, Green-C... all share the same downtown track, so treat them as one line
function lineOf(routeId: string): string {
  return routeId.startsWith("Green") ? "Green" : routeId;
}

export function headwaysByLine(predictions: Prediction[]) {
  // Step 1: Group arrival times by line + platform + direction
  const groups = new Map<string, number[]>();
  for (const p of predictions) {
    const key = `${lineOf(p.routeId)}|${p.stopId}|${p.directionId}`;
    const times = groups.get(key) ?? [];
    times.push(p.time);
    groups.set(key, times);
  }

  // Step 2: Within each group, the gap between one train and the next is the headway
  const gapsByLine = new Map<string, number[]>();
  for (const [key, times] of groups) {
    const line = key.split("|")[0];
    times.sort((a, b) => a - b);
    for (let i = 1; i < times.length; i++) {
      const minutes = (times[i] - times[i - 1]) / 60_000;
      const gaps = gapsByLine.get(line) ?? [];
      gaps.push(minutes);
      gapsByLine.set(line, gaps);
    }
  }

  // Step 3: Find the average and longest gap for each line, rounded to one decimal
  const round = (n: number) => Math.round(n * 10) / 10;
  return HEADWAY_LINES.map((line) => {
    const gaps = gapsByLine.get(line) ?? [];
    return {
      line,
      average: gaps.length
        ? round(gaps.reduce((sum, g) => sum + g, 0) / gaps.length)
        : 0,
      longest: gaps.length ? round(Math.max(...gaps)) : 0,
    };
  });
}

// Highest first, so .find() picks the first level the score reaches
const CHAOS_LEVELS = [
  { min: 75, label: "Total meltdown", color: "#DA291C" },
  { min: 50, label: "Chaotic", color: "#ED8B00" },
  { min: 25, label: "Minor hiccups", color: "#E0A800" },
  { min: 0, label: "Smooth sailing", color: "#00843D" },
];

export interface ChaosScore {
  total: number;
  alerts: number;
  bunching: number;
  waits: number;
  label: string;
  color: string;
}

export function chaosScore(alerts: Alert[], predictions: Prediction[]): ChaosScore {
  // 1. Alerts (up to 50): severe alerts hurt the most
  let alertPoints = 0;
  for (const a of alerts) {
    const level = severityLevel(a.severity);
    alertPoints += level === "high" ? 10 : level === "medium" ? 4 : 1;
  }
  alertPoints = Math.min(50, alertPoints);

  // 2. Bunching (up to 30): longest gap ÷ average gap, averaged across lines. 1 = perfectly even.
  const headways = headwaysByLine(predictions).filter((h) => h.average > 0);
  const ratios = headways.map((h) => h.longest / h.average);
  const avgRatio = ratios.length ? ratios.reduce((sum, r) => sum + r, 0) / ratios.length : 1;
  const bunchingPoints = Math.min(30, (avgRatio - 1) * 20);

  // 3. Long waits (up to 20): 2 points per minute the worst gap goes past 10 minutes
  const worstGap = Math.max(0, ...headways.map((h) => h.longest));
  const waitPoints = Math.min(20, Math.max(0, (worstGap - 10) * 2));

  const parts = {
    alerts: Math.round(alertPoints),
    bunching: Math.round(bunchingPoints),
    waits: Math.round(waitPoints),
  };
  const total = parts.alerts + parts.bunching + parts.waits;
  const level = CHAOS_LEVELS.find((l) => total >= l.min) ?? CHAOS_LEVELS[CHAOS_LEVELS.length - 1];

  return { total, ...parts, label: level.label, color: level.color };
}