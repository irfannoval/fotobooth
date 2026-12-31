"use client";

import React from "react";

interface CountdownProps {
  active: boolean;
  count: number;
  shotIndex: number;
  totalShots: number;
  posePrompt: string;
  flash: boolean;
}

export function Countdown({
  active,
  count,
  shotIndex,
  totalShots,
  posePrompt,
  flash,
}: CountdownProps) {
  if (!active && !flash) return null;

  return (
    <>
      {active && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/30 backdrop-blur-[1px] pointer-events-none">
          <div className="mb-3 rounded-full bg-black/55 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-sm">
            Foto {Math.min(shotIndex + 1, totalShots)} dari {totalShots}
          </div>

          <div
            key={count}
            className="animate-pop-in font-display text-7xl sm:text-8xl font-semibold text-white drop-shadow-[0_6px_24px_rgba(0,0,0,0.45)]"
          >
            {count > 0 ? count : "📸"}
          </div>

          <div className="mt-3 rounded-full bg-[#fffdf9]/90 px-4 py-1.5 text-xs sm:text-sm font-medium text-[#2b2118] shadow-md">
            {posePrompt}
          </div>
        </div>
      )}

      {flash && (
        <div className="animate-flash pointer-events-none absolute inset-0 z-30 bg-white" />
      )}
    </>
  );
}
