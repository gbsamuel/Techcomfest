export const rideApps = {
  gojek: "Gojek", grab: "Grab", maxim: "Maxim", indrive: "inDrive", lainnya: "Lainnya",
} as const;

export const consentOptions = {
  health: ["Data kesehatan", "Izinkan penyimpanan catatan Cek Waras, hasil Tes Reaksi, dan skor PHQ-4."],
  camera: ["Kamera", "Izinkan Cek Mata menggunakan kamera jika fitur tersedia. Izin perangkat tetap diminta saat kamera dibuka."],
  notifications: ["Notifikasi", "Izinkan pengingat Narik Waras. Peramban meminta izin perangkat secara terpisah."],
  community: ["Komunitas", "Izinkan catatan kerja dihitung dalam ringkasan gabungan Komunitas."],
} as const;
