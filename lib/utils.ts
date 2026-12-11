import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatUSD(amount: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);
}

export function formatINR(amount: number) {
  return "₹" + amount.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

export function formatCurrency(amount: number, currency: string) {
  return currency === "INR" ? formatINR(amount) : formatUSD(amount);
}

export function formatDate(dateStr: string) {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export function formatDateFull(dateStr: string) {
  if (!dateStr) return "";
  return new Date(dateStr).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export function getMonthKey(dateStr: string) {
  if (!dateStr) return "";
  return new Date(dateStr).toISOString().slice(0, 7);
}

export function getCurrentMonthKey() {
  return new Date().toISOString().slice(0, 7);
}

export function calculatePercentage(part: number, total: number) {
  if (total === 0) return "0%";
  return Math.round((part / total) * 100) + "%";
}

export function avatarGradient(text: string) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash);
  }
  const color1 = `hsl(${hash % 360}, 70%, 80%)`;
  const color2 = `hsl(${(hash + 40) % 360}, 70%, 70%)`;
  return `linear-gradient(135deg, ${color1}, ${color2})`;
}
