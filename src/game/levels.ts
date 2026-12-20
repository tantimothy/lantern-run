import type { Collider } from "@/game/physics";

export type Mover = {
  id: string;
  w: number;
  h: number;
  axis: "x" | "y";
  rangeA: number;
  rangeB: number;
  fixed: number;
  period: number;
  phase: number;
};

export type Coin = { id: string; x: number; y: number };
export type Checkpoint = { id: string; x: number; y: number };
export type Sign = { x: number; y: number; text: string };

export type Level = {
  id: string;
  name: string;
  blurb: string;
  hint: string;
  w: number;
  h: number;
  killY: number;
  spawn: { x: number; y: number };
  solids: Collider[];
  movers: Mover[];
  coins: Coin[];
  hazards: Collider[];
  checkpoints: Checkpoint[];
  goal: { x: number; y: number };
  signs: Sign[];
};

const ground = (x: number, y: number, w: number, h = 240): Collider => ({ x, y, w, h });
const slab = (x: number, y: number, w: number, h = 48): Collider => ({ x, y, w, h });
const one = (x: number, y: number, w: number): Collider => ({ x, y, w, h: 18, oneway: true });

export const LEVELS: Level[] = [
  {
    id: "first-flame",
    name: "First Flame",
    blurb: "Learn the weight of a short cliff.",
    hint: "A D or arrows run. Space jumps — jump again in the air.",
    w: 3520,
    h: 980,
    killY: 940,
    spawn: { x: 78, y: 716 },
    solids: [
      ground(0, 760, 680),
      ground(860, 760, 340),
      slab(1310, 700, 240),
      slab(1660, 630, 220),
      slab(2000, 700, 280),
      one(260, 664, 168),
      ground(2960, 740, 520, 240),
    ],
    movers: [
      {
        id: "span",
        w: 160,
        h: 22,
        axis: "x",
        rangeA: 2400,
        rangeB: 2760,
        fixed: 712,
        period: 3.2,
        phase: 0.3,
      },
    ],
    coins: [
      { id: "l1a", x: 344, y: 600 },
      { id: "l1b", x: 770, y: 690 },
      { id: "l1c", x: 1020, y: 690 },
      { id: "l1d", x: 1420, y: 630 },
      { id: "l1e", x: 1760, y: 560 },
      { id: "l1f", x: 2140, y: 630 },
      { id: "l1g", x: 2580, y: 640 },
      { id: "l1h", x: 3360, y: 660 },
    ],
    hazards: [{ x: 3180, y: 712, w: 108, h: 28 }],
    checkpoints: [{ id: "l1c1", x: 3060, y: 740 }],
    goal: { x: 3360, y: 740 },
    signs: [
      { x: 140, y: 708, text: "Run & jump" },
      { x: 1700, y: 578, text: "Jump again" },
    ],
  },
  {
    id: "twin-leap",
    name: "Twin Leap",
    blurb: "The far stone only answers a second jump.",
    hint: "Hold jump for height. Press jump again at the top.",
    w: 3760,
    h: 1080,
    killY: 1020,
    spawn: { x: 72, y: 736 },
    solids: [
      ground(0, 780, 420),
      slab(710, 780, 250),
      slab(1080, 710, 220),
      slab(1420, 640, 220),
      slab(2080, 520, 280),
      ground(3080, 660, 600, 420),
    ],
    movers: [
      {
        id: "lift",
        w: 150,
        h: 22,
        axis: "y",
        rangeA: 500,
        rangeB: 760,
        fixed: 1800,
        period: 3.8,
        phase: 0,
      },
      {
        id: "ferry",
        w: 156,
        h: 22,
        axis: "x",
        rangeA: 2480,
        rangeB: 2900,
        fixed: 600,
        period: 3.3,
        phase: 1.1,
      },
    ],
    coins: [
      { id: "l2a", x: 560, y: 660 },
      { id: "l2b", x: 820, y: 700 },
      { id: "l2c", x: 1180, y: 640 },
      { id: "l2d", x: 1520, y: 560 },
      { id: "l2e", x: 1880, y: 440 },
      { id: "l2f", x: 2200, y: 450 },
      { id: "l2g", x: 2700, y: 530 },
      { id: "l2h", x: 3480, y: 580 },
    ],
    hazards: [
      { x: 2460, y: 980, w: 620, h: 36 },
      { x: 3240, y: 632, w: 96, h: 28 },
    ],
    checkpoints: [{ id: "l2c1", x: 2220, y: 520 }],
    goal: { x: 3500, y: 660 },
    signs: [
      { x: 110, y: 728, text: "Two jumps" },
      { x: 2140, y: 468, text: "Ride across" },
    ],
  },
  {
    id: "thorn-gallery",
    name: "Thorn Gallery",
    blurb: "Drop through the ledges. Don’t miss the stone.",
    hint: "Hold S or Down to fall through thin ledges.",
    w: 4000,
    h: 1140,
    killY: 1100,
    spawn: { x: 70, y: 816 },
    solids: [
      ground(0, 860, 400, 280),
      one(470, 770, 156),
      one(700, 680, 156),
      one(500, 580, 168),
      one(740, 480, 186),
      slab(1060, 450, 300, 54),
      slab(1840, 540, 220, 50),
      slab(2620, 660, 270, 54),
      ground(3320, 520, 620, 620),
    ],
    movers: [
      {
        id: "g1",
        w: 146,
        h: 22,
        axis: "x",
        rangeA: 1460,
        rangeB: 1680,
        fixed: 490,
        period: 2.7,
        phase: 0.2,
      },
      {
        id: "g2",
        w: 154,
        h: 22,
        axis: "x",
        rangeA: 2140,
        rangeB: 2480,
        fixed: 620,
        period: 3.2,
        phase: 0.6,
      },
      {
        id: "g3",
        w: 142,
        h: 22,
        axis: "y",
        rangeA: 500,
        rangeB: 760,
        fixed: 3040,
        period: 3.5,
        phase: 0.4,
      },
    ],
    coins: [
      { id: "l3a", x: 548, y: 700 },
      { id: "l3b", x: 780, y: 610 },
      { id: "l3c", x: 590, y: 510 },
      { id: "l3d", x: 1200, y: 380 },
      { id: "l3e", x: 1580, y: 420 },
      { id: "l3f", x: 1940, y: 470 },
      { id: "l3g", x: 2300, y: 550 },
      { id: "l3h", x: 2740, y: 590 },
      { id: "l3i", x: 3620, y: 440 },
    ],
    hazards: [{ x: 1500, y: 1060, w: 1780, h: 36 }],
    checkpoints: [
      { id: "l3c1", x: 1200, y: 450 },
      { id: "l3c2", x: 2740, y: 660 },
    ],
    goal: { x: 3720, y: 520 },
    signs: [
      { x: 96, y: 808, text: "Down drops" },
      { x: 2680, y: 608, text: "Last span" },
    ],
  },
];

export function moverRect(m: Mover, time: number): Collider {
  const u = (Math.sin((time / m.period) * Math.PI * 2 + m.phase) + 1) / 2;
  const along = m.rangeA + (m.rangeB - m.rangeA) * u;
  return {
    id: m.id,
    oneway: true,
    w: m.w,
    h: m.h,
    x: m.axis === "x" ? along : m.fixed,
    y: m.axis === "y" ? along : m.fixed,
  };
}
