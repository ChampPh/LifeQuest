import type { SoundRadarCategory } from '../types/game';

export function isHapticSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

const HAPTIC_PATTERNS: Record<SoundRadarCategory, number | number[]> = {
  hit: 24,
  voice: 18,
  powerup: [28, 45, 42],
  reward: [30, 40, 30, 40, 55],
  boss: [70, 50, 90],
  danger: [90, 45, 90],
};

export function triggerHaptic(category: SoundRadarCategory, enabled: boolean): void {
  if (!enabled || !isHapticSupported()) return;
  try {
    navigator.vibrate(HAPTIC_PATTERNS[category] ?? 24);
  } catch {
    // Ignore restricted/sandboxed vibration denials safely
  }
}
