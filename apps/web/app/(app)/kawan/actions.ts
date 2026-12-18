"use server";

import { detectCrisis, FACTOR_TEXT } from "@narik-waras/models";
import { dayStart, shiftDay, dateKey } from "@/lib/jadwal/planner";
import { readPlannerResults } from "@/lib/jadwal/data";
import { askOpenAI } from "@/lib/kawan-waras/openai";
import { getSummary, getTrends } from "@/lib/kawan-waras/read-tools";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const noMatch = "Aku bisa bantu menemukan jadwal, perkiraan beban pikiran, ringkasan narik, ringkasan tidur, dan pengaturan profil.";
const timeLabel = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
const blockLabels = { narik: "Narik", istirahat: "Istirahat", tidur: "Tidur" };
const intents = ["jadwal-hari-ini", "jadwal-besok", "prediksi-hari-ini", "prediksi-besok", "narik", "tidur", "profil", "umum"] as const;
type Intent = typeof intents[number];

const instructions = [
  "Kamu memahami pertanyaan untuk Kawan Waras, asisten aplikasi Narik Waras untuk pengemudi ojol.",
  "Berikan satu objek JSON tanpa Markdown dengan field intent dan reply.",
  "Pilih intent: " + intents.join(", ") + ".",
  "Gunakan jadwal atau prediksi untuk pertanyaan tentang rencana kerja atau perkiraan beban pikiran. Default ke besok jika tanggal tidak disebut.",
  "Gunakan narik dan tidur hanya untuk pertanyaan tentang ringkasan minggu ini. Gunakan profil untuk pertanyaan pengaturan akun.",
  "Untuk intent selain umum, isi reply dengan string kosong. Server akan mengambil data dan menjawab sendiri.",
  "Untuk umum, beri balasan singkat dan ramah dalam bahasa Indonesia, khusus seputar penggunaan aplikasi atau dukungan ringan terkait kegiatan narik.",
  "Jangan mengarang data pribadi, mencatat perubahan, membuat diagnosis, atau memberi instruksi berbahaya. Untuk hal di luar cakupan, arahkan ke topik yang bisa dibantu.",
].join(" ");

function localIntent(message: string): Intent {
  const today = /\bhari\s+ini\b/.test(message);
  if (/\b(prediksi|perkiraan|beban\s+pikiran)\b/.test(message)) return today ? "prediksi-hari-ini" : "prediksi-besok";
  if (/\b(jadwal|rencana)\b/.test(message)) return today ? "jadwal-hari-ini" : "jadwal-besok";
  if (/\bprofil\b/.test(message)) return "profil";
  if (!/\bminggu\s+ini\b/.test(message)) return "umum";
  if (/\btidur\b/.test(message)) return "tidur";
  if (/\b(narik|kerja)\b/.test(message)) return "narik";
  return "umum";
}

function modelReply(text: string | null): { intent: Intent; reply: string } | null {
  if (!text) return null;
  try {
    const value = JSON.parse(text.replace(/^\s*```(?:json)?\s*|\s*```\s*$/gi, ""));
    if (!value || !intents.includes(value.intent) || typeof value.reply !== "string") return null;
    return { intent: value.intent, reply: value.reply.trim().slice(0, 700) };
  } catch {
    return null;
  }
}

async function readKawanSummary(kind: "narik" | "tidur", today: string) {
  const monday = shiftDay(today, -(dayStart(today).getUTCDay() + 7) % 7);
  if (kind === "narik") {
    const result = await getSummary({ from: monday, to: today });
    if (!result.ok) return "Ringkasan narik belum bisa dimuat.";
    const minutes = result.data.workMinutes;
    return minutes === null ? "Belum ada catatan narik minggu ini."
      : `Minggu ini kamu narik ${Math.floor(minutes / 60)} jam ${minutes % 60} menit, di luar jeda.`;
  }
  const result = await getTrends({ from: monday, to: today });
  if (!result.ok) return "Ringkasan tidur belum bisa dimuat.";
  const hours = result.data.averageSleepHours;
  return hours === null ? "Belum ada catatan tidur minggu ini."
    : `Rata-rata tidurmu ${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(hours)} jam, dari ${result.data.daysLogged} hari yang tercatat minggu ini.`;
}

export async function replyKawan(message: string, allowOpenAI: boolean) {
  const client = await createSupabaseServerClient();
  const userId = (await client?.auth.getClaims())?.data?.claims.sub;
  if (!client || !userId) return { text: "Masuk lagi untuk melanjutkan percakapan." };
  if (typeof message !== "string" || !message.trim() || message.length > 600) {
    return { text: "Tulis pertanyaan dengan maksimal 600 karakter." };
  }
  if (detectCrisis(message).crisis) return { crisis: true } as const;

  const local = localIntent(message.toLowerCase());
  const fromModel = allowOpenAI === true ? modelReply(await askOpenAI(message, instructions, 320)) : null;
  const intent = fromModel?.intent === "umum" ? local : fromModel?.intent ?? local;
  if (intent === "umum") {
    return { text: fromModel?.reply || (allowOpenAI && !fromModel ? "Jawaban dari OpenAI belum tersedia. " + noMatch : noMatch) };
  }
  if (intent === "profil") {
    return { text: "Buka menu Profil, ubah jam berangkat, aplikasi ojol, atau batas jam kerja, lalu tekan Simpan pengaturan.", href: "/profil" };
  }

  const today = dateKey(new Date());
  if (intent === "narik" || intent === "tidur") return { text: await readKawanSummary(intent, today) };
  const isTomorrow = intent.endsWith("-besok");
  const date = isTomorrow ? shiftDay(today, 1) : today;
  const when = isTomorrow ? "besok" : "hari ini";
  const href = isTomorrow ? "/jadwal" : "/jadwal?hari=ini";
  try {
    const { plans, predictions } = await readPlannerResults(client, userId, date, date);
    if (intent.startsWith("prediksi-")) {
      const prediction = predictions[0];
      if (!prediction) return { text: "Belum ada perkiraan beban pikiran untuk " + when + ".", href };
      const factors = prediction.factors.map(factor => FACTOR_TEXT[factor]).filter(Boolean);
      return { text: "Perkiraan beban pikiran " + when + ": " + prediction.level + "."
        + (factors.length ? " Faktor yang tercatat: " + factors.join(", ") + "." : ""), href };
    }
    const plan = plans[0];
    if (!plan?.blocks.length) return { text: "Belum ada jadwal " + when + " yang tersimpan.", href };
    const blocks = plan.blocks.map(block => {
      const start = new Date(block.start);
      const end = new Date(block.end);
      const nextDay = dateKey(end) !== dateKey(start);
      return blockLabels[block.kind] + " " + timeLabel.format(start) + "–" + timeLabel.format(end) + (nextDay ? " WIB (esoknya)" : " WIB");
    });
    return { text: "Jadwal " + when + ":\n" + blocks.join("\n"), href };
  } catch {
    return { text: "Jadwal atau perkiraan belum bisa dibaca. Coba lagi sebentar.", href };
  }
}
