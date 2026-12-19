import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import { TimelineProvider } from "@/contexts/TimelineContext";
import { ViewProvider } from "@/contexts/ViewContext";
import { UIProvider } from "@/contexts/UIContext";
import { ThemeProvider } from "@/contexts/ThemeContext";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Life Timeline",
  description: "Plan and track your life goals and milestones",
};

const themeInitScript = `(function(){try{var s=localStorage.getItem('theme');var r=(s==='light'||s==='dark')?s:(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');var el=document.documentElement;el.setAttribute('data-theme',r);el.classList.remove('light','dark');el.classList.add(r);}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html lang="en" suppressHydrationWarning>
        <head>
          <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        </head>
        <body
          className={`${geistSans.variable} ${geistMono.variable} antialiased`}
        >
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
