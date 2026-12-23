import type { CountdownTickSpec } from './audioCues.ts';

let audioCtx: AudioContext | null = null;
let unlockBound = false;

export type SoundEffect =
  | 'join'
  | 'tap'
  | 'jingle'
  | 'theme'
  | 'question'
  | 'doublePoints'
  | 'reveal'
  | 'timeup'
  | 'overtake'
  | 'overtakeLead'
  | 'correct'
  | 'wrong'
  | 'battle'
  | 'win'
  | 'podium';

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Ensures the browser unlocks Web Audio cleanly on the very first user gesture.
 */
export function ensureAudioUnlocked(): void {
  if (typeof window === 'undefined' || unlockBound) return;
  unlockBound = true;
  const unlock = () => {
    const ctx = getCtx();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true, capture: true });
  window.addEventListener('keydown', unlock, { passive: true, capture: true });
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'sine',
  gainValue = 0.08,
  delay = 0,
  endFreq?: number
): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq && endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainValue, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.04);
}

function playChord(
  freqs: number[],
  duration: number,
  type: OscillatorType = 'triangle',
  gainPerVoice = 0.05,
  delay = 0
): void {
  for (const freq of freqs) {
    playTone(freq, duration, type, gainPerVoice, delay);
  }
}

/**
 * Plays a crisp TV-quiz countdown tick that pitches up and sharpens during the final seconds.
 */
export function playCountdownTick(spec: CountdownTickSpec, enabled: boolean, parity = 0): void {
  if (!enabled) return;
  // Subtle woodblock/clock alternation (tick / tock)
  const alt = parity % 2 === 0 ? 1 : 0.86;
  const baseFreq = spec.pitchHz * alt;
  playTone(baseFreq, spec.urgent ? 0.055 : 0.07, 'triangle', spec.gain, 0, baseFreq * 0.72);
  if (spec.urgent) {
    playTone(baseFreq * 1.5, 0.035, 'square', spec.gain * 0.24, 0.005);
  }
}

export function playSound(effect: SoundEffect, enabled: boolean): void {
  if (!enabled) return;
  switch (effect) {
    case 'tap':
      playTone(520, 0.08, 'triangle', 0.05);
      break;

    case 'join':
      playTone(440, 0.14, 'sine', 0.07, 0);
      playTone(660, 0.2, 'sine', 0.07, 0.09);
      break;

    case 'jingle':
      // Energetic TV game-show opening fanfare
      playTone(130.81, 0.28, 'sawtooth', 0.045, 0);
      playChord([261.63, 329.63, 392], 0.16, 'triangle', 0.055, 0);
      playChord([293.66, 369.99, 440], 0.16, 'triangle', 0.055, 0.14);
      playChord([329.63, 415.3, 493.88], 0.18, 'triangle', 0.06, 0.28);
      playTone(130.81, 0.55, 'sawtooth', 0.04, 0.44);
      playChord([523.25, 659.25, 783.99, 1046.5], 0.62, 'triangle', 0.065, 0.44);
      playTone(1318.5, 0.35, 'sine', 0.045, 0.54);
      break;

    case 'theme':
      // Shorter bright stinger between themes
      playTone(196, 0.22, 'sawtooth', 0.035, 0);
      playTone(392, 0.15, 'triangle', 0.075, 0);
      playTone(493.88, 0.15, 'triangle', 0.075, 0.1);
      playChord([587.33, 783.99], 0.34, 'triangle', 0.065, 0.2);
      break;

    case 'question':
      // Punchy quiz reveal sting
      playTone(146.83, 0.18, 'triangle', 0.07, 0);
      playTone(392, 0.14, 'triangle', 0.085, 0.02);
      playTone(523.25, 0.16, 'triangle', 0.085, 0.11);
      playTone(659.25, 0.26, 'triangle', 0.085, 0.2);
      break;

    case 'doublePoints':
      // Bold dramatic golden power-up fanfare for Points ×2
      playTone(130.81, 0.35, 'sawtooth', 0.055, 0);
      playChord([261.63, 392, 523.25], 0.16, 'triangle', 0.07, 0);
      playChord([329.63, 493.88, 659.25], 0.16, 'triangle', 0.075, 0.13);
      playChord([392, 587.33, 783.99], 0.18, 'triangle', 0.08, 0.26);
      playChord([523.25, 659.25, 783.99, 1046.5], 0.52, 'triangle', 0.085, 0.39);
      playTone(1567.98, 0.34, 'sine', 0.05, 0.44);
      break;

    case 'reveal':
      // Warm crisp chime right before the Top 4 animates
      playTone(523.25, 0.14, 'sine', 0.07, 0);
      playTone(783.99, 0.28, 'triangle', 0.075, 0.08);
      break;

    case 'timeup':
      // Classic TV quiz buzzer
      playTone(196, 0.36, 'sawtooth', 0.065, 0, 148);
      playTone(146.83, 0.42, 'sawtooth', 0.06, 0.08, 110);
      break;

    case 'overtake':
      // Noticeable rising whoosh + sparkling chime when a team climbs in Top 4
      playTone(310, 0.22, 'sawtooth', 0.045, 0, 880);
      playTone(587.33, 0.14, 'triangle', 0.095, 0.11);
      playTone(783.99, 0.16, 'triangle', 0.1, 0.2);
      playTone(1046.5, 0.32, 'triangle', 0.105, 0.29);
      break;

    case 'overtakeLead':
      // Big triumphant brassy chord when a team seizes 1st place!
      playTone(260, 0.24, 'sawtooth', 0.055, 0, 1046.5);
      playChord([523.25, 659.25, 783.99], 0.16, 'triangle', 0.075, 0.12);
      playTone(1046.5, 0.22, 'square', 0.032, 0.23);
      playChord([587.33, 783.99, 1046.5, 1318.5], 0.5, 'triangle', 0.08, 0.25);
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
      playTone(146.83, 0.34, 'sawtooth', 0.05, 0);
      playTone(220, 0.22, 'sawtooth', 0.055, 0);
      playTone(293.66, 0.22, 'sawtooth', 0.055, 0.14);
      playChord([440, 587.33], 0.42, 'triangle', 0.08, 0.28);
      break;

    case 'win':
    case 'podium':
      playTone(130.81, 0.5, 'sawtooth', 0.04, 0);
      playTone(523.25, 0.16, 'triangle', 0.09, 0);
      playTone(659.25, 0.16, 'triangle', 0.09, 0.11);
      playTone(783.99, 0.18, 'triangle', 0.09, 0.22);
      playChord([523.25, 659.25, 783.99, 1046.5], 0.6, 'triangle', 0.085, 0.34);
      break;
  }
}
