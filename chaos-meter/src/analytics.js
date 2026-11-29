import { LINES, getLineId } from './lines'
import { getAlertLineIds, isFacilityAlert } from './alerts'

export function getChaosScore(alerts, lineId) {
  let score = 0
  for (const alert of alerts) {
    if (!getAlertLineIds(alert).includes(lineId)) continue
    score += isFacilityAlert(alert) ? 2 : alert.attributes.severity * 8
  }
  return Math.min(100, score)
}

export function getChaosLabel(score) {
  if (score === 0) return 'Smooth sailing'
  if (score < 25) return 'Minor hiccups'
  if (score < 60) return 'Getting messy'
  return 'Total chaos'
}

export function countTrainsByLine(vehicles) {
  return LINES.map((line) => ({
    ...line,
    trains: vehicles.filter(
      (v) => getLineId(v.relationships.route.data?.id ?? '') === line.id
    ).length,
  }))
}