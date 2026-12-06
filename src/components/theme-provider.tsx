"use client";

import { useEffect } from "react";

import { applyCustomization, readCustomization } from "@/lib/customization";

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    applyCustomization(readCustomization());
    const onStorage = (event: StorageEvent) => {
      if (event.key === "hol:customization:v1") {
        applyCustomization(readCustomization());
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return <>{children}</>;
}