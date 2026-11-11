// Deterministic RNG, tapered heart hurtbox, 50x50 graze ring, convex SAT
// collision primitives, and inverse-rotation OBB arena clamping.

export const DEG_TO_RAD = Math.PI / 180;

export function createRng(seed = 0x5f3759df) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = Math.imul(state ^ (state >>> 15), 1 | state);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + (max - min) * this.next();
    },
    int(min, maxInclusive) {
      return Math.floor(this.range(min, maxInclusive + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    sign() {
      return this.next() < 0.5 ? -1 : 1;
    },
  };
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function lerpAngleDeg(a, b, t) {
  let diff = ((b - a + 540) % 360) - 180;
  if (diff < -180) diff += 360;
  return a + diff * t;
}

export function rotatePoint(x, y, cx, cy, angleDeg) {
  if (!angleDeg) return {x, y};
  const rad = angleDeg * DEG_TO_RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = x - cx;
  const dy = y - cy;
  return {
    x: cx + dx * c - dy * s,
    y: cy + dx * s + dy * c,
  };
}

// DELTARUNE spr_dodgeheartmask-inspired tapered convex core around soul centre.
// Visible sprite is 16x16 (centre at x+8, y+8); the tapered core insets the
// upper cheeks (width 9px) and narrows to a 3px tip so diagonal skims graze
// fairly instead of registering cheap corner hits.
const HEART_LOCAL = [
  {x: -4.5, y: -5.0},
  {x:  4.5, y: -5.0},
  {x:  4.5, y:  0.5},
  {x:  1.6, y:  5.5},
  {x: -1.6, y:  5.5},
  {x: -4.5, y:  0.5},
];

export function heartPolygon(cx, cy, angleDeg = 0) {
  if (!angleDeg) {
    return HEART_LOCAL.map(p => ({x: cx + p.x, y: cy + p.y}));
  }
  const rad = angleDeg * DEG_TO_RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return HEART_LOCAL.map(p => ({
    x: cx + p.x * c - p.y * s,
    y: cy + p.x * s + p.y * c,
  }));
}

// 50x50 Deltarune obj_grazebox ring centred on the soul.
export function grazePolygon(cx, cy, halfExtent = 25) {
  return [
    {x: cx - halfExtent, y: cy - halfExtent},
    {x: cx + halfExtent, y: cy - halfExtent},
    {x: cx + halfExtent, y: cy + halfExtent},
    {x: cx - halfExtent, y: cy + halfExtent},
  ];
}

export function obbPolygon(cx, cy, hw, hh, angleDeg = 0) {
  const rad = angleDeg * DEG_TO_RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const ux = hw * c;
  const uy = hw * s;
  const vx = -hh * s;
  const vy = hh * c;
  return [
    {x: cx - ux - vx, y: cy - uy - vy},
    {x: cx + ux - vx, y: cy + uy - vy},
    {x: cx + ux + vx, y: cy + uy + vy},
    {x: cx - ux + vx, y: cy - uy + vy},
  ];
}

function projectPolygon(poly, ax, ay) {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < poly.length; i++) {
    const d = poly[i].x * ax + poly[i].y * ay;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return {min, max};
}

function hasSeparatingAxis(polyA, polyB) {
  for (let i = 0; i < polyA.length; i++) {
    const p1 = polyA[i];
    const p2 = polyA[(i + 1) % polyA.length];
    const ex = p2.x - p1.x;
    const ey = p2.y - p1.y;
    const len = Math.hypot(ex, ey);
    if (len < 1e-6) continue;
    const ax = -ey / len;
    const ay = ex / len;
    const a = projectPolygon(polyA, ax, ay);
    const b = projectPolygon(polyB, ax, ay);
    if (a.max < b.min || b.max < a.min) return true;
  }
  return false;
}

export function polygonsIntersect(polyA, polyB) {
  return !hasSeparatingAxis(polyA, polyB) && !hasSeparatingAxis(polyB, polyA);
}

export function pointInConvexPolygon(px, py, poly) {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const cross = (b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x);
    if (Math.abs(cross) < 1e-6) continue;
    const s = cross > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return false;
  }
  return true;
}

export function distSqPointToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-8) {
    const ex = px - x1;
    const ey = py - y1;
    return ex * ex + ey * ey;
  }
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
  const cx = x1 + dx * t;
  const cy = y1 + dy * t;
  const ox = px - cx;
  const oy = py - cy;
  return ox * ox + oy * oy;
}

function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const orient = (px, py, qx, qy, rx, ry) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const o1 = orient(ax, ay, bx, by, cx, cy);
  const o2 = orient(ax, ay, bx, by, dx, dy);
  const o3 = orient(cx, cy, dx, dy, ax, ay);
  const o4 = orient(cx, cy, dx, dy, bx, by);
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) {
    return true;
  }
  return false;
}

export function distSqSegmentToPolygon(x1, y1, x2, y2, poly) {
  if (pointInConvexPolygon(x1, y1, poly) || pointInConvexPolygon(x2, y2, poly)) {
    return 0;
  }
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (segmentsIntersect(x1, y1, x2, y2, a.x, a.y, b.x, b.y)) return 0;
    best = Math.min(
      best,
      distSqPointToSegment(x1, y1, a.x, a.y, b.x, b.y),
      distSqPointToSegment(x2, y2, a.x, a.y, b.x, b.y),
      distSqPointToSegment(a.x, a.y, x1, y1, x2, y2),
    );
  }
  return best;
}

export function capsuleHitsPolygon(x1, y1, x2, y2, radius, poly) {
  const r = Math.max(0, radius);
  return distSqSegmentToPolygon(x1, y1, x2, y2, poly) <= r * r;
}

export function circleHitsPolygon(cx, cy, radius, poly) {
  if (pointInConvexPolygon(cx, cy, poly)) return true;
  const rSq = radius * radius;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (distSqPointToSegment(cx, cy, a.x, a.y, b.x, b.y) <= rSq) return true;
  }
  return false;
}

// Inverse-rotation OBB solver (Dusttrust + Deltarune Ch.3 style).
// `box` has centre (cx, cy), outer half-extents (hw, hh) including the 5px
// white border, and rotation `angle` (degrees clockwise in canvas space).
export function worldToBoxLocal(wx, wy, box) {
  const rad = -box.angle * DEG_TO_RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const dx = wx - box.cx;
  const dy = wy - box.cy;
  return {
    x: dx * c - dy * s,
    y: dx * s + dy * c,
  };
}

export function boxLocalToWorld(lx, ly, box) {
  const rad = box.angle * DEG_TO_RAD;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    x: box.cx + lx * c - ly * s,
    y: box.cy + lx * s + ly * c,
  };
}

export function boxInnerHalfExtents(box, soulRadius = 8, border = 5) {
  return {
    ihw: Math.max(4, box.hw - border - soulRadius),
    ihh: Math.max(4, box.hh - border - soulRadius),
  };
}

export function clampSoulToBox(cx, cy, box, {soulRadius = 8, border = 5, moveDx = 0, moveDy = 0} = {}) {
  const local = worldToBoxLocal(cx, cy, box);
  const {ihw, ihh} = boxInnerHalfExtents(box, soulRadius, border);

  // Deltarune 1..4px corner-assist slide when pressing into an angled border:
  if (box.angle % 90 !== 0 && (moveDx !== 0 || moveDy !== 0)) {
    const rad = -box.angle * DEG_TO_RAD;
    const lvx = moveDx * Math.cos(rad) - moveDy * Math.sin(rad);
    const lvy = moveDx * Math.sin(rad) + moveDy * Math.cos(rad);
    if (Math.abs(local.x) > ihw && Math.abs(lvy) > 0.2 && Math.abs(lvy) <= 4) {
      local.y += Math.sign(lvy) * Math.min(1.2, Math.abs(lvy) * 0.35);
    }
    if (Math.abs(local.y) > ihh && Math.abs(lvx) > 0.2 && Math.abs(lvx) <= 4) {
      local.x += Math.sign(lvx) * Math.min(1.2, Math.abs(lvx) * 0.35);
    }
  }

  const clampedX = clamp(local.x, -ihw, ihw);
  const clampedY = clamp(local.y, -ihh, ihh);
  const hitWall = {
    left: local.x < -ihw - 0.001,
    right: local.x > ihw + 0.001,
    top: local.y < -ihh - 0.001,
    bottom: local.y > ihh + 0.001,
  };
  const world = boxLocalToWorld(clampedX, clampedY, box);
  return {
    cx: world.x,
    cy: world.y,
    lx: clampedX,
    ly: clampedY,
    ihw,
    ihh,
    hitWall,
  };
}

export function isSoulInsideBox(cx, cy, box, tolerance = 0.75, soulRadius = 8, border = 5) {
  const local = worldToBoxLocal(cx, cy, box);
  const {ihw, ihh} = boxInnerHalfExtents(box, soulRadius, border);
  return Math.abs(local.x) <= ihw + tolerance && Math.abs(local.y) <= ihh + tolerance;
}
