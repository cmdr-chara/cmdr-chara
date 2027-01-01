// Italian is written in the page; `data-en` holds the English.
// The storage key is shared with the game, so the choice carries over.
{
  const key = 'chara-waterfall-lang';
  const storage = fn => {
    try { return fn(localStorage); } catch { return null; }
  };
  const texts = [...document.querySelectorAll('[data-en]')].map(el => ({
    el, it: el.textContent, en: el.dataset.en
  }));
  const languages = document.querySelectorAll('[data-lang]');
  let finishTyping;
  const show = lang => {
    finishTyping?.();
    document.documentElement.lang = lang;
    for (const t of texts) t.el.textContent = t[lang];
    for (const button of languages) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    }
    finishTyping = typeBio(document.querySelector('.bio'));
  };
  for (const button of languages) {
    button.addEventListener('click', () => {
      storage(s => s.setItem(key, button.dataset.lang));
      show(button.dataset.lang);
    });
  }
  const candidates = [
    new URLSearchParams(location.search).get('lang'),
    storage(s => s.getItem(key)),
    ...navigator.languages.map(lang => lang.slice(0, 2).toLowerCase())
  ];
  show(candidates.find(lang => lang === 'it' || lang === 'en') ?? 'en');
}

// Reveal the introduction like dialogue in the game, reserving the full line lengths.
function typeBio(root) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduced.matches) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const parts = [];
  let length = 0;
  while (walker.nextNode()) {
    const node = walker.currentNode;
    parts.push({ node, text: node.data, start: length, rest: document.createElement('span') });
    length += node.length;
  }
  for (const { node, rest } of parts) {
    rest.className = 'untyped';
    node.after(rest);
  }
  const start = performance.now();
  let frame;
  function finish() {
    cancelAnimationFrame(frame);
    for (const { node, text, rest } of parts) {
      node.data = text;
      rest.remove();
    }
  }
  function write(now) {
    const count = Math.floor(length * (now - start) / 600);
    if (count >= length || reduced.matches) return finish();
    for (const { node, text, start, rest } of parts) {
      const visible = Math.max(0, count - start);
      node.data = text.slice(0, visible);
      rest.textContent = text.slice(visible);
    }
    frame = requestAnimationFrame(write);
  }
  write(start);
  return finish;
}

// Fit the wordmark to its grid row. The width follows the type's native proportions.
{
  const title = document.querySelector('h1');
  const word = title.firstElementChild;
  new ResizeObserver(() => {
    title.style.setProperty('--stretch', title.clientHeight / word.offsetHeight);
  }).observe(title);
}

// Ease wheel steps, leaving touch and small, continuous trackpad deltas to the browser.
{
  const smooth = matchMedia('(any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  let frame, previousTime, position, target, lastPosition;

  function cancel() {
    cancelAnimationFrame(frame);
    frame = null;
  }

  function advance(now) {
    frame = null;
    // A scrollbar drag or a navigation may have moved the document independently.
    if (scrollY !== lastPosition) return;
    const elapsed = Math.max(0, now - previousTime);
    previousTime = now;
    position += (target - position) * (1 - Math.exp(-elapsed / 55));
    if (Math.abs(target - position) < .5) position = target;
    scrollTo({ top: position, behavior: 'instant' });
    lastPosition = scrollY;
    if (position !== target) frame = requestAnimationFrame(advance);
  }

  function wheel(event) {
    const { deltaMode, deltaY } = event;
    const continuing = frame && scrollY === lastPosition && (target - scrollY) * deltaY > 0;
    if (event.defaultPrevented || !event.cancelable || event.ctrlKey || event.metaKey ||
        event.shiftKey || Math.abs(event.deltaX) >= Math.abs(deltaY) ||
        (!continuing && deltaMode === WheelEvent.DOM_DELTA_PIXEL && Math.abs(deltaY) < 40)) {
      cancel();
      return;
    }
    let distance = deltaY;
    if (deltaMode === WheelEvent.DOM_DELTA_LINE) distance *= parseFloat(getComputedStyle(document.body).lineHeight);
    if (deltaMode === WheelEvent.DOM_DELTA_PAGE) distance *= innerHeight;
    const limit = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    if (!continuing) {
      position = lastPosition = target = scrollY;
      previousTime = performance.now();
    }
    target = Math.max(0, Math.min(limit, target + distance));
    if (target === scrollY) return cancel();
    event.preventDefault();
    if (!frame) frame = requestAnimationFrame(advance);
  }

  function configure() {
    cancel();
    if (smooth.matches) addEventListener('wheel', wheel, { passive: false });
    else removeEventListener('wheel', wheel);
  }
  for (const type of ['pointerdown', 'keydown', 'resize', 'pagehide']) addEventListener(type, cancel);
  smooth.addEventListener('change', configure);
  configure();
}

// Move the cover artwork in document coordinates, then hand it off to the live cursor.
function followScroll(marker, reduced, wide) {
  const cover = document.querySelector('.cover');
  const art = cover.querySelector('.art');
  function update() {
    const progress = reduced.matches ? 0 : Math.min(1, Math.max(0, scrollY / (cover.offsetHeight * .91)));
    if (progress === 0 || progress === 1) {
      art.style.removeProperty('--travel');
      art.style.opacity = 1 - progress;
      marker.style.opacity = reduced.matches ? 1 : progress;
      return;
    }
    // On narrow screens the bio spans the flight path. Shrink in place above it.
    if (!wide.matches) {
      const shrink = Math.min(1, progress * 3);
      art.style.setProperty('--travel', `scale(${1 - shrink * .85}) rotate(${shrink * 15}deg)`);
      art.style.opacity = 1 - shrink;
      marker.style.opacity = shrink;
      return;
    }
    const target = marker.getBoundingClientRect();
    const size = art.offsetWidth;
    const endSize = target.width * .94;
    const dx = target.left + target.width * .4 - art.offsetLeft - size / 2;
    const dy = target.top + scrollY + target.height / 2 - art.offsetTop - size / 2;
    const ease = progress * progress * (3 - 2 * progress);
    const scale = 1 + (endSize / size - 1) * (1 - (1 - progress) ** 3);
    const fade = Math.min(1, (1 - progress) * 6);
    // Cross the caption near the middle, then curve left towards the project.
    art.style.setProperty('--travel',
      `translate(${dx * ease ** 3}px, ${dy * ease}px) scale(${scale}) rotate(${ease * 15}deg)`);
    art.style.opacity = fade;
    marker.style.opacity = 1 - fade;
  }
  addEventListener('scroll', update, { passive: true });
  reduced.addEventListener('change', update);
  new ResizeObserver(update).observe(cover);
  new MutationObserver(update).observe(document.getElementById('projects'), { childList: true, subtree: true });
  update();
}

// The same details sit beside the list on desktop and under their button on phones.
{
  const wide = matchMedia('(min-width: 900px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const projects = [...document.querySelectorAll('[data-project]')];
  const marker = document.getElementById('heart');
  const root = document.documentElement;
  const world = document.getElementById('world');
  const theme = document.querySelector('meta[name=theme-color]');
  const walk = ruins(document.querySelector('[data-project=benchtale] canvas'));
  let current = null;
  root.classList.add('js');

  // Mirror half of the 16 × 14 cursor around its vertical axis.
  const half = [[0,2],[1,2],[1,1],[2,1],[2,0],[6,0],[6,1],[7,1],[7,2],[8,2],[8,7],
    [7,7],[7,8],[6,8],[6,9],[5,9],[5,10],[4,10],[4,11],[3,11],[3,12],[2,12],[2,13],[1,13],[1,14],[0,14]];
  const outline = [...half, ...half.slice(1,-1).reverse().map(([x,y]) => [-x,y])];
  const heartShape = 'polygon(' + outline.map(([x,y]) => (x + 8) + 'px ' + y + 'px').join() + ')';
  world.style.clipPath = heartShape;

  function changeWorld(project, origin) {
    const previous = theme.content;
    if (project) root.dataset.theme = project.dataset.project;
    else delete root.dataset.theme;
    const next = getComputedStyle(root).getPropertyValue('--page').trim();
    theme.content = next;
    for (const animation of world.getAnimations()) animation.cancel();
    root.style.backgroundColor = next;
    if (reduced.matches || next === previous) return;

    // Expand the new colour from the cursor, or fold the old one back into it.
    const { left, top, height } = origin.getBoundingClientRect();
    const x = left + height * .35;
    const y = top + height / 2;
    const scale = Math.max(innerWidth, innerHeight, Math.abs(y), innerHeight - y) / 3;
    world.style.left = (x - 8) + 'px';
    world.style.top = (y - 6) + 'px';
    world.style.background = project ? next : previous;
    if (project) root.style.backgroundColor = previous;
    const animation = world.animate(
      { transform: ['scale(0)', 'scale(' + scale + ')'] },
      { duration: 520, direction: project ? 'normal' : 'reverse', easing: 'cubic-bezier(.6,0,.3,1)' }
    );
    animation.onfinish = () => { root.style.backgroundColor = theme.content; };
  }

  function play(project, active) {
    const video = project.querySelector('video');
    if (video) {
      if (active && !reduced.matches) video.play().catch(() => {});
      else video.pause();
    }
    if (project.dataset.project === 'benchtale') walk(active);
  }

  const visible = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.target.closest('article') === current) play(current, entry.isIntersecting);
    }
  });

  function moveMarker(title) {
    if (marker.parentElement === title) return;
    const from = marker.getBoundingClientRect();
    title.prepend(marker);
    marker.hidden = false;
    for (const animation of marker.getAnimations()) animation.cancel();
    if (!wide.matches || reduced.matches || !from.width) return;
    const to = marker.getBoundingClientRect();
    marker.animate([
      { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) rotateY(-180deg)` },
      { transform: 'none' }
    ], { duration: 340, easing: 'cubic-bezier(.2,.9,.2,1)' });
  }

  function choose(project) {
    clearTimeout(hoverTimer);
    hoverTimer = null;
    visible.disconnect();
    if (current) play(current, false);
    const origin = (project ?? current ?? projects[0]).querySelector('.title');
    changeWorld(project, origin);
    current = project;
    for (const item of projects) {
      const selected = item === current;
      item.classList.toggle('on', selected);
      item.querySelector('button').setAttribute('aria-expanded', String(selected));
    }
    moveMarker((current ?? projects[0]).querySelector('.title'));
    if (!current) return;
    visible.observe(current.querySelector('.media'));
  }

  // Let the pointer cross other rows on its way to a link in the preview.
  let hoverTimer;
  for (const project of projects) {
    const button = project.querySelector('button');
    // Scrolling the cover away under a stationary pointer must preserve the chosen project.
    button.addEventListener('pointermove', event => {
      if (!wide.matches || event.pointerType !== 'mouse' || hoverTimer || current === project) return;
      hoverTimer = setTimeout(() => {
        hoverTimer = null;
        if (wide.matches && current !== project && !current?.querySelector('.more:focus-within')) {
          choose(project);
        }
      }, 160);
    });
    button.addEventListener('pointerleave', () => {
      clearTimeout(hoverTimer);
      hoverTimer = null;
    });
    button.addEventListener('focus', () => {
      clearTimeout(hoverTimer);
      hoverTimer = null;
      if (wide.matches && current !== project && button.matches(':focus-visible')) choose(project);
    });
    button.addEventListener('click', event => {
      if (wide.matches) {
        if (current !== project) choose(project);
        else if (event.detail === 0 || event.pointerType === 'touch') choose(null);
        return;
      }
      // Safari can leave focus on the document after a tap. Keep Escape
      // and subsequent keyboard navigation tied to the opened project.
      button.focus({ preventScroll: true });
      // Hold the tapped heading in place when a preceding panel closes.
      const top = button.getBoundingClientRect().top;
      choose(current === project ? null : project);
      scrollBy({ top: button.getBoundingClientRect().top - top, behavior: 'instant' });
      if (current) button.scrollIntoView({ block: 'start' });
    });
  }

  document.querySelector('header').addEventListener('pointermove', event => {
    if (wide.matches && current && event.pointerType === 'mouse' && !current.querySelector('.more:focus-within')) {
      choose(null);
    }
  });
  addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !current) return;
    const button = current.querySelector('button');
    if (current.contains(document.activeElement) || document.activeElement === document.body) {
      button.focus({ preventScroll: true });
    }
    choose(null);
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      for (const animation of world.getAnimations()) animation.finish();
    }
    if (current) {
      visible.disconnect();
      visible.observe(current.querySelector('.media'));
    }
  });
  function openProject(link) {
    const project = projects.find(item => '#' + item.id === link.hash);
    choose(project ?? null);
    if (!project) return;
    const button = project.querySelector('button');
    button.focus({ preventScroll: true });
    const destination = wide.matches ? document.getElementById('projects') : button;
    destination.scrollIntoView({ block: 'start' });
  }
  for (const link of document.querySelectorAll('.index a:not(:last-child)')) {
    if (!projects.some(project => '#' + project.id === link.hash)) continue;
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openProject(link);
    });
  }
  openProject(location);
  followScroll(marker, reduced, wide);
}

// Frisk walks around the leaves, with the key the model would be pressing.
function ruins(canvas){
  const g=canvas.getContext('2d'),LEFT=20,SPEED=1.5;
  const path=[{x:150,y:178},{x:124,y:178},{x:124,y:134},{x:176,y:134},{x:176,y:178}];
  const keys={u:[1,0,'M4 1 7 6H1z'],l:[0,1,'M1 4 6 1v6z'],d:[1,1,'M4 7 1 2h6z'],r:[2,1,'M7 4 2 7V1z']};
  const images={},frisk={x:150,y:111,facing:'d',frame:0};
  let next=0,timer=0,loading;
  const load=(name,src)=>{const im=new Image();im.src=src;images[name]=im;return im.decode();};
  const draw=()=>{
    g.drawImage(images.room,-LEFT,0);
    const count='du'.includes(frisk.facing)?4:2;
    g.drawImage(images[frisk.facing+Math.floor(frisk.frame)%count],Math.round(frisk.x)-LEFT,Math.round(frisk.y));
    for(const [key,[column,row,arrow]] of Object.entries(keys)){
      const on=timer&&key===frisk.facing;
      g.save();g.translate(218+column*17,92+row*17);
      g.fillStyle=on?'#fff':'#000c';g.fillRect(0,0,15,15);
      g.translate(3.5,3.5);g.fillStyle=on?'#000':'#fff';g.fill(new Path2D(arrow));g.restore();
    }
  };
  const step=()=>{
    const goal=path[next],dx=goal.x-frisk.x,dy=goal.y-frisk.y;
    if(!dx&&!dy){next=(next+1)%path.length;return step();}
    frisk.facing=dx?(dx>0?'r':'l'):dy>0?'d':'u';
    frisk.x+=Math.sign(dx)*Math.min(SPEED,Math.abs(dx));frisk.y+=Math.sign(dy)*Math.min(SPEED,Math.abs(dy));
    frisk.frame+=.2;draw();
  };
  let active=false;
  return async on=>{
    active=on;clearInterval(timer);timer=0;
    if(!on)return;
    loading??=Promise.all([load('room','images/ruins.webp'),...['d0','d1','d2','d3','u0','u1','u2','u3','l0','l1','r0','r1'].map(f=>load(f,`game/game-assets/spr_mainchara${f[0]}_${f[1]}.png`))]);
    await loading;
    if(!active||timer)return;
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches)timer=setInterval(step,1000/30);
    draw();
  };
}
