import type { CheckIn } from "./fields";

export function getIndicators(entry: CheckIn) {
  const legacy = entry.scale_version === 1;
  const tenaga = entry.sleepiness >= (legacy ? 4 : 7)
    ? { tone: "rose", label: "Butuh jeda", reason: "Kamu melaporkan kantuk yang tinggi." }
    : entry.sleepiness === (legacy ? 3 : 6)
      ? { tone: "amber", label: "Perlu perhatian", reason: "Kamu melaporkan mulai mengantuk." }
      : entry.sleep_hours < 6
        ? { tone: "amber", label: "Perlu perhatian", reason: "Kamu mencatat tidur kurang dari 6 jam." }
        : { tone: "teal", label: "Relatif terjaga", reason: "Isian tidur dan kantuk hari ini." };

  const pikiran = entry.mood === "sangat_tertekan"
    ? { tone: "rose", label: "Terasa berat", reason: "Suasana hati yang kamu catat terasa sangat tertekan." }
    : ["agak_tertekan", "terbebani"].includes(entry.mood) || entry.triggers.length > 1
      ? { tone: "amber", label: "Perlu ruang", reason: entry.triggers.length > 1
        ? "Kamu mencatat beberapa pemicu." : "Suasana hati yang kamu catat terasa berat." }
      : { tone: "teal", label: "Relatif tenang", reason: "Berdasarkan suasana hati yang kamu catat." };

  return [{ name: "Tenaga", ...tenaga }, { name: "Pikiran", ...pikiran }];
}

const tones: Record<string, string> = {
  rose: "border-rose-200 bg-rose-50 text-rose-950",
  amber: "border-amber-200 bg-amber-50 text-amber-950",
  teal: "border-teal-200 bg-teal-50 text-teal-950",
};

export function CheckInIndicators({ entry }: { entry: CheckIn }) {
  return (
    <ul className="grid gap-3">
      {getIndicators(entry).map(({ name, tone, label, reason }) => (
        <li key={name} className={`rounded-xl border p-3 ${tones[tone]}`}>
          <p className="text-xs font-semibold">{name}</p>
          <p className="mt-1 font-semibold">{label}</p>
          <p className="mt-1 text-sm leading-snug">{reason}</p>
        </li>
      ))}
    </ul>
  );
}
