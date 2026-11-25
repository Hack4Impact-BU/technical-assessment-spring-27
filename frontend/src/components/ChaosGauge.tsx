// ChaosGauge.tsx — a half-circle gauge (like a speedometer) showing a line's Chaos Score.
//
// Trick: pathLength="100" tells SVG to treat the arc as 100 units long, no matter its real size.
// Then strokeDasharray="{score} 1000" draws exactly `score`% of the arc (then a long gap). A CSS transition on
// stroke-dasharray animates the needle-fill when the score changes.

import { chaosLevel } from '../lib/chaos'
import type { LineInfo } from '../lib/lines'

const ARC = 'M 10 60 A 50 50 0 0 1 110 60' // a semicircle from left (10,60) to right (110,60)

export function ChaosGauge({ line, score }: { line: LineInfo; score: number }) {
  const level = chaosLevel(score)
  return (
    <div className="gauge card">
      <div className="gauge-title">
        <span className="gauge-dot" style={{ background: line.color }} />
        {line.name}
      </div>
      <svg viewBox="0 0 120 70" className="gauge-svg" role="img" aria-label={`${line.name} chaos score ${score} of 100`}>
        <path d={ARC} className="gauge-track" pathLength={100} />
        {/* gap of 1000 (not 100) so the dash pattern never repeats a dot at the far end;
            opacity 0 at score 0 because a 0-length dash with round caps still draws a dot */}
        <path
          d={ARC}
          className="gauge-fill"
          pathLength={100}
          stroke={level.color}
          strokeDasharray={`${score} 1000`}
          opacity={score === 0 ? 0 : 1}
        />
        <text x="60" y="56" className="gauge-score">
          {score}
        </text>
      </svg>
      <div className="gauge-label" style={{ color: level.color }}>
        {level.label}
      </div>
    </div>
  )
}
