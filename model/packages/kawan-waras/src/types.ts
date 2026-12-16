/**
 * Kawan Waras — tipe bersama.
 *
 * Pembagian kerja:
 * - A (paket ini): batasan, cek krisis, penyamaran, definisi tool, orkestrasi, adaptor Gemini.
 * - C: mengimplementasikan `KawanWarasStore` (query Supabase ber-RLS milik SATU pengguna) & route Next.js.
 * - B: UI chat, kartu konfirmasi, riwayat chat di perangkat (hook `useKawanWaras`).
 */
import type { OrderLevel } from "@narik-waras/models";
import type { Trigger } from "@narik-waras/shared";

export type Indicator = "hijau" | "kuning" | "merah";

/** Pesan yang disimpan di perangkat & dikirim ke server (tanpa id pengguna). */
export interface ChatMessage {
  role: "user" | "model";
  text: string;
}

// ---------------------------------------------------------------------------
// Data yang dibaca tool (disediakan C; semua milik pengguna yang sedang login)
// ---------------------------------------------------------------------------

/** Jam lokal "HH:MM". */
export type Clock = string;
/** Tanggal lokal "YYYY-MM-DD". */
export type LocalDate = string;

export interface DaySummary {
  date: LocalDate;
  dayOff: boolean;
  shiftStart: Clock | null;
  shiftEnd: Clock | null;
  /** Jam narik bersih (dikurangi istirahat). */
  workedHours: number;
  breaks: Array<{ start: Clock; end: Clock; minutes: number }>;
  sleepHours: number | null;
  kss: number | null;
  mood: 1 | 2 | 3 | 4 | 5 | null;
  triggers: Trigger[];
  tenaga: Indicator | null;
  pikiran: Indicator | null;
}

export interface WeekSummary {
  from: LocalDate;
  to: LocalDate;
  workedHours: number;
  dailyLimitHours: number;
  daysWorked: number;
  daysOff: number;
  lastDayOff: LocalDate | null;
  consecutiveWorkDays: number;
  avgSleepHours: number | null;
  tenagaDays: Record<Indicator, number>;
  pikiranDays: Record<Indicator, number>;
}

export interface PlanView {
  date: LocalDate;
  blocks: Array<{ kind: "narik" | "istirahat" | "tidur"; start: Clock; end: Clock }>;
  /** Kalimat alasan dari `explainPlan` (models). */
  lines: string[];
}

export interface PikiranView {
  level: "rendah" | "sedang" | "tinggi";
  /** Kalimat dari `explainPrediction` (models). */
  text: string;
}

export interface QuietView {
  hours: number[];
  /** Usulan perubahan dari `suggestQuietHourChanges` (kalimat). */
  suggestions: string[];
}

// ---------------------------------------------------------------------------
// Aksi tulis (dijalankan HANYA setelah pengguna menekan Simpan di kartu konfirmasi)
// ---------------------------------------------------------------------------

export type WriteAction =
  | { type: "catat_narik"; date: LocalDate; start: Clock; end: Clock }
  | { type: "catat_istirahat"; date: LocalDate; start: Clock; end: Clock }
  | { type: "catat_order"; date: LocalDate; start: Clock; end: Clock; level: OrderLevel | null; count: number | null }
  | { type: "ubah_jam_sepi"; add: number[]; remove: number[] }
  | { type: "catat_libur"; date: LocalDate }
  | { type: "catat_suasana_hati"; date: LocalDate; mood: 1 | 2 | 3 | 4 | 5 | null; triggers: Trigger[] };

/** Kartu konfirmasi untuk B: tampilkan `title` + `lines`, tombol Simpan / Ubah / Batal. */
export interface PendingAction {
  action: WriteAction;
  title: string;
  lines: string[];
}

/** Arahkan ke fitur (tanpa konfirmasi; B membuka layar terkait). */
export type FeatureLink = "butuh_bantuan" | "atasi_2_menit" | "jeda_napas" | "tes_reaksi" | "jadwal" | "profil";

/** Diimplementasikan C. Semua query WAJIB dibatasi ke pengguna yang login (RLS). */
export interface KawanWarasStore {
  daySummary(date: LocalDate): Promise<DaySummary | null>;
  weekSummary(endDate: LocalDate): Promise<WeekSummary | null>;
  plan(date: LocalDate): Promise<PlanView | null>;
  pikiran(): Promise<PikiranView | null>;
  quietHours(): Promise<QuietView>;
  /** Menjalankan aksi yang sudah dikonfirmasi. Lempar Error bila gagal. */
  apply(action: WriteAction): Promise<void>;
}

// ---------------------------------------------------------------------------
// Antarmuka model bahasa (Gemini di produksi; palsu di unit test)
// ---------------------------------------------------------------------------

export interface ToolCall {
  id?: string;
  name: string;
  args: Record<string, unknown>;
}

export type Turn =
  | { role: "user"; text: string }
  /** `raw` = konten asli dari penyedia (mis. memuat thoughtSignature Gemini) — dikirim balik apa adanya. */
  | { role: "model"; text: string; calls: ToolCall[]; raw?: unknown }
  | { role: "tool"; results: Array<{ id?: string; name: string; response: Record<string, unknown> }> };

export interface ToolDeclaration {
  name: string;
  description: string;
  /** JSON Schema. */
  parameters: Record<string, unknown>;
}

export interface LlmClient {
  generate(req: { system: string; turns: Turn[]; tools: ToolDeclaration[] }): Promise<{ text: string; calls: ToolCall[]; raw?: unknown; model?: string }>;
}

/** Jawaban /api/chat untuk B. */
export interface ChatReply {
  reply: string;
  /** Ada kartu konfirmasi yang harus ditampilkan. */
  pending?: PendingAction;
  /** Buka fitur ini (tombol/tautan di bawah jawaban). */
  link?: FeatureLink;
  /** Kata krisis terdeteksi → tampilkan Butuh Bantuan penuh. */
  crisis?: boolean;
  /** Model tidak tersedia (kuota habis/gangguan) — tombol manual tetap berfungsi. */
  unavailable?: boolean;
  /** Dijawab dengan aturan lokal karena Gemini tidak tersedia → tampilkan label "Mode dasar". */
  basic?: boolean;
  /** Dijawab dari teks tim tanpa memanggil Gemini (hemat kuota). */
  local?: boolean;
  /** Untuk log server (bukan untuk ditampilkan): kode error penyedia, mis. "429", "429-harian", "429-menit". */
  reason?: string;
  /** Untuk log server: model yang akhirnya menjawab (berguna bila ada rantai cadangan). */
  model?: string;
  /** Untuk log server: jawaban model diganti penjaga keluaran karena pelanggaran ini. */
  guarded?: "diagnosis" | "obat" | "tambah_jam" | "klaim_segar";
}
