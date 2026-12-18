"use client";

import { useState, type ReactNode } from "react";

export function ScheduleTabs({ day, dayLabel, week }: { day: ReactNode; dayLabel: string; week: ReactNode }) {
  const [selected, select] = useState(0);
  const labels = [dayLabel, "Minggu ini"];
  return (
    <>
      <div className="relative grid grid-cols-2 rounded-full bg-fill p-[3px] lg:hidden" aria-label="Rentang jadwal">
        <span aria-hidden="true" className="absolute bottom-[3px] left-[3px] top-[3px] w-[calc(50%-3px)] rounded-full bg-brand shadow-[0_6px_14px_-6px_rgba(18,59,46,.6)] transition-transform duration-300" style={{ transform: selected === 0 ? "translateX(0)" : "translateX(100%)", transitionTimingFunction: "cubic-bezier(.2,.8,.2,1)" }} />
        {labels.map((label, index) => (
          <button key={label} type="button" aria-pressed={selected === index} onClick={() => select(index)}
            className={`relative h-10 text-[14px] font-bold transition-colors ${selected === index ? "text-white" : "text-sub"}`}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-6">
        <section className={selected === 0 ? "" : "hidden lg:block"} aria-label={dayLabel}>
          <h2 className="mb-3 hidden text-[19px] font-bold lg:block">{dayLabel}</h2>
          {day}
        </section>
        <section className={selected === 1 ? "" : "hidden lg:block"} aria-label="Minggu ini">
          <h2 className="mb-3 hidden text-[19px] font-bold lg:block">Minggu ini</h2>
          {week}
        </section>
      </div>
    </>
  );
}
