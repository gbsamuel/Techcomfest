import { describe, expect, it } from 'vitest';
import {
  PVT_B_DURATION_MS,
  PVT_B_LAPSE_MS,
  PVT_B_MAX_ISI_MS,
  PVT_B_MIN_ISI_MS,
  summarizePvtTrials,
} from '../pvt.js';
import {
  computePersonalBaseline,
  evaluateWarasIndex,
  type HistoricalCheckinSignal,
} from '../waras-index.js';

describe('PVT-B (Basner et al. 2011)', () => {
  it('uses published 3-minute PVT-B constants', () => {
    expect(PVT_B_DURATION_MS).toBe(180_000);
    expect(PVT_B_MIN_ISI_MS).toBe(1_000);
    expect(PVT_B_MAX_ISI_MS).toBe(4_000);
    expect(PVT_B_LAPSE_MS).toBe(355);
  });

  it('counts lapses >= 355ms and false starts < 100ms or premature', () => {
    const summary = summarizePvtTrials(
      [
        { rtMs: 240 },
        { rtMs: 280 },
        { rtMs: 355 }, // lapse
        { rtMs: 420 }, // lapse
        { rtMs: 80 }, // false start (<100ms)
        { rtMs: 0, premature: true }, // false start
      ],
      'touch'
    );

    expect(summary.medianRtMs).toBe(318);
    expect(summary.lapses).toBe(2);
    expect(summary.falseStarts).toBe(2);
    expect(summary.trials).toBe(6);
  });
});

describe('Indeks Waras', () => {
  const touchHistory: HistoricalCheckinSignal[] = [
    { deviceType: 'touch', medianRtMs: 260, lapses: 0, perclos: 3 },
    { deviceType: 'touch', medianRtMs: 270, lapses: 1, perclos: 4 },
    { deviceType: 'touch', medianRtMs: 265, lapses: 0, perclos: 3.5 },
    { deviceType: 'mouse', medianRtMs: 190, lapses: 0, perclos: 2 },
  ];

  it('computes baseline per device type and ignores other devices', () => {
    const touchBaseline = computePersonalBaseline(touchHistory, 'touch');
    expect(touchBaseline.ready).toBe(true);
    expect(touchBaseline.medianRtMs).toBe(265);

    const mouseBaseline = computePersonalBaseline(touchHistory, 'mouse');
    expect(mouseBaseline.ready).toBe(false);
    expect(mouseBaseline.sampleCount).toBe(1);
  });

  it('returns green before baseline exists when subjective signals are ok even if RT is slow', () => {
    const res = evaluateWarasIndex({
      kss: 3,
      mood: 2,
      sleepHours: 7.5,
      deviceType: 'keyboard',
      medianRtMs: 420,
      lapses: 6,
      perclos: 20,
      eyeAvailable: true,
      history: touchHistory,
    });

    expect(res.baselineReady).toBe(false);
    expect(res.color).toBe('green');
  });

  it('returns red when KSS >= 7', () => {
    const res = evaluateWarasIndex({
      kss: 7,
      mood: 2,
      sleepHours: 7.5,
      deviceType: 'touch',
      medianRtMs: 265,
      lapses: 0,
      perclos: 3,
      eyeAvailable: true,
      history: touchHistory,
    });

    expect(res.color).toBe('red');
    expect(res.headline).toContain('Jangan berkendara');
  });

  it('returns red when both PVT and Eye metrics are far worse than baseline', () => {
    const res = evaluateWarasIndex({
      kss: 4,
      mood: 2,
      sleepHours: 7,
      deviceType: 'touch',
      medianRtMs: 390,
      lapses: 5,
      perclos: 18,
      eyeAvailable: true,
      history: touchHistory,
    });

    expect(res.pvtFarWorse).toBe(true);
    expect(res.eyeFarWorse).toBe(true);
    expect(res.color).toBe('red');
  });

  it('returns yellow when sleep < 6h or mood >= 4 or single objective signal is far worse', () => {
    const lowSleep = evaluateWarasIndex({
      kss: 3,
      mood: 2,
      sleepHours: 5.5,
      deviceType: 'touch',
      medianRtMs: 265,
      lapses: 0,
      perclos: 3,
      eyeAvailable: true,
      history: touchHistory,
    });
    expect(lowSleep.color).toBe('yellow');

    const highMood = evaluateWarasIndex({
      kss: 3,
      mood: 4,
      sleepHours: 7.5,
      deviceType: 'touch',
      medianRtMs: 265,
      lapses: 0,
      perclos: 3,
      eyeAvailable: true,
      history: touchHistory,
    });
    expect(highMood.color).toBe('yellow');

    const slowPvtOnly = evaluateWarasIndex({
      kss: 3,
      mood: 2,
      sleepHours: 7.5,
      deviceType: 'touch',
      medianRtMs: 380,
      lapses: 5,
      perclos: 3,
      eyeAvailable: true,
      history: touchHistory,
    });
    expect(slowPvtOnly.color).toBe('yellow');
  });
});
