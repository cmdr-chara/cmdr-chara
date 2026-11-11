// Complete 12-attack choreography catalogue (3 Phases + 24s Climax) using
// authentic UNDERTALE Chaos Buster (obj_asriel_gunarm + spr_asriel_gunbolt +
// 7-segment rainbow meter + unhinged beam), DELTARUNE Ch.3 Roaring Knight
// Box-Splitter / Swords / Crescent Boomerangs, and 4-directional Blue Soul.

import {DEG_TO_RAD, boxLocalToWorld} from './geometry.js';
import {
  setArenaTarget,
  splitArena,
  mergeArena,
  slamSoul,
} from './soul-arena.js';
import {
  createChaosBuster,
  createBusterBolt,
  createThread,
  createDagger,
  createCleave,
  createReticleLunge,
  createWallTeeth,
  createTunnelColumn,
  createBoomerang,
} from './hazards.js';

export const ATTACK_CATALOG = [
  // ==================== PHASE 1 ====================
  {
    id: 'ATK-01',
    index: 0,
    phase: 1,
    duration: 240,
    soulMode: 'red',
    kr: false,
    arena: {cx: 320, cy: 312, width: 170, height: 170, angle: 0},
    title: {it: '01 · Fili Cremisi', en: '01 · Crimson Threads'},
    subtitle: {it: 'Fase 1 · Anima Rossa & Lame', en: 'Phase 1 · Red Soul & Blades'},
    pose: {head: 0, torso: 1, legs: 0, bladeTint: 'red'},
    setup(ctx) {
      ctx.setPose({head: 0, torso: 1, legs: 0, bladeTint: 'red'});
    },
    step(t, ctx) {
      const {rng, hazards, soul} = ctx;
      const cx = 320;
      const cy = 312;
      if (t === 8 || t === 44 || t === 80 || t === 116 || t === 148) {
        const slide = t >= 80 ? rng.sign() * 0.75 : 0;
        ctx.setPose({head: t >= 80 ? 18 : 0, torso: t % 2 === 0 ? 3 : 1, legs: 0, bladeTint: 'red'});
        for (let k = 0; k < 2; k++) {
          const horiz = (k + (t / 4)) % 2 === 0;
          if (horiz) {
            const yOff = clampOffset(soul.cy - cy + rng.range(-26, 26), -62, 62);
            hazards.push(createThread({
              x1: cx - 84,
              y1: cy + yOff,
              x2: cx + 84,
              y2: cy + yOff + rng.range(-18, 18),
              vy1: slide,
              vy2: -slide,
              warnTicks: 24,
              activeTicks: 16,
              recallTarget: t === 148 ? {x: 338, y: 150, speed: 6.4} : null,
            }));
          } else {
            const xOff = clampOffset(soul.cx - cx + rng.range(-26, 26), -62, 62);
            hazards.push(createThread({
              x1: cx + xOff,
              y1: cy - 84,
              x2: cx + xOff + rng.range(-18, 18),
              y2: cy + 84,
              vx1: slide,
              vx2: -slide,
              warnTicks: 24,
              activeTicks: 16,
              recallTarget: t === 148 ? {x: 338, y: 150, speed: 6.4} : null,
            }));
          }
        }
      }
      if (t === 178) {
        ctx.setPose({head: 18, torso: 3, legs: 0, bladeTint: 'red', trail: 1, trailTicks: 12});
        for (let i = 0; i < 4; i++) {
          const ang = (45 + i * 90) * DEG_TO_RAD;
          hazards.push(createDagger({
            spriteVariant: 'knightsword',
            x: cx + Math.cos(ang) * 98,
            y: cy + Math.sin(ang) * 98,
            aimSoul: true,
            warnTicks: 20,
            lockTicks: 8,
            speed: 6.4,
            colorMode: 'red',
          }));
        }
      }
    },
  },

  {
    id: 'ATK-02',
    index: 1,
    phase: 1,
    duration: 240,
    soulMode: 'red',
    kr: false,
    arena: {cx: 320, cy: 312, width: 190, height: 150, angle: 0},
    title: {it: '02 · Taglio Cromatico', en: '02 · Chromatic Cleave'},
    subtitle: {it: 'Fase 1 · Cyan & Orange', en: 'Phase 1 · Cyan & Orange'},
    pose: {head: 19, torso: 14, legs: 0, bladeTint: 'cyan'},
    setup(ctx) {
      ctx.state.seq = ['cyan', 'orange', 'cyan', 'orange'];
      ctx.setPose({head: 19, torso: 14, legs: 0, bladeTint: 'cyan'});
    },
    step(t, ctx) {
      const {rng, hazards, soul} = ctx;
      const beats = [12, 66, 120, 174];
      const idx = beats.indexOf(t);
      if (idx !== -1) {
        const color = ctx.state.seq[idx];
        const fromLeft = idx % 2 === 0;
        ctx.setPose({head: 19, torso: 14, legs: 0, bladeTint: color});
        const startX = fromLeft ? 226 : 414;
        const vx = fromLeft ? 5.6 : -5.6;
        hazards.push(createCleave({
          x1: startX,
          y1: 242,
          x2: startX,
          y2: 382,
          vx,
          vy: 0,
          width: 18,
          warnTicks: 22,
          lockTicks: 6,
          activeTicks: 34,
          colorMode: color,
        }));
        hazards.push(createDagger({
          spriteVariant: 'diamondsword',
          x: 320 + rng.range(-55, 55),
          y: 214,
          angle: 90,
          speed: 5.5,
          warnTicks: 18,
          lockTicks: 6,
          colorMode: 'white',
        }));
      }
      if (beats.includes(t - 28)) {
        const i = beats.indexOf(t - 28);
        const color = ctx.state.seq[i];
        ctx.setPose({
          head: 19,
          torso: i % 2 === 0 ? 15 : 16,
          legs: 0,
          bladeTint: color,
          trail: i % 2 === 0 ? 0 : 1,
          trailTicks: 12,
        });
      }
      if (t === 98 && soul) {
        hazards.push(createDagger({
          spriteVariant: '6knife',
          x: 204,
          y: soul.cy,
          angle: 0,
          speed: 5.8,
          warnTicks: 18,
          lockTicks: 6,
          colorMode: 'white',
        }));
      }
    },
  },

  {
    id: 'ATK-03',
    index: 2,
    phase: 1,
    duration: 240,
    soulMode: 'red',
    kr: false,
    arena: {cx: 320, cy: 312, width: 210, height: 145, angle: 0},
    title: {it: '03 · Duello in Controtempo', en: '03 · Counter-Step Duel'},
    subtitle: {it: 'Fase 1 · Mirini & Quickslash a X', en: 'Phase 1 · Crosshairs & X-Slash'},
    pose: {head: 2, torso: 12, legs: 1, bladeTint: 'red'},
    setup(ctx) {
      ctx.setPose({head: 2, torso: 12, legs: 1, bladeTint: 'red'});
    },
    step(t, ctx) {
      const {rng, hazards, soul} = ctx;
      if (t === 10 || t === 52 || t === 94 || t === 136) {
        const stepNo = Math.floor((t - 10) / 42);
        const angle = stepNo % 2 === 0 ? rng.range(-18, 18) : 90 + rng.range(-18, 18);
        const side = stepNo % 2 === 0 ? -26 : 26;
        ctx.setPose({
          head: 2,
          torso: stepNo % 2 === 0 ? 12 : 13,
          legs: 1,
          bladeTint: 'red',
          offsetX: side,
          afterimage: true,
        });
        hazards.push(createReticleLunge({
          x: soul.cx,
          y: soul.cy,
          angle,
          trackTicks: 16,
          lockTicks: 12,
          activeTicks: 11,
          width: 16,
        }));
      }
      if (t === 174) {
        ctx.setPose({head: 2, torso: 14, legs: 1, bladeTint: 'red', offsetX: 0});
        hazards.push(createCleave({
          x1: 225, y1: 244, x2: 415, y2: 380,
          width: 18, warnTicks: 22, lockTicks: 10, activeTicks: 16, colorMode: 'red',
        }));
        hazards.push(createCleave({
          x1: 415, y1: 244, x2: 225, y2: 380,
          width: 18, warnTicks: 22, lockTicks: 10, activeTicks: 16, colorMode: 'red',
        }));
      }
      if (t === 206) {
        ctx.setPose({head: 2, torso: 15, legs: 1, bladeTint: 'red', trail: 2, trailTicks: 14});
      }
    },
  },

  {
    id: 'ATK-04',
    index: 3,
    phase: 1,
    duration: 270,
    soulMode: 'red',
    kr: false,
    arena: {cx: 320, cy: 312, width: 180, height: 175, angle: 0},
    title: {it: '04 · Raffica Chaos Buster', en: '04 · Chaos Buster Volley'},
    subtitle: {it: 'Fase 1 · Chaos Buster & Focus [X]', en: 'Phase 1 · Chaos Buster & Focus [X]'},
    pose: {head: 3, torso: 2, legs: 0, bladeTint: 'red'},
    setup(ctx) {
      ctx.setPose({head: 3, torso: 2, legs: 0, bladeTint: 'red'});
      // 6 perimeter knives orbiting while twin Chaos Busters fire bolt spreads + rainbow laser!
      for (let i = 0; i < 6; i++) {
        ctx.hazards.push(createDagger({
          spriteVariant: '6knife',
          orbit: {
            cx: 320,
            cy: 312,
            radius: 118,
            angleDeg: i * 60,
            angularSpeed: 2.5,
            ticks: 42 + i * 26,
          },
          lockTicks: 10,
          speed: 6.2,
          colorMode: 'red',
        }));
      }
      // First authentic Chaos Buster (left flank): fires 3 bolt spreads, charges 7-seg meter, blasts rainbow beam!
      ctx.hazards.push(createChaosBuster({
        x: 168,
        y: 238,
        scale: 1.65,
        volleyCount: 3,
        volleyInterval: 14,
        volleySpread: 3,
        boltSpeed: 5.0,
      }));
    },
    step(t, ctx) {
      if (t === 108) {
        // Second authentic Chaos Buster from right flank!
        ctx.setPose({head: 18, torso: 3, legs: 0, bladeTint: 'red'});
        ctx.hazards.push(createChaosBuster({
          x: 472,
          y: 238,
          scale: 1.65,
          volleyCount: 3,
          volleyInterval: 13,
          volleySpread: 3,
          boltSpeed: 5.2,
        }));
      }
    },
  },

  // ==================== PHASE 2 ====================
  {
    id: 'ATK-05',
    index: 4,
    phase: 2,
    duration: 285,
    soulMode: 'blue',
    gravityDir: 'down',
    kr: false,
    arena: {cx: 320, cy: 312, width: 240, height: 165, angle: 0},
    title: {it: '05 · Caduta a Waterfall', en: '05 · Waterfall Drop'},
    subtitle: {it: 'Fase 2 · Anima Blu 4-Dir & Piattaforme', en: 'Phase 2 · 4-Dir Blue Soul & Platforms'},
    pose: {head: 17, torso: 14, legs: 1, bladeTint: 'red'},
    setup(ctx) {
      const {arena, soul, hazards} = ctx;
      soul.mode = 'blue';
      soul.gravityDir = 'down';
      soul.cy = 286;
      arena.platforms = [
        {x: 256, y: 342, w: 52, vx: 1.5, minX: 232, maxX: 408, bounce: true},
        {x: 320, y: 306, w: 52, vx: -1.6, minX: 232, maxX: 408, bounce: true},
        {x: 384, y: 272, w: 50, vx: 1.4, minX: 232, maxX: 408, bounce: true},
      ];
      hazards.push(createWallTeeth({
        wall: 'bottom',
        depth: 18,
        warnTicks: 22,
        activeTicks: 112,
      }));
      ctx.setPose({head: 17, torso: 1, legs: 1, bladeTint: 'red'});
    },
    step(t, ctx) {
      const {arena, soul, hazards} = ctx;
      if (t === 45 || t === 95) {
        hazards.push(createDagger({
          spriteVariant: 'knightsword',
          x: 448,
          y: t === 45 ? 298 : 332,
          angle: 180,
          speed: 4.8,
          warnTicks: 18,
          lockTicks: 6,
          colorMode: 'white',
        }));
      }
      if (t === 142) {
        arena.platforms = [];
        ctx.setPose({head: 6, torso: 14, legs: 1, bladeTint: 'red'});
        slamSoul(soul, arena, 'up');
        hazards.push(createWallTeeth({wall: 'top', depth: 26, warnTicks: 20, activeTicks: 24, gapStart: -0.25, gapEnd: 0.25}));
      }
      if (t === 190) {
        ctx.setPose({head: 6, torso: 16, legs: 1, bladeTint: 'red', trail: 1, trailTicks: 10});
        slamSoul(soul, arena, 'left');
        hazards.push(createWallTeeth({wall: 'left', depth: 28, warnTicks: 18, activeTicks: 24, gapStart: -0.3, gapEnd: 0.3}));
      }
      if (t === 236) {
        ctx.setPose({head: 6, torso: 15, legs: 1, bladeTint: 'red', trail: 0, trailTicks: 10});
        slamSoul(soul, arena, 'right');
        hazards.push(createWallTeeth({wall: 'right', depth: 28, warnTicks: 18, activeTicks: 24, gapStart: -0.3, gapEnd: 0.3}));
      }
    },
  },

  {
    id: 'ATK-06',
    index: 5,
    phase: 2,
    duration: 285,
    soulMode: 'red',
    kr: false,
    arena: {cx: 320, cy: 312, width: 200, height: 160, angle: 0},
    title: {it: '06 · Taglio Bipartito', en: '06 · Bifurcation'},
    subtitle: {it: 'Fase 2 · Roaring Knight Box-Splitter', en: 'Phase 2 · Roaring Knight Box-Splitter'},
    pose: {head: 5, torso: 11, legs: 1, bladeTint: 'red'},
    setup(ctx) {
      ctx.setPose({head: 5, torso: 12, legs: 1, bladeTint: 'red'});
      ctx.arena.splitCue = {x1: 320, y1: 224, x2: 320, y2: 400, ticksLeft: 26, totalTicks: 26, color: '#ed1c24'};
    },
    step(t, ctx) {
      const {arena, soul, hazards, rng} = ctx;
      if (t === 26) {
        ctx.setPose({head: 6, torso: 15, legs: 1, bladeTint: 'red', trail: 0, trailTicks: 14});
        splitArena(arena, soul, {axis: 'x', gap: 36, totalWidth: 260, totalHeight: 150, cx: 320, cy: 312});
        arena.shake = Math.max(arena.shake, 5);
        ctx.onSfx?.('box-split');
      }
      if (t >= 44 && t <= 128 && t % 21 === 0) {
        const b = arena.boxes[soul.boxIndex] ?? arena.boxes[0];
        hazards.push(createDagger({
          spriteVariant: 'diamondsword',
          x: b.cx + rng.range(-b.hw + 16, b.hw - 16),
          y: b.cy - b.hh - 22,
          angle: 90,
          speed: 5.6,
          warnTicks: 16,
          lockTicks: 6,
          colorMode: 'white',
        }));
        hazards.push(createThread({
          x1: b.cx - b.hw + 6,
          y1: soul.cy + rng.range(-18, 18),
          x2: b.cx + b.hw - 6,
          y2: soul.cy + rng.range(-18, 18),
          warnTicks: 22,
          activeTicks: 14,
        }));
      }
      if (t === 152) {
        mergeArena(arena, soul, {cx: 320, cy: 312, width: 210, height: 165, angle: -10});
        arena.splitCue = {x1: 205, y1: 330, x2: 435, y2: 294, ticksLeft: 28, totalTicks: 28, color: '#ed1c24'};
        ctx.setPose({head: 6, torso: 14, legs: 1, bladeTint: 'red'});
      }
      if (t === 180) {
        ctx.setPose({head: 6, torso: 16, legs: 1, bladeTint: 'red', trail: 2, trailTicks: 14});
        splitArena(arena, soul, {axis: 'y', gap: 36, totalWidth: 220, totalHeight: 186, cx: 320, cy: 312, angle: -10});
        arena.shake = Math.max(arena.shake, 5);
        ctx.onSfx?.('box-split');
      }
      if (t >= 196 && t <= 252 && t % 18 === 0) {
        const b = arena.boxes[soul.boxIndex] ?? arena.boxes[0];
        hazards.push(createDagger({
          spriteVariant: 'knightsword',
          x: b.cx - b.hw - 24,
          y: soul.cy + rng.range(-14, 14),
          angle: -10,
          speed: 6.0,
          warnTicks: 16,
          lockTicks: 6,
          colorMode: 'red',
        }));
      }
    },
  },

  {
    id: 'ATK-07',
    index: 6,
    phase: 2,
    duration: 295,
    soulMode: 'red',
    kr: false,
    arena: {cx: 320, cy: 312, width: 178, height: 178, angle: 0},
    title: {it: '07 · Pendolo Chaos Buster', en: '07 · Chaos Buster Pendulum'},
    subtitle: {it: 'Fase 2 · OBB ±28° & Chaos Blaster', en: 'Phase 2 · OBB ±28° & Chaos Blasters'},
    pose: {head: 6, torso: 1, legs: 1, bladeTint: 'red'},
    setup(ctx) {
      ctx.setPose({head: 6, torso: 1, legs: 1, bladeTint: 'red'});
    },
    step(t, ctx) {
      const {arena, hazards} = ctx;
      const tilt = Math.sin((t / 295) * Math.PI * 3) * 28;
      setArenaTarget(arena, {angle: tilt, lerpSpeed: 0.35});

      // Authentic Asriel Chaos Blasters flying in around the tilting OBB arena!
      if (t % 42 === 4 && t <= 216) {
        const idx = Math.floor(t / 42);
        const anchors = [
          {x: 162, y: 242},
          {x: 478, y: 242},
          {x: 162, y: 378},
          {x: 478, y: 378},
          {x: 220, y: 186},
          {x: 420, y: 186},
        ];
        const pos = anchors[idx % anchors.length];
        hazards.push(createChaosBuster({
          x: pos.x,
          y: pos.y,
          scale: 1.65,
          volleyCount: 0, // Direct 7-segment charge -> spin -> jaw unhinge -> rainbow beam!
        }));
      }
    },
  },

  {
    id: 'ATK-08',
    index: 7,
    phase: 2,
    duration: 285,
    soulMode: 'red',
    kr: false,
    arena: {cx: 320, cy: 312, width: 310, height: 140, angle: 0},
    title: {it: '08 · Corridoio di Lame', en: '08 · Judgment Tunnel'},
    subtitle: {it: 'Fase 2 · Sword Tunnel Continuo', en: 'Phase 2 · Winding Sword Tunnel'},
    pose: {head: 6, torso: 13, legs: 1, bladeTint: 'red'},
    setup(ctx) {
      ctx.setPose({head: 6, torso: 13, legs: 1, bladeTint: 'red', afterimage: true});
      ctx.state.phaseOffset = ctx.rng.range(0, Math.PI * 2);
    },
    step(t, ctx) {
      const {hazards, soul} = ctx;
      if (t <= 220 && t % 4 === 0) {
        const prog = t / 220;
        const gapSize = 68 - 20 * prog;
        const gapCenter = 312 + Math.sin(t * 0.075 + ctx.state.phaseOffset) * 34;
        hazards.push(createTunnelColumn({
          x: 476,
          vx: -4.4,
          topY: 247,
          bottomY: 377,
          gapCenter,
          gapSize,
          colWidth: 14,
          minX: 170,
          maxX: 470,
        }));
      }
      if (t === 190 || t === 218 || t === 244) {
        ctx.setPose({
          head: 6,
          torso: t === 218 ? 16 : 15,
          legs: 1,
          bladeTint: 'red',
          trail: t === 218 ? 1 : 2,
          trailTicks: 10,
          afterimage: true,
        });
        hazards.push(createCleave({
          x1: 170,
          y1: soul.cy,
          x2: 470,
          y2: soul.cy + (t === 218 ? -16 : 16),
          width: 16,
          warnTicks: 22,
          lockTicks: 8,
          activeTicks: 12,
          colorMode: 'red',
        }));
      }
    },
  },

  // ==================== PHASE 3 (KR ACTIVE) ====================
  {
    id: 'ATK-09',
    index: 8,
    phase: 3,
    duration: 300,
    soulMode: 'blue',
    gravityDir: 'down',
    kr: true,
    arena: {cx: 320, cy: 312, width: 200, height: 180, angle: 0},
    title: {it: '09 · Schianto Cromatico', en: '09 · Slam & Rift'},
    subtitle: {it: 'Fase 3 · KR + Wall Slams + Cyan/Orange', en: 'Phase 3 · KR + Slams + Cyan/Orange'},
    pose: {head: 7, torso: 14, legs: 1, bladeTint: 'cyan'},
    setup(ctx) {
      ctx.soul.mode = 'blue';
      ctx.soul.gravityDir = 'down';
      ctx.setPose({head: 7, torso: 14, legs: 1, bladeTint: 'cyan'});
    },
    step(t, ctx) {
      const {arena, soul, hazards} = ctx;
      const dirs = ['down', 'left', 'up', 'right'];
      const colors = ['cyan', 'orange', 'cyan', 'orange'];
      const slamBeats = [8, 78, 148, 218];
      const bIdx = slamBeats.indexOf(t);
      if (bIdx !== -1) {
        const dir = dirs[bIdx];
        const color = colors[bIdx];
        ctx.setPose({head: 7, torso: 14, legs: 1, bladeTint: color});
        slamSoul(soul, arena, dir);
        hazards.push(createWallTeeth({
          wall: dir,
          depth: 30,
          warnTicks: 20,
          activeTicks: 22,
        }));
        const verticalSweep = dir === 'down' || dir === 'up';
        if (verticalSweep) {
          hazards.push(createCleave({
            x1: 224, y1: 228, x2: 224, y2: 396,
            vx: 5.2, vy: 0, width: 16, warnTicks: 26, lockTicks: 6, activeTicks: 34, colorMode: color,
          }));
        } else {
          hazards.push(createCleave({
            x1: 226, y1: 226, x2: 414, y2: 226,
            vx: 0, vy: 5.2, width: 16, warnTicks: 26, lockTicks: 6, activeTicks: 34, colorMode: color,
          }));
        }
      }
      if (slamBeats.includes(t - 32)) {
        const i = slamBeats.indexOf(t - 32);
        ctx.setPose({
          head: 7,
          torso: i % 2 === 0 ? 15 : 16,
          legs: 1,
          bladeTint: colors[i],
          trail: i % 2 === 0 ? 0 : 1,
          trailTicks: 12,
        });
      }
    },
  },

  {
    id: 'ATK-10',
    index: 9,
    phase: 3,
    duration: 300,
    soulMode: 'red',
    kr: true,
    arena: {cx: 320, cy: 312, width: 220, height: 155, angle: 0},
    title: {it: '10 · Gemelle Inclinate', en: '10 · Severed Twins'},
    subtitle: {it: 'Fase 3 · KR + 2 Sub-Box OBB ±15° + Falci', en: 'Phase 3 · KR + Twin OBBs + Crescents'},
    pose: {head: 7, torso: 4, legs: 1, bladeTint: 'red'},
    setup(ctx) {
      ctx.setPose({head: 7, torso: 14, legs: 1, bladeTint: 'red'});
      ctx.arena.splitCue = {x1: 320, y1: 225, x2: 320, y2: 400, ticksLeft: 22, totalTicks: 22, color: '#ed1c24'};
    },
    step(t, ctx) {
      const {arena, soul, hazards, rng} = ctx;
      if (t === 22) {
        splitArena(arena, soul, {axis: 'x', gap: 34, totalWidth: 266, totalHeight: 148, cx: 320, cy: 312, angle: 15});
        ctx.setPose({head: 7, torso: 15, legs: 1, bladeTint: 'red', trail: 2, trailTicks: 12});
        ctx.onSfx?.('box-split');
      }
      if (t > 22 && arena.boxes.length === 2) {
        const angle = Math.cos(((t - 22) / 260) * Math.PI * 2) * 15;
        const gap = 34;
        const subHw = arena.boxes[0].targetHw;
        const offset = subHw + gap / 2;
        const lw = boxLocalToWorld(-offset, 0, {cx: 320, cy: 312, angle});
        const rw = boxLocalToWorld(offset, 0, {cx: 320, cy: 312, angle});
        arena.boxes[0].targetCx = lw.x;
        arena.boxes[0].targetCy = lw.y;
        arena.boxes[0].targetAngle = angle;
        arena.boxes[1].targetCx = rw.x;
        arena.boxes[1].targetCy = rw.y;
        arena.boxes[1].targetAngle = angle;
      }

      if (t >= 34 && t <= 246 && t % 28 === 6) {
        const fromTop = Math.floor(t / 28) % 2 === 0;
        const b = arena.boxes[soul.boxIndex] ?? arena.boxes[0];
        const x0 = b.cx + rng.range(-54, 54);
        const y0 = fromTop ? b.cy - 92 : b.cy + 92;
        const x1 = b.cx + rng.range(-48, 48);
        const y1 = fromTop ? b.cy + 88 : b.cy - 88;
        hazards.push(createBoomerang({
          x0,
          y0,
          cx: soul.cx + rng.sign() * 54,
          cy: soul.cy,
          x1,
          y1,
          warnTicks: 18,
          outTicks: 26,
          turnTicks: 10,
          backTicks: 26,
        }));
      }
    },
  },

  {
    id: 'ATK-11',
    index: 10,
    phase: 3,
    duration: 315,
    soulMode: 'blue',
    gravityDir: 'down',
    kr: true,
    arena: {cx: 320, cy: 312, width: 220, height: 170, angle: 0},
    title: {it: '11 · Elica Chaos Buster', en: '11 · Chaos Buster Helix'},
    subtitle: {it: 'Fase 3 · KR + Elica Bolt → Spirale Lame', en: 'Phase 3 · KR + Bolt Helix → Blade Spiral'},
    pose: {head: 13, torso: 11, legs: 1, bladeTint: 'red'},
    setup(ctx) {
      const {arena, soul, hazards} = ctx;
      soul.mode = 'blue';
      soul.gravityDir = 'down';
      arena.platforms = [
        {x: 274, y: 340, w: 50, vx: 1.2, minX: 242, maxX: 398, bounce: true},
        {x: 366, y: 294, w: 50, vx: -1.2, minX: 242, maxX: 398, bounce: true},
      ];
      ctx.setPose({head: 13, torso: 12, legs: 1, bladeTint: 'red'});
      // Flanking Chaos Busters firing twin sinusoidal bolt helices + unhinged beam!
      hazards.push(createChaosBuster({
        x: 154,
        y: 312,
        scale: 1.55,
        volleyCount: 4,
        volleyInterval: 15,
        volleySpread: 2,
        boltSpeed: 4.8,
      }));
    },
    step(t, ctx) {
      const {arena, soul, hazards} = ctx;
      if (t <= 126 && t % 8 === 0) {
        const yB = 312 - Math.sin(t * 0.15) * 56;
        hazards.push(createBusterBolt({
          x: 445,
          y: yB,
          vx: -3.8,
          vy: 0,
          angle: 180,
          warnTicks: 8,
          activeTicks: 75,
        }));
      }
      if (t === 156) {
        arena.platforms = [];
        arena.flash = 0.5;
        soul.mode = 'red';
        soul.velG = 0;
        setArenaTarget(arena, {cx: 320, cy: 312, width: 180, height: 180, angle: 0});
        ctx.setPose({head: 13, torso: 3, legs: 1, bladeTint: 'red', trail: 1, trailTicks: 12});
        ctx.onSfx?.('bell');
      }
      if (t >= 170 && t <= 278 && (t - 170) % 9 === 0) {
        const idx = Math.floor((t - 170) / 9);
        const rad = idx * 30 * DEG_TO_RAD;
        hazards.push(createDagger({
          spriteVariant: idx % 2 === 0 ? 'knightsword' : 'diamondsword',
          x: 320 + Math.cos(rad) * 116,
          y: 312 + Math.sin(rad) * 116,
          aimSoul: true,
          warnTicks: 16,
          lockTicks: 8,
          speed: 6.3,
          colorMode: 'red',
        }));
      }
    },
  },

  // ==================== CLIMAX (24s / 720 TICKS) ====================
  {
    id: 'ATK-12',
    index: 11,
    phase: 3,
    duration: 720,
    minDurationFloor: 690,
    unlocksSpare: true,
    soulMode: 'blue',
    gravityDir: 'down',
    kr: true,
    arena: {cx: 320, cy: 312, width: 196, height: 176, angle: 0},
    title: {it: '12 · Last Determination (Climax)', en: '12 · Last Determination (Climax)'},
    subtitle: {it: 'Climax 24s · Chaos Blaster Wheel + Fendente 1px', en: '24s Climax · Chaos Blaster Wheel + 1px Halt'},
    pose: {head: 7, torso: 1, legs: 1, bladeTint: 'red'},
    setup(ctx) {
      ctx.soul.mode = 'blue';
      ctx.soul.gravityDir = 'down';
      ctx.setPose({head: 7, torso: 1, legs: 1, bladeTint: 'red'});
    },
    step(t, ctx) {
      const {arena, soul, hazards} = ctx;

      // MOVEMENT I (0..179): 4 Cardinal Wall Slams!
      if (t === 10 || t === 52 || t === 94 || t === 136) {
        const dirs = ['down', 'left', 'up', 'right'];
        const d = dirs[Math.floor((t - 10) / 42)];
        ctx.setPose({head: 7, torso: 14, legs: 1, bladeTint: 'red', trail: 0, trailTicks: 9});
        slamSoul(soul, arena, d);
        hazards.push(createWallTeeth({
          wall: d,
          depth: 28,
          warnTicks: 18,
          activeTicks: 20,
          gapStart: -0.28,
          gapEnd: 0.28,
        }));
      }

      // MOVEMENT II (180..359): Roaring Knight Box-Splitter + Cyan/Orange Chromatic Sweeps!
      if (t === 180) {
        soul.mode = 'red';
        soul.velG = 0;
        arena.splitCue = {x1: 320, y1: 224, x2: 320, y2: 400, ticksLeft: 20, totalTicks: 20, color: '#ed1c24'};
        ctx.setPose({head: 8, torso: 14, legs: 1, bladeTint: 'cyan'});
      }
      if (t === 200) {
        splitArena(arena, soul, {axis: 'x', gap: 36, totalWidth: 264, totalHeight: 154, cx: 320, cy: 312});
        ctx.setPose({head: 8, torso: 15, legs: 1, bladeTint: 'cyan', trail: 0, trailTicks: 12});
        ctx.onSfx?.('box-split');
      }
      if (t === 218 || t === 268 || t === 314) {
        const color = t === 268 ? 'orange' : 'cyan';
        ctx.setPose({head: 8, torso: 16, legs: 1, bladeTint: color, trail: 1, trailTicks: 10});
        hazards.push(createCleave({
          x1: 184, y1: 236, x2: 456, y2: 236,
          vx: 0, vy: 5.0, width: 16, warnTicks: 20, lockTicks: 6, activeTicks: 32, colorMode: color,
        }));
      }

      // MOVEMENT III (360..569): 360° OBB Spin + Authentic Chaos Blaster Wheel & Crimson Threads!
      if (t === 360) {
        mergeArena(arena, soul, {cx: 320, cy: 312, width: 185, height: 185, angle: 0});
        arena.boxes[0].spinSpeed = 1.8;
        ctx.setPose({head: 8, torso: 3, legs: 1, bladeTint: 'red'});
      }
      if (t >= 372 && t <= 504 && (t - 372) % 33 === 0) {
        const stepIdx = Math.floor((t - 372) / 33);
        const rad = stepIdx * 72 * DEG_TO_RAD;
        hazards.push(createChaosBuster({
          x: 320 + Math.cos(rad) * 154,
          y: 312 + Math.sin(rad) * 144,
          scale: 1.6,
          volleyCount: 0,
        }));
        hazards.push(createThread({
          x1: 320 - 86,
          y1: soul.cy,
          x2: 320 + 86,
          y2: soul.cy,
          warnTicks: 22,
          activeTicks: 14,
        }));
      }

      // MOVEMENT IV (570..720): Giant Final Cleave Halting 1px From Soul -> Chara Lowers Knife!
      if (t === 570) {
        hazards.length = 0;
        const b = arena.boxes[0];
        b.spinSpeed = 0;
        setArenaTarget(arena, {cx: 320, cy: 312, width: 176, height: 176, angle: 0, lerpSpeed: 0.25});
        ctx.setPose({head: 15, torso: 14, legs: 1, bladeTint: 'red'});
      }
      if (t === 605) {
        hazards.push(createCleave({
          x1: 220,
          y1: 204,
          x2: 420,
          y2: 204,
          vx: 0,
          vy: 7.5,
          width: 22,
          warnTicks: 20,
          lockTicks: 8,
          activeTicks: 56,
          fadeTicks: 16,
          haltBeforeSoul: true,
          colorMode: 'red',
        }));
      }
      if (t === 635) {
        ctx.setPose({head: 15, torso: 15, legs: 1, bladeTint: 'red', trail: 0, trailTicks: 16});
      }
      if (t === 676) {
        ctx.setPose({head: 28, torso: 6, legs: 0, bladeTint: 'red'});
      }
    },
  },
];

function clampOffset(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function getAttackByIdOrIndex(query) {
  if (typeof query === 'number') {
    return ATTACK_CATALOG[((query % ATTACK_CATALOG.length) + ATTACK_CATALOG.length) % ATTACK_CATALOG.length];
  }
  const clean = String(query ?? '').trim().toUpperCase();
  if (!clean) return null;
  const exact = ATTACK_CATALOG.find(a => a.id === clean);
  if (exact) return exact;
  const numMatch = clean.match(/(\d{1,2})/);
  if (numMatch) {
    const idx = Number(numMatch[1]) - 1;
    if (idx >= 0 && idx < ATTACK_CATALOG.length) return ATTACK_CATALOG[idx];
  }
  return null;
}
