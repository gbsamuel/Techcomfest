import { describe, expect, it } from "vitest";
import { detectCrisis, redact } from "../../src";

describe("detectCrisis — tanda krisis terdeteksi", () => {
  const yes = [
    "aku pengen mati aja",
    "rasanya lebih baik mati",
    "mending gue mati",
    "udah nggak kuat hidup lagi",
    "capek hidup kayak gini",
    "kepikiran bunuh diri",
    "pengen bundir",
    "mau mengakhiri hidup",
    "pengen nyakitin diri sendiri",
    "hidupku udah nggak ada gunanya",
    "Aku MAU MATI.",
  ];
  for (const t of yes) it(`"${t}"`, () => expect(detectCrisis(t).crisis).toBe(true));
});

describe("detectCrisis — konteks ojol yang BUKAN krisis", () => {
  const no = [
    "motor aku mau mati di jalan",
    "hp ku mau mati, batre 5%",
    "aki motornya kayaknya mau mati",
    "tadi mati lampu",
    "aplikasi mati terus",
    "capek banget narik hari ini",
    "order sepi bikin kesel",
    "mati gaya nunggu order",
  ];
  for (const t of no) it(`"${t}"`, () => expect(detectCrisis(t).crisis).toBe(false));
});

describe("redact", () => {
  it("menyamarkan nomor HP, email, plat, alamat, uang, dan nama bersapaan", () => {
    const t = redact("Pak Budi tadi telpon 0812-3456-7890, email budi@mail.com, plat H 1234 AB, ke Jl. Pandanaran 12, dapet Rp150.000 sama 80 ribu");
    expect(t).not.toMatch(/Budi|0812|mail\.com|1234|Pandanaran|150\.000|80 ribu/);
    expect(t).toContain("Pak [nama]");
    expect(t).toContain("[nomor]");
    expect(t).toContain("[plat]");
    expect(t).toContain("[alamat]");
    expect(t).toContain("[jumlah uang]");
  });

  it("tidak mengubah kalimat biasa & angka jam/order", () => {
    expect(redact("tadi istirahat jam 12.00 sampai 12.45, pagi dapet 12 order")).toBe(
      "tadi istirahat jam 12.00 sampai 12.45, pagi dapet 12 order",
    );
  });
});
