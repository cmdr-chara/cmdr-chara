import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

import {profile} from '../portfolio/portfolio.js';
import {LANGUAGES, strings, detectLanguage, setLanguage, t} from '../portfolio/i18n.js';
import {LIMITS, fits} from '../portfolio/text-layout.js';
import {shopStory, shopFiles} from '../portfolio/rouxls-shop.js';
import {battleFiles, battleSoundFiles} from '../portfolio/battle/render-audio.js';
import {gmlEvents, gmlHashes} from '../portfolio/gml-events.js';
import {NativeText} from '../portfolio/native-text.js';
import {Sound} from '../portfolio/audio.js';
import {scenes, spawn, collisionRects, interactionObjects, doors, validSave, stepPlayer} from '../portfolio/world.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const portfolioDir = path.join(rootDir, 'portfolio');
const assetsDir = path.join(portfolioDir, 'game-assets');
const manifest = JSON.parse(fs.readFileSync(path.join(assetsDir, 'manifest.json'), 'utf8'));

test('bilingual i18n keys and array shapes stay synchronized across IT and EN', () => {
  const itKeys = Object.keys(strings.it).sort();
  const enKeys = Object.keys(strings.en).sort();
  assert.deepEqual(itKeys, enKeys);

  for (const key of itKeys) {
    if (key === 'gml') continue;
    const itVal = strings.it[key];
    const enVal = strings.en[key];
    assert.equal(typeof itVal, typeof enVal, `Type mismatch for i18n key "${key}"`);
    if (Array.isArray(itVal)) {
      assert.equal(itVal.length, enVal.length, `Array length mismatch for i18n key "${key}"`);
    }
  }
});

test('detectLanguage honors stored preference, Italian browsers, and English default for international visitors', () => {
  assert.equal(detectLanguage('it', ['en-US']), 'it');
  assert.equal(detectLanguage('en', ['it-IT']), 'en');
  assert.equal(detectLanguage(null, ['it-IT', 'en-US']), 'it');
  assert.equal(detectLanguage(null, ['en-GB', 'it-IT']), 'en');
  assert.equal(detectLanguage(null, ['de-DE', 'fr-FR']), 'en');
  assert.equal(detectLanguage('invalid', []), 'en');
});

test('profile content and all dialogue/shop scripts fit fixed GameMaker boxes in IT and EN', () => {
  assert.equal(profile.about.it.length, profile.about.en.length);
  assert.equal(profile.stack.it.length, profile.stack.en.length);
  assert.ok(profile.projects.length >= 1, 'Expected at least one project');

  // Verify vertical fit of Projects + Exit inside panel(0, 120, 207, 239) black interior (y 128..231)
  const listTop = profile.projects.length >= 5 ? 129 : 130;
  const listStep = profile.projects.length >= 5 ? 17 : 20;
  const bottomGlyphY = listTop + profile.projects.length * listStep + 16;
  assert.ok(bottomGlyphY <= 231, `Projects menu overflows bottom silver rail: y=${bottomGlyphY} > 231`);

  const seenSlugs = new Set();
  for (const p of profile.projects) {
    assert.match(p.slug, /^[a-z0-9-]+$/, `Invalid or missing slug on ${p.name}`);
    assert.ok(!seenSlugs.has(p.slug), `Duplicate project slug: ${p.slug}`);
    seenSlugs.add(p.slug);
    if (p.proofUrl) {
      assert.match(p.proofUrl, /^https:\/\/github\.com\//, `Invalid proofUrl on ${p.name}`);
      for (const lang of LANGUAGES) {
        assert.ok(p.proofLabel?.[lang]?.length > 0, `Missing proofLabel (${lang}) on ${p.name}`);
      }
    }
  }
  const synara = profile.projects.find(p => p.slug === 'synara');
  assert.ok(synara?.proofUrl?.includes('author%3Acmdr-chara'), 'Synara must include merged-PR proofUrl');

  for (const lang of LANGUAGES) {
    setLanguage(lang);
    const topicCount = t('shopTopics').length;
    const talkTop = topicCount >= 5 ? 129 : 130;
    const talkStep = topicCount >= 5 ? 17 : 20;
    const talkBottomY = talkTop + topicCount * talkStep + 16;
    assert.ok(talkBottomY <= 231, `Talk menu (${lang}) overflows bottom silver rail: y=${talkBottomY} > 231`);

    for (const key of ['shopOpen', 'shopOpenProof', 'shopOpenGithub', 'shopOpenFight']) {
      const lines = t(key);
      assert.equal(lines.length, 2, `${key} (${lang}) must have 2 lines`);
      for (const line of lines) {
        assert.ok(line.length * 7 <= 81, `${key} (${lang}) line "${line}" overflows right shop panel`);
      }
    }

    for (const p of profile.projects) {
      assert.match(p.url, /^https:\/\/github\.com\//, `Invalid GitHub URL for ${p.name}`);
      assert.equal(p.story.it.length, p.story.en.length, `Story paragraph mismatch for ${p.name}`);
      const summary = p.summary[lang];
      assert.ok(summary.length <= 4, `${p.name} (${lang}) summary exceeds 4 lines`);
      for (const line of summary) {
        assert.ok(line.length <= 13, `${p.name} (${lang}) summary line "${line}" exceeds 13 chars`);
      }
      assert.ok(p.description[lang].length <= 120, `${p.name} (${lang}) description exceeds 120 chars`);

      for (const page of shopStory(p.story[lang], lang).pages) {
        assert.ok(fits(page, LIMITS.shopFull), `Story overflow in ${p.name} (${lang}): ${page}`);
      }
    }

    for (const block of [profile.about[lang], profile.stack[lang], t('contacts', profile.handle), ...t('shopSmallTalk')]) {
      for (const page of shopStory(block, lang).pages) {
        assert.ok(fits(page, LIMITS.shopFull), `Shop reader overflow (${lang}): ${page}`);
      }
    }

    for (const page of [...t('shopGreetings'), ...t('shopReturnGreetings')]) {
      assert.ok(fits(page, LIMITS.shopMain), `Shop greeting overflow (${lang}): ${page}`);
    }
    for (const page of [...t('shopFarewells'), ...t('shopSell'), ...t('shopSellWarnings'), t('shopSellKick')]) {
      assert.ok(fits(page, LIMITS.shopFull), `Shop full-box overflow (${lang}): ${page}`);
    }
    for (const page of [...t('shopBuySide'), t('shopTalkSide')]) {
      assert.ok(fits(page, LIMITS.shopSide), `Shop side-box overflow (${lang}): ${page}`);
    }

    const overworldKeys = [
      'sign', 'umbrellaTake', 'umbrellaReturn', 'umbrellaTook', 'umbrellaReturned',
      'box', 'boxEmpty', 'boxWalkChara', 'boxWalkFrisk', 'boxSwitchedChara', 'boxSwitchedFrisk',
      'statue', 'statueOffer', 'statuePlaced', 'statuePlaying',
      'savePoint', 'saveFailed', 'closedPath', 'glyph1', 'glyph2', 'glyph3',
    ];
    for (const key of overworldKeys) {
      for (const page of [].concat(t(key))) {
        assert.ok(fits(page, LIMITS.dialogue), `Overworld dialogue overflow on ${key} (${lang}): ${page}`);
      }
    }
  }
});

test('index.html localization hooks, social preview metadata, and local assets resolve', () => {
  const html = fs.readFileSync(path.join(portfolioDir, 'index.html'), 'utf8');

  for (const match of html.matchAll(/data-i18n(?:-label)?="([^"]+)"/g)) {
    const key = match[1];
    for (const lang of LANGUAGES) {
      assert.equal(typeof strings[lang][key], 'string', `Missing i18n string "${key}" in ${lang}`);
    }
  }

  for (const metaPattern of [
    /<link rel="canonical" href="https:\/\/cmdr-chara\.github\.io\/cmdr-chara\/">/,
    /<meta property="og:title" content="[^"]+">/,
    /<meta property="og:description" content="[^"]+">/,
    /<meta property="og:image" content="https:\/\/cmdr-chara\.github\.io\/cmdr-chara\/([^"]+)">/,
    /<meta name="twitter:card" content="summary_large_image">/,
  ]) {
    assert.match(html, metaPattern);
  }

  const ogImageMatch = html.match(/property="og:image" content="https:\/\/cmdr-chara\.github\.io\/cmdr-chara\/([^"]+)"/);
  assert.ok(ogImageMatch);
  const ogImagePath = path.join(portfolioDir, ogImageMatch[1]);
  assert.ok(fs.existsSync(ogImagePath) && fs.statSync(ogImagePath).size > 0, `Missing OG preview file: ${ogImagePath}`);
});

test('manifest.json and game.js audio/visual assets exist on disk with iOS AAC fallbacks', () => {
  const required = new Set([
    manifest.charaPortrait.file,
    manifest.charaPendant.file,
    manifest.fonts.fnt_maintext.file,
    manifest.fonts.fnt_small.file,
    manifest.fontAccents.fnt_maintext.file,
    'chara-overworld.png',
    ...Object.values(manifest.charaUmbrella).flatMap(s => s.frames),
    ...Object.values(manifest.backgrounds),
    ...Object.values(manifest.sprites).flatMap(s => s.frames),
    ...shopFiles(manifest.shopRouxls),
    ...battleFiles(manifest),
    ...battleSoundFiles(manifest),
    ...manifest.shopMusic.tracks.map(tr => tr.file),
  ]);

  const gameJs = fs.readFileSync(path.join(portfolioDir, 'game.js'), 'utf8');
  for (const m of gameJs.matchAll(/'([A-Za-z0-9_-]+\.(?:wav|ogg|mp3|m4a))'/g)) {
    required.add(m[1]);
    if (m[1].endsWith('.ogg')) {
      required.add(m[1].replace(/\.ogg$/, '.m4a'));
    }
  }

  for (const file of required) {
    const full = path.join(assetsDir, file);
    assert.ok(fs.existsSync(full), `Missing game asset: ${file}`);
    assert.ok(fs.statSync(full).size > 0, `Empty game asset: ${file}`);
  }

  // Enforce zero unreferenced files in root assets/ and portfolio/game-assets/
  const readmeMd = fs.readFileSync(path.join(rootDir, 'readme.md'), 'utf8');
  for (const entry of fs.readdirSync(path.join(rootDir, 'assets'))) {
    assert.ok(readmeMd.includes(`assets/${entry}`), `Unreferenced file in assets/: ${entry}`);
  }
  const styleCss = fs.readFileSync(path.join(portfolioDir, 'style.css'), 'utf8');
  const html = fs.readFileSync(path.join(portfolioDir, 'index.html'), 'utf8');
  for (const entry of fs.readdirSync(assetsDir)) {
    if (entry === 'manifest.json') continue;
    assert.ok(
      required.has(entry) || styleCss.includes(entry) || html.includes(entry),
      `Unreferenced file in portfolio/game-assets/: ${entry}`,
    );
  }
});

test('generated GML events remain hash-locked', () => {
  const adaptedDigests = {
    gml_Object_OBJ_WRITER_Alarm_0: '4f61eb749ef07c1f0a4e1904d29f8eda799feadeab78aa7923253b85ec81e276',
    gml_Object_OBJ_WRITER_Draw_0: '2dc4a666d9e9c33a87e99be50a54bacd5d4f5787e636e3820819a1ad78cbe685',
  };
  assert.deepEqual(Object.keys(gmlEvents).sort(), Object.keys(gmlHashes).sort());
  for (const [name, code] of Object.entries(gmlEvents)) {
    const digest = crypto.createHash('sha256').update(code, 'utf8').digest('hex');
    const expected = adaptedDigests[name] ?? gmlHashes[name];
    assert.equal(digest, expected, `Unexpected modification to GML event ${name}`);
  }
});

test('world scenes, save validation, lazy audio fallback, and snd_stop contracts hold', async () => {
  for (const sceneName of Object.keys(scenes)) {
    const rects = collisionRects(manifest, sceneName);
    const objs = interactionObjects(manifest, sceneName);
    const ds = doors(manifest, sceneName);
    assert.ok(rects.length > 0, `No collisions in ${sceneName}`);
    assert.ok(ds.length > 0, `No doors in ${sceneName}`);
    if (sceneName === 'waterfall') {
      assert.ok(objs.some(o => o.id === 'save'));
      assert.equal(validSave({version: 3, scene: 'waterfall', x: spawn.x, y: spawn.y, facing: 'down'}, rects, 'waterfall'), true);
      const moved = stepPlayer({...spawn}, new Set(['right']), rects, scenes.waterfall.width, scenes.waterfall.height);
      assert.ok(moved.x > spawn.x);
    }
  }

  const fetched = [];
  let stopped = 0;
  const origFetch = globalThis.fetch;
  const origAC = globalThis.AudioContext;
  const origAudio = globalThis.Audio;
  try {
    globalThis.fetch = async url => {
      fetched.push(url);
      return {ok: true, arrayBuffer: async () => ({url})};
    };
    globalThis.AudioContext = class {
      constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
      createGain() { return {gain: {value: 1, setTargetAtTime() {}, cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}}, connect() { return this; }, disconnect() {}}; }
      createBufferSource() { return {playbackRate: {value: 1}, connect() { return {connect() {}}; }, start() {}, stop() { stopped++; }}; }
      createMediaElementSource() { return {connect() {}, disconnect() {}}; }
      async decodeAudioData(buf) {
        if (buf.url.endsWith('.ogg')) throw new Error('Ogg unsupported');
        return {duration: 8};
      }
    };
    globalThis.Audio = class {
      constructor() { this.playbackRate = 1; }
      set src(v) { this._src = v; }
      get src() { return this._src; }
      removeAttribute() {}
      load() {}
      pause() {}
      async play() {
        if (this._src.includes('bad')) { const err = new Error('bad'); err.name = 'NotSupportedError'; throw err; }
      }
    };

    const sound = new Sound({
      sounds: {text: 'SND_TXT1.wav'},
      songs: {waterquiet: 'quiet.ogg', musicbox: 'musicbox.ogg'},
      playlists: {shop: [{name: 'a', file: 'bad.ogg'}, {name: 'b', file: 'good.mp3'}]},
    });
    sound.music('waterquiet');
    await sound.unlock();
    await new Promise(r => setTimeout(r, 15));
    assert.ok(!fetched.some(u => u.includes('musicbox')), 'Unvisited room music must not decode eagerly');
    assert.ok(fetched.includes('game-assets/quiet.m4a'), 'Expected AAC fallback when Ogg fails');

    sound.play('text');
    sound.stop('text');
    assert.equal(stopped, 1);

    sound.music('shop', 0.7, 1, 0, 0, null, 0);
    await new Promise(r => setTimeout(r, 15));
    assert.equal(sound.track, 'b');

    const writerEvents = [];
    const nt = new NativeText(['* Page one./', '* Page two./', '* Page three./%%'], {
      shop: true,
      writerX: 10,
      sound: n => writerEvents.push(`play:${n}`),
      stopSound: n => writerEvents.push(`stop:${n}`),
    });
    for (let i = 0; i < 5; i++) nt.tick();
    assert.ok(writerEvents.includes('stop:text') && writerEvents.includes('play:text'));

    // Verify shop reader backward/forward page jump semantics including final /%% page
    for (const target of [2, 1, 0, 2]) {
      const jumped = new NativeText(['* Page one./', '* Page two./', '* Page three./%%'], {shop: true, writerX: 10});
      jumped.writer.stringno = target;
      jumped.writer.originalstring = jumped.writer.mystring[target];
      jumped.writer.stringpos = jumped.writer.originalstring.length;
      jumped.tick();
      jumped.draw();
      assert.equal(jumped.page, target);
      assert.equal(jumped.ready, true);
      assert.equal(jumped.closed, false);
      jumped.input('confirm');
      if (target < 2) {
        assert.equal(jumped.page, target + 1);
        assert.equal(jumped.closed, false);
      } else {
        assert.equal(jumped.closed, true);
      }
    }
  } finally {
    globalThis.fetch = origFetch;
    globalThis.AudioContext = origAC;
    globalThis.Audio = origAudio;
  }
});
