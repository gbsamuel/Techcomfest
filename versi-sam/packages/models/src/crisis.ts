/**
 * Protokol krisis Lega — dijalankan SEBELUM mengirim teks apa pun ke Gemini.
 * Jika terdeteksi tanda krisis, alur AI dihentikan dan layar bantuan darurat ditampilkan.
 */

const CRISIS_PATTERNS: RegExp[] = [
  /\bbunuh\s*diri\b/i,
  /\bmengakhiri\s*(hidup|nyawa|semuanya)\b/i,
  /\bingin\s*mati\b/i,
  /\bmau\s*mati\b/i,
  /\blebih\s*baik\s*mati\b/i,
  /\bmelukai\s*diri\b/i,
  /\bnyakitin\s*diri\b/i,
  /\bsakiti\s*diri\b/i,
  /\bsayatan?\b.*\b(tangan|nadi)\b/i,
  /\bpotong\s*nadi\b/i,
  /\bself[\s-]*harm\b/i,
  /\bsuicid(e|al)\b/i,
  /\bkill\s*myself\b/i,
  /\bend\s*my\s*life\b/i,
  /\btidak\s*ingin\s*hidup\b/i,
  /\bputus\s*asa\s*berat\b/i,
];

export interface CrisisDetectionResult {
  triggered: boolean;
  matchedPattern: string | null;
}

export function detectCrisisText(text: string): CrisisDetectionResult {
  const normalized = text.trim();
  if (!normalized) {
    return { triggered: false, matchedPattern: null };
  }

  for (const pattern of CRISIS_PATTERNS) {
    if (pattern.test(normalized)) {
      return {
        triggered: true,
        matchedPattern: pattern.source,
      };
    }
  }

  return { triggered: false, matchedPattern: null };
}

/**
 * Kondisi munculnya kartu Lega otomatis di Beranda (dokumen bagian 7.4):
 * - Suasana hati >= 4 selama tiga hari berturut-turut
 * - Risiko Radar Stres tinggi
 * - Skor PSS-4 naik dua minggu berturut-turut
 */
export function shouldSurfaceLegaOnHome(params: {
  recentMoodsDesc: number[]; // terbaru di index 0
  stressRiskLevel: 'low' | 'medium' | 'high' | null;
  pss4TotalsDesc: number[]; // terbaru di index 0
}): { show: boolean; reason: string | null } {
  if (
    params.recentMoodsDesc.length >= 3 &&
    params.recentMoodsDesc[0] >= 4 &&
    params.recentMoodsDesc[1] >= 4 &&
    params.recentMoodsDesc[2] >= 4
  ) {
    return {
      show: true,
      reason: 'Suasana hatimu terasa berat tiga hari berturut-turut.',
    };
  }

  if (params.stressRiskLevel === 'high') {
    return {
      show: true,
      reason: 'Radar Stres mendeteksi beban kerja dan lelah sedang tinggi.',
    };
  }

  if (
    params.pss4TotalsDesc.length >= 3 &&
    params.pss4TotalsDesc[0] > params.pss4TotalsDesc[1] &&
    params.pss4TotalsDesc[1] > params.pss4TotalsDesc[2]
  ) {
    return {
      show: true,
      reason: 'Skor stres mingguan (PSS-4) naik dua minggu berturut-turut.',
    };
  }

  return { show: false, reason: null };
}
