// Italian is written in the page; `data-en` holds the English.
// The storage key is shared with the game, so the choice carries over.
{
  const KEY='chara-waterfall-lang',LANGUAGES=['it','en'];
  const storage=fn=>{try{return fn(localStorage);}catch{return null;}};
  const texts=[...document.querySelectorAll('[data-en]')].map(el=>({el,it:el.textContent,en:el.dataset.en}));
  let stopTyping;
  const show=lang=>{
    document.documentElement.lang=lang;
    stopTyping?.();
    for(const t of texts)t.el.textContent=t[lang];
    for(const b of document.querySelectorAll('[data-lang]'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
    stopTyping=type(document.querySelector('main'));
  };
  for(const b of document.querySelectorAll('[data-lang]'))b.onclick=()=>{storage(s=>s.setItem(KEY,b.dataset.lang));show(b.dataset.lang);};
  const candidates=[new URLSearchParams(location.search).get('lang'),storage(s=>s.getItem(KEY)),...navigator.languages.map(l=>l.slice(0,2).toLowerCase())];
  show(candidates.find(l=>LANGUAGES.includes(l))??'it');
}

// Writes the page letter by letter, like the game's dialogue, then puts the plain text back.
function type(root){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const DURATION=700,nodes=[],walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,n=>
    n.data.trim()&&!n.parentElement.closest('.more')?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT);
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

// A project's preview sits beside the list on wide screens and inside the open project on narrow ones.
{
  const wide=matchMedia('(min-width:1000px)'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const stage=document.getElementById('stage'),projects=[...document.querySelectorAll('[data-project]')];
  const previews=new Map([...stage.children].map(el=>[el.dataset.preview,el]));
  const runs={benchtale:ruins(previews.get('benchtale').querySelector('canvas'))};
  let hovered=null,shown=null;

  const run=(name,on)=>{
    const video=previews.get(name).querySelector('video');
    if(video){if(on&&!reduced.matches){video.currentTime=0;video.play().catch(()=>{});}else video.pause();}
    runs[name]?.(on);
  };
  const update=()=>{
    const open=projects.find(p=>p.open),current=(wide.matches&&hovered)||open||null,name=current?.dataset.project??null;
    for(const [key,el] of previews){
      const home=wide.matches||key!==name?stage:current.querySelector('.more');
      if(el.parentNode!==home)home.prepend(el);
      el.classList.toggle('on',key===name);
    }
  
    if(name===shown)return;
    if(shown)run(shown,false);
    shown=name;
    if(name)run(name,true);
  };
  for(const p of projects){
    p.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hovered=p;update();}});
    p.addEventListener('pointerleave',()=>{hovered=null;update();});
    p.addEventListener('focusin',()=>{if(p.querySelector(':focus-visible')){hovered=p;update();}});
    p.addEventListener('focusout',()=>{hovered=null;update();});
    p.addEventListener('toggle',update);
  }
  wide.addEventListener('change',update);
  update();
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
      g.save();g.translate(12+column*17,200+row*17);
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
