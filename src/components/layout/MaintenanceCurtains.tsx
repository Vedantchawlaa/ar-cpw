import * as React from "react";

interface MaintenanceCurtainsProps {
  children: React.ReactNode;
}

export function MaintenanceCurtains({ children }: MaintenanceCurtainsProps) {
  return (
    <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4 py-16">
      {/* Decorative Curtain Rod & Rings */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-30 h-3 bg-gradient-to-b from-amber-200 via-amber-400 to-amber-700 shadow-md"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-between px-3 opacity-80"
      >
        {Array.from({ length: 14 }).map((_, i) => (
          <span
            key={i}
            className="h-3 w-3 rounded-full border-2 border-amber-500 bg-slate-900 shadow-sm"
          />
        ))}
      </div>

      {/* Left Animated Curtain Drape */}
      <div
        aria-hidden="true"
        className="curtain-panel-left curtain-pleats-left pointer-events-none absolute inset-y-0 left-0 z-20 w-[52%] border-r-4 border-amber-400/70"
      >
        <div className="absolute inset-y-0 right-3 w-px bg-amber-300/30" />
      </div>

      {/* Right Animated Curtain Drape */}
      <div
        aria-hidden="true"
        className="curtain-panel-right curtain-pleats-right pointer-events-none absolute inset-y-0 right-0 z-20 w-[52%] border-l-4 border-amber-400/70"
      >
        <div className="absolute inset-y-0 left-3 w-px bg-amber-300/30" />
      </div>

      {/* Center Maintenance Stage */}
      <div className="relative z-10 w-full max-w-xl">
        <div className="curtain-stage-card">{children}</div>
      </div>
    </div>
  );
}
