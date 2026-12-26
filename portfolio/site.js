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
  const show = lang => {
    document.documentElement.lang = lang;
    for (const t of texts) t.el.textContent = t[lang];
    for (const button of languages) {
      button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    }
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

// The same details sit beside the list on desktop and under their button on phones.
{
  const wide = matchMedia('(min-width: 900px)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const projects = [...document.querySelectorAll('[data-project]')];
  const marker = document.getElementById('heart');
  const walk = ruins(document.querySelector('[data-project=benchtale] canvas'));
  let current = null;
  document.documentElement.classList.add('js');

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

  function choose(project) {
    visible.disconnect();
    if (current) play(current, false);
    current = project;
    for (const item of projects) {
      const selected = item === current;
      item.classList.toggle('on', selected);
      item.querySelector('button').setAttribute('aria-expanded', String(selected));
    }
    marker.hidden = !current;
    if (!current) return;
    current.querySelector('.title').prepend(marker);
    const media = current.querySelector('.media');
    visible.observe(media);
    if (!reduced.matches) {
      media.animate(
        [{ opacity: .35, transform: 'scale(.98)' }, { opacity: 1, transform: 'scale(1)' }],
        { duration: 220, easing: 'ease-out' }
      );
    }
  }

  // Let the pointer cross other rows on its way to a link in the preview.
  let hoverTimer;
  for (const project of projects) {
    const button = project.querySelector('button');
    button.addEventListener('pointerenter', event => {
      if (!wide.matches || event.pointerType !== 'mouse') return;
      hoverTimer = setTimeout(() => {
        if (wide.matches && current !== project && !current?.querySelector('.more:focus-within')) {
          choose(project);
        }
      }, 160);
    });
    button.addEventListener('pointerleave', () => clearTimeout(hoverTimer));
    button.addEventListener('focus', () => {
      clearTimeout(hoverTimer);
      if (wide.matches && current !== project) choose(project);
    });
    button.addEventListener('click', () => {
      if (wide.matches) {
        if (current !== project) choose(project);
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

  addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !current) return;
    const focusInProject = current.contains(document.activeElement);
    if (!focusInProject && (wide.matches || document.activeElement !== document.body)) return;
    const button = current.querySelector('button');
    if (!wide.matches) choose(null);
    button.focus();
  });
  wide.addEventListener('change', () => {
    if (wide.matches && !current) choose(projects[0]);
  });
  reduced.addEventListener('change', () => {
    if (current) {
      visible.disconnect();
      visible.observe(current.querySelector('.media'));
    }
  });
  choose(wide.matches ? projects[0] : null);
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
