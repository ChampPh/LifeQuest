interface SpeechRecognitionAlternativeItem {
  transcript: string;
  confidence?: number;
}

interface SpeechRecognitionResultItem {
  [index: number]: SpeechRecognitionAlternativeItem;
  length: number;
  isFinal?: boolean;
}

interface SpeechRecognitionResultListLike {
  [index: number]: SpeechRecognitionResultItem;
  length: number;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort?: () => void;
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

export function isVoiceRecognitionSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export function isMicMeterSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices &&
    typeof navigator.mediaDevices.getUserMedia === 'function'
  );
}

export interface MicLevelController {
  stop: () => void;
}

export async function createMicLevelMonitor(
  onLevel: (level: number) => void,
  onError?: (reason: string) => void
): Promise<MicLevelController> {
  if (!isMicMeterSupported()) {
    onError?.('unsupported');
    return { stop: () => {} };
  }

  let disposed = false;
  let rafId = 0;
  let stream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    if (disposed) {
      stream.getTracks().forEach((t) => t.stop());
      return { stop: () => {} };
    }

    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      audioCtx = new Ctor();
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume().catch(() => {});
      }
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        if (disposed) return;
        analyser.getByteFrequencyData(data);
        let sum = 0;
        const binCount = Math.min(40, data.length);
        for (let i = 0; i < binCount; i += 1) {
          sum += data[i];
        }
        const avg = binCount > 0 ? sum / binCount : 0;
        // Map typical voice amplitude [0..140] -> [0..1]
        const normalized = Math.max(0, Math.min(1, (avg - 4) / 88));
        onLevel(normalized);
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    onError?.(name === 'NotAllowedError' || name === 'PermissionDeniedError' ? 'not-allowed' : 'mic-error');
  }

  return {
    stop: () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (stream) {
        stream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        stream = null;
      }
      if (audioCtx) {
        audioCtx.close().catch(() => {});
        audioCtx = null;
      }
      onLevel(0);
    },
  };
}

export interface ContinuousVoiceLoopController {
  stop: () => void;
  setPaused: (paused: boolean) => void;
  pauseTemporarily: (ms: number) => void;
}

export function startContinuousVoiceLoop(options: {
  accent: 'en-US' | 'en-GB';
  onTranscript: (alternatives: string[], isFinal: boolean) => void;
  onListeningChange: (listening: boolean) => void;
  onError: (code: string) => void;
}): ContinuousVoiceLoopController {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    options.onError('unsupported');
    options.onListeningChange(false);
    return {
      stop: () => {},
      setPaused: () => {},
      pauseTemporarily: () => {},
    };
  }

  let stopped = false;
  let paused = false;
  let resumeTimer = 0;
  let restartTimer = 0;
  let activeRec: SpeechRecognitionInstanceLike | null = null;
  let consecutiveFailures = 0;

  const stopActiveInstance = () => {
    if (!activeRec) return;
    const rec = activeRec;
    activeRec = null;
    rec.onstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
    try {
      rec.stop();
    } catch {
      try {
        rec.abort?.();
      } catch {
        // ignore
      }
    }
  };

  const scheduleStart = (delayMs: number) => {
    window.clearTimeout(restartTimer);
    if (stopped || paused) return;
    restartTimer = window.setTimeout(() => {
      if (!stopped && !paused) startOnce();
    }, delayMs);
  };

  const startOnce = () => {
    if (stopped || paused || activeRec) return;

    const rec = new Ctor();
    rec.lang = options.accent;
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    // False + managed onend restart gives far better reliability on mobile Android/iOS Chrome
    rec.continuous = false;
    activeRec = rec;

    rec.onstart = () => {
      if (stopped || activeRec !== rec) return;
      consecutiveFailures = 0;
      options.onListeningChange(true);
    };

    rec.onresult = (ev) => {
      if (stopped || paused || activeRec !== rec) return;
      const results = ev.results;
      if (!results || results.length === 0) return;

      const latest = results[results.length - 1];
      if (!latest || latest.length === 0) return;

      const alternatives: string[] = [];
      for (let i = 0; i < latest.length; i += 1) {
        const text = latest[i]?.transcript?.trim();
        if (text) alternatives.push(text);
      }
      if (alternatives.length > 0) {
        options.onTranscript(alternatives, Boolean(latest.isFinal));
      }
    };

    rec.onerror = (ev) => {
      if (stopped || activeRec !== rec) return;
      const code = ev.error || 'mic-error';
      if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') {
        stopped = true;
        stopActiveInstance();
        options.onListeningChange(false);
        options.onError(code);
        return;
      }
      if (code !== 'no-speech' && code !== 'aborted') {
        consecutiveFailures += 1;
        options.onError(code);
      }
    };

    rec.onend = () => {
      if (activeRec === rec) {
        activeRec = null;
      }
      options.onListeningChange(false);
      if (!stopped && !paused) {
        const backoff = Math.min(900, 140 + consecutiveFailures * 160);
        scheduleStart(backoff);
      }
    };

    try {
      rec.start();
    } catch {
      if (activeRec === rec) activeRec = null;
      consecutiveFailures += 1;
      options.onListeningChange(false);
      scheduleStart(Math.min(1000, 260 + consecutiveFailures * 180));
    }
  };

  startOnce();

  return {
    stop: () => {
      stopped = true;
      window.clearTimeout(resumeTimer);
      window.clearTimeout(restartTimer);
      stopActiveInstance();
      options.onListeningChange(false);
    },
    setPaused: (nextPaused: boolean) => {
      paused = nextPaused;
      window.clearTimeout(resumeTimer);
      if (paused) {
        window.clearTimeout(restartTimer);
        stopActiveInstance();
        options.onListeningChange(false);
      } else if (!stopped) {
        scheduleStart(120);
      }
    },
    pauseTemporarily: (ms: number) => {
      if (stopped) return;
      window.clearTimeout(resumeTimer);
      paused = true;
      window.clearTimeout(restartTimer);
      stopActiveInstance();
      options.onListeningChange(false);
      resumeTimer = window.setTimeout(() => {
        if (stopped) return;
        paused = false;
        scheduleStart(100);
      }, ms);
    },
  };
}

// Common English homophones & speech-recognition quirks for flexible ESL grading
const HOMOPHONE_GROUPS: string[][] = [
  ['sea', 'see', 'c'],
  ['tea', 'tee', 't'],
  ['bee', 'be', 'b'],
  ['eye', 'i'],
  ['ant', 'aunt'],
  ['sun', 'son'],
  ['one', 'won', '1'],
  ['two', 'to', 'too', '2'],
  ['three', '3'],
  ['four', 'for', 'fore', '4'],
  ['eight', 'ate', '8'],
  ['pear', 'pair', 'pare'],
  ['flower', 'flour'],
  ['peace', 'piece'],
  ['wait', 'weight'],
  ['meat', 'meet'],
  ['read', 'red'],
  ['write', 'right'],
  ['blue', 'blew'],
  ['rose', 'rows'],
  ['bear', 'bare'],
  ['deer', 'dear'],
  ['no', 'know'],
  ['bye', 'buy'],
  ['mail', 'male'],
  ['here', 'hear'],
  ['wear', 'where'],
  ['hour', 'our'],
  ['tail', 'tale'],
  ['week', 'weak'],
  ['sail', 'sale'],
  ['way', 'weigh'],
  ['ray', 're'],
  ['hi', 'high'],
  ['ok', 'okay'],
  ['wifi', 'wi fi', 'wi-fi'],
  ['ice cream', 'i scream', 'icecream'],
  ['thank you', 'thanks', 'thank u'],
  ['honeybee', 'honey bee'],
  ['sea turtle', 'see turtle', 'c turtle'],
  ['swan lake', 'swan late'],
  ['sunshine', 'sun shine'],
  ['starlight', 'star light'],
  ['homework', 'home work'],
  ['notebook', 'note book'],
  ['keyboard', 'key board'],
  ['teamwork', 'team work'],
  ['launch pad', 'launchpad'],
  ['bus stop', 'busstop'],
  ['spaceship', 'space ship'],
  ['headache', 'head ache'],
  ['waterfall', 'water fall'],
  ['rainbow', 'rain bow'],
  ['takeaway', 'take away'],
  ['pancake', 'pan cake'],
  ['pineapple', 'pine apple'],
  ['seafood', 'sea food', 'see food'],
  ['wildlife', 'wild life'],
  ['dragonfly', 'dragon fly'],
  ['butterfly', 'butter fly'],
];

const HOMOPHONE_MAP = new Map<string, Set<string>>();
for (const group of HOMOPHONE_GROUPS) {
  const set = new Set(group.map((g) => g.toLowerCase()));
  for (const item of group) {
    HOMOPHONE_MAP.set(item.toLowerCase(), set);
  }
}

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/['’`-]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Phonetic skeleton tuned for Thai-accented English (th -> t/d, v -> w, z -> s, r/l interchange, ph -> f)
function eslPhoneticSkeleton(word: string): string {
  return word
    .toLowerCase()
    .replace(/ph/g, 'f')
    .replace(/th/g, 't')
    .replace(/ch|sh/g, 's')
    .replace(/ck|qu/g, 'k')
    .replace(/c(?=[eiy])/g, 's')
    .replace(/c/g, 'k')
    .replace(/v/g, 'w')
    .replace(/z/g, 's')
    .replace(/l/g, 'r')
    .replace(/(.)\1+/g, '$1');
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function similarityRatio(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  return Math.max(0, 1 - levenshtein(a, b) / maxLen);
}

function singleTokenMatches(spokenTok: string, targetTok: string): number {
  if (!spokenTok || !targetTok) return 0;
  if (spokenTok === targetTok) return 100;

  // Plural / suffix tolerance for speech-to-text quirks (e.g. cat/cats, smile/smiled)
  if (
    spokenTok === `${targetTok}s` ||
    spokenTok === `${targetTok}es` ||
    `${spokenTok}s` === targetTok
  ) {
    return 95;
  }

  const homophones = HOMOPHONE_MAP.get(targetTok);
  if (homophones?.has(spokenTok)) {
    return 96;
  }

  const rawSim = similarityRatio(spokenTok, targetTok);
  const phonSim = similarityRatio(eslPhoneticSkeleton(spokenTok), eslPhoneticSkeleton(targetTok));
  const combined = Math.max(rawSim, phonSim * 0.96);

  // Threshold tuned by word length so short 3-letter words don't falsely trigger on noise
  // while multi-syllable words give generous accent tolerance
  const threshold = targetTok.length <= 3 ? 0.8 : targetTok.length <= 5 ? 0.74 : 0.7;
  if (combined >= threshold) {
    return Math.round(combined * 100);
  }
  return Math.round(combined * 75);
}

export interface SpokenEvaluation {
  matched: boolean;
  confidencePct: number;
  bestHeard: string;
  nearMiss: boolean;
}

export function evaluateSpokenMatch(alternatives: string[], targetWord: string): SpokenEvaluation {
  const cleanTarget = normalizeText(targetWord);
  if (!cleanTarget) {
    return { matched: true, confidencePct: 100, bestHeard: '', nearMiss: false };
  }

  const targetTokens = cleanTarget.split(' ').filter(Boolean);
  const targetCompact = cleanTarget.replace(/\s+/g, '');
  const phraseHomophones = HOMOPHONE_MAP.get(cleanTarget);

  let bestScore = 0;
  let bestHeard = alternatives[0] || '';

  for (const rawAlt of alternatives) {
    const cleanAlt = normalizeText(rawAlt);
    if (!cleanAlt) continue;

    // 1. Direct full or substring match or phrase-level homophone
    if (
      cleanAlt === cleanTarget ||
      cleanAlt.split(' ').includes(targetCompact) ||
      cleanAlt.replace(/\s+/g, '').includes(targetCompact)
    ) {
      return { matched: true, confidencePct: 100, bestHeard: rawAlt, nearMiss: false };
    }
    if (phraseHomophones) {
      for (const hp of phraseHomophones) {
        if (cleanAlt === hp || cleanAlt.includes(hp)) {
          return { matched: true, confidencePct: 96, bestHeard: rawAlt, nearMiss: false };
        }
      }
    }

    const spokenTokens = cleanAlt.split(' ').filter(Boolean);

    // 2. Single-word target against any spoken token (plus combined adjacent pair for compound words)
    if (targetTokens.length === 1) {
      const targetTok = targetTokens[0];
      for (let i = 0; i < spokenTokens.length; i += 1) {
        const s = singleTokenMatches(spokenTokens[i], targetTok);
        if (s > bestScore) {
          bestScore = s;
          bestHeard = rawAlt;
        }
        if (i + 1 < spokenTokens.length) {
          const mergedScore = singleTokenMatches(
            `${spokenTokens[i]}${spokenTokens[i + 1]}`,
            targetTok
          );
          if (mergedScore > bestScore) {
            bestScore = mergedScore;
            bestHeard = rawAlt;
          }
        }
      }
    } else {
      // 3. Multi-word boss phrase matching (all tokens matched or high bag-of-words average)
      let matchedTokens = 0;
      let scoreSum = 0;
      for (const tTok of targetTokens) {
        let bestTokScore = 0;
        for (const sTok of spokenTokens) {
          const sc = singleTokenMatches(sTok, tTok);
          if (sc > bestTokScore) bestTokScore = sc;
        }
        scoreSum += bestTokScore;
        if (bestTokScore >= 72) matchedTokens += 1;
      }
      const avgScore = Math.round(scoreSum / targetTokens.length);
      const phraseBonus = matchedTokens === targetTokens.length ? Math.max(avgScore, 88) : avgScore;
      const wholeSim = Math.round(
        similarityRatio(cleanAlt.replace(/\s+/g, ''), targetCompact) * 100
      );
      const finalPhraseScore = Math.max(phraseBonus, wholeSim);
      if (finalPhraseScore > bestScore) {
        bestScore = finalPhraseScore;
        bestHeard = rawAlt;
      }
    }
  }

  const passThreshold = targetTokens.length === 1 ? 74 : 76;
  return {
    matched: bestScore >= passThreshold,
    confidencePct: bestScore,
    bestHeard,
    nearMiss: bestScore >= 52 && bestScore < passThreshold,
  };
}
