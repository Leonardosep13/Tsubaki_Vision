"use client";

import { getCityOptions, MEXICO_STATE_OPTIONS } from "../../lib/mexico-locations";
import { CustomSelect } from "./custom-select";

type LocationSelectProps = {
  state: string;
  city: string;
  onChange: (location: { state: string; city: string }) => void;
};

/** Selector encadenado estado → ciudad, limitado a México. */
export function LocationSelect({ state, city, onChange }: LocationSelectProps) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <div>
        <label className="mb-2 block text-sm font-medium text-zinc-700">
          Estado
        </label>
        <CustomSelect
          options={MEXICO_STATE_OPTIONS}
          value={state}
          onChange={(value) => onChange({ state: value, city: "" })}
          placeholder="Selecciona un estado"
          searchable
        />
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-zinc-700">
          Ciudad
        </label>
        <CustomSelect
          options={getCityOptions(state)}
          value={city}
          onChange={(value) => onChange({ state, city: value })}
          placeholder={state ? "Selecciona una ciudad" : "Elige primero un estado"}
          disabled={!state}
          searchable
        />
      </div>
    </div>
  );
}
