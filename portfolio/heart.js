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
      precision mediump float;varying vec3 vNormal,vCell;
      void main(){
        float light=dot(normalize(vNormal),normalize(vec3(-.3,.5,1.2)));
        vec3 color=mix(vec3(.42,0.,.09),vec3(1.,.13,.19),smoothstep(-.2,.8,light));
        color+=vec3(.1,.08,.08)*smoothstep(.8,1.,light);
        color=mix(color,vec3(1.,.72,.74),vCell.z*.9);
        gl_FragColor=vec4(color,1.);
      }`]]){const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);}
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
    gl.useProgram(program);
    const vertices=mesh();
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
    ['position','normal','cell'].forEach((name,i)=>{const at=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,3,gl.FLOAT,false,36,i*12);});
    gl.enable(gl.DEPTH_TEST);
    const uniform=Object.fromEntries(['view','center','size','angle'].map(n=>[n,gl.getUniformLocation(program,n)]));
    // Render just the marker. CSS places it in the selected heading.
    canvas.width = canvas.height = 128;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniform.view, 1, 1);
    gl.uniform2f(uniform.center, .4, .5);
    gl.uniform1f(uniform.size, .64);
    let frame;
    let visible = false;

    function draw(now) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(uniform.angle, .12, reduced.matches ? .3 : Math.sin(now / 1100) * .55, 0);
      gl.drawArrays(gl.TRIANGLES, 0, vertices.length / 9);
      if (!reduced.matches) frame = requestAnimationFrame(draw);
    }

    function update() {
      cancelAnimationFrame(frame);
      if (visible && !gl.isContextLost()) draw(performance.now());
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }).observe(box);
    reduced.addEventListener('change', update);
    box.classList.add('ready');
    canvas.addEventListener('webglcontextlost', () => {
      cancelAnimationFrame(frame);
      box.classList.remove('ready');
    });
  }
}
