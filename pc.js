/* pc.js — occult art-deco battlestation for Riley's studio v6.
   export buildPC(ctx) → {monitor, tower, keyboard, update(t,dt)}
   ctx = {THREE, RoundedBoxGeometry, mergeVertices, parent(desk group), brassM, woodMat, pbr, mat, glow, ctex, scrTex, chartTex, small, reduce}
   All coordinates are desk-local (desk top surface at y=.79). */
export function buildPC(ctx){
const {THREE,RoundedBoxGeometry,parent:desk,brassM,pbr,mat,ctex,scrTex,chartTex,small,reduce}=ctx;
const PI=Math.PI,V=(x,y,z)=>new THREE.Vector3(x,y,z);
let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;

/* ---------- static batching: bake geometry per (group, material) and merge ---------- */
const buckets=new Map();const _o=new THREE.Object3D();
function bake(g,geo,m,p=[0,0,0],r=[0,0,0],s=[1,1,1]){_o.position.set(...p);_o.rotation.set(...r);_o.scale.set(...s);_o.updateMatrix();
  let q=geo.index?geo.toNonIndexed():geo.clone();q.applyMatrix4(_o.matrix);
  const key=g.uuid+m.uuid;if(!buckets.has(key))buckets.set(key,{g,m,list:[]});buckets.get(key).list.push(q);geo.dispose&&geo.dispose()}
function mergeList(list){let n=0;for(const g of list)n+=g.attributes.position.count;const P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2);let o=0;
  for(const g of list){const c=g.attributes.position.count;P.set(g.attributes.position.array,o*3);N.set(g.attributes.normal.array,o*3);if(g.attributes.uv)U.set(g.attributes.uv.array,o*2);o+=c}
  const G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.BufferAttribute(P,3));G.setAttribute('normal',new THREE.BufferAttribute(N,3));G.setAttribute('uv',new THREE.BufferAttribute(U,2));G.computeBoundingSphere();return G}
function flush(){for(const {g,m,list} of buckets.values()){const me=new THREE.Mesh(mergeList(list),m);g.add(me)}buckets.clear()}
const B=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
const RB=(w,h,d,r,s=2)=>new RoundedBoxGeometry(w,h,d,s,Math.min(r,w/2-1e-4,h/2-1e-4,d/2-1e-4));
const CY=(a,b,h,s=24,open=false)=>new THREE.CylinderGeometry(a,b,h,s,1,open);
const SP=(r,s=16)=>new THREE.SphereGeometry(r,s,Math.max(8,s*.6|0));
const TO=(r,t,rs=8,ts=32,arc=PI*2)=>new THREE.TorusGeometry(r,t,rs,ts,arc);
function grp(x=0,y=0,z=0,p=desk,ry=0){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;p.add(g);return g}
function M(geo,m,p=[0,0,0],r=[0,0,0],par){const o=new THREE.Mesh(geo,m);o.position.set(...p);o.rotation.set(...r);par.add(o);return o}
function tube(pts,r,seg=64,rs=8,closed=false){const c=new THREE.CatmullRomCurve3(pts.map(p=>V(...p)),closed,'centripetal');return new THREE.TubeGeometry(c,seg,r,rs,closed)}
/* hard-line path: polyline with rounded bends */
function hardline(pts,r,bend=.018){const P=pts.map(p=>V(...p));const path=new THREE.CurvePath();let prev=P[0].clone();
  for(let i=1;i<P.length-1;i++){const a=P[i].clone().sub(P[i-1]),b=P[i+1].clone().sub(P[i]);const ba=Math.min(bend,a.length()/2.01),bb=Math.min(bend,b.length()/2.01);
    const p0=P[i].clone().sub(a.normalize().multiplyScalar(ba)),p1=P[i].clone().add(b.normalize().multiplyScalar(bb));
    if(p0.distanceTo(prev)>1e-5)path.add(new THREE.LineCurve3(prev,p0));path.add(new THREE.QuadraticBezierCurve3(p0,P[i].clone(),p1));prev=p1}
  path.add(new THREE.LineCurve3(prev,P[P.length-1]));return new THREE.TubeGeometry(path,Math.max(24,P.length*14),r,10,false)}
/* art-deco stepped-corner rectangle */
function stepPts(w,h,s,n){const hw=w/2,hh=h/2,br=[];for(let k=0;k<n;k++){br.push([hw-(n-k)*s,-hh+k*s],[hw-(n-k)*s,-hh+(k+1)*s])}br.push([hw,-hh+n*s]);
  const tr=br.map(([x,y])=>[x,-y]).reverse(),tl=tr.map(([x,y])=>[-x,y]).reverse(),bl=br.map(([x,y])=>[-x,y]).reverse();return [...br,...tr,...tl,...bl]}
function shapeOf(pts,Cls=THREE.Shape){const s=new Cls();s.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)s.lineTo(...pts[i]);s.closePath?.();return s}
function rrPts(w,h,r,cx=0,cy=0,seg=4){const pts=[],hw=w/2-r,hh=h/2-r;[[hw,-hh,-PI/2],[hw,hh,0],[-hw,hh,PI/2],[-hw,-hh,PI]].forEach(([x,y,a0])=>{for(let i=0;i<=seg;i++){const a=a0+i/seg*PI/2;pts.push([cx+x+Math.cos(a)*r,cy+y+Math.sin(a)*r])}});return pts}
function extrude(shape,depth,bevel=.002){return new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,bevelSegments:2,curveSegments:24})}

/* ---------- materials ---------- */
const ebony=pbr('wood_dark',[1.4,1.4],{phys:true,color:'#6a5058',clearcoat:.85,clearcoatRoughness:.16,ns:.5});
const ebonyM=mat('#120c10',.42,.15);                       // plain lacquered black for hidden/small parts
const brassA=brassM;                                        // aged brass PBR
const brassP=mat('#d6a85a',.3,.85);                          // polished brass trim
const brassD=mat('#9a7744',.4,.85);                           // darker brass
const blackM=mat('#0c0b0e',.45,.55);
const steelM=mat('#2a2830',.35,.85);
const boneM=mat('#e2d6bd',.55,0);
const glassM=new THREE.MeshPhysicalMaterial({color:'#0e1a16',roughness:.04,metalness:0,transparent:true,opacity:.2,clearcoat:1,clearcoatRoughness:.03,depthWrite:false,envMapIntensity:1.4});
const GREEN=new THREE.Color('#3cf2b0'),AMBER=new THREE.Color('#f2a541'),RED=new THREE.Color('#ff3b4a');
const coolM=new THREE.MeshStandardMaterial({color:'#06120d',emissive:'#1fd08c',emissiveIntensity:1.5,roughness:.2});
const ringM=new THREE.MeshStandardMaterial({color:'#000',emissive:'#3cf2b0',emissiveIntensity:2.6});
const ramM=new THREE.MeshStandardMaterial({color:'#000',emissive:'#f2a541',emissiveIntensity:1.4});
const eyeM=new THREE.MeshStandardMaterial({color:'#000',emissive:'#3cf2b0',emissiveIntensity:3});
const redM=new THREE.MeshStandardMaterial({color:'#000',emissive:'#ff3b4a',emissiveIntensity:2.2});

/* ---------- canvas textures ---------- */
function engr(x,w,h,base='#b48a4a'){const g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,base);g.addColorStop(.5,'#d8b06a');g.addColorStop(1,base);x.fillStyle=g;x.fillRect(0,0,w,h);
  for(let i=0;i<w*h/40;i++){x.fillStyle=`rgba(${rnd()<.5?'40,25,10':'255,235,190'},${rnd()*.12})`;x.fillRect(rnd()*w,rnd()*h,1.5,1.5)}x.strokeStyle='#2a1a0c';x.fillStyle='#2a1a0c'}
function eyeGlyph(x,cx,cy,s,lw=3){x.lineWidth=lw;x.lineJoin='round';x.beginPath();x.moveTo(cx,cy-s);x.lineTo(cx+s*.95,cy+s*.62);x.lineTo(cx-s*.95,cy+s*.62);x.closePath();x.stroke();
  x.beginPath();x.moveTo(cx-s*.5,cy+.12*s);x.quadraticCurveTo(cx,cy-.28*s,cx+s*.5,cy+.12*s);x.quadraticCurveTo(cx,cy+.5*s,cx-s*.5,cy+.12*s);x.stroke();x.beginPath();x.arc(cx,cy+.12*s,s*.13,0,7);x.fill()}
const eyeTex=ctex(256,128,(x,w,h)=>{engr(x,w,h);x.lineWidth=3;x.strokeRect(6,6,w-12,h-12);x.lineWidth=1.5;x.strokeRect(13,13,w-26,h-26);
  eyeGlyph(x,w/2,h/2-6,40,4);for(let i=0;i<9;i++){const a=-PI/2+(i-4)*.2;x.beginPath();x.moveTo(w/2+Math.cos(a)*50,h/2-6+Math.sin(a)*50);x.lineTo(w/2+Math.cos(a)*58,h/2-6+Math.sin(a)*58);x.stroke()}
  x.font='700 13px Cinzel, Georgia, serif';x.textAlign='center';x.fillText('VIDEO · ET · TACEO',w/2,h-18)});
function plaqueTex(top,bot,moon){return ctex(256,256,(x,w,h)=>{engr(x,w,h);x.textAlign='center';x.lineWidth=2;
  if(moon){x.beginPath();x.arc(w/2,h*.52,56,0,7);x.stroke();x.beginPath();x.arc(w/2,h*.52,48,0,7);x.stroke();x.beginPath();x.arc(w/2,h*.52,34,PI*.5,PI*1.5);x.arc(w/2-14,h*.52,30,PI*1.5,PI*.5,true);x.fill();
    for(let i=0;i<16;i++){const a=i/16*PI*2;x.beginPath();x.moveTo(w/2+Math.cos(a)*60,h*.52+Math.sin(a)*60);x.lineTo(w/2+Math.cos(a)*(i%2?68:76),h*.52+Math.sin(a)*(i%2?68:76));x.stroke()}}
  x.font='700 40px Cinzel, Georgia, serif';if(top)x.fillText(top,w/2,moon?64:h/2+14);x.font='700 30px Cinzel, Georgia, serif';if(bot)x.fillText(bot,w/2,h/2+12)})}
const sigilDraw=(x,cx,cy,R,col,lw=2)=>{x.strokeStyle=col;x.fillStyle=col;x.lineWidth=lw;[1,.86,.5].forEach(k=>{x.beginPath();x.arc(cx,cy,R*k,0,7);x.stroke()});
  x.beginPath();for(let i=0;i<=5;i++){const a=-PI/2+i*PI*4/5;x[i?'lineTo':'moveTo'](cx+Math.cos(a)*R*.86,cy+Math.sin(a)*R*.86)}x.stroke();
  x.font=`${R*.12|0}px serif`;x.textAlign='center';x.textBaseline='middle';const g='ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';for(let i=0;i<24;i++){const a=i/24*PI*2;x.save();x.translate(cx+Math.cos(a)*R*.93,cy+Math.sin(a)*R*.93);x.rotate(a+PI/2);x.fillText(g[i],0,0);x.restore()}};

/* =====================================================================
   MAIN MONITOR — ultrawide in a carved ebony + brass art-deco frame
   ===================================================================== */
const mon=grp(-.2,.79,-.12);
const SY=.52;                                   // screen centre height
{const FW=1.07,FH=.625,SW=.96,SH=.525;
 // carved frame (stepped corners), opening for the thin modern panel
 const outer=shapeOf(stepPts(FW,FH,.016,3));outer.holes.push(shapeOf(rrPts(.982,.546,.004),THREE.Path));
 bake(mon,extrude(outer,.022,.003),ebony,[0,SY,-.012]);
 // brass inlay line following the steps
 const inl=shapeOf(stepPts(1.046,.601,.0145,3));inl.holes.push(shapeOf(stepPts(1.036,.591,.0135,3),THREE.Path));
 bake(mon,extrude(inl,.002,0),brassP,[0,SY,.0125]);
 const inl2=shapeOf(rrPts(.998,.562,.006));inl2.holes.push(shapeOf(rrPts(.99,.554,.005),THREE.Path));
 bake(mon,extrude(inl2,.002,0),brassD,[0,SY,.0125]);
 // polished outer rim following the stepped silhouette
 {const rp=stepPts(FW+.004,FH+.004,.016,3);rp.push(rp[0]);bake(mon,hardline(rp.map(([x,y])=>[x,SY+y,.001]),.0034,.004),brassP)}
 // fluted brass on the side stiles
 [-1,1].forEach(s=>{for(let i=0;i<3;i++)bake(mon,B(.0025,.44,.003),brassP,[s*(.507+i*.007),SY,.0128])});
 // brass corner studs on each step
 [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([sx,sy])=>{for(let k=0;k<3;k++)bake(mon,SP(.0035,8),brassP,[sx*(FW/2-(3-k)*.016+.002),SY+sy*(FH/2-k*.016-.006),.014])});
 // thin black modern bezel + panel back
 bake(mon,B(.984,.548,.004),blackM,[0,SY,.004]);
 bake(mon,RB(.98,.5,.05,.02),ebonyM,[0,SY,-.04]);
 bake(mon,RB(.62,.32,.03,.012),ebonyM,[0,SY,-.075]);
 for(let i=0;i<7;i++)bake(mon,B(.5,.006,.004),brassD,[0,SY-.12+i*.04,-.091]);
 // chin: stepped keystone + engraved eye plaque
 bake(mon,B(.2,.02,.026),ebony,[0,SY-FH/2-.008,-.001]);bake(mon,B(.204,.003,.028),brassP,[0,SY-FH/2-.0185,-.001]);
 bake(mon,B(.13,.016,.024),ebony,[0,SY-FH/2-.027,-.002]);bake(mon,B(.134,.003,.026),brassP,[0,SY-FH/2-.0355,-.002]);
 bake(mon,B(.06,.014,.022),ebony,[0,SY-FH/2-.043,-.003]);
 const pl=M(B(.084,.042,.004),new THREE.MeshStandardMaterial({map:eyeTex,metalness:1,roughness:.38}),[0,SY-FH/2+.012,.0135],[0,0,0],mon);
 M(SP(.0032,10),eyeM,[0,SY-FH/2+.0105,.0165],[0,0,0],mon);          // pupil = power LED
 // crest: stepped ziggurat + sunburst rays
 const CT=SY+FH/2;[[.24,.012],[.16,.012],[.09,.012]].forEach(([w,h],i)=>{bake(mon,B(w,h,.026-i*.002),ebony,[0,CT+h/2+i*h-.002,-.004]);bake(mon,B(w+.004,.0025,.028-i*.002),brassP,[0,CT+(i+1)*h-.002,-.004])});
 for(let i=0;i<9;i++){const a=PI*(.15+.7*i/8);const L=.028+((i%2)?0:.012);bake(mon,B(.0025,L,.003),brassP,[Math.cos(a)*(.05+L/2)*1.25,CT+.036+Math.sin(a)*(.02+L/2)*.6,.01],[0,0,a-PI/2])}
 // crystal-ball webcam held by a brass claw
 const wc=grp(0,CT+.048,-.004,mon);
 bake(wc,CY(.016,.022,.008,24),brassP,[0,0,0]);bake(wc,TO(.018,.0022,6,24),brassP,[0,.006,0],[PI/2,0,0]);
 for(let i=0;i<3;i++){const a=i/3*PI*2+PI/6;bake(wc,TO(.026,.0022,6,10,PI*.42),brassP,[Math.cos(a)*.004,.03,Math.sin(a)*.004],[0,-a,PI*1.12])}
 M(SP(.026,32),new THREE.MeshPhysicalMaterial({color:'#bfe9dc',roughness:.02,transparent:true,opacity:.28,clearcoat:1,depthWrite:false,envMapIntensity:2}),[0,.032,0],[0,0,0],wc);
 bake(wc,SP(.011,16),mat('#050507',.1,.6),[0,.032,.009]);
 M(TO(.0062,.0011,6,20),ringM,[0,.032,.0195],[0,0,0],wc);
 M(SP(.006,10),new THREE.MeshBasicMaterial({color:new THREE.Color('#3cf2b0').multiplyScalar(.5),transparent:true,opacity:.6,depthWrite:false,toneMapped:false}),[0,.032,0],[0,0,0],wc);
 // the panel itself
 const screenM=new THREE.MeshBasicMaterial({map:scrTex,toneMapped:false});screenM.color.setScalar(1.25);
 M(new THREE.PlaneGeometry(SW,SH),screenM,[0,SY,.0065],[0,0,0],mon);
 // stand: ritual tripod with claw feet
 const SZ=-.1;bake(mon,B(.1,.1,.012),brassD,[0,SY,-.094]);
 bake(mon,CY(.011,.011,.12,16),brassA,[0,SY-.02,-.1],[PI/2,0,0]);   // neck from VESA to column (hidden mostly)
 bake(mon,CY(.013,.015,SY+.02,20),brassA,[0,(SY+.02)/2,SZ-.06]);
 bake(mon,B(.028,.028,.07),brassA,[0,SY,SZ-.04]);
 [.06,.2,.33].forEach(y=>{bake(mon,CY(.02,.02,.008,20),brassP,[0,y,SZ-.06]);bake(mon,CY(.017,.017,.016,20),ebony,[0,y+.012,SZ-.06])});
 bake(mon,TO(.055,.0032,8,48),brassP,[0,.105,SZ-.06],[PI/2,0,0]);
 for(let i=0;i<12;i++){const a=i/12*PI*2;bake(mon,B(.008,.008,.002),brassD,[Math.cos(a)*.055,.105,SZ-.06+Math.sin(a)*.055],[PI/2,0,a])}
 for(let i=0;i<3;i++){const a=PI/2+i*PI*2/3,c=Math.cos(a),s=-Math.sin(a);const P=(r,y)=>[c*r,y,SZ-.06+s*r*.75];
  bake(mon,tube([P(.015,.13),P(.055,.115),P(.11,.065),P(.15,.022),P(.165,.016)],.0055,40,8),brassA);
  bake(mon,SP(.013,16),mat('#0a0809',.12,.2),[c*.172,.013,SZ-.06+s*.172*.75]);
  for(let k=0;k<3;k++){const b=a+(k-1)*.9;bake(mon,TO(.0135,.0022,6,10,PI*.55),brassP,[c*.172,.013,SZ-.06+s*.172*.75],[0,-b+PI/2,PI*.25])}}
 // sticky notes on the right stile
 const note=(lines,bg,ink='#2a1d3a')=>ctex(256,256,(x,w,h)=>{x.fillStyle=bg;x.fillRect(0,0,w,h);x.fillStyle='rgba(0,0,0,.08)';x.fillRect(0,0,w,26);x.fillStyle=ink;x.font='700 46px JetBrains Mono, monospace';lines.forEach((l,i)=>x.fillText(l,20,100+i*70))});
 [[['//TODO','sleep()'],'#f2a541'],[['fix','prod?'],'#ff8a8f'],[['ship','it!'],'#9ff2cf']].forEach(([l,c],i)=>{const n=M(new THREE.PlaneGeometry(.075,.075),mat('#fff',.9,0,{map:note(l,c)}),[.515+(i%2)*.008,SY+.17-i*.09,.0165+i*.0004],[0,0,(rnd()-.5)*.3],mon)});
}
const monL=new THREE.PointLight('#3cf2b0',2.2,2.2,2);monL.position.set(-.2,1.25,.3);desk.add(monL);

/* =====================================================================
   TAROT MONITOR — vertical panel in an arched card frame
   ===================================================================== */
const vm=grp(.96,.79,-.17,desk,-.5);
{const W=.37,Y0=.2,YR=.7,R=W/2;const sh=new THREE.Shape();sh.moveTo(-R,Y0);sh.lineTo(R,Y0);sh.lineTo(R,YR);sh.absarc(0,YR,R,0,PI,false);sh.lineTo(-R,Y0);
 sh.holes.push(shapeOf(rrPts(.306,.494,.004,0,.5),THREE.Path));
 bake(vm,extrude(sh,.02,.003),ebony,[0,0,-.01]);
 // brass inlay following the arch
 const ip=[];const ri=R-.012;ip.push([-ri,Y0+.012]);ip.push([ri,Y0+.012]);for(let i=0;i<=24;i++){const a=i/24*PI;ip.push([Math.cos(a)*ri,YR+Math.sin(a)*ri])}ip.push([-ri,Y0+.012]);
 bake(vm,tube(ip.map(([x,y])=>[x,y,.0135]),.0018,120,5),brassP);
 bake(vm,B(.31,.498,.003),blackM,[0,.5,.0025]);
 const vmM=new THREE.MeshBasicMaterial({map:chartTex,toneMapped:false});vmM.color.setScalar(1.1);
 M(new THREE.PlaneGeometry(.3,.488),vmM,[0,.5,.0045],[0,0,0],vm);
 // moon plaque in the arch, title plaque below
 const mp=new THREE.MeshStandardMaterial({map:plaqueTex('XIX','',true),metalness:1,roughness:.38});
 M(new THREE.CircleGeometry(.062,40),mp,[0,.81,.0135],[0,0,0],vm);bake(vm,TO(.063,.0025,6,40),brassP,[0,.81,.0135]);
 const tp=new THREE.MeshStandardMaterial({map:ctex(512,64,(x,w,h)=>{engr(x,w,h);x.textAlign='center';x.font='700 34px Cinzel, Georgia, serif';x.fillText('THE  ORACLE',w/2,h/2+12);x.lineWidth=2;x.strokeRect(4,4,w-8,h-8)}),metalness:1,roughness:.38});
 M(B(.2,.026,.003),tp,[0,.228,.0125],[0,0,0],vm);
 // apex finial
 bake(vm,CY(0,.012,.03,4),brassP,[0,YR+R+.016,0]);bake(vm,SP(.006,10),brassP,[0,YR+R+.035,0]);
 // back + stand
 bake(vm,RB(.3,.44,.03,.012),ebonyM,[0,.5,-.025]);
 bake(vm,CY(.011,.011,.43,16),brassA,[0,.215,-.06]);bake(vm,B(.07,.07,.01),brassD,[0,.48,-.042]);
 bake(vm,RB(.16,.012,.13,.004),ebony,[0,.006,-.04]);bake(vm,RB(.12,.01,.1,.003),brassA,[0,.017,-.04]);bake(vm,CY(.022,.026,.012,20),brassP,[0,.028,-.06]);
}

/* =====================================================================
   TOWER — the reliquary (glass left side, front rune fans, glowing loop)
   ===================================================================== */
const tw=grp(.585,.79,-.1,desk,.6);
const fans=[];let fluidTex;
{const W=.21,H=.46,D=.40,Y0=.022,YC=Y0+H/2,hx=W/2,hz=D/2;
 // shell
 bake(tw,B(W,.014,D),ebony,[0,Y0+.007,0]);bake(tw,B(W,.016,D),ebony,[0,Y0+H-.008,0]);
 bake(tw,B(W,H,.012),ebonyM,[0,YC,-hz+.006]);bake(tw,B(.012,H,D),ebony,[hx-.006,YC,0]);
 // top grille: brass slats
 for(let i=0;i<9;i++)bake(tw,B(.13,.003,.008),brassD,[-.01,Y0+H+.0005,-.12+i*.03]);
 bake(tw,B(.15,.002,.28),blackM,[-.01,Y0+H,-.0]);
 // front panel with deco arch window
 {const fw=W,fh=H;const s=new THREE.Shape(stepPts(fw,fh,.01,2).map(([x,y])=>V(x,y,0)));
  const ow=.156,oy0=-fh/2+.05,oy1=fh/2-.1;const hole=new THREE.Path();hole.moveTo(-ow/2,oy0);hole.lineTo(ow/2,oy0);hole.lineTo(ow/2,oy1);hole.absarc(0,oy1,ow/2,0,PI,false);hole.lineTo(-ow/2,oy0);s.holes.push(hole);
  bake(tw,extrude(s,.014,.002),ebony,[0,YC,hz-.012]);
  const ap=[[-ow/2,oy0],[ow/2,oy0],[ow/2,oy1]];for(let i=0;i<=20;i++){const a=i/20*PI;ap.push([Math.cos(a)*ow/2,oy1+Math.sin(a)*ow/2])}ap.push([-ow/2,oy0]);
  bake(tw,tube(ap.map(([x,y])=>[x,YC+y,hz+.0045]),.0028,100,6),brassP);
  const ap2=ap.map(([x,y])=>[x*1.12,y<oy1?(y===oy0?oy0-.012:y):oy1+(y-oy1)*1.12]);
  bake(tw,tube(ap2.map(([x,y])=>[x,YC+y,hz+.004]),.0012,100,5),brassD);
  M(new THREE.PlaneGeometry(.16,.4),glassM,[0,YC+.012,hz-.013],[0,0,0],tw);
  // nameplate + power eye on the front foot rail
  M(B(.06,.022,.003),new THREE.MeshStandardMaterial({map:eyeTex,metalness:1,roughness:.38}),[0,Y0+.026,hz+.004],[0,0,0],tw);
  M(SP(.0028,10),eyeM,[0,Y0+.025,hz+.0065],[0,0,0],tw)}
 // glass left side
 M(B(.004,H-.02,D-.02),glassM,[-hx+.004,YC,0],[0,0,0],tw);
 // brass edge strips + stepped corner caps + deco feet
 [[-1,1],[-1,-1],[1,1],[1,-1]].forEach(([sx,sz])=>{bake(tw,B(.009,H-.03,.009),brassA,[sx*(hx-.002),YC,sz*(hz-.002)]);
  [0,1].forEach(top=>{const y=top?Y0+H:Y0;const sy=top?1:-1;bake(tw,B(.028,.022,.028),brassA,[sx*(hx-.008),y-sy*.009,sz*(hz-.008)]);bake(tw,B(.018,.01,.018),brassP,[sx*(hx-.012),y+sy*.006,sz*(hz-.012)])});
  bake(tw,B(.05,.008,.05),brassA,[sx*(hx-.03),.016,sz*(hz-.035)]);bake(tw,B(.038,.012,.038),ebonyM,[sx*(hx-.03),.006,sz*(hz-.035)])});
 for(let i=0;i<4;i++)bake(tw,B(.003,.3,.003),brassP,[hx+.0005,YC,-.06+i*.04]);   // fluting on the solid right side
 // ---- interior ----
 const pcb=ctex(256,320,(x,w,h)=>{x.fillStyle='#150f1a';x.fillRect(0,0,w,h);x.strokeStyle='rgba(201,155,82,.35)';x.lineWidth=1.2;
   for(let i=0;i<70;i++){let px=rnd()*w,py=rnd()*h;x.beginPath();x.moveTo(px,py);for(let k=0;k<3;k++){if(rnd()<.5)px+=(rnd()-.5)*90;else py+=(rnd()-.5)*90;x.lineTo(px,py)}x.stroke()}
   x.fillStyle='#0a080c';x.fillRect(150,30,70,150);x.fillRect(20,190,200,26);x.fillStyle='rgba(201,155,82,.5)';for(let i=0;i<40;i++)x.fillRect(rnd()*w,rnd()*h,4,3);
   x.fillStyle='#eadfc8';x.font='10px JetBrains Mono, monospace';x.fillText('ARCANUM X-670',16,300);sigilDraw(x,80,90,48,'rgba(201,155,82,.55)',1)});
 M(B(.004,.32,.25),mat('#fff',.55,.3,{map:pcb,emissive:'#7fd9b8',emissiveMap:pcb,emissiveIntensity:.35}),[hx-.014,.27,-.05],[0,0,0],tw);
 // CPU block (axis along x)
 bake(tw,CY(.032,.032,.012,32),brassA,[hx-.025,.34,-.065],[0,0,PI/2]);
 const cpuSig=ctex(128,128,(x,w,h)=>{x.fillStyle='#000';x.fillRect(0,0,w,h);sigilDraw(x,64,64,58,'#fff',3);x.fillStyle='#fff';eyeGlyph(x,64,60,22,3)});
 M(new THREE.CircleGeometry(.026,32),new THREE.MeshStandardMaterial({color:'#050807',emissive:'#3cf2b0',emissiveMap:cpuSig,emissiveIntensity:2.4}),[hx-.032,.34,-.065],[0,-PI/2,0],tw);
 bake(tw,TO(.028,.0025,6,32),brassP,[hx-.032,.34,-.065],[0,PI/2,0]);
 // RAM
 const ramBody=mat('#1a1519',.45,.5);for(let i=0;i<4;i++){const z=.0+i*.013;bake(tw,B(.03,.12,.0055),ramBody,[hx-.03,.32,z]);bake(tw,B(.006,.122,.0058),brassD,[hx-.042,.32,z]);
  M(B(.003,.108,.0022),ramM,[hx-.0465,.32,z],[0,0,0],tw)}
 // GPU (horizontal, brass sigil backplate on top)
 const gx=hx-.075,gy=.2,gz=-.06;
 bake(tw,B(.12,.042,.26),mat('#121015',.4,.6),[gx,gy,gz]);
 const bp=ctex(256,512,(x,w,h)=>{x.fillStyle='#17120f';x.fillRect(0,0,w,h);for(let i=0;i<h;i+=2){x.fillStyle=`rgba(255,230,190,${rnd()*.04})`;x.fillRect(0,i,w,1)}x.strokeStyle='#c99b52';x.lineWidth=3;x.strokeRect(8,8,w-16,h-16);sigilDraw(x,w/2,h*.42,100,'#c99b52',3);eyeGlyph(x,w/2,h*.42,34,4);x.font='700 26px Cinzel, serif';x.textAlign='center';x.fillStyle='#c99b52';x.fillText('LUMEN',w/2,h*.85)});
 M(new THREE.PlaneGeometry(.118,.258),new THREE.MeshStandardMaterial({map:bp,metalness:.8,roughness:.4,emissive:'#f2c27a',emissiveMap:bp,emissiveIntensity:.18}),[gx,gy+.0235,gz],[-PI/2,0,0],tw);bake(tw,B(.12,.002,.26),brassD,[gx,gy+.022,gz]);
 M(B(.002,.006,.22),ringM,[gx-.061,gy+.006,gz],[0,0,0],tw);          // light bar facing the glass
 bake(tw,B(.0025,.004,.24),brassP,[gx-.061,gy-.012,gz]);bake(tw,B(.0025,.004,.24),brassP,[gx-.061,gy+.016,gz]);
 bake(tw,B(.004,.11,.02),steelM,[hx-.02,gy-.02,-hz+.02]);           // bracket
 // PSU shroud with nameplate and amber slit
 bake(tw,B(W-.02,.08,D-.03),ebony,[0,Y0+.054,-.005]);
 M(B(.002,.004,.3),ramM,[-hx+.012,Y0+.082,-.005],[0,0,0],tw);
 M(B(.002,.024,.1),new THREE.MeshStandardMaterial({map:ctex(512,128,(x,w,h)=>{engr(x,w,h);x.textAlign='center';x.font='700 54px Cinzel, Georgia, serif';x.fillText('RELIQUARY',w/2,h/2+18);x.lineWidth=3;x.strokeRect(6,6,w-12,h-12)}),metalness:1,roughness:.38}),[-hx+.011,Y0+.05,-.06],[0,-PI/2,0],tw);
 // bone-sleeved 24-pin bundle
 for(let i=0;i<6;i++)bake(tw,tube([[.04,.09,.08-i*.0045],[.05,.15,.085-i*.0045],[.075,.22,.08-i*.0045],[hx-.018,.27,.075-i*.004]],.0024,24,5),boneM);
 // radiator under the roof + two slim fans beneath it
 bake(tw,B(.15,.026,.3),mat('#151217',.6,.5),[-.012,Y0+H-.03,-.02]);
 for(let i=0;i<14;i++)bake(tw,B(.152,.022,.0015),steelM,[-.012,Y0+H-.03,-.16+i*.021]);
 [-.018,.012].forEach((x,i)=>bake(tw,B(.16,.008,.008),brassD,[-.012,Y0+H-.03,i?.135:-.175]));
 // reservoir
 const RX=-.048,RZ=.112,RY0=.105,RH=.21;
 bake(tw,CY(.034,.036,.03,32),brassA,[RX,RY0+.015,RZ]);
 bake(tw,CY(.031,.031,.014,32),brassP,[RX,RY0+RH+.035,RZ]);
 [.5,.85].forEach(f=>bake(tw,TO(.0285,.0018,6,32),brassP,[RX,RY0+.03+RH*f,RZ],[PI/2,0,0]));
 M(CY(.028,.028,RH,32,true),glassM,[RX,RY0+.03+RH/2,RZ],[0,0,0],tw);
 fluidTex=ctex(64,256,(x,w,h)=>{x.fillStyle='#2e2e2e';x.fillRect(0,0,w,h);const g=x.createLinearGradient(0,0,w,0);g.addColorStop(0,'rgba(0,0,0,.5)');g.addColorStop(.5,'rgba(255,255,255,.35)');g.addColorStop(1,'rgba(0,0,0,.5)');x.fillStyle=g;x.fillRect(0,0,w,h);
   for(let i=0;i<60;i++){x.fillStyle=`rgba(255,255,255,${.3+rnd()*.6})`;x.beginPath();x.arc(rnd()*w,rnd()*h,.8+rnd()*2.2,0,7);x.fill()}},{srgb:false});
 const fluid=M(CY(.0245,.0245,RH-.004,24),new THREE.MeshStandardMaterial({color:'#020504',emissive:'#3cf2b0',emissiveMap:fluidTex,emissiveIntensity:1.05,roughness:.1}),[RX,RY0+.03+RH/2,RZ],[0,0,0],tw);
 fluid.userData.fluid=1;
 // hard-line loop (glowing core + glass sheath)
 const runs=[
  [[RX,.16,RZ-.026],[RX,.16,.03],[-.04,.16,.03],[-.04,gy+.023,.03]],                              // res → GPU in
  [[-.04,gy+.023,-.15],[-.04,.34,-.15],[-.04,.34,-.065],[hx-.038,.34,-.065]],                       // GPU out → CPU
  [[hx-.045,.355,-.04],[hx-.045,.39,-.04],[.03,.39,-.04],[.03,Y0+H-.043,-.04]],                     // CPU → radiator
  [[-.07,Y0+H-.043,.1],[-.07,.42,.1],[RX,.42,.1],[RX,RY0+RH+.042,RZ]]];                            // radiator → reservoir
 const sheath=new THREE.MeshPhysicalMaterial({color:'#bfe9dc',roughness:.05,transparent:true,opacity:.08,clearcoat:1,depthWrite:false});
 runs.forEach(r=>{const core=hardline(r,.0048);const m=new THREE.Mesh(core,coolM);tw.add(m);tw.add(new THREE.Mesh(hardline(r,.0064),sheath));
  [r[0],r[r.length-1]].forEach((p,k)=>{const q=k?r[r.length-2]:r[1];const d=V(...q).sub(V(...p)).normalize();const f=new THREE.Mesh(CY(.0085,.0085,.012,16),brassP);f.position.set(...p).addScaledVector(d,.004);f.quaternion.setFromUnitVectors(V(0,1,0),d);f.updateMatrix();
   const g=f.geometry.toNonIndexed();g.applyMatrix4(f.matrix);const key=tw.uuid+brassP.uuid;if(!buckets.has(key))buckets.set(key,{g:tw,m:brassP,list:[]});buckets.get(key).list.push(g)})});
 // GPU water-block terminal
 [.03,-.15].forEach(z=>{bake(tw,B(.024,.012,.03),brassP,[-.04,gy+.028,z]);bake(tw,B(.026,.003,.032),blackM,[-.04,gy+.0225,z])});bake(tw,B(.008,.006,.17),brassD,[-.04,gy+.026,-.06]);
 // front rune fans
 const bladeTex=ctex(256,256,(x,w,h)=>{x.clearRect(0,0,w,h);x.translate(w/2,h/2);for(let i=0;i<9;i++){x.save();x.rotate(i/9*PI*2);x.beginPath();x.moveTo(22,-6);x.bezierCurveTo(60,-30,110,-20,122,8);x.bezierCurveTo(100,10,60,16,22,10);x.closePath();
   x.fillStyle='rgba(20,16,22,.88)';x.fill();x.strokeStyle='rgba(242,165,65,.55)';x.lineWidth=2;x.stroke();x.restore()}
   x.beginPath();x.arc(0,0,30,0,7);x.fillStyle='#120e14';x.fill();x.strokeStyle='#c99b52';x.lineWidth=3;x.stroke();x.fillStyle='#c99b52';eyeGlyph(x,0,-2,16,2)},{srgb:true});
 const runeTex=ctex(256,256,(x,w,h)=>{x.clearRect(0,0,w,h);x.strokeStyle='#fff';x.fillStyle='#fff';x.lineWidth=2;x.beginPath();x.arc(w/2,h/2,120,0,7);x.stroke();x.beginPath();x.arc(w/2,h/2,104,0,7);x.stroke();
   x.font='16px serif';x.textAlign='center';x.textBaseline='middle';const g='ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗ';for(let i=0;i<20;i++){const a=i/20*PI*2;x.save();x.translate(w/2+Math.cos(a)*112,h/2+Math.sin(a)*112);x.rotate(a+PI/2);x.fillText(g[i],0,0);x.restore()}
   for(let i=0;i<6;i++){const a=i/6*PI*2;x.beginPath();x.moveTo(w/2+Math.cos(a)*36,h/2+Math.sin(a)*36);x.lineTo(w/2+Math.cos(a)*100,h/2+Math.sin(a)*100);x.stroke();x.beginPath();x.arc(w/2+Math.cos(a)*68,h/2+Math.sin(a)*68,4,0,7);x.fill()}},{srgb:true});
 const bladeM=new THREE.MeshStandardMaterial({map:bladeTex,transparent:true,roughness:.4,metalness:.3,depthWrite:false,side:THREE.DoubleSide});
 const runeM=new THREE.MeshBasicMaterial({map:runeTex,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false,color:new THREE.Color('#3cf2b0').multiplyScalar(1.6)});
 const fr=.056;
 [.115,.235,.355].forEach((y,i)=>{const f=grp(0,y+Y0-.02,hz-.03,tw);
  const fs=new THREE.Shape(rrPts(.124,.124,.012));fs.holes.push(new THREE.Path().absarc(0,0,fr+.002,0,PI*2,true));bake(f,extrude(fs,.02,0),blackM,[0,0,-.02]);
  M(TO(fr+.001,.0026,8,48),ringM,[0,0,.001],[0,0,0],f);
  const bl=M(new THREE.CircleGeometry(fr,32),bladeM,[0,0,-.006],[0,0,i*.7],f);
  const ru=M(new THREE.CircleGeometry(fr*.98,32),runeM,[0,0,-.003],[0,0,0],f);
  bake(f,B(.004,fr*2,.004),blackM,[0,0,-.019]);bake(f,B(fr*2,.004,.004),blackM,[0,0,-.019]);
  fans.push({bl,ru,sp:5+i*.7})});
 // rear exhaust fan visible through the glass
 {const f=grp(-.005,.36,-hz+.03,tw);f.rotation.y=PI;const fs=new THREE.Shape(rrPts(.124,.124,.012));fs.holes.push(new THREE.Path().absarc(0,0,fr+.002,0,PI*2,true));bake(f,extrude(fs,.016,0),blackM,[0,0,-.016]);
  M(TO(fr+.001,.0024,8,48),ringM,[0,0,.001],[0,0,0],f);const bl=M(new THREE.CircleGeometry(fr,32),bladeM,[0,0,-.006],[0,0,0],f);const ru=M(new THREE.CircleGeometry(fr*.98,32),runeM,[0,0,-.003],[0,0,0],f);fans.push({bl,ru,sp:4})}
 // inner glow strip along the front pillar
 M(B(.002,.36,.002),coolM,[-hx+.012,YC,hz-.02],[0,0,0],tw);
}

/* =====================================================================
   KEYBOARD — 75% layout, bone + black sculpted caps, glowing rune keys
   ===================================================================== */
const kb=grp(-.2,.794,.212);kb.rotation.x=.055;
{const U=.01905;
 const rows=[
  [['Esc',1,'G'],['F1',1,'k'],['F2',1,'k'],['F3',1,'k'],['F4',1,'k'],['F5',1,'b'],['F6',1,'b'],['F7',1,'b'],['F8',1,'b'],['F9',1,'k'],['F10',1,'k'],['F11',1,'k'],['F12',1,'k'],['Ins',1,'k'],['Del',1,'k'],['moon',1,'G']],
  [['`',1,'b'],['1',1,'b'],['2',1,'b'],['3',1,'b'],['4',1,'b'],['5',1,'b'],['6',1,'b'],['7',1,'b'],['8',1,'b'],['9',1,'b'],['0',1,'b'],['-',1,'b'],['=',1,'b'],['⌫',2,'k'],['Home',1,'k']],
  [['Tab',1.5,'k'],...'QWERTYUIOP[]'.split('').map(c=>[c,1,'b']),['\\',1.5,'k'],['PgUp',1,'k']],
  [['Caps',1.75,'k'],...'ASDFGHJKL;\''.split('').map(c=>[c,1,'b']),['enter',2.25,'G'],['PgDn',1,'k']],
  [['Shift',2.25,'k'],...'ZXCVBNM,./'.split('').map(c=>[c,1,'b']),['Shift',1.75,'k'],['up',1,'G'],['End',1,'k']],
  [['Ctrl',1.25,'k'],['sigil',1.25,'k'],['Alt',1.25,'k'],['',6.25,'b'],['Alt',1,'k'],['fn',1,'G'],['Ctrl',1,'k'],['←',1,'k'],['↓',1,'k'],['→',1,'k']]];
 const prof=[[.0118,.16],[.0108,.12],[.0094,.06],[.0092,0],[.0096,-.07],[.0096,-.1]];
 const CW=64,CN=16;const cells=[];let ci=0;
 rows.forEach(r=>r.forEach(k=>{k.cell=ci++}));const BL=127;
 function atlas(mode){return ctex(1024,512,(x,w,h)=>{const bg=mode==='b'?'#b3a588':mode==='k'?'#1a171c':'#000';x.fillStyle=bg;x.fillRect(0,0,w,h);
   rows.forEach(r=>r.forEach(([l,wu,t],i)=>{const c=r[i].cell,cx=(c%CN)*CW+CW/2,cy=((c/CN)|0)*CW+CW/2;if(mode!=='g'&&t==='G'&&mode!=='k')return;
     const ink=mode==='b'?'#2a1d3a':mode==='k'?'#d9ccb0':'#000';
     if(t==='G'){if(mode==='k')return;
       const col=(l==='Esc'||l==='fn')?'#ff3b4a':'#f2a541';x.strokeStyle=col;x.fillStyle=col;x.lineWidth=3.2;x.lineCap='round';
       if(l==='Esc')eyeGlyph(x,cx,cy-2,17,3);
       else if(l==='moon'){x.beginPath();x.arc(cx,cy,15,0,7);x.stroke();x.beginPath();x.arc(cx,cy,10,PI*.5,PI*1.5);x.arc(cx-5,cy,9,PI*1.5,PI*.5,true);x.fill()}
       else if(l==='enter'){x.beginPath();x.moveTo(cx+14,cy-14);x.lineTo(cx+14,cy+6);x.lineTo(cx-12,cy+6);x.stroke();x.beginPath();x.moveTo(cx-4,cy-2);x.lineTo(cx-13,cy+6);x.lineTo(cx-4,cy+14);x.stroke();x.beginPath();x.arc(cx-2,cy-8,4,0,7);x.stroke()}
       else if(l==='up'){x.beginPath();x.moveTo(cx,cy-15);x.lineTo(cx+14,cy+11);x.lineTo(cx-14,cy+11);x.closePath();x.stroke();x.beginPath();x.arc(cx,cy+3,3,0,7);x.fill()}
       else if(l==='fn'){x.beginPath();for(let k=0;k<=5;k++){const a=-PI/2+k*PI*4/5;x[k?'lineTo':'moveTo'](cx+Math.cos(a)*15,cy+Math.sin(a)*15)}x.stroke();x.beginPath();x.arc(cx,cy,17,0,7);x.lineWidth=1.5;x.stroke()}
       return}
     if(mode==='g')return;
     x.fillStyle=ink;x.textAlign='center';x.textBaseline='middle';
     if(l==='sigil'){x.strokeStyle=ink;x.lineWidth=2;x.beginPath();x.arc(cx,cy,11,0,7);x.stroke();x.beginPath();x.moveTo(cx,cy-11);x.lineTo(cx,cy+11);x.moveTo(cx-11,cy);x.lineTo(cx+11,cy);x.stroke();return}
     x.font=`${l.length>2?600:500} ${l.length>3?13:l.length>1?15:22}px JetBrains Mono, Consolas, monospace`;x.fillText(l,cx,cy+1)}))},{srgb:mode!=='g'})}
 const capMs={b:new THREE.MeshPhysicalMaterial({map:atlas('b'),roughness:.72,clearcoat:.08,clearcoatRoughness:.7}),
   k:new THREE.MeshPhysicalMaterial({map:atlas('k'),roughness:.5,clearcoat:.2,clearcoatRoughness:.5}),
   G:new THREE.MeshStandardMaterial({color:'#18151a',roughness:.45,emissive:'#ffffff',emissiveMap:atlas('g'),emissiveIntensity:2.4})};
 const lists={b:[],k:[],G:[]};
 const totalW=16*U,top0=-2.5*U-.003;
 rows.forEach((r,ri)=>{let xu=0;const [ch,tilt]=prof[ri];const z=top0+ri*U+(ri>0?.004:0);
  r.forEach(([l,wu,t,],i)=>{const cell=r[i].cell;const w=wu*U-.0016,d=U-.0016;let g=new RoundedBoxGeometry(w,ch,d,2,.0016);if(g.index)g=g.toNonIndexed();
   const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;const topW=.0122,cu=(cell%CN)/CN,cv=1-((cell/CN|0)+1)/8;
   for(let k=0;k<p.count;k++){let X=p.getX(k),Y=p.getY(k),Z=p.getZ(k);const tt=(Y+ch/2)/ch;const ny=n.getY(k);
     X-=Math.sign(X)*tt*.0026;Z-=Math.sign(Z)*tt*.0028+(Z<0?tt*.0006:0);
     if(tt>.9){const xn=Math.min(1,Math.abs(X)/(w/2-.0026));Y-=.0007*(1-xn*xn)}
     p.setXYZ(k,X,Y,Z);
     if(ny>.6){const u=Math.min(1,Math.max(0,X/topW+.5)),v=Math.min(1,Math.max(0,-Z/topW+.5));uv.setXY(k,cu+(.06+u*.88)/CN,cv+(.06+v*.88)/8)}
     else uv.setXY(k,(BL%CN+.5)/CN,1-((BL/CN|0)+.5)/8)}
   g.computeVertexNormals();
   _o.position.set(-totalW/2+(xu+wu/2)*U,.0215+ch/2,z);_o.rotation.set(tilt,0,0);_o.scale.set(1,1,1);_o.updateMatrix();g.applyMatrix4(_o.matrix);
   lists[t].push(g);xu+=wu})});
 const glowKeys=new THREE.Mesh(mergeList(lists.G),capMs.G);kb.add(glowKeys);
 kb.add(new THREE.Mesh(mergeList(lists.b),capMs.b));kb.add(new THREE.Mesh(mergeList(lists.k),capMs.k));
 kb.userData.glow=glowKeys;
 // case: black body, brass plate, brass band
 const KW=totalW+.022,KD=6*U+.004+.02;
 bake(kb,RB(KW,.02,KD,.006,3),ebony,[0,.01,-.0007]);
 bake(kb,RB(KW+.003,.0045,KD+.003,.002),brassP,[0,.0125,-.0007]);
 bake(kb,B(totalW+.006,.002,6*U+.008),brassA,[0,.0205,-.0007]);
 bake(kb,B(.05,.0015,.006),brassP,[0,.0205,-KD/2+.002]);
 bake(kb,B(KW-.02,.003,.008),blackM,[0,.0015,KD/2-.02]);                 // rubber foot strip
 [-1,1].forEach(s=>bake(kb,B(.03,.008,.01),blackM,[s*(KW/2-.03),.0,-KD/2+.012]));
}
/* coiled aviator cable */
{const pts=[];const ax=V(-.37,.802,.12),bx=V(-.43,.802,-.06);const dir=bx.clone().sub(ax),L=dir.length();dir.normalize();const side=V(dir.z,0,-dir.x);
 const N=26,seg=N*12;for(let i=0;i<=seg;i++){const f=i/seg,a=f*N*PI*2;pts.push(ax.clone().addScaledVector(dir,f*L).addScaledVector(side,Math.cos(a)*.0065).add(V(0,Math.sin(a)*.0065,0)))}
 const coil=new THREE.CatmullRomCurve3(pts);bake(desk,new THREE.TubeGeometry(coil,seg,.0021,5,false),mat('#e2d6bd',.55));
 bake(desk,tube([[-.31,.8,.138],[-.34,.797,.135],[-.37,.802,.12]],.0024,12,6),mat('#e2d6bd',.55));
 // aviator connector
 const q=new THREE.Quaternion().setFromUnitVectors(V(0,1,0),dir);const e=new THREE.Euler().setFromQuaternion(q);
 bake(desk,CY(.0062,.0062,.022,16),brassP,[bx.x+dir.x*.011,bx.y,bx.z+dir.z*.011],[e.x,e.y,e.z]);
 bake(desk,CY(.0072,.0072,.006,16),brassA,[bx.x+dir.x*.016,bx.y,bx.z+dir.z*.016],[e.x,e.y,e.z]);
 bake(desk,tube([[bx.x+dir.x*.024,bx.y,bx.z+dir.z*.024],[-.46,.795,-.14],[-.44,.794,-.26],[-.3,.796,-.33],[.2,.796,-.35],[.42,.8,-.34],[.48,.83,-.29]],.0024,64,6),mat('#e2d6bd',.55))}

/* ---------- ritual-circle desk mat ---------- */
{const W=.86,D=.3;const tex=ctex(1536,536,(x,w,h)=>{x.fillStyle='#120c16';x.fillRect(0,0,w,h);
  for(let i=0;i<w*h/22;i++){x.fillStyle=`rgba(${rnd()<.5?'0,0,0':'234,223,200'},${rnd()*.06})`;x.fillRect(rnd()*w,rnd()*h,1.5,1.5)}
  const ring=(cx,cy,R,a=.5)=>{x.strokeStyle=`rgba(214,170,96,${a})`;x.lineWidth=3;[1,.93,.62,.58].forEach(k=>{x.beginPath();x.arc(cx,cy,R*k,0,7);x.stroke()});
    x.fillStyle=`rgba(201,155,82,${a*.9})`;x.font=`${R*.055|0}px serif`;x.textAlign='center';x.textBaseline='middle';const g='ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
    for(let i=0;i<48;i++){const an=i/48*PI*2;x.save();x.translate(cx+Math.cos(an)*R*.965,cy+Math.sin(an)*R*.965);x.rotate(an+PI/2);x.fillText(g[i%24],0,0);x.restore()}
    x.beginPath();for(let i=0;i<=7;i++){const an=-PI/2+i*PI*6/7;x[i?'lineTo':'moveTo'](cx+Math.cos(an)*R*.93,cy+Math.sin(an)*R*.93)}x.stroke();
    for(let i=0;i<7;i++){const an=-PI/2+i*PI*2/7;x.beginPath();x.arc(cx+Math.cos(an)*R*.62,cy+Math.sin(an)*R*.62,R*.05,0,7);x.stroke()}
    for(let i=0;i<900;i++){const an=rnd()*PI*2,r=R*(.62+rnd()*.31);x.fillStyle=`rgba(201,155,82,${rnd()*.25})`;x.fillRect(cx+Math.cos(an)*r,cy+Math.sin(an)*r,1.6,1.6)}};
  ring(w*.43,h/2,h*.62,.75);ring(w*.84,h/2,h*.42,.9);
  x.strokeStyle='rgba(234,223,200,.5)';x.fillStyle='rgba(234,223,200,.5)';eyeGlyph(x,w*.84,h/2-4,h*.11,2);
  x.setLineDash([6,5]);x.strokeStyle='rgba(201,155,82,.55)';x.lineWidth=2;x.strokeRect(12,12,w-24,h-24);x.setLineDash([]);
  x.fillStyle='rgba(201,155,82,.6)';x.font='600 18px Cinzel, Georgia, serif';x.textAlign='left';x.fillText('·  OPUS  ·  MMXXVI  ·',30,h-26);
  for(let i=0;i<8;i++){const ph=i/7;x.beginPath();x.arc(w-260+i*30,34,9,0,7);x.strokeStyle='rgba(201,155,82,.5)';x.lineWidth=1.5;x.stroke();x.beginPath();x.arc(w-260+i*30,34,9,-PI/2,PI/2,ph>.5);x.fill()}},{});
 const s=new THREE.Shape(rrPts(W,D,.018,0,0,6).map(([a,b])=>V(a,b,0)));const g=extrude(s,.0025,.0008);
 const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/W+.5,p.getY(i)/D+.5);
 const m=new THREE.Mesh(g,mat('#fff',.95,0,{map:tex}));m.rotation.x=-PI/2;m.position.set(-.04,.7908,.225);desk.add(m)}

/* ---------- sculpted mouse ---------- */
{const ms=grp(.27,.7935,.235,desk,-.12);let g=new THREE.SphereGeometry(1,40,24);const p=g.attributes.position;
 for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(y<0)y*=.15;const hump=1+.35*Math.max(0,-z)-.25*Math.max(0,z)**2;y*=hump;x*=1-.18*Math.max(0,z);p.setXYZ(i,x*.031,y*.019,z*.058)}
 g.computeVertexNormals();bake(ms,g,new THREE.MeshPhysicalMaterial({color:'#141117',roughness:.4,clearcoat:.5,clearcoatRoughness:.35}));
 bake(ms,B(.0012,.006,.05),mat('#050405',.8),[0,.017,.03]);
 bake(ms,CY(.0055,.0055,.006,16),brassP,[0,.019,.032],[0,0,PI/2]);
 bake(ms,TO(.031,.0016,6,40,PI*.9),brassP,[0,.002,-.004],[PI/2,0,PI*.05]);
 M(new THREE.CircleGeometry(.0065,24),new THREE.MeshStandardMaterial({color:'#000',emissive:'#3cf2b0',emissiveMap:null,emissiveIntensity:1.6,transparent:true,opacity:.9}),[0,.0255,-.018],[-PI/2+.35,0,0],ms)}

/* ---------- headphones on a brass deco stand ---------- */
{const hs=grp(-.88,.79,.2,desk,.5);
 bake(hs,CY(.055,.06,.012,40),ebony,[0,.006,0]);bake(hs,CY(.045,.05,.008,40),brassA,[0,.016,0]);bake(hs,TO(.058,.002,6,40),brassP,[0,.012,0],[PI/2,0,0]);
 bake(hs,CY(.007,.009,.27,16),brassA,[0,.15,0]);[.07,.16].forEach(y=>bake(hs,CY(.012,.012,.006,16),brassP,[0,y,0]));
 bake(hs,TO(.04,.006,8,24,PI),brassA,[0,.285,0]);
 const leather=mat('#1c1418',.75,0),cup=mat('#120e12',.35,.4);
 bake(hs,TO(.083,.011,10,40,PI),leather,[0,.235,0]);bake(hs,TO(.092,.004,6,40,PI),brassP,[0,.237,0]);
 [-1,1].forEach(s=>{bake(hs,TO(.012,.003,6,16,PI),brassP,[s*.083,.225,0],[0,PI/2,0]);
  bake(hs,CY(.046,.046,.03,32),cup,[s*.084,.17,0],[0,0,PI/2]);bake(hs,TO(.042,.012,10,32),leather,[s*.066,.17,0],[0,PI/2,0]);
  bake(hs,CY(.032,.032,.004,32),brassP,[s*.1,.17,0],[0,0,PI/2]);
  M(new THREE.CircleGeometry(.024,24),eyeM.clone(),[s*.1025,.17,0],[0,s*PI/2,0],hs).material.emissiveIntensity=.25})}

/* ---------- cable runs to the tower and down to the floor ---------- */
{const cm=mat('#0d0b0f',.55,.1),sl=mat('#1d1620',.7);
 bake(desk,tube([[-.2,1.0,-.245],[-.2,.82,-.25],[-.15,.796,-.3],[.2,.797,-.34],[.4,.8,-.33],[.47,.84,-.29]],.0045,64,6),cm);
 bake(desk,tube([[.97,.95,-.25],[.96,.82,-.29],[.88,.797,-.35],[.65,.798,-.355],[.52,.84,-.31]],.004,40,6),cm);
 bake(desk,tube([[.46,.88,-.3],[.53,.82,-.37],[.58,.79,-.386],[.6,.6,-.386],[.59,.1,-.384],[.45,.012,-.38],[-.3,.01,-.38],[-1.0,.02,-.38],[-1.1,.25,-.39]],.0065,96,8),sl);
}

flush();

/* ---------- animation ---------- */
const glowK=kb.userData.glow.material;let flick=0;
const fluidMesh=tw.children.find(o=>o.userData.fluid);
function apply(t){const b=(Math.sin(t*.55)+1)/2;
  ringM.emissive.copy(GREEN).lerp(AMBER,b*.45);ringM.emissiveIntensity=2.2+Math.sin(t*1.1)*.5;
  coolM.emissiveIntensity=1.4+Math.sin(t*1.7)*.35;
  ramM.emissiveIntensity=1.25+Math.sin(t*2.2)*.35;
  eyeM.emissiveIntensity=2.2+Math.sin(t*1.4)*1;
  runeM.color.copy(GREEN).lerp(AMBER,b*.35).multiplyScalar(1.4+Math.sin(t*1.1)*.3)}
const runeM=fans[0].ru.material;
apply(0);
function update(t,dt){if(reduce)return;
  for(const f of fans){f.bl.rotation.z-=dt*f.sp;f.ru.rotation.z+=dt*.25}
  if(fluidTex){fluidTex.offset.y=(fluidTex.offset.y-dt*.05)%1}
  apply(t);
  if(flick<=0&&Math.random()<dt*.12)flick=.35+Math.random()*.4;
  if(flick>0){flick-=dt;glowK.emissiveIntensity=Math.random()<.5?.4:2.4}else glowK.emissiveIntensity=2.2+Math.sin(t*.9)*.35}
return {monitor:mon,tower:tw,keyboard:kb,update,monitorLight:monL}}
