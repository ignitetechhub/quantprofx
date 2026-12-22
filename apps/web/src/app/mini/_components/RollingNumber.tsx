"use client";

import { useEffect, useRef, useState } from "react";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

function DigitColumn({ digit }: { digit: number }) {
  return (
    <span
      className="relative inline-block h-[1.15em] w-[0.62em] overflow-hidden align-bottom tabular-nums"
      aria-hidden="true"
    >
      <span
        style={{
          transform: `translate3d(0, -${digit * 10}%, 0)`,
          transition: "transform 520ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
        className="flex flex-col will-change-transform"
      >
        {DIGITS.map((d) => (
          <span
            key={d}
            className="flex h-[1.15em] items-center justify-center leading-none"
          >
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

/**
 * Trust Wallet–style rolling odometer number display.
 * Each digit smoothly slides vertically when the formatted value updates,
 * with a brief emerald/rose tint when `numericValue` ticks up or down.
 */
export function RollingNumber({
  value,
  numericValue,
  className = "",
  flashOnTick = true,
}: {
  value: string;
  numericValue?: number;
  className?: string;
  flashOnTick?: boolean;
}) {
  const prevRef = useRef<number | undefined>(numericValue);
  const [tick, setTick] = useState<"up" | "down" | null>(null);

  useEffect(() => {
    if (!flashOnTick || numericValue === undefined) return;
    const prev = prevRef.current;
    prevRef.current = numericValue;
    if (prev !== undefined && prev !== numericValue) {
      const dir = numericValue > prev ? "up" : "down";
      const t1 = setTimeout(() => setTick(dir), 0);
      const t2 = setTimeout(() => setTick(null), 750);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }
  }, [numericValue, flashOnTick]);

  const chars = value.split("");
  const tickClass =
    tick === "up"
      ? "text-emerald-400"
      : tick === "down"
        ? "text-rose-400"
        : "";

  return (
    <span
      aria-label={value}
      className={`inline-flex items-baseline tabular-nums transition-colors duration-300 ${className} ${tickClass}`}
    >
      {chars.map((ch, idx) => {
        const code = ch.charCodeAt(0) - 48;
        // Key digits from the right so decimal places keep their rolling slots cleanly
        const slotKey = `slot-${chars.length - idx}`;
        if (code >= 0 && code <= 9) {
          return <DigitColumn key={slotKey} digit={code} />;
        }
        return (
          <span key={`sym-${slotKey}-${ch}`} className="inline-block leading-none">
            {ch}
          </span>
        );
      })}
    </span>
  );
}
