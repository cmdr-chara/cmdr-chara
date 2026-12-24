// The heart marks the chosen project, like the cursor in the game's menus.
{
  const ROWS=['..XXXX....XXXX..','.XXXXXX..XXXXXX.',...Array(5).fill('X'.repeat(16)),'.XXXXXXXXXXXXXX.','..XXXXXXXXXXXX..','...XXXXXXXXXX...','....XXXXXXXX....','.....XXXXXX.....','......XXXX......','.......XX.......'];
  const DEPTH=2.5,TAU=Math.PI*2;
  const box=document.getElementById('heart'),canvas=box.querySelector('canvas');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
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
      precision mediump float;varying vec3 vNormal,vCell;uniform float white;
      void main(){
        float light=dot(normalize(vNormal),normalize(vec3(-.3,.5,1.2)));
        vec3 color=mix(vec3(.42,0.,.09),vec3(1.,.13,.19),smoothstep(-.2,.8,light));
        color+=vec3(.1,.08,.08)*smoothstep(.8,1.,light);
        color=mix(color,mix(vec3(.74,.62,.65),vec3(1.),smoothstep(-.2,.8,light)),white);
        color=mix(color,vec3(1.,.72,.74),vCell.z*.9*(1.-white));
        gl_FragColor=vec4(color,1.);
      }`]]){const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);}
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
    gl.useProgram(program);
    const vertices=mesh();
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    ['position','normal','cell'].forEach((name,i)=>{const at=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,3,gl.FLOAT,false,36,i*12);});
    gl.enable(gl.DEPTH_TEST);
    const uniform=Object.fromEntries(['view','center','size','angle','white'].map(n=>[n,gl.getUniformLocation(program,n)]));
    let view,row=null,spin=0,last=0,scroll=scrollY,tint=1;
    const at={x:0,y:0,size:1},speed={x:0,y:0,size:0};
    // Beside the chosen project, or the first one while the visitor is still choosing.
    const target=()=>document.querySelector('[data-project].on button')??document.querySelector('[data-project] button');
    const goal=()=>{const r=row.getBoundingClientRect(),size=Math.min(r.height*.62,96);return {x:r.left-size*.72,y:r.top+r.height*.52,size};};
    const resize=()=>{
      const ratio=Math.min(devicePixelRatio,2);
      view={w:innerWidth,h:innerHeight};canvas.width=view.w*ratio;canvas.height=view.h*ratio;gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(uniform.view,view.w,view.h);row=target();Object.assign(at,goal());speed.x=speed.y=speed.size=0;
    };
    const draw=now=>{
      const still=reduced.matches,beat=still?0:Math.max(0,Math.sin(now/1000*TAU/1.4))**12*.09;
      const white=['synara','deltamod','benchtale','speedtest'].includes(document.documentElement.dataset.theme)?0:1;
      tint+=(white-tint)*(still?1:.12);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(uniform.center,at.x,at.y);gl.uniform1f(uniform.size,at.size*(1+beat));gl.uniform1f(uniform.white,tint);
      gl.uniform3f(uniform.angle,.12,(still?.4:Math.sin(now/1100)*.55)+spin,0);
      gl.drawArrays(gl.TRIANGLES,0,vertices.length/9);
    };
    const frame=now=>{
      requestAnimationFrame(frame);
      const dt=Math.min(.032,(now-last)/1000),next=target();last=now;
      at.y+=scroll-scrollY;scroll=scrollY;
      if(next!==row){row=next;spin=-TAU;}
      const to=goal();
      if(reduced.matches)Object.assign(at,to);
      else for(const k of ['x','y','size']){speed[k]+=((to[k]-at[k])*210-speed[k]*24)*dt;at[k]+=speed[k]*dt;}
      spin=reduced.matches?0:spin*Math.exp(-dt*6);
      draw(now);
    };
    addEventListener('resize',resize);document.fonts.ready.then(resize);
    resize();
    requestAnimationFrame(now=>{last=now;frame(now);});
  }
}
