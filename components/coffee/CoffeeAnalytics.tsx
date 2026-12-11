"use client";

import type { CoffeeBean } from "@/lib/coffee-db";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, LineChart, Line } from "recharts";

const COLORS = [1, 2, 3, 4, 5].map(index => `var(--chart-${index})`);

export function CoffeeAnalytics({ beans }: { beans: CoffeeBean[] }) {
  if (beans.length === 0) return null;

  // 1. Ratings Breakdown
  const ratings = beans.reduce((acc, b) => {
    const r = Math.floor(b.rating_overall || 0);
    acc[r] = (acc[r] || 0) + 1;
    return acc;
  }, {} as Record<number, number>);
  const ratingsData = [5, 4, 3, 2, 1].map(star => ({
    name: `${star} Stars`,
    value: ratings[star] || 0
  })).filter(d => d.value > 0);

  // 2. Origin Breakdown
  const origins = beans.reduce((acc, b) => {
    if (b.country) acc[b.country] = (acc[b.country] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  const originData = Object.entries(origins)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, value]) => ({ name, value }));

  const priced = beans.filter(b => b.purchase_date && b.price != null);
  const currencies = new Set(priced.map(b => b.price_currency || "USD"));
  const [currency] = currencies;
  const costData = priced
    .sort((a, b) => (a.purchase_date ?? "").localeCompare(b.purchase_date ?? ""))
    .map(b => ({
      date: new Date(b.purchase_date!).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }),
      cost: b.price
    }));

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Ratings Donut */}
        <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-fg-muted mb-4">Ratings Breakdown</h3>
          <div className="h-48 relative">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={ratingsData} innerRadius={50} outerRadius={70} paddingAngle={5} dataKey="value">
                  {ratingsData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                </Pie>
                <RechartsTooltip contentStyle={{ backgroundColor: 'var(--bg-secondary)', border: 'none', borderRadius: '8px' }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center">
                <p className="text-2xl font-bold text-fg">{beans.length}</p>
                <p className="text-[10px] text-fg-muted">Total</p>
              </div>
            </div>
          </div>
        </div>

        {/* Origin Bar Chart */}
        <div className="bg-card border border-border rounded-xl p-5 shadow-sm lg:col-span-2">
          <h3 className="text-sm font-semibold text-fg-muted mb-4">Top Origins</h3>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={originData} layout="vertical" margin={{ top: 0, right: 0, left: 20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="var(--border)" />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--fg-muted)' }} />
                <RechartsTooltip contentStyle={{ backgroundColor: 'var(--bg-secondary)', border: 'none', borderRadius: '8px' }} cursor={{ fill: 'var(--bg-secondary)' }} />
                <Bar dataKey="value" fill="var(--chart-2)" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Cost Analysis */}
        <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-fg-muted mb-4">Cost Over Time</h3>
          {currencies.size === 1 ? <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={costData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                <XAxis dataKey="date" hide />
                <YAxis hide domain={['dataMin - 10', 'dataMax + 10']} />
                <RechartsTooltip contentStyle={{ backgroundColor: 'var(--bg-secondary)', border: 'none', borderRadius: '8px' }} formatter={(val: number) => new Intl.NumberFormat("en", { style: "currency", currency }).format(val)} />
                <Line type="monotone" dataKey="cost" stroke="var(--chart-1)" strokeWidth={3} dot={{ r: 3, fill: 'var(--chart-1)' }} />
              </LineChart>
            </ResponsiveContainer>
          </div> : <p className="text-sm text-muted-foreground">{currencies.size ? "Prices use different currencies and aren't combined." : "No dated prices yet."}</p>}
        </div>
      </div>
    </div>
  );
}
