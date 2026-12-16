/**
 * Demo Jadwal Waras untuk A (bukan desain final — tampilan asli dibuat B).
 * Mengubah input → melihat jadwal besok, alasan, dan zona ngantuk dari model kewaspadaan.
 */
import { useMemo, useState } from "react";
import { usePlan } from "@narik-waras/hooks";
import { calibrationFromCheckin, type PikiranLevel, type PlanInput, type SleepEpisode } from "@narik-waras/models";

const COLORS = { narik: "#1f6feb", istirahat: "#30a46c", tidur: "#6e56cf" } as const;
const hh = (d: Date) => `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;

export function JadwalDemo() {
  const [sleepStart, setSleepStart] = useState(21.5);
  const [sleepHours, setSleepHours] = useState(8);
  const [startHour, setStartHour] = useState(6);
  const [limit, setLimit] = useState<number | null>(8);
  const [usual, setUsual] = useState<number | null>(null);
  const [pikiran, setPikiran] = useState<PikiranLevel>("ringan");
  const [prediksi, setPrediksi] = useState(false);
  const [quiet, setQuiet] = useState<number[]>([]);
  const [days, setDays] = useState(3);
  const [mode, setMode] = useState<"besok" | "hari_ini">("besok");
  const [kssPagi, setKssPagi] = useState<number | null>(null);

  // Besok: riwayat 3 malam normal + malam ini sesuai input.
  // Hari ini: riwayat 2 malam normal + SEMALAM sesuai input, lalu Cek Waras 15 menit sebelum mulai.
  const input: PlanInput = useMemo(() => {
    const today = new Date();
    const base = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const dayAt = (offset: number, h: number) => new Date(+base + offset * 86_400_000 + h * 3_600_000);
    const lastNight = mode === "besok" ? 0 : -1; // malam sebelum hari yang direncanakan
    const sleeps: SleepEpisode[] = [lastNight - 3, lastNight - 2, lastNight - 1].map((o) => ({ start: dayAt(o, 21.5), end: dayAt(o + 1, 5.5) }));
    sleeps.push({ start: dayAt(lastNight, sleepStart), end: dayAt(lastNight, sleepStart + sleepHours) });
    const planDay = lastNight + 1;
    const alertness =
      mode === "hari_ini" && kssPagi !== null
        ? calibrationFromCheckin(sleeps, dayAt(planDay, startHour - 0.25), kssPagi)
        : undefined;
    return {
      date: dayAt(planDay, 0),
      alertness,
      startHour,
      dailyLimitHours: limit,
      usualWorkHours: usual,
      sleeps,
      quietHours: quiet,
      pikiran,
      prediksiPikiranTinggi: prediksi,
      consecutiveWorkDays: days,
    };
  }, [sleepStart, sleepHours, startHour, limit, usual, pikiran, prediksi, quiet, days, mode, kssPagi]);

  const { plan, lines } = usePlan(input);
  if (!plan) return null;

  // Garis waktu 04.00 → 04.00 besoknya
  const t0 = +plan.date + 4 * 3_600_000;
  const span = 24 * 3_600_000;
  const pos = (d: Date) => Math.max(0, Math.min(100, ((+d - t0) / span) * 100));

  const num = (v: string) => (v === "" ? null : Number(v));
  return (
    <section data-testid="jadwal" style={{ border: "1px solid #ddd", borderRadius: 12, padding: 12, display: "grid", gap: 10 }}>
      <strong>Jadwal Waras (demo logika)</strong>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", fontSize: 13, alignItems: "center" }}>
        Rencana untuk:
        <button
          data-testid="mode-besok"
          onClick={() => setMode("besok")}
          style={{ padding: "4px 10px", borderRadius: 8, border: "1px solid #ccc", fontWeight: mode === "besok" ? 700 : 400 }}
        >
          Besok
        </button>
        <button
          data-testid="mode-hari-ini"
          onClick={() => setMode("hari_ini")}
          style={{ padding: "4px 10px", borderRadius: 8, border: "1px solid #ccc", fontWeight: mode === "hari_ini" ? 700 : 400 }}
        >
          Hari ini (setelah Cek Waras)
        </button>
        {mode === "hari_ini" && (
          <label>
            KSS pagi ini (Cek Waras){" "}
            <select
              data-testid="kss-pagi"
              value={kssPagi ?? ""}
              onChange={(e) => setKssPagi(e.target.value === "" ? null : Number(e.target.value))}
            >
              <option value="">— belum isi —</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => (
                <option key={k} value={k}>
                  {k}
                  {k === 1 ? " sangat segar" : k === 5 ? " biasa" : k === 7 ? " ngantuk" : k === 9 ? " sangat ngantuk, berjuang tetap melek" : ""}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 13 }}>
        <label>
          {mode === "besok" ? "Tidur malam ini mulai jam" : "Semalam tidur mulai jam"}{" "}
          <input type="number" step={0.5} value={sleepStart} onChange={(e) => setSleepStart(Number(e.target.value))} style={{ width: 60 }} />
        </label>
        <label>
          lama tidur (jam){" "}
          <input type="number" step={0.5} value={sleepHours} onChange={(e) => setSleepHours(Number(e.target.value))} style={{ width: 60 }} />
        </label>
        <label>
          Mulai narik jam <input type="number" step={0.5} value={startHour} onChange={(e) => setStartHour(Number(e.target.value))} style={{ width: 60 }} />
        </label>
        <label>
          Batas jam/hari (kosong = mati){" "}
          <input type="number" value={limit ?? ""} onChange={(e) => setLimit(num(e.target.value))} style={{ width: 60 }} />
        </label>
        <label>
          Biasanya narik (jam){" "}
          <input type="number" value={usual ?? ""} onChange={(e) => setUsual(num(e.target.value))} style={{ width: 60 }} />
        </label>
        <label>
          Hari tanpa libur <input type="number" value={days} onChange={(e) => setDays(Number(e.target.value))} style={{ width: 60 }} />
        </label>
        <label>
          Pikiran{" "}
          <select value={pikiran} onChange={(e) => setPikiran(e.target.value as PikiranLevel)}>
            <option value="ringan">ringan</option>
            <option value="sedang">sedang</option>
            <option value="berat">berat</option>
          </select>
        </label>
        <label>
          <input type="checkbox" checked={prediksi} onChange={(e) => setPrediksi(e.target.checked)} /> Prediksi Pikiran besok tinggi
        </label>
      </div>
      <div style={{ fontSize: 12 }}>
        Jam sepi (ketuk):{" "}
        {Array.from({ length: 17 }, (_, i) => i + 6).map((h) => (
          <button
            key={h}
            onClick={() => setQuiet((q) => (q.includes(h) ? q.filter((x) => x !== h) : [...q, h]))}
            style={{
              margin: 2,
              padding: "2px 6px",
              borderRadius: 6,
              border: "1px solid #ccc",
              background: quiet.includes(h) ? "#ffe8a3" : "#fff",
              fontSize: 12,
            }}
          >
            {h}
          </button>
        ))}
      </div>

      <div style={{ position: "relative", height: 34, background: "#f1f3f5", borderRadius: 8, overflow: "hidden" }}>
        {plan.drowsyWindows.map((w, i) => (
          <div
            key={`d${i}`}
            title={`Zona ngantuk berat ${hh(w.start)}–${hh(w.end)}`}
            style={{
              position: "absolute",
              left: `${pos(w.start)}%`,
              width: `${pos(w.end) - pos(w.start)}%`,
              top: 0,
              bottom: 0,
              background: "repeating-linear-gradient(45deg,#e5484d33 0 6px,transparent 6px 12px)",
            }}
          />
        ))}
        {plan.blocks.map((b, i) => (
          <div
            key={i}
            title={`${b.kind} ${hh(b.start)}–${hh(b.end)}`}
            style={{
              position: "absolute",
              left: `${pos(b.start)}%`,
              width: `${Math.max(0.5, pos(b.end) - pos(b.start))}%`,
              top: 8,
              bottom: 8,
              background: COLORS[b.kind],
              borderRadius: 4,
            }}
          />
        ))}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, opacity: 0.6 }}>
        <span>04.00</span>
        <span>10.00</span>
        <span>16.00</span>
        <span>22.00</span>
        <span>04.00</span>
      </div>
      <div style={{ fontSize: 12 }}>
        <span style={{ color: COLORS.narik }}>■</span> narik · <span style={{ color: COLORS.istirahat }}>■</span> istirahat ·{" "}
        <span style={{ color: COLORS.tidur }}>■</span> tidur · arsiran merah = zona ngantuk berat (perkiraan KSS ≥ 7)
      </div>
      <ul data-testid="jadwal-lines" style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>
        {lines.map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
      <div style={{ fontSize: 12, opacity: 0.7 }}>
        Batas dipakai: {plan.capHours} jam · alasan: {plan.reasons.join(", ")}
        {input.alertness?.kssOffset !== undefined &&
          ` · kalibrasi Cek Waras: KSS ${input.alertness.kssOffset >= 0 ? "+" : ""}${input.alertness.kssOffset.toFixed(1)} dari perkiraan model (memudar, waktu paruh 4 jam)`}
      </div>
    </section>
  );
}
