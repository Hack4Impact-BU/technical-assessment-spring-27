// ChaosMeter.tsx: a half-circle gauge showing how chaotic the T is right now.
import { Cell, Pie, PieChart } from "recharts";
import type { ChaosScore } from "../chaos";

interface ChaosMeterProps {
  score: ChaosScore;
}

export default function ChaosMeter({ score }: ChaosMeterProps) {
  const data = [
    { name: "chaos", value: score.total },
    { name: "rest", value: 100 - score.total },
  ];

  return (
    <div className="chaos-meter">
      <div className="meter-topline">
        <span>System pressure</span>
        <span>Live index / 100</span>
      </div>
      <div className="chaos-gauge">
        <PieChart width={220} height={120}>
          <Pie
            data={data}
            dataKey="value"
            startAngle={180}
            endAngle={0}
            cx="50%"
            cy="100%"
            innerRadius={70}
            outerRadius={100}
            stroke="none"
            isAnimationActive={false} // draw the arc instantly, instead of re-sweeping it on every 15-second refresh
          >
            <Cell fill={score.color} />
            <Cell fill="#D8CCBA" />
          </Pie>
        </PieChart>
        <div className="chaos-number"><strong>{score.total}</strong><span>/100</span></div>
      </div>

      <div className="meter-summary">
        <p className="chaos-label" style={{ color: score.color }}>{score.label}</p>
        <p className="meter-note">Current pressure across the rapid transit network.</p>
        {/* Each bar's width is that part's share of its own maximum: alerts out of 50, bunching out of 30, waits out of 20 */}
        <div className="chaos-breakdown">
          <span><i style={{ width: `${(score.alerts / 50) * 100}%` }} /><b>Alerts</b><em>{score.alerts}/50</em></span>
          <span><i style={{ width: `${(score.bunching / 30) * 100}%` }} /><b>Bunching</b><em>{score.bunching}/30</em></span>
          <span><i style={{ width: `${(score.waits / 20) * 100}%` }} /><b>Long waits</b><em>{score.waits}/20</em></span>
        </div>
      </div>
    </div>
  );
}
