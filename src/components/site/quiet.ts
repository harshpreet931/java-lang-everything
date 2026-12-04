// one small white line object on the book-colour field: real 3d hairlines, projected and turned in canvas 2d.
// the hero draws a fat jar holding a jar holding a jar, down to one amber dot: Object. the floor (Footer.tsx)
// draws only the bottom of that: one small jar, one Object. t = 0 is the pose for the still (reduced motion).

export type Variant = "hero" | "floor";

const TAU = Math.PI * 2;
const cs = Math.cos;
const sn = Math.sin;
const HOT = "#f0b453";
const WHITE = "#fff";
const K = 0.7; // jars are taller than they are wide
// the jar, in its own units (wall radius 1): a rounded foot, a straight wall, a soft shoulder into the neck,
// and a lid that overhangs the neck a little. the profile is smooth, so its silhouette is too.
const FOOT = 0.1; // the radius of the rounded foot
const WALL = 1.16; // where the shoulder starts
const NECK = 1.48; // where the shoulder meets the lid
const RN = 0.78; // the neck's radius under the lid
const LR = 0.83; // the lid's radius
const LT = 1.7; // the top of the lid
// [height, radius, dr/dy] from the top of the foot to the neck (silhouette() walks the foot itself)
const SIDE: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let i = 1; i <= 16; i++) out.push([FOOT + ((WALL - FOOT) * i) / 16, 1, 0]);
  for (let i = 1; i <= 40; i++) {
    const u = i / 40, q = 1 - RN, h = NECK - WALL;
    out.push([WALL + h * u, 1 - q * (1 - Math.cos((u * Math.PI) / 2)), (-q * (Math.PI / 2) * Math.sin((u * Math.PI) / 2)) / h]);
  }
  return out;
})();

type V3 = [number, number, number];
type P = [number, number, number]; // screen x, y, depth
type F = (p: V3) => V3;

export function createQuiet(canvas: HTMLCanvasElement, variant: Variant) {
  const ctx = canvas.getContext("2d")!;
  let W = 0;
  let H = 0;
  let DPR = 1;
  let yaw = 0;
  let pitch = 0.34;
  let S = 60;
  let CX = 0;
  let CY = 0;
  let mono = "monospace";
  let thin = 1; // strokes get a touch heavier on small screens
  let fieldColour = "#b0305f"; // the field behind the canvas, read from css

  function proj(p: V3): P {
    const ca = cs(yaw), sa = sn(yaw), cb = cs(pitch), sb = sn(pitch);
    const x1 = p[0] * ca + p[2] * sa, z1 = -p[0] * sa + p[2] * ca;
    const y2 = p[1] * cb - z1 * sb, z2 = p[1] * sb + z1 * cb;
    return [CX + x1 * S, CY - y2 * S, z2];
  }
  // a local frame: scale, a yaw of its own, an offset
  const frame =
    (s: number, a: number, o: V3, parent?: F): F =>
    (p) => {
      const x = p[0] * s, y = p[1] * s, z = p[2] * s;
      const r: V3 = [x * cs(a) + z * sn(a) + o[0], y + o[1], -x * sn(a) + z * cs(a) + o[2]];
      return parent ? parent(r) : r;
    };
  function seg(a: P, b: P, alpha: number, w = 1.25) {
    if (alpha <= 0) return;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = w * thin;
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]);
    ctx.lineTo(b[0], b[1]);
    ctx.stroke();
  }
  function path(pts: P[], alpha: number, w = 1.25) {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = w * thin;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.stroke();
  }
  // does the surface at local point p with local normal n face us
  function faces(f: F, p: V3, n: V3) {
    const a = proj(f(p)), b = proj(f([p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01]));
    return b[2] - a[2] > 0;
  }
  // every jar part is a circle about a vertical axis, so the geometry is exact. phi is the angle on a circle
  // measured from the viewer: 0 is its right edge on screen, pi/2 the point nearest us, pi its left edge.
  // arcs are split at exactly those angles, so their ends always meet the outline, at any turn.
  type Circle = { c: V3; R: number; off: number };
  function circle(f: F, y: number, r: number): Circle {
    const c = f([0, y, 0]), e = f([r, y, 0]);
    return { c, R: Math.hypot(e[0] - c[0], e[2] - c[2]), off: Math.atan2(e[2] - c[2], e[0] - c[0]) };
  }
  const phiOf = (C: Circle, t: number) => t + C.off - yaw; // a local angle on the jar, as seen from here
  function on(C: Circle, phi: number): P {
    const a = yaw + phi;
    return proj([C.c[0] + C.R * cs(a), C.c[1], C.c[2] + C.R * sn(a)]);
  }
  function arcPts(C: Circle, p0: number, p1: number) {
    const n = Math.max(6, Math.ceil((Math.abs(p1 - p0) / TAU) * 160)), pts: P[] = [];
    for (let i = 0; i <= n; i++) pts.push(on(C, p0 + ((p1 - p0) * i) / n));
    return pts;
  }
  function arc(C: Circle, p0: number, p1: number, alpha: number, w: number) {
    if (alpha > 0 && p1 > p0) path(arcPts(C, p0, p1), alpha, w);
  }
  // the parts of [p0, p1] on the near half of a wall, (0, pi) give or take whole turns
  function near(p0: number, p1: number): [number, number][] {
    const out: [number, number][] = [];
    for (let n = Math.floor(p0 / TAU) - 1; n <= Math.ceil(p1 / TAU) + 1; n++) {
      const lo = Math.max(p0, n * TAU), hi = Math.min(p1, n * TAU + Math.PI);
      if (hi > lo) out.push([lo, hi]);
    }
    return out;
  }
  // paint a shape in the field colour: paper and lids are opaque, so what is behind them goes
  function cover(pts: P[], alpha = 1) {
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    ctx.closePath();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fieldColour;
    ctx.fill();
    ctx.globalAlpha = 0.08 * alpha; // the pool of light the jar stands in falls on it too
    ctx.fillStyle = WHITE;
    ctx.fill();
  }
  // the true outline of the jar's side: where the surface turns edge-on to us. on a ring whose radius changes
  // at rate dR/dY that is at sin(phi) = dR/dY * tan(pitch), so the rounded foot gives the curved bottom edge
  // and the shoulder its soft turn into the neck, with no kinks.
  function silhouette(f: F, A: number, w: number) {
    const kk = circle(f, 0, 1).R / (f([0, 1, 0])[1] - f([0, 0, 0])[1]), tb = Math.tan(pitch);
    let L: P[] = [], R: P[] = [];
    const flush = () => {
      if (L.length + R.length > 1) path([...L.reverse(), ...R], A, w);
      L = [];
      R = [];
    };
    // the foot, walked by the angle of its outline point: from the front (pi/2) round to the sides (0). this puts
    // the lowest point exactly at the front, so the bottom is one curve with no flat chord
    for (let i = 0; i <= 40; i++) {
      const a = (Math.PI / 2) * (1 - i / 40), th = Math.atan2(kk * tb, sn(a));
      const C = circle(f, FOOT * (1 - cs(th)), 1 - FOOT + FOOT * sn(th));
      R.push(on(C, a));
      L.push(on(C, Math.PI - a));
    }
    for (const [y, r, d] of SIDE) {
      if (y <= FOOT) continue;
      const k = kk * d * tb;
      if (Math.abs(k) > 1) {
        flush();
        continue;
      }
      const a = Math.asin(k), C = circle(f, y, r);
      R.push(on(C, a));
      L.push(on(C, Math.PI - a));
    }
    flush();
  }
  // text wrapped on a cylinder, one glyph at a time
  function wrapText(f: F, str: string, r: number, y: number, a0: number, step: number, px: number, alpha: number) {
    ctx.save();
    ctx.fillStyle = WHITE;
    ctx.font = `500 ${px}px ${mono}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    [...str].forEach((ch, i) => {
      const t = a0 + i * step, p: V3 = [r * cs(t), y, r * sn(t)];
      if (!faces(f, p, [cs(t), 0, sn(t)])) return;
      const d = 0.02 * Math.sign(step);
      const s = proj(f(p)), u = proj(f([r * cs(t + d), y, r * sn(t + d)])), v = proj(f([r * cs(t), y + 0.02, r * sn(t)]));
      const ux = (u[0] - s[0]) / (0.02 * r * S), uy = (u[1] - s[1]) / (0.02 * r * S);
      const vx = (s[0] - v[0]) / (0.02 * S), vy = (s[1] - v[1]) / (0.02 * S);
      const m = Math.hypot(ux, uy);
      if (!(m > 0.18) || ![vx, vy].every(Number.isFinite)) return;
      ctx.globalAlpha = alpha * Math.min(1, (m - 0.18) * 2.5);
      ctx.setTransform(DPR * ux, DPR * uy, DPR * vx, DPR * vy, DPR * s[0], DPR * s[1]);
      ctx.fillText(ch, 0, 0);
    });
    ctx.restore();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  type Label = { c: number; span: number; text: string; step: number; px: number };
  function jar(f: F, o: { w: number; a: number; label?: Label; glint?: boolean }) {
    const w = o.w, A = o.a;
    // seen through the glass: the back of the foot and of the shoulder
    arc(circle(f, FOOT, 1), Math.PI, TAU, A * 0.3, w);
    arc(circle(f, WALL, 1), Math.PI, TAU, A * 0.14, w * 0.8);
    if (o.glint) {
      // a stroke of light on the glass that stays put while the jar turns (under the label: paper doesn't shine)
      const top = proj(f([0, 1.05, 0])), r = circle(f, 1.05, 1).R * S;
      ctx.globalAlpha = A * 0.5;
      ctx.lineWidth = w * 1.6 * thin;
      const gx = top[0] + r * 0.8, gy = top[1] + r * 0.1;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx, gy + r * 0.55);
      ctx.moveTo(gx, gy + r * 0.72);
      ctx.lineTo(gx, gy + r * 0.8);
      ctx.stroke();
    }
    if (o.label) {
      // a paper label wrapped round the wall. only its near side is drawn, filled so the jars inside pass behind it
      const L = o.label, Cb = circle(f, 0.36, 1), Ct = circle(f, 1.0, 1);
      const p0 = phiOf(Ct, L.c - L.span / 2), p1 = phiOf(Ct, L.c + L.span / 2);
      for (const [lo, hi] of near(p0, p1)) {
        // a sliver at the edge fades with its size, so the label slips round the jar instead of leaving ticks
        const v = Math.min(1, (hi - lo) / 0.35);
        cover([...arcPts(Ct, lo, hi), ...arcPts(Cb, lo, hi).reverse()], v);
        arc(Ct, lo, hi, A * v, w);
        arc(Cb, lo, hi, A * v, w);
      }
      for (const p of [p0, p1]) {
        // an end seen side-on fades out as it reaches the outline
        const v = sn(p);
        if (v > 0.15) path([on(Cb, p), on(Ct, p)], A * Math.min(1, (v - 0.15) * 4), w);
      }
      const st = L.c + ((L.text.length - 1) * L.step) / 2;
      wrapText(f, L.text, 1, 0.74, st, -L.step, L.px, A);
      const Cu = circle(f, 0.54, 1);
      for (const [lo, hi] of near(phiOf(Cu, st - L.step * 4.2), phiOf(Cu, st + L.step * 0.4))) arc(Cu, lo, hi, A * 0.9, w * 0.8);
    }
    // the outline last among the glass, so nothing paints over it
    silhouette(f, A, w);
    // the lid is opaque: cover its shape (it hides the neck and the jar's back), then draw it
    const B = circle(f, NECK, LR), T = circle(f, LT, LR);
    cover([...arcPts(B, 0, Math.PI), ...arcPts(T, Math.PI, TAU)]);
    for (let k = 0; k < 40; k++) {
      // the knurl turns with the jar and fades out before the edge
      const p = phiOf(B, (k / 40) * TAU), v = sn(p);
      if (v > 0.1) path([on(circle(f, NECK + 0.03, LR), p), on(circle(f, LT - 0.03, LR), p)], A * 0.5 * Math.min(1, (v - 0.1) * 4), w * 0.75);
    }
    arc(B, 0, Math.PI, A, w);
    path([on(B, 0), on(T, 0)], A, w);
    path([on(B, Math.PI), on(T, Math.PI)], A, w);
    arc(T, 0, TAU, A, w);
    arc(circle(f, LT, LR * 0.8), 0, TAU, A * 0.6, w * 0.8);
  }
  // the one tiny label each object gets, on an amber leader
  function leader(x: number, y: number, lx: number, ly: number, txt: string, a: number) {
    ctx.save();
    ctx.globalAlpha = a;
    ctx.strokeStyle = HOT;
    ctx.fillStyle = WHITE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(lx + 22, ly);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    ctx.font = `500 10.5px ${mono}`;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(txt, lx - 5, ly + 0.5);
    ctx.restore();
  }
  function object(x: number, y: number, r: number) {
    ctx.globalAlpha = 1;
    ctx.fillStyle = HOT;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fill();
  }

  // the hero: fat.jar holding lib.jar holding a jar holding Object. one full turn every 22 s
  function hero(t: number) {
    const T = 22, Y0 = -0.5;
    yaw = Y0 + (TAU * t) / T;
    pitch = 0.34 + 0.05 * sn((TAU * t) / T);
    const outer: F = (p) => [p[0] * K, p[1], p[2] * K];
    const front = -Y0 + Math.PI / 2;
    // inside out, so the outer jar's paper label passes in front of the jars it holds
    const mid = frame(0.48, -1.4, [0.24, 0.012, 0.12], outer);
    const inner = frame(0.42, 2.2, [0, 0.02, 0], mid);
    jar(inner, { w: 1, a: 0.9 });
    jar(mid, { w: 1.15, a: 0.95 });
    jar(outer, { w: 1.3, a: 1, glint: true, label: { c: front - 0.5, span: 1.7, text: "fat.jar", step: 0.118, px: 11.5 } });
    const o = proj(inner([0, 0.5, 0]));
    object(o[0], o[1], Math.max(2.6, S * 0.045));
    leader(o[0] - 5, o[1] + 2, CX - S * 0.95, CY + S * 0.34, "Object", 1);
  }
  // the floor: the bottom of the jars. one small jar, one Object, turning the other way, slower
  function floor(t: number) {
    const T = 30, Y0 = 0.6;
    yaw = Y0 - (TAU * t) / T;
    pitch = 0.3 + 0.04 * sn((TAU * t) / T);
    const f: F = (p) => [p[0] * K, p[1], p[2] * K];
    jar(f, { w: 1.25, a: 1, glint: true });
    const o = proj(f([0, 0.42, 0]));
    object(o[0], o[1], Math.max(3.2, S * 0.09));
    leader(o[0] - 6, o[1] + 2, CX - S * 1.15, CY + S * 0.18, "Object", 1);
  }

  return {
    size() {
      const r = canvas.getBoundingClientRect();
      DPR = Math.min(2, window.devicePixelRatio || 1);
      W = r.width;
      H = r.height;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      mono = getComputedStyle(canvas).fontFamily || "monospace";
      thin = W < 360 ? 1.2 : 1;
      fieldColour = getComputedStyle(canvas).getPropertyValue("--field").trim() || fieldColour;
    },
    render(t: number) {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = WHITE;
      ctx.lineJoin = ctx.lineCap = "round";
      S = H / 3.0;
      CX = W / 2;
      CY = H / 2 + 0.9 * S * 0.94;
      if (variant === "hero") hero(t);
      else floor(t);
      ctx.globalAlpha = 1;
    },
  };
}
