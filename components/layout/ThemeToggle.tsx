"use client";

import { useTheme } from "next-themes";
import { Icon } from "@/components/ui/Icons";
import { useEffect, useState } from "react";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!mounted) {
    return <div className="h-8 w-8" aria-hidden="true" />;
  }

  const isDark = resolvedTheme === "dark";
  const nextTheme = isDark ? "light" : "dark";
  const label = isDark ? "Switch to light mode" : "Switch to dark mode";

  return (
    <button
      type="button"
      onClick={() => setTheme(nextTheme)}
      className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted transition-colors hover:bg-bg-secondary hover:text-fg cursor-pointer"
      aria-label={label}
      title={label}
    >
      {isDark ? <Icon name="sun" size={15} /> : <Icon name="moon" size={15} />}
    </button>
  );
}
