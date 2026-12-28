"use client";

import { useState } from "react";

const COLOURS = [
  { name: "Void Black", hex: "#14141A" },
  { name: "Off White", hex: "#F5F3EE" },
  { name: "Acid Lime", hex: "#C6FF3D" },
  { name: "Electric Violet", hex: "#7A5CFF" },
] as const;

export function LivePreview({ designLabel = "ORIGINAL PRINT" }: { designLabel?: string }) {
  const [colourIdx, setColourIdx] = useState(0);
  const [side, setSide] = useState<"front" | "back">("front");
  const selected = COLOURS[colourIdx] ?? COLOURS[0];
  const inkFill = selected.hex === "#14141A" || selected.hex === "#7A5CFF" ? "#F5F3EE" : "#0B0B0F";

  return (
    <div className="border border-[var(--border)] bg-[var(--surface)] p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-display text-sm font-bold">Live Preview ({side.toUpperCase()})</p>
        <div className="flex gap-1 text-xs">
          <button
            type="button"
            onClick={() => setSide("front")}
            className={`min-h-[36px] border px-3 font-semibold ${side === "front" ? "bg-[var(--accent)] text-[var(--accent-fg)]" : "border-[var(--border)]"}`}
          >
            Front
          </button>
          <button
            type="button"
            onClick={() => setSide("back")}
            className={`min-h-[36px] border px-3 font-semibold ${side === "back" ? "bg-[var(--accent)] text-[var(--accent-fg)]" : "border-[var(--border)]"}`}
          >
            Back
          </button>
        </div>
      </div>

      <div className="my-4 flex items-center justify-center bg-[var(--bg)] p-6">
        <svg viewBox="0 0 240 240" className="h-56 w-56" role="img" aria-label={`Tee preview in ${selected.name} (${side})`}>
          <path
            d="M70 30 L95 45 L145 45 L170 30 L215 65 L195 100 L175 88 L175 215 L65 215 L65 88 L45 100 L25 65 Z"
            fill={selected.hex}
            stroke="#555"
            strokeWidth="2"
          />
          <rect
            x="88"
            y={side === "front" ? "85" : "75"}
            width="64"
            height={side === "front" ? "64" : "84"}
            fill="none"
            stroke={inkFill}
            strokeDasharray="4 3"
            opacity="0.7"
          />
          <text
            x="120"
            y="120"
            textAnchor="middle"
            fill={inkFill}
            fontSize="9"
            fontWeight="700"
          >
            {designLabel.slice(0, 14)}
          </text>
        </svg>
      </div>

      <div className="flex flex-wrap gap-2">
        {COLOURS.map((c, idx) => (
          <button
            key={c.name}
            type="button"
            onClick={() => setColourIdx(idx)}
            aria-label={`Preview colour ${c.name}`}
            className={`h-8 w-8 rounded-full border-2 ${idx === colourIdx ? "border-[var(--accent)]" : "border-[var(--border)]"}`}
            style={{ backgroundColor: c.hex }}
          />
        ))}
      </div>
      <p className="mt-3 text-[11px] text-[var(--fg)]/60">
        Generated placeholder mockup. Screen colours may differ slightly from the physical print.
      </p>
    </div>
  );
}
