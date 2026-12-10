"use client";

import * as React from "react";

import { ThemeProvider as NextThemesProvider } from "next-themes";

import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { MotionConfig } from "motion/react";
import { NotchToaster } from "notch-toast";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <MotionConfig reducedMotion="user">
        <TooltipPrimitive.Provider delayDuration={300} skipDelayDuration={150}>
          {children}
          <NotchToaster position="bottom-center" mode="floating" />
        </TooltipPrimitive.Provider>
      </MotionConfig>
    </NextThemesProvider>
  );
}
