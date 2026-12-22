import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono, Manrope } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { AppShell } from "@/components/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { appConfig } from "@/lib/app-config";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] }); // Shark theme

export const metadata: Metadata = {
  title: appConfig.name,
  description: appConfig.description,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geist.variable} ${geistMono.variable} ${manrope.variable} h-full antialiased`}
      style={{ "--brand": appConfig.accent } as React.CSSProperties}
    >
      <body className="h-full text-[13px] leading-relaxed">
        <ThemeProvider>
          {/* The sidebar reads the URL, which is dynamic in Next.js 16, so it streams in. */}
          <Suspense fallback={<div className="h-dvh" />}>
            <AppShell>{children}</AppShell>
          </Suspense>
          <Toaster position="bottom-right" />
        </ThemeProvider>
      </body>
    </html>
  );
}
