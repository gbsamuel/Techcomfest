import { describe, expect, it } from "vitest";
import { CLOSING_LINES, COPING_STEPS, HELP_CONTACTS, KAWAN_WARAS_PERSONA, TRIGGERS, TRIGGER_LABEL, TRIGGER_RESPONSE } from "../src";

const all = () =>
  [
    ...Object.values(TRIGGER_RESPONSE),
    ...Object.values(COPING_STEPS).flatMap((ss) => ss.flatMap((s) => [s.title, s.body])),
    ...CLOSING_LINES,
    ...HELP_CONTACTS.map((c) => c.note),
  ].join("\n");

describe("konten B", () => {
  it("setiap pemicu punya label, respons, dan 3 langkah berbeda", () => {
    for (const t of TRIGGERS) {
      expect(TRIGGER_LABEL[t]).toBeTruthy();
      expect(TRIGGER_RESPONSE[t].length).toBeLessThanOrEqual(140);
      const ids = COPING_STEPS[t].map((s) => s.id);
      expect(new Set(ids).size).toBe(3);
    }
  });

  it("tanpa istilah klinis, obat, janji hasil, atau ajakan menambah jam", () => {
    expect(all()).not.toMatch(/depresi|gangguan|diagnos|terapi|obat|pasti tenang|dijamin|tambah jam|lembur|segar/i);
  });

  it("pemicu uang tidak berisi saran keuangan", () => {
    const money = [...COPING_STEPS.utang, ...COPING_STEPS.target_belum_tercapai].map((s) => s.body).join(" ");
    expect(money).not.toMatch(/pinjam|pinjol|cicil|investasi|hemat|tabung|bayar|rupiah|rp/i);
  });

  it("langkah cukup singkat untuk dibaca saat berhenti", () => {
    for (const ss of Object.values(COPING_STEPS)) for (const s of ss) expect(s.body.length).toBeLessThanOrEqual(160);
  });

  it("kontak bantuan memuat 112 & Healing119 (119 ext 8)", () => {
    expect(HELP_CONTACTS.find((c) => c.id === "darurat")?.phone).toBe("112");
    expect(HELP_CONTACTS.find((c) => c.id === "healing119")?.phoneLabel).toMatch(/119.*8/);
  });

  it("kalimat penutup memakai {besok} dan tanpa uang", () => {
    for (const l of CLOSING_LINES) {
      expect(l).toContain("{besok}");
      expect(l).not.toMatch(/rp|rupiah|pendapatan|cuan|duit/i);
    }
    expect(KAWAN_WARAS_PERSONA.suggestions.length).toBeGreaterThan(0);
  });
});
