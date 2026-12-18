import "server-only";

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  error?: { status?: string };
};

export async function askGemini(question: string, instructions: string, maxOutputTokens: number) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = (process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite").replace(/^models\//, "");
  if (!apiKey) return null;

  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent",
      {
        method: "POST",
        headers: { "x-goog-api-key": apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instructions }] },
          contents: [{ role: "user", parts: [{ text: question }] }],
          generationConfig: { responseMimeType: "application/json", maxOutputTokens },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(10_000),
      },
    );
    const payload: GeminiResponse | null = await response.json().catch(() => null);
    if (!response.ok) {
      const status = payload?.error?.status;
      console.warn("Kawan Waras: Gemini request failed", response.status,
        typeof status === "string" && /^[A-Z_]{1,48}$/.test(status) ? status : "UNKNOWN");
      return null;
    }
    return payload?.candidates?.[0]?.content?.parts
      ?.filter(part => !part.thought).map(part => part.text ?? "").join("").trim() || null;
  } catch {
    console.warn("Kawan Waras: Gemini unavailable");
    return null;
  }
}

// The free tier is for generic app questions. Do not send unrecognized text or account records.
const appWords = new Set((
  "aku aplikasi apa apakah atur atas bantu bagaimana batas berapa beranda berangkat besok bisa buat boleh " +
  "cek cara dalam dan dari datang di dengan fitur ganti hari halo hai ini istirahat jadwal jam jawab " +
  "kalian kamu kapan kawan keluar kenapa ke kerja kondisi lakukan lega lihat mulai masuk mata minggu " +
  "narik notifikasi panduan pakai pengaturan perbarui perkiraan pikiran prediksi profil pulang rata " +
  "riwayat ringkasan saja saya selesai sebelum sesudah simpan tersedia tes tidur tolong total ubah " +
  "untuk waras waktu yang beban menggunakan durasi reaksi " +
  // Kata umum tambahan. Jangan tambah nama, tempat, angka, atau keluhan kesehatan.
  "kira bekerja per harus ya yaa yah dong sih nih kah kok gimana gmn bgmn brp kpn " +
  "sebaiknya seharusnya idealnya ideal maksimal minimal paling baik bagus aman cukup wajar lama sebentar " +
  "aja ngapain mengapa kenapa siapa mana dimana itu begitu begini tentang soal tips saran contoh jelaskan ceritakan " +
  "pagi siang sore malam selamat terima kasih makasih oke ok iya tidak nggak gak ga belum sudah udah " +
  "mau pengen ingin perlu kalau jika saat ketika setelah lalu terus supaya agar biar karena atau tapi juga lagi " +
  "ada jadi sama pada oleh seperti semua setiap tiap sehari seminggu harian mingguan jeda rehat " +
  "bikin membuat mengatur mengubah melihat memakai menjaga jaga hubungi keluarga indeks tenang napas " +
  "ojol pengemudi driver motor jalan order aplikasinya fiturnya fungsi fungsinya gunanya guna kegunaan"
).split(" "));

export function geminiAppQuestion(message: string) {
  const normalized = message.toLowerCase().replace(/[-,\s]+/g, " ").replace(/\s*([?.!])[?.!\s]*$/, "$1").trim();
  if (!/^[a-z]+(?: [a-z]+)*[?.!]?$/.test(normalized)) return null;
  const words = normalized.replace(/[?.!]$/, "").split(" ");
  return words.every(word => appWords.has(word)) ? normalized : null;
}
