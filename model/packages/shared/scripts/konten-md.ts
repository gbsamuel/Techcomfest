/** Bangkitkan docs/konten.md dari src/konten.ts (untuk ditinjau tim). */
import { writeFileSync } from "node:fs";
import { CLOSING_LINES, COPING_FOLLOWUP, COPING_STEPS, HELP_CONTACTS, HELP_SCREEN, KABARI_RUMAH_MESSAGES, KAWAN_WARAS_PERSONA as P, TRIGGERS, TRIGGER_LABEL, TRIGGER_RESPONSE } from "../src";

const L: string[] = [];
L.push("# Konten Narik Waras — DRAF untuk ditinjau", "", "> Dibangkitkan dari `packages/shared/src/konten.ts`. **Ubah di file .ts**, lalu jalankan `npm run konten -w @narik-waras/shared`. Tandai yang perlu diganti langsung di grup, A yang memperbarui.", "");
L.push("## 1. Butuh Bantuan", "", `**${HELP_SCREEN.title}** — ${HELP_SCREEN.body}`, "", `Saat krisis: ${HELP_SCREEN.crisisBody}`, "", "| Kontak | Nomor | Catatan |", "|---|---|---|");
for (const c of HELP_CONTACTS) L.push(`| ${c.name} | ${c.phoneLabel ?? "-"}${c.url ? ` · ${c.url}` : ""} | ${c.note} |`);
L.push("", "Healing119 dicek 11 Des dari pemberitaan (119 ext 8, gratis, chat via healing119.id). **Cek ulang sebelum demo.**", "");
L.push("## 2. Respons pemicu instan + Atasi 2 Menit", "", "| Pemicu | Respons instan | Langkah 1 | Langkah 2 | Langkah 3 |", "|---|---|---|---|---|");
for (const t of TRIGGERS) {
  const [a, b, c] = COPING_STEPS[t];
  L.push(`| ${TRIGGER_LABEL[t]} | ${TRIGGER_RESPONSE[t]} | **${a.title}** | **${b.title}** | **${c.title}** |`);
}
L.push("", "### Isi langkah", "", "| Langkah | Petunjuk | ± menit | Bisa dijadwalkan |", "|---|---|---|---|");
const seen = new Set<string>();
for (const t of TRIGGERS) for (const s of COPING_STEPS[t]) if (!seen.has(s.id)) {
  seen.add(s.id);
  L.push(`| ${s.title} | ${s.body} | ${s.minutes} | ${s.schedulable ? "ya" : "-"} |`);
}
L.push("", `Besok paginya: "${COPING_FOLLOWUP.question("…")}" → ${COPING_FOLLOWUP.options.join(" / ")}`, "");
L.push("## 3. Pulang Tenang", "", ...CLOSING_LINES.map((x) => `- ${x}`), "", "Kabari Rumah:", ...KABARI_RUMAH_MESSAGES.map((x) => `- ${x}`), "");
L.push("## 4. Persona Kawan Waras", "", `**${P.name}** — ${P.role}`, "", "Sifat: " + P.traits.join(" · "), "", "Lakukan: " + P.voice.do.join(" · "), "", "Jangan: " + P.voice.dont.join(" · "), "",
  "Sapaan: " + P.greetings.map((g) => `"${g}"`).join(" · "), "", "Saran pertanyaan (tombol di chat kosong): " + P.suggestions.map((g) => `"${g}"`).join(" · "), "",
  `Banner saat narik: "${P.ridingBanner}" · Label mode dasar: "${P.basicModeLabel}" — ${P.basicModeNote} · Riwayat: "${P.emptyHistory}"`, "");
writeFileSync(new URL("../../../docs/konten.md", import.meta.url), L.join("\n"), "utf8");
console.log("docs/konten.md diperbarui");
