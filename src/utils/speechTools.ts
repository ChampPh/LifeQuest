import type { AudioPreferences, SpeechRateOption } from '../types/game';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  length: number;
}

interface SpeechRecognitionEventLike {
  results: {
    [index: number]: SpeechRecognitionResultLike;
    length: number;
  };
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechSynthesisAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isSpeechRecognitionAvailable(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

function pickClearVoice(accent: 'en-US' | 'en-GB'): SpeechSynthesisVoice | null {
  if (!isSpeechSynthesisAvailable()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const exactLang = voices.filter((v) => v.lang.toLowerCase().startsWith(accent.toLowerCase()));
  const pool = exactLang.length
    ? exactLang
    : voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (!pool.length) return null;

  const preferred = pool.find((v) =>
    /google|natural|samantha|jenny|aria|daniel|kate|alex|serena/i.test(v.name)
  );
  return preferred || pool[0];
}

export function stopSpeaking(): void {
  if (isSpeechSynthesisAvailable()) {
    window.speechSynthesis.cancel();
  }
}

export function runVisualSyllableBeat(
  text: string,
  rate: SpeechRateOption,
  onWordHighlight?: (wordIndex: number) => void,
  onFinish?: () => void
): () => void {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    onFinish?.();
    return () => {};
  }
  let cancelled = false;
  const timers: number[] = [];
  const stepMs = Math.round(460 / Math.max(0.65, rate));

  words.forEach((_, idx) => {
    const tid = window.setTimeout(() => {
      if (!cancelled) onWordHighlight?.(idx);
    }, idx * stepMs);
    timers.push(tid);
  });

  const endTid = window.setTimeout(() => {
    if (!cancelled) {
      onWordHighlight?.(-1);
      onFinish?.();
    }
  }, words.length * stepMs + 260);
  timers.push(endTid);

  return () => {
    cancelled = true;
    timers.forEach((t) => window.clearTimeout(t));
    onWordHighlight?.(-1);
  };
}

export function speakEasyEnglish(
  text: string,
  prefs: Pick<AudioPreferences, 'rate' | 'accent' | 'wordByWord'>,
  options?: {
    forceSlowRate?: SpeechRateOption;
    forceWordByWord?: boolean;
    silentVisualOnly?: boolean;
    onWordHighlight?: (wordIndex: number) => void;
    onFinish?: () => void;
  }
): () => void {
  if (options?.silentVisualOnly || !isSpeechSynthesisAvailable() || !text.trim()) {
    return runVisualSyllableBeat(
      text,
      options?.forceSlowRate ?? prefs.rate,
      options?.onWordHighlight,
      options?.onFinish
    );
  }

  window.speechSynthesis.cancel();

  let cancelled = false;
  const timers: number[] = [];
  const rate = options?.forceSlowRate ?? prefs.rate;
  const useWordByWord = options?.forceWordByWord ?? prefs.wordByWord;
  const words = text.trim().split(/\s+/);
  const voice = pickClearVoice(prefs.accent);

  if (useWordByWord && words.length > 1) {
    let idx = 0;
    const speakNext = () => {
      if (cancelled || idx >= words.length) {
        options?.onWordHighlight?.(-1);
        options?.onFinish?.();
        return;
      }
      options?.onWordHighlight?.(idx);
      const token = words[idx].replace(/[.,!?;:"'()]/g, '') || words[idx];
      const u = new SpeechSynthesisUtterance(token);
      u.lang = prefs.accent;
      u.rate = Math.max(0.68, Math.min(rate, 0.9));
      u.pitch = 1.02;
      if (voice) u.voice = voice;
      u.onend = () => {
        if (cancelled) return;
        idx += 1;
        const tid = window.setTimeout(speakNext, 160);
        timers.push(tid);
      };
      u.onerror = () => {
        if (cancelled) return;
        idx += 1;
        speakNext();
      };
      window.speechSynthesis.speak(u);
    };
    speakNext();
  } else {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = prefs.accent;
    u.rate = rate;
    u.pitch = 1.02;
    if (voice) u.voice = voice;

    let fallbackTimer = 0;
    let boundaryTriggered = false;
    u.onboundary = (ev) => {
      if (cancelled || ev.name !== 'word') return;
      boundaryTriggered = true;
      const prefix = text.slice(0, ev.charIndex).trim();
      const wordIdx = prefix ? prefix.split(/\s+/).length : 0;
      options?.onWordHighlight?.(Math.min(wordIdx, words.length - 1));
    };
    u.onstart = () => {
      if (cancelled) return;
      options?.onWordHighlight?.(0);
      const approxPerWord = Math.round(380 / rate);
      words.forEach((_, i) => {
        if (i === 0) return;
        const tid = window.setTimeout(() => {
          if (!cancelled && !boundaryTriggered) {
            options?.onWordHighlight?.(i);
          }
        }, i * approxPerWord);
        timers.push(tid);
      });
    };
    u.onend = () => {
      if (cancelled) return;
      window.clearTimeout(fallbackTimer);
      options?.onWordHighlight?.(-1);
      options?.onFinish?.();
    };
    u.onerror = () => {
      if (cancelled) return;
      window.clearTimeout(fallbackTimer);
      options?.onWordHighlight?.(-1);
      options?.onFinish?.();
    };

    window.speechSynthesis.speak(u);
    // Safety release if browser speech synthesis hangs silently
    fallbackTimer = window.setTimeout(() => {
      if (!cancelled) {
        options?.onWordHighlight?.(-1);
        options?.onFinish?.();
      }
    }, Math.max(4000, words.length * 1400));
    timers.push(fallbackTimer);
  }

  return () => {
    cancelled = true;
    timers.forEach((t) => window.clearTimeout(t));
    if (isSpeechSynthesisAvailable()) {
      window.speechSynthesis.cancel();
    }
    options?.onWordHighlight?.(-1);
  };
}

export function scoreSpokenMatch(
  transcript: string,
  target: string
): { scorePct: number; matchedWords: string[]; missingWords: string[] } {
  const clean = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9'\s]/g, ' ')
      .split(/\s+/)
      .filter(Boolean);

  const spokenSet = new Set(clean(transcript));
  const targetTokens = clean(target);
  if (targetTokens.length === 0) {
    return { scorePct: 100, matchedWords: [], missingWords: [] };
  }

  const matchedWords: string[] = [];
  const missingWords: string[] = [];
  for (const tok of targetTokens) {
    if (spokenSet.has(tok)) matchedWords.push(tok);
    else missingWords.push(tok);
  }
  const scorePct = Math.round((matchedWords.length / targetTokens.length) * 100);
  return { scorePct, matchedWords, missingWords };
}

export function startSpeechRecognitionOnce(
  accent: 'en-US' | 'en-GB',
  onResult: (transcript: string) => void,
  onError: (reason: string) => void,
  onEnd: () => void
): () => void {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    onError('unsupported');
    onEnd();
    return () => {};
  }

  const recognition = new Ctor();
  recognition.lang = accent;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.continuous = false;

  let finished = false;
  const safeEnd = () => {
    if (finished) return;
    finished = true;
    onEnd();
  };

  recognition.onresult = (ev) => {
    const transcript = ev.results?.[0]?.[0]?.transcript || '';
    onResult(transcript);
    safeEnd();
  };
  recognition.onerror = (ev) => {
    onError(ev.error || 'mic-error');
    safeEnd();
  };
  recognition.onend = safeEnd;

  try {
    recognition.start();
  } catch {
    onError('start-failed');
    safeEnd();
  }

  return () => {
    try {
      recognition.stop();
    } catch {
      // Ignore already stopped
    }
    safeEnd();
  };
}
