/* fx.js — atmosphere: rain on the glass, rain outside, lightning + thunder, synthesized ambient audio, cursor ether.
   setupFX({THREE, scene, camera, LK, WX0, WX1, WY0, WY1, WCX, BZ, small, reduce, renderer?, canvas?})
   -> {update(t,dt), flash(), audio:{toggle(), enabled, ui(name)}}
   Call after setupLook. Pass renderer if you can (else it is captured on the first frame). */
export function setupFX(ctx) {
  const {THREE, scene, camera, LK, WX0, WX1, WY0, WY1, WCX, BZ, small = false, reduce = false} = ctx;
  let renderer = ctx.renderer || null;
  const WR = (WX1 - WX0) / 2, ARCH = .78, WTOP = WY1 + ARCH;
  const rand = (a, b) => a + Math.random() * (b - a);
  const own = [];   // our meshes, hidden while capturing the city texture

  /* ---------------- city capture (small HDR snapshot of the view, mipmapped = free blur) ---------------- */
  const cityRT = new THREE.WebGLRenderTarget(small ? 256 : 384, small ? 192 : 288, {
    type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true});
  const capCam = new THREE.PerspectiveCamera(56, 256 / 192, 2.62, 400);
  capCam.position.set(WCX, 1.9, -.2); capCam.lookAt(WCX, 1.9, -10); capCam.updateMatrixWorld(); capCam.updateProjectionMatrix();
  const capVP = new THREE.Matrix4().multiplyMatrices(capCam.projectionMatrix, capCam.matrixWorldInverse);
  let captures = 0, nextCap = 0;
  function capture() {
    if (!renderer) return;
    const vis = own.map(o => o.visible); own.forEach(o => o.visible = false);
    const prevT = renderer.getRenderTarget(), prevAuto = renderer.autoClear;
    renderer.autoClear = true; renderer.setRenderTarget(cityRT); renderer.clear(); renderer.render(scene, capCam);
    renderer.setRenderTarget(prevT); renderer.autoClear = prevAuto;
    own.forEach((o, i) => o.visible = vis[i]); captures++;
  }

  /* ---------------- rain on the glass ----------------
     Three cheap layers, all in world metres on the outside face of the pane:
       beads  - a baked tile of small resting droplets (lens offset + coverage + phase), sampled twice;
                each bead fades in as rain lands, sits, then vanishes (merged / wiped by a runner)
       runners- a few larger drops per column that slide down in stick-slip steps, wobble a little,
                and leave a wet, clear streak with a broken trail of tiny beads that dries up behind them
       mist   - a very faint film over the glass that the runners wipe clean
     Each drop is a tiny lens: it shows the room-facing view flipped and shrunk (sampled from a small
     snapshot of the city), with a dark total-internal-reflection rim and one hard glint. One texture
     fetch per bead layer and closed-form normals, so it costs a fraction of the old shader. */
  const beadTex = (() => {
    const N = 512, n2 = N * N, off = new Float32Array(n2 * 2), cov = new Float32Array(n2), ph = new Float32Array(n2);
    let sd = 1234567; const r01 = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    for (let b = 0; b < 140; b++) {
      const u = r01(), r = 3 + 11 * Math.pow(u, 2.5), cx = r01() * N, cy = r01() * N, p = r01();
      const ey = 1 + .22 * (r / 14);                        // big beads sag a little under gravity
      const R = Math.ceil(r * ey + 2);
      for (let yy = -R; yy <= R; yy++) for (let xx = -R; xx <= R; xx++) {
        const px = Math.floor(cx) + xx, py = Math.floor(cy) + yy;
        let dx = (px + .5 - cx) / r, dy = (py + .5 - cy) / (r * ey);
        dy *= dy < 0 ? 1.12 : .94;                           // fuller at the bottom (texture y is up)
        const d = Math.hypot(dx, dy), a = Math.min(1, Math.max(0, (1 - d) * r + .5));
        if (a <= 0) continue;
        const i = ((py % N + N) % N) * N + ((px % N + N) % N);  // wrap: the tile is seamless
        if (a > cov[i] || (a === cov[i] && d < Math.hypot(off[i * 2], off[i * 2 + 1]))) {cov[i] = a; off[i * 2] = dx; off[i * 2 + 1] = dy; ph[i] = p;}
      }
    }
    const data = new Uint8Array(n2 * 4);
    for (let i = 0; i < n2; i++) {
      const k = Math.min(1, 1 / Math.max(1e-3, Math.hypot(off[i * 2], off[i * 2 + 1])));   // keep the edge AA pixel on the unit disc
      data[i * 4] = Math.round((off[i * 2] * Math.min(1, k) * .5 + .5) * 255);
      data[i * 4 + 1] = Math.round((off[i * 2 + 1] * Math.min(1, k) * .5 + .5) * 255);
      data[i * 4 + 2] = Math.round(cov[i] * 255); data[i * 4 + 3] = Math.round(ph[i] * 255);
    }
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  })();
  const gs = new THREE.Shape(); gs.moveTo(WX0, WY0); gs.lineTo(WX1, WY0); gs.lineTo(WX1, WY1); gs.absellipse(WCX, WY1, WR, ARCH, 0, Math.PI, false);
  const rainU = {time: {value: 0}, flash: {value: 0}, city: {value: cityRT.texture}, capVP: {value: capVP}, hasCity: {value: 0},
    beads: {value: beadTex}, amount: {value: 1}, mist: {value: .07}, glint: {value: new THREE.Color('#b9c6ff')},
    yTop: {value: WTOP}, yBot: {value: WY0}};
  const rainM = new THREE.ShaderMaterial({
    uniforms: rainU, transparent: true, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: /* glsl */`
      precision highp float;
      uniform float time, flash, hasCity, amount, mist, yTop, yBot; uniform sampler2D city, beads; uniform mat4 capVP; uniform vec3 glint;
      varying vec3 vP;
      vec3 H3(float p){ vec3 p3=fract(vec3(p)*vec3(.1031,.11369,.13787)); p3+=dot(p3,p3.yzx+19.19);
        return fract(vec3((p3.x+p3.y)*p3.z,(p3.x+p3.z)*p3.y,(p3.y+p3.z)*p3.x)); }
      // resting beads from the baked tile: xy = lens offset, z = coverage
      vec3 Beads(vec2 uv, float t, float rate, float keep){
        vec4 b=texture2D(beads,uv); float age=fract(t*rate+b.a*3.7);
        float on=smoothstep(0.,.025,age)*(1.-smoothstep(keep-.02,keep,age));
        return vec3(b.xy*2.-1., b.z*on);
      }
      // one column of runners. p in metres. returns xy = lens offset, z = coverage, w = wet streak (wipes beads + mist)
      vec4 Runner(vec2 p, float t, float cw, float seed, float pw){
        float col=floor(p.x/cw); vec3 n=H3(col*17.31+seed);
        float tau=t*(.055+.05*n.y)+n.x*9.; float k=floor(tau), f=fract(tau);
        vec3 m=H3(col*7.13+k*31.7+seed*3.1);
        if(m.z<.3) return vec4(0.);                                   // most columns are dry this cycle
        float top=yTop-.05-m.x*.9*(yTop-yBot), fall=(top-yBot+.1)*(.55+.45*m.y);
        float s=f*7., g=mix(f,(floor(s)+smoothstep(.45,1.,fract(s)))/7.,.8);   // stick ... slip ... stick
        float yd=top-g*fall;
        float x0=(col+.5)*cw+(m.y-.5)*cw*.45;
        #define PATH(y) (x0+sin((y)*7.+m.x*6.)*.006+sin((y)*19.+m.z*9.)*.0025)
        float r=.0068+.0052*m.x, life=smoothstep(0.,.03,f)*(1.-smoothstep(.9,1.,f));
        // the runner: a slightly pear-shaped lens, tail up
        vec2 q=p-vec2(PATH(yd),yd); q.y*= q.y>0. ? .62 : 1.08; float d=length(q)/r;
        float aa=pw/r*.75+1e-4; float c=(1.-smoothstep(1.-aa,1.+aa,d))*life;
        vec2 o=q/r;
        // trail above it: a thin wet streak plus a broken line of tiny beads, drying as it ages
        float up=p.y-yd, L=min(.5,top-yd);
        float wet=0.;
        if(up>0. && up<L){
          float age=up/L, px=PATH(p.y), w=r*(.55-.3*age);
          wet=(1.-smoothstep(w*.5,w,abs(p.x-px)))*(1.-age)*life;
          float sp=.017, cell=floor(p.y/sp); vec3 h=H3(cell*3.7+col*91.1+k*13.3+seed);
          float yc=(cell+.25+.5*h.y)*sp;
          if(h.x>.22 && yc>yd+r*1.2){
            float rr=r*(.16+.28*h.z)*(1.-.5*age);
            vec2 q2=p-vec2(PATH(yc)+(h.x-.65)*w*.9,yc); float d2=length(q2)/rr;
            float a2=pw/rr*.75+1e-4; float c2=(1.-smoothstep(1.-a2,1.+a2,d2))*(1.-smoothstep(.55,1.,age))*life;
            if(c2>c){c=c2;o=q2/rr;}
          }
        }
        // the streak itself is a very flat lens: a faint bright line that bends the view a little
        if(wet*.32>c){ float px=PATH(p.y); o=vec2((p.x-px)/(r*.5),0.)*.45; c=wet*.32; }
        return vec4(o,c,wet);
      }
      void main(){
        vec2 p=vP.xy; float t=time; float pw=length(fwidth(p));   // pixel footprint in metres (derivatives taken outside any branch)
        vec4 r1=Runner(p,t,.115,1.,pw), r2=Runner(p+vec2(.047,0.),t*.9,.165,7.,pw);
        vec4 rr= r1.z>=r2.z ? r1 : r2; float wet=max(r1.w,r2.w);
        vec3 b1=Beads(p*vec2(1.8,1.75),t,.021,.55), b2=Beads(p*vec2(3.1,3.)+.37,t+11.,.034,.25);
        vec3 bb= b1.z>=b2.z ? b1 : b2; bb.z*=(1.-wet)*.8;
        float run=step(bb.z,rr.z); vec2 o=run>.5 ? rr.xy : bb.xy; float c=max(rr.z,bb.z)*amount;
        float l2=min(dot(o,o),1.);
        vec3 N=vec3(o*.85,sqrt(1.-l2*.72));
        // what the glass looks onto
        vec4 cp=capVP*vec4(vP,1.); vec2 cuv=cp.xy/cp.w*.5+.5;
        vec3 refr=textureLod(city,cuv-o*vec2(.16,.22),1.).rgb, back=textureLod(city,cuv,3.5).rgb;
        refr=mix(vec3(.05,.045,.08),refr*1.4,hasCity); back=mix(vec3(.04,.035,.06),back*1.4,hasCity);   // snapshot is pre-exposure: lift it to match the graded frame
        float rim=smoothstep(.55,1.,sqrt(l2));
        vec3 col=refr*(1.12-rim*.45)+back*.25;
        float spec=exp2(70.*log2(clamp(dot(normalize(N),vec3(-.3986,.6178,.6776)),1e-3,1.)))*c;
        col*=1.+.35*run; col+=glint*spec*(2.2+1.3*run);
        // faint film on the glass, wiped where runners have been
        float film=mist*(1.-wet)*amount*(.7+.3*sin(p.y*1.7+p.x*.9)*sin(p.x*3.1-p.y*.6));
        vec3 fc=back*1.1+vec3(.012,.012,.02);
        col+=vec3(.75,.8,1.)*flash*(c*.3+spec*2.+film*1.5);
        float alpha=max(c*.94,film);
        vec3 outc=mix(fc,col,c*.94/max(alpha,1e-3));
        gl_FragColor=vec4(outc+glint*wet*.15,alpha+wet*.08);
      }`
  });
  const rainGlass = new THREE.Mesh(new THREE.ShapeGeometry(gs, 40), rainM);
  rainGlass.position.z = BZ - .2;   // outside face of the pane, behind the mullions
  rainGlass.renderOrder = -1;
  rainGlass.onBeforeRender = r => {if (!renderer) renderer = r;};
  scene.add(rainGlass); own.push(rainGlass);

  /* ---------------- rain streaks outside (one LineSegments, animated in the vertex shader) ---------------- */
  const RN = small ? 700 : 1600;
  const rp = new Float32Array(RN * 2 * 3), rs = new Float32Array(RN * 2 * 4);
  for (let i = 0; i < RN; i++) {
    const z = -rand(3, 15), spread = 1.2 + Math.abs(z) * .55, x = WCX + rand(-spread, spread), ph = Math.random(), len = rand(.18, .4), sp = rand(.75, 1.25);
    for (let k = 0; k < 2; k++) {const j = i * 2 + k; rp.set([x, 0, z], j * 3); rs.set([ph, len, k, sp], j * 4);}
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rg.setAttribute('seed', new THREE.BufferAttribute(rs, 4));
  rg.boundingSphere = new THREE.Sphere(new THREE.Vector3(WCX, 2, -9), 14);
  const streakU = {time: {value: 0}, flash: {value: 0}, amount: {value: 1}};
  const streaks = new THREE.LineSegments(rg, new THREE.ShaderMaterial({
    uniforms: streakU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    vertexShader: `attribute vec4 seed; uniform float time; varying float vA; varying float vZ;
      void main(){ vec3 p=position; float sp=7.5*seed.w; float H=11.;
        float y=-2.+mod(seed.x*H-time*sp,H); p.y=y+seed.z*seed.y*seed.w; p.x+=seed.z*seed.y*.12;
        vA=seed.z; vZ=-p.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `uniform float flash, amount; varying float vA; varying float vZ;
      void main(){ float a=(.04+.2*vA)*smoothstep(15.,4.,vZ)*amount; gl_FragColor=vec4(vec3(.75,.75,.9)*(1.+flash*5.),a); }`
  }));
  streaks.frustumCulled = true; scene.add(streaks); own.push(streaks);

  /* ---------------- lightning ---------------- */
  const cloudTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    for (let i = 0; i < 26; i++) {const px = rand(40, 216), py = rand(60, 200), r = rand(30, 90);
      const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(255,255,255,${rand(.08, .22)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);}
    const g = x.createRadialGradient(128, 140, 0, 128, 140, 128); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    x.globalCompositeOperation = 'destination-out'; x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const skyFlash = new THREE.Mesh(new THREE.PlaneGeometry(170, 110), new THREE.MeshBasicMaterial({
    map: cloudTex, color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false}));
  skyFlash.position.set(0, 30, -138); skyFlash.visible = false; scene.add(skyFlash); own.push(skyFlash);

  const boltM = new THREE.MeshBasicMaterial({color: new THREE.Color(5, 5.6, 8), side: THREE.DoubleSide, fog: false, toneMapped: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending});
  const bolt = new THREE.Mesh(new THREE.BufferGeometry(), boltM); bolt.visible = false; bolt.frustumCulled = false; scene.add(bolt); own.push(bolt);
  function buildBolt(x0, z) {
    const pos = [];
    const ribbon = (pts, w) => {for (let i = 0; i < pts.length - 1; i++) {const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      const dx = bx - ax, dy = by - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w, w2 = w * .7;
      const nx2 = -dy / l * w2, ny2 = dx / l * w2;
      pos.push(ax - nx, ay - ny, z, ax + nx, ay + ny, z, bx + nx2, by + ny2, z, ax - nx, ay - ny, z, bx + nx2, by + ny2, z, bx - nx2, by - ny2, z);}};
    const jag = (ax, ay, bx, by, n, amp) => {let pts = [[ax, ay], [bx, by]];
      for (let k = 0; k < n; k++) {const q = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) {const [a1, a2] = pts[i], [b1, b2] = pts[i + 1];
        q.push([(a1 + b1) / 2 + rand(-amp, amp), (a2 + b2) / 2 + rand(-amp * .3, amp * .3)], pts[i + 1]);} pts = q; amp *= .55;}
      return pts;};
    const main = jag(x0, 62, x0 + rand(-14, 14), rand(-2, 4), 6, 9);
    ribbon(main, .42);
    for (let b = 0; b < 3; b++) {const s = main[(Math.random() * main.length * .7) | 0];
      ribbon(jag(s[0], s[1], s[0] + rand(-16, 16), s[1] - rand(8, 22), 4, 4), .16);}
    bolt.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bolt.geometry = g;
  }
  const fogBase = scene.fog ? scene.fog.color.clone() : null, bgBase = scene.background && scene.background.isColor ? scene.background.clone() : null;
  const fogHi = new THREE.Color('#8f86c8'), bgHi = new THREE.Color('#3a3466');
  const moonL = LK && LK.lights && LK.lights.moon, skyL = LK && LK.lights && LK.lights.sky, hemiL = LK && LK.lights && LK.lights.hemi;
  const P = LK && LK.params || {};
  let fStart = -99, pend = false, fSoft = false, nextAuto = rand(12, 25), now = 0, fEnv = 0;
  // strobe envelope: main hit, dip, re-strike, long decay
  const strobe = a => a < 0 ? 0 : a < .06 ? 1 : a < .11 ? .25 : a < .2 ? .9 : a < .26 ? .35 : a < .34 ? .7 : Math.exp(-(a - .34) * 5) * .7;
  const soft = a => a < 0 ? 0 : Math.sin(Math.min(1, a / 1.6) * Math.PI) * .25;
  function flash() {
    if (now - fStart < .5 || pend) return;
    pend = true; fSoft = !!reduce;
    if (!fSoft) {const x0 = rand(-28, 30); buildBolt(x0, -125); skyFlash.position.x = x0 * .9;}
    audio._thunder(rand(1.2, 3.6), rand(.7, 1));
  }

  /* ---------------- cursor ether ---------------- */
  let ether = null;
  if (!reduce && !small && !matchMedia('(pointer:coarse)').matches) {
    const EN = 48, ep = new Float32Array(EN * 3), ea = new Float32Array(EN), vel = new Float32Array(EN * 3), life = new Float32Array(EN);
    const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.BufferAttribute(ep, 3)); eg.setAttribute('life', new THREE.BufferAttribute(ea, 1));
    const pts = new THREE.Points(eg, new THREE.ShaderMaterial({
      uniforms: {px: {value: 1}}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: `attribute float life; uniform float px; varying float vL; void main(){ vL=life; vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_PointSize=px*.012*(.6+life)/-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying float vL; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.0,d); a*=a;
        vec3 c=mix(vec3(1.6,1.,.45),vec3(.5,1.7,1.2),step(.82,fract(vL*13.7)));
        gl_FragColor=vec4(c*a*sin(vL*3.14159),a*sin(vL*3.14159)); }`
    }));
    pts.frustumCulled = false; scene.add(pts); own.push(pts);
    const ndc = new THREE.Vector2(9, 9), ray = new THREE.Raycaster(), tgt = new THREE.Vector3(); let active = 0, spawnI = 0;
    addEventListener('pointermove', e => {if (e.pointerType !== 'mouse') return; const el = ctx.canvas || document.querySelector('canvas');
      const r = el ? el.getBoundingClientRect() : {left: 0, top: 0, width: innerWidth, height: innerHeight};
      ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); active = 1;}, {passive: true});
    addEventListener('pointerout', e => {if (!e.relatedTarget) active = 0;});
    ether = (dt) => {
      pts.material.uniforms.px.value = (renderer ? renderer.domElement.height : 900) * .5 / Math.tan(camera.fov * Math.PI / 360);
      if (active) {ray.setFromCamera(ndc, camera); tgt.copy(ray.ray.origin).addScaledVector(ray.ray.direction, 1.1);
        if (Math.random() < dt * 14) {const i = spawnI++ % EN; ep[i * 3] = tgt.x + rand(-.12, .12); ep[i * 3 + 1] = tgt.y + rand(-.12, .12); ep[i * 3 + 2] = tgt.z + rand(-.12, .12);
          vel[i * 3] = rand(-.03, .03); vel[i * 3 + 1] = rand(.01, .05); vel[i * 3 + 2] = rand(-.03, .03); life[i] = 1e-3 + Math.random() * .001;}}
      for (let i = 0; i < EN; i++) {if (life[i] <= 0) {ea[i] = 0; continue;} life[i] += dt / 2.6; if (life[i] >= 1) life[i] = 0;
        ep[i * 3] += vel[i * 3] * dt + Math.sin(now * 1.3 + i) * .002; ep[i * 3 + 1] += vel[i * 3 + 1] * dt; ep[i * 3 + 2] += vel[i * 3 + 2] * dt; ea[i] = life[i];}
      eg.attributes.position.needsUpdate = true; eg.attributes.life.needsUpdate = true;
    };
  }

  /* ---------------- audio (all synthesized, off by default) ---------------- */
  const audio = (() => {
    let ac = null, master = null, on = false, noise = null, brown = null, sfx = null, tickAt = 0, suspendT = 0;
    const mkNoise = (sec, brownish) => {const n = ac.sampleRate * sec, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let l = 0;
      for (let i = 0; i < n; i++) {const w = Math.random() * 2 - 1; if (brownish) {l = (l + .02 * w) / 1.02; d[i] = l * 3.5;} else d[i] = w;} return b;};
    const src = (buf, loop = true) => {const s = ac.createBufferSource(); s.buffer = buf; s.loop = loop; return s;};
    const filt = (type, f, q = .7) => {const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b;};
    const gain = v => {const g = ac.createGain(); g.gain.value = v; return g;};
    const chain = (...n) => {for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1];};
    function init() {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      ac = new AC(); master = gain(0); master.connect(ac.destination);
      sfx = gain(1); sfx.connect(master);
      noise = mkNoise(3, false); brown = mkNoise(4, true);
      // rain bed: two filtered noise layers + slow swell
      const r1 = src(noise), r1g = gain(.16); chain(r1, filt('highpass', 400), filt('lowpass', 2600), r1g, master);
      const r2 = src(noise), r2g = gain(.05); r2.playbackRate.value = .73; chain(r2, filt('highpass', 4500), r2g, master);
      const lfo = ac.createOscillator(), lg = gain(.05); lfo.frequency.value = .07; chain(lfo, lg, r1g.gain);
      // room tone + mains hum
      const rt = src(brown), rtg = gain(.12); chain(rt, filt('lowpass', 160), rtg, master);
      const hum = ac.createOscillator(), hum2 = ac.createOscillator(), hg = gain(.006); hum.frequency.value = 50; hum2.frequency.value = 100.3; hum2.type = 'triangle';
      hum.connect(hg); hum2.connect(hg); hg.connect(master);
      // distant city drone
      const dg = gain(.018), df = filt('lowpass', 220, 2); chain(df, dg, master);
      [55, 55.4, 82.6].forEach(f => {const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(df); o.start();});
      const dl = ac.createOscillator(), dlg = gain(90); dl.frequency.value = .05; chain(dl, dlg, df.frequency);
      // vinyl crackle: sparse impulse buffer
      const n = ac.sampleRate * 5, cb = ac.createBuffer(1, n, ac.sampleRate), cd = cb.getChannelData(0);
      for (let i = 0; i < n; i++) {if (Math.random() < .0009) {const a = Math.random() ** 3 * (Math.random() < .5 ? -1 : 1); for (let k = 0; k < 24 && i + k < n; k++) cd[i + k] += a * Math.exp(-k / 4);}
        cd[i] += (Math.random() * 2 - 1) * .004;}
      const cr = src(cb); chain(cr, filt('bandpass', 2400, .6), gain(.09), master);
      [r1, r2, lfo, rt, hum, hum2, dl, cr].forEach(s => s.start());
      return true;
    }
    function env(g, t0, a, peak, d) {g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(1e-4, t0 + a + d);}
    function burst(t0, dur, type, f, q, peak, a = .002, rate = 1) {const s = src(noise, false), g = gain(0); s.playbackRate.value = rate;
      chain(s, filt(type, f, q), g, sfx); env(g, t0, a, peak, dur); s.start(t0, Math.random() * 2, a + dur + .05); return s;}
    function tone(t0, f, dur, peak, type = 'sine') {const o = ac.createOscillator(), g = gain(0); o.type = type; o.frequency.value = f; chain(o, g, sfx); env(g, t0, .004, peak, dur); o.start(t0); o.stop(t0 + dur + .1); return o;}
    function drip() {const t0 = ac.currentTime + .01, f = rand(1800, 4200); const o = tone(t0, f, .05, .012); o.frequency.exponentialRampToValueAtTime(f * 1.6, t0 + .04);}
    function thunderNow(power) {
      const t0 = ac.currentTime + .02, s = src(brown, false), f = filt('lowpass', 900, .8), g = gain(0);
      chain(s, f, g, sfx); f.frequency.setValueAtTime(900, t0); f.frequency.exponentialRampToValueAtTime(90, t0 + 4);
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.9 * power, t0 + .08); g.gain.linearRampToValueAtTime(.45 * power, t0 + .6);
      g.gain.linearRampToValueAtTime(.7 * power, t0 + 1.1); g.gain.exponentialRampToValueAtTime(1e-4, t0 + 6); s.start(t0, Math.random(), 6.2);
      burst(t0, .5, 'bandpass', 600, .5, .25 * power, .01);   // crack
    }
    const UI = {
      hover: () => burst(ac.currentTime, .02, 'highpass', 3500, .7, .05),
      click: () => {const t0 = ac.currentTime; [[1046, .05, 1.6], [2890, .02, .9], [5650, .008, .5], [1568, .025, 1.2]].forEach(([f, p, d]) => tone(t0, f, d, p));},
      book: () => {const t0 = ac.currentTime, s = src(noise, false), f = filt('bandpass', 400, 1.2), g = gain(0);
        chain(s, f, g, sfx); f.frequency.setValueAtTime(350, t0); f.frequency.exponentialRampToValueAtTime(2400, t0 + .35);
        g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(.18, t0 + .15); g.gain.exponentialRampToValueAtTime(1e-4, t0 + .5); s.start(t0, Math.random(), .6);
        for (let i = 0; i < 4; i++) burst(t0 + .28 + i * rand(.05, .09), .06, 'bandpass', rand(2500, 5000), 1.5, .06);},
      type: () => {const t0 = ac.currentTime; burst(t0, .018, 'highpass', 1800, .8, .07); tone(t0, rand(140, 190), .03, .05, 'triangle');},
      thunder: () => thunderNow(1)
    };
    return {
      get enabled() {return on;},
      toggle(force) {
        const want = force === undefined ? !on : !!force;
        if (want && !ac && !init()) return false;
        if (!ac) return on;
        on = want; clearTimeout(suspendT);
        if (on) {ac.resume(); master.gain.cancelScheduledValues(ac.currentTime); master.gain.setTargetAtTime(.8, ac.currentTime, .6);}
        else {master.gain.cancelScheduledValues(ac.currentTime); master.gain.setTargetAtTime(0, ac.currentTime, .2); suspendT = setTimeout(() => {if (!on) ac.suspend();}, 1500);}
        return on;
      },
      ui(name) {if (!on || !ac || !UI[name]) return; try {UI[name]();} catch (e) {}},
      _thunder(delay, power) {if (!on || !ac) return; setTimeout(() => on && thunderNow(power), delay * 1000);},
      _tick(t) {if (!on || !ac) return; if (t > tickAt) {drip(); tickAt = t + rand(.04, .5);}}
    };
  })();

  /* ---------------- update ---------------- */
  function update(t, dt) {
    now = t;
    // city snapshot: a few early (textures/models still landing), then occasionally; never mid-flash
    if (renderer && t >= nextCap && now - fStart > 2.5) {capture(); rainU.hasCity.value = 1; nextCap = captures < 3 ? t + 2.5 : t + 20;}
    rainU.time.value = reduce ? 3 : t; streakU.time.value = reduce ? 3 : t;
    if (!reduce && t > nextAuto) {flash(); nextAuto = t + rand(20, 45);}
    if (pend) {pend = false; fStart = t;}   // start on the frame after the call, so the first frame is the brightest
    const a = api._hold != null ? (fStart = t - api._hold, api._hold) : t - fStart;   // _hold: test hook to freeze the flash envelope
    const e = fSoft ? soft(a) : strobe(a) * (1 + (Math.random() - .5) * .3);
    fEnv = e > .003 ? e : 0;
    rainU.flash.value = fEnv * .7; streakU.flash.value = fEnv;
    skyFlash.visible = fEnv > 0; skyFlash.material.color.setRGB(1, 1.05, 1.35).multiplyScalar(fEnv * 1.5);
    bolt.visible = !fSoft && a >= 0 && (a < .055 || (a > .15 && a < .2));
    if (fogBase) scene.fog.color.copy(fogBase).lerp(fogHi, fEnv * .6);
    if (bgBase) scene.background.copy(bgBase).lerp(bgHi, fEnv * .6);
    if (moonL && P.moon) moonL.intensity = P.moon.intensity * (1 + fEnv * 3);
    if (skyL && P.sky) skyL.intensity = P.sky.intensity * (1 + fEnv * 14);
    if (hemiL && P.hemi) hemiL.intensity = P.hemi.intensity * (1 + fEnv * 1.5);
    if (ether) ether(dt);
    audio._tick(t);
  }

  const api = {update, flash, _hold: null, audio: {toggle: f => audio.toggle(f), get enabled() {return audio.enabled;}, ui: n => audio.ui(n)}, capture};
  return api;
}
