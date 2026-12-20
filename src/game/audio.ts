export type Sfx = ReturnType<typeof createAudio>;

export function createAudio() {
  let ctx: AudioContext | null = null;
  let muted = false;
  let ready = false;

  function ensure() {
    if (!ctx) ctx = new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    ready = true;
    return ctx;
  }

  function tone(freq: number, dur: number, type: OscillatorType, gain: number, slide = 0) {
    if (!ready || muted) return;
    const c = ctx;
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide !== 0) {
      o.frequency.exponentialRampToValueAtTime(
        Math.max(48, freq + slide),
        c.currentTime + dur,
      );
    }
    g.gain.setValueAtTime(gain, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur + 0.02);
  }

  return {
    unlock() {
      ensure();
    },
    setMuted(next: boolean) {
      muted = next;
    },
    jump() {
      tone(480, 0.08, "square", 0.035, 160);
    },
    djump() {
      tone(700, 0.1, "square", 0.04, 240);
    },
    coin() {
      tone(860, 0.07, "triangle", 0.05, 380);
    },
    hurt() {
      tone(160, 0.24, "sawtooth", 0.04, -90);
    },
    check() {
      tone(540, 0.14, "triangle", 0.04, 220);
    },
    win() {
      tone(620, 0.16, "triangle", 0.05, 280);
      setTimeout(() => tone(820, 0.2, "triangle", 0.045, 180), 120);
    },
  };
}
