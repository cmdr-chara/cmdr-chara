// 640x480 crisp pixel renderer using authentic UNDERTALE & DELTARUNE sprites
// and sound effects extracted via UndertaleModCli:
// - Asriel's Chaos Buster (spr_asriel_gunarm, _shot, _meter, _unhinge, _gunbolt)
//   + mus_sfx_segapower, mus_sfx_rainbowbeam_1, mus_sfx_a_bullet, mus_sfx_a_target
// - Deltarune Ch.3 TP Bar (spr_tensionbar, _cutout, _filling, _marker, spr_tplogo),
//   4-frame Graze Ring (spr_grazeappear) + snd_graze, Roaring Knight swords,
//   crescent boomerangs (spr_bullet_knightcrescent) & quickslashes (spr_rk_quickslash)
// - Undertale spr_battlebg, 4-way spr_heartblue*, spr_krmeter, spr_6knife_big,
//   spr_6gun_crosshair_heart, and classic battle WAVs.

import {
  DEG_TO_RAD,
  clamp,
  lerp,
  lerpAngleDeg,
  boxLocalToWorld,
} from './geometry.js';
import {
  CHAOS_BUSTER,
  chaosBusterBeamDirection,
  chaosBusterBeamSegment,
  gmLengthDir,
  gmHsv,
} from './hazards.js';
import {ATTACK_CATALOG} from './attacks.js';
import {battleStrings} from './encounter.js';

export const BATTLE_SPRITES = [
  'spr_battlebg',
  'spr_heart',
  'spr_heartblue',
  'spr_heartblue_u',
  'spr_heartblue_l',
  'spr_heartblue_r',
  'spr_hpname',
  'spr_krmeter',
  'spr_fightbt',
  'spr_talkbt',
  'spr_itembt',
  'spr_sparebt',
  'spr_target',
  'spr_targetchoice',
  'spr_strike',
  'spr_dmgnum_o',
  'spr_dmgmiss_o',
  'spr_dummyknife',
  'spr_6knife',
  'spr_6knife_big',
  'spr_6gun_crosshair_heart',
  'spr_asriel_gunarm',
  'spr_asriel_gunarm_shot',
  'spr_asriel_gunarm_unhinge',
  'spr_asriel_gunarm_meter',
  'spr_asriel_gunbolt',
  'spr_tplogo',
  'spr_tensionbar',
  'spr_tensionbar_cutout',
  'spr_tensionfilling',
  'spr_tensionmarker',
  'spr_grazeappear',
  'spr_roaringknight_sword_ol',
  'spr_knight_diamondswordbullet',
  'spr_bullet_knightcrescent',
  'spr_rk_quickslash',
  'spr_roaringknight_slash_white_horizontal',
  'spr_blconwdshrt',
  'spr_heartbreak',
  'spr_heartshards',
];

export const BATTLE_FONTS = ['fnt_curs', 'fnt_main', 'fnt_plain'];

export function battleFiles(manifest) {
  const out = new Set();
  if (manifest.charaBattle?.file) out.add(manifest.charaBattle.file);
  for (const name of BATTLE_SPRITES) {
    const s = manifest.sprites?.[name];
    if (s) for (const f of s.frames) out.add(f);
  }
  for (const fn of BATTLE_FONTS) {
    if (manifest.fonts?.[fn]?.file) out.add(manifest.fonts[fn].file);
    if (manifest.fontAccents?.[fn]?.file) out.add(manifest.fontAccents[fn].file);
  }
  return [...out];
}

export function battleSoundFiles(manifest) {
  return Object.values(manifest.battleSounds ?? {});
}

// Plays authentic UNDERTALE & DELTARUNE WAV sound effects through Sound.
export function playBattleSound(sound, kind) {
  if (!sound?.enabled) return;
  switch (kind) {
    case 'move':
      sound.play('move', 0.5);
      break;
    case 'select':
      sound.play('select', 0.55);
      break;
    case 'text':
      sound.stop('text');
      sound.play('text', 0.32);
      break;
    case 'buster-charge':
      sound.play('mus_sfx_segapower', 0.55);
      break;
    case 'buster-beam':
      sound.play('mus_sfx_rainbowbeam_1', 0.62);
      break;
    case 'buster-bolt':
      sound.play('mus_sfx_a_bullet', 0.5);
      break;
    case 'buster-target':
    case 'ping':
      sound.play('mus_sfx_a_target', 0.55);
      break;
    case 'knight-cut':
      sound.play('snd_knight_cut', 0.52);
      break;
    case 'box-split':
      sound.play('snd_knight_boxbreak', 0.58);
      break;
    case 'swipe':
      sound.play('mus_sfx_swipe', 0.5);
      break;
    case 'bell':
      sound.play('snd_bell', 0.52);
      break;
    case 'bell-swipe':
      sound.play('mus_sfx_a_swipe', 0.5);
      break;
    case 'knife':
      sound.play('snd_arrow', 0.48);
      break;
    case 'spearrise':
      sound.play('snd_spearrise', 0.46);
      break;
    case 'slam':
      sound.play('snd_impact', 0.65);
      break;
    case 'graze':
      sound.stop('snd_graze');
      sound.play('snd_graze', 0.52);
      break;
    case 'player-attack':
    case 'slash':
      sound.play('snd_laz', 0.6);
      break;
    case 'boss-damage':
      sound.play('snd_damage', 0.62);
      break;
    case 'hurt':
      sound.play('snd_hurt1', 0.65);
      break;
    case 'heal':
      sound.play('snd_heal_c', 0.58);
      break;
    case 'halt':
      sound.play('snd_saber3', 0.65);
      break;
    case 'shatter':
      sound.play('snd_break1', 0.68);
      break;
    case 'shatter-burst':
      sound.play('snd_break2', 0.72);
      break;
  }
}

export function createBattleRenderer({manifest, images}) {
  const stage = document.createElement('canvas');
  stage.width = 640;
  stage.height = 480;
  const g = stage.getContext('2d', {alpha: false});
  g.imageSmoothingEnabled = false;

  // Offscreen surface (25x196) for authentic Deltarune obj_tensionbar compositing
  const tpSurface = document.createElement('canvas');
  tpSurface.width = 25;
  tpSurface.height = 196;
  const tpCtx = tpSurface.getContext('2d');
  tpCtx.imageSmoothingEnabled = false;

  // 1x integer buffer (140x130) for Chara's 47-piece + slash trail rig, scaled 2x
  const rigCanvas = document.createElement('canvas');
  rigCanvas.width = 140;
  rigCanvas.height = 130;
  const rigCtx = rigCanvas.getContext('2d');
  rigCtx.imageSmoothingEnabled = false;

  const tintCache = new Map();
  const bladeAtlasCache = new Map();

  function frameOf(name, idx = 0) {
    const s = manifest.sprites[name];
    const i = ((Math.floor(idx) % s.frames.length) + s.frames.length) % s.frames.length;
    return images[s.frames[i]];
  }

  function tintImage(im, color) {
    const key = `${im.src}|${color}`;
    if (!tintCache.has(key)) {
      const c = document.createElement('canvas');
      c.width = im.width;
      c.height = im.height;
      const q = c.getContext('2d');
      q.drawImage(im, 0, 0);
      q.globalCompositeOperation = 'multiply';
      q.fillStyle = color;
      q.fillRect(0, 0, c.width, c.height);
      q.globalCompositeOperation = 'destination-in';
      q.drawImage(im, 0, 0);
      tintCache.set(key, c);
    }
    return tintCache.get(key);
  }

  function getBladeTintedAtlas(mode = 'red') {
    const base = images[manifest.charaBattle.file];
    if (mode === 'red' || !mode) return base;
    if (bladeAtlasCache.has(mode)) return bladeAtlasCache.get(mode);

    const c = document.createElement('canvas');
    c.width = base.width;
    c.height = base.height;
    const q = c.getContext('2d');
    q.drawImage(base, 0, 0);
    const imgData = q.getImageData(0, 0, c.width, c.height);
    const d = imgData.data;

    const bright = mode === 'cyan' ? [56, 189, 248] : [251, 146, 60];
    const dark = mode === 'cyan' ? [3, 105, 161] : [154, 52, 18];

    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i];
      const gr = d[i + 1];
      const b = d[i + 2];
      if ((r === 237 && gr === 28 && b === 36) || (r === 255 && gr === 0 && b === 10)) {
        d[i] = bright[0];
        d[i + 1] = bright[1];
        d[i + 2] = bright[2];
      } else if (r === 119 && gr === 0 && b === 5) {
        d[i] = dark[0];
        d[i + 1] = dark[1];
        d[i + 2] = dark[2];
      }
    }
    q.putImageData(imgData, 0, 0);
    bladeAtlasCache.set(mode, c);
    return c;
  }

  // Draws sprite with clockwise `angle` (canvas convention) OR GameMaker counter-clockwise `gmAngle`
  function drawSpriteExt(name, frame, x, y, {
    xscale = 1,
    yscale = xscale,
    angle = 0,
    gmAngle = null,
    alpha = 1,
    color = null,
    originOverride = null,
  } = {}) {
    const s = manifest.sprites[name];
    let im = frameOf(name, frame);
    if (color) im = tintImage(im, color);
    const ox = originOverride ? originOverride[0] : s.origin[0];
    const oy = originOverride ? originOverride[1] : s.origin[1];
    const rotRad = gmAngle !== null ? -gmAngle * DEG_TO_RAD : angle * DEG_TO_RAD;
    g.save();
    g.globalAlpha = clamp(alpha, 0, 1);
    g.translate(x, y);
    if (rotRad) g.rotate(rotRad);
    if (xscale !== 1 || yscale !== 1) g.scale(xscale, yscale);
    g.drawImage(im, -ox, -oy);
    g.restore();
  }

  function cleanStr(s) {
    return String(s ?? '')
      .replace(/[’‘]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/…/g, '...')
      .replace(/[–—]/g, '-');
  }

  function resolveGlyph(fontName, ch) {
    const f = manifest.fonts[fontName];
    if (f?.glyphs[ch]) return [images[f.file], f.glyphs[ch]];
    const acc = manifest.fontAccents?.[fontName];
    if (acc?.glyphs[ch]) return [images[acc.file], acc.glyphs[ch]];
    const base = ch.normalize('NFD')[0];
    if (f?.glyphs[base]) return [images[f.file], f.glyphs[base]];
    return [null, null];
  }

  function measureBitmapText(str, fontName = 'fnt_main', scale = 1) {
    let w = 0;
    for (const ch of cleanStr(str)) {
      const [, gl] = resolveGlyph(fontName, ch);
      w += (gl ? gl.advance : 8) * scale;
    }
    return w;
  }

  function drawBitmapText(str, x, y, {font = 'fnt_main', color = '#ffffff', scale = 1, alpha = 1} = {}) {
    let dx = x;
    g.save();
    g.globalAlpha = clamp(alpha, 0, 1);
    for (const ch of cleanStr(str)) {
      const [atlas, gl] = resolveGlyph(font, ch);
      if (!gl) {
        dx += 8 * scale;
        continue;
      }
      const src = color && color.toLowerCase() !== '#ffffff' && color.toLowerCase() !== '#fff'
        ? tintImage(atlas, color)
        : atlas;
      g.drawImage(
        src,
        gl.x,
        gl.y,
        gl.w,
        gl.h,
        Math.round(dx + gl.offset * scale),
        Math.round(y),
        Math.round(gl.w * scale),
        Math.round(gl.h * scale),
      );
      dx += gl.advance * scale;
    }
    g.restore();
    return dx - x;
  }

  function drawWrappedText(str, x, y, maxWidth, {font = 'fnt_main', color = '#ffffff', lineHeight = 30, scale = 1} = {}) {
    const paragraphs = String(str ?? '').split('\n');
    let rowIdx = 0;
    for (const para of paragraphs) {
      const words = para.split(' ');
      let line = '';
      for (const word of words) {
        const cand = line ? `${line} ${word}` : word;
        if (line && measureBitmapText(cand, font, scale) > maxWidth) {
          drawBitmapText(line, x, y + rowIdx * lineHeight, {font, color, scale});
          rowIdx++;
          line = word;
        } else {
          line = cand;
        }
      }
      if (line) {
        drawBitmapText(line, x, y + rowIdx * lineHeight, {font, color, scale});
        rowIdx++;
      }
    }
  }

  function drawCharaComposite(pose, centerX, floorY, tick, {reduced = false, alpha = 1, silhouetteColor = null} = {}) {
    const cb = manifest.charaBattle;
    const baseAtlas = images[cb.file];
    const bladeAtlas = getBladeTintedAtlas(pose.bladeTint);

    rigCtx.clearRect(0, 0, rigCanvas.width, rigCanvas.height);

    const bobX = reduced ? 0 : Math.round(Math.sin(tick / 16));
    const bobY = reduced ? 0 : Math.round(Math.sin(tick / 8));
    const cx = 70 + bobX;
    const fy = 112;

    const lIdx = clamp(pose.legs ?? 0, 0, cb.legs.length - 1);
    const tIdx = clamp(pose.torso ?? 0, 0, cb.torsos.length - 1);
    const hIdx = clamp(pose.head ?? 0, 0, cb.heads.length - 1);

    const leg = cb.legs[lIdx];
    const legX = Math.round(cx - leg.ax);
    const legY = fy - leg.h;
    rigCtx.drawImage(baseAtlas, leg.x, leg.y, leg.w, leg.h, legX, legY, leg.w, leg.h);

    const collarY = legY + leg.ay + bobY;
    const tor = cb.torsos[tIdx];
    const torX = Math.round(cx - tor.ax);
    const torY = Math.round(collarY - tor.ay);
    rigCtx.drawImage(bladeAtlas, tor.x, tor.y, tor.w, tor.h, torX, torY, tor.w, tor.h);

    const head = cb.heads[hIdx];
    const headX = Math.round(cx - head.ax);
    const headY = Math.round(collarY - head.ay + (bobY > 0 ? 1 : 0));
    rigCtx.drawImage(baseAtlas, head.x, head.y, head.w, head.h, headX, headY, head.w, head.h);

    if (pose.trail >= 0 && pose.trail < cb.trails.length && pose.trailTicks > 0) {
      const tr = cb.trails[pose.trail];
      const tx = Math.round(cx - tr.ax + (pose.trail === 0 ? 12 : 0));
      const ty = Math.round(collarY - tr.ay + 12);
      rigCtx.save();
      rigCtx.globalAlpha = clamp(pose.trailTicks / 12, 0.25, 0.95);
      rigCtx.drawImage(bladeAtlas, tr.x, tr.y, tr.w, tr.h, tx, ty, tr.w, tr.h);
      rigCtx.restore();
    }

    if (silhouetteColor) {
      rigCtx.save();
      rigCtx.globalCompositeOperation = 'source-in';
      rigCtx.fillStyle = silhouetteColor;
      rigCtx.fillRect(0, 0, rigCanvas.width, rigCanvas.height);
      rigCtx.restore();
    }

    g.save();
    g.globalAlpha = clamp(alpha, 0, 1);
    g.imageSmoothingEnabled = false;
    const destX = Math.round(centerX - 70 * 2);
    const destY = Math.round(floorY - 112 * 2);
    g.drawImage(rigCanvas, 0, 0, rigCanvas.width, rigCanvas.height, destX, destY, rigCanvas.width * 2, rigCanvas.height * 2);
    g.restore();
  }

  function colorPaletteFor(colorMode) {
    if (colorMode === 'cyan') return {core: '#38bdf8', edge: '#bae6fd', warn: '#38bdf8'};
    if (colorMode === 'orange') return {core: '#fb923c', edge: '#fed7aa', warn: '#fb923c'};
    if (colorMode === 'red') return {core: '#ef4444', edge: '#ffffff', warn: '#ffb64d'};
    return {core: '#ffffff', edge: '#fde68a', warn: '#ffb64d'};
  }

  function drawLine(x1, y1, x2, y2, width, style, dash = null) {
    g.save();
    g.lineWidth = width;
    g.strokeStyle = style;
    g.lineCap = 'butt';
    if (dash) g.setLineDash(dash);
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
    g.restore();
  }

  function drawBattleBackdrop(enc, reduced) {
    const pulse = reduced ? 0.42 : 0.36 + 0.08 * Math.sin(enc.tick / 24);
    g.save();
    g.globalAlpha = enc.state === 'WAVE' ? pulse * 0.72 : pulse;
    g.drawImage(frameOf('spr_battlebg', 0), 0, 0);
    g.restore();
  }

  function drawObbArenaBox(box, interpAlpha) {
    const cx = lerp(box.prevCx ?? box.cx, box.cx, interpAlpha);
    const cy = lerp(box.prevCy ?? box.cy, box.cy, interpAlpha);
    const hw = lerp(box.prevHw ?? box.hw, box.hw, interpAlpha);
    const hh = lerp(box.prevHh ?? box.hh, box.hh, interpAlpha);
    const angle = lerpAngleDeg(box.prevAngle ?? box.angle, box.angle, interpAlpha);

    g.save();
    g.translate(cx, cy);
    if (angle) g.rotate(angle * DEG_TO_RAD);
    g.fillStyle = '#ffffff';
    g.fillRect(-hw, -hh, hw * 2, hh * 2);
    g.fillStyle = '#000000';
    g.fillRect(-hw + 5, -hh + 5, Math.max(0, hw * 2 - 10), Math.max(0, hh * 2 - 10));
    g.restore();
  }

  // Authentic Undertale obj_platform_Draw_0: green/purple border + white top rail + black fill!
  function drawPlatforms(arena, interpAlpha) {
    for (const p of arena.platforms) {
      const px = lerp(p.prevX ?? p.x, p.x, interpAlpha);
      const py = lerp(p.prevY ?? p.y, p.y, interpAlpha);
      const left = Math.round(px - p.w / 2);
      const top = Math.round(py - 4);
      const w = Math.round(p.w);
      g.fillStyle = '#00b800';
      g.fillRect(left, top, w, 8);
      g.fillStyle = '#000000';
      g.fillRect(left + 2, top + 2, w - 4, 4);
      g.fillStyle = '#ffffff';
      g.fillRect(left + 1, top, w - 2, 2);
    }
  }

  // Authentic Asriel Chaos Buster renderer (obj_asriel_gunarm + 7-seg meter + unhinge + HSV beam!)
  function drawChaosBuster(b, interpAlpha, reduced) {
    const x = lerp(b.prevX ?? b.x, b.x, interpAlpha);
    const y = lerp(b.prevY ?? b.y, b.y, interpAlpha);
    const seg = chaosBusterBeamSegment({...b, x, y});

    // 1. Aim lock line (flashing red/orange/yellow bolt warning cycle) & HSV Rainbow Beam
    g.save();
    g.beginPath();
    g.rect(0, 0, 640, 398); // Never paint beam over status row or action buttons!
    g.clip();

    if (b.state === 'OPEN') {
      const aimColors = ['#ff2222', '#ff9f3f', '#ffff00'];
      const col = reduced ? '#ffb64d' : aimColors[Math.floor(b.stateAge / 2) % aimColors.length];
      drawLine(seg.x1, seg.y1, seg.x2, seg.y2, 2, col);
    } else if (b.state === 'ACTIVE' && b.beamWidth > 0) {
      const hVal = (b.beamAge - 1) * 18;
      const c1 = reduced ? '#ffb64d' : gmHsv(hVal, 180, 255);
      const c2 = reduced ? '#ffffff' : gmHsv(hVal + 60, 180, 255);
      const grad = g.createLinearGradient(seg.x1, seg.y1, seg.x2, seg.y2);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
      drawLine(seg.x1, seg.y1, seg.x2, seg.y2, b.beamWidth, grad);
      // Inner white hot core
      drawLine(seg.x1, seg.y1, seg.x2, seg.y2, Math.max(2, b.beamWidth * 0.48), '#ffffff');
      // Authentic muzzle flares reaching back toward the jaw!
      const dir = chaosBusterBeamDirection(b);
      for (const [len, w] of [[86, b.beamWidth * 0.55], [98, b.beamWidth * 0.72]]) {
        const [ex, ey] = gmLengthDir(len * b.k, dir);
        drawLine(seg.x1, seg.y1, x + ex, y + ey, w, c1);
      }
    }
    g.restore();

    // 2. 7-segment HSV rainbow charge meter (spr_asriel_gunarm_meter 0..6)
    if (b.meterOn) {
      for (let i = 0; i < CHAOS_BUSTER.meterSegments; i++) {
        if (b.meter > i) {
          const mCol = reduced ? '#fde047' : gmHsv(b.meter * 12 - i * 24, 180, 255);
          drawSpriteExt('spr_asriel_gunarm_meter', i, x, y, {
            xscale: b.scale,
            yscale: b.scale,
            gmAngle: b.gmAngle,
            alpha: b.alpha,
            color: mCol,
          });
        }
      }
    }

    // 3. Chaos Buster body: spr_asriel_gunarm_shot during bolt volley, _unhinge during beam, _gunarm closed!
    if (b.state === 'VOLLEY') {
      drawSpriteExt('spr_asriel_gunarm_shot', b.shotFrame, x, y, {
        xscale: b.scale,
        yscale: b.scale,
        gmAngle: b.gmAngle,
        alpha: b.alpha,
      });
    } else if (b.state === 'OPEN' || b.state === 'ACTIVE' || (b.state === 'FADE' && b.frame > 0)) {
      drawSpriteExt('spr_asriel_gunarm_unhinge', b.frame, x, y, {
        xscale: b.scale,
        yscale: b.scale,
        gmAngle: b.gmAngle,
        alpha: b.alpha,
      });
    } else {
      drawSpriteExt('spr_asriel_gunarm', 0, x, y, {
        xscale: b.scale,
        yscale: b.scale,
        gmAngle: b.gmAngle,
        alpha: b.alpha,
      });
    }
  }

  function daggerSpriteName(variant) {
    if (variant === '6knife') return 'spr_6knife';
    if (variant === 'knightsword') return 'spr_roaringknight_sword_ol';
    if (variant === 'diamondsword') return 'spr_knight_diamondswordbullet';
    return 'spr_dummyknife';
  }

  function drawHazard(h, arena, interpAlpha, reduced) {
    if (h.kind === 'chaos-buster') {
      drawChaosBuster(h, interpAlpha, reduced);
      return;
    }

    const pal = colorPaletteFor(h.colorMode);

    switch (h.kind) {
      case 'buster-bolt': {
        const x = lerp(h.prevX ?? h.x, h.x, interpAlpha);
        const y = lerp(h.prevY ?? h.y, h.y, interpAlpha);
        const boltTint = reduced
          ? '#fde047'
          : gmHsv((h.age * 16) % 256, 150, 255);
        drawSpriteExt('spr_asriel_gunbolt', 0, x, y, {
          xscale: 1.5,
          yscale: 1.5,
          angle: h.angle,
          alpha: h.state === 'WARN' ? 0.55 : 1,
          color: boltTint,
        });
        break;
      }

      case 'thread': {
        if (h.state === 'WARN') {
          const k = clamp(h.stateAge / Math.max(1, h.warnTicks), 0, 1);
          drawLine(h.x1, h.y1, h.x2, h.y2, k > 0.7 ? 2.5 : 1.5, pal.warn, k > 0.7 ? null : [6, 5]);
          drawSpriteExt('spr_roaringknight_sword_ol', 0, h.x1, h.y1, {
            xscale: 0.75,
            yscale: 0.75,
            angle: Math.atan2(h.y2 - h.y1, h.x2 - h.x1) / DEG_TO_RAD,
            color: pal.warn,
            alpha: 0.85,
          });
        } else if (h.state === 'ACTIVE') {
          drawLine(h.x1, h.y1, h.x2, h.y2, 5, pal.core);
          drawLine(h.x1, h.y1, h.x2, h.y2, 2, pal.edge);
          drawSpriteExt('spr_roaringknight_sword_ol', 0, h.x1, h.y1, {
            xscale: 0.82,
            yscale: 0.82,
            angle: Math.atan2(h.y2 - h.y1, h.x2 - h.x1) / DEG_TO_RAD,
            color: h.colorMode === 'white' ? null : pal.core,
          });
        } else {
          const a = 1 - clamp(h.stateAge / Math.max(1, h.fadeTicks), 0, 1);
          g.save();
          g.globalAlpha = a * 0.5;
          drawLine(h.x1, h.y1, h.x2, h.y2, 2, pal.core);
          g.restore();
        }
        break;
      }

      case 'dagger': {
        const x = lerp(h.prevX ?? h.x, h.x, interpAlpha);
        const y = lerp(h.prevY ?? h.y, h.y, interpAlpha);
        if (h.state === 'LOCK') {
          const rad = h.angle * DEG_TO_RAD;
          drawLine(x, y, x + Math.cos(rad) * 180, y + Math.sin(rad) * 180, 1.5, pal.warn, [5, 5]);
        }
        const sprName = daggerSpriteName(h.spriteVariant);
        const tint = h.state === 'LOCK'
          ? pal.warn
          : h.colorMode === 'white'
            ? null
            : pal.core;
        // Note: spr_knight_diamondswordbullet points up-right (-45°), others point right (0°)
        const angleAdjust = h.spriteVariant === 'diamondsword' ? h.angle + 45 : h.angle;
        drawSpriteExt(sprName, Math.floor(h.age / 4), x, y, {
          angle: angleAdjust,
          alpha: h.state === 'WARN' ? 0.82 : 1,
          color: tint,
        });
        break;
      }

      case 'cleave': {
        const mx = (h.x1 + h.x2) / 2;
        const my = (h.y1 + h.y2) / 2;
        const span = Math.hypot(h.x2 - h.x1, h.y2 - h.y1);
        const ang = Math.atan2(h.y2 - h.y1, h.x2 - h.x1) / DEG_TO_RAD;

        if (h.state === 'WARN' || h.state === 'LOCK') {
          const solid = h.state === 'LOCK' || h.stateAge > h.warnTicks * 0.72;
          drawLine(h.x1, h.y1, h.x2, h.y2, solid ? 3 : 2, pal.warn, solid ? null : [7, 5]);
          if (h.haltBeforeSoul) {
            drawSpriteExt('spr_6knife_big', 0, mx, my - 18, {angle: 90, color: pal.warn, alpha: 0.9});
          }
        } else if (h.state === 'ACTIVE') {
          drawLine(h.x1, h.y1, h.x2, h.y2, h.width, pal.core);
          drawLine(h.x1, h.y1, h.x2, h.y2, Math.max(2, h.width * 0.42), pal.edge);
          // Overlay Roaring Knight's real animated quickslash sprite along the cleave!
          drawSpriteExt('spr_rk_quickslash', Math.min(3, Math.floor(h.stateAge / 3)), mx, my, {
            xscale: Math.max(0.65, span / 230),
            yscale: Math.max(0.6, h.width / 26),
            angle: ang,
            color: pal.core,
            alpha: 0.92,
          });
          if (h.haltBeforeSoul) {
            drawSpriteExt('spr_6knife_big', 0, mx, my - 6, {angle: 90, xscale: 1.25, yscale: 1.25});
          }
        } else {
          const a = 1 - clamp(h.stateAge / Math.max(1, h.fadeTicks), 0, 1);
          drawSpriteExt('spr_roaringknight_slash_white_horizontal', 0, mx, my, {
            xscale: Math.max(0.5, span / 250),
            yscale: a,
            angle: ang,
            color: pal.core,
            alpha: a * 0.75,
          });
        }
        break;
      }

      case 'reticle-lunge': {
        const rad = h.angle * DEG_TO_RAD;
        const dx = Math.cos(rad) * h.span;
        const dy = Math.sin(rad) * h.span;
        if (h.state === 'WARN' || h.state === 'LOCK') {
          const col = h.state === 'LOCK' ? '#ffb64d' : '#ef4444';
          drawLine(h.x - dx, h.y - dy, h.x + dx, h.y + dy, h.state === 'LOCK' ? 2.5 : 1.5, col, h.state === 'LOCK' ? null : [5, 5]);
          // Authentic Undertale spr_6gun_crosshair_heart targeting reticle!
          drawSpriteExt('spr_6gun_crosshair_heart', 0, h.x, h.y, {
            xscale: h.state === 'LOCK' ? 1.0 : 1.2,
            yscale: h.state === 'LOCK' ? 1.0 : 1.2,
            color: col,
          });
        } else if (h.state === 'ACTIVE') {
          drawLine(h.x - dx, h.y - dy, h.x + dx, h.y + dy, h.width, '#ef4444');
          drawSpriteExt('spr_rk_quickslash', Math.min(3, Math.floor(h.stateAge / 3)), h.x, h.y, {
            xscale: (h.span * 2) / 240,
            yscale: 0.85,
            angle: h.angle,
            color: '#ffffff',
          });
        }
        break;
      }

      case 'wall-teeth': {
        const box = arena.boxes[h.boxIndex] ?? arena.boxes[0];
        if (!box) break;
        const ihw = Math.max(4, box.hw - 5);
        const ihh = Math.max(4, box.hh - 5);
        const span = h.wall === 'bottom' || h.wall === 'top' ? ihw : ihh;
        const stepPx = 15;
        for (let s = -span + 8; s <= span - 8; s += stepPx) {
          const norm = s / span;
          if (h.gapStart !== null && h.gapEnd !== null && norm > h.gapStart && norm < h.gapEnd) {
            continue;
          }
          const reach = h.state === 'WARN' ? 6 : h.state === 'ACTIVE' ? h.depth : h.depth * 0.4;
          let lx = 0;
          let ly = 0;
          let ang = 0;
          if (h.wall === 'bottom') {
            lx = s; ly = ihh - reach * 0.5; ang = -90;
          } else if (h.wall === 'top') {
            lx = s; ly = -ihh + reach * 0.5; ang = 90;
          } else if (h.wall === 'left') {
            lx = -ihw + reach * 0.5; ly = s; ang = 0;
          } else {
            lx = ihw - reach * 0.5; ly = s; ang = 180;
          }
          const wc = boxLocalToWorld(lx, ly, box);
          drawSpriteExt('spr_dummyknife', 0, wc.x, wc.y, {
            angle: ang + box.angle,
            xscale: 0.82,
            yscale: 0.82,
            color: h.state === 'WARN' ? '#ffb64d' : null,
            alpha: h.state === 'FADE' ? 0.45 : 1,
          });
        }
        break;
      }

      case 'tunnel-col': {
        const x = lerp(h.prevX ?? h.x, h.x, interpAlpha);
        if (x < h.minX - 6 || x > h.maxX + 6) break;
        const gapTop = h.gapCenter - h.gapSize / 2;
        const gapBot = h.gapCenter + h.gapSize / 2;
        g.save();
        g.beginPath();
        g.rect(h.minX, h.topY, h.maxX - h.minX, h.bottomY - h.topY);
        g.clip();
        if (gapTop > h.topY) {
          for (let sy = gapTop - 16; sy >= h.topY - 24; sy -= 28) {
            drawSpriteExt('spr_roaringknight_sword_ol', 0, x, sy, {angle: 90, xscale: 0.72, yscale: 0.72});
          }
        }
        if (h.bottomY > gapBot) {
          for (let sy = gapBot + 16; sy <= h.bottomY + 24; sy += 28) {
            drawSpriteExt('spr_roaringknight_sword_ol', 0, x, sy, {angle: -90, xscale: 0.72, yscale: 0.72});
          }
        }
        g.restore();
        break;
      }

      case 'boomerang': {
        if (h.state === 'WARN' || h.state === 'TURN') {
          g.save();
          g.strokeStyle = h.state === 'TURN' ? '#c084fc' : '#ffb64d';
          g.lineWidth = 1.5;
          g.setLineDash([4, 4]);
          g.beginPath();
          g.moveTo(h.x0, h.y0);
          g.quadraticCurveTo(h.cx, h.cy, h.x1, h.y1);
          g.stroke();
          g.restore();
        }
        const x = lerp(h.prevX ?? h.x, h.x, interpAlpha);
        const y = lerp(h.prevY ?? h.y, h.y, interpAlpha);
        // Authentic Roaring Knight crescent blade (36x34, centred at 18, 17)!
        drawSpriteExt('spr_bullet_knightcrescent', 0, x, y, {
          angle: h.spinAngle,
          originOverride: [18, 17],
          color: h.state === 'WARN' ? '#ffb64d' : null,
        });
        break;
      }
    }
  }

  // Prebuilt white curved frame (spr_tensionbar_0 in #fff minus spr_tensionbar_cutout_0)
  let tpWhiteBorder = null;
  function getTpWhiteBorder() {
    if (tpWhiteBorder) return tpWhiteBorder;
    const c = document.createElement('canvas');
    c.width = 25;
    c.height = 196;
    const q = c.getContext('2d');
    q.drawImage(frameOf('spr_tensionbar', 0), 0, 0);
    q.globalCompositeOperation = 'source-in';
    q.fillStyle = '#ffffff';
    q.fillRect(0, 0, 25, 196);
    q.globalCompositeOperation = 'destination-out';
    q.drawImage(frameOf('spr_tensionbar_cutout', 0), 0, 0);
    tpWhiteBorder = c;
    return c;
  }

  // Authentic Deltarune Ch.3 obj_tensionbar_Draw_0 at (x=42, y=40), ending at y=236 (above y=250!)
  function drawTpSidebar(soul) {
    const barX = 42;
    const barY = 40;
    const tpRatio = clamp(soul.tp, 0, 100) / 100;
    const fillH = Math.round(tpRatio * 196);

    tpCtx.clearRect(0, 0, 25, 196);
    tpCtx.globalCompositeOperation = 'source-over';
    tpCtx.drawImage(frameOf('spr_tensionbar', 1), 0, 0);

    if (fillH > 0) {
      if (soul.tp >= 100) {
        tpCtx.fillStyle = '#facc15';
        tpCtx.fillRect(3, 196 - fillH, 21, fillH);
      } else {
        const fillIm = frameOf('spr_tensionfilling', 0);
        tpCtx.drawImage(fillIm, 0, 196 - fillH, 25, fillH, 0, 196 - fillH, 25, fillH);
        if (soul.tp > 8) {
          tpCtx.drawImage(frameOf('spr_tensionmarker', 0), 3, Math.max(2, 196 - fillH));
        }
      }
    }

    // Clip interior outside curved silhouette, then stamp crisp white border!
    tpCtx.globalCompositeOperation = 'destination-out';
    tpCtx.drawImage(frameOf('spr_tensionbar', 0), 0, 0);
    tpCtx.globalCompositeOperation = 'source-over';
    tpCtx.drawImage(getTpWhiteBorder(), 0, 0);

    g.drawImage(tpSurface, barX, barY);
    g.drawImage(frameOf('spr_tplogo', 0), barX - 30, barY + 30);

    const pct = Math.floor(clamp(soul.tp, 0, 100));
    if (pct >= 100) {
      drawBitmapText('M', barX - 28, barY + 80, {font: 'fnt_curs', color: '#ffff00'});
      drawBitmapText('A', barX - 24, barY + 98, {font: 'fnt_curs', color: '#ffff00'});
      drawBitmapText('X', barX - 20, barY + 116, {font: 'fnt_curs', color: '#ffff00'});
    } else {
      drawBitmapText(String(pct), barX - 30, barY + 82, {font: 'fnt_curs', color: '#ffffff'});
      drawBitmapText('%', barX - 25, barY + 104, {font: 'fnt_curs', color: '#ffffff'});
    }
  }

  function drawStatusRow(enc) {
    const {soul} = enc;
    drawBitmapText('FRISK   LV 1', 30, 400, {font: 'fnt_curs', color: '#ffffff'});
    g.drawImage(frameOf('spr_hpname', 0), 240, 400);

    const barX = 275;
    const barW = Math.round(soul.maxHp * 1.2); // 72 px
    const solidHp = Math.max(0, soul.hp - soul.kr);
    const solidW = Math.round(solidHp * 1.2);
    const krW = Math.round(soul.kr * 1.2);

    g.fillStyle = '#dc2626';
    g.fillRect(barX, 400, barW, 21);
    if (solidW > 0) {
      g.fillStyle = '#facc15';
      g.fillRect(barX, 400, solidW, 21);
    }
    if (krW > 0) {
      g.fillStyle = '#d946ef';
      g.fillRect(barX + solidW, 400, krW, 21);
    }

    let textX = barX + barW + 9;
    if (enc.wave?.attack?.kr || soul.kr > 0) {
      // Authentic Undertale Sans spr_krmeter!
      const krSprite = soul.kr > 0
        ? tintImage(frameOf('spr_krmeter', 0), '#e879f9')
        : frameOf('spr_krmeter', 0);
      g.drawImage(krSprite, textX, 405, 28, 12);
      textX += 36;
    }
    const hpColor = soul.kr > 0 ? '#e879f9' : '#ffffff';
    const hpStr = `${String(soul.hp).padStart(2, '0')} / ${soul.maxHp}`;
    drawBitmapText(hpStr, textX, 400, {font: 'fnt_curs', color: hpColor});

    if (enc.state === 'WAVE' && soul.focus) {
      drawBitmapText('[X] FOCUS 0.5x', 506, 403, {font: 'fnt_plain', color: '#93c5fd'});
    } else if (enc.godMode) {
      drawBitmapText('PRACTICE', 536, 403, {font: 'fnt_plain', color: '#86efac'});
    }
  }

  function drawActionButtons(enc) {
    const activeIdx = enc.state === 'MENU' ? enc.menuIndex : -1;
    const defs = [
      ['spr_fightbt', 32],
      ['spr_talkbt', 185],
      ['spr_itembt', 345],
      ['spr_sparebt', 500],
    ];
    defs.forEach(([name, x], i) => {
      const im = frameOf(name, i === activeIdx ? 1 : 0);
      if (i === 3 && enc.canSpare && i !== activeIdx) {
        g.drawImage(tintImage(im, '#fde047'), x, 432);
      } else {
        g.drawImage(im, x, 432);
      }
      if (i === activeIdx) {
        g.drawImage(frameOf('spr_heart', 0), x + 8, 446);
      }
    });
  }

  function drawHeartAndGraze(soul, tick, interpAlpha) {
    const cx = lerp(soul.prevCx ?? soul.cx, soul.cx, interpAlpha);
    const cy = lerp(soul.prevCy ?? soul.cy, soul.cy, interpAlpha);

    // Authentic Deltarune 50x50 4-frame spr_grazeappear ring!
    if (soul.grazeFlash > 0 || soul.focus) {
      const grFrame = soul.grazeFlash > 0
        ? Math.min(3, Math.floor((8 - soul.grazeFlash) / 2))
        : 2;
      drawSpriteExt('spr_grazeappear', grFrame, Math.round(cx), Math.round(cy), {
        alpha: soul.grazeFlash > 0 ? 0.95 : 0.42,
      });
    }

    const blink = soul.invTicks > 0 && Math.floor(tick / 2) % 2 === 1;
    if (soul.mode === 'blue') {
      // Authentic Undertale 4-directional Blue Soul sprites!
      const blueSprite = {
        down: 'spr_heartblue',
        up: 'spr_heartblue_u',
        left: 'spr_heartblue_l',
        right: 'spr_heartblue_r',
      }[soul.gravityDir] ?? 'spr_heartblue';
      g.drawImage(frameOf(blueSprite, blink ? 1 : 0), Math.round(cx - 8), Math.round(cy - 8));
    } else {
      g.drawImage(frameOf('spr_heart', blink ? 1 : 0), Math.round(cx - 8), Math.round(cy - 8));
    }
  }

  function drawMenuInterior(enc) {
    const s = battleStrings(enc.lang);

    if (enc.state === 'MENU') {
      const shown = enc.flavorText.slice(0, enc.dialogueTyped);
      drawWrappedText(shown, 56, 272, 520, {font: 'fnt_main', color: '#ffffff', lineHeight: 32});
      if (enc.wave === null && enc.turnIndex > 0) {
        const nextAtk = ATTACK_CATALOG[enc.turnIndex % ATTACK_CATALOG.length];
        drawBitmapText(nextAtk.title[enc.lang], 56, 358, {font: 'fnt_plain', color: '#a1a1aa'});
      }
      return;
    }

    if (enc.state === 'SUBMENU') {
      if (enc.menuIndex === 1) {
        // 2x2 ACT Grid with generous separation so left/right columns never touch!
        const nextProj = enc.projects[Math.min(enc.talkProgress, enc.projects.length - 1)]?.name ?? 'Portfolio';
        const slots = [
          {label: `* ${s.actCheck}`, color: '#ffffff', x: 68, y: 274},
          {
            label: `* ${enc.talkProgress >= enc.projects.length ? s.actTalkReady : s.actTalk(nextProj)}`,
            color: '#ffff00',
            x: 348,
            y: 274,
          },
          {label: `* ${s.actGuard}`, color: '#93c5fd', x: 68, y: 318},
          {
            label: `* ${s.actBreath}`,
            color: enc.soul.tp >= 32 ? '#fde68a' : '#71717a',
            x: 348,
            y: 318,
          },
        ];
        slots.forEach((sl, i) => {
          drawBitmapText(sl.label, sl.x, sl.y, {font: 'fnt_main', color: sl.color, scale: 0.9});
          if (i === enc.subIndex) {
            g.drawImage(frameOf('spr_heart', 0), sl.x - 22, sl.y + 5);
          }
        });
        drawBitmapText(s.actFooter(Math.min(enc.talkProgress, enc.projects.length), enc.projects.length), 56, 360, {
          font: 'fnt_plain',
          color: '#a1a1aa',
        });
      } else if (enc.menuIndex === 2) {
        enc.items.forEach((itemIdx, i) => {
          const item = s.items[itemIdx];
          const x = i % 2 === 0 ? 74 : 346;
          const y = 278 + Math.floor(i / 2) * 38;
          drawBitmapText(`* ${item.name} (+${item.heal} HP)`, x, y, {font: 'fnt_main', color: '#ffffff', scale: 0.9});
          if (i === enc.subIndex) g.drawImage(frameOf('spr_heart', 0), x - 22, y + 5);
        });
      } else if (enc.menuIndex === 3) {
        const opts = [
          {label: `* ${s.mercySpare}`, color: enc.canSpare ? '#ffff00' : '#a1a1aa'},
          {label: `* ${s.mercyExit}`, color: '#ffffff'},
        ];
        opts.forEach((op, i) => {
          const y = 282 + i * 40;
          drawBitmapText(op.label, 84, y, {font: 'fnt_main', color: op.color});
          if (i === enc.subIndex) g.drawImage(frameOf('spr_heart', 0), 58, y + 6);
        });
      }
      return;
    }

    if (enc.state === 'TARGET') {
      g.drawImage(frameOf('spr_target', 0), 39, 256);
      const choiceFrame = Math.floor(enc.tick / 3) % 2;
      g.drawImage(frameOf('spr_targetchoice', choiceFrame), Math.round(enc.targetCursorX - 7), 256);
      if (enc.soul.tp >= 50) {
        drawBitmapText('TP >= 50% · CRIT PRONTO!', 228, 256, {font: 'fnt_plain', color: '#fde047'});
      }
      return;
    }

    if (enc.state === 'STRIKE') {
      g.drawImage(frameOf('spr_target', 0), 39, 256);
      g.drawImage(frameOf('spr_targetchoice', 1), Math.round(enc.targetCursorX - 7), 256);
      return;
    }

    if (enc.state === 'DIALOGUE' || enc.state === 'VICTORY') {
      const shown = enc.dialogueBoxText.slice(0, enc.dialogueTyped);
      if (shown) {
        drawWrappedText(shown, 56, 270, 524, {font: 'fnt_main', color: '#ffffff', lineHeight: 31});
      }
      if (enc.state === 'VICTORY') {
        drawBitmapText(s.victoryHint, 56, 362, {font: 'fnt_plain', color: '#fde047'});
      }
    }
  }

  function drawSpeechBubble(enc) {
    if (enc.state !== 'DIALOGUE' || !enc.bubbleText || enc.dialogueTyped < enc.dialogueBoxText.length) {
      return;
    }
    const bx = 396;
    const by = 60;
    g.drawImage(frameOf('spr_blconwdshrt', 0), bx, by);
    const shown = enc.bubbleText.slice(0, enc.bubbleTyped);
    const lines = shown.split('\n');
    lines.forEach((ln, i) => {
      drawBitmapText(ln, bx + 28, by + 16 + i * 20, {font: 'fnt_plain', color: '#000000'});
    });
  }

  function drawStrikeFeedback(enc) {
    if (enc.state !== 'STRIKE') return;
    const t = enc.strikeTick;
    if (t < 18 && enc.lastDamage > 0) {
      const frame = Math.min(5, Math.floor(t / 3));
      const strikeIm = enc.targetBoosted
        ? tintImage(frameOf('spr_strike', frame), '#fde047')
        : frameOf('spr_strike', frame);
      g.drawImage(strikeIm, 307, 88);
    }
    const bounceY = Math.round(-Math.sin(Math.min(1, t / 18) * Math.PI) * 18);
    if (enc.lastDamage <= 0) {
      g.drawImage(frameOf('spr_dmgmiss_o', 0), 258, 72 + bounceY);
    } else {
      const barW = 140;
      const barX = 250;
      const barY = 44;
      g.fillStyle = '#3f3f46';
      g.fillRect(barX - 2, barY - 2, barW + 4, 15);
      g.fillStyle = '#dc2626';
      g.fillRect(barX, barY, barW, 11);
      g.fillStyle = '#22c55e';
      g.fillRect(barX, barY, Math.round((enc.bossHp / enc.bossMaxHp) * barW), 11);

      const digits = String(enc.lastDamage);
      let dx = Math.round(320 - (digits.length * 32) / 2);
      for (const ch of digits) {
        const dIdx = Number(ch);
        if (Number.isInteger(dIdx)) {
          g.drawImage(frameOf('spr_dmgnum_o', dIdx), dx, 62 + bounceY);
          dx += 32;
        }
      }
    }
  }

  function drawTopRightLabButton(enc) {
    g.fillStyle = '#000000';
    g.fillRect(526, 14, 98, 26);
    g.strokeStyle = enc.labOpen ? '#ffff00' : '#71717a';
    g.lineWidth = 2;
    g.strokeRect(527, 15, 96, 24);
    drawBitmapText('ESC · Lab', 536, 19, {font: 'fnt_plain', color: enc.labOpen ? '#ffff00' : '#d4d4d8'});
  }

  function drawAttackLabOverlay(enc) {
    const s = battleStrings(enc.lang);
    g.save();
    g.fillStyle = 'rgba(0, 0, 0, 0.92)';
    g.fillRect(0, 0, 640, 480);

    g.strokeStyle = '#ffffff';
    g.lineWidth = 4;
    g.strokeRect(24, 18, 592, 444);

    drawBitmapText(s.labTitle, 44, 32, {font: 'fnt_main', color: '#ffff00'});
    drawBitmapText(s.labSub, 44, 64, {font: 'fnt_plain', color: '#a1a1aa'});

    ATTACK_CATALOG.forEach((atk, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 44 + col * 282;
      const y = 92 + row * 42;
      const selected = enc.labCursor === i;
      g.fillStyle = selected ? '#27272a' : '#09090b';
      g.fillRect(x, y, 268, 36);
      g.strokeStyle = selected ? '#ffff00' : atk.phase === 1 ? '#10b981' : atk.phase === 2 ? '#3b82f6' : '#f59e0b';
      g.lineWidth = selected ? 2.5 : 1.5;
      g.strokeRect(x + 1, y + 1, 266, 34);
      drawBitmapText(atk.title[enc.lang], x + 10, y + 9, {
        font: 'fnt_plain',
        color: selected ? '#ffff00' : '#ffffff',
      });
    });

    const actions = [
      s.labFullFight,
      enc.godMode ? s.labGodOn : s.labGodOff,
      s.labResume,
      s.labLeave,
    ];
    actions.forEach((label, j) => {
      const idx = ATTACK_CATALOG.length + j;
      const col = j % 2;
      const row = Math.floor(j / 2);
      const x = 44 + col * 282;
      const y = 356 + row * 40;
      const selected = enc.labCursor === idx;
      g.fillStyle = selected ? '#27272a' : '#18181b';
      g.fillRect(x, y, 268, 34);
      g.strokeStyle = selected ? '#ffff00' : '#71717a';
      g.lineWidth = selected ? 2.5 : 1.5;
      g.strokeRect(x + 1, y + 1, 266, 32);
      drawBitmapText(label, x + 12, y + 8, {
        font: 'fnt_plain',
        color: selected ? '#ffff00' : j === 1 && enc.godMode ? '#86efac' : '#e4e4e7',
      });
    });

    g.restore();
  }

  function drawGameOverScreen(enc) {
    const s = battleStrings(enc.lang);
    g.fillStyle = '#000000';
    g.fillRect(0, 0, 640, 480);

    if (enc.strikeTick < 24) {
      g.drawImage(frameOf('spr_heartbreak', 0), Math.round(enc.soul.cx - 10), Math.round(enc.soul.cy - 8));
    } else {
      for (const sh of enc.shards) {
        g.drawImage(frameOf('spr_heartshards', sh.frame), Math.round(sh.x - 5), Math.round(sh.y - 5));
      }
      const titleW = measureBitmapText(s.gameOverTitle, 'fnt_main', 1.5);
      drawBitmapText(s.gameOverTitle, Math.round(320 - titleW / 2), 130, {
        font: 'fnt_main',
        color: '#ffffff',
        scale: 1.5,
      });
      const hintW = measureBitmapText(s.gameOverHint, 'fnt_plain', 1);
      drawBitmapText(s.gameOverHint, Math.max(24, Math.round(320 - hintW / 2)), 390, {
        font: 'fnt_plain',
        color: '#fde68a',
      });
    }
    drawTopRightLabButton(enc);
  }

  function render(targetCtx, targetCanvas, enc, {interpAlpha = 1, reduced = false} = {}) {
    const alpha = reduced ? 1 : clamp(interpAlpha, 0, 1);

    g.save();
    g.fillStyle = '#000000';
    g.fillRect(0, 0, 640, 480);

    if (enc.state === 'GAMEOVER') {
      drawGameOverScreen(enc);
      g.restore();
      targetCtx.imageSmoothingEnabled = false;
      targetCtx.drawImage(stage, 0, 0, targetCanvas.width, targetCanvas.height);
      return;
    }

    if (!reduced && enc.arena.shake > 0.25) {
      const mag = enc.arena.shake;
      const sx = Math.round(Math.sin(enc.tick * 2.7) * mag);
      const sy = Math.round(Math.cos(enc.tick * 3.4) * mag);
      g.translate(sx, sy);
    }

    drawBattleBackdrop(enc, reduced);
    drawTpSidebar(enc.soul);
    drawTopRightLabButton(enc);

    for (const ai of enc.charaPose.afterimages) {
      drawCharaComposite(
        {head: ai.head, torso: ai.torso, legs: ai.legs, bladeTint: ai.tint, trail: -1, trailTicks: 0},
        ai.x,
        228,
        enc.tick,
        {reduced: true, alpha: ai.alpha, silhouetteColor: '#ef4444'},
      );
    }
    drawCharaComposite(enc.charaPose, 320 + enc.charaPose.offsetX, 228, enc.tick, {reduced});

    for (const box of enc.arena.boxes) {
      drawObbArenaBox(box, alpha);
    }

    if (enc.arena.splitCue) {
      const cue = enc.arena.splitCue;
      drawLine(cue.x1, cue.y1, cue.x2, cue.y2, 3, cue.color ?? '#ed1c24', [7, 5]);
    }

    if (enc.state === 'WAVE') {
      drawPlatforms(enc.arena, alpha);
      for (const h of enc.hazards) {
        drawHazard(h, enc.arena, alpha, reduced);
      }
      drawHeartAndGraze(enc.soul, enc.tick, alpha);
    } else {
      drawMenuInterior(enc);
    }

    drawSpeechBubble(enc);
    drawStrikeFeedback(enc);
    drawStatusRow(enc);
    drawActionButtons(enc);

    if (!reduced && enc.arena.flash > 0.02) {
      g.fillStyle = `rgba(255, 255, 255, ${clamp(enc.arena.flash, 0, 0.85)})`;
      g.fillRect(0, 0, 640, 480);
    }

    if (enc.labOpen) {
      drawAttackLabOverlay(enc);
    }

    g.restore();

    targetCtx.imageSmoothingEnabled = false;
    targetCtx.drawImage(stage, 0, 0, targetCanvas.width, targetCanvas.height);
  }

  return {render, stage};
}

export function battleHitSpecs(enc) {
  const s = battleStrings(enc.lang);
  const hits = [
    {label: 'Attack Lab (ESC)', x: 263, y: 7, w: 49, h: 13, action: 'toggle-lab', payload: null},
  ];

  if (enc.labOpen) {
    ATTACK_CATALOG.forEach((atk, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      hits.push({
        label: atk.title[enc.lang],
        x: 22 + col * 141,
        y: 46 + row * 21,
        w: 134,
        h: 18,
        action: 'select-lab-item',
        payload: i,
      });
    });
    const labels = [
      s.labFullFight,
      enc.godMode ? s.labGodOn : s.labGodOff,
      s.labResume,
      s.labLeave,
    ];
    labels.forEach((label, j) => {
      const col = j % 2;
      const row = Math.floor(j / 2);
      hits.push({
        label,
        x: 22 + col * 141,
        y: 178 + row * 20,
        w: 134,
        h: 17,
        action: 'select-lab-item',
        payload: ATTACK_CATALOG.length + j,
      });
    });
    return hits;
  }

  if (enc.state === 'MENU') {
    const names = ['FIGHT', 'ACT', 'ITEM', 'MERCY'];
    const xs = [16, 92.5, 172.5, 250];
    names.forEach((label, i) => {
      hits.push({label, x: xs[i], y: 216, w: 55, h: 21, action: 'select-menu', payload: i});
    });
    return hits;
  }

  if (enc.state === 'SUBMENU') {
    if (enc.menuIndex === 1) {
      const nextProj = enc.projects[Math.min(enc.talkProgress, enc.projects.length - 1)]?.name ?? 'Portfolio';
      const labels = [
        s.actCheck,
        enc.talkProgress >= enc.projects.length ? s.actTalkReady : s.actTalk(nextProj),
        s.actGuard,
        s.actBreath,
      ];
      labels.forEach((label, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        hits.push({label, x: 24 + col * 140, y: 134 + row * 22, w: 132, h: 20, action: 'select-sub', payload: i});
      });
    } else if (enc.menuIndex === 2) {
      enc.items.forEach((itemIdx, i) => {
        const item = s.items[itemIdx];
        const col = i % 2;
        const row = Math.floor(i / 2);
        hits.push({label: item.name, x: 26 + col * 136, y: 136 + row * 20, w: 130, h: 18, action: 'select-sub', payload: i});
      });
    } else if (enc.menuIndex === 3) {
      [s.mercySpare, s.mercyExit].forEach((label, i) => {
        hits.push({label, x: 28, y: 138 + i * 20, w: 180, h: 18, action: 'select-sub', payload: i});
      });
    }
    return hits;
  }

  if (enc.state === 'TARGET' || enc.state === 'DIALOGUE' || enc.state === 'VICTORY' || enc.state === 'GAMEOVER') {
    hits.push({label: 'Confirm', x: 16, y: 125, w: 288, h: 80, action: 'confirm', payload: null});
  }

  return hits;
}
