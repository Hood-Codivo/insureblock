"use client";

import type { MarketCandle } from "@/lib/types";
import { formatCurrency } from "@/lib/format";

export function CandlestickChart({
  candles,
}: {
  candles: MarketCandle[];
}) {
  const width = 1000;
  const height = 420;
  const padding = { top: 20, right: 18, bottom: 38, left: 62 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const lows = candles.map((candle) => candle.low);
  const highs = candles.map((candle) => candle.high);
  const minPrice = lows.length > 0 ? Math.min(...lows) : 0;
  const maxPrice = highs.length > 0 ? Math.max(...highs) : 1;
  const safeRange = Math.max(maxPrice - minPrice, 0.01);
  const step = chartWidth / Math.max(candles.length, 1);
  const bodyWidth = Math.max(4, step * 0.52);

  const scaleY = (value: number) =>
    padding.top + ((maxPrice - value) / safeRange) * chartHeight;

  return (
    <div className="trading-chart-shell">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="trading-chart-svg"
        role="img"
        aria-label="Candlestick chart"
      >
        {[0, 1, 2, 3, 4].map((index) => {
          const value = maxPrice - (safeRange / 4) * index;
          const y = scaleY(value);

          return (
            <g key={index}>
              <line
                x1={padding.left}
                y1={y}
                x2={width - padding.right}
                y2={y}
                className="trading-chart-gridline"
              />
              <text
                x={padding.left - 12}
                y={y + 5}
                textAnchor="end"
                className="trading-chart-axis"
              >
                {formatCurrency(value)}
              </text>
            </g>
          );
        })}

        {candles.map((candle, index) => {
          const x = padding.left + index * step + step / 2;
          const isUp = candle.close >= candle.open;
          const openY = scaleY(candle.open);
          const closeY = scaleY(candle.close);
          const highY = scaleY(candle.high);
          const lowY = scaleY(candle.low);
          const bodyY = Math.min(openY, closeY);
          const bodyHeight = Math.max(3, Math.abs(closeY - openY));

          return (
            <g key={`${candle.timestamp}-${index}`}>
              <line
                x1={x}
                y1={highY}
                x2={x}
                y2={lowY}
                className={isUp ? "candle-wick up" : "candle-wick down"}
              />
              <rect
                x={x - bodyWidth / 2}
                y={bodyY}
                width={bodyWidth}
                height={bodyHeight}
                rx={2}
                className={isUp ? "candle-body up" : "candle-body down"}
              />
            </g>
          );
        })}

        {candles
          .filter((_, index) => index % Math.max(Math.floor(candles.length / 6), 1) === 0)
          .map((candle, index) => {
            const candleIndex = candles.findIndex(
              (entry) => entry.timestamp === candle.timestamp,
            );
            const x = padding.left + candleIndex * step + step / 2;

            return (
              <text
                key={`${candle.timestamp}-axis-${index}`}
                x={x}
                y={height - 12}
                textAnchor="middle"
                className="trading-chart-axis"
              >
                {new Date(candle.timestamp).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </text>
            );
          })}
      </svg>
    </div>
  );
}
