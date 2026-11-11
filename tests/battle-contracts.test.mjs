import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {profile} from '../portfolio/portfolio.js';
import {NativePause} from '../portfolio/native-text.js';
import {
  heartPolygon,
  grazePolygon,
  isSoulInsideBox,
} from '../portfolio/battle/geometry.js';
import {
  createArena,
  createSoul,
  stepArena,
  stepSoul,
  stepKarma,
  slamSoul,
  gravityAccelForVelocity,
  applySoulHit,
} from '../portfolio/battle/soul-arena.js';
import {
  createChaosBuster,
  createCleave,
  createDagger,
  stepHazards,
  evaluateWaveCollisions,
} from '../portfolio/battle/hazards.js';
import {
  ATTACK_CATALOG,
  getAttackByIdOrIndex,
} from '../portfolio/battle/attacks.js';
import {
  createEncounter,
  stepEncounter,
  handleEncounterAction,
  startWave,
  battleStrings,
} from '../portfolio/battle/encounter.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(
  fs.readFileSync(path.join(rootDir, 'portfolio', 'game-assets', 'manifest.json'), 'utf8'),
);

test('all 12 attacks exist across Phases 1-3 with bilingual titles and valid Chara rig indices', () => {
  assert.equal(ATTACK_CATALOG.length, 12);
  const cb = manifest.charaBattle;
  assert.ok(cb, 'manifest.charaBattle must exist');
  assert.equal(cb.heads.length, 31);
  assert.equal(cb.torsos.length, 17);
  assert.equal(cb.legs.length, 2);
  assert.equal(cb.trails.length, 3);

  const seenIds = new Set();
  const phaseCounts = {1: 0, 2: 0, 3: 0};

  ATTACK_CATALOG.forEach((atk, i) => {
    const expectedId = `ATK-${String(i + 1).padStart(2, '0')}`;
    assert.equal(atk.id, expectedId);
    assert.equal(atk.index, i);
    assert.ok(!seenIds.has(atk.id));
    seenIds.add(atk.id);
    phaseCounts[atk.phase]++;

    assert.ok(atk.title.it.length > 0 && atk.title.en.length > 0);
    assert.ok(atk.subtitle.it.length > 0 && atk.subtitle.en.length > 0);
    assert.ok(atk.pose.head >= 0 && atk.pose.head < cb.heads.length);
    assert.ok(atk.pose.torso >= 0 && atk.pose.torso < cb.torsos.length);
    assert.ok(atk.pose.legs >= 0 && atk.pose.legs < cb.legs.length);
    assert.equal(getAttackByIdOrIndex(expectedId), atk);
    assert.equal(getAttackByIdOrIndex(String(i + 1)), atk);
  });

  assert.deepEqual(phaseCounts, {1: 4, 2: 4, 3: 4});
});

test('all 12 attacks are deterministic for a fixed seed, enforce damageEnabled === false during telegraphs, and clamp soul inside OBB/split boxes', () => {
  const nonLethalStates = new Set([
    'WARN', 'LOCK', 'ORBIT', 'TURN', 'FADE',
    'SUMMON', 'VOLLEY', 'CHARGE', 'SPIN', 'AIM', 'OPEN',
  ]);
  const cb = manifest.charaBattle;

  for (const atk of ATTACK_CATALOG) {
    const runSimulation = () => {
      const enc = createEncounter({
        projects: profile.projects,
        lang: 'it',
        seed: 0x1234abcd + atk.index,
        initialAttack: atk.id,
      });
      enc.godMode = true; // Run full attack duration even under aggressive wall-pushing inputs

      const snapshots = [];
      const seenActiveIds = new Set();
      let guard = 0;
      while (enc.state === 'WAVE' && guard < 1000) {
        const t = enc.wave.tick;
        const input = {
          left: (t % 40) < 12,
          right: (t % 40) >= 20 && (t % 40) < 32,
          up: (t % 30) < 14,
          down: (t % 30) >= 18 && (t % 30) < 26,
          focus: (t % 16) < 6,
        };
        stepEncounter(enc, input);

        // Verify Chara rig indices stay valid on every single tick!
        assert.ok(enc.charaPose.head >= 0 && enc.charaPose.head < cb.heads.length, `${atk.id} invalid head`);
        assert.ok(enc.charaPose.torso >= 0 && enc.charaPose.torso < cb.torsos.length, `${atk.id} invalid torso`);
        assert.ok(enc.charaPose.legs >= 0 && enc.charaPose.legs < cb.legs.length, `${atk.id} invalid legs`);

        if (enc.state === 'WAVE') {
          const activeBox = enc.arena.boxes[enc.soul.boxIndex] ?? enc.arena.boxes[0];
          assert.ok(
            isSoulInsideBox(enc.soul.cx, enc.soul.cy, activeBox, 1.25),
            `${atk.id} tick ${t}: soul (${enc.soul.cx.toFixed(2)}, ${enc.soul.cy.toFixed(2)}) escaped box (${activeBox.cx.toFixed(2)}, ${activeBox.cy.toFixed(2)}, angle=${activeBox.angle.toFixed(2)})`,
          );

          for (const h of enc.hazards) {
            if (h.damageEnabled) seenActiveIds.add(h.id);
            if (nonLethalStates.has(h.state)) {
              assert.equal(
                h.damageEnabled,
                false,
                `${atk.id} tick ${t}: hazard ${h.kind} in telegraph/fade state ${h.state} had damageEnabled=true`,
              );
            }
            if (h.haltBeforeSoul) {
              assert.equal(h.damageEnabled, false, `${atk.id}: haltBeforeSoul cleave must never deal damage`);
            }
          }

          if (t % 25 === 0) {
            snapshots.push({
              t,
              sx: Number(enc.soul.cx.toFixed(4)),
              sy: Number(enc.soul.cy.toFixed(4)),
              hp: enc.soul.hp,
              tp: Number(enc.soul.tp.toFixed(4)),
              boxes: enc.arena.boxes.length,
              hazards: enc.hazards.length,
            });
          }
        }
        guard++;
      }
      assert.ok(guard < 1000, `${atk.id} did not terminate cleanly`);
      assert.ok(seenActiveIds.size >= 3, `${atk.id} must spawn at least 3 active hazards (got ${seenActiveIds.size})`);
      assert.equal(enc.state, 'MENU');
      return snapshots;
    };

    const runA = runSimulation();
    const runB = runSimulation();
    assert.deepEqual(runA, runB, `Non-deterministic trajectory detected in ${atk.id}`);
  }
});

test('Blue Soul 4-tier gravity curve, early jump-release cut, moving platforms, and 4-way Wall Slams hold', () => {
  assert.equal(gravityAccelForVelocity(-5.5), 0.2);
  assert.equal(gravityAccelForVelocity(-2.5), 0.5);
  assert.equal(gravityAccelForVelocity(0.0), 0.2);
  assert.equal(gravityAccelForVelocity(2.0), 0.6);

  const arena = createArena({cx: 320, cy: 312, width: 220, height: 160, angle: 0});
  const soul = createSoul({cx: 320, cy: 312, mode: 'blue', gravityDir: 'down'});

  // Let soul land on floor
  for (let i = 0; i < 30; i++) {
    stepArena(arena);
    stepSoul(soul, arena, {});
  }
  assert.equal(soul.grounded, true);

  // Jump upward, then cut jump early -> velocity snaps to -1
  stepSoul(soul, arena, {up: true});
  assert.ok(soul.velG < -5);
  stepSoul(soul, arena, {up: false});
  assert.ok(soul.velG >= -1 && soul.velG <= -0.4, `Expected jump-cut near -1 + gravity, got ${soul.velG}`);

  // Moving platform carry test
  arena.platforms = [{x: 320, y: 330, w: 60, vx: 2.0, minX: 250, maxX: 390, bounce: true}];
  soul.cx = 320;
  soul.cy = 316;
  soul.velG = 2;
  soul.grounded = false;
  for (let i = 0; i < 8; i++) {
    stepArena(arena);
    stepSoul(soul, arena, {});
  }
  assert.equal(soul.grounded, true);
  assert.ok(soul.cx > 324, `Expected moving platform to carry soul right, got cx=${soul.cx}`);

  // 4-directional Wall Slams reach each target wall and trigger impact
  arena.platforms = [];
  for (const dir of ['up', 'left', 'right', 'down']) {
    let impacted = false;
    slamSoul(soul, arena, dir);
    for (let i = 0; i < 30; i++) {
      stepArena(arena);
      stepSoul(soul, arena, {}, {onSlamImpact: () => { impacted = true; }});
    }
    assert.equal(impacted, true, `Wall slam toward ${dir} did not register wall impact`);
    assert.equal(soul.grounded, true);
  }
});

test('Cyan/Orange velocity gates, Focus 0.5x speed, 50x50 Graze TP + timer shave, and non-lethal KR 1 HP floor hold', () => {
  const arena = createArena({cx: 320, cy: 312, width: 200, height: 160});
  const soul = createSoul({cx: 320, cy: 312, mode: 'red', maxHp: 60, hp: 60});

  // Focus 0.5x speed: normal step = 4px, focus step = 2px
  stepSoul(soul, arena, {right: true, focus: false});
  assert.equal(soul.movedDist, 4);
  stepSoul(soul, arena, {right: true, focus: true});
  assert.equal(soul.movedDist, 2);

  // Cyan cleave passing over stationary soul -> 0 damage; over moving soul -> damages!
  soul.cx = 320;
  soul.cy = 312;
  stepSoul(soul, arena, {}); // movedDist === 0
  const cyan = createCleave({x1: 240, y1: 312, x2: 400, y2: 312, width: 18, warnTicks: 0, lockTicks: 0, activeTicks: 10, colorMode: 'cyan'});
  cyan.state = 'ACTIVE';
  cyan.damageEnabled = true;
  evaluateWaveCollisions({
    hazards: [cyan],
    soul,
    arena,
    heartPoly: heartPolygon(soul.cx, soul.cy),
    grazePoly: grazePolygon(soul.cx, soul.cy),
  });
  assert.equal(soul.hp, 60, 'Stationary soul must pass Cyan safely');

  // Orange cleave passing over moving soul -> 0 damage; over stationary soul -> damages!
  const orange = createCleave({x1: 240, y1: 312, x2: 400, y2: 312, width: 18, warnTicks: 0, lockTicks: 0, activeTicks: 10, colorMode: 'orange'});
  orange.state = 'ACTIVE';
  orange.damageEnabled = true;
  stepSoul(soul, arena, {left: true}); // movedDist === 4
  evaluateWaveCollisions({
    hazards: [orange],
    soul,
    arena,
    heartPoly: heartPolygon(soul.cx, soul.cy),
    grazePoly: grazePolygon(soul.cx, soul.cy),
  });
  assert.equal(soul.hp, 60, 'Moving soul must pass Orange safely');

  stepSoul(soul, arena, {}); // stationary on Orange -> hit!
  evaluateWaveCollisions({
    hazards: [orange],
    soul,
    arena,
    heartPoly: heartPolygon(soul.cx, soul.cy),
    grazePoly: grazePolygon(soul.cx, soul.cy),
  });
  assert.ok(soul.hp < 60, 'Stationary soul must take damage from Orange');

  // Graze Ring: bullet 16px above soul misses tapered heart core but hits 50x50 graze box!
  soul.invTicks = 0;
  soul.tp = 0;
  const hpBeforeGraze = soul.hp;
  const skimDagger = createDagger({x: soul.cx, y: soul.cy - 18, angle: 0, warnTicks: 0, lockTicks: 0});
  skimDagger.state = 'ACTIVE';
  skimDagger.damageEnabled = true;
  const {timeShaved} = evaluateWaveCollisions({
    hazards: [skimDagger],
    soul,
    arena,
    heartPoly: heartPolygon(soul.cx, soul.cy),
    grazePoly: grazePolygon(soul.cx, soul.cy),
  });
  assert.equal(soul.hp, hpBeforeGraze, 'Skimming dagger inside Graze ring must not hurt core');
  assert.ok(soul.tp > 0, 'Grazing must award TP');
  assert.ok(timeShaved > 0, 'Grazing must shave wave ticks');

  // KR Karma floor: even huge KR at low HP never kills the player (stops strictly at 1 HP)
  soul.hp = 8;
  soul.invTicks = 0;
  applySoulHit(soul, {damage: 2, kr: 25, krEnabled: true});
  assert.equal(soul.hp, 6);
  assert.equal(soul.kr, 5);
  for (let i = 0; i < 120; i++) {
    stepKarma(soul);
  }
  assert.equal(soul.hp, 1, 'KR drain must never reduce HP below 1');
  assert.equal(soul.kr, 0);
});

test('Climax ATK-12 halts final cleave harmlessly before soul and both Pacifist & Fighter routes unlock Chara walk', () => {
  // 1. Climax ATK-12 full progression unlocked Spare
  const climaxEnc = createEncounter({projects: profile.projects, lang: 'it'});
  climaxEnc.godMode = true;
  startWave(climaxEnc, 11, {practice: false});
  let sawHaltedCleave = false;
  while (climaxEnc.state === 'WAVE') {
    stepEncounter(climaxEnc, {});
    if (climaxEnc.hazards.some(h => h.haltBeforeSoul && h.halted)) {
      sawHaltedCleave = true;
    }
  }
  assert.equal(sawHaltedCleave, true, 'ATK-12 Movement IV must halt its final cleave 1px before the soul');
  assert.equal(climaxEnc.canSpare, true, 'Surviving ATK-12 in full fight must enable Spare');
  assert.equal(climaxEnc.charaPose.torso, 6, 'Chara should lower her knife to open-hand pose');

  // 2. Pacifist route: 5 project Talks -> MERCY -> Spare triggers onVictoryUnlock('pacifist')
  let unlockedRoute = null;
  const pacEnc = createEncounter({
    projects: profile.projects,
    lang: 'en',
    onVictoryUnlock: route => { unlockedRoute = route; },
  });
  for (let p = 0; p < 5; p++) {
    handleEncounterAction(pacEnc, 'select-menu', 1); // ACT
    handleEncounterAction(pacEnc, 'select-sub', 1); // Talk (Project)
    assert.equal(pacEnc.state, 'DIALOGUE');
    handleEncounterAction(pacEnc, 'cancel'); // instant reveal
    handleEncounterAction(pacEnc, 'confirm'); // start wave
    assert.equal(pacEnc.state, 'WAVE');
    pacEnc.wave.ticksRemaining = 0;
    pacEnc.wave.minFloor = 0;
    stepEncounter(pacEnc, {});
    assert.equal(pacEnc.state, 'MENU');
  }
  assert.equal(pacEnc.canSpare, true);
  handleEncounterAction(pacEnc, 'select-menu', 3); // MERCY
  handleEncounterAction(pacEnc, 'select-sub', 0); // Spare
  assert.equal(pacEnc.state, 'VICTORY');
  assert.equal(unlockedRoute, 'pacifist');

  // 3. Fighter route: center strikes + 50% TP crit reduce bossHp to 0 and trigger onVictoryUnlock('fighter')
  let fighterRoute = null;
  const figEnc = createEncounter({
    projects: profile.projects,
    lang: 'it',
    onVictoryUnlock: route => { fighterRoute = route; },
  });
  let rounds = 0;
  while (figEnc.state !== 'VICTORY' && rounds < 10) {
    figEnc.soul.tp = 60; // Enable Crimson TP Crit!
    handleEncounterAction(figEnc, 'select-menu', 0); // FIGHT
    assert.equal(figEnc.state, 'TARGET');
    figEnc.targetCursorX = 320; // Dead-centre hit
    handleEncounterAction(figEnc, 'confirm');
    assert.equal(figEnc.state, 'STRIKE');
    for (let i = 0; i < 40; i++) stepEncounter(figEnc, {});
    if (figEnc.state === 'DIALOGUE') {
      handleEncounterAction(figEnc, 'cancel');
      handleEncounterAction(figEnc, 'confirm');
      figEnc.wave.ticksRemaining = 0;
      figEnc.wave.minFloor = 0;
      stepEncounter(figEnc, {});
    }
    rounds++;
  }
  assert.equal(figEnc.state, 'VICTORY');
  assert.equal(fighterRoute, 'fighter');

  // 4. NativePause Chara STAT verification (Real Knife + The Locket)
  const drawn = [];
  const pause = new NativePause({
    character: 'chara',
    drawText: str => drawn.push(str),
  });
  pause.input('down'); // select STAT
  pause.input('confirm');
  pause.draw();
  assert.ok(drawn.includes('"CHARA"'), 'Pause STAT must display "CHARA"');
  assert.ok(drawn.some(s => s.includes('Real Knife')), 'Pause STAT must equip Real Knife for Chara');
  assert.ok(drawn.some(s => s.includes('The Locket')), 'Pause STAT must equip The Locket for Chara');

  // Bilingual battle strings parity check
  assert.deepEqual(Object.keys(battleStrings('it')).sort(), Object.keys(battleStrings('en')).sort());
});

test('authentic Asriel Chaos Buster runs SUMMON -> VOLLEY -> CHARGE -> SPIN -> AIM -> OPEN -> ACTIVE -> FADE with real SFX events', () => {
  const arena = createArena({cx: 320, cy: 312, width: 180, height: 180});
  const soul = createSoul({cx: 320, cy: 312});
  const buster = createChaosBuster({
    x: 180,
    y: 230,
    scale: 1.7,
    volleyCount: 2,
    volleyInterval: 10,
    volleySpread: 3,
  });

  const seenStates = new Set([buster.state]);
  const sfxEvents = [];
  const spawnedBolts = [];
  let activeBeamTicks = 0;

  for (let i = 0; i < 200 && !buster.done; i++) {
    const out = [];
    stepHazards([buster], soul, arena, out, {onSfx: s => sfxEvents.push(s)});
    seenStates.add(buster.state);
    if (out.length) spawnedBolts.push(...out);
    if (buster.state === 'ACTIVE' && buster.damageEnabled) activeBeamTicks++;
  }

  for (const st of ['SUMMON', 'VOLLEY', 'CHARGE', 'SPIN', 'AIM', 'OPEN', 'ACTIVE', 'FADE']) {
    assert.ok(seenStates.has(st), `Chaos Buster missed state ${st}`);
  }
  assert.equal(spawnedBolts.length, 6, 'Expected 2 volleys x 3 Chaos Buster bolts');
  assert.ok(activeBeamTicks >= 14, `Expected full rainbow beam ticks, got ${activeBeamTicks}`);
  for (const reqSfx of ['buster-bolt', 'buster-charge', 'buster-target', 'buster-beam']) {
    assert.ok(sfxEvents.includes(reqSfx), `Chaos Buster did not emit authentic SFX ${reqSfx}`);
  }
});
