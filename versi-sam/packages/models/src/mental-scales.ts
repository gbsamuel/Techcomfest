/**
 * Skala PSS-4 (Cohen dkk.) & PHQ-4 (Kroenke dkk. 2009).
 */

export interface ScaleItemText {
  id: string;
  text: string;
  reversed?: boolean;
}

/**
 * PSS-4: 4 butir tentang seminggu/sebulan terakhir (0=Tidak pernah .. 4=Sangat sering).
 * Butir 2 & 3 dibalik skornya (4 - nilai).
 * TODO: perlu dicek versi Indonesia tervalidasi.
 */
export const PSS4_ITEMS: ScaleItemText[] = [
  {
    id: 'q1',
    text: 'Seberapa sering kamu merasa tidak mampu mengendalikan hal-hal penting dalam hidupmu?',
  },
  {
    id: 'q2',
    text: 'Seberapa sering kamu merasa yakin mampu menangani masalah pribadimu?',
    reversed: true,
  },
  {
    id: 'q3',
    text: 'Seberapa sering kamu merasa segala sesuatu berjalan sesuai keinginanmu?',
    reversed: true,
  },
  {
    id: 'q4',
    text: 'Seberapa sering kamu merasa kesulitan menumpuk begitu banyak sehingga tidak sanggup mengatasinya?',
  },
];

export const PSS4_OPTIONS = [
  { value: 0, label: 'Tidak pernah' },
  { value: 1, label: 'Hampir tidak pernah' },
  { value: 2, label: 'Kadang-kadang' },
  { value: 3, label: 'Cukup sering' },
  { value: 4, label: 'Sangat sering' },
];

export function scorePss4(scores: {
  q1: number;
  q2: number;
  q3: number;
  q4: number;
}): number {
  const clamp = (v: number) => Math.max(0, Math.min(4, Math.round(v)));
  const s1 = clamp(scores.q1);
  const s2 = 4 - clamp(scores.q2); // dibalik
  const s3 = 4 - clamp(scores.q3); // dibalik
  const s4 = clamp(scores.q4);
  return s1 + s2 + s3 + s4;
}

/**
 * PHQ-4 (Kroenke dkk. 2009): 4 butir dalam 2 minggu terakhir (0-3).
 * Butir 1-2: GAD-2 (cemas), Butir 3-4: PHQ-2 (depresi).
 * TODO: perlu dicek teks terjemahan Indonesia resmi dari phqscreeners.com.
 */
export const PHQ4_ITEMS: ScaleItemText[] = [
  { id: 'q1', text: 'Merasa gugup, cemas, atau gelisah?' },
  { id: 'q2', text: 'Tidak mampu menghentikan atau mengendalikan rasa khawatir?' },
  { id: 'q3', text: 'Merasa murung, tertekan, atau putus asa?' },
  { id: 'q4', text: 'Kurang berminat atau kurang senang melakukan berbagai hal?' },
];

export const PHQ4_OPTIONS = [
  { value: 0, label: 'Tidak sama sekali' },
  { value: 1, label: 'Beberapa hari' },
  { value: 2, label: 'Lebih dari separuh waktu' },
  { value: 3, label: 'Hampir setiap hari' },
];

export type Phq4Category = 'normal' | 'mild' | 'moderate' | 'severe';

export interface Phq4Result {
  total: number;
  anxietyScore: number;
  depressionScore: number;
  category: Phq4Category;
  referralOffered: boolean;
}

export function scorePhq4(scores: {
  q1: number;
  q2: number;
  q3: number;
  q4: number;
}): Phq4Result {
  const clamp = (v: number) => Math.max(0, Math.min(3, Math.round(v)));
  const q1 = clamp(scores.q1);
  const q2 = clamp(scores.q2);
  const q3 = clamp(scores.q3);
  const q4 = clamp(scores.q4);

  const anxietyScore = q1 + q2;
  const depressionScore = q3 + q4;
  const total = anxietyScore + depressionScore;

  let category: Phq4Category = 'normal';
  if (total >= 9) category = 'severe';
  else if (total >= 6) category = 'moderate';
  else if (total >= 3) category = 'mild';

  const referralOffered =
    total >= 6 || anxietyScore >= 3 || depressionScore >= 3;

  return {
    total,
    anxietyScore,
    depressionScore,
    category,
    referralOffered,
  };
}
