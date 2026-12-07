"use client";

import { useEffect, useRef, useState } from "react";
import { BellRing, X } from "lucide-react";

function playChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // ignore audio autoplay restrictions
  }
}

export function StaffAlertBanner({
  count,
  message,
}: {
  count: number;
  message: string;
}) {
  const prevCount = useRef(count);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (count > prevCount.current) {
      playChime();
      setVisible(true);
    }
    prevCount.current = count;
  }, [count]);

  if (!visible) return null;

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border border-brand bg-brand/10 px-4 py-3 text-sm font-medium text-foreground shadow-sm">
      <div className="flex items-center gap-2">
        <BellRing className="size-4 text-brand" />
        <span>{message}</span>
      </div>
      <button
        type="button"
        onClick={() => setVisible(false)}
        className="rounded p-1 hover:bg-background/60"
        aria-label="Dismiss notification"
      >
        <X className="size-4" />
      </button>
    </div>
  );
}
