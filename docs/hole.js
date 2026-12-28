// The black hole: one that does not spin (Schwarzschild), traced in the browser. world.js tells it when to move.
//
// Lengths are in Schwarzschild radii: the horizon is at 1, light can circle at 1.5, and gas can orbit steadily down to 3.
//   light      every pixel follows x'' = -1.5 h^2 x / r^5, the exact path of light around the hole
//   disk       thin gas on circular orbits, hotter further in, with the exact shift for its motion and depth
//   particles  free fall in the same geometry, plus a little drag. Each is drawn where its bent light really
//              arrives, twice: once the short way round the hole, and once the long way
// What is invented: the swirls in the gas, the stars behind it, the drag, and how fast time runs.
"use strict";
window.holeReady = (async () => {
  const canvas = document.getElementById("space"), gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: location.search.includes("record") });
  const tally = document.getElementById("eaten"), sorry = text => { tally.textContent = text; };
  if (!gl) return sorry("The black hole needs WebGL 2, which this browser does not have.");
  const deep = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- shaders
  const HEAD = "#version 300 es\nprecision highp float;\n";
  const FULL = HEAD + "out vec2 uv;void main(){uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.);gl_Position=vec4(uv*2.-1.,0,1);}";
  const HEAT = `
    vec3 heat(float k){ // colour of a glowing body at k kelvin, about equally bright at any k
      k=clamp(k,900.,30000.)/100.; vec3 c;
      c.r=k<=66.?1.:clamp(1.2929*pow(k-60.,-.13320),0.,1.);
      c.g=k<=66.?clamp(.39008*log(k)-.63184,0.,1.):clamp(1.12989*pow(k-60.,-.07551),0.,1.);
      c.b=k>=66.?1.:k<=19.?0.:clamp(.54321*log(k-10.)-1.19625,0.,1.);
      return c*c; }`;
  const SCENE = HEAD + `
    in vec2 uv; out vec4 o; uniform vec2 size; uniform vec3 eye; uniform mat3 look; uniform float t,open; uniform vec2 mid;` + HEAT + `
    float hash(vec3 p){p=fract(p*.3183099+vec3(.1,.17,.13));p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
    float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.07+3.1;a*=.5;}return s;}
    vec3 sky(vec3 d){
      vec3 c=vec3(0);
      for(int k=0;k<3;k++){ float n=60.+float(k)*55.; vec3 q=d*n,i=floor(q); float h=hash(i+float(k)*7.);
        if(h>.985){ vec3 at=i+.5+.3*(vec3(hash(i+1.),hash(i+2.),hash(i+3.))-.5); float m=length(q-at);
          c+=heat(2800.+14000.*pow(hash(i+5.),3.))*exp(-m*m*26.)*pow(hash(i+9.),5.)*(5.-float(k)); } }
      vec3 g=normalize(vec3(.35,.86,.36)); float band=exp(-pow(dot(d,g)*3.2,2.)); float dust=fbm(d*4.+2.);
      c+=band*(vec3(.030,.024,.022)*smoothstep(.25,.75,dust)+vec3(.012,.014,.022)*fbm(d*9.));
      return c; }
    float swirl(float r,float a,float w,float when,float seed){ // gas carried round, faster further in
      a-=w*when; return fbm(vec3(r*2.6+seed,cos(a)*2.6,sin(a)*2.6))*.62+fbm(vec3(r*9.+seed,cos(a)*4.2,sin(a)*4.2))*.38; }
    vec4 gas(vec3 q,float lz){
      float r=length(q.xz); if(r<3.||r>15.)return vec4(0);
      float a=atan(q.z,q.x),w=sqrt(.5/(r*r*r)),P=70.,u=t/P,f1=fract(u),f2=fract(u+.5);
      float n=mix(swirl(r,a,w,f1*P,floor(u)*3.),swirl(r,a,w,f2*P,floor(u+.5)*3.+40.),abs(2.*f1-1.));
      float rim=smoothstep(3.,3.5,r)*(1.-smoothstep(8.5,15.,r)),dense=rim*smoothstep(.22,.72,n);
      float shift=sqrt(1.-1.5/r)/(1.+w*lz);                       // motion and gravity together, exact for a circular orbit
      float warm=pow(3./r,.75)*pow(max(1.-sqrt(2.6/r),.0),.25)*1.62;  // the standard thin disk
      float k=5600.*warm*shift;
      return vec4(heat(k)*pow(warm*shift,3.6)*(.35+1.9*n*n)*5.2,clamp(dense*1.25,0.,.96)); }
    void main(){
      vec2 s=(uv*2.-1.-mid)*vec2(size.x/size.y,1.)*open; vec3 p=eye,v=normalize(look*vec3(s,1.)),h=cross(p,v); float h2=dot(h,h); vec3 c=vec3(0); float clear=1.; bool out_=false;
      float b=sqrt(h2);
      for(int i=0;i<330;i++){
        float r2=dot(p,p),r=sqrt(r2); if(r<1.01)break;
        if(r>34.&&dot(p,v)>0.){out_=true;break;}
        float dt=clamp(.075*r*smoothstep(.6,3.4,r)+.018*r,.02,2.);
        vec3 a=-1.5*h2*p/(r2*r2*r),half_=v+a*dt*.5,np=p+half_*dt; float m2=dot(np,np); v=half_-1.5*h2*np/(m2*m2*sqrt(m2))*dt*.5;
        if(p.y*np.y<0.){ vec4 g=gas(mix(p,np,p.y/(p.y-np.y)),h.y); c+=clear*g.rgb*g.a; clear*=1.-g.a; if(clear<.02)break; }
        float rr=length(np.xz); if(rr>2.8&&rr<15.&&abs(np.y)<1.2){ float thick=.09*rr; float haze=exp(-np.y*np.y/(thick*thick))*smoothstep(2.8,4.,rr)*exp(-rr*.28)*dt; c+=clear*vec3(1.,.50,.20)*haze*.085; }
        p=np; }
      if(out_)c+=clear*sky(normalize(v));
      o=vec4(min(c,vec3(40.)),1.); }`;
  const DOTS = HEAD + `
    layout(location=0) in vec2 at; layout(location=1) in vec3 look; uniform vec2 size; uniform float dot_; out vec3 col;` + HEAT + `
    void main(){ gl_Position=vec4(at,0,1); gl_PointSize=dot_*look.z; col=heat(look.x)*look.y; }`;
  const DOTF = HEAD + "in vec3 col;out vec4 o;void main(){vec2 d=gl_PointCoord*2.-1.;float r=dot(d,d);if(r>1.)discard;o=vec4(col*exp(-r*3.5),1.);}";
  const BLUR = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D a;uniform vec2 way;uniform float cut;
    void main(){vec3 s=vec3(0);float n=0.;for(int i=-6;i<=6;i++){float w=exp(-float(i*i)/14.);vec3 c=texture(a,uv+way*float(i)).rgb;s+=w*max(c-cut,0.);n+=w;}o=vec4(s/n,1);}`;
  const LAST = HEAD + `in vec2 uv;out vec4 o;uniform sampler2D a,b,d;uniform vec2 size;
    void main(){vec3 c=texture(a,uv).rgb+texture(b,uv).rgb*.30+texture(d,uv).rgb*.42;
      c*=.92; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2));
      vec2 q=uv-.5; c*=1.-.5*dot(q,q);
      o=vec4(c+(fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5)-.5)/255.,1);}`;
  // The first visit takes the graphics card some seconds, so all four are started at once and the page carries on meanwhile.
  const soon = gl.getExtension("KHR_parallel_shader_compile"), wait = ms => new Promise(r => setTimeout(r, ms));
  function program(vs, fs) {
    const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([kind, text]) => { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.linkProgram(p); const at = {}; return { p, parts, u: n => at[n] ??= gl.getUniformLocation(p, n) };
  }
  let scene, dots, blur, last_;
  try {
    const all = [scene, dots, blur, last_] = [program(FULL, SCENE), program(DOTS, DOTF), program(FULL, BLUR), program(FULL, LAST)]; await wait(60);
    while (soon && !gl.isContextLost() && !all.every(x => gl.getProgramParameter(x.p, soon.COMPLETION_STATUS_KHR))) await wait(40);
    for (const x of all) if (!gl.getProgramParameter(x.p, gl.LINK_STATUS)) throw Error(x.parts.map(s => gl.getShaderInfoLog(s)).join("") || gl.getProgramInfoLog(x.p));
  }
  catch (e) { console.error(e); return sorry("The black hole could not start on this graphics driver."); }

  // ---- places to draw into
  const target = () => ({ tex: gl.createTexture(), fb: gl.createFramebuffer(), w: 0, h: 0 });
  const main = target(), b1 = target(), b2 = target(), b3 = target(), b4 = target();
  function size(t, w, h) {
    w = Math.max(2, w | 0); h = Math.max(2, h | 0); if (t.w === w && t.h === h) return; t.w = w; t.h = h;
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    if (deep) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  }

  // ---- the camera
  const cam = { a: .6, up: .14, far: 40, da: 0, dup: 0, want: 40, mid: [0, 0] }, OPEN = .52; // mid: where the hole sits on screen, -1 to 1
  let eye = [0, 0, 0], right = [1, 0, 0], above = [0, 1, 0], ahead = [0, 0, 1];
  const mul = (a, k) => a.map(x => x * k), dotp = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => mul(a, 1 / Math.hypot(...a));
  function aim() {
    const cu = Math.cos(cam.up); eye = [cam.far * cu * Math.cos(cam.a), cam.far * Math.sin(cam.up), cam.far * cu * Math.sin(cam.a)];
    ahead = unit(mul(eye, -1)); right = unit(cross(ahead, [0, 1, 0])); above = cross(right, ahead);
  }

  // ---- where bent light arrives: follow a fan of rays once, then look every particle up in it
  const RAYS = 420, TURNS = 200, seen = new Float32Array(RAYS * TURNS), angle = new Float32Array(RAYS); let seenFrom = 0, falling = false;
  function lens(far) {
    if (Math.abs(far - seenFrom) < (falling ? .12 : .02) * far) return; seenFrom = far;
    const edge = Math.asin(Math.min(1, 2.598 * Math.sqrt(1 - 1 / far) / far)), list = [];
    for (let i = 0; i < 200; i++) list.push(.0005 + 1.25 * i / 199);
    for (let i = 0; i < RAYS - 200; i++) list.push(edge * (1 + (i < 40 ? -.05 * (1 - i / 40) : 1.3 * Math.pow((i - 40) / (RAYS - 240), 3))));
    list.sort((a, b) => a - b); angle.set(list); seen.fill(1e9);
    for (let k = 0; k < RAYS; k++) {
      let x = far, y = 0, vx = -Math.cos(angle[k]), vy = Math.sin(angle[k]), turned = 0, r = far, next = 1; const h2 = (x * vy - y * vx) ** 2; seen[k * TURNS] = 0;
      for (let i = 0; i < 1600 && next < TURNS; i++) {
        const dt = Math.max(.012, .035 * r), k1 = -1.5 * h2 / r ** 5, hx = vx + x * k1 * dt / 2, hy = vy + y * k1 * dt / 2, nx = x + hx * dt, ny = y + hy * dt, nr = Math.hypot(nx, ny), k2 = -1.5 * h2 / nr ** 5;
        vx = hx + nx * k2 * dt / 2; vy = hy + ny * k2 * dt / 2; const d = Math.atan2(x * ny - y * nx, x * nx + y * ny), to = turned + d;
        while (next < TURNS && next * 2 * Math.PI / (TURNS - 1) <= to) { const f = (next * 2 * Math.PI / (TURNS - 1) - turned) / d; seen[k * TURNS + next++] = r + (nr - r) * f; }
        x = nx; y = ny; r = nr; turned = to; if (r < 1) { while (next < TURNS) seen[k * TURNS + next++] = 0; break; } if (r > 90 && i > 60) break;
      }
    }
  }
  function column(j, r) { let lo = 0, hi = RAYS - 1; if (seen[hi * TURNS + j] < r) return -1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (seen[m * TURNS + j] < r) lo = m; else hi = m; } const a = seen[lo * TURNS + j], b = seen[hi * TURNS + j], f = b > 1e8 ? 0 : (r - a) / (b - a || 1); return angle[lo] + (angle[hi] - angle[lo]) * f; }
  function arrives(r, turn) { const j = turn / (2 * Math.PI) * (TURNS - 1), i = Math.min(TURNS - 2, j | 0); if (i < 1) return column(1, r) * j; const a = column(i, r), b = column(i + 1, r); return a < 0 || b < 0 ? -1 : a + (b - a) * (j - i); }

  // ---- particles
  const MANY = innerWidth < 700 ? 4500 : 9000, P = new Float32Array(MANY * 8), out = new Float32Array(MANY * 2 * 5); let eaten = 0, spare = 0; // x y z vx vy vz heat alive
  const bell = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
  function put(i, x, y, z, vx, vy, vz, k) { P.set([x, y, z, vx, vy, vz, k, 1], i * 8); }
  function drift(i, r = 9 + 9 * Math.random()) { // a wisp on its way in, circling with the disk
    const a = Math.random() * 2 * Math.PI, tilt = bell() * .16, v = Math.sqrt(.5 / (r - 1.5)) * (.93 + .07 * Math.random()), c = Math.cos(a), s = Math.sin(a), b = Math.random() * 6.283;
    put(i, r * c, r * tilt * Math.sin(a + b), r * s, -v * s, v * tilt * Math.cos(a + b), v * c, 2600 + 2600 * Math.random());
  }
  for (let i = 0; i < MANY; i++) drift(i, 3.2 + 15 * Math.random());
  function star() { // comes from beside the camera, slightly off centre, and is pulled into a thread
    const side = Math.random() < .5 ? 1 : -1, from = [0, 1, 2].map(k => right[k] * side * 13 + above[k] * (3 + 3 * Math.random()) - ahead[k] * 3), to = unit(mul(from, -1)), off = unit(cross(to, [.2 * bell(), 1, .2 * bell()]));
    const v = [0, 1, 2].map(k => to[k] * .20 + off[k] * .105), n = Math.min(2600, MANY / 3 | 0);
    for (let j = 0; j < n; j++) { const i = spare = (spare + 1) % MANY; put(i, ...from.map(x => x + bell() * .75), ...v.map(x => x + bell() * .012), 7500 + 5000 * Math.random()); }
  }
  function burst(px, py, kelvin) { // whatever is dropped at this point of the screen becomes a stream of hot dust
    const wide = innerWidth / innerHeight, sx = (px / innerWidth * 2 - 1 - cam.mid[0]) * wide * OPEN * cam.far, sy = (1 - py / innerHeight * 2 - cam.mid[1]) * OPEN * cam.far;
    const at = [0, 1, 2].map(k => right[k] * sx + above[k] * sy), r = Math.max(3.4, Math.hypot(...at)), from = mul(unit(at), r), spin = unit(cross([.15, 1, .1], from)), v = Math.sqrt(.5 / (r - 1.4)) * .8;
    for (let j = 0; j < MANY / 9; j++) { const i = spare = (spare + 1) % MANY, w = v * (1 + .22 * bell()); put(i, ...from.map(x => x + bell() * .5), ...spin.map(x => x * w + bell() * .02), kelvin * (.8 + .5 * Math.random())); }
  }
  function fall(dt) {
    for (let i = 0; i < MANY; i++) {
      const o = i * 8; let x = P[o], y = P[o + 1], z = P[o + 2], vx = P[o + 3], vy = P[o + 4], vz = P[o + 5], left = dt;
      while (left > 1e-6) {
        const r2 = x * x + y * y + z * z, r = Math.sqrt(r2), s = Math.min(left, .02 * r * r), hx = y * vz - z * vy, hy = z * vx - x * vz, hz = x * vy - y * vx, pull = -.5 / (r2 * r) * (1 + 3 * (hx * hx + hy * hy + hz * hz) / r2); // exact free fall
        const rub = 1 - s * .0032 * (1 + 14 / r2), sink = 1 - s * .02 * Math.exp(-Math.abs(y) * .5) * (r < 14 ? 1 : 0); // gas settles into the disk
        vx = (vx + x * pull * s) * rub; vy = (vy + y * pull * s) * rub * sink; vz = (vz + z * pull * s) * rub; x += vx * s; y += vy * s; z += vz * s; left -= s;
        const now = x * x + y * y + z * z; if (now < 1.04) { eaten++; drift(i); left = -1; } else if (now > 2500) { drift(i); left = -1; }
      }
      if (left > -1) { P[o] = x; P[o + 1] = y; P[o + 2] = z; P[o + 3] = vx; P[o + 4] = vy; P[o + 5] = vz; }
    }
  }
  function project(wide) {
    const e = unit(eye); let n = 0;
    for (let i = 0; i < MANY; i++) {
      const o = i * 8, x = P[o], y = P[o + 1], z = P[o + 2], vx = P[o + 3], vy = P[o + 4], vz = P[o + 5], r = Math.sqrt(x * x + y * y + z * z), along = x * e[0] + y * e[1] + z * e[2];
      let sx = x - e[0] * along, sy = y - e[1] * along, sz = z - e[2] * along; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
      const turn = Math.atan2(sl, along), low = Math.sqrt(Math.max(0, 1 - 1 / r)), v2 = Math.min(.92, (vx * vx + vy * vy + vz * vz) / (1 + vx * vx + vy * vy + vz * vz)), g0 = Math.sqrt(1 - v2);
      for (let way = 0; way < 2; way++) {
        const th = arrives(r, way ? 2 * Math.PI - turn : turn); if (th < 0 || th > 1.2) continue; const s = Math.sin(th) * (way ? -1 : 1), c = Math.cos(th);
        const dx = -e[0] * c + sx * s, dy = -e[1] * c + sy * s, dz = -e[2] * c + sz * s, f = dx * ahead[0] + dy * ahead[1] + dz * ahead[2]; if (f < .1) continue;
        const X = (dx * right[0] + dy * right[1] + dz * right[2]) / f / OPEN / wide + cam.mid[0], Y = (dx * above[0] + dy * above[1] + dz * above[2]) / f / OPEN + cam.mid[1]; if (X < -1.1 || X > 1.1 || Y < -1.1 || Y > 1.1) continue;
        const toward = -(vx * dx + vy * dy + vz * dz) * g0, shift = Math.min(2.4, low * g0 / Math.max(.3, 1 - toward)), hot = P[o + 6] * Math.pow(Math.max(1, 7 / r), .45), q = n++ * 5; // hotter as it falls, then dimmed and reddened
        out[q] = X; out[q + 1] = Y; out[q + 2] = hot * shift; out[q + 3] = .85 * shift ** 3 * (way ? .35 : 1) * Math.min(1.6, hot / 5200); out[q + 4] = Math.min(1.7, .75 + 5 / cam.far);
      }
    }
    return n;
  }
  const vao = gl.createVertexArray(), empty = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, out.byteLength, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);

  // ---- a frame
  let fine = .8, cap = 1, slow = 0, count = 0, t = 40, idle = 0;
  function pass(prog, to, set) { gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.fb : null); gl.viewport(0, 0, to ? to.w : canvas.width, to ? to.h : canvas.height); gl.useProgram(prog.p); set(prog.u); gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  const use = (slot, tex) => { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, tex); };
  function render() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * dpr), h = Math.round(innerHeight * dpr); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    aim(); lens(cam.far); const rw = w * fine, rh = h * fine; size(main, rw, rh); size(b1, rw / 4, rh / 4); size(b2, rw / 4, rh / 4); size(b3, rw / 12, rh / 12); size(b4, rw / 12, rh / 12);
    gl.disable(gl.BLEND);
    pass(scene, main, u => { gl.uniform2f(u("size"), main.w, main.h); gl.uniform3fv(u("eye"), eye); gl.uniformMatrix3fv(u("look"), false, [...right, ...above, ...ahead]); gl.uniform1f(u("t"), t); gl.uniform1f(u("open"), OPEN); gl.uniform2f(u("mid"), ...cam.mid); });
    const n = project(main.w / main.h); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, out, 0, n * 5);
    gl.useProgram(dots.p); gl.uniform1f(dots.u("dot_"), Math.max(2, main.h / 330)); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.drawArrays(gl.POINTS, 0, n); gl.disable(gl.BLEND);
    const soften = (from, a, b, cut) => { for (const [src, to, x, y, k] of [[from, a, 1.2 / a.w, 0, cut], [a, b, 0, 1.2 / a.h, 0]]) pass(blur, to, u => { use(0, src.tex); gl.uniform1i(u("a"), 0); gl.uniform2f(u("way"), x, y); gl.uniform1f(u("cut"), k); }); };
    soften(main, b1, b2, .5); soften(b2, b3, b4, 0);
    pass(last_, null, u => { use(0, main.tex); use(1, b2.tex); use(2, b4.tex); gl.uniform1i(u("a"), 0); gl.uniform1i(u("b"), 1); gl.uniform1i(u("d"), 2); });
  }
  function step(dt) {
    t += dt * 5; fall(dt * 5); idle += dt;
    cam.a += cam.da * dt + (calm || idle < 2 ? 0 : .03 * dt); cam.up = Math.max(-1.45, Math.min(1.45, cam.up + cam.dup * dt)); cam.da *= Math.exp(-4 * dt); cam.dup *= Math.exp(-4 * dt); cam.far += (cam.want - cam.far) * (1 - Math.exp(-6 * dt));
  }
  function pace(gone) { // draw finer or coarser, whichever keeps it smooth
    if (gone > 1000) return; slow += gone; if (++count < 30 && slow < 350) return; const each = slow / count; slow = count = 0; // a slow machine is noticed within a third of a second
    if (each > 25) { fine = Math.max(.5, fine * Math.max(.6, Math.min(.85, Math.sqrt(18 / each)))); if (performance.now() > 5000) cap = fine; } // once settled, do not climb back to what was too slow
    else if (each < 19) fine = Math.min(cap, fine * 1.12);
    tally.textContent = eaten ? `${eaten.toLocaleString("en")} particles swallowed` : "";
  }
  canvas.addEventListener("webglcontextlost", () => { window.hole = null; sorry("The graphics card let go of the black hole. Refresh to bring it back."); });
  window.hole = {
    cam, step, render, pace, star, burst,
    turn(dx, dy) { cam.a += dx * .005; cam.up = Math.max(-1.45, Math.min(1.45, cam.up + dy * .005)); cam.da = dx * .12; cam.dup = dy * .12; idle = 0; },
    push(da, dup) { cam.da = da; cam.dup = dup; idle = 0; },
    near(f) { cam.want = Math.max(26, Math.min(60, cam.want * f)); idle = 0; },
    where() { return [(cam.mid[0] + 1) / 2 * innerWidth, (1 - cam.mid[1]) / 2 * innerHeight, 2.598 / (cam.far * OPEN) * innerHeight / 2]; }, // centre and shadow, in pixels
    place(x, y, z) { // where a thing at this point is seen, with its light bent on the way. Gives pixels, how near it is, or null if it is behind us
      const e = unit(eye), r = Math.hypot(x, y, z), along = x * e[0] + y * e[1] + z * e[2]; let sx = x - e[0] * along, sy = y - e[1] * along, sz = z - e[2] * along; const sl = Math.hypot(sx, sy, sz) || 1; sx /= sl; sy /= sl; sz /= sl;
      const flat = Math.atan2(sl, cam.far - along), bent = along < 0 ? arrives(r, Math.atan2(sl, along)) : -1, k = Math.min(1, -along / 14), th = bent < 0 ? flat : flat + (bent - flat) * k * k * (3 - 2 * k), s = Math.sin(th), c = Math.cos(th); // bending only shows for what is behind the hole, and comes in smoothly
      const dx = -e[0] * c + sx * s, dy = -e[1] * c + sy * s, dz = -e[2] * c + sz * s, f = dx * ahead[0] + dy * ahead[1] + dz * ahead[2]; if (f < .1) return null;
      const X = (dx * right[0] + dy * right[1] + dz * right[2]) / f / OPEN / (innerWidth / innerHeight) + cam.mid[0], Y = (dx * above[0] + dy * above[1] + dz * above[2]) / f / OPEN + cam.mid[1];
      return [(X + 1) / 2 * innerWidth, (1 - Y) / 2 * innerHeight, cam.far / Math.hypot(cam.far - along, sl)];
    },
    set falling(x) { falling = x; }, set fine(x) { fine = x; }, get fine() { return fine; },
  };
})();
