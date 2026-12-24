// Italian is written in the page; `data-en` holds the English.
// The storage key is shared with the game, so the choice carries over.
{
  const KEY='chara-waterfall-lang',LANGUAGES=['it','en'];
  const storage=fn=>{try{return fn(localStorage);}catch{return null;}};
  const texts=[...document.querySelectorAll('[data-en]')].map(el=>({el,it:el.textContent,en:el.dataset.en}));
  const projectsLabel=document.getElementById('projects').getAttribute('aria-label');
  let stopTyping;
  const show=lang=>{
    document.documentElement.lang=lang;
    stopTyping?.();
    for(const t of texts)t.el.textContent=t[lang];
    for(const b of document.querySelectorAll('[data-lang]'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
    const projects=document.getElementById('projects');projects.setAttribute('aria-label',lang==='en'?projects.dataset.enLabel:projectsLabel);
    stopTyping=type(document.querySelector('.bio'));
  };
  for(const b of document.querySelectorAll('[data-lang]'))b.onclick=()=>{storage(s=>s.setItem(KEY,b.dataset.lang));show(b.dataset.lang);};
  const candidates=[new URLSearchParams(location.search).get('lang'),storage(s=>s.getItem(KEY)),...navigator.languages.map(l=>l.slice(0,2).toLowerCase())];
  show(candidates.find(l=>LANGUAGES.includes(l))??'en');
}

// Writes the introduction letter by letter, like the game's dialogue, then puts the plain text back.
function type(root){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const DURATION=600,nodes=[],walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,n=>
    n.data.trim()?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT);
  while(walker.nextNode())nodes.push(walker.currentNode);
  const total=nodes.reduce((sum,n)=>sum+n.length,0),started=performance.now();
  // The hidden half keeps its space, so nothing moves while the text appears.
  const parts=nodes.map(text=>{const rest=document.createElement('span'),full=text.data;rest.className='untyped';text.after(rest);return {text,rest,full};});
  let request;
  const write=count=>{for(const {text,rest,full} of parts){const n=Math.max(0,Math.min(full.length,count));text.data=full.slice(0,n);rest.textContent=full.slice(n);count-=full.length;}};
  const stop=()=>{cancelAnimationFrame(request);write(Infinity);for(const {rest} of parts)rest.remove();};
  const frame=now=>{const done=(now-started)/DURATION;if(done>=1)return stop();write(Math.floor(done*total));request=requestAnimationFrame(frame);};
  write(0);request=requestAnimationFrame(frame);
  return stop;
}

// Choosing a project turns the whole page into it: its world opens from the heart cursor, in the shape of a heart.
{
  const wide=matchMedia('(min-width:1000px)'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const projects=[...document.querySelectorAll('[data-project]')],root=document.documentElement,theme=document.querySelector('meta[name=theme-color]');
  const worlds=new Map([...document.querySelectorAll('[data-world]')].map(el=>[el.dataset.world,{el,media:el.querySelector('.media')}]));
  const walk=ruins(worlds.get('benchtale').el.querySelector('canvas'));
  let current=null,layer=0;
  root.classList.add('js');

  // Half of the outline from the notch down to the tip, mirrored, on the 16 x 14 grid of the heart.
  const half=[[0,2],[1,2],[1,1],[2,1],[2,0],[6,0],[6,1],[7,1],[7,2],[8,2],[8,7],[7,7],[7,8],[6,8],[6,9],[5,9],[5,10],[4,10],[4,11],[3,11],[3,12],[2,12],[2,13],[1,13],[1,14],[0,14]];
  const outline=[...half,...half.slice(1,-1).reverse().map(([x,y])=>[-x,y])];
  const clip=(x,y,unit)=>`polygon(${outline.map(([a,b])=>`${(x+a*unit).toFixed(1)}px ${(y+(b-6)*unit).toFixed(1)}px`).join()})`;

  const play=(name,on)=>{
    const video=worlds.get(name).media.querySelector('video');
    if(video){if(on&&!reduced.matches){video.currentTime=0;video.play().catch(()=>{});}else video.pause();}
    if(name==='benchtale')walk(on);
  };
  const place=()=>{for(const [name,{el,media}] of worlds){const home=wide.matches||name!==current?el:document.querySelector(`[data-project=${name}] .more`);if(media.parentNode!==home)home.prepend(media);}};
  const choose=name=>{
    if(name===current)return;
    const previous=current;current=name;
    for(const p of projects){const on=p.dataset.project===name;p.classList.toggle('on',on);p.querySelector('button').setAttribute('aria-expanded',String(on));}
    if(name)root.dataset.theme=name;else delete root.dataset.theme;
    if(previous)play(previous,false);
    place();
    theme.content=getComputedStyle(root).getPropertyValue('--page').trim();
    for(const {el} of worlds.values())if(!el.classList.contains('on')||el.dataset.world===name)for(const a of el.getAnimations())a.cancel();
    const target=name&&worlds.get(name).el;
    // The last complete world stays as the backdrop, so reopening it halfway through a change never shows the page behind.
    const backdrop=document.getElementById('worlds').style;
    if(!target)backdrop.background='';
    const settle=()=>{if(target)backdrop.background=getComputedStyle(target).backgroundColor;for(const {el} of worlds.values())if(el!==target)el.classList.remove('on');};
    if(!target){
      const el=worlds.get(previous).el,from=origin(document.querySelector(`[data-project=${previous}]`));
      if(reduced.matches)return settle();
      for(const w of worlds.values())if(w.el!==el)w.el.classList.remove('on');
      el.animate({clipPath:[clip(...from,reach(from)),clip(...from,0)]},{duration:420,easing:'cubic-bezier(.5,0,.8,.4)'}).finished.then(()=>{if(current===null)settle();},()=>{});
      return;
    }
    target.style.zIndex=++layer;target.classList.add('on');
    play(name,true);
    if(reduced.matches)return settle();
    const at=origin(document.querySelector(`[data-project=${name}]`));
    target.animate({clipPath:[clip(...at,0),clip(...at,reach(at))]},{duration:620,easing:'cubic-bezier(.6,0,.3,1)'}).finished.then(()=>{if(current===name)settle();},()=>{});
  };
  const origin=project=>{const r=project.querySelector('button').getBoundingClientRect(),w=document.getElementById('worlds').getBoundingClientRect();return [r.left-w.left-r.height*.2,r.top-w.top+r.height/2];};
  // Large enough for the heart's straight-sided middle to cover the visible page.
  const reach=([x,y])=>{const w=document.getElementById('worlds').getBoundingClientRect();const top=-w.top,bottom=top+innerHeight;return Math.max(x,innerWidth-x)/3+Math.max(y-top,bottom-y)/3;};

  for(const p of projects){
    const name=p.dataset.project,button=p.querySelector('button');
    button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&wide.matches)choose(name);});
    button.addEventListener('focus',()=>{if(wide.matches&&button.matches(':focus-visible'))choose(name);});
    button.addEventListener('click',()=>{
      if(wide.matches)return choose(name);
      // Closing the project above moves this one: hold it in place, then bring it to the top.
      const top=button.getBoundingClientRect().top,open=current!==name;
      choose(open?name:null);
      scrollBy({top:button.getBoundingClientRect().top-top,behavior:'instant'});
      if(open)scrollBy({top:button.getBoundingClientRect().top-12,behavior:reduced.matches?'instant':'smooth'});
    });
  }
  document.querySelector('header').addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&wide.matches)choose(null);});
  addEventListener('keydown',e=>{if(e.key==='Escape')choose(null);});
  wide.addEventListener('change',place);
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
