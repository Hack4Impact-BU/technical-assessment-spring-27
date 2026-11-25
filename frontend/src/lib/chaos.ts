// chaos.ts — the "Chaos Score": a 0–100 number for how messed up a line is right now.
//
// Formula (deliberately simple so it's easy to explain):
//   1. Each active alert is worth:   points = EFFECT_WEIGHT[effect] × (0.5 + severity / 10)
//   2. Each ROUTE's score:           min(100, sum of points of alerts on that route)
//   3. Each LINE's score:            average of its routes' scores
//
// - The effect weight says how much the *type* of problem hurts riders
//   (a suspension is far worse than a stop moving across the street).
// - The severity multiplier (0.5× for severity 0, up to 1.5× for severity 10)
//   uses the MBTA's own 0–10 severity rating to scale it.
// - Averaging per route keeps it fair: Commuter Rail has 13 routes, so simply adding up
//   all its alerts would always hit 100, even if each individual route is mostly fine.
//   Single-route lines (Red, Orange, Blue, Mattapan) are unaffected by the averaging.

import type { Alert } from '../api/types'
import { LINE_ROUTE_IDS, lineForRoute, type LineId } from './lines'

export const EFFECT_WEIGHTS: Record<string, number> = {
  SUSPENSION: 45, // no trains at all on part of the line
  SHUTTLE: 40, // replaced by shuttle buses
  CANCELLATION: 20,
  DELAY: 18,
  STATION_CLOSURE: 15,
  DETOUR: 12,
  SERVICE_CHANGE: 10,
  SNOW_ROUTE: 10,
  STOP_CLOSURE: 8,
  TRACK_CHANGE: 6,
  STATION_ISSUE: 6,
  STOP_MOVE: 4,
}
const DEFAULT_WEIGHT = 3 // anything else (notices, etc.)

/** How many chaos points a single alert contributes. */
export function alertPoints(alert: Alert): number {
  const weight = EFFECT_WEIGHTS[alert.effect] ?? DEFAULT_WEIGHT
  return weight * (0.5 + alert.severity / 10)
}

/** Every line an alert affects (an alert can mention several routes). */
export function linesForAlert(alert: Alert): LineId[] {
  return [...new Set(alert.routeIds.map(lineForRoute))]
}

/** Chaos score (0–100) for a single route, e.g. "Green-D" or "CR-Worcester". */
export function routeChaos(alerts: Alert[], routeId: string): number {
  const total = alerts.filter((a) => a.routeIds.includes(routeId)).reduce((sum, a) => sum + alertPoints(a), 0)
  return Math.min(100, total)
}

/** Chaos score (0–100) for a whole line = the average of its routes' scores. */
export function chaosScore(alerts: Alert[], line: LineId): number {
  if (line === 'Bus') return 0 // buses aren't scored (170 routes; see README)
  const routeIds = LINE_ROUTE_IDS[line]
  const sum = routeIds.reduce((acc, id) => acc + routeChaos(alerts, id), 0)
  return Math.round(sum / routeIds.length)
}

/** Turns a score into a fun label + a color for the gauge. */
export function chaosLevel(score: number): { label: string; color: string } {
  if (score < 15) return { label: 'Smooth Sailing', color: '#2E9E5B' }
  if (score < 40) return { label: 'Mild Mayhem', color: '#E3B505' }
  if (score < 70) return { label: 'Certified Chaos', color: '#ED8B00' }
  return { label: 'Total Meltdown', color: '#DA291C' }
}
