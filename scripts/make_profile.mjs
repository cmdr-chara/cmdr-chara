// Generates every SVG the profile README uses: the hero, a landing page in the Snowdin palette with
// the banner in a device frame, and the project tiles. All text is outlined, so nothing depends on the viewer's fonts, and
// everything animates with CSS or SMIL, which GitHub leaves alone inside an <img>.
//
//   cd scripts && npm install && node make_profile.mjs
//
// Numbers go stale, so they live here. Change them and run it again.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import opentype from 'opentype.js';
import sharp from 'sharp';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, '..', 'assets', 'profile');
const CACHE = path.join(HERE, '.cache');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(CACHE, { recursive: true });

// Public upstream PR snapshot, 2026-12-29: 204 merged across 18 repositories.
// Use a rounded total on the hero and keep the two most relevant project counts.
const STATS = { mergedPrs: '200+', repos: '18', synaraPrs: '165', revinPrs: '14', deltamod: '3' };
const TARGETS = ['hero', 'synara', 'revin', 'blood-anything', 'benchtale', 'speedtest', 'deltamod', 'open-job-scout', 'girabrani'];
const args = process.argv.slice(2);
const only = args.length === 0 ? TARGETS : args[0] === '--only' ? args.slice(1) : [];
if (!only.length || only.some((name) => !TARGETS.includes(name))) {
  throw new Error(`Usage: node make_profile.mjs [--only ${TARGETS.join(' | ')}]`);
}
const wanted = (name) => only.includes(name);
const RAW = 'https://raw.githubusercontent.com';

const font = (pkg, file) => {
  const b = fs.readFileSync(path.join(HERE, 'node_modules', '@fontsource', pkg, 'files', file));
  return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const SANS = font('google-sans-flex', 'google-sans-flex-latin-500-normal.woff');
const BOLD = font('google-sans-flex', 'google-sans-flex-latin-600-normal.woff');
const MONO = font('geist-mono', 'geist-mono-latin-500-normal.woff');

const C = { card: '#0e0e0e', line: '#262626', ink: '#f5f5f5', soft: '#a3a3a3', dim: '#737373', green: '#3fb950' };
// GitHub's own language colours, so the dots read the way they do everywhere else on the site.
const LANG = { Rust: '#dea584', TypeScript: '#3178c6', Python: '#3572a5', Kotlin: '#a97bff', Go: '#00add8' };

// Outlined text. `track` is letter spacing in px, `anchor` is start, middle or end.
const width = (f, s, size, track = 0) => f.getAdvanceWidth(s, size) + track * (s.length - 1);
function d(f, s, x, y, size, { anchor = 'start', track = 0 } = {}) {
  const w = width(f, s, size, track);
  const x0 = anchor === 'end' ? x - w : anchor === 'middle' ? x - w / 2 : x;
  return f.getPath(s, x0, y, size, { letterSpacing: track / size }).toPathData(size > 30 ? 1 : 2);
}
const text = (f, s, x, y, size, fill, o = {}) => `<path fill="${fill}" d="${d(f, s, x, y, size, o)}"/>`;

// A row of language dots, GitHub style. Returns the markup and where it ended.
function langs(names, x, y, size, { lead = C.ink, rest = C.soft, gap = 14, r = 4.5 } = {}) {
  let out = '';
  names.forEach((n, i) => {
    out += `<circle cx="${(x + r).toFixed(1)}" cy="${(y - size * 0.34).toFixed(1)}" r="${r}" fill="${LANG[n]}"/>${text(SANS, n, x + r * 2 + 6, y, size, i ? rest : lead)}`;
    x += r * 2 + 6 + width(SANS, n, size) + gap;
  });
  return { out, end: x - gap };
}

function star(x, y, r, fill) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r;
    pts.push(`${(x + q * Math.cos(a)).toFixed(2)},${(y + q * Math.sin(a)).toFixed(2)}`);
  }
  return `<polygon points="${pts.join(' ')}" fill="${fill}"/>`;
}

// A timeline on one clock. Each element gets its own @keyframes, written in seconds.
function clock(T) {
  const rules = [];
  let n = 0;
  const frame = (p) => [p.o !== undefined && `opacity:${p.o}`, p.t && `transform:${p.t}`].filter(Boolean).join(';');
  return {
    css: () => rules.join(''),
    // stops: [[seconds, {o, t}, easing?], ...]; the element holds its first and last stop.
    anim(stops, extra = '') {
      const id = `a${n++}`;
      const frames = stops.map(([t, p, ease]) => `${+(t / T * 100).toFixed(3)}%{${[frame(p), ease && `animation-timing-function:${ease}`].filter(Boolean).join(';')}}`);
      if (stops[0][0] > 0) frames.unshift(`0%{${frame(stops[0][1])}}`);
      frames.push(`100%{${frame(stops[stops.length - 1][1])}}`);
      rules.push(`@keyframes ${id}{${frames.join('')}}.${id}{animation:${id} ${T}s linear both;${extra}}`);
      return id;
    },
  };
}

/* ------------------------------------------------------------------ hero */

// A landing-page hero in the Snowdin palette: night sky at the top, the snow-lit blue of the
// banner rising behind it, and the banner itself in a device frame at the bottom. It settles in
// once; the banner's snow keeps falling.

// The banner, inlined as a nested <svg> so its SMIL keeps running inside the hero's <img>. Its
// ids are prefixed so they cannot collide with the hero's.
function banner(x, y, w, h) {
  const src = fs.readFileSync(path.join(HERE, '..', 'assets', 'snowdin-banner.svg'), 'utf8');
  const body = src.slice(src.indexOf('>', src.indexOf('<svg')) + 1, src.lastIndexOf('</svg>'))
    .replace(/<title[^>]*>[\s\S]*?<\/title>|<desc[^>]*>[\s\S]*?<\/desc>/g, '')
    .replace(/id="([^"]+)"/g, 'id="sd-$1"')
    .replace(/url\(#([^)]+)\)/g, 'url(#sd-$1)')
    .replace(/href="#([^"]+)"/g, 'href="#sd-$1"');
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 1200 400" preserveAspectRatio="xMidYMid slice">${body}</svg>`;
}

function hero() {
  const W = 846, L = 5, R = 841, M = W / 2;
  const FW = 700, BZ = 8, FX = M - FW / 2, FY = 364, SW = FW - BZ * 2, SH = Math.round(SW / 3);
  const H = FY + SH + BZ * 2 + 84;
  const c = clock(2.6);
  const show = (at, from = 'translateY(8px)') => c.anim([[at, { o: 0, t: from }, 'cubic-bezier(.2,.8,.2,1)'], [at + 0.55, { o: 1, t: 'none' }]]);
  const mid = (f, s, y, size, fill, o = {}) => text(f, s, M, y, size, fill, { anchor: 'middle', ...o });

  // Headline and line under it.
  const track = -46 * 0.042;
  const h1 = `<g class="${show(0.2)}">${mid(BOLD, 'Software engineer and', 96, 46, 'url(#sheen)', { track })}</g><g class="${show(0.28)}">${mid(BOLD, 'Synara core maintainer', 144, 46, 'url(#sheen)', { track })}</g>`;
  const subA = `${STATS.synaraPrs} Synara · ${STATS.revinPrs} Revin · `, subB = 'Open to work, remote from Italy.';
  const subX = M - (width(SANS, subA, 15.5) + width(BOLD, subB, 15.5)) / 2;
  const sub = `<g class="${show(0.42)}">${mid(SANS, `I build CLIs, AI tooling and native apps. ${STATS.mergedPrs} PRs merged across ${STATS.repos} repos.`, 182, 15.5, '#c3cbe6')}${text(SANS, subA, subX, 204, 15.5, '#c3cbe6')}${text(BOLD, subB, subX + width(SANS, subA, 15.5), 204, 15.5, '#ffffff')}</g>`;

  // The command and the button beside it.
  const cmd = 'git clone cmdr-chara/Rust-Synara';
  const cw = 26 + width(MONO, `$ ${cmd}`, 13.5) + 52, btn = 'Portfolio', bw2 = 22 + width(SANS, btn, 15) + 42, gap = 10;
  const cx = M - (cw + gap + bw2) / 2, by = 230;
  const row = `<g class="${show(0.56)}"><rect x="${cx}" y="${by}" width="${cw}" height="44" rx="12" fill="#0b1024" stroke="#ffffff" stroke-opacity=".12"/>
${text(MONO, '$', cx + 18, by + 27, 13.5, '#8792b8')}${text(MONO, cmd, cx + 18 + width(MONO, '$ ', 13.5), by + 27, 13.5, '#ffffff')}
<rect x="${cx + cw - 40}" y="${by + 8}" width="30" height="28" rx="8" fill="#ffffff" fill-opacity=".08"/><g fill="none" stroke="#c3cbe6" stroke-width="1.3"><rect x="${cx + cw - 30}" y="${by + 17}" width="9" height="10" rx="2"/><path d="M${cx + cw - 27} ${by + 17}v-1.5a1.5 1.5 0 0 1 1.5-1.5h5a1.5 1.5 0 0 1 1.5 1.5v6a1.5 1.5 0 0 1-1.5 1.5h-1.5"/></g>
<rect x="${cx + cw + gap}" y="${by}" width="${bw2}" height="44" rx="12" fill="#ffffff"/>${text(SANS, btn, cx + cw + gap + 22, by + 27.5, 15, '#0b1024')}
<path d="M${cx + cw + gap + bw2 - 32} ${by + 22}h10m-4-4 4 4-4 4" fill="none" stroke="#0b1024" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></g>`;

  // The stack as a segmented control, Rust selected.
  const tabs = ['Rust', 'TypeScript', 'Python', 'Kotlin', 'Go'];
  const tw = tabs.map((s) => width(SANS, s, 14) + 28), tot = tw.reduce((a, b) => a + b, 0) + 8;
  let tx = M - tot / 2 + 4, seg = `<rect x="${M - tot / 2}" y="302" width="${tot}" height="38" rx="12" fill="#ffffff" fill-opacity=".12" stroke="#ffffff" stroke-opacity=".28"/>`;
  tabs.forEach((s, i) => {
    if (!i) seg += `<rect x="${tx}" y="306" width="${tw[i]}" height="30" rx="9" fill="#ffffff"/><circle cx="${tx + 12}" cy="321" r="3.5" fill="${LANG.Rust}"/>`;
    seg += text(SANS, s, tx + 14 + (i ? 0 : 6), 326, 14, i ? '#e3e8f7' : '#0b1024');
    if (!i) tw[0] += 6;
    tx += tw[i];
  });
  seg = `<g class="${show(0.7)}">${seg}</g>`;

  // The world around the frame: an aurora over the night, stars, and snow falling through all of
  // it, most flakes behind the words, a few in front of the frame.
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const aurora = [
    ['#5eead4', 250, 70, 360, 46, -8, 16],
    ['#a78bfa', 560, 52, 330, 40, 10, 21],
    ['#7dd3fc', 420, 120, 420, 36, -4, 26],
  ].map(([col, x, y, rx, ry, rot, dur], i) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#au${i})" transform="rotate(${rot} ${x} ${y})" class="au" style="animation-duration:${dur}s;animation-delay:${-i * 5}s"/>`).join('');
  const auroraDefs = ['#5eead4', '#a78bfa', '#7dd3fc'].map((col, i) => `<radialGradient id="au${i}"><stop offset="0" stop-color="${col}" stop-opacity=".34"/><stop offset=".6" stop-color="${col}" stop-opacity=".1"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`).join('');

  let stars = '';
  for (let i = 0; i < 42; i++) {
    const x = L + 10 + rand() * (R - L - 20), y = 8 + rand() * 250, r = (0.5 + rand() * 0.8).toFixed(2);
    stars += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${r}" fill="#fff" class="tw" style="animation-duration:${(2.5 + rand() * 4).toFixed(1)}s;animation-delay:${(-rand() * 6).toFixed(1)}s"/>`;
  }

  // Snow in three depths. Every flake is already falling when the page loads.
  let flakeId = 0;
  const flakes = (n, rMin, rMax, durMin, durMax, fill) => {
    let out = '', css = '';
    for (let i = 0; i < n; i++) {
      const id = `sf${flakeId++}`, x = L + rand() * (R - L), drift = (rand() - 0.5) * 70;
      const dur = durMin + rand() * (durMax - durMin), r = rMin + rand() * (rMax - rMin);
      css += `@keyframes ${id}{from{transform:translate(${x.toFixed(0)}px,-12px)}to{transform:translate(${(x + drift).toFixed(0)}px,${H + 12}px)}}.${id}{animation:${id} ${dur.toFixed(1)}s linear ${(-rand() * dur).toFixed(1)}s infinite}`;
      out += `<circle r="${r.toFixed(1)}" fill="${fill}" class="${id}"/>`;
    }
    return { out, css };
  };
  const far = flakes(38, 0.7, 1.3, 14, 22, '#ffffff'), mid2 = flakes(22, 1.4, 2.2, 9, 14, '#ffffff'), near = flakes(7, 4, 7, 6, 9, 'url(#flake)');

  // The frame catches the light now and then, and the locket in the snow keeps a heartbeat.
  const lx = FX + BZ + (684 / 1200) * SW, ly = FY + BZ + (333 / 400) * SH;
  const glass = `<rect x="${FX + BZ - 260}" y="${FY + BZ}" width="180" height="${SH}" fill="url(#glint)" class="glint"/><circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="46" fill="url(#locket)" class="beat"/>`;

  // The banner in a device frame.
  const frame = `<g class="${show(0.85, 'translateY(24px)')}"><rect x="${FX}" y="${FY + 14}" width="${FW}" height="${SH + BZ * 2}" rx="26" fill="#1b2650" opacity=".35" filter="url(#soft)"/>
<rect x="${FX}" y="${FY}" width="${FW}" height="${SH + BZ * 2}" rx="24" fill="#f4f6fc"/><rect x="${FX + 0.5}" y="${FY + 0.5}" width="${FW - 1}" height="${SH + BZ * 2 - 1}" rx="23.5" fill="none" stroke="#ffffff"/>
<g clip-path="url(#screen)"><g id="scene">${banner(FX + BZ, FY + BZ, SW, SH)}</g>${glass}</g></g>`;

  // It stands on ice: the screen again, upside down under the frame, fading into the snow.
  const base = FY + SH + BZ * 2;
  const mirror = `<g class="${show(1.05)}" mask="url(#fade)" opacity=".4"><g transform="translate(0 ${2 * base + 6}) scale(1 -1)"><use href="#scene" clip-path="url(#screen)"/></g></g>`;

  const css = `.glow{animation:glow 7s ease-in-out infinite alternate}@keyframes glow{from{opacity:.5}to{opacity:.8}}
.au{mix-blend-mode:screen;transform-box:fill-box;transform-origin:center;animation:au 18s ease-in-out infinite alternate}@keyframes au{from{transform:translateX(-40px) scaleY(.8);opacity:.7}to{transform:translateX(40px) scaleY(1.25);opacity:1}}
.tw{animation:tw 4s ease-in-out infinite}@keyframes tw{0%,100%{opacity:.25}50%{opacity:.95}}
.glint{animation:glint 8s cubic-bezier(.6,0,.2,1) 2.2s infinite}@keyframes glint{0%{transform:translateX(0)}22%,100%{transform:translateX(${SW + 440}px)}}
.beat{mix-blend-mode:screen;transform-box:fill-box;transform-origin:center;animation:beat 2.8s ease-out 1.6s infinite both}@keyframes beat{0%,100%{opacity:.15;transform:scale(.8)}12%{opacity:.75;transform:scale(1.05)}24%{opacity:.3;transform:scale(.9)}36%{opacity:.6;transform:scale(1)}60%{opacity:.15;transform:scale(.85)}}
${far.css}${mid2.css}${near.css}
${c.css()}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Commander Chara. Software engineer and Synara core maintainer. I build CLIs, AI tooling and native apps. ${STATS.mergedPrs} PRs merged across ${STATS.repos} repositories, including ${STATS.synaraPrs} in Synara and ${STATS.revinPrs} in Revin. Open to work, remote from Italy. Stack: Rust, TypeScript, Python, Kotlin, Go. Below, a snowy Snowdin forest with a knife and a gold heart locket in the snow.">
<title>Commander Chara</title>
<defs>
<clipPath id="card"><rect x="${L}" y="0" width="${R - L}" height="${H - 4}" rx="16"/></clipPath>
<clipPath id="screen"><rect x="${FX + BZ}" y="${FY + BZ}" width="${SW}" height="${SH}" rx="16"/></clipPath>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070a18"/><stop offset=".36" stop-color="#121a3a"/><stop offset=".6" stop-color="#3d4f9c"/><stop offset=".8" stop-color="#a3b3e8"/><stop offset="1" stop-color="#eef1f9"/></linearGradient>
<radialGradient id="lamp" cx="${M}" cy="${FY + 40}" r="420" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#9fb3ff"/><stop offset=".55" stop-color="#6d83d8" stop-opacity=".35"/><stop offset="1" stop-color="#6d83d8" stop-opacity="0"/></radialGradient>
<linearGradient id="sheen" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="260" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset=".4" stop-color="#ffffff"/><stop offset=".5" stop-color="#b9e6ff"/><stop offset=".6" stop-color="#ffffff"/><stop offset="1" stop-color="#ffffff"/><animateTransform attributeName="gradientTransform" type="translate" values="-300 0;900 0;900 0" keyTimes="0;.3;1" dur="7s" begin="1.4s" repeatCount="indefinite"/></linearGradient>
${auroraDefs}<radialGradient id="flake"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
<linearGradient id="glint" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="locket"><stop offset="0" stop-color="#ffd27a" stop-opacity=".9"/><stop offset=".5" stop-color="#ffb347" stop-opacity=".3"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
<linearGradient id="fadeg" gradientUnits="userSpaceOnUse" x1="0" y1="${FY + SH + BZ * 2 + 3}" x2="0" y2="${FY + SH + BZ * 2 + 70}"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="fade"><rect x="0" y="0" width="${W}" height="${H}" fill="url(#fadeg)"/></mask>
<filter id="soft" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="18"/></filter>
</defs>
<style>${css.replace(/\n/g, '')}</style>
<g clip-path="url(#card)">
<rect x="${L}" y="0" width="${R - L}" height="${H - 4}" fill="url(#sky)"/><rect x="${L}" y="0" width="${R - L}" height="${H - 4}" fill="url(#lamp)" class="glow"/>
<g>${aurora}</g><g>${stars}</g><g>${far.out}</g>${h1}${sub}${row}${seg}<g>${mid2.out}</g>${frame}${mirror}<g>${near.out}</g>
</g>
</svg>`;
}

/* ----------------------------------------------------------------- tiles */

async function raw(url) {
  const file = path.join(CACHE, url.replace(/[^a-z0-9.]+/gi, '_').slice(-80));
  if (!fs.existsSync(file)) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return fs.readFileSync(file);
}

// Each source is { url, page?, crop?: [left, top, width, height], pos? }, scaled to w x h at 2x.
async function frame(src, w, h) {
  let img = sharp(await raw(src.url), src.page !== undefined ? { page: src.page } : {});
  if (src.crop) img = img.extract({ left: src.crop[0], top: src.crop[1], width: src.crop[2], height: src.crop[3] });
  return img.resize(w * 2, h * 2, { fit: 'cover', position: src.pos ?? 'centre' });
}
const encode = async (img, quality = 68) => `data:image/webp;base64,${(await img.webp({ quality }).toBuffer()).toString('base64')}`;
const still = async (src, w, h, quality) => encode(await frame(src, w, h), quality);

// Slideshow inside a tile. `cut` is a hard film cut, otherwise frames dissolve.
function slideshow(images, w, h, { hold = 3, fade = 0.9, cut = false } = {}) {
  const n = images.length;
  const cycle = cut ? hold * n : (hold + fade) * n;
  let css = '', out = '';
  images.forEach((img, i) => {
    const pct = (s) => +(s / cycle * 100).toFixed(3);
    if (i > 0) {
      const a = i * (cut ? hold : hold + fade);
      const start = cut ? a : a - fade;
      const end = a + hold;
      const f = cut
        ? `0%,${pct(a) - 0.001}%{opacity:0}${pct(a)}%,${pct(end) - 0.001}%{opacity:1}${pct(end)}%,100%{opacity:0}`
        : `0%,${pct(start)}%{opacity:0}${pct(a)}%,${pct(end)}%{opacity:1}${pct(Math.min(end + fade, cycle))}%,100%{opacity:${i === n - 1 ? 1 : 0}}`;
      css += `@keyframes s${i}{${f}}.s${i}{animation:s${i} ${cycle}s linear infinite}`;
    }
    out += `<image href="${img}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"${i ? ` class="s${i}"` : ''}/>`;
  });
  return { css, out };
}

// A GIF played back inside a tile: frames sampled every `step` ms of the original's own timing,
// swapped on one loop that starts at load. `pick` keeps a part of the original's timeline.
async function gif(src, w, h, { step = 400, from = 0, to = Infinity, quality = 62 } = {}) {
  const buf = await raw(src.url);
  const { pages, delay = [] } = await sharp(buf).metadata();
  const picks = [];
  let t = 0, next = from;
  for (let i = 0; i < pages; i++) {
    if (t >= next && t <= to) { picks.push(i); next = t + step; }
    t += delay[i] ?? 100;
  }
  return Promise.all(picks.map((page) => still({ ...src, page }, w, h, quality)));
}

function film(images, w, h, step) {
  const n = images.length, loop = (n * step) / 1000, dt = step / 1000;
  const css = `.fr{opacity:0;animation:fr ${loop.toFixed(2)}s step-end infinite}.fr0{opacity:1}@keyframes fr{0%{opacity:1}${(100 / n).toFixed(3)}%{opacity:0}100%{opacity:0}}`;
  const out = images.map((img, i) => `<image href="${img}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" class="fr${i ? '' : ' fr0'}" style="animation-delay:${(-(loop - i * dt)).toFixed(2)}s"/>`).join('');
  return { css, out };
}

// A tile: the project's own screen, then its name and one line. Stars sit top right; the
// languages sit under them as GitHub's coloured dots.
function tile({ w, h, plate, name, desc, stars, langs: names = [], title, big }) {
  return ({ css = '', art }) => {
    const gx = 5, tw = w - gx * 2, th = h - 4, ih = th - plate;
    const nameSize = big ? 21 : 16, descSize = big ? 13.5 : 12.5, pad = big ? 16 : 13;
    const y1 = ih + (big ? 26 : 22), y2 = ih + (big ? 46 : 40);
    const rx = tw - pad;
    let side = '';
    if (stars) {
      const s = width(BOLD, stars, nameSize - 4);
      side += text(BOLD, stars, rx, y1 - 1, nameSize - 4, C.ink, { anchor: 'end' }) + star(rx - s - 9, y1 - 6, 5.6, C.ink);
    }
    if (names.length) {
      // Small tiles have no room for both lines on the right, so their language takes the top.
      const ly = stars || big ? y2 : y1 - 1;
      const probe = langs(names, 0, 0, descSize, { r: 4, gap: 10 });
      side += langs(names, rx - probe.end, ly, descSize, { lead: C.soft, rest: C.soft, r: 4, gap: 10 }).out;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}">
<title>${title}</title><defs><clipPath id="c"><rect width="${tw}" height="${th}" rx="12"/></clipPath></defs>
<style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>
<g transform="translate(${gx} 0)"><g clip-path="url(#c)"><rect width="${tw}" height="${th}" fill="${C.card}"/>${art(tw, ih)}
${text(BOLD, name, pad, y1, nameSize, C.ink, { track: -0.2 })}${text(SANS, desc, pad, y2, descSize, C.soft)}${side}</g>
<rect x="0.5" y="0.5" width="${tw - 1}" height="${th - 1}" rx="11.5" fill="none" stroke="${C.line}"/></g>
</svg>`;
  };
}

/* ------------------------------------------------------------------ main */

const write = (name, svg) => {
  const clean = svg.replace(/\n/g, '');
  fs.writeFileSync(path.join(OUT, name), clean);
  console.log(name.padEnd(28), `${(Buffer.byteLength(clean) / 1024).toFixed(0)} KB`);
};

if (wanted('hero')) write('hero.svg', hero());

const BIG = { w: 423, h: 270, plate: 60, big: true };
const SMALL = { w: 211, h: 196, plate: 54, big: false };
const inner = ({ w, h, plate }) => [w - 10, h - 4 - plate];
const IMG_BIG = inner(BIG);
const IMG_SMALL = inner(SMALL);
const shows = (s) => ({ css: s.css, art: () => s.out });

// Synara: the app as its own README and site show it, light and dark, dissolving.
if (wanted('synara')) {
  const P = `${RAW}/Emanuele-web04/synara/main`;
  const frames = await Promise.all([
    still({ url: `${P}/assets/prod/synara-hero.jpeg`, pos: 'top' }, ...IMG_BIG, 78),
    still({ url: `${P}/assets/prod/readme-workspace-light.png`, crop: [200, 120, 3584, 1792] }, ...IMG_BIG, 74),
    still({ url: `${P}/assets/prod/readme-split-view-dark.png`, pos: 'top' }, ...IMG_BIG, 78),
  ]);
  const s = slideshow(frames, ...IMG_BIG, { hold: 3 });
  write('tile-synara.svg', tile({ ...BIG, name: 'Synara', desc: `${STATS.synaraPrs} merged PRs · Rust port`, langs: ['TypeScript', 'Rust'], title: `Synara, AI workspace with ${STATS.synaraPrs} merged contributions and an experimental Rust port.` })(shows(s)));
}

// Revin: native coding-agent client's real home and tool-session screenshots.
if (wanted('revin')) {
  const P = `${RAW}/HaydernCenterpoint/Revin/8ad838c82befd61058a245dd4e23fec0b0574fd7/assets/readme`;
  const frames = await Promise.all([
    still({ url: `${P}/home.webp`, pos: 'top' }, ...IMG_BIG, 78),
    still({ url: `${P}/tools.webp`, pos: 'top' }, ...IMG_BIG, 78),
  ]);
  write('tile-revin.svg', tile({ ...BIG, name: 'Revin', desc: `${STATS.revinPrs} merged PRs · ACP and agents`, langs: ['Rust'], title: `Revin, an unofficial native Rust coding-agent client. ${STATS.revinPrs} merged contributions, including ACP v2 integration.` })(shows(slideshow(frames, ...IMG_BIG, { hold: 3 }))));
}

// Blood Anything: its documented translation-and-verification demo, not a mockup.
if (wanted('blood-anything')) {
  const url = `${RAW}/cmdr-chara/blood-anything/c70a38330ad91433c527a973975352e99c4ad9f1/docs/assets/translate.png`;
  const img = await still({ url, pos: 'centre' }, ...IMG_BIG, 82);
  write('tile-blood-anything.svg', tile({ ...BIG, name: 'Blood Anything', desc: 'Rust to Blood, with verification', langs: ['Rust', 'Python'], title: 'Blood Anything, experimental Rust-to-Blood translation and agent tooling with a documented comparison harness.' })({ art: (iw, ih) => `<image href="${img}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"/>` }));
}

// BenchTale: Toriel's "YOU WON" from the Undertale Wiki, scaled up on whole pixels so it stays sharp.
if (wanted('benchtale')) {
  const px = await sharp(await raw('https://undertale.wiki/images/Toriel_screenshot_glaring_at_Froggit.png'))
    .extract({ left: 0, top: 40, width: 640, height: 438 }).resize(1920, 1314, { kernel: 'nearest' }).png().toBuffer();
  const img = await encode(sharp(px).resize(IMG_SMALL[0] * 2, IMG_SMALL[1] * 2, { fit: 'cover' }), 82);
  write('tile-benchtale.svg', tile({ ...SMALL, name: 'BenchTale', desc: 'An AI has to beat Undertale', langs: ['Python'], title: 'BenchTale, a benchmark where an AI model has to beat Undertale through a GameMaker-injected Gymnasium environment.' })({ art: (iw, ih) => `<image href="${img}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"/>` }));
}

// Speedtest-Cli: the cockpit's home screen, with the last result.
if (wanted('speedtest')) {
  const img = await still({ url: `${RAW}/cmdr-chara/Speedtest-Cli/main/docs/images/readme/home.png`, crop: [0, 40, 1248, 855] }, ...IMG_SMALL, 80);
  write('tile-speedtest.svg', tile({ ...SMALL, name: 'Speedtest-Cli', desc: 'Terminal network lab', langs: ['Rust'], title: 'Speedtest-Cli, a terminal network lab in Rust for speed, latency, bufferbloat and DNS.' })({ art: (iw, ih) => `<image href="${img}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"/>` }));
}

// deltamod: its theme picker, played back.
if (wanted('deltamod')) {
  const step = 520;
  const frames = await gif({ url: `${RAW}/cmdr-chara/deltamod-community/DeltaMaster/docs/assets/readme/deltamod-personalization.gif` }, ...IMG_BIG, { step, quality: 58 });
  write('tile-deltamod.svg', tile({ ...BIG, name: 'deltamod', desc: 'GameMaker-compatible mod manager', langs: ['Rust'], title: `deltamod-community, a GameMaker-compatible mod manager in Rust. ${STATS.deltamod} stars.` })(shows(film(frames, ...IMG_BIG, step))));
}

// open-job-scout: the pitch from its social card.
if (wanted('open-job-scout')) {
  const url = `${RAW}/cmdr-chara/open-job-scout/main/docs/assets/openjobscout-social-preview.png`;
  const img = await still({ url, crop: [30, 14, 556, 381] }, ...IMG_SMALL, 82);
  write('tile-open-job-scout.svg', tile({ ...SMALL, name: 'open-job-scout', desc: 'Local-first job search', langs: ['Rust'], title: 'open-job-scout, local-first job discovery, verification and ranking.' })({ art: (iw, ih) => `<image href="${img}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"/>` }));
}

// Girabrani: home, player and lyrics, whole screens.
if (wanted('girabrani')) {
  const P = `${RAW}/cmdr-chara/Girabrani/determination/docs/images`;
  const [w, h] = IMG_SMALL;
  const gap = 6, pw = Math.floor((w * 2 - gap * 4) / 3), ph = h * 2 - gap * 2;
  const trio = async (files) => {
    const panes = await Promise.all(files.map(async (f) => {
      const shot = await sharp(await raw(`${P}/${f}`)).resize(pw, ph, { fit: 'cover', position: 'top' }).png().toBuffer();
      const mask = Buffer.from(`<svg width="${pw}" height="${ph}"><rect width="${pw}" height="${ph}" rx="14"/></svg>`);
      return sharp(shot).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
    }));
    const sheet = await sharp({ create: { width: w * 2, height: h * 2, channels: 4, background: '#1c1830' } })
      .composite(panes.map((input, i) => ({ input, left: gap + i * (pw + gap), top: gap }))).png().toBuffer();
    return encode(sharp(sheet), 78);
  };
  const img = await trio(['home.webp', 'player.webp', 'lyrics.webp']);
  write('tile-girabrani.svg', tile({ ...SMALL, name: 'Girabrani', desc: 'Desktop and Android music', langs: ['Rust'], title: 'Girabrani, a local music player in Rust for desktop and Android, with synced lyrics.' })({ art: (iw, ih) => `<image href="${img}" width="${iw}" height="${ih}" preserveAspectRatio="xMidYMid slice"/>` }));
}
