function heartProgram(gl, vertex, fragment) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  return program;
}

// The heart marks the chosen project, like the cursor in the game's menus.
{
  const ROWS=['..XXXX....XXXX..','.XXXXXX..XXXXXX.',...Array(5).fill('X'.repeat(16)),'.XXXXXXXXXXXXXX.','..XXXXXXXXXXXX..','...XXXXXXXXXX...','....XXXXXXXX....','.....XXXXXX.....','......XXXX......','.......XX.......'];
  const DEPTH=2.5;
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
    const program = heartProgram(gl, `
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
      }`, `
      precision mediump float;varying vec3 vNormal,vCell;
      void main(){
        float light=dot(normalize(vNormal),normalize(vec3(-.3,.5,1.2)));
        vec3 color=mix(vec3(.42,0.,.09),vec3(1.,.13,.19),smoothstep(-.2,.8,light));
        color+=vec3(.1,.08,.08)*smoothstep(.8,1.,light);
        color=mix(color,vec3(1.,.72,.74),vCell.z*.9);
        gl_FragColor=vec4(color,1.);
      }`);
    if (!program) return;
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

// RGB stores the reflection direction of the sculpted surface, alpha its silhouette.
// Moving the studio lights only needs a texture lookup per pixel.
function lightHeart(art, map, motion) {
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl', { antialias: false, depth: false });
  if (!gl) return;
  const program = heartProgram(gl, `
    attribute vec2 position;
    varying vec2 uv;
    void main() {
      uv = vec2(.5 + position.x * .5, .5 - position.y * .5);
      gl_Position = vec4(position, 0., 1.);
    }`, `
    precision highp float;
    uniform sampler2D reflection;
    uniform vec2 tilt;
    varying vec2 uv;

    float strip(float distance, float width) {
      return 1. - smoothstep(width * .2, width, abs(distance));
    }
    void main() {
      vec4 sampleMap = texture2D(reflection, uv);
      vec3 ray = normalize(2. * sampleMap.rgb - 1. + vec3(tilt, 0.));
      float horizon = ray.y + .1 * ray.x + .08 * sin(6. * ray.x + 2. * ray.z);
      vec3 sky = vec3(.81, .88, 1.);
      vec3 floorLight = vec3(.82, .006, .023);
      vec3 color = vec3(.008, .009, .013);
      float height = clamp(1. - horizon, 0., 1.);
      color += sky * (.14 + .68 * height * height) * smoothstep(.03, .18, horizon);
      color += floorLight * (.04 + .44 * smoothstep(.06, .66, -horizon)) * smoothstep(-.04, .065, -horizon);
      color += sky * .85 * smoothstep(.58, .93, -horizon);
      color += sky * (.9 * strip(horizon + .52, .075) + 1.6 * strip(horizon - .29, .1));
      color += sky * (.56 * strip(horizon + .19, .11) + .95 * strip(horizon + .26, .036));
      color += sky * .7 * smoothstep(.86, .99, ray.z);
      color += sky * 1.4 * strip(ray.x + .68, .06) * smoothstep(.1, .22, ray.y);
      color *= 1. - .94 * strip(ray.x - .48, .05) * smoothstep(-.08, .12, horizon);
      color += sky * 2. * pow(max(0., dot(ray, normalize(vec3(-.7,.6,.4)))), 40.);
      color += floorLight * pow(max(0., dot(ray, normalize(vec3(1.,.18,-.25)))), 7.);
      gl_FragColor = vec4(sqrt(min(color, 1.)) * sampleMap.a, sampleMap.a);
    }`);
  if (!program) return;
  canvas.width = canvas.height = map.naturalWidth;
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, map);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  const tilt = gl.getUniformLocation(program, 'tilt');
  let x = 0, y = 0, targetX = 0, targetY = 0;
  let frame, visible = false;

  function draw() {
    frame = null;
    if (!motion.matches || !visible || document.documentElement.dataset.theme) return;
    x += (targetX - x) * .14;
    y += (targetY - y) * .14;
    gl.uniform2f(tilt, x * .16, -y * .14);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!canvas.isConnected) art.prepend(canvas);
    art.style.setProperty('--x', x);
    art.style.setProperty('--y', y);
    if (Math.hypot(targetX - x, targetY - y) > .002) frame = requestAnimationFrame(draw);
  }

  function aim(event) {
    targetX = event ? 2 * event.clientX / innerWidth - 1 : 0;
    targetY = event ? 2 * event.clientY / innerHeight - 1 : 0;
    if (!frame && visible && motion.matches && !document.documentElement.dataset.theme) {
      frame = requestAnimationFrame(draw);
    }
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) aim();
  });
  function reset() { aim(); }
  observer.observe(art);
  addEventListener('pointermove', aim);
  document.documentElement.addEventListener('pointerleave', reset);
  motion.addEventListener('change', reset);
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    removeEventListener('pointermove', aim);
    document.documentElement.removeEventListener('pointerleave', reset);
    motion.removeEventListener('change', reset);
    canvas.remove();
  });
}

{
  const motion = matchMedia('(min-width: 900px) and (any-pointer: fine) and (prefers-reduced-motion: no-preference)');
  function load() {
    if (!motion.matches) return;
    motion.removeEventListener('change', load);
    const map = new Image();
    map.onload = () => lightHeart(document.querySelector('.art'), map, motion);
    map.src = 'images/heart-reflection.webp';
  }
  motion.addEventListener('change', load);
  load();
}
