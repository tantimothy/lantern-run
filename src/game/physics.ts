export const TUNE = {
  w: 26,
  h: 44,
  maxRun: 285,
  accel: 2600,
  airAccel: 1700,
  friction: 2200,
  airDrag: 240,
  jumpV: -610,
  djumpV: -530,
  gravRise: 1480,
  gravFall: 2920,
  gravApex: 980,
  apexBand: 70,
  terminal: 840,
  coyote: 0.12,
  buffer: 0.13,
  jumpCut: 0.48,
};

export type Body = {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  grounded: boolean;
  oneway: boolean;
  rideId: string | null;
  coyote: number;
  buffer: number;
  airJumps: number;
  jumpHeld: boolean;
  cutDone: boolean;
  drop: number;
  facing: 1 | -1;
};

export type Collider = {
  x: number;
  y: number;
  w: number;
  h: number;
  oneway?: boolean;
  id?: string;
};

export type Input = {
  move: number;
  jumpHeld: boolean;
  jumpEdge: boolean;
  dropHeld: boolean;
};

export function createBody(x: number, y: number): Body {
  return {
    x,
    y,
    w: TUNE.w,
    h: TUNE.h,
    vx: 0,
    vy: 0,
    grounded: false,
    oneway: false,
    rideId: null,
    coyote: 0,
    buffer: 0,
    airJumps: 1,
    jumpHeld: false,
    cutDone: false,
    drop: 0,
    facing: 1,
  };
}

function overlaps(a: { x: number; y: number; w: number; h: number }, b: Collider) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function stepBody(b: Body, cols: Collider[], input: Input, dt: number): "jump" | "djump" | null {
  let kind: "jump" | "djump" | null = null;
  if (input.jumpEdge) b.buffer = TUNE.buffer;
  else b.buffer = Math.max(0, b.buffer - dt);

  const wasHeld = b.jumpHeld;
  b.jumpHeld = input.jumpHeld;

  if (input.dropHeld && b.grounded && b.oneway) {
    b.drop = 0.18;
    b.y += 4;
    b.grounded = false;
    b.oneway = false;
    b.rideId = null;
    b.vy = Math.max(b.vy, 80);
  }
  b.drop = Math.max(0, b.drop - dt);

  const groundJump = b.grounded || b.coyote > 0;
  if (b.buffer > 0 && groundJump) {
    b.vy = TUNE.jumpV;
    b.grounded = false;
    b.coyote = 0;
    b.buffer = 0;
    b.airJumps = 1;
    b.cutDone = false;
    b.oneway = false;
    b.rideId = null;
    kind = "jump";
  } else if (b.buffer > 0 && b.airJumps > 0 && !b.grounded) {
    b.vy = TUNE.djumpV;
    b.airJumps -= 1;
    b.buffer = 0;
    b.cutDone = false;
    kind = "djump";
  }

  if (wasHeld && !b.jumpHeld && b.vy < 0 && !b.cutDone) {
    b.vy *= TUNE.jumpCut;
    b.cutDone = true;
  }

  const accel = b.grounded ? TUNE.accel : TUNE.airAccel;
  if (input.move !== 0) {
    b.vx += input.move * accel * dt;
    b.facing = input.move > 0 ? 1 : -1;
  } else {
    const drag = (b.grounded ? TUNE.friction : TUNE.airDrag) * dt;
    if (Math.abs(b.vx) <= drag) b.vx = 0;
    else b.vx -= Math.sign(b.vx) * drag;
  }
  b.vx = Math.max(-TUNE.maxRun, Math.min(TUNE.maxRun, b.vx));

  let g = TUNE.gravFall;
  if (b.vy < 0) g = TUNE.gravRise;
  if (Math.abs(b.vy) < TUNE.apexBand) g = TUNE.gravApex;
  b.vy = Math.min(TUNE.terminal, b.vy + g * dt);

  const speed = Math.max(Math.abs(b.vx), Math.abs(b.vy));
  const steps = Math.max(1, Math.ceil((speed * dt) / 8));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) integrate(b, cols, h);

  if (b.grounded) {
    b.coyote = TUNE.coyote;
    b.airJumps = 1;
  } else {
    b.coyote = Math.max(0, b.coyote - dt);
  }
  return kind;
}

function integrate(b: Body, cols: Collider[], dt: number) {
  const prevBottom = b.y + b.h;
  b.x += b.vx * dt;
  for (const s of cols) {
    if (s.oneway) continue;
    if (!overlaps(b, s)) continue;
    if (prevBottom <= s.y + 3) continue;
    if (b.vx >= 0 && b.x + b.w > s.x && b.x < s.x) b.x = s.x - b.w;
    else if (b.vx <= 0 && b.x < s.x + s.w && b.x + b.w > s.x + s.w) b.x = s.x + s.w;
    else {
      const leftPen = b.x + b.w - s.x;
      const rightPen = s.x + s.w - b.x;
      b.x = leftPen < rightPen ? s.x - b.w : s.x + s.w;
    }
    b.vx = 0;
  }

  const bottomBefore = b.y + b.h;
  const topBefore = b.y;
  b.y += b.vy * dt;

  let land: Collider | null = null;
  let ceil: Collider | null = null;
  for (const s of cols) {
    if (!overlaps(b, s)) continue;
    const wasAbove = bottomBefore <= s.y + 3;
    if (s.oneway) {
      if (b.drop > 0 || b.vy < 0 || !wasAbove) continue;
      if (!land || s.y < land.y) land = s;
      continue;
    }
    if (b.vy >= 0 && wasAbove) {
      if (!land || s.y < land.y) land = s;
      continue;
    }
    if (b.vy < 0 && topBefore >= s.y + s.h - 3) {
      if (!ceil || s.y + s.h > ceil.y + ceil.h) ceil = s;
    }
  }

  b.grounded = false;
  b.oneway = false;
  b.rideId = null;
  if (land) {
    b.y = land.y - b.h;
    b.vy = 0;
    b.grounded = true;
    b.oneway = !!land.oneway;
    b.rideId = land.id ?? null;
  } else if (ceil) {
    b.y = ceil.y + ceil.h;
    if (b.vy < 0) b.vy = 0;
  }
}

const idleInput: Input = { move: 0, jumpHeld: false, jumpEdge: false, dropHeld: false };

export function feelReport() {
  const floor: Collider = { x: -200, y: 400, w: 8000, h: 80 };
  const settle = (b: Body) => {
    for (let i = 0; i < 20; i++) stepBody(b, [floor], idleInput, 1 / 60);
  };

  const run = createBody(0, 400 - TUNE.h);
  settle(run);
  for (let i = 0; i < 45; i++) stepBody(run, [floor], { ...idleInput, move: 1 }, 1 / 60);

  const single = createBody(run.x, run.y);
  single.vx = run.vx;
  single.grounded = true;
  single.coyote = TUNE.coyote;
  single.airJumps = 1;
  const x0 = single.x;
  const y0 = single.y;
  let peak = y0;
  let dist = 0;
  for (let i = 0; i < 200; i++) {
    stepBody(
      single,
      [floor],
      { move: 1, jumpHeld: true, jumpEdge: i === 0, dropHeld: false },
      1 / 60,
    );
    if (single.y < peak) peak = single.y;
    if (i > 2 && single.grounded) {
      dist = single.x - x0;
      break;
    }
  }

  const dbl = createBody(run.x, run.y);
  dbl.vx = run.vx;
  dbl.grounded = true;
  dbl.coyote = TUNE.coyote;
  dbl.airJumps = 1;
  const dx0 = dbl.x;
  let dPeak = dbl.y;
  let dDist = 0;
  let jumped = false;
  for (let i = 0; i < 240; i++) {
    const second = jumped && !dbl.grounded && dbl.vy > -40 && dbl.airJumps > 0 && i > 8;
    stepBody(
      dbl,
      [floor],
      { move: 1, jumpHeld: true, jumpEdge: i === 0 || second, dropHeld: false },
      1 / 60,
    );
    if (i === 0) jumped = true;
    if (dbl.y < dPeak) dPeak = dbl.y;
    if (i > 5 && dbl.grounded && dbl.airJumps === 1 && dbl.vy === 0 && i > 20) {
      dDist = dbl.x - dx0;
      break;
    }
  }

  const left = createBody(200, 400 - TUNE.h);
  settle(left);
  const lx = left.x;
  for (let i = 0; i < 30; i++) stepBody(left, [floor], { ...idleInput, move: -1 }, 1 / 60);

  return {
    speed: Math.round(run.vx),
    singleHeight: Math.round(y0 - peak),
    singleDist: Math.round(dist),
    doubleHeight: Math.round(y0 - dPeak),
    doubleDist: Math.round(dDist),
    leftDelta: Math.round(left.x - lx),
    facing: left.facing,
  };
}
