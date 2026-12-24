// The red heart rests in the corner. On wide screens it flies to the row under the pointer, as the game's menu cursor.
{
  const ROWS=['..XXXX....XXXX..','.XXXXXX..XXXXXX.',...Array(5).fill('X'.repeat(16)),'.XXXXXXXXXXXXXX.','..XXXXXXXXXXXX..','...XXXXXXXXXX...','....XXXXXXXX....','.....XXXXXX.....','......XXXX......','.......XX.......'];
  const DEPTH=2.5,TAU=Math.PI*2;
  const box=document.getElementById('heart'),canvas=box.querySelector('canvas'),main=document.querySelector('main');
  const wide=matchMedia('(min-width:1000px)'),reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const gl=canvas.getContext('webgl',{antialias:true});
  if(gl)start();

  function mesh(){
    const out=[],solid=(x,y)=>ROWS[y]?.[x]==='X';
    const face=(normal,shine,...c)=>{for(const i of [0,1,2,0,2,3])out.push(...c[i],...normal,i===1||i===2?1:0,i>1?1:0,shine);};
    ROWS.forEach((row,j)=>[...row].forEach((_,i)=>{
      if(!solid(i,j))return;
      const x=i-8,y=7-j,X=x+1,Y=y-1,D=DEPTH,shine=(j===2&&(i===2||i===3))||(j===3&&i===2)?1:0;
      face([0,0,1],shine,[x,y,D],[X,y,D],[X,Y,D],[x,Y,D]);
      face([0,0,-1],0,[X,y,-D],[x,y,-D],[x,Y,-D],[X,Y,-D]);
      if(!solid(i-1,j))face([-1,0,0],0,[x,y,-D],[x,y,D],[x,Y,D],[x,Y,-D]);
      if(!solid(i+1,j))face([1,0,0],0,[X,y,D],[X,y,-D],[X,Y,-D],[X,Y,D]);
      if(!solid(i,j-1))face([0,1,0],0,[x,y,-D],[X,y,-D],[X,y,D],[x,y,D]);
      if(!solid(i,j+1))face([0,-1,0],0,[x,Y,D],[X,Y,D],[X,Y,-D],[x,Y,-D]);
    }));
    return new Float32Array(out);
  }

  function start(){
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,`
      attribute vec3 position,normal;attribute vec3 cell;uniform vec2 view,center;uniform float size;uniform vec3 angle;varying vec3 vNormal,vCell;
      vec3 turn(vec3 p){
        float c=cos(angle.z),s=sin(angle.z);p.xy=vec2(c*p.x-s*p.y,s*p.x+c*p.y);
        c=cos(angle.y);s=sin(angle.y);p.xz=vec2(c*p.x+s*p.z,c*p.z-s*p.x);
        c=cos(angle.x);s=sin(angle.x);p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z);return p;
      }
      void main(){
        vec3 p=turn(position)/16.;float depth=1.-p.z*.45;
        vec2 at=center+vec2(p.x,-p.y)*size/depth;
        gl_Position=vec4(at.x/view.x*2.-1.,1.-at.y/view.y*2.,-p.z*.5,1.);vNormal=turn(normal);vCell=cell;
      }`],[gl.FRAGMENT_SHADER,`
      precision mediump float;varying vec3 vNormal,vCell;uniform float detail;
      void main(){
        float light=dot(normalize(vNormal),normalize(vec3(-.3,.5,1.2)));
        vec3 color=mix(vec3(.42,0.,.09),vec3(1.,.13,.19),smoothstep(-.2,.8,light));
        color+=vec3(.1,.08,.08)*smoothstep(.8,1.,light);
        color=mix(color,vec3(1.,.72,.74),vCell.z*.9*detail);
        vec2 edge=min(vCell.xy,1.-vCell.xy);
        color*=1.-detail*.07*(1.-smoothstep(.0,.05,min(edge.x,edge.y)));
        gl_FragColor=vec4(color,1.);
      }`]]){const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);}
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
    gl.useProgram(program);
    const vertices=mesh();
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    ['position','normal','cell'].forEach((name,i)=>{const at=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,3,gl.FLOAT,false,36,i*12);});
    gl.enable(gl.DEPTH_TEST);
    const uniform=Object.fromEntries(['view','center','size','angle','detail'].map(n=>[n,gl.getUniformLocation(program,n)]));
    box.classList.add('ready');

    let view,row=null,leaving=0,spin=0,last=0,scroll=scrollY;
    const mouse={x:0,y:0},at={x:0,y:0,size:1,pull:0},speed={x:0,y:0,size:0};
    // `pull` is 0 in the corner and 1 beside a row.
    const goal=()=>{
      if(!row)return wide.matches?{x:view.w-view.w*.105,y:view.h-view.w*.085,size:Math.min(430,view.w*.3)}:{x:view.w*.56,y:view.h*.54,size:view.w*.78};
      const r=row.getBoundingClientRect(),line=(row.querySelector('b')??row).getBoundingClientRect();
      return {x:r.left-4,y:line.top+line.height/2,size:15};
    };
    const resize=()=>{
      const ratio=Math.min(devicePixelRatio,2),r=box.getBoundingClientRect();
      view={w:r.width,h:r.height};canvas.width=r.width*ratio;canvas.height=r.height*ratio;gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(uniform.view,view.w,view.h);
      if(!row){Object.assign(at,goal());speed.x=speed.y=speed.size=0;}
      draw(0);
    };
    const draw=now=>{
      const beat=reduced.matches?0:Math.max(0,Math.sin(now/1000*TAU/1.5))**12*.05,rest=1-at.pull;
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(uniform.center,at.x,at.y);gl.uniform1f(uniform.size,at.size*(1+beat));
      gl.uniform1f(uniform.detail,Math.min(1,Math.max(0,(at.size-40)/160)));
      gl.uniform3f(uniform.angle,(.22+mouse.y*.35)*rest,(.5+mouse.x*.6)*rest+spin,.2*rest);
      gl.drawArrays(gl.TRIANGLES,0,vertices.length/9);
    };
    const frame=now=>{
      requestAnimationFrame(frame);
      const dt=Math.min(.032,(now-last)/1000);last=now;
      if(row)at.y+=scroll-scrollY;
      scroll=scrollY;
      const to=goal(),stiff=row?190:90,damp=row?23:17;
      for(const k of ['x','y','size']){speed[k]+=((to[k]-at[k])*stiff-speed[k]*damp)*dt;at[k]+=speed[k]*dt;}
      at.size=Math.max(8,at.size);
      at.pull+=((row?1:0)-at.pull)*Math.min(1,dt*10);spin*=Math.exp(-dt*7);
      draw(now);
    };
    const select=target=>{
      clearTimeout(leaving);
      const next=target??(wide.matches?main.querySelector('[open]>summary'):null);
      if(next===row)return;
      if(next){if(!row)spin=-TAU;row=next;}
      else leaving=setTimeout(()=>{row=null;spin=TAU/2;},260);
    };
    addEventListener('resize',resize);wide.addEventListener('change',()=>{row=null;resize();if(!reduced.matches)select(null);});
    resize();
    if(reduced.matches)return;
    main.addEventListener('pointerover',e=>{if(e.pointerType==='mouse'&&wide.matches)select(e.target.closest('.row,summary')??(e.target.closest('details')?.querySelector('summary')||null));});
    main.addEventListener('pointerleave',()=>select(null));
    main.addEventListener('focusin',e=>{if(wide.matches&&e.target.matches(':focus-visible'))select(e.target.closest('.row,summary')??e.target.closest('details')?.querySelector('summary')??null);});
    main.addEventListener('focusout',()=>select(null));
    main.addEventListener('toggle',()=>{if(!main.querySelector('.row:hover,summary:hover'))select(null);},true);
    addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){mouse.x=e.clientX/innerWidth-.5;mouse.y=e.clientY/innerHeight-.5;}});
    requestAnimationFrame(now=>{last=now;frame(now);});
  }
}
