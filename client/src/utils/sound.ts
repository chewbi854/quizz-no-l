let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainValue = 0.08,
  delay = 0
): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

export function playSound(
  effect: 'join' | 'tap' | 'question' | 'correct' | 'wrong' | 'battle' | 'win' | 'podium',
  enabled: boolean
): void {
  if (!enabled) return;
  switch (effect) {
    case 'tap':
      playTone(520, 0.08, 'triangle', 0.05);
      break;
    case 'join':
      playTone(440, 0.14, 'sine', 0.07, 0);
      playTone(660, 0.2, 'sine', 0.07, 0.09);
      break;
    case 'question':
      playTone(392, 0.16, 'triangle', 0.08, 0);
      playTone(523.25, 0.22, 'triangle', 0.08, 0.12);
      break;
    case 'correct':
      playTone(523.25, 0.15, 'triangle', 0.09, 0);
      playTone(659.25, 0.15, 'triangle', 0.09, 0.1);
      playTone(783.99, 0.28, 'triangle', 0.1, 0.2);
      break;
    case 'wrong':
      playTone(260, 0.18, 'sawtooth', 0.045, 0);
      playTone(210, 0.26, 'sawtooth', 0.04, 0.12);
      break;
    case 'battle':
      playTone(220, 0.22, 'sawtooth', 0.05, 0);
      playTone(293.66, 0.22, 'sawtooth', 0.05, 0.14);
      playTone(440, 0.36, 'triangle', 0.08, 0.28);
      break;
    case 'win':
    case 'podium':
      playTone(523.25, 0.16, 'triangle', 0.09, 0);
      playTone(659.25, 0.16, 'triangle', 0.09, 0.11);
      playTone(783.99, 0.18, 'triangle', 0.09, 0.22);
      playTone(1046.5, 0.45, 'triangle', 0.1, 0.34);
      break;
  }
}
