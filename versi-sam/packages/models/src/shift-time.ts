/**
 * Perhitungan durasi kerja harian & waktu sejak istirahat >= 30 menit terakhir.
 * Acuan pembanding: UU 22/2009 LLAJ Pasal 90 (4 jam -> istirahat >= 30 menit;
 * 8 jam kerja/hari sebagai batas bawaan yang dapat diubah pengemudi).
 */

export const CONTINUOUS_DRIVE_LIMIT_MINUTES = 240; // 4 jam
export const CONTINUOUS_DRIVE_WARNING_MINUTES = 210; // 3,5 jam
export const MIN_RESET_BREAK_MINUTES = 30;
export const DAILY_LIMIT_WARNING_BEFORE_MINUTES = 30;

export interface BreakInterval {
  startedAt: string;
  endedAt: string | null;
  durationMinutes?: number | null;
}

export interface ShiftTimeSummary {
  totalOnlineMinutes: number;
  totalBreakMinutes: number;
  minutesSinceResetBreak: number;
  remainingDailyMinutes: number;
  shouldWarn35h: boolean;
  shouldWarn4h: boolean;
  shouldWarnDailyLimit: boolean;
}

export function diffMinutes(startIso: string, endIso: string): number {
  const start = new Date(startIso).getTime();
  const end = new Date(endIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
  return Math.round((end - start) / 60_000);
}

/**
 * Menghitung lama narik aktif sejak istirahat >= 30 menit terakhir serta total jam kerja hari ini.
 */
export function computeShiftTimeSummary(params: {
  shifts: Array<{ startedAt: string; endedAt: string | null }>;
  breaks: BreakInterval[];
  maxHoursPerDay: number;
  nowIso: string;
}): ShiftTimeSummary {
  const { shifts, breaks, maxHoursPerDay, nowIso } = params;

  let grossShiftMinutes = 0;
  for (const s of shifts) {
    grossShiftMinutes += diffMinutes(s.startedAt, s.endedAt ?? nowIso);
  }

  let totalBreakMinutes = 0;
  let lastResetEndMs = 0;

  for (const b of breaks) {
    const dur =
      b.durationMinutes !== undefined && b.durationMinutes !== null
        ? Math.max(0, b.durationMinutes)
        : diffMinutes(b.startedAt, b.endedAt ?? nowIso);
    totalBreakMinutes += dur;

    if (dur >= MIN_RESET_BREAK_MINUTES && b.endedAt) {
      const endMs = new Date(b.endedAt).getTime();
      if (!Number.isNaN(endMs) && endMs > lastResetEndMs) {
        lastResetEndMs = endMs;
      }
    }
  }

  const totalOnlineMinutes = Math.max(0, grossShiftMinutes - totalBreakMinutes);

  // Hitung menit narik aktif setelah jeda >= 30 menit terakhir
  let minutesSinceResetBreak = 0;
  const nowMs = new Date(nowIso).getTime();

  for (const s of shifts) {
    const sStart = new Date(s.startedAt).getTime();
    const sEnd = new Date(s.endedAt ?? nowIso).getTime();
    if (Number.isNaN(sStart) || Number.isNaN(sEnd) || sEnd <= sStart) continue;

    const effStart = Math.max(sStart, lastResetEndMs);
    if (sEnd <= effStart) continue;

    let activeSeg = Math.round((sEnd - effStart) / 60_000);

    // Kurangi jeda singkat (< 30 menit) yang berada di segmen setelah reset terakhir
    for (const b of breaks) {
      const bStart = new Date(b.startedAt).getTime();
      const bEnd = new Date(b.endedAt ?? nowIso).getTime();
      if (Number.isNaN(bStart) || Number.isNaN(bEnd)) continue;
      if (bStart >= effStart && bEnd <= sEnd) {
        const bDur =
          b.durationMinutes !== undefined && b.durationMinutes !== null
            ? b.durationMinutes
            : Math.round((bEnd - bStart) / 60_000);
        if (bDur < MIN_RESET_BREAK_MINUTES) {
          activeSeg -= bDur;
        }
      }
    }

    minutesSinceResetBreak += Math.max(0, activeSeg);
  }

  if (minutesSinceResetBreak === 0 && lastResetEndMs === 0 && !Number.isNaN(nowMs)) {
    minutesSinceResetBreak = totalOnlineMinutes;
  }

  const maxMinutes = Math.round(maxHoursPerDay * 60);
  const remainingDailyMinutes = Math.max(0, maxMinutes - totalOnlineMinutes);

  return {
    totalOnlineMinutes,
    totalBreakMinutes,
    minutesSinceResetBreak,
    remainingDailyMinutes,
    shouldWarn35h:
      minutesSinceResetBreak >= CONTINUOUS_DRIVE_WARNING_MINUTES &&
      minutesSinceResetBreak < CONTINUOUS_DRIVE_LIMIT_MINUTES,
    shouldWarn4h: minutesSinceResetBreak >= CONTINUOUS_DRIVE_LIMIT_MINUTES,
    shouldWarnDailyLimit:
      totalOnlineMinutes >= maxMinutes - DAILY_LIMIT_WARNING_BEFORE_MINUTES,
  };
}
