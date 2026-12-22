"use client";

import { useMemo, useRef, useState } from "react";
import { fmtTokenPrice } from "../types";

export type ChartCandle = {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  vol: number;
};

function formatTimeLabel(unixSec: number, range: "15M" | "1H" | "MAX"): string {
  if (!unixSec) return "";
  const d = new Date(unixSec * 1000);
  if (range === "MAX") {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });
}

function buildSmoothLinePath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

export function TradingChart({
  candles,
  range,
  lineMode,
  isUp,
  onScrub,
}: {
  candles: ChartCandle[];
  range: "15M" | "1H" | "MAX";
  lineMode: boolean;
  isUp: boolean;
  onScrub: (candle: ChartCandle | null) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const W = 360;
  const H = 192;
  const plotLeft = 4;
  const plotRight = 294;
  const plotW = plotRight - plotLeft;
  const plotTop = 10;
  const plotBot = 138;
  const plotH = plotBot - plotTop;
  const volTop = 144;
  const volBot = 172;
  const volH = volBot - volTop;

  const { minP, maxP, span, stepX } = useMemo(() => {
    const lows = candles.map((c) => c.low);
    const highs = candles.map((c) => c.high);
    const lo = Math.min(...lows);
    const hi = Math.max(...highs);
    const pad = (hi - lo || hi * 0.05 || 0.0001) * 0.08;
    const min = Math.max(0, lo - pad);
    const max = hi + pad;
    return {
      minP: min,
      maxP: max,
      span: max - min || 1,
      stepX: plotW / Math.max(1, candles.length),
    };
  }, [candles, plotW]);

  const toY = (price: number) => plotTop + ((maxP - price) / span) * plotH;

  const linePoints = useMemo(
    () =>
      candles.map((c, idx) => ({
        x: plotLeft + idx * stepX + stepX / 2,
        y: plotTop + ((maxP - c.close) / span) * plotH,
      })),
    [candles, stepX, maxP, span, plotH],
  );

  const linePath = useMemo(() => buildSmoothLinePath(linePoints), [linePoints]);
  const areaPath = useMemo(() => {
    if (linePoints.length < 2) return "";
    const last = linePoints[linePoints.length - 1];
    const first = linePoints[0];
    return `${linePath} L ${last.x.toFixed(2)} ${plotBot} L ${first.x.toFixed(2)} ${plotBot} Z`;
  }, [linePath, linePoints]);

  const lastCandle = candles[candles.length - 1];
  const lastY = lastCandle ? toY(lastCandle.close) : plotTop + plotH / 2;
  const activeCandle = hoverIdx !== null ? candles[hoverIdx] ?? null : null;

  const accentHex = isUp ? "#22c55e" : "#f43f5e";

  function updatePointer(clientX: number) {
    const el = svgRef.current;
    if (!el || candles.length === 0) return;
    const rect = el.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * W;
    const clamped = Math.max(plotLeft, Math.min(plotRight - 1, relX));
    const idx = Math.min(
      candles.length - 1,
      Math.max(0, Math.floor((clamped - plotLeft) / stepX)),
    );
    setHoverIdx(idx);
    onScrub(candles[idx] ?? null);
  }

  function clearPointer() {
    setHoverIdx(null);
    onScrub(null);
  }

  const priceAxisTicks = [maxP - span * 0.12, minP + span * 0.5, minP + span * 0.12];
  const timeAxisIndices = [
    Math.floor(candles.length * 0.15),
    Math.floor(candles.length * 0.5),
    Math.floor(candles.length * 0.85),
  ];

  const hoverX =
    hoverIdx !== null ? plotLeft + hoverIdx * stepX + stepX / 2 : null;
  const hoverY = activeCandle ? toY(activeCandle.close) : null;

  return (
    <div className="relative select-none">
      {/* Subtle live OHLC bar when scrubbing */}
      <div className="mb-1 flex h-4 items-center justify-between px-1 text-[10px] font-mono text-zinc-400">
        {activeCandle ? (
          <div className="flex items-center gap-2.5">
            <span>
              O <strong className="text-zinc-200">{fmtTokenPrice(activeCandle.open)}</strong>
            </span>
            <span>
              H <strong className="text-emerald-400">{fmtTokenPrice(activeCandle.high)}</strong>
            </span>
            <span>
              L <strong className="text-rose-400">{fmtTokenPrice(activeCandle.low)}</strong>
            </span>
            <span>
              C <strong className="text-white">{fmtTokenPrice(activeCandle.close)}</strong>
            </span>
          </div>
        ) : (
          <span className="text-zinc-500">Hold &amp; drag chart to inspect candles</span>
        )}
        {activeCandle && activeCandle.time > 0 && (
          <span className="text-zinc-300">{formatTimeLabel(activeCandle.time, range)}</span>
        )}
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          updatePointer(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === "mouse") {
            updatePointer(e.clientX);
          }
        }}
        onPointerUp={clearPointer}
        onPointerCancel={clearPointer}
        onPointerLeave={clearPointer}
        className="h-48 w-full touch-none overflow-visible cursor-crosshair"
      >
        <defs>
          <linearGradient id="chartAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accentHex} stopOpacity="0.28" />
            <stop offset="100%" stopColor={accentHex} stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Subtle horizontal grid */}
        {priceAxisTicks.map((p, i) => {
          const y = toY(p);
          return (
            <g key={i}>
              <line
                x1={plotLeft}
                y1={y}
                x2={plotRight}
                y2={y}
                stroke="rgba(255,255,255,0.06)"
                strokeDasharray="2 4"
                strokeWidth="1"
              />
              <text
                x={plotRight + 6}
                y={y + 3}
                fill="#71717a"
                fontSize="9.5"
                fontFamily="monospace"
              >
                {fmtTokenPrice(p).replace("$", "")}
              </text>
            </g>
          );
        })}

        {/* Area + Smooth Line Mode (Trust Wallet style) OR Crisp Candlesticks */}
        {lineMode ? (
          <>
            {areaPath && <path d={areaPath} fill="url(#chartAreaGrad)" />}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke={accentHex}
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {linePoints.length > 0 && (
              <g>
                <circle
                  cx={linePoints[linePoints.length - 1].x}
                  cy={linePoints[linePoints.length - 1].y}
                  r="6"
                  fill={accentHex}
                  opacity="0.22"
                />
                <circle
                  cx={linePoints[linePoints.length - 1].x}
                  cy={linePoints[linePoints.length - 1].y}
                  r="2.8"
                  fill={accentHex}
                />
              </g>
            )}
          </>
        ) : (
          candles.map((c, idx) => {
            const cx = plotLeft + idx * stepX + stepX / 2;
            const candleW = Math.max(2.6, Math.min(5.4, stepX * 0.62));
            const yHigh = toY(c.high);
            const yLow = toY(c.low);
            const yOpen = toY(c.open);
            const yClose = toY(c.close);
            const green = c.close >= c.open;
            const color = green ? "#22c55e" : "#f43f5e";
            const bodyTop = Math.min(yOpen, yClose);
            const bodyH = Math.max(1.8, Math.abs(yOpen - yClose));
            const vH = Math.max(1.5, c.vol * volH);
            const isFocused = hoverIdx === idx;
            const isLast = idx === candles.length - 1;

            return (
              <g key={idx} opacity={hoverIdx !== null && !isFocused ? 0.45 : 1}>
                <line
                  x1={cx}
                  y1={yHigh}
                  x2={cx}
                  y2={yLow}
                  stroke={color}
                  strokeWidth={isFocused ? "1.4" : "1"}
                />
                <rect
                  x={cx - candleW / 2}
                  y={bodyTop}
                  width={candleW}
                  height={bodyH}
                  rx="0.9"
                  fill={color}
                />
                {/* Volume bar */}
                <rect
                  x={cx - candleW / 2}
                  y={volBot - vH}
                  width={candleW}
                  height={vH}
                  rx="0.8"
                  fill={color}
                  opacity={isFocused ? 0.85 : 0.38}
                />
                {isLast && (
                  <circle cx={cx} cy={yClose} r="4.5" fill={color} opacity="0.25" />
                )}
              </g>
            );
          })
        )}

        {/* Live Price Horizontal Dotted Guide + Axis Pill */}
        {lastCandle && (
          <g>
            <line
              x1={plotLeft}
              y1={lastY}
              x2={plotRight}
              y2={lastY}
              stroke={accentHex}
              strokeOpacity="0.55"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <rect
              x={plotRight + 2}
              y={lastY - 8.5}
              width="62"
              height="17"
              rx="5"
              fill={accentHex}
            />
            <text
              x={plotRight + 6}
              y={lastY + 3.2}
              fill="#050507"
              fontSize="9.2"
              fontWeight="bold"
              fontFamily="monospace"
            >
              {fmtTokenPrice(lastCandle.close).replace("$", "").slice(0, 8)}
            </text>
          </g>
        )}

        {/* Interactive Scrub Crosshair */}
        {hoverX !== null && hoverY !== null && activeCandle && (
          <g>
            <line
              x1={hoverX}
              y1={plotTop}
              x2={hoverX}
              y2={volBot}
              stroke="rgba(255,255,255,0.45)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <line
              x1={plotLeft}
              y1={hoverY}
              x2={plotRight}
              y2={hoverY}
              stroke="rgba(255,255,255,0.35)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <circle
              cx={hoverX}
              cy={hoverY}
              r="4.2"
              fill="#ffffff"
              stroke="#09090b"
              strokeWidth="1.5"
            />
          </g>
        )}

        {/* Bottom Time Axis Labels */}
        {timeAxisIndices.map((idx) => {
          const c = candles[idx];
          if (!c || !c.time) return null;
          const x = plotLeft + idx * stepX + stepX / 2;
          return (
            <text
              key={idx}
              x={x}
              y={H - 2}
              textAnchor="middle"
              fill="#71717a"
              fontSize="9"
              fontFamily="monospace"
            >
              {formatTimeLabel(c.time, range)}
            </text>
          );
        })}
      </svg>
    </div>
  );
}
