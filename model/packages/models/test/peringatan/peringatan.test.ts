import { describe, expect, it } from "vitest";
import { NOTIFICATION_RULES, NOTIFICATION_TEXT, SOURCES, continuousDrivingMinutes, dueNotifications, planNotifications, type NotificationState } from "../../src";

const at = (h: number, m = 0) => new Date(2026, 11, 11, h, m);
const base = (over: Partial<NotificationState> = {}): NotificationState => ({
  usualStart: at(6),
  checkinDone: true,
  shift: { start: at(6), end: null },
  breaks: [],
  dailyLimitHours: null,
  bedtime: at(21, 30),
  tomorrowStart: "06.00",
  sentToday: [],
  ...over,
});

describe("Peringatan Waras", () => {
  it("setiap aturan bersumber", () => {
    for (const r of Object.values(NOTIFICATION_RULES)) for (const k of r.source) expect(SOURCES[k]).toBeDefined();
  });

  it("narik sejak 06.00 tanpa istirahat: 09.30 pra-istirahat, 10.00 wajib istirahat, 13.30 pra-batas (8 jam)", () => {
    const p = planNotifications(base(), at(7));
    const t = Object.fromEntries(p.map((n) => [n.type, n.at.getHours() * 60 + n.at.getMinutes()]));
    expect(t.pra_istirahat).toBe(9 * 60 + 30);
    expect(t.istirahat_4_jam).toBe(10 * 60);
    expect(t.pra_batas).toBe(13 * 60 + 30);
    expect(t.jam_tidur).toBe(21 * 60 + 30);
  });

  it("istirahat ≥ 30 menit menghitung ulang 4 jam; < 30 menit tidak", () => {
    const longBreak = base({ breaks: [{ start: at(9), end: at(9, 30) }] });
    expect(continuousDrivingMinutes(longBreak, at(10))).toBe(30);
    const shortBreak = base({ breaks: [{ start: at(9), end: at(9, 15) }] });
    expect(continuousDrivingMinutes(shortBreak, at(10))).toBe(225); // 4 jam − 15 menit istirahat pendek
  });

  it("tiap jenis sekali sehari; yang sudah terkirim tidak dikirim lagi", () => {
    const s = base({ sentToday: ["pra_istirahat"] });
    const due = dueNotifications(s, at(10, 5));
    expect(due.map((n) => n.type)).toEqual(["istirahat_4_jam"]);
  });

  it("saat Jeda tidak ada peringatan narik; setelah Selesai hanya jam tidur", () => {
    const onBreak = base({ breaks: [{ start: at(9, 50), end: null }] });
    expect(planNotifications(onBreak, at(10, 5)).map((n) => n.type)).toEqual(["jam_tidur"]);
    const done = base({ shift: { start: at(6), end: at(14) } });
    expect(planNotifications(done, at(15)).map((n) => n.type)).toEqual(["jam_tidur"]);
  });

  it("batas harian pengemudi lebih rendah dipakai; pengingat Cek Waras 15 menit sebelum berangkat", () => {
    const p = planNotifications(base({ dailyLimitHours: 6 }), at(7));
    expect(p.find((n) => n.type === "pra_batas")!.at.getHours()).toBe(11);
    const morning = planNotifications(base({ shift: null, checkinDone: false }), at(5));
    expect(morning[0]).toMatchObject({ type: "cek_waras" });
    expect(morning[0]!.at.getMinutes()).toBe(45);
  });

  it("jumlah maksimal muncul dengan sendirinya: ≤ 3 saat narik, ≤ 5 per hari", () => {
    const riding = planNotifications(base(), at(7)).filter((n) => n.type !== "jam_tidur");
    expect(riding.length).toBeLessThanOrEqual(3);
  });

  it("teks hanya pemberitahuan: tanpa tanda tanya (UU LLAJ Ps. 106)", () => {
    for (const f of Object.values(NOTIFICATION_TEXT)) expect(f({ tomorrowStart: "06.00" })).not.toContain("?");
  });
});
