export const moods = {
  tenang: "Tenang",
  cukup_tenang: "Cukup tenang",
  biasa: "Biasa saja",
  agak_tertekan: "Agak tertekan",
  sangat_tertekan: "Sangat tertekan",
} as const;

export const sleepinessOptions = [
  [1, "Sangat waspada"],
  [2, "Sangat segar"],
  [3, "Segar"],
  [4, "Cukup segar"],
  [5, "Biasa saja"],
  [6, "Mulai mengantuk"],
  [7, "Mengantuk"],
  [8, "Sangat mengantuk"],
  [9, "Sulit tetap terjaga"],
] as const;

export const legacySleepinessOptions = [
  [1, "Segar"], [2, "Sedikit mengantuk"], [3, "Cukup mengantuk"],
  [4, "Sangat mengantuk"], [5, "Sulit tetap terjaga"],
] as const;
export const legacyMoods = { tenang: "Tenang", biasa: "Biasa saja", terbebani: "Terbebani" } as const;

export const triggers = {
  order_sepi: ["Order sepi", "Saat order sepi, beri dirimu ruang untuk istirahat sejenak."],
  akun_anyep: ["Akun terasa anyep", "Ambil jeda dari layar sebelum mengecek akun lagi."],
  cemas_order: ["Cemas menunggu order", "Coba letakkan ponsel sejenak saat kamu sudah berhenti."],
  pelanggan: ["Interaksi dengan pelanggan", "Beri dirimu waktu untuk tenang setelah interaksi yang berat."],
  jalan_cuaca: ["Macet atau cuaca", "Cari tempat berhenti yang nyaman kalau kamu butuh jeda."],
  target: ["Target belum tercapai", "Ambil jeda, lalu lihat lagi target yang realistis untuk hari ini."],
  keuangan_keluarga: ["Keuangan atau keluarga", "Kalau perlu, ceritakan yang terasa berat ke orang yang kamu percaya."],
  badan: ["Badan kurang nyaman", "Beri tubuh waktu untuk beristirahat sebelum melanjutkan aktivitas."],
} as const;

export type Trigger = keyof typeof triggers;
export type CheckIn = {
  checkin_date: string;
  sleep_hours: number;
  sleepiness: number;
  mood: string;
  scale_version: number;
  wake_time: string | null;
  previous_day_load: "ringan" | "berat" | null;
  triggers: Trigger[];
};

export function describeCheckIn(entry: CheckIn) {
  const moodLabels: Record<string, string> = entry.scale_version === 1 ? legacyMoods : moods;
  const options = entry.scale_version === 1 ? legacySleepinessOptions : sleepinessOptions;
  return {
    sleep: new Intl.NumberFormat("id-ID").format(entry.sleep_hours) + " jam",
    sleepiness: options.find(([score]) => score === entry.sleepiness)?.[1] ?? "—",
    mood: moodLabels[entry.mood] ?? "—",
  };
}

const jakartaDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", dateStyle: "short" });
const dateLabel = new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "full" });

export function dateInJakarta(at: Date) {
  return jakartaDate.format(at);
}

export function formatCheckInDate(date: string) {
  return dateLabel.format(new Date(date + "T12:00:00+07:00"));
}
