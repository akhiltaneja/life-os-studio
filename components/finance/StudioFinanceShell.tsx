"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { useTheme } from "next-themes";
import {
  Activity,
  Bell,
  Calendar,
  ChartGantt,
  ChevronRight,
  CircleCheck,
  Coffee,
  FolderKanban,
  House,
  Inbox,
  Layers,
  LayoutDashboard,
  ListChecks,
  Menu,
  PanelLeft,
  Search,
  Settings,
  Star,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { STUDIO_HOME_URL, studioRouteUrl } from "@/lib/studio-navigation";
import styles from "./StudioFinanceShell.module.css";

const ToolSwitcher = dynamic(() => import("@/components/layout/ToolSwitcher"));
const subscribeToFrame = () => () => {};
const inFrame = () => window.parent !== window;
const onServer = () => false;
const groups: { label: string; items: [string, string, LucideIcon][] }[] = [
  {
    label: "Main",
    items: [
      ["Home", "home", House],
      ["Inbox", "inbox", Inbox],
      ["My Tasks", "mytasks", CircleCheck],
      ["Favorites", "favorites", Star],
      ["Notifications", "notifications", Bell],
    ],
  },
  {
    label: "Workspace",
    items: [
      ["Overview", "overview", LayoutDashboard],
      ["Projects", "projects", FolderKanban],
      ["Tasks", "tasks", ListChecks],
      ["Calendar", "calendar", Calendar],
      ["Timeline", "timeline", ChartGantt],
      ["Members", "members", Users],
      ["Activity", "activity", Activity],
      ["Settings", "settings", Settings],
    ],
  },
];
const sections = [
  ["overview", "Overview"],
  ["accounts", "Accounts"],
  ["transactions", "Transactions"],
  ["bills", "Bills & subscriptions"],
  ["analytics", "Analytics"],
] as const;
const related: Record<string, string> = {
  categories: "overview",
  loans: "overview",
  investments: "overview",
  analysis: "analytics",
};
const searchGroups = [
  {
    title: "Finance",
    items: sections.map(([key, label]) => ({
      label,
      href: "/finance/" + key,
      icon: Wallet,
    })),
  },
  ...groups.map((group) => ({
    title: group.label,
    items: group.items.map(([label, route, icon]) => ({
      label,
      href: studioRouteUrl(route),
      icon,
    })),
  })),
  {
    title: "Life OS",
    items: [{ label: "Coffee tracker", href: "/coffee", icon: Coffee }],
  },
];
const detailLabels: Record<string, string> = {
  categories: "Category",
  loans: "Loan",
  investments: "Investment",
  accounts: "Account details",
  analysis: "Analysis",
};

function RailLinks({ close, coffee }: { close?: () => void; coffee: boolean }) {
  return (
    <nav className={styles.links} aria-label="Studio navigation">
      {groups.map(({ label, items }, i) => (
        <div key={label} className={styles.group}>
          {i > 0 && <div className={styles.caption}>{label}</div>}
          {items.map(([name, route, Icon]) => (
            <a
              key={route}
              title={name}
              aria-label={name}
              href={studioRouteUrl(route)}
            >
              <Icon />
              <span>{name}</span>
            </a>
          ))}
        </div>
      ))}
      <div className={styles.group}>
        <div className={styles.caption}>Life OS</div>
        <Link
          href="/finance/overview"
          title="Finance"
          aria-label="Finance"
          aria-current={coffee ? undefined : "location"}
          onClick={close}
        >
          <Wallet />
          <span>Finance</span>
        </Link>
        <Link
          href="/coffee"
          title="Coffee tracker"
          aria-label="Coffee tracker"
          aria-current={coffee ? "location" : undefined}
          onClick={close}
        >
          <Coffee />
          <span>Coffee tracker</span>
        </Link>
      </div>
    </nav>
  );
}

export function StudioFinanceShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const embedded = useSyncExternalStore(subscribeToFrame, inFrame, onServer);
  const { setTheme } = useTheme();
  const coffee = path === "/coffee";
  const [, , section = "overview", detail] = (
    path || "/finance/overview"
  ).split("/");
  const active = related[section] || section;
  const label = sections.find(([key]) => key === active)?.[1] || "Overview";
  const sub = detail || section === "analysis" ? detailLabels[section] : null;
  const [compact, setCompact] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [search, setSearch] = useState(false);
  useEffect(() => {
    if (embedded) {
      const receiveTheme = (event: MessageEvent) => {
        if (event.origin === window.location.origin && event.source === window.parent &&
          event.data?.type === "lifeos:tool-theme" && ["light", "dark", "system"].includes(event.data.theme)) {
          setTheme(event.data.theme);
        }
      };
      window.addEventListener("message", receiveTheme);
      // In case the parent sent its theme before this layout hydrated.
      try {
        const initial = window.parent.document.documentElement.dataset.theme;
        if (!initial || initial === "light" || initial === "dark") setTheme(initial || "system");
      } catch { /* Ignore a cross-origin parent. */ }
      return () => window.removeEventListener("message", receiveTheme);
    }
    const shortcut = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        event.key.toLowerCase() === "k" &&
        !event.repeat
      ) {
        event.preventDefault();
        setMobile(false);
        setSearch((value) => !value);
      }
    };
    window.addEventListener("keydown", shortcut);
    const id = requestAnimationFrame(() => {
      try {
        setCompact(localStorage.getItem("lifeos-sidebar-collapsed") === "true");
      } catch {}
    });
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener("keydown", shortcut);
    };
  }, [embedded, setTheme]);
  function toggleRail() {
    setCompact(!compact);
    try {
      localStorage.setItem("lifeos-sidebar-collapsed", String(!compact));
    } catch {}
  }
  return (
    <div className={styles.shell} data-compact={compact} data-embedded={embedded}>
      <a href="#finance-content" className={styles.skip}>
        Skip to content
      </a>
      {!embedded && <aside className={styles.rail}>
        <div className={styles.brandRow}>
          <a href={STUDIO_HOME_URL} title="Life OS Studio" className={styles.brand}>
            <Layers aria-hidden />
            <span>Life OS Studio</span>
          </a>
          <button
            onClick={toggleRail}
            className={styles.toggle}
            aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!compact}
          >
            <PanelLeft size={15} />
          </button>
        </div>
        <RailLinks coffee={coffee} />
      </aside>}
      <div className={styles.workspace}>
        {!embedded && <header className={styles.bar}>
          <Sheet open={mobile} onOpenChange={setMobile}>
            <SheetTrigger asChild>
              <button
                aria-label="Open navigation"
                className={styles.mobileMenu}
              >
                <Menu size={17} />
              </button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-64 gap-0 overflow-y-auto bg-panel p-2"
            >
              <SheetHeader>
                <SheetTitle>Life OS Studio</SheetTitle>
                <SheetDescription className="sr-only">
                  Workspace navigation
                </SheetDescription>
              </SheetHeader>
              <RailLinks coffee={coffee} close={() => setMobile(false)} />
            </SheetContent>
          </Sheet>
          <nav aria-label="Breadcrumb" className={styles.crumb}>
            <a href={STUDIO_HOME_URL}>Studio</a>
            <ChevronRight />
            {coffee ? <span>Coffee tracker</span> : <>
              <Link href="/finance/overview">Finance</Link>
              <ChevronRight />
              <span>{sub || label}</span>
            </>}
          </nav>
          <div className={styles.theme}>
            <button
              type="button"
              title="Find a tool (⌘/Ctrl K)"
              aria-label="Find a tool"
              className={styles.toggle}
              onClick={() => setSearch(true)}
            >
              <Search size={15} />
            </button>
            <ThemeToggle />
          </div>
        </header>}
        {!coffee && <nav aria-label="Finance sections" className={styles.tabs}>
          {sections.map(([key, name]) => (
            <Link
              key={key}
              href={"/finance/" + key}
              aria-current={key === active ? "location" : undefined}
            >
              {name}
            </Link>
          ))}
        </nav>}
        <main id="finance-content" tabIndex={-1} className={styles.content}>
          {children}
        </main>
        {!embedded && search && (
          <ToolSwitcher
            groups={searchGroups}
            onClose={() => setSearch(false)}
          />
        )}
      </div>
    </div>
  );
}
