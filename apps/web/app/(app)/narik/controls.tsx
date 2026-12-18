"use client";

import { useEffect, useState } from "react";
import { useFormStatus } from "react-dom";

function formatDuration(milliseconds: number) {
  const seconds = Math.floor(milliseconds / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

export function ShiftTimers({ workMs, breakMs, counting }: {
  workMs: number;
  breakMs: number;
  counting: "work" | "break" | null;
}) {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!counting) return;
    const started = performance.now();
    const timer = window.setInterval(() => setElapsed(performance.now() - started), 250);
    return () => window.clearInterval(timer);
  }, [counting]);

  return (
    <dl className="grid grid-cols-2 gap-4 rounded-2xl bg-mint p-4 text-brand">
      <div>
        <dt className="text-sm font-medium">Waktu narik</dt>
        <dd className="mt-1 text-xl font-semibold tabular-nums sm:text-3xl">
          {formatDuration(workMs + (counting === "work" ? elapsed : 0))}
        </dd>
      </div>
      <div>
        <dt className="text-sm font-medium">Waktu jeda</dt>
        <dd className="mt-1 text-xl font-semibold tabular-nums sm:text-3xl">
          {formatDuration(breakMs + (counting === "break" ? elapsed : 0))}
        </dd>
      </div>
    </dl>
  );
}

export function ShiftButton({ action, children, secondary = false, className }: {
  action: "start" | "pause" | "resume" | "finish";
  children: string;
  secondary?: boolean;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      name="shift_action"
      value={action}
      type="submit"
      disabled={pending}
      className={`nw-btn min-h-12 px-4 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-wait disabled:opacity-60 ${
        className ?? (secondary ? "border border-emerald-900 text-emerald-950 hover:bg-emerald-50"
          : "bg-emerald-900 text-white hover:bg-emerald-800")
      }`}
    >
      {children}
    </button>
  );
}
