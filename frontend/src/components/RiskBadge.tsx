export function RiskBadge({ tier }: { tier: "low" | "medium" | "high" | string }) {
  const styles =
    tier === "high"
      ? "bg-[#FCECE8] text-[#9A3C26] border-[#F2C7BC]"
      : tier === "medium"
        ? "bg-[#FEF6E6] text-[#926114] border-[#F5DCA8]"
        : "bg-[#E9F2EE] text-[#285241] border-[#BFD9CE]";
  const label = tier === "high" ? "High Risk" : tier === "medium" ? "Medium Risk" : "Low Risk";
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles}`}>
      {label}
    </span>
  );
}
