"use client";

import { useEffect } from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";

export const themes = ["dark", "light", "garden", "shark", "shark-dark"];

// Map the retired theme before first paint, then update the saved preference.
const themeClasses = { dark: "dark", light: "light", garden: "garden", shark: "shark", "shark-dark": "shark-dark", "garden-light": "garden" };

function MigrateGardenTheme() {
  const { theme, setTheme } = useTheme();
  useEffect(() => {
    if (theme === "garden-light") setTheme("garden");
  }, [theme, setTheme]);
  return null;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" themes={themes} value={themeClasses} defaultTheme="dark" enableSystem disableTransitionOnChange>
      <MigrateGardenTheme />
      {children}
    </NextThemesProvider>
  );
}
