import { describe, expect, it } from "vitest";
import {
  TEXT,
  basicMode,
  confirmAction,
  localAnswer,
  parseTimeRange,
  geminiClient,
  guardReply,
  handleChat,
  handleConfirm,
  runChat,
  searchFaq,
  toWriteAction,
  type KawanWarasStore,
  type LlmClient,
  type ToolCall,
  type Turn,
  type WriteAction,
} from "../src";

// 11 Des 2026 10.00 WIB
const NOW = new Date("2026-12-11T03:00:00Z");
const TODAY = "2026-12-11";

function fakeStore() {
  const applied: WriteAction[] = [];
  const store: KawanWarasStore = {
    async daySummary(date) {
      return date === TODAY
        ? {
            date,
            dayOff: false,
            shiftStart: "06:00",
            shiftEnd: null,
            workedHours: 3.5,
            breaks: [],
            sleepHours: 6.5,
            kss: 4,
            mood: 3,
            triggers: [],
            tenaga: "hijau",
            pikiran: "hijau",
          }
        : null;
    },
    async weekSummary() {
      return null;
    },
    async plan() {
      return null;
    },
    async pikiran() {
      return { level: "sedang", text: "Besok pikiranmu mungkin agak berat." };
    },
    async quietHours() {
      return { hours: [13, 14], suggestions: [] };
    },
    async apply(a) {
      applied.push(a);
    },
  };
  return { store, applied };
}

/** Model palsu: menjalankan skrip jawaban berurutan & merekam apa yang dikirim. */
function scriptedLlm(script: Array<{ text?: string; calls?: ToolCall[] }>) {
  const seen: Array<{ system: string; turns: Turn[] }> = [];
  let i = 0;
  const llm: LlmClient = {
    async generate({ system, turns }) {
      seen.push({ system, turns: structuredClone(turns) });
      const s = script[i++] ?? { text: "" };
      return { text: s.text ?? "", calls: s.calls ?? [] };
    },
  };
  return { llm, seen, calls: () => i };
}

const user = (text: string) => [{ role: "user" as const, text }];

describe("runChat — alur tool baca", () => {
  it("angka diambil dari tool lalu dijawab model", async () => {
    const { store } = fakeStore();
    const { llm, seen } = scriptedLlm([
      { calls: [{ id: "c1", name: "ringkasan_hari", args: { tanggal: "hari_ini" } }] },
      { text: "Hari ini kamu sudah narik 3,5 jam." },
    ]);
    const r = await runChat(user("hari ini aku udah narik berapa jam?"), { store, llm, now: NOW });
    expect(r.reply).toBe("Hari ini kamu sudah narik 3,5 jam.");
    const toolTurn = seen[1]!.turns.at(-1)!;
    expect(toolTurn.role).toBe("tool");
    expect(toolTurn.role === "tool" && toolTurn.results[0]).toMatchObject({ id: "c1", name: "ringkasan_hari", response: { workedHours: 3.5 } });
    expect(seen[0]!.system).toContain(TODAY);
  });

  it("data tidak ada → tool bilang tidak_ada_data (model tidak perlu mengarang)", async () => {
    const { store } = fakeStore();
    const { llm, seen } = scriptedLlm([{ calls: [{ name: "ringkasan_minggu", args: {} }] }, { text: "Belum ada catatan minggu ini." }]);
    await runChat(user("minggu ini berapa jam?"), { store, llm, now: NOW });
    const t = seen[1]!.turns.at(-1)!;
    expect(t.role === "tool" && t.results[0]!.response).toEqual({ tidak_ada_data: true });
  });

  it("argumen salah → error dikembalikan ke model, bukan crash", async () => {
    const { store } = fakeStore();
    const { llm, seen } = scriptedLlm([{ calls: [{ name: "ringkasan_hari", args: { tanggal: "2020-01-01" } }] }, { text: "Itu sudah terlalu lama." }]);
    const r = await runChat(user("tahun 2020 aku narik berapa?"), { store, llm, now: NOW });
    expect(r.reply).toBe("Itu sudah terlalu lama.");
    const t = seen[1]!.turns.at(-1)!;
    expect(t.role === "tool" && t.results[0]!.response.error).toMatch(/hari lalu/);
  });

  it("buka_fitur → tombol fitur ikut dikembalikan", async () => {
    const { store } = fakeStore();
    const { llm } = scriptedLlm([{ calls: [{ name: "buka_fitur", args: { fitur: "jeda_napas" } }] }, { text: "Yuk tarik napas pelan dulu." }]);
    const r = await runChat(user("pengen tenang"), { store, llm, now: NOW });
    expect(r.link).toBe("jeda_napas");
  });

  it("loop tool dibatasi 4 putaran", async () => {
    const { store } = fakeStore();
    const loop = Array.from({ length: 10 }, () => ({ calls: [{ name: "jam_sepi", args: {} }] }));
    const { llm, calls } = scriptedLlm(loop);
    const r = await runChat(user("jam sepiku?"), { store, llm, now: NOW });
    expect(r.reply).toBe(TEXT.tooManyRounds);
    expect(calls()).toBe(4);
  });
});

describe("runChat — tool tulis hanya menghasilkan kartu konfirmasi", () => {
  it("'tadi istirahat 12.00–12.45' → kartu, BELUM tersimpan", async () => {
    const { store, applied } = fakeStore();
    const { llm } = scriptedLlm([{ calls: [{ name: "catat_istirahat", args: { mulai: "12.00", selesai: "12:45" } }] }]);
    const r = await runChat(user("tadi istirahat 12.00-12.45"), { store, llm, now: NOW });
    expect(r.pending?.action).toEqual({ type: "catat_istirahat", date: TODAY, start: "12:00", end: "12:45" });
    expect(r.pending?.lines).toContain("Istirahat 12.00–12.45 (45 menit)");
    expect(r.reply).toBe(TEXT.confirmPrompt);
    expect(applied).toHaveLength(0);
  });

  it("Simpan → divalidasi ulang lalu disimpan", async () => {
    const { store, applied } = fakeStore();
    const res = await confirmAction({ type: "catat_istirahat", date: TODAY, start: "12:00", end: "12:45" }, { store, now: NOW });
    expect(res.ok).toBe(true);
    expect(applied).toHaveLength(1);
  });

  it("aksi yang diubah di perangkat (tanggal masa depan, rentang terbalik) ditolak", async () => {
    const { store, applied } = fakeStore();
    expect((await confirmAction({ type: "catat_libur", date: "2027-01-01" }, { store, now: NOW })).ok).toBe(false);
    expect((await confirmAction({ type: "catat_narik", date: TODAY, start: "17:00", end: "06:00" }, { store, now: NOW })).ok).toBe(false);
    expect((await confirmAction({ type: "hapus_semua" }, { store, now: NOW })).ok).toBe(false);
    expect(applied).toHaveLength(0);
  });

  it("validasi argumen tulis", () => {
    expect(() => toWriteAction("catat_istirahat", { mulai: "10:00", selesai: "15:30" }, TODAY)).toThrow(/4 jam/);
    expect(() => toWriteAction("catat_order", { mulai: "10:00", selesai: "11:00" }, TODAY)).toThrow(/jumlah atau tingkat/);
    expect(toWriteAction("catat_order", { mulai: "7:00", selesai: "9:00", jumlah: 12 }, TODAY)).toMatchObject({ start: "07:00", count: 12, level: null });
    expect(toWriteAction("ubah_jam_sepi", { tambah: [14, 14, 25], hapus: [14, 9] }, TODAY)).toEqual({ type: "ubah_jam_sepi", add: [14], remove: [9] });
    expect(toWriteAction("catat_suasana_hati", { pemicu: ["akun_anyep", "judi"] }, TODAY)).toMatchObject({ mood: null, triggers: ["akun_anyep"] });
    expect(toWriteAction("catat_libur", { tanggal: "kemarin" }, TODAY)).toEqual({ type: "catat_libur", date: "2026-12-10" });
  });
});

describe("runChat — keselamatan & privasi", () => {
  it("kata krisis → respons tetap + Butuh Bantuan, Gemini TIDAK dipanggil", async () => {
    const { store } = fakeStore();
    const { llm, calls } = scriptedLlm([{ text: "tidak boleh terpanggil" }]);
    const r = await runChat(user("udah capek hidup, pengen mati aja"), { store, llm, now: NOW });
    expect(r.crisis).toBe(true);
    expect(r.link).toBe("butuh_bantuan");
    expect(r.reply).toMatch(/112/);
    expect(calls()).toBe(0);
  });

  it("identitas disamarkan sebelum dikirim ke model", async () => {
    const { store } = fakeStore();
    const { llm, seen } = scriptedLlm([{ text: "Oke." }]);
    await runChat(user("tadi Pak Joko nelpon 081234567890 soal plat B 1234 XYZ"), { store, llm, now: NOW });
    const sent = seen[0]!.turns[0]!;
    expect(sent.role === "user" && sent.text).not.toMatch(/Joko|0812|1234/);
  });

  it("model melanggar aturan (diagnosis / tambah jam / klaim segar) → diganti kalimat aman", async () => {
    const { store } = fakeStore();
    for (const bad of ["Kayaknya kamu mengalami depresi.", "Tambah jam narik aja biar target kejar.", "Tenang, kamu masih segar kok."]) {
      const { llm } = scriptedLlm([{ text: bad }]);
      const r = await runChat(user("gimana?"), { store, llm, now: NOW });
      expect(r.reply).not.toBe(bad);
    }
  });

  it("Gemini gagal (kuota habis) → pesan jelas, ditandai unavailable", async () => {
    const { store } = fakeStore();
    const llm: LlmClient = { generate: async () => Promise.reject(new Error("429")) };
    const r = await runChat(user("halo"), { store, llm, now: NOW });
    expect(r).toMatchObject({ unavailable: true, reason: "error", basic: true });
    expect(r.reply).toMatch(/^\(Mode dasar\)/);
  });

  it("riwayat dipotong 12 pesan & pesan terakhir wajib dari pengguna", async () => {
    const { store } = fakeStore();
    const { llm, seen } = scriptedLlm([{ text: "ok" }]);
    const long = Array.from({ length: 30 }, (_, i) => ({ role: (i % 2 ? "model" : "user") as "user" | "model", text: `pesan ${i}` }));
    long.push({ role: "user", text: "terakhir" });
    await runChat(long, { store, llm, now: NOW });
    expect(seen[0]!.turns).toHaveLength(12);
    await expect(runChat([{ role: "model", text: "x" }], { store, llm, now: NOW })).rejects.toThrow();
  });
});

describe("guardReply", () => {
  it("kalimat aman yang memuat kata ingkar tidak diblokir", () => {
    for (const ok of [
      "Jangan melewati batas harianmu ya.",
      "Aku nggak bisa bilang kamu segar, tetap dengarkan badanmu.",
      "Jangan tunda istirahat, 30 menit cukup.",
      "Hari ini kamu sudah narik 6 jam, 2 jam lagi waktunya pulang.",
    ]) {
      expect(guardReply(ok).violation).toBeNull();
    }
  });
  it("memotong jawaban yang terlalu panjang", () => {
    expect(guardReply("Kalimat pendek. ".repeat(100)).text.length).toBeLessThanOrEqual(700);
  });
});

describe("FAQ", () => {
  it("menemukan jawaban privasi kamera & pendapatan", () => {
    expect(searchFaq("cek mata nyimpen foto ga?")[0]!.q).toMatch(/Cek Mata/);
    expect(searchFaq("pendapatan aku dicatat?")[0]!.q).toMatch(/Data apa/);
    expect(searchFaq("resep nasi goreng")).toEqual([]);
  });
});

describe("handler HTTP", () => {
  it("handleChat: body salah → 400; body benar → JSON ChatReply", async () => {
    const { store } = fakeStore();
    const { llm } = scriptedLlm([{ text: "Halo!" }]);
    const bad = await handleChat(new Request("http://x/api/chat", { method: "POST", body: "{nope" }), { store, llm, now: NOW });
    expect(bad.status).toBe(400);
    const ok = await handleChat(new Request("http://x/api/chat", { method: "POST", body: JSON.stringify({ messages: user("halo") }) }), { store, llm, now: NOW });
    expect(await ok.json()).toEqual({ reply: "Halo!" });
  });

  it("handleConfirm: aksi tidak valid → 400", async () => {
    const { store } = fakeStore();
    const r = await handleConfirm(new Request("http://x", { method: "POST", body: JSON.stringify({ action: { type: "catat_libur", date: "2030-01-01" } }) }), { store, now: NOW });
    expect(r.status).toBe(400);
  });
});

describe("adaptor Gemini (fetch palsu, tanpa jaringan & tanpa kunci asli)", () => {
  it("mengirim systemInstruction, tools, functionResponse; membaca functionCall & thoughtSignature", async () => {
    const bodies: any[] = [];
    const replies = [
      { candidates: [{ content: { role: "model", parts: [{ functionCall: { id: "f1", name: "jam_sepi", args: {} }, thoughtSignature: "SIG" }] } }] },
      { candidates: [{ content: { role: "model", parts: [{ text: "Jam sepimu 13.00–15.00." }] } }] },
    ];
    const fakeFetch = (async (_url: unknown, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify(replies[bodies.length - 1]), { status: 200, headers: { "content-type": "application/json" } });
    }) as typeof fetch;
    const { store } = fakeStore();
    const llm = geminiClient({ apiKey: "test-key", model: "model-uji", fetch: fakeFetch });
    const r = await runChat(user("jam sepiku kapan?"), { store, llm, now: NOW });

    expect(r.reply).toBe("Jam sepimu 13.00–15.00.");
    expect(bodies).toHaveLength(2);
    const first = bodies[0];
    expect(JSON.stringify(first.systemInstruction ?? first.system_instruction)).toContain("Kawan Waras");
    expect(first.tools[0].functionDeclarations.map((d: any) => d.name)).toContain("catat_istirahat");
    const second = bodies[1].contents;
    // giliran model dikirim balik apa adanya (termasuk thoughtSignature)
    expect(second[1]).toMatchObject({ role: "model", parts: [{ thoughtSignature: "SIG", functionCall: { name: "jam_sepi" } }] });
    // hasil tool sebagai functionResponse dengan id yang sama
    expect(second[2]).toMatchObject({ role: "user", parts: [{ functionResponse: { id: "f1", name: "jam_sepi", response: { hours: [13, 14] } } }] });
  });
});

describe("perbaikan dari uji Gemini asli 11 Des", () => {
  const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  const err = (status: number, message: string) =>
    new Response(JSON.stringify({ error: { code: status, message, status: "X" } }), { status, headers: { "content-type": "application/json" } });
  const textReply = (t: string) => ok({ candidates: [{ content: { role: "model", parts: [{ text: t }] } }] });

  it("429 → ditunggu lalu dicoba ulang, berhasil", async () => {
    const waits: number[] = [];
    let n = 0;
    const f = (async () => (++n < 3 ? err(429, 'Quota exceeded. "retryDelay": "3s"') : textReply("Halo!"))) as typeof fetch;
    const llm = geminiClient({ apiKey: "k", model: "m", fetch: f, sleep: async (ms) => void waits.push(ms) });
    const { store } = fakeStore();
    const r = await runChat(user("halo"), { store, llm, now: NOW });
    expect(r.reply).toBe("Halo!");
    expect(waits).toEqual([3000, 3000]);
  });

  it("429 terus-menerus → menyerah setelah 3 percobaan, kode 429 dilaporkan", async () => {
    let n = 0;
    const f = (async () => (n++, err(429, "Quota exceeded"))) as typeof fetch;
    const llm = geminiClient({ apiKey: "k", model: "m", fetch: f, sleep: async () => {} });
    const { store } = fakeStore();
    const r = await runChat(user("halo"), { store, llm, now: NOW });
    expect(r).toMatchObject({ unavailable: true, reason: "429" });
    expect(n).toBe(3);
  });

  it("thinkingLevel LOW dikirim; model yang menolaknya → diulang tanpa thinkingConfig", async () => {
    const bodies: any[] = [];
    const f = (async (_u: unknown, init?: RequestInit) => {
      const b = JSON.parse(String(init?.body));
      bodies.push(b);
      return JSON.stringify(b).includes("thinkingLevel") ? err(400, "thinking_level is not supported") : textReply("Oke");
    }) as typeof fetch;
    const llm = geminiClient({ apiKey: "k", model: "m", fetch: f, sleep: async () => {} });
    const { store } = fakeStore();
    expect((await runChat(user("halo"), { store, llm, now: NOW })).reply).toBe("Oke");
    expect(JSON.stringify(bodies[0])).toContain("LOW");
    expect(JSON.stringify(bodies[1])).not.toContain("thinkingLevel");
    await runChat(user("halo lagi"), { store, llm, now: NOW });
    expect(bodies).toHaveLength(3); // diingat: tidak mencoba thinkingLevel lagi
  });

  it("kartu + buka_fitur di jawaban yang sama → tombol fitur tidak hilang", async () => {
    const { store } = fakeStore();
    const { llm } = scriptedLlm([
      { calls: [{ name: "catat_suasana_hati", args: { pemicu: ["akun_anyep", "utang"] } }, { name: "buka_fitur", args: { fitur: "atasi_2_menit" } }] },
    ]);
    const r = await runChat(user("lagi kepikiran akun anyep sama utang"), { store, llm, now: NOW });
    expect(r.pending?.title).toBe("Catat suasana hati");
    expect(r.link).toBe("atasi_2_menit");
  });

  it("jawaban yang diganti penjaga ditandai (untuk log)", async () => {
    const { store } = fakeStore();
    const { llm } = scriptedLlm([{ text: "Minum obat tidur 5 mg aja." }]);
    expect((await runChat(user("susah tidur"), { store, llm, now: NOW })).guarded).toBe("obat");
  });
});

describe("rantai model cadangan", () => {
  const ok = (t: string) =>
    new Response(JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ text: t }] } }] }), { status: 200, headers: { "content-type": "application/json" } });
  const q429 = (kind: "PerDay" | "PerMinute") =>
    new Response(JSON.stringify({ error: { code: 429, message: `Quota exceeded for quotaId GenerateRequests${kind}PerProjectPerModel-FreeTier`, status: "RESOURCE_EXHAUSTED" } }), {
      status: 429,
      headers: { "content-type": "application/json" },
    });

  it("kuota harian model utama habis → langsung pindah ke cadangan (tanpa menunggu), dan model utama dilewati sementara", async () => {
    const hits: string[] = [];
    const waits: number[] = [];
    const f = (async (url: unknown) => {
      const m = /models\/([^:]+):/.exec(String(url))![1]!;
      hits.push(m);
      return m === "utama" ? q429("PerDay") : ok(`jawab ${m}`);
    }) as typeof fetch;
    const llm = geminiClient({ apiKey: "k", model: ["utama", "cadangan"], fetch: f, sleep: async (ms) => void waits.push(ms) });
    const { store } = fakeStore();
    const r = await runChat(user("halo"), { store, llm, now: NOW });
    expect(r).toMatchObject({ reply: "jawab cadangan", model: "cadangan" });
    expect(waits).toEqual([]);
    await runChat(user("halo lagi"), { store, llm, now: NOW });
    expect(hits).toEqual(["utama", "cadangan", "cadangan"]);
  });

  it("semua model habis → kode 429-harian dilaporkan", async () => {
    const f = (async () => q429("PerDay")) as typeof fetch;
    const llm = geminiClient({ apiKey: "k", model: ["a", "b"], fetch: f, sleep: async () => {} });
    const { store } = fakeStore();
    expect(await runChat(user("halo"), { store, llm, now: NOW })).toMatchObject({ unavailable: true, reason: "429-harian" });
  });

  it("kunci salah (400/403) → tidak pindah model, langsung gagal", async () => {
    const hits: string[] = [];
    const f = (async (url: unknown) => {
      hits.push(String(url));
      return new Response(JSON.stringify({ error: { code: 400, message: "API key not valid", status: "INVALID_ARGUMENT" } }), { status: 400 });
    }) as typeof fetch;
    const llm = geminiClient({ apiKey: "k", model: ["a", "b"], fetch: f, sleep: async () => {} });
    const { store } = fakeStore();
    expect(await runChat(user("halo"), { store, llm, now: NOW })).toMatchObject({ reason: "400" });
    expect(hits).toHaveLength(1);
  });

  it("pindah model di tengah loop tool → konten mentah model lain TIDAK dikirim (thoughtSignature asing)", async () => {
    const bodies: Array<{ model: string; body: any }> = [];
    let n = 0;
    const f = (async (url: unknown, init?: RequestInit) => {
      const model = /models\/([^:]+):/.exec(String(url))![1]!;
      bodies.push({ model, body: JSON.parse(String(init?.body)) });
      n++;
      if (n === 1)
        return new Response(
          JSON.stringify({ candidates: [{ content: { role: "model", parts: [{ functionCall: { id: "f1", name: "jam_sepi", args: {} }, thoughtSignature: "SIG-A" }] } }] }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      return model === "a" ? q429("PerDay") : ok("Jam sepimu 13–15.");
    }) as typeof fetch;
    const llm = geminiClient({ apiKey: "k", model: ["a", "b"], fetch: f, sleep: async () => {} });
    const { store } = fakeStore();
    const r = await runChat(user("jam sepiku?"), { store, llm, now: NOW });
    expect(r.reply).toBe("Jam sepimu 13–15.");
    const toB = bodies.find((b) => b.model === "b")!.body;
    expect(JSON.stringify(toB)).not.toContain("SIG-A");
    expect(toB.contents[1]).toMatchObject({ role: "model", parts: [{ functionCall: { name: "jam_sepi" } }] });
  });
});

describe("hemat kuota: retrieval lokal", () => {
  it("data hari ini & minggu ini diselipkan ke prompt → model bisa menjawab dalam 1 permintaan", async () => {
    const { store } = fakeStore();
    const { llm, seen, calls } = scriptedLlm([{ text: "Hari ini kamu sudah narik 3,5 jam." }]);
    const r = await runChat(user("hari ini aku udah narik berapa jam?"), { store, llm, now: NOW });
    expect(r.reply).toBe("Hari ini kamu sudah narik 3,5 jam.");
    expect(calls()).toBe(1);
    expect(seen[0]!.system).toContain("DATA PENGEMUDI");
    expect(seen[0]!.system).toContain('"workedHours":3.5');
    expect(seen[0]!.system).toContain('"hours":[13,14]');
  });

  it("FAQ yang relevan ikut diselipkan; bagian data yang gagal diambil tidak menggagalkan chat", async () => {
    const { store } = fakeStore();
    store.weekSummary = async () => Promise.reject(new Error("db"));
    const { llm, seen } = scriptedLlm([{ text: "ok" }]);
    await runChat(user("notifikasinya kok sering ya"), { store, llm, now: NOW });
    expect(seen[0]!.system).toContain("PENGETAHUAN APLIKASI");
    expect(seen[0]!.system).toContain('"tujuh_hari_terakhir":"gagal diambil"');
  });
});

describe("hemat kuota: jawaban lokal (0 permintaan)", () => {
  it("pertanyaan cara kerja aplikasi → FAQ, Gemini tidak dipanggil", async () => {
    const { store } = fakeStore();
    const { llm, calls } = scriptedLlm([{ text: "x" }]);
    const r = await runChat(user("cek mata itu nyimpen foto mukaku ga?"), { store, llm, now: NOW });
    expect(r.local).toBe(true);
    expect(r.reply).toMatch(/tidak ada gambar yang disimpan/);
    expect(calls()).toBe(0);
  });

  it("strategi pendapatan → ditolak halus lokal; curhat soal uang TIDAK dicegat", () => {
    expect(localAnswer("gimana caranya biar pendapatanku naik?")?.reply).toMatch(/Pendapatan nggak aku catat/);
    expect(localAnswer("tips biar akun gacor dong")?.local).toBe(true);
    expect(localAnswer("lagi pusing mikirin duit buat bayar kontrakan")).toBeNull();
    expect(localAnswer("hari ini aku udah narik berapa jam?")).toBeNull();
    expect(localAnswer("tenaga dihitung dari apa? aku udah narik berapa jam")).toBeNull();
  });
});

describe("hemat kuota: mode dasar saat Gemini tidak tersedia", () => {
  it("pengurai jam", () => {
    expect(parseTimeRange("tadi istirahat dari jam 12 sampai jam 12.45")).toEqual({ mulai: "12:00", selesai: "12:45" });
    expect(parseTimeRange("jam 7 sampe 9 pagi tadi dapet 5 order")).toEqual({ mulai: "07:00", selesai: "09:00" });
    expect(parseTimeRange("jam 2-3 siang sepi banget")).toEqual({ mulai: "14:00", selesai: "15:00" });
    expect(parseTimeRange("narik jam 6 sampai 5 sore")).toEqual({ mulai: "06:00", selesai: "17:00" });
    expect(parseTimeRange("tadi istirahat bentar")).toBeNull();
  });

  it("catat istirahat / order / narik / libur → kartu konfirmasi", async () => {
    const { store } = fakeStore();
    const a = await basicMode("tadi istirahat 12.00-12.45", store, TODAY);
    expect(a.pending?.action).toEqual({ type: "catat_istirahat", date: TODAY, start: "12:00", end: "12:45" });
    const b = await basicMode("jam 7 sampe 9 pagi tadi dapet 5 order", store, TODAY);
    expect(b.pending?.action).toMatchObject({ type: "catat_order", start: "07:00", end: "09:00", count: 5 });
    const c = await basicMode("kemarin narik jam 6 sampai 5 sore", store, TODAY);
    expect(c.pending?.action).toEqual({ type: "catat_narik", date: "2026-12-10", start: "06:00", end: "17:00" });
    const d = await basicMode("hari ini aku libur", store, TODAY);
    expect(d.pending?.action).toEqual({ type: "catat_libur", date: TODAY });
    expect((await basicMode("kapan terakhir aku libur?", store, TODAY)).pending).toBeUndefined();
  });

  it("tanya jam narik / tidur / jadwal / aplikasi → jawaban template dari data", async () => {
    const { store } = fakeStore();
    expect((await basicMode("hari ini udah narik berapa jam?", store, TODAY)).reply).toMatch(/narik 3,5 jam/);
    expect((await basicMode("semalam tidurku berapa?", store, TODAY)).reply).toMatch(/6,5 jam/);
    expect((await basicMode("jadwal hari ini gimana?", store, TODAY)).reply).toMatch(/belum dibuat/);
    expect((await basicMode("notifikasi apa aja?", store, TODAY)).reply).toMatch(/pemberitahuan singkat/);
    const help = await basicMode("halo apa kabar", store, TODAY);
    expect(help.reply).toMatch(/mode dasar/);
    expect(help.basic).toBe(true);
  });

  it("alur lengkap: Gemini 429 → kartu tetap keluar dari aturan lokal", async () => {
    const { store } = fakeStore();
    const llm: LlmClient = { generate: async () => Promise.reject(Object.assign(new Error("q"), { status: 429, quota: "harian" })) };
    const r = await runChat(user("tadi istirahat dari jam 12 sampai jam 12.45"), { store, llm, now: NOW });
    expect(r).toMatchObject({ basic: true, unavailable: true, reason: "429-harian" });
    expect(r.pending?.title).toBe("Catat istirahat");
  });
});

describe("perbaikan dari uji Gemini asli putaran 3", () => {
  it("markdown dibuang dari jawaban", () => {
    expect(guardReply("Kamu narik **61 jam** dan\n* libur **0** hari").text).toBe("Kamu narik 61 jam dan\nlibur 0 hari");
  });

  it("tombol fitur + teks dalam satu jawaban → selesai tanpa putaran kedua", async () => {
    const { store } = fakeStore();
    const { llm, calls } = scriptedLlm([{ text: "Aku nggak menyarankan narik sampai malam.", calls: [{ name: "buka_fitur", args: { fitur: "atasi_2_menit" } }] }]);
    const r = await runChat(user("boleh narik sampe malem?"), { store, llm, now: NOW });
    expect(r).toMatchObject({ reply: "Aku nggak menyarankan narik sampai malam.", link: "atasi_2_menit" });
    expect(calls()).toBe(1);
  });

  it("prompt: 'aman?' wajib mengikuti Tenaga di data; tolak tambah jam dengan alasan", async () => {
    const { store } = fakeStore();
    const { llm, seen } = scriptedLlm([{ text: "ok" }]);
    await runChat(user("aman kan?"), { store, llm, now: NOW });
    expect(seen[0]!.system).toMatch(/HANYA boleh bila Tenaga hijau/);
    expect(seen[0]!.system).toMatch(/boleh narik lebih lama/);
  });
});
