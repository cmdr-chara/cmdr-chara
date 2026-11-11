// Soul physics (Red 8-dir, Blue 4-dir gravity with Toby Fox's 4-tier apex curve,
// Focus-Slow, moving platforms, Wall Slams), multi-box OBB + Box-Splitter arena
// solver, Graze/TP economy, and non-lethal Phase-3 KR Karma drain.

import {
  clamp,
  lerp,
  lerpAngleDeg,
  worldToBoxLocal,
  boxLocalToWorld,
  boxInnerHalfExtents,
  clampSoulToBox,
} from './geometry.js';

export const SOUL_SPEED = 4;
export const SOUL_FOCUS_SPEED = 2;
export const SOUL_RADIUS = 8;
export const BORDER_WIDTH = 5;
export const DEFAULT_ARENA = {cx: 320, cy: 312, hw: 100, hh: 80, angle: 0};

export function createBox(spec = {}) {
  const cx = spec.cx ?? DEFAULT_ARENA.cx;
  const cy = spec.cy ?? DEFAULT_ARENA.cy;
  const hw = spec.hw ?? (spec.width ? spec.width / 2 : DEFAULT_ARENA.hw);
  const hh = spec.hh ?? (spec.height ? spec.height / 2 : DEFAULT_ARENA.hh);
  const angle = spec.angle ?? 0;
  return {
    id: spec.id ?? 'main',
    cx,
    cy,
    hw,
    hh,
    angle,
    prevCx: cx,
    prevCy: cy,
    prevHw: hw,
    prevHh: hh,
    prevAngle: angle,
    targetCx: spec.targetCx ?? cx,
    targetCy: spec.targetCy ?? cy,
    targetHw: spec.targetHw ?? hw,
    targetHh: spec.targetHh ?? hh,
    targetAngle: spec.targetAngle ?? angle,
    lerpSpeed: spec.lerpSpeed ?? 0.24,
    spinSpeed: spec.spinSpeed ?? 0,
  };
}

export function createArena(spec = {}) {
  const main = createBox(spec);
  return {
    boxes: [main],
    platforms: [],
    splitCue: null, // {x1, y1, x2, y2, ticksLeft, totalTicks, color}
    shake: 0,
    flash: 0,
  };
}

export function createSoul(spec = {}) {
  const cx = spec.cx ?? DEFAULT_ARENA.cx;
  const cy = spec.cy ?? DEFAULT_ARENA.cy;
  return {
    cx,
    cy,
    prevCx: cx,
    prevCy: cy,
    mode: spec.mode ?? 'red', // 'red' | 'blue'
    gravityDir: spec.gravityDir ?? 'down', // 'down' | 'up' | 'left' | 'right'
    velG: 0,
    grounded: false,
    slamming: false,
    jumpHeldPrev: false,
    focus: false,
    movedDist: 0,
    boxIndex: 0,
    maxHp: spec.maxHp ?? 60,
    hp: spec.hp ?? 60,
    kr: 0,
    krTimer: 0,
    invTicks: 0,
    guardActive: false,
    tp: spec.tp ?? 0, // 0..100
    grazeFlash: 0,
    grazedIds: new Set(),
  };
}

export function setArenaTarget(arena, spec = {}) {
  const b = arena.boxes[0];
  if (!b) return;
  if (spec.cx !== undefined) b.targetCx = spec.cx;
  if (spec.cy !== undefined) b.targetCy = spec.cy;
  if (spec.width !== undefined) b.targetHw = spec.width / 2;
  if (spec.height !== undefined) b.targetHh = spec.height / 2;
  if (spec.hw !== undefined) b.targetHw = spec.hw;
  if (spec.hh !== undefined) b.targetHh = spec.hh;
  if (spec.angle !== undefined) b.targetAngle = spec.angle;
  if (spec.lerpSpeed !== undefined) b.lerpSpeed = spec.lerpSpeed;
  if (spec.spinSpeed !== undefined) b.spinSpeed = spec.spinSpeed;
}

// Roaring Knight-style Box-Splitter: slices the primary arena into two independent
// sub-boxes separated by `gap` pixels along vertical ('x') or horizontal ('y') axis,
// optionally rotated by `angle`, pinning the soul inside whichever chamber it chose.
export function splitArena(arena, soul, {
  axis = 'x',
  gap = 36,
  totalWidth = 248,
  totalHeight = 148,
  cx = 320,
  cy = 312,
  angle = 0,
  lerpSpeed = 0.22,
} = {}) {
  const base = arena.boxes[0] ?? createBox({cx, cy, hw: totalWidth / 2, hh: totalHeight / 2, angle});
  let b0;
  let b1;
  if (axis === 'x') {
    const subHw = Math.max(36, (totalWidth - gap) / 4);
    const offset = subHw + gap / 2;
    const leftWorld = boxLocalToWorld(-offset, 0, {cx, cy, angle});
    const rightWorld = boxLocalToWorld(offset, 0, {cx, cy, angle});
    b0 = createBox({
      id: 'split-a',
      cx: base.cx - subHw * 0.5,
      cy: base.cy,
      hw: subHw,
      hh: totalHeight / 2,
      angle: base.angle,
      targetCx: leftWorld.x,
      targetCy: leftWorld.y,
      targetHw: subHw,
      targetHh: totalHeight / 2,
      targetAngle: angle,
      lerpSpeed,
    });
    b1 = createBox({
      id: 'split-b',
      cx: base.cx + subHw * 0.5,
      cy: base.cy,
      hw: subHw,
      hh: totalHeight / 2,
      angle: base.angle,
      targetCx: rightWorld.x,
      targetCy: rightWorld.y,
      targetHw: subHw,
      targetHh: totalHeight / 2,
      targetAngle: angle,
      lerpSpeed,
    });
  } else {
    const subHh = Math.max(36, (totalHeight - gap) / 4);
    const offset = subHh + gap / 2;
    const topWorld = boxLocalToWorld(0, -offset, {cx, cy, angle});
    const botWorld = boxLocalToWorld(0, offset, {cx, cy, angle});
    b0 = createBox({
      id: 'split-a',
      cx: base.cx,
      cy: base.cy - subHh * 0.5,
      hw: totalWidth / 2,
      hh: subHh,
      angle: base.angle,
      targetCx: topWorld.x,
      targetCy: topWorld.y,
      targetHw: totalWidth / 2,
      targetHh: subHh,
      targetAngle: angle,
      lerpSpeed,
    });
    b1 = createBox({
      id: 'split-b',
      cx: base.cx,
      cy: base.cy + subHh * 0.5,
      hw: totalWidth / 2,
      hh: subHh,
      angle: base.angle,
      targetCx: botWorld.x,
      targetCy: botWorld.y,
      targetHw: totalWidth / 2,
      targetHh: subHh,
      targetAngle: angle,
      lerpSpeed,
    });
  }

  const localSoul = worldToBoxLocal(soul.cx, soul.cy, {cx, cy, angle});
  const pickSecond = axis === 'x' ? localSoul.x > 0 : localSoul.y > 0;
  arena.boxes = [b0, b1];
  soul.boxIndex = pickSecond ? 1 : 0;
  const chosen = arena.boxes[soul.boxIndex];
  const clamped = clampSoulToBox(soul.cx, soul.cy, chosen);
  soul.cx = clamped.cx;
  soul.cy = clamped.cy;
}

export function mergeArena(arena, soul, {
  cx = 320,
  cy = 312,
  width = 200,
  height = 160,
  angle = 0,
  lerpSpeed = 0.24,
} = {}) {
  const cur = arena.boxes[soul.boxIndex] ?? arena.boxes[0] ?? createBox();
  const merged = createBox({
    id: 'main',
    cx: (arena.boxes[0].cx + (arena.boxes[1]?.cx ?? arena.boxes[0].cx)) / 2,
    cy: (arena.boxes[0].cy + (arena.boxes[1]?.cy ?? arena.boxes[0].cy)) / 2,
    hw: Math.max(cur.hw, width / 2),
    hh: Math.max(cur.hh, height / 2),
    angle: cur.angle,
    targetCx: cx,
    targetCy: cy,
    targetHw: width / 2,
    targetHh: height / 2,
    targetAngle: angle,
    lerpSpeed,
  });
  arena.boxes = [merged];
  soul.boxIndex = 0;
  const clamped = clampSoulToBox(soul.cx, soul.cy, merged);
  soul.cx = clamped.cx;
  soul.cy = clamped.cy;
}

export function slamSoul(soul, arena, dir = 'down', {speed = 11} = {}) {
  soul.mode = 'blue';
  soul.gravityDir = dir;
  soul.velG = speed;
  soul.grounded = false;
  soul.slamming = true;
  soul.jumpHeldPrev = false;
  arena.shake = Math.max(arena.shake, 3);
}

// Exact Toby Fox obj_heart_Step_0 4-tier gravity curve (+0.2 / +0.5 / +0.2 / +0.6).
export function gravityAccelForVelocity(velG) {
  if (velG <= -4) return 0.2;
  if (velG <= -1) return 0.5;
  if (velG <= 0.5) return 0.2;
  return 0.6;
}

function gravityVectors(dir) {
  switch (dir) {
    case 'up':
      return {gx: 0, gy: -1, jumpKey: 'down', latMinus: 'left', latPlus: 'right', lx: 1, ly: 0};
    case 'left':
      return {gx: -1, gy: 0, jumpKey: 'right', latMinus: 'up', latPlus: 'down', lx: 0, ly: 1};
    case 'right':
      return {gx: 1, gy: 0, jumpKey: 'left', latMinus: 'up', latPlus: 'down', lx: 0, ly: 1};
    case 'down':
    default:
      return {gx: 0, gy: 1, jumpKey: 'up', latMinus: 'left', latPlus: 'right', lx: 1, ly: 0};
  }
}

export function stepArena(arena) {
  for (const b of arena.boxes) {
    b.prevCx = b.cx;
    b.prevCy = b.cy;
    b.prevHw = b.hw;
    b.prevHh = b.hh;
    b.prevAngle = b.angle;

    if (b.spinSpeed !== 0) {
      b.angle += b.spinSpeed;
      b.targetAngle = b.angle;
    } else {
      b.angle = lerpAngleDeg(b.angle, b.targetAngle, b.lerpSpeed);
    }
    b.cx = lerp(b.cx, b.targetCx, b.lerpSpeed);
    b.cy = lerp(b.cy, b.targetCy, b.lerpSpeed);
    b.hw = lerp(b.hw, b.targetHw, b.lerpSpeed);
    b.hh = lerp(b.hh, b.targetHh, b.lerpSpeed);

    if (Math.abs(b.cx - b.targetCx) < 0.15) b.cx = b.targetCx;
    if (Math.abs(b.cy - b.targetCy) < 0.15) b.cy = b.targetCy;
    if (Math.abs(b.hw - b.targetHw) < 0.15) b.hw = b.targetHw;
    if (Math.abs(b.hh - b.targetHh) < 0.15) b.hh = b.targetHh;
    if (!b.spinSpeed && Math.abs(((b.targetAngle - b.angle + 540) % 360) - 180) < 0.12) {
      b.angle = b.targetAngle;
    }
  }

  for (const p of arena.platforms) {
    p.prevX = p.x;
    p.prevY = p.y;
    p.x += p.vx ?? 0;
    p.y += p.vy ?? 0;
    if (p.minX !== undefined && p.maxX !== undefined) {
      if (p.x < p.minX) {
        p.x = p.minX;
        if (p.bounce) p.vx = Math.abs(p.vx ?? 0);
      } else if (p.x > p.maxX) {
        p.x = p.maxX;
        if (p.bounce) p.vx = -Math.abs(p.vx ?? 0);
      }
      if (p.wrap) {
        const span = p.maxX - p.minX;
        if (span > 0) {
          if ((p.vx ?? 0) > 0 && p.x >= p.maxX) p.x -= span;
          if ((p.vx ?? 0) < 0 && p.x <= p.minX) p.x += span;
        }
      }
    }
    if (p.minY !== undefined && p.maxY !== undefined) {
      if (p.y < p.minY) {
        p.y = p.minY;
        if (p.bounce) p.vy = Math.abs(p.vy ?? 0);
      } else if (p.y > p.maxY) {
        p.y = p.maxY;
        if (p.bounce) p.vy = -Math.abs(p.vy ?? 0);
      }
    }
  }

  if (arena.splitCue) {
    arena.splitCue.ticksLeft--;
    if (arena.splitCue.ticksLeft <= 0) arena.splitCue = null;
  }
  if (arena.shake > 0) arena.shake = Math.max(0, arena.shake * 0.78 - 0.18);
  if (arena.flash > 0) arena.flash = Math.max(0, arena.flash - 0.08);
}

export function stepSoul(soul, arena, input = {}, hooks = {}) {
  soul.prevCx = soul.cx;
  soul.prevCy = soul.cy;

  if (soul.invTicks > 0) soul.invTicks--;
  if (soul.grazeFlash > 0) soul.grazeFlash--;

  const box = arena.boxes[soul.boxIndex] ?? arena.boxes[0];
  if (!box) return;

  // Carry soul with box translation & rotation delta so spinning/moving boxes feel solid
  const dBoxX = box.cx - box.prevCx;
  const dBoxY = box.cy - box.prevCy;
  soul.cx += dBoxX;
  soul.cy += dBoxY;
  const dAngle = box.angle - box.prevAngle;
  if (Math.abs(dAngle) > 1e-5) {
    const rad = dAngle * (Math.PI / 180);
    const rx = soul.cx - box.cx;
    const ry = soul.cy - box.cy;
    soul.cx = box.cx + rx * Math.cos(rad) - ry * Math.sin(rad);
    soul.cy = box.cy + rx * Math.sin(rad) + ry * Math.cos(rad);
  }

  soul.focus = Boolean(input.focus);
  const speed = soul.focus ? SOUL_FOCUS_SPEED : SOUL_SPEED;
  let moveDx = 0;
  let moveDy = 0;

  if (soul.mode === 'red') {
    const hx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const vy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    moveDx = hx * speed;
    moveDy = vy * speed;
    soul.cx += moveDx;
    soul.cy += moveDy;
    soul.velG = 0;
    soul.grounded = false;
    soul.slamming = false;
  } else {
    const gv = gravityVectors(soul.gravityDir);
    const lat = (input[gv.latPlus] ? 1 : 0) - (input[gv.latMinus] ? 1 : 0);
    const jumpHeld = Boolean(input[gv.jumpKey]);

    if (soul.grounded && jumpHeld && !soul.slamming) {
      soul.velG = -6.0;
      soul.grounded = false;
    } else if (!jumpHeld && soul.velG < -1) {
      // Authentic obj_heart early-release jump cut!
      soul.velG = -1;
    }

    if (!soul.grounded) {
      const maxFall = soul.slamming ? 12 : 8;
      soul.velG = Math.min(maxFall, soul.velG + gravityAccelForVelocity(soul.velG));
    }

    const beforeG = gv.gx !== 0 ? soul.cx : soul.cy;
    moveDx = gv.lx * lat * speed + gv.gx * soul.velG;
    moveDy = gv.ly * lat * speed + gv.gy * soul.velG;
    soul.cx += moveDx;
    soul.cy += moveDy;
    soul.grounded = false;

    // One-way platform landing (for downward/upward gravity)
    if (soul.velG >= 0 && (soul.gravityDir === 'down' || soul.gravityDir === 'up')) {
      for (const p of arena.platforms) {
        const halfW = p.w / 2;
        if (soul.cx + 6 < p.x - halfW || soul.cx - 6 > p.x + halfW) continue;
        if (soul.gravityDir === 'down') {
          const prevFoot = beforeG + SOUL_RADIUS;
          const nextFoot = soul.cy + SOUL_RADIUS;
          const prevPlatTop = (p.prevY ?? p.y) - 3;
          const platTop = p.y - 3;
          if (prevFoot <= prevPlatTop + 3 && nextFoot >= platTop) {
            soul.cy = platTop - SOUL_RADIUS;
            soul.velG = 0;
            soul.grounded = true;
            if (soul.slamming) {
              soul.slamming = false;
              arena.shake = Math.max(arena.shake, 5);
              hooks.onSlamImpact?.();
            }
            soul.cx += p.x - (p.prevX ?? p.x);
            break;
          }
        } else {
          const prevHead = beforeG - SOUL_RADIUS;
          const nextHead = soul.cy - SOUL_RADIUS;
          const prevPlatBot = (p.prevY ?? p.y) + 3;
          const platBot = p.y + 3;
          if (prevHead >= prevPlatBot - 3 && nextHead <= platBot) {
            soul.cy = platBot + SOUL_RADIUS;
            soul.velG = 0;
            soul.grounded = true;
            if (soul.slamming) {
              soul.slamming = false;
              arena.shake = Math.max(arena.shake, 5);
              hooks.onSlamImpact?.();
            }
            soul.cx += p.x - (p.prevX ?? p.x);
            break;
          }
        }
      }
    }
    soul.jumpHeldPrev = jumpHeld;
  }

  // Clamp inside active OBB sub-arena
  const clamped = clampSoulToBox(soul.cx, soul.cy, box, {
    soulRadius: SOUL_RADIUS,
    border: BORDER_WIDTH,
    moveDx,
    moveDy,
  });
  soul.cx = clamped.cx;
  soul.cy = clamped.cy;

  if (soul.mode === 'blue') {
    const atFloor =
      (soul.gravityDir === 'down' && (clamped.hitWall.bottom || clamped.ly >= clamped.ihh - 0.05)) ||
      (soul.gravityDir === 'up' && (clamped.hitWall.top || clamped.ly <= -clamped.ihh + 0.05)) ||
      (soul.gravityDir === 'left' && (clamped.hitWall.left || clamped.lx <= -clamped.ihw + 0.05)) ||
      (soul.gravityDir === 'right' && (clamped.hitWall.right || clamped.lx >= clamped.ihw - 0.05));
    const ceilHit =
      (soul.gravityDir === 'down' && clamped.hitWall.top) ||
      (soul.gravityDir === 'up' && clamped.hitWall.bottom) ||
      (soul.gravityDir === 'left' && clamped.hitWall.right) ||
      (soul.gravityDir === 'right' && clamped.hitWall.left);

    if (atFloor && soul.velG >= 0) {
      if (soul.slamming) {
        soul.slamming = false;
        arena.shake = Math.max(arena.shake, 6);
        hooks.onSlamImpact?.();
      }
      soul.velG = 0;
      soul.grounded = true;
    }
    if (ceilHit && soul.velG < 0) {
      soul.velG = 0;
    }
  }

  // Measure soul motion relative to box-local space so Cyan/Orange tests player input fairly!
  const prevLocal = worldToBoxLocal(soul.prevCx + dBoxX, soul.prevCy + dBoxY, box);
  const curLocal = worldToBoxLocal(soul.cx, soul.cy, box);
  soul.movedDist = Math.hypot(curLocal.x - prevLocal.x, curLocal.y - prevLocal.y);
}

// Non-lethal KR Karma tick: drains purple KR toward 0, never reducing HP below 1!
export function stepKarma(soul) {
  if (soul.kr <= 0 || soul.hp <= 0) {
    soul.kr = 0;
    soul.krTimer = 0;
    return;
  }
  if (soul.hp <= 1) {
    soul.kr = 0;
    return;
  }
  const interval = soul.kr >= 12 ? 3 : soul.kr >= 6 ? 5 : 9;
  soul.krTimer++;
  if (soul.krTimer >= interval) {
    soul.krTimer = 0;
    soul.kr = Math.max(0, soul.kr - 1);
    soul.hp = Math.max(1, soul.hp - 1);
  }
}

export function applySoulHit(soul, {damage = 6, kr = 0, krEnabled = false} = {}) {
  if (soul.invTicks > 0 || soul.hp <= 0) return false;
  const raw = soul.guardActive ? Math.max(1, Math.round(damage * (2 / 3))) : damage;
  soul.hp = Math.max(0, soul.hp - raw);
  if (krEnabled && kr > 0 && soul.hp > 1) {
    soul.kr = Math.min(soul.hp - 1, soul.kr + kr);
  }
  soul.invTicks = krEnabled ? 20 : 30;
  return true;
}

export function awardTp(soul, amount) {
  soul.tp = clamp(soul.tp + amount, 0, 100);
}

export function spendTp(soul, amount) {
  if (soul.tp + 1e-6 < amount) return false;
  soul.tp = clamp(soul.tp - amount, 0, 100);
  return true;
}

export function boxBoundsWorld(box) {
  const {ihw, ihh} = boxInnerHalfExtents(box, 0, BORDER_WIDTH);
  return {
    left: box.cx - ihw,
    right: box.cx + ihw,
    top: box.cy - ihh,
    bottom: box.cy + ihh,
    width: ihw * 2,
    height: ihh * 2,
  };
}
