import type { SrsCardProgress, SrsGradeId } from '../types/game';

const DAY_MS = 24 * 60 * 60 * 1000;

export function createInitialSrsCard(word: string, now = Date.now()): SrsCardProgress {
  return {
    word,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    lastReviewedAt: 0,
    nextReviewAt: now,
  };
}

/**
 * SM-2 Spaced Repetition scheduler tuned for friendly daily language mastery.
 */
export function scheduleSrsReview(
  existing: SrsCardProgress | undefined,
  word: string,
  grade: SrsGradeId,
  now = Date.now()
): SrsCardProgress {
  const card = existing ? { ...existing } : createInitialSrsCard(word, now);
  const quality = grade === 'again' ? 1 : grade === 'hard' ? 3 : grade === 'good' ? 4 : 5;

  let nextReps = card.repetitions;
  let nextInterval = card.intervalDays;
  let nextEase = card.easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  if (nextEase < 1.3) nextEase = 1.3;

  if (quality < 3) {
    nextReps = 0;
    nextInterval = 0; // Due again in 10 minutes
  } else {
    if (nextReps === 0) {
      nextInterval = grade === 'easy' ? 3 : 1;
    } else if (nextReps === 1) {
      nextInterval = grade === 'hard' ? 2 : grade === 'easy' ? 6 : 4;
    } else {
      const multiplier = grade === 'hard' ? 1.2 : grade === 'easy' ? nextEase * 1.25 : nextEase;
      nextInterval = Math.max(1, Math.round(card.intervalDays * multiplier));
    }
    nextReps += 1;
  }

  const nextDueOffset = quality < 3 ? 10 * 60 * 1000 : nextInterval * DAY_MS;

  return {
    word,
    repetitions: nextReps,
    intervalDays: nextInterval,
    easeFactor: Number(nextEase.toFixed(2)),
    lastReviewedAt: now,
    nextReviewAt: now + nextDueOffset,
  };
}

export function isSrsDue(card: SrsCardProgress | undefined, now = Date.now()): boolean {
  if (!card) return true;
  return card.nextReviewAt <= now;
}

export function formatIntervalLabel(days: number, isTh: boolean): string {
  if (days <= 0) return isTh ? '10 นาที' : '10 mins';
  if (days === 1) return isTh ? '1 วัน' : '1 day';
  return isTh ? `${days} วัน` : `${days} days`;
}

export function previewGradeIntervals(
  existing: SrsCardProgress | undefined,
  word: string,
  isTh: boolean
): Record<SrsGradeId, string> {
  const now = Date.now();
  return {
    again: formatIntervalLabel(scheduleSrsReview(existing, word, 'again', now).intervalDays, isTh),
    hard: formatIntervalLabel(scheduleSrsReview(existing, word, 'hard', now).intervalDays, isTh),
    good: formatIntervalLabel(scheduleSrsReview(existing, word, 'good', now).intervalDays, isTh),
    easy: formatIntervalLabel(scheduleSrsReview(existing, word, 'easy', now).intervalDays, isTh),
  };
}
