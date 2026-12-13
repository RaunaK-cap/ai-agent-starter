"use client";

import { Moon, Sun, Trees } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { themes } from "./theme-provider";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();

  function switchTheme() {
    const current = themes.indexOf(resolvedTheme ?? "dark");
    setTheme(themes[(current + 1) % themes.length]);
  }

  return (
    <Button variant="ghost" size="sm" onClick={switchTheme} title="Cycle theme: Dark, Light, Garden Dark">
      <span className="hidden items-center gap-2 text-[11px] [html.dark_&]:flex"><Moon /> Dark</span>
      <span className="hidden items-center gap-2 text-[11px] [html.light_&]:flex"><Sun /> Light</span>
      <span className="hidden items-center gap-2 text-[11px] [html.garden_&]:flex"><Trees /> Garden Dark</span>
    </Button>
  );
}
