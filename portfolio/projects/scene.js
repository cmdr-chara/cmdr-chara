import {SPEED,scenes,interactionObjects} from '../world.js';

const ASSETS='../game-assets/',FRAME=1000/30,SHOP_DOOR={x:490,y:72},START={x:390,y:117};
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const load=file=>new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>reject(Error(file));im.src=ASSETS+file;});

function drawRoom(manifest,images,name){
  const {width,height,parts}=scenes[name],canvas=Object.assign(document.createElement('canvas'),{width,height}),g=canvas.getContext('2d');
  for(const part of parts)
    for(const t of [...manifest.rooms[part.room].tiles].sort((a,b)=>b.depth-a.depth))
      g.drawImage(images[manifest.backgrounds[t.background]],t.sourceX,t.sourceY,t.width,t.height,part.x+t.x,t.y,t.width*t.scaleX,t.height*t.scaleY);
  return canvas;
}

// Runs `step` at the game's 30 fps, only while the canvas is on screen.
function animate(canvas,step,draw){
  let visible=false,last=0,request=0;
  const loop=now=>{
    request=0;
    if(!visible)return;
    if(now-last>=FRAME-2){last=now;if(!reduced.matches)step();draw();}
    request=requestAnimationFrame(loop);
  };
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible&&!request)request=requestAnimationFrame(loop);}).observe(canvas);
}

function fit(canvas,crop,roomWidth){
  const resize=()=>{
    const width=canvas.parentElement.clientWidth,scale=Math.max(2,Math.ceil(width/roomWidth),width>=900?3:2);
    canvas.width=Math.ceil(width/scale);canvas.height=crop;
    canvas.style.width=canvas.width*scale+'px';canvas.style.height=crop*scale+'px';
  };
  resize();
  return resize;
}

export async function mountScenes({hero,play,statue,email}){
  const manifest=await (await fetch(ASSETS+'manifest.json')).json();
  const names=['spr_maincharad','spr_maincharau','spr_maincharal','spr_maincharar','spr_chestbox','spr_npc_sign','spr_umbrellaholder','spr_savepoint','spr_statue','spr_statuedrop','spr_statueshadow','spr_statuelight'];
  const files=[...new Set([...Object.values(manifest.backgrounds),...names.flatMap(n=>manifest.sprites[n].frames)])];
  const images=Object.fromEntries(await Promise.all(files.map(async f=>[f,await load(f)])));
  const frame=(name,i=0)=>{const f=manifest.sprites[name].frames;return images[f[Math.floor(i)%f.length]];};
  mountHero({canvas:hero,play,room:drawRoom(manifest,images,'waterfall'),props:interactionObjects(manifest),frame});
  mountStatue({canvas:statue,email,room:drawRoom(manifest,images,'statue'),prop:interactionObjects(manifest,'statue').find(o=>o.sprite==='spr_statue'),frame});
}

function mountHero({canvas,play,room,props,frame}){
  const TOP=26,g=canvas.getContext('2d'),frisk={...START,facing:'d',frame:0};
  let toDoor=false,ticks=0;
  const step=()=>{
    ticks++;
    const goal=toDoor?SHOP_DOOR:START,column=frisk.x===goal.x;
    // The doorway is above the path: line up with it before going up, and come back down first.
    const target=!column&&frisk.y!==START.y?{x:frisk.x,y:START.y}:column?goal:{x:goal.x,y:START.y};
    const dx=target.x-frisk.x,dy=target.y-frisk.y;
    if(!dx&&!dy){frisk.frame=0;if(!toDoor)frisk.facing='d';return;}
    frisk.facing=dx?(dx>0?'r':'l'):dy>0?'d':'u';
    frisk.x+=Math.sign(dx)*Math.min(SPEED,Math.abs(dx));frisk.y+=Math.sign(dy)*Math.min(SPEED,Math.abs(dy));
    frisk.frame+=.2;
  };
  const draw=()=>{
    const camera=Math.max(0,Math.min(room.width-canvas.width,Math.round(452-canvas.width/2)));
    g.fillStyle='#000';g.fillRect(0,0,canvas.width,canvas.height);
    g.drawImage(room,-camera,-TOP);
    for(const p of props)if(p.visible!==false)g.drawImage(frame(p.sprite,p.id==='save'?ticks/5:0),p.x-camera,p.y-TOP);
    g.drawImage(frame('spr_mainchara'+frisk.facing,frisk.frame),frisk.x-camera,frisk.y-TOP);
  };
  const resize=fit(canvas,176,room.width);
  addEventListener('resize',()=>{resize();draw();});
  for(const el of play){
    for(const e of ['pointerenter','focus'])el.addEventListener(e,()=>{toDoor=true;});
    for(const e of ['pointerleave','blur'])el.addEventListener(e,()=>{toDoor=false;});
  }
  animate(canvas,step,draw);draw();
}

function mountStatue({canvas,email,room,prop,frame}){
  const TOP=16,EDGE=20,WALL=36,g=canvas.getContext('2d');
  let drops=[],umbrella=false,ticks=0;
  const step=()=>{
    if(++ticks%3===0)drops.push({x:prop.x+2+Math.random()*34,y:-8,vy:2});
    drops=drops.filter(d=>{d.vy+=.4;d.y+=d.vy;return d.y<prop.y+(umbrella?6:26);});
  };
  const draw=()=>{
    const left=Math.round((canvas.width-room.width)/2);
    g.fillStyle='#000';g.fillRect(0,0,canvas.width,canvas.height);
    for(let x=left-EDGE;x>-EDGE;x-=EDGE)g.drawImage(room,0,0,EDGE,room.height,x,-TOP,EDGE,room.height);
    for(let x=left+room.width;x<canvas.width;x+=EDGE)g.drawImage(room,room.width-EDGE,0,EDGE,room.height,x,-TOP,EDGE,room.height);
    g.drawImage(room,left,-TOP);
    g.drawImage(frame('spr_statue',umbrella?1:0),left+prop.x,prop.y-TOP);
    const shadow=frame('spr_statueshadow'),light=frame('spr_statuelight');
    g.globalAlpha=.4;g.drawImage(shadow,left,-TOP);
    if(left>0){g.drawImage(shadow,0,0,1,240,0,-TOP,left,240);g.drawImage(shadow,319,0,1,240,left+320,-TOP,canvas.width-left-320,240);}
    // The beam starts at the top of the wall instead of the empty space above it.
    g.globalAlpha=.1;g.drawImage(light,0,WALL,320,240-WALL,left,WALL-TOP,320,240-WALL);
    g.globalAlpha=1;
    for(const d of drops)g.drawImage(frame('spr_statuedrop'),Math.round(left+d.x),Math.round(d.y-TOP));
  };
  const resize=fit(canvas,176,Infinity);
  addEventListener('resize',()=>{resize();draw();});
  for(const e of ['pointerenter','focus'])email.addEventListener(e,()=>{umbrella=true;});
  for(const e of ['pointerleave','blur'])email.addEventListener(e,()=>{umbrella=false;});
  animate(canvas,step,draw);draw();
}

// Frisk walks beside the projects while the page scrolls.
export function mountCompanion(img){
  const src=(facing,i)=>`${ASSETS}spr_mainchara${facing}_${i}.png`;
  for(const f of ['d','u'])for(let i=0;i<4;i++)new Image().src=src(f,i);
  let last=scrollY,idle;
  addEventListener('scroll',()=>{
    const facing=scrollY<last?'u':'d';last=scrollY;
    if(reduced.matches)return;
    img.src=src(facing,Math.floor(scrollY/45)%4);
    clearTimeout(idle);idle=setTimeout(()=>{img.src=src(facing,0);},140);
  },{passive:true});
}
