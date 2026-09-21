export type RiskLevel = "high" | "medium" | "low";

/** Clasifica el nivel de riesgo a partir del porcentaje devuelto por el modelo (0-1). */
export function getRiskLevel(percent: number): RiskLevel {
  if (percent >= 0.66) return "high";
  if (percent >= 0.33) return "medium";
  return "low";
}

export const RISK_LEVEL_LABEL: Record<RiskLevel, string> = {
  high: "Riesgo alto",
  medium: "Riesgo medio",
  low: "Riesgo bajo",
};

// Rojo reservado exclusivamente para riesgo alto, distinto del acento de marca.
export const RISK_LEVEL_BAR_COLOR: Record<RiskLevel, string> = {
  high: "bg-[#DC2626]",
  medium: "bg-[#F1B24D]",
  low: "bg-emerald-500",
};

export const RISK_LEVEL_TEXT_COLOR: Record<RiskLevel, string> = {
  high: "text-[#DC2626]",
  medium: "text-[#B8790F]",
  low: "text-emerald-700",
};

export const RISK_LEVEL_HEX: Record<RiskLevel, string> = {
  high: "#DC2626",
  medium: "#B8790F",
  low: "#047857",
};
