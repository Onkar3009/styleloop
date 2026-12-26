export function RiskGauge({ probability }: { probability: number }) {
  const p = Math.max(0, Math.min(1, probability));
  const pct = Math.round(p * 100);
  const color = p >= 0.65 ? "#B85C44" : p >= 0.35 ? "#C78D2E" : "#3E6B58";
  const r = 68;
  const circ = Math.PI * r;
  const offset = circ * (1 - p);

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 180 108" className="w-48 h-28 overflow-visible" aria-label={`Churn risk ${pct}%`}>
        <path
          d="M 22 92 A 68 68 0 0 1 158 92"
          fill="none"
          stroke="#ECE6DC"
          strokeWidth="14"
          strokeLinecap="round"
        />
        <path
          d="M 22 92 A 68 68 0 0 1 158 92"
          fill="none"
          stroke={color}
          strokeWidth="14"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.35s ease, stroke 0.3s ease" }}
        />
        <text
          x="90"
          y="78"
          textAnchor="middle"
          className="tabular-nums font-bold"
          style={{ fontSize: "30px", fill: "#1C1B18" }}
        >
          {pct}%
        </text>
        <text
          x="90"
          y="98"
          textAnchor="middle"
          style={{ fontSize: "11px", fill: "#6E6A61", letterSpacing: "0.08em" }}
        >
          60-DAY CHURN RISK
        </text>
      </svg>
    </div>
  );
}
