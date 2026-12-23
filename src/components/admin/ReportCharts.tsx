"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatIDR } from "@/lib/format";

export interface TimelinePoint {
  key: string;
  label: string;
  sales: number;
  expenses: number;
  profit: number;
  orders: number;
}

export interface PaymentSlice {
  name: string;
  value: number;
  color: string;
}

export interface TopProductBar {
  name: string;
  quantity: number;
  revenue: number;
}

function formatAxisIDR(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}jt`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}rb`;
  return String(value);
}

interface TimelineTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: TimelinePoint }>;
}

function TimelineTooltip({ active, payload }: TimelineTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-md border border-line-strong bg-surface-elevated px-3 py-2 text-xs shadow-xl">
      <p className="font-mono text-[11px] text-fg-muted">{p.label}</p>
      <div className="mt-1.5 space-y-1">
        <div className="flex items-center justify-between gap-4">
          <span className="text-fg-secondary">Penjualan</span>
          <span className="font-mono font-semibold text-fg">
            {formatIDR(p.sales)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="text-fg-secondary">Pengeluaran</span>
          <span className="font-mono font-medium text-rose-400">
            {formatIDR(p.expenses)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-line pt-1">
          <span className="text-fg-muted">Pesanan</span>
          <span className="font-mono text-fg-secondary">{p.orders}</span>
        </div>
      </div>
    </div>
  );
}

export function SalesTrendChart({
  data,
  mode,
}: {
  data: TimelinePoint[];
  mode: "area" | "bar";
}) {
  return (
    <div className="h-[260px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        {mode === "area" ? (
          <AreaChart
            data={data}
            margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="reportSalesFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E5E7EB" stopOpacity={0.22} />
                <stop offset="100%" stopColor="#E5E7EB" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="reportExpFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FB7185" stopOpacity={0.2} />
                <stop offset="100%" stopColor="#FB7185" stopOpacity={0.0} />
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
              minTickGap={16}
            />
            <YAxis
              stroke="#6B7280"
              tick={{ fill: "#6B7280", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={56}
              tickFormatter={formatAxisIDR}
            />
            <Tooltip content={<TimelineTooltip />} />
            <Area
              type="monotone"
              dataKey="sales"
              stroke="#E5E7EB"
              strokeWidth={2}
              fill="url(#reportSalesFill)"
              activeDot={{ r: 4, fill: "#FFFFFF", stroke: "#0B0C0E", strokeWidth: 2 }}
            />
            <Area
              type="monotone"
              dataKey="expenses"
              stroke="#FB7185"
              strokeWidth={1.5}
              fill="url(#reportExpFill)"
              activeDot={{ r: 3.5, fill: "#FB7185", stroke: "#0B0C0E", strokeWidth: 2 }}
            />
          </AreaChart>
        ) : (
          <BarChart
            data={data}
            margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
          >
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
              minTickGap={16}
            />
            <YAxis
              stroke="#6B7280"
              tick={{ fill: "#6B7280", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
              width={56}
              tickFormatter={formatAxisIDR}
            />
            <Tooltip content={<TimelineTooltip />} />
            <Bar dataKey="sales" fill="#E5E7EB" radius={[4, 4, 0, 0]} maxBarSize={28} />
            <Bar dataKey="expenses" fill="#FB7185" radius={[4, 4, 0, 0]} maxBarSize={28} />
          </BarChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}

interface PieTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: PaymentSlice }>;
}

function PaymentTooltip({ active, payload }: PieTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const s = payload[0].payload;
  return (
    <div className="rounded-md border border-line-strong bg-surface-elevated px-3 py-2 text-xs shadow-xl">
      <p className="text-fg-secondary">{s.name}</p>
      <p className="mt-0.5 font-mono font-semibold text-fg">
        {formatIDR(s.value)}
      </p>
    </div>
  );
}

export function PaymentDonutChart({ data }: { data: PaymentSlice[] }) {
  const nonZero = data.filter((d) => d.value > 0);
  const total = nonZero.reduce((sum, d) => sum + d.value, 0);

  if (total === 0) {
    return (
      <div className="flex h-[260px] items-center justify-center text-xs text-fg-muted">
        Belum ada data pembayaran pada rentang ini.
      </div>
    );
  }

  return (
    <div className="flex h-[260px] flex-col justify-between">
      <div className="h-[168px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={nonZero}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={48}
              outerRadius={72}
              paddingAngle={2}
              stroke="#111316"
              strokeWidth={2}
            >
              {nonZero.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip content={<PaymentTooltip />} />
          </PieChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-line pt-3 text-xs">
        {data.map((slice) => {
          const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
          return (
            <div key={slice.name} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 truncate text-fg-secondary">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate">{slice.name}</span>
              </span>
              <span className="font-mono text-[11px] text-fg-muted">
                {pct}%
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ProductTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: TopProductBar }>;
}

function ProductTooltip({ active, payload }: ProductTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-md border border-line-strong bg-surface-elevated px-3 py-2 text-xs shadow-xl">
      <p className="font-medium text-fg">{p.name}</p>
      <p className="mt-1 font-mono text-fg-secondary">{p.quantity} porsi terjual</p>
      <p className="font-mono font-semibold text-fg">{formatIDR(p.revenue)}</p>
    </div>
  );
}

export function TopProductsBarChart({ data }: { data: TopProductBar[] }) {
  const top6 = data.slice(0, 6).map((item) => ({
    ...item,
    shortName:
      item.name.length > 15 ? `${item.name.slice(0, 15)}…` : item.name,
  }));

  if (top6.length === 0) {
    return (
      <div className="flex h-[220px] items-center justify-center text-xs text-fg-muted">
        Belum ada data menu terjual.
      </div>
    );
  }

  return (
    <div className="h-[240px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={top6}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
        >
          <CartesianGrid
            strokeDasharray="2 4"
            stroke="#22252B"
            horizontal={false}
          />
          <XAxis
            type="number"
            stroke="#6B7280"
            tick={{ fill: "#6B7280", fontSize: 11 }}
            axisLine={{ stroke: "#22252B" }}
            tickLine={false}
            allowDecimals={false}
          />
          <YAxis
            type="category"
            dataKey="shortName"
            stroke="#6B7280"
            tick={{ fill: "#D1D5DB", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            width={112}
          />
          <Tooltip content={<ProductTooltip />} />
          <Bar
            dataKey="quantity"
            fill="#E5E7EB"
            radius={[0, 4, 4, 0]}
            barSize={18}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
