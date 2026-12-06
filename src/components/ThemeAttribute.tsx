"use client";

import { useEffect } from "react";

type Theme = "landing" | "workspace";

export function ThemeAttribute({ theme }: { theme: Theme }) {
  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);

    return () => {
      document.documentElement.removeAttribute("data-theme");
    };
  }, [theme]);

  return null;
}
