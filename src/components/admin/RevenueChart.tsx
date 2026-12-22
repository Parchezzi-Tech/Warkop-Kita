"use client";

import React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatIDR } from "@/lib/format";

export interface RevenueDayPoint {
  date: string;
  label: string;
  revenue: number;
  orders: number;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: RevenueDayPoint; value: number }>;
}

function RevenueTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;
  return (
    <div className="rounded-md border border-line-strong bg-surface-elevated px-3 py-2 shadow-lg">
      <p className="font-mono text-[10px] uppercase tracking-wider text-fg-muted">
        {point.label}
      </p>
      <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-fg">
        {formatIDR(point.revenue)}
      </p>
      <p className="text-[11px] text-fg-secondary">
        {point.orders} transaksi
      </p>
    </div>
  );
}

export default function RevenueChart({ data }: { data: RevenueDayPoint[] }) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <defs>
            <linearGradient id="neutralRevenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E5E7EB" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#E5E7EB" stopOpacity={0.0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            strokeDasharray="2 4"
            stroke="#22252B"
            vertical={false}
          />
          <XAxis
            dataKey="label"
            stroke="#6B7280"
            tick={{ fill: "#9CA3AF", fontSize: 11 }}
            axisLine={{ stroke: "#22252B" }}
            tickLine={false}
          />
          <YAxis
            stroke="#6B7280"
            tick={{ fill: "#6B7280", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={58}
            tickFormatter={(value: number) =>
              value >= 1000000
                ? `${(value / 1000000).toFixed(1)}jt`
                : value >= 1000
                  ? `${Math.round(value / 1000)}rb`
                  : `${value}`
            }
          />
          <Tooltip content={<RevenueTooltip />} />
          <Area
            type="monotone"
            dataKey="revenue"
            stroke="#E5E7EB"
            strokeWidth={1.75}
            fill="url(#neutralRevenueFill)"
            activeDot={{
              r: 4,
              fill: "#FFFFFF",
              stroke: "#0B0C0E",
              strokeWidth: 2,
            }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
