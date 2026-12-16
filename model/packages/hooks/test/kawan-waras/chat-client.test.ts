import { describe, expect, it } from "vitest";
import { cancelChat, confirmChat, sendChat, type ChatEntry } from "../../src/kawan-waras/chat-client";

function fakeFetch(handler: (url: string, body: any) => { status?: number; json: unknown }) {
  const calls: Array<{ url: string; body: any }> = [];
  const f = (async (url: unknown, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body));
    calls.push({ url: String(url), body });
    const r = handler(String(url), body);
    return new Response(JSON.stringify(r.json), { status: r.status ?? 200 });
  }) as typeof fetch;
  return { f, calls };
}

describe("sendChat", () => {
  it("kata krisis → dijawab lokal, TIDAK ada yang dikirim ke server", async () => {
    const { f, calls } = fakeFetch(() => ({ json: { reply: "x" } }));
    const h = await sendChat([], "rasanya pengen mati aja", { fetch: f });
    expect(calls).toHaveLength(0);
    expect(h[1]).toMatchObject({ role: "model", crisis: true, link: "butuh_bantuan" });
  });

  it("hanya {role, text} yang dikirim; kartu & tautan tidak ikut", async () => {
    const prev: ChatEntry[] = [
      { role: "user", text: "tadi istirahat 12-12.45", at: 1 },
      { role: "model", text: "Cek dulu", at: 2, pending: { action: { type: "catat_libur", date: "2026-12-11" }, title: "t", lines: [], status: "batal" } },
    ];
    const { f, calls } = fakeFetch(() => ({ json: { reply: "Oke", link: "jadwal" } }));
    const h = await sendChat(prev, "jadwal besok?", { fetch: f });
    expect(calls[0]!.body).toEqual({
      messages: [
        { role: "user", text: "tadi istirahat 12-12.45" },
        { role: "model", text: "Cek dulu" },
        { role: "user", text: "jadwal besok?" },
      ],
    });
    expect(h.at(-1)).toMatchObject({ text: "Oke", link: "jadwal" });
  });

  it("server mati → pesan jelas, riwayat tetap", async () => {
    const f = (async () => {
      throw new Error("offline");
    }) as typeof fetch;
    const h = await sendChat([], "halo", { fetch: f });
    expect(h).toHaveLength(2);
    expect(h[1]!.unavailable).toBe(true);
  });
});

describe("kartu konfirmasi", () => {
  const card: ChatEntry[] = [
    { role: "user", text: "kemarin libur", at: 1 },
    { role: "model", text: "Cek dulu", at: 2, pending: { action: { type: "catat_libur", date: "2026-12-10" }, title: "Tandai libur", lines: [], status: "menunggu" } },
  ];

  it("Simpan → kirim aksi ke /confirm → status tersimpan; tidak bisa disimpan dua kali", async () => {
    const { f, calls } = fakeFetch(() => ({ json: { ok: true } }));
    const h = await confirmChat(card, 1, { fetch: f });
    expect(calls[0]).toEqual({ url: "/api/chat/confirm", body: { action: { type: "catat_libur", date: "2026-12-10" } } });
    expect(h[1]!.pending!.status).toBe("tersimpan");
    await confirmChat(h, 1, { fetch: f });
    expect(calls).toHaveLength(1);
  });

  it("server menolak → status gagal; Batal → status batal", async () => {
    const { f } = fakeFetch(() => ({ status: 400, json: { ok: false } }));
    expect((await confirmChat(card, 1, { fetch: f }))[1]!.pending!.status).toBe("gagal");
    expect(cancelChat(card, 1)[1]!.pending!.status).toBe("batal");
  });
});
