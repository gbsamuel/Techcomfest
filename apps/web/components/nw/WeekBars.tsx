const days = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

export function WeekBars({ hours, layout = "summary" }: { hours: number[] | null; layout?: "summary" | "schedule" }) {
  if (!hours) return <p role="status" className="text-sm text-sub">Ringkasan minggu ini belum bisa dimuat.</p>;
  const max = Math.max(11, ...hours);
  const total = number.format(hours.reduce((sum, value) => sum + value, 0));
  const overLimit = hours.filter(value => value > 8).length;

  if (layout === "schedule") {
    const scale = Math.min(15, 176 / max);
    const workedDays = hours.filter(value => value > 0).length;
    return (
      <>
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-sub">Total minggu ini</p>
            <p className="mt-0.5 text-[34px] font-extrabold tracking-[-0.03em] tabular-nums">
              {total} <span className="text-[17px] font-semibold text-sub">jam</span>
            </p>
          </div>
          <span className="rounded-full bg-[#FFE2BC] px-3 py-1 text-[13px] font-bold text-[#4D3010]">{overLimit} hari lewat batas</span>
        </div>
        <div className="relative flex h-[200px] items-end gap-2.5">
          <span aria-hidden="true" className="nw-marka nw-marka-brand absolute inset-x-0 h-[3px] opacity-70" style={{ bottom: 8 * scale + 22 }} />
          <span className="absolute right-0 z-10 rounded-full bg-white/80 px-2 text-[11px] font-semibold text-brand" style={{ bottom: 8 * scale + 28 }}>batas 8 jam</span>
          {hours.map((value, index) => (
            <div key={days[index]} className="flex flex-1 flex-col items-center gap-1.5">
              <span className={`w-full origin-bottom rounded-[8px] ${value === 0 ? "bg-fill" : value > 8 ? "bg-brand" : "bg-lime"}`}
                aria-label={`${days[index]}: ${number.format(value)} jam`} style={{ height: Math.max(4, value * scale), animation: `nw-grow .7s cubic-bezier(.2,.8,.2,1) ${(index * 0.05).toFixed(2)}s both` }} />
              <span className="text-[11px] font-semibold text-sub">{days[index]}</span>
            </div>
          ))}
        </div>
        <p className="rounded-2xl bg-mint px-4 py-3 text-[14px] leading-[1.5] text-ink-2">
          {workedDays ? `Ada catatan narik pada ${workedDays} hari minggu ini.` : "Belum ada catatan narik minggu ini."}
        </p>
      </>
    );
  }

  return (
    <>
      <div className="flex items-end justify-between gap-4">
        <p className="text-[34px] font-extrabold leading-none tracking-tight tabular-nums">
          {total} <span className="text-sm font-semibold text-sub">jam narik</span>
        </p>
        <span className="rounded-full bg-[#FFE2BD] px-3 py-1 text-xs font-bold text-[#6B4210]">{overLimit} hari lewat 8 jam</span>
      </div>
      <div className="relative flex h-[92px] items-end gap-2">
        <span aria-hidden="true" className="nw-marka-brand absolute inset-x-0 h-[3px] opacity-40" style={{ bottom: 8 / max * 92 }} />
        {hours.map((value, index) => (
          <div key={days[index]} className={`w-full rounded-lg ${value > 8 ? "bg-brand" : "bg-lime-2"}`}
            aria-label={`${days[index]}: ${number.format(value)} jam`} style={{ height: Math.max(4, value / max * 92) }} />
        ))}
      </div>
      <div aria-hidden="true" className="-mt-2 flex gap-2">
        {days.map(day => <span key={day} className="flex-1 text-center text-[11px] font-semibold text-sub">{day}</span>)}
      </div>
    </>
  );
}
