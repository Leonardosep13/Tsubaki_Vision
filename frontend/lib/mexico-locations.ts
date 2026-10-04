import locations from "./mexico-locations.json";

const LOCATIONS: Record<string, string[]> = locations;

/** Catálogo oficial (INEGI) de estados y municipios de México. */
export const MEXICO_STATE_OPTIONS = Object.keys(LOCATIONS).map((state) => ({
  value: state,
  label: state,
}));

export function getCityOptions(state: string) {
  return (LOCATIONS[state] ?? []).map((city) => ({ value: city, label: city }));
}

export function isValidMexicoLocation(state: string, city: string): boolean {
  return Boolean(LOCATIONS[state]?.includes(city));
}
