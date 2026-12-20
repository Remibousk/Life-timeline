import type { Metadata } from "next";
import {
  EB_Garamond,
  Figtree,
  Geist_Mono,
  Inter,
  Ubuntu_Sans_Mono,
} from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { getThemeInitScript } from "@remos/ui/theme/script";
import "./globals.css";
import { TimelineProvider } from "@/contexts/TimelineContext";
import { ViewProvider } from "@/contexts/ViewContext";
import { UIProvider } from "@/contexts/UIContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { remosClerkAppearance } from "@/lib/clerk-appearance";
import { getThemeSeedScript, LIFE_DEFAULT_THEME } from "@/lib/theme";

// Remos font presets resolve `--font-sans` to one of these variables at
// runtime. Inter is the default (Morning Press); the others only download
// when a user picks them in the theme controls.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const ebGaramond = EB_Garamond({
  subsets: ["latin"],
  variable: "--font-eb-garamond",
  display: "swap",
  preload: false,
});
const ubuntuSansMono = Ubuntu_Sans_Mono({
  subsets: ["latin"],
  variable: "--font-ubuntu-sans-mono",
  display: "swap",
  preload: false,
});
const figtree = Figtree({
  subsets: ["latin"],
  variable: "--font-figtree",
  display: "swap",
  preload: false,
});
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

const fontVariables = [
  inter.variable,
  ebGaramond.variable,
  ubuntuSansMono.variable,
  figtree.variable,
  geistMono.variable,
].join(" ");

export const metadata: Metadata = {
  title: "Life Timeline",
  description: "Plan and track your life goals and milestones",
};

// Seed LifeTimeline's default (System, Morning Press / Forest) before the
// Remos pre-paint script reads storage, so first paint is FOUC-free.
const themeScripts = [
  getThemeSeedScript(),
  getThemeInitScript({ defaultTheme: LIFE_DEFAULT_THEME }),
].join("");

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider appearance={remosClerkAppearance}>
      {/* Font variables sit on <html> next to the runtime `--font-sans` so
          its inner `var(--font-*)` resolves on the same element. */}
      <html lang="en" className={fontVariables} suppressHydrationWarning>
        <head>
          <script dangerouslySetInnerHTML={{ __html: themeScripts }} />
        </head>
        <body className="antialiased">
          <ThemeProvider>
            <TimelineProvider>
              <ViewProvider>
                <UIProvider>{children}</UIProvider>
              </ViewProvider>
            </TimelineProvider>
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
