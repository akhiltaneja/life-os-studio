import "./design-system.css";
import type { Metadata } from "next";
import { ThemeProvider } from "@/components/ThemeProvider";
import localFont from "next/font/local";

const sans = localFont({
  src: "./fonts/geist-latin.woff2",
  weight: "100 900",
  variable: "--life-sans",
  display: "swap",
});
const mono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  weight: "100 900",
  variable: "--life-mono",
  display: "swap",
  preload: false,
});

export const metadata: Metadata = {
  title: "Coffee journal",
  description: "A personal collection of coffees, tasting notes and brewing equipment.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={[sans.variable, mono.variable].join(" ")}
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider>
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
