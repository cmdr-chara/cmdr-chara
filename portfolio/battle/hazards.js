// Deterministic battle hazards using authentic UNDERTALE & DELTARUNE mechanics:
// Asriel's Chaos Buster (obj_asriel_gunarm / obj_gunarm_firepattern: fly-in,
// bolt volleys, 7-segment HSV rainbow charge meter, 360° spin, 6-frame jaw
// unhinge, recoiling rainbow beam & harmless fade tail), Knight swords/cleaves,
// crescent boomerangs, targeting crosshairs, crimson threads, and wall blades.
// Every hazard guarantees `damageEnabled === false` in all telegraph/fade states.

import {
  DEG_TO_RAD,
  clamp,
  lerp,
  distSqPointToSegment,
  capsuleHitsPolygon,
  circleHitsPolygon,
  polygonsIntersect,
  obbPolygon,
  boxLocalToWorld,
} from './geometry.js';
import {applySoulHit, awardTp} from './soul-arena.js';

let nextHazardId = 1;
export function resetHazardIds() {
  nextHazardId = 1;
}

// GameMaker angles for Chaos Buster: degrees counter-clockwise, y pointing down.
export const gmPointDirection = (x1, y1, x2, y2) =>
  ((Math.atan2(-(y2 - y1), x2 - x1) * 180) / Math.PI + 360) % 360;

export const gmLengthDir = (len, dirDeg) => [
  len * Math.cos(dirDeg * DEG_TO_RAD),
  -len * Math.sin(dirDeg * DEG_TO_RAD),
];

// GameMaker make_color_hsv(0..255, 0..255, 0..255) for Chaos Buster meter & beam.
export function gmHsv(h, s, v) {
  const deg = (((h % 256) + 256) % 256) * (360 / 255);
  const sat = s / 255;
  const val = v / 255;
  const c = val * sat;
  const x = c * (1 - Math.abs(((deg / 60) % 2) - 1));
  const m = val - c;
  const [r, g, b] =
    deg < 60 ? [c, x, 0] :
    deg < 120 ? [x, c, 0] :
    deg < 180 ? [0, c, x] :
    deg < 240 ? [0, x, c] :
    deg < 300 ? [x, 0, c] : [c, 0, x];
  return `rgb(${Math.round((r + m) * 255)},${Math.round((g + m) * 255)},${Math.round((b + m) * 255)})`;
}

export const CHAOS_BUSTER = {
  scale: 1.75,
  chargeTicks: 15,
  spinStart: 45,
  spinStep: 3,
  aimTicks: 2,
  openTicks: 16,
  beamWidth: 64,
  beamFullTicks: 15,
  beamShrink: 3.2,
  beamStart: 96,
  beamEnd: 620,
  meterSegments: 7,
};

function baseHazard(spec = {}) {
  return {
    id: spec.id ?? `hz_${nextHazardId++}`,
    kind: spec.kind,
    colorMode: spec.colorMode ?? 'white', // 'white' | 'red' | 'cyan' | 'orange'
    state: spec.state ?? 'WARN',
    age: 0,
    stateAge: 0,
    damageEnabled: false,
    done: false,
    damage: spec.damage ?? 6,
    kr: spec.kr ?? 3,
    grazeTp: spec.grazeTp ?? 2.6,
    grazeTime: spec.grazeTime ?? 4,
    ...spec,
  };
}

export function createChaosBuster(spec = {}) {
  const homeX = spec.x ?? 320;
  const homeY = spec.y ?? 168;
  const fly = spec.fly !== false;
  let sx = homeX;
  let sy = homeY;
  if (fly) {
    const outDir = gmPointDirection(320, 312, homeX, homeY);
    const [dx, dy] = gmLengthDir(240, outDir);
    sx = Math.round(homeX + dx);
    sy = Math.round(homeY + dy);
  }
  const scale = spec.scale ?? CHAOS_BUSTER.scale;
  return baseHazard({
    kind: 'chaos-buster',
    state: 'SUMMON',
    x: sx,
    y: sy,
    prevX: sx,
    prevY: sy,
    homeX,
    homeY,
    fly,
    flySpeed: 0,
    scale,
    k: scale / 2,
    alpha: fly ? 0.2 : 0,
    gmAngle: spec.gmAngle ?? 360, // GameMaker image_angle; beam fires along gmAngle - 90
    fixedAim: spec.gmAngle !== undefined,
    spin: 0,
    frame: 0,
    shotFrame: 0,
    firingVolley: false,
    volleyCount: spec.volleyCount ?? 0, // >0 fires spr_asriel_gunbolt fan bursts before charging beam!
    volleyInterval: spec.volleyInterval ?? 14,
    volleySpread: spec.volleySpread ?? 3,
    volleyFired: 0,
    boltSpeed: spec.boltSpeed ?? 5.4,
    meter: 0,
    meterOn: false,
    beamWidth: 0,
    beamAge: 0,
    damage: spec.damage ?? 8,
    kr: spec.kr ?? 4,
    grazeTp: spec.grazeTp ?? 3.8,
    grazeTime: spec.grazeTime ?? 5,
  });
}

export function createBusterBolt(spec = {}) {
  const x = spec.x ?? 320;
  const y = spec.y ?? 200;
  return baseHazard({
    kind: 'buster-bolt',
    x,
    y,
    prevX: x,
    prevY: y,
    vx: spec.vx ?? 0,
    vy: spec.vy ?? 4.5,
    angle: spec.angle ?? 90,
    warnTicks: spec.warnTicks ?? 0,
    state: (spec.warnTicks ?? 0) > 0 ? 'WARN' : 'ACTIVE',
    activeTicks: spec.activeTicks ?? 125,
    radius: spec.radius ?? 4.2,
    colorMode: spec.colorMode ?? 'white',
    damage: spec.damage ?? 5,
    kr: spec.kr ?? 2,
    grazeTp: spec.grazeTp ?? 2.0,
    grazeTime: spec.grazeTime ?? 3,
  });
}

export function chaosBusterBeamDirection(b) {
  return b.gmAngle - 90;
}

export function chaosBusterBeamSegment(b) {
  const dir = chaosBusterBeamDirection(b);
  const [sx, sy] = gmLengthDir(CHAOS_BUSTER.beamStart * b.k, dir);
  const [ex, ey] = gmLengthDir(CHAOS_BUSTER.beamEnd, dir);
  return {
    x1: b.x + sx,
    y1: b.y + sy,
    x2: b.x + ex,
    y2: b.y + ey,
  };
}

export function createThread(spec) {
  return baseHazard({
    kind: 'thread',
    x1: spec.x1,
    y1: spec.y1,
    x2: spec.x2,
    y2: spec.y2,
    vx1: spec.vx1 ?? 0,
    vy1: spec.vy1 ?? 0,
    vx2: spec.vx2 ?? 0,
    vy2: spec.vy2 ?? 0,
    warnTicks: spec.warnTicks ?? 24,
    activeTicks: spec.activeTicks ?? 18,
    fadeTicks: spec.fadeTicks ?? 8,
    radius: spec.radius ?? 3,
    recallTarget: spec.recallTarget ?? null,
    colorMode: spec.colorMode ?? 'red',
    damage: spec.damage ?? 6,
  });
}

export function createDagger(spec) {
  const x = spec.x ?? 320;
  const y = spec.y ?? 200;
  return baseHazard({
    kind: 'dagger',
    spriteVariant: spec.spriteVariant ?? 'dummyknife', // 'dummyknife' | '6knife' | 'knightsword' | 'diamondsword'
    x,
    y,
    prevX: x,
    prevY: y,
    angle: spec.angle ?? -90,
    speed: spec.speed ?? 6.5,
    accel: spec.accel ?? 0,
    maxSpeed: spec.maxSpeed ?? 12,
    state: spec.orbit ? 'ORBIT' : (spec.warnTicks ?? 18) > 0 ? 'WARN' : 'ACTIVE',
    orbit: spec.orbit ?? null,
    aimSoul: Boolean(spec.aimSoul),
    warnTicks: spec.warnTicks ?? 18,
    lockTicks: spec.lockTicks ?? 8,
    activeTicks: spec.activeTicks ?? 95,
    length: spec.length ?? 22,
    radius: spec.radius ?? 3.5,
    colorMode: spec.colorMode ?? 'white',
    damage: spec.damage ?? 6,
  });
}

export function createCleave(spec) {
  return baseHazard({
    kind: 'cleave',
    x1: spec.x1,
    y1: spec.y1,
    x2: spec.x2,
    y2: spec.y2,
    vx: spec.vx ?? 0,
    vy: spec.vy ?? 0,
    width: spec.width ?? 18,
    warnTicks: spec.warnTicks ?? 22,
    lockTicks: spec.lockTicks ?? 8,
    activeTicks: spec.activeTicks ?? 16,
    fadeTicks: spec.fadeTicks ?? 8,
    haltBeforeSoul: Boolean(spec.haltBeforeSoul),
    halted: false,
    colorMode: spec.colorMode ?? 'red',
    damage: spec.damage ?? 7,
  });
}

export function createReticleLunge(spec) {
  return baseHazard({
    kind: 'reticle-lunge',
    x: spec.x ?? 320,
    y: spec.y ?? 312,
    angle: spec.angle ?? 0,
    trackTicks: spec.trackTicks ?? 16,
    lockTicks: spec.lockTicks ?? 12,
    activeTicks: spec.activeTicks ?? 12,
    fadeTicks: spec.fadeTicks ?? 8,
    span: spec.span ?? 150,
    width: spec.width ?? 16,
    state: 'WARN',
    colorMode: spec.colorMode ?? 'red',
    damage: spec.damage ?? 7,
  });
}

export function createWallTeeth(spec) {
  return baseHazard({
    kind: 'wall-teeth',
    boxIndex: spec.boxIndex ?? 0,
    wall: spec.wall ?? 'bottom',
    depth: spec.depth ?? 28,
    gapStart: spec.gapStart ?? null,
    gapEnd: spec.gapEnd ?? null,
    warnTicks: spec.warnTicks ?? 16,
    activeTicks: spec.activeTicks ?? 24,
    fadeTicks: spec.fadeTicks ?? 8,
    colorMode: spec.colorMode ?? 'red',
    damage: spec.damage ?? 6,
  });
}

export function createTunnelColumn(spec) {
  return baseHazard({
    kind: 'tunnel-col',
    x: spec.x,
    prevX: spec.x,
    vx: spec.vx ?? -4.2,
    topY: spec.topY,
    bottomY: spec.bottomY,
    gapCenter: spec.gapCenter,
    gapSize: spec.gapSize ?? 60,
    colWidth: spec.colWidth ?? 14,
    minX: spec.minX ?? 140,
    maxX: spec.maxX ?? 500,
    warnTicks: spec.warnTicks ?? 0,
    colorMode: 'white',
    damage: spec.damage ?? 5,
    grazeTp: 1.4,
    grazeTime: 2,
  });
}

export function createBoomerang(spec) {
  return baseHazard({
    kind: 'boomerang',
    x0: spec.x0,
    y0: spec.y0,
    cx: spec.cx,
    cy: spec.cy,
    x1: spec.x1,
    y1: spec.y1,
    x: spec.x0,
    y: spec.y0,
    prevX: spec.x0,
    prevY: spec.y0,
    spinAngle: 0,
    warnTicks: spec.warnTicks ?? 18,
    outTicks: spec.outTicks ?? 28,
    turnTicks: spec.turnTicks ?? 10,
    backTicks: spec.backTicks ?? 28,
    radius: spec.radius ?? 5.5,
    colorMode: spec.colorMode ?? 'red',
    damage: spec.damage ?? 6,
  });
}

function bezierPoint(x0, y0, cx, cy, x1, y1, t) {
  const u = 1 - t;
  return {
    x: u * u * x0 + 2 * u * t * cx + t * t * x1,
    y: u * u * y0 + 2 * u * t * cy + t * t * y1,
  };
}

function aimBusterAtSoul(b, soul) {
  if (b.fixedAim) return;
  b.gmAngle = gmPointDirection(b.x, b.y, soul.cx, soul.cy) + 90;
}

export function stepHazards(hazards, soul, arena, spawnedOut = [], hooks = {}, rng = null) {
  const rand = () => (rng ? rng.next() : 0.5);

  for (const h of hazards) {
    if (h.done) continue;
    h.age++;
    h.stateAge++;

    switch (h.kind) {
      case 'chaos-buster': {
        h.prevX = h.x;
        h.prevY = h.y;
        if (h.meterOn) h.meter++;

        if (h.state === 'SUMMON') {
          h.damageEnabled = false;
          aimBusterAtSoul(h, soul);
          let arrived = true;
          if (h.fly) {
            for (const [prop, goalProp] of [['x', 'homeX'], ['y', 'homeY']]) {
              const goal = h[goalProp];
              let v = h[prop];
              v += Math.floor((goal - v) / 3);
              if (v < goal) v++;
              if (v > goal) v--;
              if (Math.abs(v - goal) < 3) v = goal;
              h[prop] = v;
              if (Math.abs(v - goal) >= 0.1) arrived = false;
            }
          }
          if (h.alpha < 1) {
            h.alpha = Math.min(1, h.alpha + (h.fly ? 0.22 : 0.12));
          }
          if (arrived && h.alpha >= 0.99) {
            if (h.volleyCount > 0) {
              h.state = 'VOLLEY';
              h.stateAge = 0;
              h.firingVolley = true;
            } else {
              h.state = 'CHARGE';
              h.stateAge = 0;
              h.meterOn = true;
              hooks.onSfx?.('buster-charge');
            }
          }
        } else if (h.state === 'VOLLEY') {
          h.damageEnabled = false;
          aimBusterAtSoul(h, soul);
          h.shotFrame = Math.floor(h.stateAge / 2) % 3;
          if (h.stateAge % h.volleyInterval === 1 && h.volleyFired < h.volleyCount) {
            h.volleyFired++;
            hooks.onSfx?.('buster-bolt');
            const baseDir = chaosBusterBeamDirection(h);
            const [mx, my] = gmLengthDir(68 * h.k, baseDir);
            const spreadCount = h.volleySpread;
            for (let i = 0; i < spreadCount; i++) {
              const offsetDeg = spreadCount === 1 ? 0 : (i - (spreadCount - 1) / 2) * 16;
              const shotDir = baseDir + offsetDeg + (h.volleyFired % 2 === 0 ? 6 : -6);
              const [vx, vy] = gmLengthDir(h.boltSpeed, shotDir);
              spawnedOut.push(createBusterBolt({
                x: h.x + mx,
                y: h.y + my,
                vx,
                vy,
                angle: -shotDir,
              }));
            }
          }
          if (h.volleyFired >= h.volleyCount && h.stateAge >= h.volleyCount * h.volleyInterval + 6) {
            h.firingVolley = false;
            h.state = 'CHARGE';
            h.stateAge = 0;
            h.meterOn = true;
            hooks.onSfx?.('buster-charge');
          }
        } else if (h.state === 'CHARGE') {
          h.damageEnabled = false;
          aimBusterAtSoul(h, soul);
          if (h.stateAge >= CHAOS_BUSTER.chargeTicks) {
            h.state = 'SPIN';
            h.stateAge = 0;
            h.spin = CHAOS_BUSTER.spinStart;
          }
        } else if (h.state === 'SPIN') {
          h.damageEnabled = false;
          h.gmAngle += h.spin;
          if (h.spin > 0) {
            h.spin = Math.max(0, h.spin - CHAOS_BUSTER.spinStep);
          } else {
            h.state = 'AIM';
            h.stateAge = 0;
          }
        } else if (h.state === 'AIM') {
          h.damageEnabled = false;
          aimBusterAtSoul(h, soul);
          if (h.stateAge >= CHAOS_BUSTER.aimTicks) {
            h.state = 'OPEN';
            h.stateAge = 0;
            hooks.onSfx?.('buster-target');
          }
        } else if (h.state === 'OPEN') {
          h.damageEnabled = false;
          h.frame = Math.min(5, h.frame + 1);
          if (h.stateAge >= CHAOS_BUSTER.openTicks) {
            h.state = 'ACTIVE';
            h.stateAge = 0;
            h.beamAge = 0;
            h.beamWidth = CHAOS_BUSTER.beamWidth * h.k;
            h.damageEnabled = true;
            arena.shake = Math.max(arena.shake, 5.5);
            hooks.onSfx?.('buster-beam');
          }
        } else if (h.state === 'ACTIVE') {
          h.frame = h.frame === 5 ? 4 : 5;
          h.meter = Math.max(0, h.meter - 1.25);
          const dir = chaosBusterBeamDirection(h);
          const [ux, uy] = gmLengthDir(1, dir);
          const jitter = (rand() - 0.5) * 6;
          const kick = (14 + rand() * 10) * h.k;
          h.x = h.homeX - uy * jitter - ux * kick;
          h.y = h.homeY + ux * jitter - uy * kick;
          h.beamAge++;
          if (h.beamAge > CHAOS_BUSTER.beamFullTicks) {
            h.beamWidth -= CHAOS_BUSTER.beamShrink * h.k;
            // Harmless narrowing tail just like obj_gasterblaster / obj_gunarm!
            h.damageEnabled = false;
            if (h.beamWidth <= 3 * h.k) {
              h.beamWidth = 0;
              h.meterOn = false;
              h.x = h.homeX;
              h.y = h.homeY;
              h.state = 'FADE';
              h.stateAge = 0;
            }
          } else {
            h.damageEnabled = true;
          }
        } else {
          // FADE
          h.damageEnabled = false;
          h.frame = Math.max(0, h.frame - 1);
          if (h.fly) {
            h.flySpeed += h.stateAge <= 5 ? 1.5 : 4.2;
            const [ux, uy] = gmLengthDir(h.flySpeed, chaosBusterBeamDirection(h));
            h.x -= ux;
            h.y -= uy;
            h.alpha = Math.max(0, h.alpha - 0.08);
            if (h.alpha <= 0.02 || h.x < -180 || h.x > 820 || h.y < -180 || h.y > 660) {
              h.done = true;
            }
          } else {
            h.alpha -= 0.12;
            if (h.alpha <= 0.05) h.done = true;
          }
        }
        break;
      }

      case 'buster-bolt': {
        h.prevX = h.x;
        h.prevY = h.y;
        if (h.state === 'WARN') {
          h.damageEnabled = false;
          if (h.stateAge >= h.warnTicks) {
            h.state = 'ACTIVE';
            h.stateAge = 0;
            h.damageEnabled = true;
          }
        } else {
          h.damageEnabled = true;
          h.x += h.vx;
          h.y += h.vy;
          if (h.stateAge >= h.activeTicks || h.x < 30 || h.x > 610 || h.y < 120 || h.y > 465) {
            h.done = true;
          }
        }
        break;
      }

      case 'thread': {
        h.x1 += h.vx1;
        h.y1 += h.vy1;
        h.x2 += h.vx2;
        h.y2 += h.vy2;
        if (h.state === 'WARN') {
          h.damageEnabled = false;
          if (h.stateAge >= h.warnTicks) {
            h.state = 'ACTIVE';
            h.stateAge = 0;
            h.damageEnabled = true;
            hooks.onSfx?.('knight-cut');
          }
        } else if (h.state === 'ACTIVE') {
          h.damageEnabled = true;
          if (h.stateAge >= h.activeTicks) {
            h.state = 'FADE';
            h.stateAge = 0;
            h.damageEnabled = false;
            if (h.recallTarget) {
              const ang = Math.atan2(h.recallTarget.y - h.y1, h.recallTarget.x - h.x1) / DEG_TO_RAD;
              spawnedOut.push(createDagger({
                spriteVariant: 'knightsword',
                x: h.x1,
                y: h.y1,
                angle: ang,
                speed: h.recallTarget.speed ?? 6,
                warnTicks: 14,
                lockTicks: 6,
                activeTicks: 46,
                colorMode: 'red',
              }));
            }
          }
        } else {
          h.damageEnabled = false;
          if (h.stateAge >= h.fadeTicks) h.done = true;
        }
        break;
      }

      case 'dagger': {
        h.prevX = h.x;
        h.prevY = h.y;
        if (h.state === 'ORBIT' && h.orbit) {
          h.damageEnabled = false;
          h.orbit.angleDeg += h.orbit.angularSpeed;
          const rad = h.orbit.angleDeg * DEG_TO_RAD;
          h.x = h.orbit.cx + Math.cos(rad) * h.orbit.radius;
          h.y = h.orbit.cy + Math.sin(rad) * h.orbit.radius;
          h.angle = Math.atan2(soul.cy - h.y, soul.cx - h.x) / DEG_TO_RAD;
          if (h.stateAge >= h.orbit.ticks) {
            h.state = h.lockTicks > 0 ? 'LOCK' : 'ACTIVE';
            h.stateAge = 0;
            if (h.state === 'ACTIVE') {
              h.damageEnabled = true;
              hooks.onSfx?.('knife');
            } else {
              hooks.onSfx?.('ping');
            }
          }
        } else if (h.state === 'WARN') {
          h.damageEnabled = false;
          if (h.aimSoul) {
            h.angle = Math.atan2(soul.cy - h.y, soul.cx - h.x) / DEG_TO_RAD;
          }
          if (h.stateAge >= h.warnTicks) {
            h.state = h.lockTicks > 0 ? 'LOCK' : 'ACTIVE';
            h.stateAge = 0;
            if (h.state === 'ACTIVE') {
              h.damageEnabled = true;
              hooks.onSfx?.('knife');
            }
          }
        } else if (h.state === 'LOCK') {
          h.damageEnabled = false;
          if (h.stateAge >= h.lockTicks) {
            h.state = 'ACTIVE';
            h.stateAge = 0;
            h.damageEnabled = true;
            hooks.onSfx?.('knife');
          }
        } else if (h.state === 'ACTIVE') {
          h.damageEnabled = true;
          h.speed = Math.min(h.maxSpeed, h.speed + h.accel);
          const rad = h.angle * DEG_TO_RAD;
          h.x += Math.cos(rad) * h.speed;
          h.y += Math.sin(rad) * h.speed;
          if (h.stateAge >= h.activeTicks || h.x < -80 || h.x > 720 || h.y < -80 || h.y > 560) {
            h.done = true;
          }
        }
        break;
      }

      case 'cleave': {
        if (h.state === 'WARN') {
          h.damageEnabled = false;
          if (h.stateAge >= h.warnTicks) {
            h.state = h.lockTicks > 0 ? 'LOCK' : 'ACTIVE';
            h.stateAge = 0;
            if (h.state === 'ACTIVE') {
              h.damageEnabled = !h.haltBeforeSoul;
              hooks.onSfx?.(h.colorMode === 'cyan' || h.colorMode === 'orange' ? 'bell-swipe' : 'knight-cut');
            } else if (h.colorMode === 'cyan' || h.colorMode === 'orange') {
              hooks.onSfx?.('bell');
            }
          }
        } else if (h.state === 'LOCK') {
          h.damageEnabled = false;
          if (h.stateAge >= h.lockTicks) {
            h.state = 'ACTIVE';
            h.stateAge = 0;
            h.damageEnabled = !h.haltBeforeSoul;
            hooks.onSfx?.('knight-cut');
          }
        } else if (h.state === 'ACTIVE') {
          if (!h.halted) {
            h.x1 += h.vx;
            h.y1 += h.vy;
            h.x2 += h.vx;
            h.y2 += h.vy;
            if (h.haltBeforeSoul) {
              h.damageEnabled = false;
              const segDist = Math.sqrt(distSqPointToSegment(soul.cx, soul.cy, h.x1, h.y1, h.x2, h.y2));
              const stopDist = h.width / 2 + 6.5;
              if (segDist <= stopDist) {
                const vLen = Math.hypot(h.vx, h.vy) || 1;
                const pushBack = stopDist - segDist;
                h.x1 -= (h.vx / vLen) * pushBack;
                h.x2 -= (h.vx / vLen) * pushBack;
                h.y1 -= (h.vy / vLen) * pushBack;
                h.y2 -= (h.vy / vLen) * pushBack;
                h.halted = true;
                arena.flash = 0.7;
                arena.shake = Math.max(arena.shake, 5);
                hooks.onSfx?.('halt');
              }
            } else {
              h.damageEnabled = true;
            }
          } else {
            h.damageEnabled = false;
          }
          if (h.stateAge >= h.activeTicks) {
            h.state = 'FADE';
            h.stateAge = 0;
            h.damageEnabled = false;
          }
        } else {
          h.damageEnabled = false;
          if (h.stateAge >= h.fadeTicks) h.done = true;
        }
        break;
      }

      case 'reticle-lunge': {
        if (h.state === 'WARN') {
          h.damageEnabled = false;
          h.x = lerp(h.x, soul.cx, 0.35);
          h.y = lerp(h.y, soul.cy, 0.35);
          if (h.stateAge >= h.trackTicks) {
            h.state = 'LOCK';
            h.stateAge = 0;
            hooks.onSfx?.('buster-target');
          }
        } else if (h.state === 'LOCK') {
          h.damageEnabled = false;
          if (h.stateAge >= h.lockTicks) {
            h.state = 'ACTIVE';
            h.stateAge = 0;
            h.damageEnabled = true;
            arena.shake = Math.max(arena.shake, 3.5);
            hooks.onSfx?.('knight-cut');
          }
        } else if (h.state === 'ACTIVE') {
          h.damageEnabled = true;
          if (h.stateAge >= h.activeTicks) {
            h.state = 'FADE';
            h.stateAge = 0;
            h.damageEnabled = false;
          }
        } else {
          h.damageEnabled = false;
          if (h.stateAge >= h.fadeTicks) h.done = true;
        }
        break;
      }

      case 'wall-teeth': {
        if (h.state === 'WARN') {
          h.damageEnabled = false;
          if (h.stateAge === 1) hooks.onSfx?.('spearrise');
          if (h.stateAge >= h.warnTicks) {
            h.state = 'ACTIVE';
            h.stateAge = 0;
            h.damageEnabled = true;
            hooks.onSfx?.('knife');
          }
        } else if (h.state === 'ACTIVE') {
          h.damageEnabled = true;
          if (h.stateAge >= h.activeTicks) {
            h.state = 'FADE';
            h.stateAge = 0;
            h.damageEnabled = false;
          }
        } else {
          h.damageEnabled = false;
          if (h.stateAge >= h.fadeTicks) h.done = true;
        }
        break;
      }

      case 'tunnel-col': {
        h.prevX = h.x;
        if (h.state === 'WARN' && h.warnTicks > 0) {
          h.damageEnabled = false;
          if (h.stateAge >= h.warnTicks) {
            h.state = 'ACTIVE';
            h.stateAge = 0;
          }
        } else {
          h.state = 'ACTIVE';
          h.x += h.vx;
          h.damageEnabled = h.x >= h.minX && h.x <= h.maxX;
          if ((h.vx < 0 && h.x < h.minX - 24) || (h.vx > 0 && h.x > h.maxX + 24)) {
            h.done = true;
          }
        }
        break;
      }

      case 'boomerang': {
        h.prevX = h.x;
        h.prevY = h.y;
        h.spinAngle += 22;
        if (h.state === 'WARN') {
          h.damageEnabled = false;
          h.x = h.x0;
          h.y = h.y0;
          if (h.stateAge >= h.warnTicks) {
            h.state = 'OUT';
            h.stateAge = 0;
            h.damageEnabled = true;
            hooks.onSfx?.('swipe');
          }
        } else if (h.state === 'OUT') {
          h.damageEnabled = true;
          const t = clamp(h.stateAge / Math.max(1, h.outTicks), 0, 1);
          const pos = bezierPoint(h.x0, h.y0, h.cx, h.cy, h.x1, h.y1, t);
          h.x = pos.x;
          h.y = pos.y;
          if (h.stateAge >= h.outTicks) {
            h.state = 'TURN';
            h.stateAge = 0;
            h.damageEnabled = false;
          }
        } else if (h.state === 'TURN') {
          h.damageEnabled = false;
          if (h.stateAge >= h.turnTicks) {
            h.state = 'BACK';
            h.stateAge = 0;
            h.damageEnabled = true;
            hooks.onSfx?.('swipe');
          }
        } else if (h.state === 'BACK') {
          h.damageEnabled = true;
          const t = 1 - clamp(h.stateAge / Math.max(1, h.backTicks), 0, 1);
          const pos = bezierPoint(h.x0, h.y0, h.cx, h.cy, h.x1, h.y1, t);
          h.x = pos.x;
          h.y = pos.y;
          if (h.stateAge >= h.backTicks) h.done = true;
        }
        break;
      }
    }
  }
}

export function hazardHitsPolygon(h, poly, arena) {
  if (!h.damageEnabled || h.done) return false;

  switch (h.kind) {
    case 'chaos-buster': {
      // Authentic obj_gunarm_firepattern: inner 75% of beam width hurts!
      const seg = chaosBusterBeamSegment(h);
      const hitRadius = Math.max(2, h.beamWidth * 0.375);
      return capsuleHitsPolygon(seg.x1, seg.y1, seg.x2, seg.y2, hitRadius, poly);
    }

    case 'buster-bolt':
      return capsuleHitsPolygon(h.prevX, h.prevY, h.x, h.y, h.radius, poly) ||
        circleHitsPolygon(h.x, h.y, h.radius, poly);

    case 'thread':
      return capsuleHitsPolygon(h.x1, h.y1, h.x2, h.y2, h.radius, poly);

    case 'dagger': {
      const rad = h.angle * DEG_TO_RAD;
      const half = h.length * 0.42;
      const tipX = h.x + Math.cos(rad) * half;
      const tipY = h.y + Math.sin(rad) * half;
      const tailX = h.prevX - Math.cos(rad) * (half * 0.65);
      const tailY = h.prevY - Math.sin(rad) * (half * 0.65);
      return capsuleHitsPolygon(tailX, tailY, tipX, tipY, h.radius, poly);
    }

    case 'cleave':
      return capsuleHitsPolygon(h.x1, h.y1, h.x2, h.y2, Math.max(2, h.width * 0.44), poly);

    case 'reticle-lunge': {
      const rad = h.angle * DEG_TO_RAD;
      const dx = Math.cos(rad) * h.span;
      const dy = Math.sin(rad) * h.span;
      return capsuleHitsPolygon(h.x - dx, h.y - dy, h.x + dx, h.y + dy, h.width * 0.42, poly);
    }

    case 'wall-teeth': {
      const box = arena.boxes[h.boxIndex] ?? arena.boxes[0];
      if (!box) return false;
      const ihw = Math.max(4, box.hw - 5);
      const ihh = Math.max(4, box.hh - 5);
      const d = h.depth;
      const rects = [];
      const addSpan = (s0, s1) => {
        if (s1 - s0 <= 2) return;
        const mid = (s0 + s1) / 2;
        const half = (s1 - s0) / 2;
        let lx = 0;
        let ly = 0;
        let rhw = 0;
        let rhh = 0;
        if (h.wall === 'bottom') {
          lx = mid; ly = ihh - d / 2; rhw = half; rhh = d / 2;
        } else if (h.wall === 'top') {
          lx = mid; ly = -ihh + d / 2; rhw = half; rhh = d / 2;
        } else if (h.wall === 'left') {
          lx = -ihw + d / 2; ly = mid; rhw = d / 2; rhh = half;
        } else {
          lx = ihw - d / 2; ly = mid; rhw = d / 2; rhh = half;
        }
        const wc = boxLocalToWorld(lx, ly, box);
        rects.push(obbPolygon(wc.x, wc.y, rhw, rhh, box.angle));
      };
      const span = h.wall === 'bottom' || h.wall === 'top' ? ihw : ihh;
      if (h.gapStart !== null && h.gapEnd !== null) {
        addSpan(-span, h.gapStart * span);
        addSpan(h.gapEnd * span, span);
      } else {
        addSpan(-span, span);
      }
      return rects.some(r => polygonsIntersect(r, poly));
    }

    case 'tunnel-col': {
      const hw = h.colWidth * 0.45;
      const gapTop = h.gapCenter - h.gapSize / 2;
      const gapBot = h.gapCenter + h.gapSize / 2;
      if (gapTop > h.topY + 2) {
        const hh = (gapTop - h.topY) / 2;
        if (polygonsIntersect(obbPolygon(h.x, h.topY + hh, hw, hh, 0), poly)) return true;
      }
      if (h.bottomY > gapBot + 2) {
        const hh = (h.bottomY - gapBot) / 2;
        if (polygonsIntersect(obbPolygon(h.x, gapBot + hh, hw, hh, 0), poly)) return true;
      }
      return false;
    }

    case 'boomerang':
      return capsuleHitsPolygon(h.prevX, h.prevY, h.x, h.y, h.radius, poly);

    default:
      return false;
  }
}

export function shouldColorModeDamage(colorMode, movedDist) {
  if (colorMode === 'cyan') return movedDist > 0.16;
  if (colorMode === 'orange') return movedDist <= 0.16;
  return true;
}

export function evaluateWaveCollisions({
  hazards,
  soul,
  arena,
  heartPoly,
  grazePoly,
  krEnabled = false,
  onHit = () => {},
  onGraze = () => {},
}) {
  let timeShaved = 0;
  for (const h of hazards) {
    if (!h.damageEnabled || h.done) continue;
    if (!shouldColorModeDamage(h.colorMode, soul.movedDist)) continue;

    if (hazardHitsPolygon(h, heartPoly, arena)) {
      if (applySoulHit(soul, {damage: h.damage, kr: h.kr, krEnabled})) {
        arena.shake = Math.max(arena.shake, 5.5);
        onHit(h);
      }
      continue;
    }

    if (soul.invTicks === 0 && hazardHitsPolygon(h, grazePoly, arena)) {
      if (!soul.grazedIds.has(h.id)) {
        soul.grazedIds.add(h.id);
        awardTp(soul, h.grazeTp);
        timeShaved += h.grazeTime;
        soul.grazeFlash = 8;
        onGraze(h, true);
      } else {
        awardTp(soul, 0.12);
        timeShaved += 0.15;
        soul.grazeFlash = Math.max(soul.grazeFlash, 4);
        onGraze(h, false);
      }
    }
  }
  return {timeShaved};
}
