import { describe, expect, it } from "vitest";
import { isQuietAt, labelLogs, suggestQuietHourChanges, type BlockLog } from "../../src/jadwal/jam-sepi";

describe("jam sepi", () => {
  it("rentang dari pengemudi dipakai langsung", () => {
    expect(labelLogs([{ hour: 9, level: "banyak" }])).toEqual([{ hour: 9, level: "banyak" }]);
  });

  it("angka order → kuartil pribadi (25% teratas banyak, 25% terbawah sedikit)", () => {
    const logs: BlockLog[] = [2, 4, 6, 8, 10, 12, 14, 16].map((orders, i) => ({ hour: 6 + i, orders }));
    const lv = labelLogs(logs);
    expect(lv.find((x) => x.hour === 6)!.level).toBe("sedikit");
    expect(lv.find((x) => x.hour === 13)!.level).toBe("banyak");
    expect(lv.find((x) => x.hour === 9)!.level).toBe("sedang");
  });

  it("angka order terlalu sedikit (<4 catatan) → belum dilabeli (tidak menebak)", () => {
    expect(labelLogs([{ hour: 9, orders: 3 }, { hour: 10, orders: 5 }])).toEqual([]);
  });

  // 4 minggu catatan: 8 jam lain, 5 catatan per jam, kebanyakan "sedang" (Fisher + Bonferroni, tanpa "3 catatan / 2/3")
  const others: BlockLog[] = [7, 8, 9, 11, 12, 15, 16, 17].flatMap((hour) =>
    Array.from({ length: 5 }, (_, i) => ({ hour, level: (i === 0 && hour % 2 ? "banyak" : i === 1 && hour % 3 === 0 ? "sedikit" : "sedang") as BlockLog["level"] })),
  );

  it("mengusulkan HAPUS bila jam yang ditandai sepi ternyata ramai — beda bermakna dari jam lain", () => {
    const logs: BlockLog[] = [...others, ...Array.from({ length: 6 }, () => ({ hour: 14, level: "banyak" as const }))];
    const s = suggestQuietHourChanges([13, 14], logs);
    expect(s).toEqual([expect.objectContaining({ hour: 14, action: "hapus" })]);
    expect(s[0]!.reason).toBe("6 dari 6 catatan jam 14.00 ordermu banyak. Masih sepi?");
  });

  it("mengusulkan TAMBAH bila jam yang belum ditandai sepi — beda bermakna dari jam lain", () => {
    const logs: BlockLog[] = [...others, ...Array.from({ length: 6 }, () => ({ hour: 10, level: "sedikit" as const }))];
    expect(suggestQuietHourChanges([], logs)).toEqual([expect.objectContaining({ hour: 10, action: "tambah" })]);
  });

  it("cukup-tidaknya data ditentukan uji, bukan angka tetap: 3/3 sedikit (jam lain jarang sedikit) → bermakna; 2/2 → belum", () => {
    const three: BlockLog[] = [...others, ...Array.from({ length: 3 }, () => ({ hour: 10, level: "sedikit" as const }))];
    expect(suggestQuietHourChanges([], three)).toHaveLength(1);
    const two: BlockLog[] = [...others, ...Array.from({ length: 2 }, () => ({ hour: 10, level: "sedikit" as const }))];
    expect(suggestQuietHourChanges([], two)).toEqual([]);
  });

  it("bukti kurang (< 3 catatan) atau tidak konsisten → tidak mengusulkan apa-apa", () => {
    expect(suggestQuietHourChanges([14], [{ hour: 14, level: "banyak" }, { hour: 14, level: "banyak" }])).toEqual([]);
    expect(
      suggestQuietHourChanges([14], [
        { hour: 14, level: "banyak" },
        { hour: 14, level: "sedikit" },
        { hour: 14, level: "sedang" },
      ]),
    ).toEqual([]);
  });

  it("isQuietAt memakai jam lokal (desimal)", () => {
    expect(isQuietAt([13, 14], 14.5)).toBe(true);
    expect(isQuietAt([13, 14], 15)).toBe(false);
  });
});
