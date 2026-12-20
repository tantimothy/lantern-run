import { createAudio } from "@/game/audio";
import { LEVELS, moverRect, type Level } from "@/game/levels";
import { TUNE, createBody, stepBody, type Body, type Collider, type Input } from "@/game/physics";

export type Phase = "title" | "play" | "pause" | "dead" | "clear" | "finale";

export type Hud = {
  phase: Phase;
  levelIndex: number;
  levelName: string;
  blurb: string;
  hint: string;
  showHint: boolean;
  coins: number;
  coinTotal: number;
  airJumps: number;
  grounded: boolean;
  deaths: number;
  best: Record<string, number>;
  muted: boolean;
  runCoins: number;
};

export type Hold = "left" | "right" | "jump" | "down";

export type GameApi = {
  pick(index: number): void;
  startPicked(): void;
  start(index: number): void;
  resume(): void;
  pause(): void;
  respawn(): void;
  restart(): void;
  next(): void;
  toTitle(): void;
  toggleMute(): void;
  setHold(which: Hold, on: boolean): void;
  destroy(): void;
};

type Probe = {
  getX: () => number;
  getY: () => number;
  getVx: () => number;
  getFacing: () => number;
  getPhase: () => string;
  setKeys: (codes: string[]) => void;
};

declare global {
  interface Window {
    __controlsTest?: Probe;
  }
}

type SpriteBook = {
  idle: HTMLImageElement[];
  run: HTMLImageElement[];
  jump: HTMLImageElement[];
  coin: HTMLImageElement[];
  flag: HTMLImageElement | null;
  spike: HTMLImageElement | null;
  lantern: HTMLImageElement | null;
};

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  s: number;
};

type Save = { v: 1; best: Record<string, number>; mute: boolean };

const SAVE_KEY = "lantern-run-v1";
const STEP = 1 / 60;

const PAL = {
  sky0: "#121826",
  sky1: "#243044",
  sky2: "#6a3a48",
  sky3: "#e08a55",
  sky4: "#f0b429",
  ink: "#1c140f",
  stone: "#3e4b59",
  stoneDeep: "#2a3442",
  moss: "#3f7d62",
  mossLit: "#8fd6ae",
  amber: "#f0b429",
  teal: "#2ec4b6",
  coral: "#e25b45",
  cream: "#f4efe4",
};

function loadSave(): Save {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { v: 1, best: {}, mute: false };
    const parsed = JSON.parse(raw) as Save;
    if (!parsed || parsed.v !== 1 || typeof parsed.best !== "object") {
      return { v: 1, best: {}, mute: false };
    }
    return { v: 1, best: parsed.best ?? {}, mute: !!parsed.mute };
  } catch {
    return { v: 1, best: {}, mute: false };
  }
}

function writeSave(save: Save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* private mode */
  }
}

function loadImage(src: string) {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  return img;
}

function loadBook(): SpriteBook {
  const frames = (name: string, n: number) =>
    Array.from({ length: n }, (_, i) => loadImage(`/sprites/${name}-${i + 1}.png`));
  return {
    idle: frames("idle", 4),
    run: frames("run", 4),
    jump: frames("jump", 4),
    coin: frames("coin", 4),
    flag: loadImage("/sprites/flag.png"),
    spike: loadImage("/sprites/spike.png"),
    lantern: loadImage("/sprites/lantern.png"),
  };
}

const emptyInput: Input = { move: 0, jumpHeld: false, jumpEdge: false, dropHeld: false };

export function mountGame(canvas: HTMLCanvasElement, onHud: (hud: Hud) => void): GameApi {
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable");
  const ctx: CanvasRenderingContext2D = context;

  const audio = createAudio();
  const sprites = loadBook();
  const save = loadSave();
  audio.setMuted(save.mute);

  const keys = new Set<string>();
  let qa: Set<string> | null = null;
  let prevDown = new Set<string>();
  const holds = { left: false, right: false, jump: false, down: false };
  let prevJump = false;

  let levelIndex = 0;
  let level: Level = LEVELS[0]!;
  let phase: Phase = "title";
  let body: Body = createBody(level.spawn.x, level.spawn.y);
  let spawn = { ...level.spawn };
  let coins = new Set<string>();
  let lit = new Set<string>();
  let deaths = 0;
  let runCoins = 0;
  let iframes = 0;
  let deadT = 0;
  let sinceStart = 0;
  let runCycle = 0;
  let trauma = 0;
  let time = 0;
  let lastTs = 0;
  let acc = 0;
  let cam = { x: 0, y: 0 };
  let viewW = 720;
  let viewH = 420;
  let cssW = 720;
  let cssH = 420;
  const particles: Particle[] = [];
  const prevMovers = new Map<string, { x: number; y: number }>();
  let raf = 0;
  let hudKey = "";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const activeKeys = () => qa ?? keys;

  function edge(code: string) {
    return activeKeys().has(code) && !prevDown.has(code);
  }

  function burst(x: number, y: number, color: string, n: number, speed: number) {
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.4;
      const v = speed * (0.4 + Math.random() * 0.8);
      particles.push({
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 30,
        life: 0.35 + Math.random() * 0.3,
        max: 0.55,
        color,
        s: 2 + (i % 3),
      });
    }
  }

  function emitHud() {
    const hud: Hud = {
      phase,
      levelIndex,
      levelName: level.name,
      blurb: level.blurb,
      hint: level.hint,
      showHint: phase === "play" && sinceStart < 7,
      coins: coins.size,
      coinTotal: level.coins.length,
      airJumps: body.airJumps,
      grounded: body.grounded,
      deaths,
      best: { ...save.best },
      muted: save.mute,
      runCoins,
    };
    const key = JSON.stringify(hud);
    if (key !== hudKey) {
      hudKey = key;
      onHud(hud);
    }
  }

  function measure() {
    const rect = canvas.getBoundingClientRect();
    cssW = Math.max(1, rect.width);
    cssH = Math.max(1, rect.height);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.max(1, Math.round(cssW * dpr));
    const bh = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    const aspect = cssW / cssH;
    const want = cssW < 760 ? 1.05 : 1.48;
    viewH = cssH / want;
    viewW = viewH * aspect;
    if (viewW < 460) {
      viewW = 460;
      viewH = viewW / aspect;
    }
    if (viewW > 1040) {
      viewW = 1040;
      viewH = viewW / aspect;
    }
  }

  function snapCamera() {
    cam.x = body.x + body.w / 2 - viewW / 2;
    cam.y = body.y + 10 - viewH * 0.62;
    clampCamera();
  }

  function clampCamera() {
    cam.x = Math.max(0, Math.min(cam.x, Math.max(0, level.w - viewW)));
    cam.y = Math.max(0, Math.min(cam.y, Math.max(0, level.h - viewH)));
  }

  function resetBody(at = spawn) {
    body = createBody(at.x, at.y);
    body.grounded = true;
    body.coyote = TUNE.coyote;
    iframes = 0.9;
  }

  function loadLevel(index: number, mode: Phase) {
    levelIndex = (index + LEVELS.length) % LEVELS.length;
    level = LEVELS[levelIndex]!;
    spawn = { ...level.spawn };
    coins = new Set();
    lit = new Set();
    deaths = 0;
    sinceStart = 0;
    particles.length = 0;
    prevMovers.clear();
    resetBody(level.spawn);
    phase = mode;
    measure();
    snapCamera();
    emitHud();
  }

  function rememberBest() {
    const got = coins.size;
    const prev = save.best[level.id] ?? 0;
    if (got > prev) {
      save.best[level.id] = got;
      writeSave(save);
    }
  }

  function latchJump() {
    const down = activeKeys();
    prevJump =
      down.has("Space") ||
      down.has("ArrowUp") ||
      down.has("KeyW") ||
      down.has("KeyZ") ||
      down.has("KeyK") ||
      holds.jump;
  }

  function enterPlay(index: number) {
    audio.unlock();
    if (phase === "title" || phase === "finale") runCoins = 0;
    latchJump();
    loadLevel(index, "play");
  }

  function die() {
    if (phase !== "play") return;
    phase = "dead";
    deaths += 1;
    deadT = 1.35;
    trauma = reduce ? 0 : 0.85;
    holds.left = holds.right = holds.jump = holds.down = false;
    body.vx = 0;
    body.vy = 0;
    audio.hurt();
    burst(body.x + body.w / 2, body.y + body.h / 2, PAL.coral, 12, 160);
    emitHud();
  }

  function respawn() {
    if (phase !== "dead" && phase !== "play") return;
    audio.unlock();
    latchJump();
    resetBody(spawn);
    phase = "play";
    trauma = 0;
    emitHud();
  }

  function restart() {
    audio.unlock();
    latchJump();
    const keepDeaths = deaths;
    loadLevel(levelIndex, "play");
    deaths = keepDeaths;
    emitHud();
  }

  function win() {
    if (phase !== "play") return;
    rememberBest();
    runCoins += coins.size;
    audio.win();
    burst(level.goal.x, level.goal.y - 40, PAL.amber, 16, 180);
    phase = levelIndex >= LEVELS.length - 1 ? "finale" : "clear";
    body.vx = 0;
    emitHud();
  }

  function colliders(dtTime: number) {
    const movers = level.movers.map((m) => moverRect(m, dtTime));
    if (body.rideId) {
      const now = movers.find((m) => m.id === body.rideId);
      const prev = prevMovers.get(body.rideId);
      if (now && prev) {
        body.x += now.x - prev.x;
        body.y += now.y - prev.y;
      }
    }
    for (const m of movers) {
      if (m.id) prevMovers.set(m.id, { x: m.x, y: m.y });
    }
    return [...level.solids, ...movers];
  }

  function readInput(): Input {
    if (phase !== "play") return emptyInput;
    let move = 0;
    const down = activeKeys();
    if (down.has("KeyA") || down.has("ArrowLeft") || holds.left) move -= 1;
    if (down.has("KeyD") || down.has("ArrowRight") || holds.right) move += 1;
    let padJump = false;
    let padDown = false;
    const pads = navigator.getGamepads?.() ?? [];
    for (const gp of pads) {
      if (!gp) continue;
      const ax = gp.axes[0] ?? 0;
      const ay = gp.axes[1] ?? 0;
      const mag = Math.hypot(ax, ay);
      const dz = 0.18;
      if (mag > dz) {
        const scale = (mag - dz) / ((1 - dz) * mag);
        move += ax * scale;
      }
      if (gp.buttons[14]?.pressed) move -= 1;
      if (gp.buttons[15]?.pressed) move += 1;
      if (gp.buttons[0]?.pressed) padJump = true;
      if (gp.buttons[13]?.pressed || ay > 0.55) padDown = true;
    }
    move = Math.max(-1, Math.min(1, move));
    const jumpHeld =
      down.has("Space") ||
      down.has("ArrowUp") ||
      down.has("KeyW") ||
      down.has("KeyZ") ||
      down.has("KeyK") ||
      holds.jump ||
      padJump;
    const jumpEdge = jumpHeld && !prevJump;
    prevJump = jumpHeld;
    const dropHeld = down.has("KeyS") || down.has("ArrowDown") || holds.down || padDown;
    return { move, jumpHeld, jumpEdge, dropHeld };
  }

  function tick(dt: number) {
    time += dt;
    trauma = Math.max(0, trauma - dt * 1.6);
    iframes = Math.max(0, iframes - dt);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]!;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 420 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (phase === "title") {
      if (edge("ArrowRight") || edge("KeyD")) loadLevel(levelIndex + 1, "title");
      else if (edge("ArrowLeft") || edge("KeyA")) loadLevel(levelIndex - 1, "title");
      else if (edge("Digit1")) loadLevel(0, "title");
      else if (edge("Digit2")) loadLevel(1, "title");
      else if (edge("Digit3")) loadLevel(2, "title");
      else if (edge("Enter") || edge("Space")) enterPlay(levelIndex);
    } else if (phase === "pause") {
      if (edge("Escape") || edge("KeyP") || edge("Enter")) {
        phase = "play";
        emitHud();
      }
    } else if (phase === "dead") {
      deadT -= dt;
      if (edge("Enter") || edge("Space") || deadT <= 0) respawn();
      else if (edge("KeyR")) restart();
    } else if (phase === "clear") {
      if (edge("Enter") || edge("Space")) {
        enterPlay(levelIndex + 1);
      }
    } else if (phase === "finale") {
      if (edge("Enter") || edge("Space")) {
        runCoins = 0;
        loadLevel(0, "title");
      }
    } else if (phase === "play") {
      sinceStart += dt;
      if (edge("Escape") || edge("KeyP")) {
        phase = "pause";
        emitHud();
      } else if (edge("KeyR")) {
        restart();
      } else {
        const wasGrounded = body.grounded;
        const vyBefore = body.vy;
        const cols = colliders(time);
        const kind = stepBody(body, cols, readInput(), dt);
        if (body.x < 0) {
          body.x = 0;
          body.vx = 0;
        }
        if (body.x + body.w > level.w) {
          body.x = level.w - body.w;
          body.vx = 0;
        }
        if (kind === "jump") {
          audio.jump();
          burst(body.x + body.w / 2, body.y + body.h, PAL.cream, 5, 70);
        } else if (kind === "djump") {
          audio.djump();
          burst(body.x + body.w / 2, body.y + body.h / 2, PAL.teal, 8, 120);
        }
        if (!wasGrounded && body.grounded && vyBefore > 520) {
          if (!reduce) trauma = Math.max(trauma, 0.22);
          burst(body.x + body.w / 2, body.y + body.h, PAL.mossLit, 4, 50);
        }
        if (body.grounded && Math.abs(body.vx) > 80) {
          runCycle += Math.abs(body.vx) * dt * 0.05;
          if (!reduce && Math.floor(runCycle) !== Math.floor(runCycle - Math.abs(body.vx) * dt * 0.05)) {
            particles.push({
              x: body.x + body.w / 2,
              y: body.y + body.h,
              vx: -body.facing * 20,
              vy: -10,
              life: 0.25,
              max: 0.25,
              color: PAL.cream,
              s: 2,
            });
          }
        }

        const foot = body.y + body.h;
        if (iframes <= 0 && (foot > level.killY || hitHazard())) die();
        else {
          for (const c of level.coins) {
            if (coins.has(c.id)) continue;
            const cx = body.x + body.w / 2;
            const cy = body.y + body.h / 2;
            if ((cx - c.x) ** 2 + (cy - c.y) ** 2 < 32 * 32) {
              coins.add(c.id);
              audio.coin();
              burst(c.x, c.y, PAL.amber, 8, 110);
              emitHud();
            }
          }
          for (const cp of level.checkpoints) {
            if (lit.has(cp.id)) continue;
            if (near(cp.x, cp.y - 36, 36, 70)) {
              lit.add(cp.id);
              spawn = { x: cp.x - body.w / 2, y: cp.y - body.h };
              audio.check();
              burst(cp.x, cp.y - 48, PAL.teal, 8, 90);
            }
          }
          if (near(level.goal.x, level.goal.y - 46, 40, 92)) win();
        }

        const look = body.facing * 78;
        const tx = body.x + body.w / 2 + look - viewW / 2;
        const ty = body.y + 8 - viewH * 0.58;
        const k = 1 - Math.exp(-7 * dt);
        cam.x += (tx - cam.x) * k;
        cam.y += (ty - cam.y) * k;
        clampCamera();
      }
    }

    prevDown = new Set(activeKeys());
    emitHud();
  }

  function near(x: number, y: number, hw: number, hh: number) {
    const cx = body.x + body.w / 2;
    const cy = body.y + body.h / 2;
    return Math.abs(cx - x) < hw && Math.abs(cy - y) < hh;
  }

  function hitHazard() {
    const box = { x: body.x + 3, y: body.y + 6, w: body.w - 6, h: body.h - 8 };
    return level.hazards.some(
      (h) => box.x < h.x + h.w && box.x + box.w > h.x && box.y < h.y + h.h && box.y + box.h > h.y,
    );
  }

  function draw() {
    measure();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    const sky = ctx.createLinearGradient(0, 0, 0, cssH);
    sky.addColorStop(0, PAL.sky0);
    sky.addColorStop(0.42, PAL.sky1);
    sky.addColorStop(0.7, PAL.sky2);
    sky.addColorStop(0.86, PAL.sky3);
    sky.addColorStop(1, PAL.sky4);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, cssW, cssH);

    const shake = reduce ? 0 : trauma * trauma;
    const sox = Math.sin(time * 73) * 9 * shake;
    const soy = Math.cos(time * 61) * 7 * shake;
    ctx.save();
    ctx.translate(sox, soy);
    const camX = Math.round(cam.x);
    const camY = Math.round(cam.y);
    ctx.translate(-camX, -camY);

    drawBackdrop(ctx, camX, level);
    drawPit(ctx, level);

    for (const s of level.solids) drawBlock(ctx, s, false);
    for (const m of level.movers) drawBlock(ctx, moverRect(m, time), true);

    if (sprites.spike?.complete && sprites.spike.naturalWidth) {
      for (const h of level.hazards) drawSpike(ctx, sprites.spike, h);
    } else {
      for (const h of level.hazards) drawSpikeFallback(ctx, h);
    }

    for (const c of level.coins) {
      if (coins.has(c.id)) continue;
      drawCoin(ctx, sprites.coin, c.x, c.y + Math.sin(time * 3 + c.x) * 3, time);
    }

    for (const cp of level.checkpoints) {
      drawLantern(ctx, sprites.lantern, cp.x, cp.y, lit.has(cp.id), time);
    }
    drawFlag(ctx, sprites.flag, level.goal.x, level.goal.y, time);

    for (const sign of level.signs) drawSign(ctx, sign.x, sign.y, sign.text);

    if (!(iframes > 0 && Math.floor(time * 16) % 2 === 0)) drawHero(ctx, sprites, body, time, runCycle);

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.s, p.s);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    const vg = ctx.createRadialGradient(cssW / 2, cssH * 0.55, cssW * 0.2, cssW / 2, cssH * 0.5, cssW * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(8,10,16,0.38)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, cssW, cssH);
  }

  function frame(ts: number) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      tick(STEP);
      acc -= STEP;
      steps += 1;
    }
    draw();
    raf = requestAnimationFrame(frame);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.repeat) return;
    keys.add(e.code);
    if (
      e.code.startsWith("Arrow") ||
      e.code === "Space" ||
      ["KeyW", "KeyA", "KeyS", "KeyD", "KeyZ", "KeyK", "KeyR", "KeyP"].includes(e.code)
    ) {
      e.preventDefault();
    }
  }
  function onKeyUp(e: KeyboardEvent) {
    keys.delete(e.code);
  }
  function clearKeys() {
    keys.clear();
    holds.left = holds.right = holds.jump = holds.down = false;
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clearKeys);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearKeys();
    else audio.unlock();
  });

  window.__controlsTest = {
    getX: () => body.x,
    getY: () => body.y,
    getVx: () => body.vx,
    getFacing: () => body.facing,
    getPhase: () => phase,
    setKeys(codes: string[]) {
      qa = new Set(codes);
    },
  };

  measure();
  snapCamera();
  emitHud();
  raf = requestAnimationFrame(frame);

  return {
    pick(index: number) {
      audio.unlock();
      loadLevel(index, "title");
    },
    startPicked() {
      enterPlay(levelIndex);
    },
    start(index: number) {
      enterPlay(index);
    },
    resume() {
      if (phase === "pause") {
        latchJump();
        phase = "play";
        emitHud();
      }
    },
    pause() {
      if (phase === "play") {
        phase = "pause";
        emitHud();
      }
    },
    respawn() {
      respawn();
    },
    restart() {
      restart();
    },
    next() {
      if (phase === "clear") enterPlay(levelIndex + 1);
      else if (phase === "finale") {
        runCoins = 0;
        loadLevel(0, "title");
      }
    },
    toTitle() {
      loadLevel(levelIndex, "title");
    },
    toggleMute() {
      save.mute = !save.mute;
      audio.setMuted(save.mute);
      writeSave(save);
      emitHud();
    },
    setHold(which, on) {
      holds[which] = on;
      if (on) audio.unlock();
    },
    destroy() {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearKeys);
      if (window.__controlsTest) delete window.__controlsTest;
    },
  };
}

function drawBackdrop(ctx: CanvasRenderingContext2D, camX: number, level: Level) {
  ctx.fillStyle = "#1a2433";
  for (let i = 0; i < 8; i++) {
    const x = i * 520 - ((camX * 0.25) % 520) - 200;
    ctx.beginPath();
    ctx.moveTo(x, level.h);
    ctx.lineTo(x + 80, 280);
    ctx.lineTo(x + 180, 340);
    ctx.lineTo(x + 280, 220);
    ctx.lineTo(x + 420, level.h);
    ctx.fill();
  }
  ctx.fillStyle = "#243246";
  for (let i = 0; i < 10; i++) {
    const x = i * 380 - ((camX * 0.45) % 380) - 120;
    ctx.beginPath();
    ctx.moveTo(x, level.h * 0.86);
    ctx.lineTo(x + 70, 420);
    ctx.lineTo(x + 150, 470);
    ctx.lineTo(x + 250, 390);
    ctx.lineTo(x + 340, level.h * 0.86);
    ctx.fill();
  }
}

function drawPit(ctx: CanvasRenderingContext2D, level: Level) {
  ctx.fillStyle = "#140c10";
  ctx.fillRect(0, level.killY - 20, level.w, level.h - level.killY + 40);
  ctx.fillStyle = "#e25b45";
  for (let x = 0; x < level.w; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, level.killY + 8);
    ctx.lineTo(x + 14, level.killY - 16);
    ctx.lineTo(x + 28, level.killY + 8);
    ctx.fill();
  }
}

function drawBlock(ctx: CanvasRenderingContext2D, s: Collider, mover: boolean) {
  const h = s.oneway ? 30 : s.h;
  ctx.fillStyle = mover ? "#4d5c56" : PAL.stoneDeep;
  ctx.beginPath();
  ctx.roundRect(s.x, s.y, s.w, h, 6);
  ctx.fill();
  if (!s.oneway && h > 36) {
    ctx.fillStyle = PAL.stone;
    ctx.fillRect(s.x + 3, s.y + 16, s.w - 6, Math.min(18, h - 20));
  }
  ctx.fillStyle = PAL.moss;
  ctx.fillRect(s.x + 2, s.y, s.w - 4, 9);
  ctx.fillStyle = PAL.mossLit;
  ctx.fillRect(s.x + 8, s.y + 2, Math.max(8, s.w - 20), 3);
  if (mover) {
    ctx.fillStyle = PAL.amber;
    ctx.fillRect(s.x + 10, s.y + 14, 12, 7);
    ctx.fillRect(s.x + s.w - 22, s.y + 14, 12, 7);
  }
  ctx.strokeStyle = PAL.ink;
  ctx.lineWidth = 3;
  ctx.stroke();
}

function drawSpike(ctx: CanvasRenderingContext2D, img: HTMLImageElement, h: Collider) {
  const destW = h.w * 1.35;
  const destH = destW * (img.height / img.width) * 0.72;
  const gap = destH * (45 / 384);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, h.x + h.w / 2 - destW / 2, h.y + h.h - destH + gap, destW, destH);
}

function drawSpikeFallback(ctx: CanvasRenderingContext2D, h: Collider) {
  ctx.fillStyle = PAL.coral;
  const n = Math.max(2, Math.round(h.w / 22));
  for (let i = 0; i < n; i++) {
    const x = h.x + (i * h.w) / n;
    ctx.beginPath();
    ctx.moveTo(x, h.y + h.h);
    ctx.lineTo(x + h.w / n / 2, h.y);
    ctx.lineTo(x + h.w / n, h.y + h.h);
    ctx.fill();
  }
}

function drawCoin(ctx: CanvasRenderingContext2D, frames: HTMLImageElement[], x: number, y: number, time: number) {
  const img = frames[Math.floor(time * 8) % frames.length];
  const s = 40;
  if (img?.complete && img.naturalWidth) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, x - s / 2, y - s / 2, s, s);
    return;
  }
  ctx.fillStyle = PAL.amber;
  ctx.beginPath();
  ctx.ellipse(x, y, 10, 12, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLantern(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  on: boolean,
  time: number,
) {
  if (on) {
    ctx.fillStyle = `rgba(240, 180, 41, ${0.25 + Math.sin(time * 5) * 0.08})`;
    ctx.beginPath();
    ctx.arc(x, y - 48, 36, 0, Math.PI * 2);
    ctx.fill();
  }
  const dest = 100;
  const gap = dest * (20 / 384);
  if (img?.complete && img.naturalWidth) {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, x - dest / 2, y - dest + gap, dest, dest);
  }
  if (!on) {
    ctx.fillStyle = "rgba(12,16,24,0.28)";
    ctx.fillRect(x - 16, y - 78, 32, 28);
  }
}

function drawFlag(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, x: number, y: number, time: number) {
  const dest = 138;
  const gap = dest * (20 / 384);
  if (img?.complete && img.naturalWidth) {
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(time * 2) * 0.02);
    ctx.drawImage(img, -dest * 0.42, -dest + gap, dest, dest);
    ctx.restore();
    return;
  }
  ctx.strokeStyle = PAL.cream;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 86);
  ctx.stroke();
  ctx.fillStyle = PAL.teal;
  ctx.beginPath();
  ctx.moveTo(x, y - 84);
  ctx.lineTo(x + 36, y - 70 + Math.sin(time * 4) * 3);
  ctx.lineTo(x, y - 54);
  ctx.fill();
}

function drawSign(ctx: CanvasRenderingContext2D, x: number, y: number, text: string) {
  ctx.font = "600 15px Outfit, 'Avenir Next', sans-serif";
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = "#2a2118";
  ctx.fillRect(x, y - 28, 4, 28);
  ctx.fillStyle = PAL.cream;
  ctx.beginPath();
  ctx.roundRect(x + 4, y - 36, w, 24, 4);
  ctx.fill();
  ctx.fillStyle = "#2a2118";
  ctx.fillText(text, x + 12, y - 19);
}

function drawHero(ctx: CanvasRenderingContext2D, sprites: SpriteBook, body: Body, time: number, runCycle: number) {
  const footX = body.x + body.w / 2;
  const footY = body.y + body.h;
  ctx.fillStyle = "rgba(8,10,16,0.35)";
  ctx.beginPath();
  ctx.ellipse(footX, footY, 14, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  let img: HTMLImageElement | undefined;
  if (!body.grounded && sprites.jump.length) {
    let i = 3;
    if (body.vy < -480) i = 0;
    else if (body.vy < -80) i = 1;
    else if (body.vy < 160) i = 2;
    img = sprites.jump[i];
  } else if (Math.abs(body.vx) > 28 && sprites.run.length) {
    img = sprites.run[Math.floor(runCycle) % 4];
  } else if (sprites.idle.length) {
    img = sprites.idle[Math.floor(time * 3.5) % 4];
  }

  const cell = 96;
  const squash = Math.max(-0.16, Math.min(0.14, -body.vy / 2000));
  if (img?.complete && img.naturalWidth) {
    const gap = cell * (19 / 256);
    ctx.save();
    ctx.translate(footX, footY);
    ctx.scale(body.facing, 1);
    ctx.scale(1 - squash * 0.4, 1 + squash);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, -cell / 2, -cell + gap, cell, cell);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(body.facing, 1);
  ctx.fillStyle = "#1d2430";
  ctx.fillRect(-10, -18, 9, 16);
  ctx.fillRect(2, -18, 9, 16);
  ctx.fillStyle = "#c46a4a";
  ctx.fillRect(-11, -8, 10, 8);
  ctx.fillRect(2, -8, 10, 8);
  ctx.fillStyle = PAL.cream;
  ctx.beginPath();
  ctx.roundRect(-14, -46, 28, 30, 8);
  ctx.fill();
  ctx.fillStyle = PAL.teal;
  ctx.fillRect(-6, -34, 16, 6);
  ctx.fillStyle = PAL.amber;
  ctx.beginPath();
  ctx.arc(12, -24, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function initialHud(): Hud {
  const level = LEVELS[0]!;
  const save = typeof localStorage === "undefined" ? { best: {}, mute: false } : loadSave();
  return {
    phase: "title",
    levelIndex: 0,
    levelName: level.name,
    blurb: level.blurb,
    hint: level.hint,
    showHint: false,
    coins: 0,
    coinTotal: level.coins.length,
    airJumps: 1,
    grounded: true,
    deaths: 0,
    best: save.best,
    muted: save.mute,
    runCoins: 0,
  };
}
