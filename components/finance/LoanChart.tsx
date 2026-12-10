"use client";

import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer
} from "recharts";

interface ChartData {
  date: string;
  "Total Paid": number;
  "Remaining Balance": number;
}

export function LoanChart({ data }: { data: ChartData[] }) {
  if (!data || data.length === 0) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-fg-muted">
        Not enough payment history to generate chart.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={250}>
      <AreaChart data={data} margin={{ top: 20, right: 0, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="colorBalance" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="colorPaid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" vertical={false} />
        <XAxis
          dataKey="date"
          stroke="#555"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          dy={10}
        />
        <YAxis
          stroke="#555"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}k`}
        />
        <Tooltip
          contentStyle={{ backgroundColor: "#121212", borderColor: "#2a2a2a", borderRadius: "12px", color: "#fff", fontSize: "12px" }}
          itemStyle={{ color: "#fff" }}
        />

        <Area
          type="natural"
          dataKey="Remaining Balance"
          stroke="#8b5cf6"
          strokeWidth={4}
          fillOpacity={1}
          fill="url(#colorBalance)"
          activeDot={{ r: 6, fill: "#8b5cf6", stroke: "#121212", strokeWidth: 3 }}
          dot={{ r: 0, fill: "#8b5cf6", strokeWidth: 0 }}
        />
        <Area
          type="natural"
          dataKey="Total Paid"
          stroke="#10b981"
          strokeWidth={4}
          fillOpacity={1}
          fill="url(#colorPaid)"
          activeDot={{ r: 6, fill: "#10b981", stroke: "#121212", strokeWidth: 3 }}
          dot={{ r: 0, fill: "#10b981", strokeWidth: 0 }}
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
