"use client";
import { Card } from "./Card";
import type { ComponentType } from "react";

type IconComponent = ComponentType<{ size?: number; className?: string }>;

interface StatCardProps {
  label: string;
  value: string;
  sub?: string;
  icon?: IconComponent;
  iconColor?: string;
  iconBg?: string;
  valueColor?: string;
}

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  iconColor = "text-fg-muted",
  iconBg = "bg-bg-secondary",
  valueColor,
}: StatCardProps) {
  return (
    <Card>
      <div className="flex items-start justify-between">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-fg-muted">
            {label}
          </p>
          <p
            className="mt-2 text-2xl font-bold tracking-tight"
            style={valueColor ? { color: valueColor } : undefined}
          >
            {value}
          </p>
          {sub && (
            <p className="mt-1 text-xs text-fg-muted">{sub}</p>
          )}
        </div>
        {Icon && (
          <div className={`rounded-lg p-2 ${iconBg}`}>
            <Icon size={18} className={iconColor} />
          </div>
        )}
      </div>
    </Card>
  );
}
