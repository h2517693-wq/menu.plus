// Synthesized Web Audio alerts (zero external audio dependencies, reliable in browsers)

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

/**
 * Crisp two-tone restaurant notification bell for new customer orders & table bookings.
 */
export function playOrderAlertSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [
      { freq: 880, start: 0, dur: 0.22, gain: 0.28 },
      { freq: 1174.66, start: 0.16, dur: 0.32, gain: 0.32 },
      { freq: 1318.51, start: 0.34, dur: 0.45, gain: 0.26 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gainNode.gain.setValueAtTime(0.001, now + n.start);
      gainNode.gain.exponentialRampToValueAtTime(n.gain, now + n.start + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  } catch {
    // Ignore autoplay restriction until first user interaction
  }
}

/**
 * Strong, celebratory multi-chord alert for Platform Owner on new subscriptions & signups.
 */
export function playSubscriptionAlertSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const chord = [
      { freq: 523.25, start: 0, dur: 0.25, gain: 0.35 },
      { freq: 659.25, start: 0.12, dur: 0.25, gain: 0.38 },
      { freq: 783.99, start: 0.24, dur: 0.3, gain: 0.4 },
      { freq: 1046.5, start: 0.36, dur: 0.55, gain: 0.42 },
      { freq: 1318.51, start: 0.52, dur: 0.65, gain: 0.35 },
    ];
    for (const n of chord) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gainNode.gain.setValueAtTime(0.001, now + n.start);
      gainNode.gain.exponentialRampToValueAtTime(n.gain, now + n.start + 0.025);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.03);
    }
  } catch {
    // Ignore autoplay restriction until first user interaction
  }
}

/**
 * Distinct descending warning tone when a customer order is cancelled.
 */
export function playOrderCancelledSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [
      { freq: 659.25, start: 0, dur: 0.2, gain: 0.28 },
      { freq: 493.88, start: 0.17, dur: 0.24, gain: 0.28 },
      { freq: 349.23, start: 0.36, dur: 0.42, gain: 0.3 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.freq, now + n.start);
      gainNode.gain.setValueAtTime(0.001, now + n.start);
      gainNode.gain.exponentialRampToValueAtTime(n.gain * 0.55, now + n.start + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  } catch {
    // Ignore autoplay restriction until first user interaction
  }
}

let unlockListenersInstalled = false;

/**
 * Unlocks browser AudioContext on first user gesture so live incoming/cancelled order alerts play reliably.
 */
export function installAudioAutoUnlock(): void {
  if (typeof window === 'undefined' || unlockListenersInstalled) return;
  unlockListenersInstalled = true;
  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => undefined);
    }
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}
