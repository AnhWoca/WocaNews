// Bộ hàm nền: RNG có hạt giống, easing, mép giấy gợn.
// Chuyển thể (TypeScript, rút gọn, đổi sang xuất SVG path) từ
// project/vendor/animate-kit/kit/core.js — MIT © cth9191 (xem LICENSE trong thư mục đó).

export type Pt = [number, number];

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash(...xs: Array<string | number>): number {
  let h = 2166136261 >>> 0;
  for (const x of xs) {
    const s = String(x);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h ^= 124;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function RNG(...xs: Array<string | number>) {
  const f = mulberry32(hash(...xs));
  return {
    f,
    r: (a: number, b: number) => a + (b - a) * f(),
    n: (amt: number) => (f() * 2 - 1) * amt,
    i: (a: number, b: number) => a + Math.floor(f() * (b - a + 1)),
    pick: <T,>(arr: T[]) => arr[Math.floor(f() * arr.length)],
  };
}

export const clamp = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a || 1));

export const EZ = {
  o2: (t: number) => 1 - (1 - clamp(t)) ** 2,
  o3: (t: number) => 1 - (1 - clamp(t)) ** 3,
  i2: (t: number) => clamp(t) ** 2,
  io: (t: number) => {
    t = clamp(t);
    return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  },
  back: (t: number) => {
    t = clamp(t) - 1;
    return 1 + 2.70158 * t * t * t + 1.70158 * t * t;
  },
};

const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function ellipsePts(cx: number, cy: number, rx: number, ry: number, n = 48): Pt[] {
  const P: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (TAU * i) / n;
    P.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return P;
}

export function rrectPts(x: number, y: number, w: number, h: number, r: number, n = 5): Pt[] {
  r = Math.min(r, w / 2, h / 2);
  const P: Pt[] = [];
  const cs: Array<[number, number, number]> = [
    [x + w - r, y + r, -Math.PI / 2],
    [x + w - r, y + h - r, 0],
    [x + r, y + h - r, Math.PI / 2],
    [x + r, y + r, Math.PI],
  ];
  for (const [cx, cy, a0] of cs)
    for (let i = 0; i <= n; i++) {
      const a = a0 + ((Math.PI / 2) * i) / n;
      P.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  return P;
}

function resample(P: Pt[], closed: boolean, step: number): Pt[] {
  const out: Pt[] = [];
  const n = P.length;
  const m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = P[i];
    const b = P[(i + 1) % n];
    const k = Math.max(1, Math.ceil(dist(a, b) / step));
    for (let j = 0; j < k; j++) out.push([a[0] + ((b[0] - a[0]) * j) / k, a[1] + ((b[1] - a[1]) * j) / k]);
  }
  if (!closed) out.push(P[n - 1]);
  return out;
}

/** Mép giấy cắt tay: dịch điểm theo pháp tuyến bằng sóng sin có hạt giống. `boil` đổi hạt giống để mép "sôi" nhẹ. */
export function wobble(P: Pt[], closed: boolean, amt: number, key: string, boil = 0, step = 9): Pt[] {
  if (amt <= 0) return P;
  const Q = resample(P, closed, step);
  const n = Q.length;
  const R = RNG('wob', key, boil);
  const f1 = R.r(0.012, 0.03);
  const f2 = R.r(0.05, 0.1);
  const p1 = R.r(0, TAU);
  const p2 = R.r(0, TAU);
  const out: Pt[] = new Array(n);
  let s = 0;
  for (let i = 0; i < n; i++) {
    const a = Q[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
    const b = Q[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const nx = a[1] - b[1];
    const ny = b[0] - a[0];
    const l = Math.hypot(nx, ny) || 1;
    if (i) s += dist(Q[i - 1], Q[i]);
    const o = amt * (0.75 * Math.sin(s * f1 + p1) + 0.35 * Math.sin(s * f2 + p2));
    out[i] = [Q[i][0] + (nx / l) * o, Q[i][1] + (ny / l) * o];
  }
  return out;
}

export function toPath(P: Pt[], closed = true): string {
  if (!P.length) return '';
  let d = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;
  for (let i = 1; i < P.length; i++) d += `L${P[i][0].toFixed(1)},${P[i][1].toFixed(1)}`;
  return closed ? d + 'Z' : d;
}

/** Khung "on twos": giữ mỗi tư thế `step` khung để ra cảm giác stop-motion. */
export const stepFrame = (frame: number, step: number) => Math.floor(frame / step) * step;
