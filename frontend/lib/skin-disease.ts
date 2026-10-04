const SKIN_DISEASE_LABELS: Record<string, string> = {
  Acne: "Acné",
  CarcinomasEpidermicos: "Carcinoma epidermoide",
  Lunar: "Lunar",
  Melanoma: "Melanoma",
  Sarna: "Sarna",
  FueraDeAlcance: "Fuera de alcance",
};

/** Nombre legible de una clase; los registros antiguos (texto libre) se muestran tal cual. */
export function formatSkinDisease(value: string): string {
  return SKIN_DISEASE_LABELS[value] ?? value;
}

export const SKIN_DISEASE_OPTIONS = Object.entries(SKIN_DISEASE_LABELS).map(([value, label]) => ({
  value,
  label,
}));
