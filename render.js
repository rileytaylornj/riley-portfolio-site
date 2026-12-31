/*  render.js — lighting, shadows, exposure, colour and post for the studio room.
    Drop-in module: call setupLook() once the scene is fully built.

    const look = setupLook({THREE, renderer, scene, camera, stage, small});
    look.composer.render(dt)   // or just look.render(dt)
    look.update(dt, t)         // every frame, before render
    look.setLightsOn(bool)     // lights toggle: desk lamp, fairy string, candle bounce (candles themselves: index.html); look.lightK = 0..1 fade
    look.setView(name, target) // 'home'|'desk'|'shelf'|'window'; target = THREE.Vector3 the camera looks at (DoF focus)
    look.resize(w, h)          // CSS pixels of the canvas
*/
import {FullScreenQuad} from './vendor/three/addons/postprocessing/Pass.js';
import {UnrealBloomPass} from './vendor/three/addons/postprocessing/UnrealBloomPass.js';
import {GTAOPass} from './vendor/three/addons/postprocessing/GTAOPass.js';
import {RectAreaLightUniformsLib} from './vendor/three/addons/lights/RectAreaLightUniformsLib.js';

/* ======================= tunables ======================= */
export const LOOK = {
  toneMapping: 'aces',      // 'agx' | 'aces'
  exposure: 1.3,
  // grade (display space)
  saturation: 1.06,
  contrast: 0.16,          // 0 = none, S-curve amount
  lift: [0.030, 0.018, 0.042],   // plum floor for the blacks
  gain: [1.05, 1.0, 0.93],       // warm highlights
  teal: 0.12,              // pushes cool shadows toward teal-green slightly
  vignette: 0.34,
  grain: 0.045,
  chromatic: 0.0012,       // edge-only, grows with r^2
  // bloom (linear HDR, before exposure)
  bloomStrength: 0.38, bloomRadius: 0.55, bloomThreshold: 1.1,
  // ambient occlusion
  aoIntensity: 0.85, aoRadius: 0.32,
  // volumetrics
  fogDensity: 0.034,       // participating-media density inside the room
  fogNoise: 0.75,          // 0..1 how patchy the haze is
  // depth of field (close views only)
  dofAperture: 6.5,        // px of CoC per unit relative defocus at 1080p
  dofMax: 4.5,             // max CoC radius px at 1080p
  // lights (physical units: cd for point/spot, lux-ish for decay-0 spots)
  moon: {color: '#a3b6ff', intensity: 7.0},
  sky: {color: '#56609e', intensity: 0.9},          // RectAreaLight in the window opening (soft sky fill)
  spire: {color: '#3cf2b0', intensity: 0.4},        // green spill (decay-0 spot from the spire)
  lamp: {color: '#ffb46b', intensity: 16, angle: 0.55, penumbra: 0.65, range: 1.45},   // range = smooth cut-off so the pool stays on the desk
  lampBounce: {color: '#ff9a5a', intensity: 0.4},
  fairy: {color: '#ffbf6e', intensity: 0.8},
  fill: {color: '#6c4f86', intensity: 0.55},          // front plum bounce
  shelfFill: {color: '#ff9e62', intensity: 0.7},     // candle/fairy bounce on the bookshelf face
  floorBounce: {color: '#7d8fd0', intensity: 0.12},   // moon pool bounce
  hemi: {sky: '#2a2140', ground: '#120b0e', intensity: 0.35},
  envIntensity: 0.55,
  candle: 1.0,             // multiplier for candle PointLights (read by the page: look.candle)
};

export function setupLook({THREE, renderer, scene, camera, stage, small = false, phone = false}) {
  const L = LOOK;
  // ?look={"exposure":1.2} for live tuning. Only known keys with the same type are taken, so a crafted link can't add or reshape anything.
  try {const q = new URLSearchParams(location.search).get('look'); if (q) {const o = JSON.parse(q);
    if (o && typeof o === 'object') for (const k of Object.keys(o)) if (Object.prototype.hasOwnProperty.call(L, k) && typeof o[k] === typeof L[k] && (typeof o[k] !== 'object' || (o[k] && !Array.isArray(o[k])))) L[k] = typeof o[k] === 'object' ? {...L[k], ...o[k]} : o[k];}} catch (e) {}
  const V3 = (...a) => new THREE.Vector3(...a);

  /* ---------- renderer ---------- */
  renderer.toneMapping = THREE.NoToneMapping;          // tone mapping happens in our final pass
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = phone ? THREE.PCFSoftShadowMap : THREE.VSMShadowMap;   // VSM: soft, blur-able penumbrae. Phones: PCF, no half-float shadow targets or blur passes
  RectAreaLightUniformsLib.init();

  /* ---------- environment (dark room, warm lamp side, cool window) ---------- */
  {
    const env = new THREE.Scene();
    const bm = (c, k = 1) => new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide});
    const room = new THREE.Mesh(new THREE.BoxGeometry(8, 3.2, 6), bm('#120c16', 1));
    room.material.side = THREE.BackSide; room.position.set(0, 1.6, 0); env.add(room);
    const q = (w, h, m, x, y, z, ry = 0, rx = 0) => {const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); env.add(o); return o};
    q(2.7, 2.0, bm('#4a5a90', 1.4), 0.2, 1.9, -2.95);            // window: cool night sky
    q(0.6, 0.6, bm('#3cf2b0', 1.2), 0.5, 2.0, -2.94);            // spire glow
    q(0.7, 0.5, bm('#ffb060', 7), -3.95, 1.2, -1.6, Math.PI / 2); // lamp
    q(7.5, 0.25, bm('#ffbf6e', 1.6), 0, 2.95, -2.94);            // fairy string
    q(1.2, 0.6, bm('#ff9a4a', 1.2), 2.6, 0.6, -2.9);              // shelf candles
    q(8, 6, bm('#1c1222', 1), 0, 0.01, 0, 0, -Math.PI / 2);      // floor
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.02).texture;
    scene.environmentIntensity = L.envIntensity;
    scene.environmentRotation = new THREE.Euler(0, 0, 0);
    pm.dispose();
  }

  /* ---------- light rig ---------- */
  const WC = V3(0.2, 1.9, -2.5);                     // window centre (world)
  const rig = new THREE.Group(); rig.name = 'lighting-rig'; scene.add(rig);

  // MOON: a decay-0 spot far outside the window = parallel-ish rays, cone limited to the opening.
  const moonDir = V3(0.30, -0.72, 1).normalize();   // direction the light travels
  const moon = new THREE.SpotLight(L.moon.color, L.moon.intensity, 0, 0.105, 0.35, 0);
  moon.position.copy(WC).addScaledVector(moonDir, -26);
  moon.target.position.copy(WC).addScaledVector(moonDir, 2);
  moon.castShadow = true;
  const moonRes = small ? 1024 : 2048;
  moon.shadow.mapSize.set(moonRes, moonRes);
  moon.shadow.camera.near = 20; moon.shadow.camera.far = 34;
  moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.01;
  moon.shadow.radius = small ? 3 : 5; moon.shadow.blurSamples = small ? 6 : 10;
  moon.shadow.autoUpdate = false; moon.shadow.needsUpdate = true;
  // grimy-glass cookie: old window, uneven glass, faint smudges
  moon.map = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {const r = 6 + Math.random() * 40, px = Math.random() * 256, py = Math.random() * 256;
      const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(150,140,160,${Math.random() * .22})`); g.addColorStop(1, 'rgba(150,140,160,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r);}
    for (let i = 0; i < 26; i++) {x.strokeStyle = `rgba(120,120,140,${.05 + Math.random() * .1})`; x.lineWidth = 1 + Math.random() * 2; x.beginPath(); let px = Math.random() * 256, py = 0; x.moveTo(px, py); while (py < 256) {py += 8; px += (Math.random() - .5) * 4; x.lineTo(px, py)} x.stroke();}
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  rig.add(moon, moon.target);

  // SKY through the opening: soft area light filling the window, cool with a hint of spire green.
  const sky = new THREE.RectAreaLight(L.sky.color, L.sky.intensity, 2.6, 1.9);
  sky.position.set(0.2, 1.85, -2.52); sky.lookAt(0.2, 1.4, 2); rig.add(sky);

  // SPIRE spill: low-angle green from the tower, walls/frame occlude it.
  const spireDir = V3(-0.03, -0.16, 1).normalize();
  const spire = new THREE.SpotLight(L.spire.color, L.spire.intensity, 0, 0.16, 0.6, 0);
  spire.position.copy(WC).addScaledVector(spireDir, -18);
  spire.target.position.copy(WC).addScaledVector(spireDir, 3);
  spire.castShadow = true; spire.shadow.mapSize.set(512, 512);
  spire.shadow.camera.near = 12; spire.shadow.camera.far = 26; spire.shadow.radius = 4; spire.shadow.bias = -0.0005;
  spire.shadow.autoUpdate = false; spire.shadow.needsUpdate = true;
  rig.add(spire, spire.target);

  // DESK LAMP: warm spot from the bulb, soft VSM shadows.
  const bulb = scene.getObjectByName('lampBulb');
  const lamp = new THREE.SpotLight(L.lamp.color, L.lamp.intensity, L.lamp.range, L.lamp.angle, L.lamp.penumbra, 2);
  scene.updateMatrixWorld(true);
  if (bulb) bulb.getWorldPosition(lamp.position); else lamp.position.set(-3.1, 1.3, -2.23);
  lamp.target.position.set(lamp.position.x + .3, .79, lamp.position.z + .2);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(small ? 512 : 1024, small ? 512 : 1024);
  lamp.shadow.camera.near = 0.05; lamp.shadow.camera.far = 6;
  lamp.shadow.autoUpdate = false; lamp.shadow.needsUpdate = true;   // refreshed every few frames in update(), not every frame
  lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.01; lamp.shadow.radius = small ? 4 : 7; lamp.shadow.blurSamples = small ? 6 : 10;
  rig.add(lamp, lamp.target);

  // cheap "baked" GI: non-shadowing fills where bounce would come from
  const pl = (c, i, d, x, y, z) => {const p = new THREE.PointLight(c, i, d, 2); p.position.set(x, y, z); rig.add(p); return p};
  const lampBounce = pl(L.lampBounce.color, L.lampBounce.intensity, 2.6, lamp.position.x + .4, 1.02, lamp.position.z + .28); // off the lit desk top
  const fairy = [-2.6, 0, 2.6].map(x => pl(L.fairy.color, L.fairy.intensity, 2.4, x, 2.82, -2.25));                             // fairy strings
  const fill = pl(L.fill.color, L.fill.intensity, 9, 0.6, 2.1, 2.6);                                                             // plum bounce from the room behind camera
  const shelfFill = pl(L.shelfFill.color, L.shelfFill.intensity, 3.2, 2.95, 1.95, -1.0);                                           // shelf face
  const floorBounce = pl(L.floorBounce.color, L.floorBounce.intensity, 3, 0.7, 0.15, 0.2); floorBounce.userData.tierMin = 2;                                       // moonlit floor patch
  const hemi = new THREE.HemisphereLight(L.hemi.sky, L.hemi.ground, L.hemi.intensity); rig.add(hemi);

  /* ---------- shadow flags tuned for VSM ---------- */
  scene.traverse(o => {
    if (!o.isMesh) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m.transparent || m.depthWrite === false || m.visible === false) {o.castShadow = false; o.receiveShadow = false;}  // VSM also renders receivers into the map
  });
  // the bulb and its shade must not occlude the lamp's own spot (VSM renders receivers too)
  if (bulb) bulb.parent.traverse(o => {if (o === bulb || (o.geometry && o.geometry.type === 'ConeGeometry')) {o.castShadow = false; o.receiveShadow = false;}});

  /* ---------- dust motes lit by the actual shadow maps ---------- */
  const dustN = small ? 350 : 800;
  const dust = (() => {
    const pos = new Float32Array(dustN * 3), rnd = new Float32Array(dustN * 4);
    for (let i = 0; i < dustN; i++) {
      // bias half of them into the moon shaft volume, rest across the room
      let x, y, z;
      if (i % 2) {const s = Math.random() * 3.2; x = 0.2 + (Math.random() - .5) * 2.6 + moonDir.x * s; y = 1.9 + (Math.random() - .5) * 2 + moonDir.y * s; z = -2.4 + moonDir.z * s;}
      else {x = -3.8 + Math.random() * 7.6; y = .1 + Math.random() * 3; z = -2.4 + Math.random() * 4.6;}
      pos.set([x, Math.max(.05, y), z], i * 3);
      rnd.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('rnd', new THREE.BufferAttribute(rnd, 4));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: {
        time: {value: 0}, pxScale: {value: 900},
        moonMap: {value: null}, moonM: {value: new THREE.Matrix4()}, moonPos: {value: moon.position}, moonCol: {value: new THREE.Color()},
        moonCone: {value: new THREE.Vector2()}, moonDirU: {value: moonDir},
        lampMap: {value: null}, lampM: {value: new THREE.Matrix4()}, lampPos: {value: lamp.position}, lampCol: {value: new THREE.Color()},
        lampCone: {value: new THREE.Vector2()}, lampDirU: {value: new THREE.Vector3()},
      },
      vertexShader: /* glsl */`
        #include <packing>
        attribute vec4 rnd;
        uniform float time, pxScale;
        uniform sampler2D moonMap, lampMap; uniform mat4 moonM, lampM;
        uniform vec3 moonPos, lampPos, moonCol, lampCol, moonDirU, lampDirU; uniform vec2 moonCone, lampCone;
        varying vec3 vCol; varying float vSoft;
        float vis(sampler2D m, mat4 M, vec3 p){ vec4 s=M*vec4(p,1.); s.xyz/=s.w;
          if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.) return 0.;
          return step(s.z-0.002, unpackRGBATo2Half(texture2D(m,s.xy)).x); }
        void main(){
          vec3 p=position;
          float t=time*(.25+rnd.x*.35);
          p+=vec3(sin(t+rnd.y*40.)*.12+sin(t*.37+rnd.z*9.)*.2, 0., cos(t*.8+rnd.w*30.)*.12+sin(t*.29+rnd.x*7.)*.15);
          p.y=.05+mod(p.y-.05+time*(.006+rnd.z*.01)*(rnd.w>.5?1.:-1.),3.05);
          vec3 Lm=normalize(moonPos-p); float cm=smoothstep(moonCone.x,moonCone.y,dot(-Lm,moonDirU));
          vec3 Ll=lampPos-p; float dl=length(Ll); float cl=smoothstep(lampCone.x,lampCone.y,dot(-Ll/dl,lampDirU));
          vec3 c=moonCol*cm*vis(moonMap,moonM,p)*.35 + lampCol*cl*vis(lampMap,lampM,p)/max(dl*dl,.04)*.12;
          float tw=.55+.45*sin(time*(1.+rnd.y*3.)+rnd.x*60.);   // glints as flakes tumble
          vCol=c*tw+vec3(.004,.003,.005);
          vec4 mv=modelViewMatrix*vec4(p,1.);
          float sz=(.002+.004*rnd.w)*pxScale/-mv.z;
          vSoft=clamp(sz,1.,6.);
          gl_PointSize=max(sz,1.5);
          vCol*= sz<1.5? sz/1.5 : min(1.,9./(sz*sz));   // big (near) motes spread the same energy: soft, dim bokeh
          gl_Position=projectionMatrix*mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vCol; varying float vSoft;
        void main(){ vec2 d=gl_PointCoord-.5; float r=length(d)*2.; float a=smoothstep(1.,1.-1./vSoft*1.5-.2,r);
          gl_FragColor=vec4(vCol*a*1.6,a); }`,
    });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.name = 'dust'; pts.renderOrder = 5;
    scene.add(pts);
    return pts;
  })();

  /* ---------- render targets ---------- */
  const pr = () => renderer.getPixelRatio();
  let W = 2, H = 2;
  const depthTex = new THREE.DepthTexture(1, 1); depthTex.type = THREE.FloatType;
  const sceneRT = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, samples: 4, depthTexture: depthTex});
  const hdrA = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, depthBuffer: false});
  const hdrB = hdrA.clone();
  const volRT = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, depthBuffer: false});
  const quad = new FullScreenQuad(null);
  const pass = (m, target) => {quad.material = m; renderer.setRenderTarget(target); quad.render(renderer);};

  /* ---------- AO ---------- */
  let ao = null;
  if (!small) {
    ao = new GTAOPass(scene, camera, 2, 2);
    ao.setGBuffer(depthTex);                   // reuse the main depth: no extra scene pass, no sprite squares
    ao.updateGtaoMaterial({radius: L.aoRadius, distanceExponent: 1.4, thickness: 1.2, scale: 1.0, samples: 16, distanceFallOff: 1.0});
    ao.updatePdMaterial({lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 16});
    ao.blendIntensity = L.aoIntensity;
  }

  /* ---------- volumetric light (moon + lamp + spire), half res raymarch ---------- */
  const volM = new THREE.ShaderMaterial({
    defines: {STEPS: small ? 14 : 24},
    uniforms: {
      tDepth: {value: depthTex}, projInv: {value: new THREE.Matrix4()}, camWorld: {value: new THREE.Matrix4()}, camPos: {value: new THREE.Vector3()},
      time: {value: 0}, density: {value: L.fogDensity}, noiseAmt: {value: L.fogNoise},
      boxMin: {value: V3(-3.95, 0.0, -2.5)}, boxMax: {value: V3(3.95, 3.15, 3.2)},
      moonMap: {value: null}, moonCookie: {value: moon.map}, moonM: {value: new THREE.Matrix4()}, moonPos: {value: moon.position}, moonDirU: {value: moonDir}, moonCone: {value: new THREE.Vector2()}, moonCol: {value: new THREE.Color()},
      lampMap: {value: null}, lampM: {value: new THREE.Matrix4()}, lampPos: {value: lamp.position}, lampDirU: {value: new THREE.Vector3()}, lampCone: {value: new THREE.Vector2()}, lampCol: {value: new THREE.Color()},
      spMap: {value: null}, spM: {value: new THREE.Matrix4()}, spPos: {value: spire.position}, spDirU: {value: spireDir}, spCone: {value: new THREE.Vector2()}, spCol: {value: new THREE.Color()},
    },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: /* glsl */`
      #include <packing>
      varying vec2 vUv;
      uniform sampler2D tDepth, moonMap, lampMap, spMap, moonCookie;
      uniform mat4 projInv, camWorld, moonM, lampM, spM;
      uniform vec3 camPos, boxMin, boxMax, moonPos, moonDirU, lampPos, lampDirU, spPos, spDirU, moonCol, lampCol, spCol;
      uniform vec2 moonCone, lampCone, spCone;
      uniform float time, density, noiseAmt;
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
      float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float vnoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
      vec3 sc(mat4 M, vec3 p){ vec4 s=M*vec4(p,1.); return s.xyz/s.w; }
      float vis(sampler2D m, vec3 s){ if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.) return 0.;
        return step(s.z-0.0015, unpackRGBATo2Half(texture2D(m,s.xy)).x); }
      float hg(float c, float g){ float g2=g*g; return (1.-g2)/(12.566*pow(1.+g2-2.*g*c,1.5)); }
      void main(){
        float d=texture2D(tDepth,vUv).x;
        vec4 v=projInv*vec4(vUv*2.-1., d*2.-1., 1.); v/=v.w;
        vec3 wp=(camWorld*v).xyz;
        vec3 ro=camPos, rd=wp-ro; float tmax=length(rd); rd/=tmax;
        // clip to the room box
        vec3 inv=1./rd; vec3 t0=(boxMin-ro)*inv, t1=(boxMax-ro)*inv;
        vec3 tn=min(t0,t1), tf=max(t0,t1);
        float a=max(max(tn.x,tn.y),max(tn.z,0.)), b=min(min(tf.x,tf.y),min(tf.z,tmax));
        if(b<=a){ gl_FragColor=vec4(0.); return; }
        float stepL=(b-a)/float(STEPS);
        float j=ign(gl_FragCoord.xy+fract(time*7.)*61.);
        vec3 acc=vec3(0.);
        for(int i=0;i<STEPS;i++){
          vec3 p=ro+rd*(a+(float(i)+j)*stepL);
          float n=vnoise(p*1.1+vec3(time*.05,time*.02,-time*.03))*.65+vnoise(p*4.3-vec3(0.,time*.04,0.))*.35;
          float dens=density*mix(1.,n*1.6,noiseAmt)*(1.15-.25*clamp(p.y/3.,0.,1.));
          // moon
          vec3 Lm=normalize(moonPos-p); float cm=smoothstep(moonCone.x,moonCone.y,dot(-Lm,moonDirU));
          if(cm>0.){ vec3 s=sc(moonM,p); float k=vis(moonMap,s); if(k>0.) acc+=moonCol*cm*k*texture2D(moonCookie,s.xy).r*hg(dot(rd,Lm),.45)*dens; }
          // spire
          vec3 Ls=normalize(spPos-p); float cs=smoothstep(spCone.x,spCone.y,dot(-Ls,spDirU));
          if(cs>0.){ float k=vis(spMap,sc(spM,p)); acc+=spCol*cs*k*hg(dot(rd,Ls),.3)*dens*.35; }
          // lamp
          vec3 Ll=lampPos-p; float dl=length(Ll); Ll/=dl; float cl=smoothstep(lampCone.x,lampCone.y,dot(-Ll,lampDirU));
          if(cl>0.){ float k=vis(lampMap,sc(lampM,p)); acc+=lampCol*cl*k/max(dl*dl,.03)*hg(dot(rd,Ll),.3)*dens*.18; }
        }
        gl_FragColor=vec4(acc*stepL,1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  // upsample + soft 9-tap blur, added onto the HDR frame
  const volAddM = new THREE.ShaderMaterial({
    uniforms: {tVol: {value: volRT.texture}, texel: {value: new THREE.Vector2()}},
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `varying vec2 vUv; uniform sampler2D tVol; uniform vec2 texel;
      void main(){ vec3 c=texture2D(tVol,vUv).rgb*.25;
        c+=(texture2D(tVol,vUv+texel*vec2(1.5,0.)).rgb+texture2D(tVol,vUv-texel*vec2(1.5,0.)).rgb+texture2D(tVol,vUv+texel*vec2(0.,1.5)).rgb+texture2D(tVol,vUv-texel*vec2(0.,1.5)).rgb)*.125;
        c+=(texture2D(tVol,vUv+texel*1.5).rgb+texture2D(tVol,vUv-texel*1.5).rgb+texture2D(tVol,vUv+texel*vec2(1.5,-1.5)).rgb+texture2D(tVol,vUv-texel*vec2(1.5,-1.5)).rgb)*.0625;
        gl_FragColor=vec4(c,1.); }`,
    blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false,
  });

  /* ---------- depth of field (close views) ---------- */
  const dofM = new THREE.ShaderMaterial({
    uniforms: {tColor: {value: null}, tDepth: {value: depthTex}, res: {value: new THREE.Vector2()}, focus: {value: 2}, aperture: {value: 0}, maxR: {value: 0}, near: {value: camera.near}, far: {value: camera.far}},
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: /* glsl */`
      #include <packing>
      varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform vec2 res; uniform float focus, aperture, maxR, near, far;
      float vz(vec2 uv){ return -perspectiveDepthToViewZ(texture2D(tDepth,uv).x,near,far); }
      float coc(float z){ return clamp(aperture*abs(z-focus)/z-.75,0.,maxR); }
      void main(){
        vec3 c0=texture2D(tColor,vUv).rgb; float z0=vz(vUv), r0=coc(z0);
        if(maxR<.5){ gl_FragColor=vec4(c0,1.); return; }
        vec3 acc=c0; float wsum=1.;
        const int N=40; const float GA=2.39996323;
        for(int i=1;i<N;i++){
          float r=sqrt(float(i)/float(N))*maxR; float th=float(i)*GA;
          vec2 uv=vUv+vec2(cos(th),sin(th))*r/res;
          float z=vz(uv); float rc=coc(z);
          float cr= z<z0 ? rc : min(rc,r0);       // foreground may bleed over, background may not
          float w=smoothstep(r-1.,r+.5,cr);
          acc+=texture2D(tColor,uv).rgb*w; wsum+=w;
        }
        gl_FragColor=vec4(acc/wsum,1.);
      }`,
    depthTest: false, depthWrite: false,
  });

  /* ---------- bloom ---------- */
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), L.bloomStrength, L.bloomRadius, L.bloomThreshold);
  // halation: wide mips bleed warm, like film
  [[1, 1, 1], [1, .96, .92], [1, .88, .78], [1, .8, .66], [1, .72, .58]].forEach((c, i) => bloom.bloomTintColors[i].set(...c));

  /* ---------- final: exposure, tone map, grade, vignette, CA, grain ---------- */
  const finalM = new THREE.ShaderMaterial({
    defines: {TM: L.toneMapping === 'aces' ? 1 : 0},
    uniforms: {
      tDiffuse: {value: null}, res: {value: new THREE.Vector2()}, time: {value: 0}, toneMappingExposure: {value: 1},
      exposure: {value: L.exposure}, saturation: {value: L.saturation}, contrast: {value: L.contrast},
      lift: {value: V3(...L.lift)}, gain: {value: V3(...L.gain)}, teal: {value: L.teal},
      vignette: {value: L.vignette}, grain: {value: L.grain}, ca: {value: L.chromatic},
    },
    vertexShader: `varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: /* glsl */`
      #include <common>
      #include <tonemapping_pars_fragment>
      varying vec2 vUv;
      uniform sampler2D tDiffuse; uniform vec2 res; uniform float time, exposure, saturation, contrast, teal, vignette, grain, ca;
      uniform vec3 lift, gain;
      float h12(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
      void main(){
        vec2 d=vUv-.5; float r2=dot(d,d);
        vec2 off=d*r2*ca*4.;
        vec3 c=vec3(texture2D(tDiffuse,vUv-off).r, texture2D(tDiffuse,vUv).g, texture2D(tDiffuse,vUv+off).b);
        // optical vignette (before tone mapping, so highlights roll off naturally)
        vec2 dv=d*vec2(res.x/res.y,1.); float vr=length(dv);
        c*=exposure*mix(1.,smoothstep(1.25,.25,vr),vignette);
        #if TM==1
          c=ACESFilmicToneMapping(c);
        #else
          c=AgXToneMapping(c);
        #endif
        c=sRGBTransferOETF(vec4(max(c,0.),1.)).rgb;          // grade in display space
        float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(vec3(l),c,saturation);
        c=mix(c,c*c*(3.-2.*c),contrast);                       // S-curve
        float sh=1.-smoothstep(0.,.45,l), hi=smoothstep(.35,1.,l);
        c+=vec3(-.25,.35,.15)*teal*.08*sh*(1.-sh);             // teal-green in the low mids
        c=c*(1.-lift)+lift;                                    // plum floor
        c*=mix(vec3(1.),gain,hi);                              // warm highlights
        float g=h12(gl_FragCoord.xy+fract(time*13.7)*vec2(97.,57.))+h12(gl_FragCoord.yx*1.3+fract(time*7.3)*vec2(31.,83.))-1.;
        c+=g*grain*(.35+.65*(1.-l))*.5;
        gl_FragColor=vec4(clamp(c,0.,1.),1.);
      }`,
    depthTest: false, depthWrite: false,
  });

  /* ---------- view / DoF state ---------- */
  const DOF = {home: 0, window: 0, desk: 1, shelf: 1};
  let dofAmt = 0, dofTarget = 0, focusDist = 2;
  const focusPt = V3(0, 1.3, -2.3);
  let lightsOn = true, lightK = 1, frame = 0, time = 0;
  const lampBase = L.lamp.intensity;
  const bulbMat = bulb ? bulb.material : null;

  function setLightsOn(on) {lightsOn = !!on;}
  function setView(name, target) {dofTarget = DOF[name] ?? 0; if (target) focusPt.copy(target);}

  const coneV = (light, v) => v.set(Math.cos(light.angle), Math.cos(light.angle * (1 - light.penumbra)));
  const dirOf = (light, v) => v.copy(light.target.position).sub(light.position).normalize();
  const tmpV = V3();

  function update(dt, t) {
    time = t; frame++;
    // lights on/off fade
    lightK += ((lightsOn ? 1 : 0) - lightK) * Math.min(1, dt * (lightsOn ? 3 : 5)); if (Math.abs(lightK - (lightsOn ? 1 : 0)) < 1e-3) lightK = lightsOn ? 1 : 0;
    lamp.intensity = lampBase * lightK;
    lampBounce.intensity = L.lampBounce.intensity * lightK;
    // lights off = the lamp, fairy string and candle bounce go fully dark; moon, sky, city and the green spire stay
    fairy.forEach((f, i) => f.intensity = L.fairy.intensity * look.fairyBoost * lightK * (1 + Math.sin(t * 1.3 + i * 2) * .04));
    if (bulbMat) bulbMat.emissiveIntensity = 6 * lightK;
    fill.intensity = L.fill.intensity * (.5 + .5 * lightK);
    shelfFill.intensity = L.shelfFill.intensity * look.shelfBoost * lightK;   // shelfBoost: the lean light rig has no shelf candles or book glows, so this one lamp warms the shelf instead
    scene.environmentIntensity = L.envIntensity * (.55 + .45 * lightK);   // the env map has warm lamp/fairy/candle panels baked in
    // spire pulse (was spill.intensity)
    spire.intensity = L.spire.intensity * (1 + Math.sin(t * .8) * .18);
    // static shadow maps refresh slowly (cat/books are nowhere near the moon shaft edges)
    if (frame % 90 === 0) {moon.shadow.needsUpdate = true; spire.shadow.needsUpdate = true;}
    // the lamp pool only changes when a desk prop lifts on hover: a refresh every 3rd frame is indistinguishable and saves two of every three VSM renders + blurs
    if (frame % Q.lampEvery === 0 && lightK > 0) lamp.shadow.needsUpdate = true;   // no lamp, no shadow work
    // DoF
    dofAmt += (dofTarget - dofAmt) * Math.min(1, dt * 3);
    focusDist = camera.position.distanceTo(focusPt);
  }

  function syncUniforms() {
    const u = volM.uniforms;
    u.time.value = time;
    u.projInv.value.copy(camera.projectionMatrixInverse); u.camWorld.value.copy(camera.matrixWorld); u.camPos.value.setFromMatrixPosition(camera.matrixWorld);
    u.moonMap.value = moon.shadow.map && moon.shadow.map.texture; u.moonM.value.copy(moon.shadow.matrix); coneV(moon, u.moonCone.value); u.moonCol.value.copy(moon.color).multiplyScalar(moon.intensity);
    u.lampMap.value = lamp.shadow.map && lamp.shadow.map.texture; u.lampM.value.copy(lamp.shadow.matrix); coneV(lamp, u.lampCone.value); dirOf(lamp, u.lampDirU.value); u.lampCol.value.copy(lamp.color).multiplyScalar(lamp.intensity);
    u.spMap.value = spire.shadow.map && spire.shadow.map.texture; u.spM.value.copy(spire.shadow.matrix); coneV(spire, u.spCone.value); u.spCol.value.copy(spire.color).multiplyScalar(spire.intensity);
    u.density.value = L.fogDensity; u.noiseAmt.value = L.fogNoise;
    const du = dust.material.uniforms;
    du.time.value = time; du.pxScale.value = H * .5 / Math.tan(camera.fov * Math.PI / 360);
    du.moonMap.value = u.moonMap.value; du.moonM.value.copy(u.moonM.value); du.moonCone.value.copy(u.moonCone.value); du.moonCol.value.copy(u.moonCol.value);
    du.lampMap.value = u.lampMap.value; du.lampM.value.copy(u.lampM.value); du.lampCone.value.copy(u.lampCone.value); du.lampDirU.value.copy(u.lampDirU.value); du.lampCol.value.copy(u.lampCol.value);
    const f = finalM.uniforms;
    f.time.value = time; f.exposure.value = L.exposure * (Q.vol ? 1 : 1.1);   // without the god-ray haze the room reads darker f.saturation.value = L.saturation; f.contrast.value = L.contrast;
    f.vignette.value = L.vignette; f.grain.value = L.grain; f.ca.value = L.chromatic; f.teal.value = L.teal;
    const k = H / 1080;
    dofM.uniforms.focus.value = focusDist; dofM.uniforms.aperture.value = L.dofAperture * k * dofAmt; dofM.uniforms.maxR.value = L.dofMax * k * dofAmt;
    dofM.uniforms.near.value = camera.near; dofM.uniforms.far.value = camera.far;
  }

  function render() {
    const prevAuto = renderer.autoClear; renderer.autoClear = true;
    // 1. scene (MSAA, HDR, with depth)
    renderer.setRenderTarget(sceneRT); renderer.clear(); renderer.render(scene, camera);
    renderer.autoClear = false;
    camera.updateMatrixWorld();
    syncUniforms();
    let cur = sceneRT;
    // 2. AO
    if (ao && Q.ao) {ao.render(renderer, hdrA, sceneRT); cur = hdrA;}
    // 3. volumetrics
    if (Q.vol && L.fogDensity > 0) {pass(volM, volRT); pass(volAddM, cur);}
    // 4. DoF
    if (!small && Q.dof && dofAmt > .02) {dofM.uniforms.tColor.value = cur.texture; const dst = cur === hdrA ? hdrB : hdrA; pass(dofM, dst); cur = dst;}
    // 5. bloom (adds into cur)
    bloom.render(renderer, null, cur, 0, false);
    // 6. grade to screen
    finalM.uniforms.tDiffuse.value = cur.texture;
    pass(finalM, null);
    renderer.autoClear = prevAuto;
  }

  function resize(w, h) {
    const p = pr(); W = Math.max(2, Math.floor(w * p)); H = Math.max(2, Math.floor(h * p));
    // 4x MSAA on a hi-dpi HDR target is a lot of bandwidth for little gain: 2x is enough once pixels are small
    const ms = Math.min(Q.msaa, p >= 1.4 ? 2 : 4); if (sceneRT.samples !== ms) {sceneRT.samples = ms; sceneRT.dispose();}
    sceneRT.setSize(W, H); hdrA.setSize(W, H); hdrB.setSize(W, H);
    // god rays are soft by nature: march at half CSS resolution (not half device resolution), then blur-upsample
    const vp = Math.min(p, 1), vw = Math.ceil(w * vp / 2), vh = Math.ceil(h * vp / 2); volRT.setSize(vw, vh);
    volAddM.uniforms.texel.value.set(1 / vw, 1 / vh);
    if (ao) ao.setSize(Math.floor(w * Math.min(p, 1)), Math.floor(h * Math.min(p, 1)));  // AO at CSS res max
    bloom.setSize(W, H);
    finalM.uniforms.res.value.set(W, H); dofM.uniforms.res.value.set(W, H);
  }

  /* ---------- quality tiers (2 high, 1 medium, 0 low) ----------
     Only post effects and update rates change here, so switching never recompiles the scene's materials.
     medium: no AO, shorter god-ray march, lamp shadow every 6th frame
     low:    also no god rays or DoF, lamp shadow every 20th frame, 2x MSAA */
  const Q = {level: 2, ao: true, vol: true, dof: true, lampEvery: 3, msaa: 4};
  function setQuality(level) {
    level = Math.max(0, Math.min(2, level | 0)); Q.level = level;
    Q.ao = level >= 2; Q.vol = level >= 1; Q.dof = level >= 1; Q.lampEvery = [20, 6, 3][level]; Q.msaa = [2, 4, 4][level];   // keep edges smooth on every tier
    const steps = small ? 14 : level >= 2 ? 24 : 14;
    if (volM.defines.STEPS !== steps) {volM.defines.STEPS = steps; volM.needsUpdate = true;}
    const p = pr(), ms = Math.min(Q.msaa, p >= 1.4 ? 2 : 4);
    if (sceneRT.samples !== ms) {sceneRT.samples = ms; sceneRT.dispose();}
    return level;
  }
  const composer = {render, setSize: resize};
  /* precompile shaders for the target the room is really drawn into. three.js bakes the output (linear HDR target vs. the sRGB
     canvas) into each shader, so compiling while the canvas is the current target builds the wrong variants: every shader was
     then compiled again, synchronously, on the first frame, freezing the page for seconds. */
  function compileAsync(obj, cam, targetScene) {
    if (!renderer.compileAsync) return Promise.resolve();
    const prev = renderer.getRenderTarget(); renderer.setRenderTarget(sceneRT);
    try {return renderer.compileAsync(obj, cam, targetScene);} finally {renderer.setRenderTarget(prev);}
  }
  const look = {composer, render, update, compileAsync, setLightsOn, setView, resize, setQuality, get quality() {return Q.level}, params: L,
    lights: {moon, sky, spire, lamp, lampBounce, fairy, fill, shelfFill, floorBounce, hemi}, ao, bloom,
    get candle() {return L.candle}, get lightK() {return lightK}, fairyBoost: 1, shelfBoost: 1};
  return look;
}
