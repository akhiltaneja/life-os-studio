/**
 * Centralized Hugeicons wrapper.
 * Maps friendly icon names → Hugeicons SVG objects.
 * Every component imports from here instead of lucide-react.
 */
import { HugeiconsIcon } from "@hugeicons/react";

// ─── Icon Imports ───
import {
  // Navigation & Layout
  DashboardSquare01Icon,
  ArrowLeftRightIcon,
  CreditCardIcon,
  RefreshIcon,
  ChartLineData01Icon,
  HelpCircleIcon,

  // Actions
  Add01Icon,
  PencilEdit02Icon,
  Delete02Icon,
  Search01Icon,
  Cancel01Icon,
  Upload04Icon,

  // Arrows & Directions
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowDown01Icon,
  ArrowUp01Icon,
  ArrowDownLeft01Icon,
  ArrowUpRight01Icon,
  ArrowLeft02Icon, // as chevron-left
  ArrowRight02Icon, // as chevron-right

  // Finance
  Wallet01Icon,
  DollarCircleIcon,
  MoneyReceive01Icon,
  MoneySend01Icon,
  PercentCircleIcon,
  Tag01Icon,
  Invoice01Icon,
  MoneyBag02Icon,

  // Media Controls
  PauseIcon,
  PlayIcon,

  // Status
  CheckmarkCircle02Icon,
  Alert02Icon,

  // Date & Time
  Calendar03Icon,
  CalendarCheckIn01Icon,

  // Users
  UserIcon,

  // Theme
  Sun01Icon,
  Moon02Icon,

  // Data
  AnalyticsUpIcon,
  AnalyticsDownIcon,
  HashtagIcon,
  PieChart02Icon,
  PresentationBarChart01Icon,
} from "@hugeicons/core-free-icons";

// ─── Type for our icon component ───
export type IconName =
  | "dashboard" | "transactions" | "credit-card" | "refresh" | "trending-up" | "help"
  | "plus" | "pencil" | "trash" | "search" | "x" | "upload"
  | "arrow-left" | "arrow-right" | "arrow-down" | "arrow-up"
  | "arrow-down-left" | "arrow-up-right"
  | "chevron-left" | "chevron-right"
  | "wallet" | "dollar" | "income" | "expense" | "percent" | "tag" | "invoice" | "money-bag"
  | "pause" | "play"
  | "check-circle" | "alert"
  | "calendar" | "calendar-clock"
  | "user"
  | "sun" | "moon"
  | "trending-down" | "hash"
  | "bar-chart" | "pie-chart" | "line-chart";

// ─── Icon Map ───
const iconMap: Record<IconName, typeof DashboardSquare01Icon> = {
  "dashboard":      DashboardSquare01Icon,
  "transactions":   ArrowLeftRightIcon,
  "credit-card":    CreditCardIcon,
  "refresh":        RefreshIcon,
  "trending-up":    AnalyticsUpIcon,
  "help":           HelpCircleIcon,
  "plus":           Add01Icon,
  "pencil":         PencilEdit02Icon,
  "trash":          Delete02Icon,
  "search":         Search01Icon,
  "x":              Cancel01Icon,
  "upload":         Upload04Icon,
  "arrow-left":     ArrowLeft01Icon,
  "arrow-right":    ArrowRight01Icon,
  "arrow-down":     ArrowDown01Icon,
  "arrow-up":       ArrowUp01Icon,
  "arrow-down-left": ArrowDownLeft01Icon,
  "arrow-up-right": ArrowUpRight01Icon,
  "chevron-left":   ArrowLeft02Icon,
  "chevron-right":  ArrowRight02Icon,
  "wallet":         Wallet01Icon,
  "dollar":         DollarCircleIcon,
  "income":         MoneyReceive01Icon,
  "expense":        MoneySend01Icon,
  "percent":        PercentCircleIcon,
  "tag":            Tag01Icon,
  "invoice":        Invoice01Icon,
  "money-bag":      MoneyBag02Icon,
  "pause":          PauseIcon,
  "play":           PlayIcon,
  "check-circle":   CheckmarkCircle02Icon,
  "alert":          Alert02Icon,
  "calendar":       Calendar03Icon,
  "calendar-clock": CalendarCheckIn01Icon,
  "user":           UserIcon,
  "sun":            Sun01Icon,
  "moon":           Moon02Icon,
  "trending-down":  AnalyticsDownIcon,
  "hash":           HashtagIcon,
  "bar-chart":      PresentationBarChart01Icon,
  "pie-chart":      PieChart02Icon,
  "line-chart":     ChartLineData01Icon,
};

// ─── Icon Component ───
interface IconProps {
  name: IconName;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

export function Icon({ name, size = 18, className, style }: IconProps) {
  const icon = iconMap[name];
  if (!icon) return null;
  return (
    <HugeiconsIcon
      icon={icon}
      size={size}
      className={className}
      style={style}
      strokeWidth={1.5}
    />
  );
}

// ─── For backward compatibility ───
// Wraps a HugeIcon into a component matching the ({ size, className }) => JSX pattern
export function createIconComponent(name: IconName) {
  const Comp = function HugeIconWrapper({ size = 18, className, style }: { size?: number; className?: string; style?: React.CSSProperties }) {
    return <Icon name={name} size={size} className={className} style={style} />;
  };
  Comp.displayName = `Icon_${name}`;
  return Comp;
}

// Pre-built named icon components
export const DashboardIcon     = createIconComponent("dashboard");
export const TransactionsIcon  = createIconComponent("transactions");
export const CreditCardIconC   = createIconComponent("credit-card");
export const RefreshCwIcon     = createIconComponent("refresh");
export const TrendingUpIcon    = createIconComponent("trending-up");
export const HelpIconC         = createIconComponent("help");
export const PlusIcon          = createIconComponent("plus");
export const PencilIconC       = createIconComponent("pencil");
export const TrashIconC        = createIconComponent("trash");
export const SearchIconC       = createIconComponent("search");
export const XIconC            = createIconComponent("x");
export const UploadIconC       = createIconComponent("upload");
export const ArrowLeftIconC    = createIconComponent("arrow-left");
export const ArrowDownLeftIconC = createIconComponent("arrow-down-left");
export const ArrowUpRightIconC = createIconComponent("arrow-up-right");
export const ChevronLeftIconC  = createIconComponent("chevron-left");
export const ChevronRightIconC = createIconComponent("chevron-right");
export const WalletIconC       = createIconComponent("wallet");
export const DollarSignIconC   = createIconComponent("dollar");
export const IncomeIconC       = createIconComponent("income");
export const ExpenseIconC      = createIconComponent("expense");
export const PercentIconC      = createIconComponent("percent");
export const TagIconC          = createIconComponent("tag");
export const CalendarIconC     = createIconComponent("calendar");
export const CalendarClockIconC = createIconComponent("calendar-clock");
export const UserIconC         = createIconComponent("user");
export const SunIconC          = createIconComponent("sun");
export const MoonIconC         = createIconComponent("moon");
export const TrendingDownIconC = createIconComponent("trending-down");
export const HashIconC         = createIconComponent("hash");
export const BarChartIconC     = createIconComponent("bar-chart");
export const PauseIconC        = createIconComponent("pause");
export const PlayIconC         = createIconComponent("play");
export const CheckCircleIconC  = createIconComponent("check-circle");
export const CheckIconC        = createIconComponent("check-circle"); // Alias
export const AlertIconC        = createIconComponent("alert");
export const AlertTriangleIconC = createIconComponent("alert"); // Alias
export const ArrowRightLeftIconC = createIconComponent("transactions"); // Alias
