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
          >
            <Cell fill={score.color} />
            <Cell fill="#E5E5E5" />
          </Pie>
        </PieChart>
        <div className="chaos-number">{score.total}</div>
      </div>

      <div>
        <p className="chaos-label" style={{ color: score.color }}>{score.label}</p>
        <ul className="chaos-breakdown">
          <li>Alerts: {score.alerts}/50</li>
          <li>Bunching: {score.bunching}/30</li>
          <li>Long waits: {score.waits}/20</li>
        </ul>
      </div>
    </div>
  );
}