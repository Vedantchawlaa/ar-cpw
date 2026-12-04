"use client";

import * as React from "react";
import { Pause, Play, Sparkles } from "lucide-react";

interface MaintenanceCurtainsProps {
  children: React.ReactNode;
}

export function MaintenanceCurtains({ children }: MaintenanceCurtainsProps) {
  const [curtainsClosed, setCurtainsClosed] = React.useState(false);
  const [swayPaused, setSwayPaused] = React.useState(false);
  const [replayKey, setReplayKey] = React.useState(0);

  const handleToggleCurtains = () => {
    if (curtainsClosed) {
      setCurtainsClosed(false);
      setReplayKey(k => k + 1);
    } else {
      setCurtainsClosed(true);
    }
  };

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
        key={`left-${replayKey}`}
        aria-hidden="true"
        data-closed={curtainsClosed ? "true" : "false"}
        data-sway={swayPaused ? "paused" : "running"}
        className="curtain-panel-left curtain-pleats-left pointer-events-none absolute inset-y-0 left-0 z-20 w-[52%] border-r-4 border-amber-400/70"
      >
        <div className="absolute inset-y-0 right-3 w-px bg-amber-300/30" />
      </div>

      {/* Right Animated Curtain Drape */}
      <div
        key={`right-${replayKey}`}
        aria-hidden="true"
        data-closed={curtainsClosed ? "true" : "false"}
        data-sway={swayPaused ? "paused" : "running"}
        className="curtain-panel-right curtain-pleats-right pointer-events-none absolute inset-y-0 right-0 z-20 w-[52%] border-l-4 border-amber-400/70"
      >
        <div className="absolute inset-y-0 left-3 w-px bg-amber-300/30" />
      </div>

      {/* Center Maintenance Stage + Accessible Controls */}
      <div className="relative z-10 w-full max-w-xl space-y-4">
        <div className="curtain-stage-card">{children}</div>

        <div className="relative z-30 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleToggleCurtains}
            className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm backdrop-blur hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            {curtainsClosed ? "Open Curtains" : "Draw Curtains"}
          </button>

          {!curtainsClosed && (
            <button
              type="button"
              onClick={() => setSwayPaused(p => !p)}
              className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white/95 px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm backdrop-blur hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              {swayPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {swayPaused ? "Resume Drape Motion" : "Pause Drape Motion"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
