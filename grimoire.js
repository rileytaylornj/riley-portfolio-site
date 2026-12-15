/* grimoire.js — glowing leather-bound project tomes for the bookshelf.
   export buildShelfBooks(ctx) -> {items:[{group,book,open(p),setHover(b),inner,light}], slot, update(t,dt)}
   export shelfLayout(n,shW) -> placements (books 0..1 showcase on eye-level row 2, books 2+ flow into zones)
   Everything is original procedural art (canvas textures), no external assets. */
import {mergeGeometries} from './vendor/three/addons/utils/BufferGeometryUtils.js';

/* Sample data (placeholder projects — replace with real ones; add more entries and the shelf grows). */
export const SAMPLE_BOOKS = [
  {t:'Sigil', y:'2026', c:'#4a1a26', g:'#3cf2b0', a:'eye',   tag:'Sample: a generative logo maker that draws a sigil from your name.', stack:['TypeScript','Canvas','Vite']},
  {t:'Ledger',y:'2026', c:'#1c2a3c', g:'#f2a541', a:'rings', tag:'Sample: a budgeting app that only opens after sundown.',            stack:['React','SQLite','Node']}
];

/* ---------------- layout ---------------- */
// Shelf-local coordinates (BS group). Board tops = shelfY[row]+.02. Interior x ≈ ±.77, z ≈ ±.2.
export const ZONES = [            // where books 2+ flow, in order; the empty slot follows the last book
  {row:2, x0:.42,  x1:.75},       // eye level, right of the showcase
  {row:3, x0:-.75, x1:.36},
  {row:1, x0:-.75, x1:.16},
  {row:0, x0:-.75, x1:.75}
];
export function bookDims(i){
  if(i===0)return {W:.235,H:.322,T:.086};
  if(i===1)return {W:.226,H:.308,T:.094};
  return {W:.21+((i*5)%3)*.01, H:.29+((i*7)%4)*.012, T:.066+((i*3)%3)*.009};
}
export function shelfLayout(n, shelfY=[.08,.6,1.1,1.6,2.1,2.53], shD=.42){
  const top=r=>shelfY[r]+.02, out={books:[],slot:null,fillers:[],lectern:null};
  const front=shD/2;
  // showcase
  if(n>0){const d=bookDims(0);out.books.push({i:0,mode:'lectern',x:-.13,y:top(2)+.034,z:-.005,rotY:0,tilt:.3,...d});
    out.lectern={x:-.13,y:top(2),z:-.005,tilt:.3,W:d.W,T:d.T}}
  if(n>1){const d=bookDims(1);out.books.push({i:1,mode:'angled',x:.215,y:top(2),z:-.01,rotY:Math.PI/2-.9,...d})}
  // flow
  let zi=0,x=ZONES[0].x0;
  const place=(w)=>{while(zi<ZONES.length&&x+w>ZONES[zi].x1){zi++;if(zi<ZONES.length)x=ZONES[zi].x0}
    if(zi>=ZONES.length){zi=ZONES.length-1;x=ZONES[zi].x0}const z=ZONES[zi];const p={row:z.row,x:x+w/2,y:top(z.row)};x+=w;return p};
  for(let i=2;i<n;i++){const d=bookDims(i);const w=d.T+.008;const p=place(w);
    out.books.push({i,mode:'standing',x:p.x,y:p.y,z:front-.03-d.W/2-.014,rotY:Math.PI/2,...d})}
  const sp=place(.11);out.slot={x:sp.x,y:sp.y,z:front-.03-.115-.014,w:.085,h:.31,d:.23,row:sp.row};
  // plain filler books fill what is left of each zone that has been touched + every later zone
  let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const fillZone=(z,from)=>{let fx=from+.012;while(true){const w=.024+r()*.026,h=.22+r()*.1;if(fx+w>z.x1-.004)break;
      out.fillers.push({x:fx+w/2,y:top(z.row),z:-.02,w,h,d:.2+r()*.03,c:(r()*6)|0});fx+=w+.002+(r()<.15?.004:0)}
    // last one leans
    if(z.x1-fx>.06){const w=.03,h=.27;out.fillers.push({x:fx+.07,y:top(z.row),z:-.02,w,h,d:.2,c:2,lean:-.33})}};
  ZONES.forEach((z,k)=>{if(k<zi)return;if(k===zi)fillZone(z,x);else if(z.row!==0)fillZone(z,z.x0)});
  // row 0: a couple of big folios lying flat + a short run of standing ones (only if row 0 untouched)
  if(zi<3){[[-.5,0],[-.5,1],[-.5,2]].forEach(([fx,k])=>out.fillers.push({x:fx,y:top(0)+.025+k*.05,z:0,w:.36-k*.03,h:.05,d:.27-k*.02,c:(k+3)%6,flat:true,rot:(k-1)*.08}))}
  return out;
}

/* ---------------- tiny utils ---------------- */
const rng=seed=>{let s=seed%2147483647||1;return()=>(s=(s*16807)%2147483647)/2147483647};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const sstep=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c}
function hexA(hex,a){const n=parseInt(hex.slice(1),16);return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`}
function shade(hex,f){const n=parseInt(hex.slice(1),16);const ch=k=>clamp(Math.round((n>>k&255)*f),0,255);return `rgb(${ch(16)},${ch(8)},${ch(0)})`}
const roman=n=>{n=+n;if(!n)return '';const m=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];let s='';for(const [v,k] of m)while(n>=v){s+=k;n-=v}return s};

/* monochrome version of the site's glyph set (lock, chart, net, eye, rings, moons, circuit, stars, waves, dots, tri) */
export function glyphMono(x,a,cx,cy,s,col,lw){
  x.save();x.strokeStyle=x.fillStyle=col;x.lineWidth=lw||Math.max(1.5,s*.05);x.lineCap='round';x.lineJoin='round';
  const ln=()=>x.stroke(),fl=()=>x.fill(),circ=(X,Y,r)=>{x.beginPath();x.arc(X,Y,r,0,7)};
  if(a==='eye'){x.beginPath();x.moveTo(cx,cy-s*.6);x.lineTo(cx+s*.5,cy+s*.3);x.lineTo(cx-s*.5,cy+s*.3);x.closePath();ln();
    x.beginPath();x.moveTo(cx-s*.3,cy+.05*s);x.quadraticCurveTo(cx,cy-s*.2,cx+s*.3,cy+.05*s);x.quadraticCurveTo(cx,cy+s*.3,cx-s*.3,cy+.05*s);ln();circ(cx,cy+.05*s,s*.08);fl()}
  else if(a==='lock'){x.beginPath();x.moveTo(cx-s*.22,cy-s*.05);x.lineTo(cx-s*.22,cy-s*.28);x.arc(cx,cy-s*.28,s*.22,Math.PI,0);x.lineTo(cx+s*.22,cy-s*.05);ln();
    x.beginPath();x.rect(cx-s*.38,cy-s*.05,s*.76,s*.58);ln();circ(cx,cy+s*.17,s*.08);fl();x.beginPath();x.moveTo(cx,cy+s*.2);x.lineTo(cx,cy+s*.38);ln()}
  else if(a==='chart'){x.beginPath();x.moveTo(cx-s*.45,cy-s*.55);x.lineTo(cx-s*.45,cy+s*.45);x.lineTo(cx+s*.5,cy+s*.45);ln();
    [[-.27,.12,.32,.04,.38],[-.07,-.02,.2,-.1,.26],[.13,-.08,.06,-.14,.12],[.33,-.42,-.12,-.5,-.04]].forEach(([dx,t,bt,wt,wb])=>{x.beginPath();x.moveTo(cx+s*dx,cy+s*wt);x.lineTo(cx+s*dx,cy+s*wb);ln();x.fillRect(cx+s*(dx-.06),cy+s*t,s*.12,s*(bt-t))})}
  else if(a==='net'){const nd=[[0,-.5],[.46,-.08],[.28,.46],[-.28,.46],[-.46,-.08]].map(([u,v])=>[cx+u*s,cy+v*s]);
    x.beginPath();nd.forEach(([X,Y],i)=>i?x.lineTo(X,Y):x.moveTo(X,Y));x.closePath();ln();
    x.beginPath();nd.forEach(([X,Y])=>{x.moveTo(cx,cy);x.lineTo(X,Y)});ln();
    nd.forEach(([X,Y])=>{circ(X,Y,s*.075);fl()});circ(cx,cy,s*.15);ln();circ(cx,cy,s*.06);fl()}
  else if(a==='rings'){[.5,.36,.22].forEach(r=>{circ(cx,cy,s*r);ln()});circ(cx,cy,s*.08);fl()}
  else if(a==='moons'){[-1,0,1].forEach(k=>{const y=cy+k*s*.55;circ(cx,y,s*.2);if(k===0)fl();else{ln();x.beginPath();x.arc(cx,y,s*.2,-Math.PI/2,Math.PI/2,k<0);fl()}})}
  else if(a==='circuit'){x.beginPath();x.moveTo(cx,cy-s*.7);x.lineTo(cx,cy-s*.2);x.lineTo(cx+s*.3,cy+s*.1);x.lineTo(cx+s*.3,cy+s*.6);x.moveTo(cx,cy-s*.2);x.lineTo(cx-s*.3,cy+s*.1);x.lineTo(cx-s*.3,cy+s*.7);ln();
    [[cx,cy-s*.7],[cx+s*.3,cy+s*.6],[cx-s*.3,cy+s*.7],[cx,cy-s*.2]].forEach(([X,Y])=>{circ(X,Y,s*.07);fl()})}
  else if(a==='stars'){[-.7,0,.7].forEach(k=>{const y=cy+k*s*.75,r=s*(k?.16:.28);x.beginPath();for(let i=0;i<8;i++){const g=i*Math.PI/4,rr=i%2?r*.3:r;x.lineTo(cx+Math.sin(g)*rr,y-Math.cos(g)*rr)}x.closePath();fl()})}
  else if(a==='waves'){for(let k=-2;k<=2;k++){const y=cy+k*s*.28;x.beginPath();x.moveTo(cx-s*.4,y);x.quadraticCurveTo(cx-s*.2,y-s*.16,cx,y);x.quadraticCurveTo(cx+s*.2,y+s*.16,cx+s*.4,y);ln()}}
  else if(a==='dots'){for(let r=0;r<9;r++)for(let c=0;c<3;c++){const d=1-Math.abs(r-4)/5;circ(cx+(c-1)*s*.25,cy+(r-4)*s*.16,s*.05*d+1);fl()}circ(cx,cy,s*.14);ln()}
  else{x.beginPath();x.moveTo(cx,cy-s*.6);x.lineTo(cx+s*.42,cy+s*.12);x.lineTo(cx-s*.42,cy+s*.12);x.closePath();ln();x.beginPath();x.moveTo(cx,cy+s*.6);x.lineTo(cx+s*.42,cy-s*.12);x.lineTo(cx-s*.42,cy-s*.12);x.closePath();ln();circ(cx,cy,s*.09);fl()}
  x.restore()}

/* original procedural runes: a stave + branches chosen from bits of a seed */
function rune(x,seed,cx,cy,s,col,lw){
  let b=(seed*2654435761>>>0)^(seed*40503);if(((b>>1)&31)===0)b|=10;
  x.save();x.strokeStyle=col;x.fillStyle=col;x.lineWidth=lw;x.lineCap='round';x.beginPath();
  const h=s/2,w=s*.32;x.moveTo(cx,cy-h);x.lineTo(cx,cy+h);
  if(b&2){x.moveTo(cx,cy-h*.55);x.lineTo(cx+w,cy-h*.95)}
  if(b&4){x.moveTo(cx,cy-h*.2);x.lineTo(cx-w,cy-h*.6)}
  if(b&8){x.moveTo(cx,cy+h*.15);x.lineTo(cx+w,cy+h*.55)}
  if(b&16){x.moveTo(cx-w*.8,cy);x.lineTo(cx+w*.8,cy)}
  if(b&32){x.moveTo(cx-w,cy-h);x.lineTo(cx,cy-h*.6);x.lineTo(cx+w,cy-h)}
  x.stroke();
  if(b&64){x.beginPath();x.arc(cx,cy+h*.55,s*.09,0,7);x.stroke()}
  if(b&128){x.beginPath();x.arc(cx+w*.9,cy+h*.05,s*.05,0,7);x.fill()}
  x.restore()}

/* ---------------- leather ---------------- */
let _grain=null;
function grainTiles(){if(_grain)return _grain;const r=rng(1234);_grain=[0,1].map(light=>{const c=canvas(256,256),x=c.getContext('2d'),d=x.createImageData(256,256);
  for(let k=0;k<d.data.length;k+=4){const v=r();const a=v<.16?(.2+r()*.8):0;d.data[k]=d.data[k+1]=d.data[k+2]=light?255:0;d.data[k+3]=a*(light?150:255)}
  // a little pebbling: soft cells
  x.putImageData(d,0,0);return c});return _grain}
function leatherPlan(w,h,seed,edges={l:1,r:1,t:1,b:1}){
  const r=rng(seed),P={mott:[],grain:[],wr:[],sc:[],wear:[],edges};
  for(let i=0;i<70;i++)P.mott.push([r()*w,r()*h,(.04+r()*.22)*Math.max(w,h),r()<.45,r()]);
  for(let i=0;i<(w*h/1800|0);i++){const pts=[[r()*w,r()*h]];const a0=r()*6.28;const L=4+(r()*6|0);let a=a0;for(let k=0;k<L;k++){a+=(r()-.5)*1.2;const [px,py]=pts[pts.length-1];const st=3+r()*7;pts.push([px+Math.cos(a)*st,py+Math.sin(a)*st])}P.wr.push([pts,.6+r()*1.5,r()])}
  for(let i=0;i<(w*h/9000|0)+6;i++){const x0=r()*w,y0=r()*h,a=r()*6.28,L=10+r()*60;P.sc.push([x0,y0,x0+Math.cos(a)*L,y0+Math.sin(a)*L,.4+r()*1.1,r()])}
  const sides=Object.entries(edges).filter(([k,v])=>v);
  for(let i=0;i<160;i++){const [k,v]=sides[(r()*sides.length)|0];const d=Math.pow(r(),2.2)*Math.min(w,h)*.13*v;const t=r();
    const p=k==='l'?[d,t*h]:k==='r'?[w-d,t*h]:k==='t'?[t*w,d]:[t*w,h-d];P.wear.push([p[0],p[1],5+r()*26*v,.05+r()*.2])}
  return P}
function drawLeather(x,w,h,P,mode,col){
  const lite=mode==='alb'?'255,236,212':mode==='bmp'?'255,255,255':'0,0,0';
  x.fillStyle=mode==='alb'?col:mode==='bmp'?'#808080':mode==='orm'?'rgb(0,150,0)':'#000';x.fillRect(0,0,w,h);if(mode==='emi')return;
  for(const [px,py,rad,light,a] of P.mott){const g=x.createRadialGradient(px,py,0,px,py,rad);
    const c=mode==='orm'?(light?'0,95,0':'0,200,0'):light?lite:'0,0,0';const al=mode==='orm'?.25*a:light?.05*a:.14*a;g.addColorStop(0,`rgba(${c},${al})`);g.addColorStop(1,`rgba(${c},0)`);x.fillStyle=g;x.fillRect(px-rad,py-rad,rad*2,rad*2)}
  if(mode!=='orm'){const [gd,gl]=grainTiles();x.save();x.fillStyle=x.createPattern(gd,'repeat');x.globalAlpha=mode==='bmp'?.9:.35;x.fillRect(0,0,w,h);
    x.fillStyle=x.createPattern(gl,'repeat');x.globalAlpha=mode==='bmp'?.7:.12;x.fillRect(0,0,w,h);x.restore()}
  x.lineCap='round';x.lineJoin='round';
  for(const [pts,lw,a] of P.wr){if(mode==='orm')continue;
    x.beginPath();pts.forEach(([px,py],k)=>k?x.lineTo(px,py):x.moveTo(px,py));x.lineWidth=lw;x.strokeStyle=`rgba(0,0,0,${(mode==='bmp'?.6:.26)*(.5+a*.5)})`;x.stroke();
    x.beginPath();pts.forEach(([px,py],k)=>k?x.lineTo(px+.8,py+1.6):x.moveTo(px+.8,py+1.6));x.lineWidth=lw*.8;x.strokeStyle=`rgba(${lite},${(mode==='bmp'?.25:.06)})`;x.stroke()}
  for(const [x0,y0,x1,y1,lw,a] of P.sc){x.beginPath();x.moveTo(x0,y0);x.lineTo(x1,y1);x.lineWidth=lw;
    x.strokeStyle=mode==='alb'?`rgba(${lite},${.05+a*.1})`:mode==='bmp'?`rgba(0,0,0,${.25+a*.3})`:`rgba(0,220,0,${.3*a})`;x.stroke()}
  // worn edges: lighter, rougher, softened in bump
  const E=P.edges,band=Math.min(w,h)*.05;
  const edgeBand=(x0,y0,x1,y1,c)=>{const g=x.createLinearGradient(x0,y0,x1,y1);g.addColorStop(0,c);g.addColorStop(1,c.replace(/[\d.]+\)$/,'0)'));x.fillStyle=g};
  const ec=mode==='alb'?'rgba(205,168,128,.42)':mode==='bmp'?'rgba(0,0,0,.3)':'rgba(0,230,0,.5)';
  if(E.l){edgeBand(0,0,band*E.l,0,ec);x.fillRect(0,0,band*E.l,h)}if(E.r){edgeBand(w,0,w-band*E.r,0,ec);x.fillRect(w-band*E.r,0,band*E.r,h)}
  if(E.t){edgeBand(0,0,0,band*E.t,ec);x.fillRect(0,0,w,band*E.t)}if(E.b){edgeBand(0,h,0,h-band*E.b,ec);x.fillRect(0,h-band*E.b,w,band*E.b)}
  for(const [px,py,rad,a] of P.wear){const g=x.createRadialGradient(px,py,0,px,py,rad);const c=mode==='alb'?'196,160,122':mode==='bmp'?'0,0,0':'0,230,0';
    g.addColorStop(0,`rgba(${c},${mode==='bmp'?a*.6:a})`);g.addColorStop(1,`rgba(${c},0)`);x.fillStyle=g;x.fillRect(px-rad,py-rad,rad*2,rad*2)}
}

/* layered canvases: alb / emi / bmp / orm, with a gilt mask M and a glow mask G drawn by the caller */
function layered(w,h,P,col,seed,drawGilt,drawGlow,drawTool){
  const L={};['alb','emi','bmp','orm'].forEach(k=>{L[k]=canvas(w,h);drawLeather(L[k].getContext('2d'),w,h,P,k,col)});
  // blind tooling (pressed lines, no gold)
  if(drawTool){const a=L.alb.getContext('2d'),b=L.bmp.getContext('2d');
    a.save();a.translate(0,1.4);drawTool(a,'rgba(255,230,200,.07)');a.restore();drawTool(a,'rgba(0,0,0,.42)');drawTool(b,'rgba(0,0,0,.85)')}
  const M=canvas(w,h),m=M.getContext('2d');drawGilt&&drawGilt(m,'#fff');drawGlow&&drawGlow(m,'#fff');
  // gilt wear
  const r=rng(seed+99);m.globalCompositeOperation='destination-out';
  for(let i=0;i<w*h/300;i++){m.fillStyle=`rgba(0,0,0,${.25+r()*.6})`;m.beginPath();m.arc(r()*w,r()*h,.4+r()*1.6,0,7);m.fill()}
  const tmp=[];const tint=(fill)=>{const c=canvas(w,h),x=c.getContext('2d');tmp.push(c);x.fillStyle=fill;x.fillRect(0,0,w,h);x.globalCompositeOperation='destination-in';x.drawImage(M,0,0);return c};
  const gg=L.alb.getContext('2d').createLinearGradient(0,0,w,h);gg.addColorStop(0,'#e7c77c');gg.addColorStop(.35,'#a77a34');gg.addColorStop(.6,'#dcb468');gg.addColorStop(1,'#8d6428');
  const goldA=tint(gg);
  const ax=L.alb.getContext('2d');ax.save();ax.globalAlpha=.55;ax.filter='blur(1.5px)';ax.drawImage(tint('#000'),1,2);ax.restore();ax.drawImage(goldA,0,0);
  L.orm.getContext('2d').drawImage(tint('rgb(0,80,255)'),0,0);
  const bx=L.bmp.getContext('2d');bx.save();bx.filter='blur(.8px)';bx.drawImage(tint('rgb(25,25,25)'),0,0);bx.restore();
  if(drawGlow){const e=L.emi.getContext('2d');const G=canvas(w,h),g=G.getContext('2d');tmp.push(G);drawGlow(g,'#fff');
    e.save();e.filter='blur(7px)';e.globalAlpha=.55;e.drawImage(G,0,0);e.filter='blur(2.5px)';e.globalAlpha=.8;e.drawImage(G,0,0);e.restore();e.drawImage(G,0,0)}
  // pack bump (R) + roughness (G) + metalness (B) into one texture
  const pk=canvas(w,h),px=pk.getContext('2d'),A=L.bmp.getContext('2d').getImageData(0,0,w,h),B=L.orm.getContext('2d').getImageData(0,0,w,h);
  for(let k=0;k<A.data.length;k+=4)B.data[k]=A.data[k];px.putImageData(B,0,0);L.pk=pk;
  // free the scratch canvases now: iOS caps total canvas memory and garbage collection may not run mid-build
  tmp.push(M,L.bmp,L.orm);tmp.forEach(c=>{c.width=c.height=0});delete L.bmp;delete L.orm;
  return L}

function coverLayers(b,i,w,h,back){
  const P=leatherPlan(w,h,31+i*17+(back?5:0));
  const cx=w/2,cy=h*.43;
  const tool=(x,c)=>{x.strokeStyle=c;x.lineWidth=3;x.strokeRect(20,20,w-40,h-40);x.lineWidth=1.6;x.strokeRect(30,30,w-60,h-60);
    // diagonal blind-tooled panel lines into the corners
    if(!back){x.lineWidth=1.4;[[30,30],[w-30,30],[30,h-30],[w-30,h-30]].forEach(([px,py])=>{const a=Math.atan2(cy-py,cx-px);x.beginPath();x.moveTo(px,py);x.lineTo(cx-Math.cos(a)*w*.4,cy-Math.sin(a)*w*.4);x.stroke()})}
    if(back){x.lineWidth=2;x.beginPath();x.arc(cx,h/2,70,0,7);x.stroke();x.beginPath();x.arc(cx,h/2,58,0,7);x.stroke()}};
  const gilt=(x,c)=>{x.strokeStyle=x.fillStyle=c;x.lineWidth=2.6;x.strokeRect(44,44,w-88,h-88);x.lineWidth=1.1;x.strokeRect(51,51,w-102,h-102);
    [[44,44],[w-44,44],[44,h-44],[w-44,h-44]].forEach(([px,py])=>{x.save();x.translate(px,py);x.rotate(Math.PI/4);x.fillRect(-7,-7,14,14);x.restore();x.beginPath();x.arc(px,py,12,0,7);x.lineWidth=1.4;x.stroke()});
    // edge-centre fleurons
    [[cx,44,0],[cx,h-44,Math.PI],[44,h/2,-Math.PI/2],[w-44,h/2,Math.PI/2]].forEach(([px,py,a])=>{x.save();x.translate(px,py);x.rotate(a);x.beginPath();x.moveTo(-16,0);x.quadraticCurveTo(0,22,16,0);x.quadraticCurveTo(0,8,-16,0);x.fill();x.beginPath();x.arc(0,16,3,0,7);x.fill();x.restore()});
    if(back){x.beginPath();x.arc(cx,h/2,20,0,7);x.lineWidth=2;x.stroke();x.beginPath();x.moveTo(cx,h/2-14);x.lineTo(cx+12,h/2+8);x.lineTo(cx-12,h/2+8);x.closePath();x.stroke();return}
    x.lineWidth=3;x.beginPath();x.arc(cx,cy,w*.255,0,7);x.stroke();x.lineWidth=1.2;x.beginPath();x.arc(cx,cy,w*.28,0,7);x.stroke();
    // eight-point star rays behind the medallion
    for(let k=0;k<16;k++){const a=k/16*Math.PI*2,r0=w*.29,r1=w*(k%2?.32:.36);x.beginPath();x.moveTo(cx+Math.cos(a-.05)*r0,cy+Math.sin(a-.05)*r0);x.lineTo(cx+Math.cos(a)*r1,cy+Math.sin(a)*r1);x.lineTo(cx+Math.cos(a+.05)*r0,cy+Math.sin(a+.05)*r0);x.fill()}
    x.textAlign='center';x.textBaseline='middle';let cfs=Math.round(w*.075);x.font=`700 ${cfs}px Cinzel, Georgia, serif`;
    const t=b.t.toUpperCase().split('').join(String.fromCharCode(8202));const ctw=x.measureText(t).width;if(ctw>w*.66){cfs*=w*.66/ctw;x.font=`700 ${cfs}px Cinzel, Georgia, serif`}x.fillText(t,cx,h*.785);
    if(b.y){x.font=`500 ${Math.round(w*.04)}px Cinzel, Georgia, serif`;x.fillText('· '+(roman(b.y)||b.y)+' ·',cx,h*.845)}
    x.lineWidth=1.2;x.beginPath();x.moveTo(cx-w*.2,h*.74);x.lineTo(cx+w*.2,h*.74);x.stroke()};
  const glow=back?null:(x,c)=>{glyphMono(x,b.a,cx,cy,w*.3,c,w*.016);
    x.lineWidth=1.6;x.beginPath();x.arc(cx,cy,w*.215,0,7);x.strokeStyle=c;x.stroke();
    for(let k=0;k<12;k++){const a=k/12*Math.PI*2-Math.PI/2;x.save();x.translate(cx+Math.cos(a)*w*.237,cy+Math.sin(a)*w*.237);x.rotate(a+Math.PI/2);rune(x,i*37+k*11+3,0,0,w*.03,c,1.6);x.restore()}};
  return layered(w,h,P,b.c,i*7+(back?3:0),gilt,glow,tool)}

function spineLayers(b,i,w,h,ribs){
  const P=leatherPlan(w,h,77+i*13,{l:.6,r:.6,t:1.6,b:1.6});
  const Y=f=>h-f*h; // rib fractions measured from bottom
  const ry=ribs.map(Y).sort((a,b)=>a-b);
  const tool=(x,c)=>{x.strokeStyle=c;x.lineWidth=2;ry.forEach(y=>{[-13,13].forEach(o=>{x.beginPath();x.moveTo(0,y+o);x.lineTo(w,y+o);x.stroke()})})};
  const gilt=(x,c)=>{x.strokeStyle=x.fillStyle=c;x.lineWidth=2.2;
    ry.forEach(y=>{[-8,8].forEach(o=>{x.beginPath();x.moveTo(w*.12,y+o);x.lineTo(w*.88,y+o);x.stroke()})});
    // head & tail rolls
    [h*.035,h-h*.035].forEach(y=>{x.lineWidth=1.6;x.beginPath();x.moveTo(w*.12,y-6);x.lineTo(w*.88,y-6);x.moveTo(w*.12,y+6);x.lineTo(w*.88,y+6);x.stroke();for(let k=0;k<9;k++){x.beginPath();x.arc(w*.2+k*w*.075,y,2.2,0,7);x.fill()}});
    // title, top-to-bottom, in the long middle panel
    const p0=ry[1]+16,p1=ry[2]-16;x.save();x.translate(w/2,(p0+p1)/2);x.rotate(Math.PI/2);x.textAlign='center';x.textBaseline='middle';
    let fs=w*.25;x.font=`700 ${fs}px Cinzel, Georgia, serif`;const t=b.t.toUpperCase();const tw=x.measureText(t).width;const max=(p0-p1)*.86;if(tw>max){fs*=max/tw;x.font=`700 ${fs}px Cinzel, Georgia, serif`}
    x.fillText(t,0,0);x.restore();
    // year in the tail panel
    x.textAlign='center';x.textBaseline='middle';x.font=`600 ${w*.13}px Cinzel, Georgia, serif`;if(b.y)x.fillText(b.y,w/2,(ry[3]+h)/2+4)};
  const glow=(x,c)=>{glyphMono(x,b.a,w/2,(ry[0]+ry[1])/2,w*.32,c,w*.03);
    for(let k=0;k<3;k++)rune(x,i*29+k*7+1,w*(.32+k*.18),(ry[2]+ry[3])/2,w*.16,c,2.6);
    // fine spark dots along head roll
    x.fillStyle=c;[w*.3,w*.5,w*.7].forEach(px=>{x.beginPath();x.arc(px,ry[0]/2+h*.02,2.2,0,7);x.fill()})};
  return layered(w,h,P,b.c,i*11+5,gilt,glow,tool)}

function endpaper(b,i){const c=canvas(256,320),x=c.getContext('2d'),r=rng(300+i);
  x.fillStyle=shade(b.c,.7);x.fillRect(0,0,256,320);
  const cols=[shade(b.c,1.25),'#120c16',shade(b.c,.45),'#8a6a3a',shade(b.c,.9),'#d8c8a8'];
  for(let k=0;k<320;k++){x.strokeStyle=cols[k%cols.length];x.globalAlpha=(k%6===5?.1:.16)+r()*.25;x.lineWidth=.6+r()*2.2;const y0=r()*340-10;
    x.beginPath();for(let xx=-10;xx<=266;xx+=4){const y=y0+Math.sin(xx*.03+y0*.02)*14+Math.sin(xx*.13+y0*.07)*4+Math.sin(y0*.3+xx*.012)*6;xx>-10?x.lineTo(xx,y):x.moveTo(xx,y)}x.stroke()}
  x.globalAlpha=1;return c}

function pageCanvas(b,i,w,h,emi){
  const c=canvas(w,h),x=c.getContext('2d'),r=rng(500+i);
  if(emi){x.fillStyle='#000';x.fillRect(0,0,w,h)}
  else{
    x.fillStyle='#e4d3aa';x.fillRect(0,0,w,h);
    for(let k=0;k<60;k++){const px=r()*w,py=r()*h,rad=20+r()*120,g=x.createRadialGradient(px,py,0,px,py,rad);g.addColorStop(0,`rgba(${r()<.5?'150,110,60':'255,245,220'},${r()*.1})`);g.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=g;x.fillRect(px-rad,py-rad,rad*2,rad*2)}
    for(let k=0;k<26;k++){x.fillStyle=`rgba(130,80,30,${r()*.25})`;x.beginPath();x.arc(r()*w,r()*h,r()*3+.5,0,7);x.fill()}
    for(let k=0;k<3000;k++){x.fillStyle=`rgba(90,60,30,${r()*.07})`;x.fillRect(r()*w,r()*h,r()*3,.7)}
    const v=x.createRadialGradient(w*.55,h/2,w*.25,w*.55,h/2,w*.85);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(90,55,20,.45)');x.fillStyle=v;x.fillRect(0,0,w,h);
    const gs=x.createLinearGradient(0,0,w*.12,0);gs.addColorStop(0,'rgba(40,20,5,.45)');gs.addColorStop(1,'rgba(40,20,5,0)');x.fillStyle=gs;x.fillRect(0,0,w*.12,h);
  }
  const ink='#2b1a10',red='#8c2318',gold='#b8862f',blue='#22385a';
  const col=k=>emi?'#000':k;
  // illuminated border
  x.strokeStyle=col(gold);x.lineWidth=3;x.strokeRect(34,34,w-68,h-68);x.strokeStyle=col(red);x.lineWidth=1.2;x.strokeRect(42,42,w-84,h-84);
  if(!emi){for(let k=0;k<4;k++){const px=k%2?w-42:42,py=k<2?42:h-42;x.fillStyle=blue;x.beginPath();x.arc(px,py,9,0,7);x.fill();x.fillStyle=gold;x.beginPath();x.arc(px,py,4.5,0,7);x.fill()}
    // vine tendrils down the left margin
    x.strokeStyle='#4d5a2a';x.lineWidth=1.4;x.beginPath();for(let y=70;y<h-70;y+=4){const xx=48+Math.sin(y*.05)*6;y>70?x.lineTo(xx,y):x.moveTo(xx,y)}x.stroke();
    for(let y=84;y<h-80;y+=38){const s=Math.sin(y*.05)>0?1:-1;x.fillStyle=y%76<38?red:'#4d5a2a';x.beginPath();x.ellipse(48+s*9,y,6,3,s*.6,0,7);x.fill()}}
  x.textAlign='center';x.textBaseline='alphabetic';
  x.fillStyle=col(red);x.font=`italic 500 ${w*.04}px "IM Fell English", "Cormorant Garamond", Georgia, serif`;x.fillText('~ Liber '+roman(i+1)+' ~',w/2,h*.1);
  // glyph medallion (glows)
  const gy=h*.27,gr=w*.17;
  if(!emi){x.fillStyle='rgba(34,56,90,.12)';x.beginPath();x.arc(w/2,gy,gr,0,7);x.fill();x.strokeStyle=gold;x.lineWidth=2.5;x.beginPath();x.arc(w/2,gy,gr,0,7);x.stroke();x.lineWidth=1;x.beginPath();x.arc(w/2,gy,gr+7,0,7);x.stroke()}
  const gc=emi?'#fff':ink;if(emi){x.save();x.filter='blur(5px)';glyphMono(x,b.a,w/2,gy,gr*1.2,'#fff',6);x.restore()}
  glyphMono(x,b.a,w/2,gy,gr*1.2,gc,3);
  for(let k=0;k<10;k++){const a=k/10*Math.PI*2-Math.PI/2;x.save();x.translate(w/2+Math.cos(a)*(gr+20),gy+Math.sin(a)*(gr+20));x.rotate(a+Math.PI/2);rune(x,i*13+k*5+2,0,0,13,emi?'#fff':red,1.6);x.restore()}
  if(emi)return c;
  // title with a rubricated, gilded drop cap
  const T=b.t;let fs=w*.12;x.font=`700 ${fs}px Cinzel, Georgia, serif`;const rest=T.slice(1).toUpperCase();let fw=x.measureText(rest).width;
  if(fw+fs*1.5*.85>w*.74){const k=w*.74/(fw+fs*1.5*.85);fs*=k;fw*=k;x.font=`700 ${fs}px Cinzel, Georgia, serif`}const cap=fs*1.5;
  const tx=w/2-(fw+cap*.85)/2,ty=h*.56;
  x.fillStyle=blue;x.fillRect(tx-6,ty-cap*.9,cap*.85,cap*.95);x.strokeStyle=gold;x.lineWidth=3;x.strokeRect(tx-6,ty-cap*.9,cap*.85,cap*.95);
  x.textAlign='left';x.font=`700 ${cap*.8}px Cinzel, Georgia, serif`;x.fillStyle=gold;x.fillText(T[0].toUpperCase(),tx+cap*.06,ty-cap*.08);
  x.font=`700 ${fs}px Cinzel, Georgia, serif`;x.fillStyle=ink;x.fillText(rest,tx+cap*.85,ty);
  x.textAlign='center';x.fillStyle=red;x.font=`italic 500 ${w*.045}px "IM Fell English", Georgia, serif`;if(b.y)x.fillText('Anno '+(roman(b.y)||b.y)+'  ·  '+b.y,w/2,ty+w*.08);
  // flourish
  x.strokeStyle=gold;x.lineWidth=1.5;x.beginPath();x.moveTo(w*.25,ty+w*.12);x.bezierCurveTo(w*.4,ty+w*.09,w*.6,ty+w*.15,w*.75,ty+w*.12);x.stroke();
  // tagline, handwritten-ish, wrapped
  const tag=(b.tag||'').replace(/^Sample:\s*/i,'');x.fillStyle=ink;x.font=`italic 400 ${w*.05}px "IM Fell English", "Cormorant Garamond", Georgia, serif`;
  const words=tag.split(' ');let line='',ly=ty+w*.21;const lines=[];for(const wd of words){const t=line?line+' '+wd:wd;if(x.measureText(t).width>w*.7){lines.push(line);line=wd}else line=t}lines.push(line);
  lines.slice(0,4).forEach((l,k)=>{x.save();x.translate(w/2,ly+k*w*.065);x.rotate((r()-.5)*.012);x.fillText(l,0,0);x.restore()});
  // stack as "reagents"
  const sy=ly+Math.min(4,lines.length)*w*.065+w*.06;x.fillStyle=red;x.font=`600 ${w*.034}px Cinzel, Georgia, serif`;x.fillText('REAGENTS',w/2,sy);
  x.fillStyle=ink;x.font=`italic 400 ${w*.044}px "IM Fell English", Georgia, serif`;x.fillText((b.stack||[]).join('  ·  '),w/2,sy+w*.06);
  if(/^Sample/i.test(b.tag||'')){x.fillStyle='rgba(140,35,24,.6)';x.font=`italic 400 ${w*.03}px Georgia, serif`;x.fillText('(a sample entry)',w/2,h-56)}
  return c}

function edgeCanvas(vertical){const c=canvas(vertical?256:64,vertical?64:256),x=c.getContext('2d'),r=rng(vertical?3:4);
  const W=c.width,H=c.height;const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,'#c99a48');g.addColorStop(.5,'#f0d38a');g.addColorStop(1,'#a87a32');x.fillStyle=g;x.fillRect(0,0,W,H);
  for(let k=0;k<(vertical?W:H);k+=2){x.fillStyle=`rgba(${r()<.5?'60,35,10':'255,240,200'},${r()*.35})`;vertical?x.fillRect(k,0,1,H):x.fillRect(0,k,W,1)}
  for(let k=0;k<60;k++){x.fillStyle=`rgba(80,50,20,${r()*.4})`;x.beginPath();x.arc(r()*W,r()*H,r()*4,0,7);x.fill()}
  return c}

function runeAtlas(){const c=canvas(320,64),x=c.getContext('2d');x.clearRect(0,0,320,64);
  // slot 0: soft dot; slots 1-4: runes
  const g=x.createRadialGradient(32,32,0,32,32,30);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.25,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);
  for(let k=1;k<5;k++){x.save();x.shadowColor='#fff';x.shadowBlur=8;rune(x,k*91+7,k*64+32,32,40,'#fff',4);x.restore();rune(x,k*91+7,k*64+32,32,40,'#fff',3)}
  return c}

/* ---------------- main ---------------- */
export function buildShelfBooks(ctx){
  const {THREE,RoundedBoxGeometry,BS,shelfY,shW=1.6,shD=.42,books,brassM,woodMat,mat,small,reduce}=ctx;
  const tex=(c,srgb=true,aniso=8)=>{const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;return t};
  const L=shelfLayout(books.length,shelfY,shD);
  const items=[],updaters=[];
  const TS=small?256:512;
  const pagesM=new THREE.MeshStandardMaterial({color:'#e8dcc0',roughness:.92});
  const edgeV=tex(edgeCanvas(true)),edgeH=tex(edgeCanvas(false));
  const giltM=(t)=>new THREE.MeshStandardMaterial({map:t,color:'#fff',metalness:.85,roughness:.32,bumpMap:t,bumpScale:.4});
  const giltV=giltM(edgeV),giltH=giltM(edgeH);
  const strapM=new THREE.MeshStandardMaterial({color:'#2a1710',roughness:.62});
  const brass=brassM||new THREE.MeshStandardMaterial({color:'#b08d57',metalness:1,roughness:.35});
  const atlas=tex(runeAtlas(),false,1);
  const haloTex=(()=>{const c=canvas(128,128),x=c.getContext('2d');const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(.3,'rgba(255,255,255,.3)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,128,128);return tex(c)})();
  const noRay=()=>{};
  const ribF=[.16,.31,.69,.84];

  /* brass corner protector geometry for one board (two fore-edge corners + rivets) in board-local coords */
  function cornerGeo(W,H,b,outerSign){const c=.032,o=.0016,geos=[];
    [[1,1],[1,-1]].forEach(([sx,sy])=>{const X=W+o,Y=sy>0?H+o:-o;const s=new THREE.Shape();s.moveTo(X,Y);s.lineTo(X-c,Y);s.quadraticCurveTo(X-c*.42,Y-sy*c*.42,X,Y-sy*c);s.lineTo(X,Y);
      const g=new THREE.ExtrudeGeometry(s,{depth:b+.0032,bevelEnabled:true,bevelSize:.0011,bevelThickness:.0009,bevelSegments:2,curveSegments:8});g.translate(0,0,-b-.0016);geos.push(g);
      const rv=new THREE.SphereGeometry(.0028,10,6,0,Math.PI*2,0,Math.PI/2).toNonIndexed();rv.rotateX(outerSign>0?Math.PI/2:-Math.PI/2);rv.translate(X-c*.3,Y-sy*c*.3,outerSign>0?.0016+.0009:-b-.0016-.0009);
      rv.deleteAttribute('uv');rv.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(rv.attributes.position.count*2),2));geos.push(rv)});
    const g=mergeGeometries(geos.map(q=>{q=q.index?q.toNonIndexed():q;['uv1','uv2'].forEach(k=>q.deleteAttribute(k));return q}));
    const uv=g.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*14,uv.getY(k)*14);return g}

  function bulge(g,W,H,amt,sign){const p=g.attributes.position;for(let k=0;k<p.count;k++){const z=p.getZ(k);if(sign*z<=0)continue;const u=(p.getX(k)-W/2)/(W/2),v=(p.getY(k)-H/2)/(H/2);p.setZ(k,z+sign*amt*Math.max(0,1-u*u)*Math.max(0,1-v*v))}p.needsUpdate=true;return g}

  function grimoire(b,i,d){
    const {W,H,T}=d,bd=.0075,ov=.007,xs=-W/2,rz=T/2,rx=T*.2;
    const glowC=new THREE.Color(b.g||'#3cf2b0');
    const bk=new THREE.Group();
    // textures
    const ts=i<2?TS:TS/2,cw=ts,ch=Math.round(ts*H/W);
    const C=coverLayers(b,i,cw,ch,false),Bk=coverLayers(b,i,cw,ch,true),Sp=spineLayers(b,i,256,Math.round(256*H/(Math.PI*.5*(rz+rx))),ribF);
    const leather=(Ly,emiOn)=>{const pk=tex(Ly.pk,false);const m=new THREE.MeshPhysicalMaterial({color:'#fff',map:tex(Ly.alb),bumpMap:pk,bumpScale:1.6,roughnessMap:pk,metalnessMap:pk,roughness:1,metalness:1,
      clearcoat:.12,clearcoatRoughness:.6,sheen:.4,sheenRoughness:.6,sheenColor:new THREE.Color(b.c).offsetHSL(0,0,.15)});
      if(emiOn){m.emissiveMap=tex(Ly.emi);m.emissive=glowC.clone();m.emissiveIntensity=1}return m};
    const coverM=leather(C,true),backM=leather(Bk,false),spineM=leather(Sp,true);
    const endM=new THREE.MeshStandardMaterial({map:tex(endpaper(b,i)),roughness:.85});
    const pageW=W-ov-.002,pageH=H-2*ov;
    const pageMap=tex(pageCanvas(b,i,TS,Math.round(TS*pageH/pageW),false)),pageEmi=tex(pageCanvas(b,i,TS,Math.round(TS*pageH/pageW),true));
    const firstM=new THREE.MeshStandardMaterial({map:pageMap,roughness:.9,emissive:glowC.clone(),emissiveMap:pageEmi,emissiveIntensity:0});
    // page block (fore-edge +x, head +y, tail -y, first page +z)
    const pb=new THREE.Mesh(new THREE.BoxGeometry(pageW,pageH,T-2*bd-.001),[giltV,pagesM,giltH,giltH,firstM,pagesM]);
    pb.position.set(xs+.002+pageW/2,H/2,0);bk.add(pb);
    // front board on a hinge at the spine
    const hinge=new THREE.Group();hinge.position.set(xs,0,T/2);bk.add(hinge);
    const fg=bulge(new RoundedBoxGeometry(W,H,bd,2,.0024).translate(W/2,H/2,-bd/2),W,H,.0028,1);
    const front=new THREE.Mesh(fg,[coverM,coverM,coverM,coverM,coverM,endM]);hinge.add(front);
    hinge.add(new THREE.Mesh(cornerGeo(W,H,bd,1),brass));
    // catch pin on the front cover
    const pin=new THREE.Mesh(new THREE.CylinderGeometry(.0045,.0045,.005,12),brass);pin.rotation.x=Math.PI/2;pin.position.set(W-.062,H/2,.0035);hinge.add(pin);
    // back board
    const backG=bulge(new RoundedBoxGeometry(W,H,bd,2,.0024).translate(W/2,H/2,bd/2),W,H,.0028,-1);
    const back=new THREE.Mesh(backG,[backM,backM,backM,backM,endM,backM]);back.position.set(xs,0,-T/2);bk.add(back);
    const bc=new THREE.Mesh(cornerGeo(W,H,bd,-1),brass);bc.position.set(xs,0,-T/2+bd);bk.add(bc);
    // rounded spine with head/tail caps + raised bands
    const spG=new THREE.CylinderGeometry(rz,rz,H,28,1,false,Math.PI,Math.PI);spG.scale(rx/rz,1,1);spG.translate(xs,H/2,0);
    bk.add(new THREE.Mesh(spG,spineM));
    const ribs=mergeGeometries(ribF.map(f=>{const g=new THREE.TorusGeometry(rz-.0005,.0042,6,22,Math.PI);g.rotateX(Math.PI/2);g.rotateY(-Math.PI/2);g.scale(rx/rz+.08,1,1.04);g.translate(xs,f*H,0);return g}));
    bk.add(new THREE.Mesh(ribs,new THREE.MeshPhysicalMaterial({color:shade(b.c,1.25),roughness:.5,bumpMap:coverM.bumpMap,bumpScale:.6,clearcoat:.2,clearcoatRoughness:.5})));
    // strap: on the back board, round the fore-edge; tongue + clasp on a little hinge that swings off
    const sw=.034,st=.0028,fx=xs+W+.0014;
    const strapG=mergeGeometries([new THREE.BoxGeometry(.075,sw,st).translate(fx-.0375,H/2,-T/2-st/2-.0004),new THREE.BoxGeometry(st,sw,T+st*2+.002).translate(fx+st/2,H/2,0)]);
    bk.add(new THREE.Mesh(strapG,strapM));
    const tongue=new THREE.Group();tongue.position.set(fx+st,H/2,T/2+st*.5+.0016);bk.add(tongue);
    tongue.add(new THREE.Mesh(new THREE.BoxGeometry(.05,sw*.9,st).translate(-.025,0,0),strapM));
    const plate=new THREE.Mesh(new RoundedBoxGeometry(.034,sw*1.15,.0055,2,.0018).translate(-.062,0,.001),brass);tongue.add(plate);
    const knob=new THREE.Mesh(new THREE.SphereGeometry(.0042,12,8),brass);knob.position.set(-.07,0,.0045);tongue.add(knob);
    const hb=new THREE.Mesh(new THREE.CylinderGeometry(.0032,.0032,sw*1.1,10),brass);tongue.add(hb);
    // fonts (Cinzel) may arrive after the build: redraw the text-bearing canvases once they do
    const fz=document.fonts;if(fz&&!fz.check('700 40px Cinzel')){Promise.all(['700 40px Cinzel','500 40px Cinzel'].map(f=>fz.load(f))).then(r=>{if(!r.some(a=>a.length))return;
      const C2=coverLayers(b,i,cw,ch,false),S2=spineLayers(b,i,Sp.alb.width,Sp.alb.height,ribF);
      const set=(t,c)=>{t.image=c;t.needsUpdate=true};set(coverM.map,C2.alb);set(coverM.bumpMap,C2.pk);set(spineM.map,S2.alb);set(spineM.bumpMap,S2.pk);
      set(pageMap,pageCanvas(b,i,TS,Math.round(TS*pageH/pageW),false))}).catch(()=>{})}
    return {bk,hinge,tongue,coverM,spineM,firstM,glowC,W,H,T,rx}}

  /* motes: rising dots + runes, one Points per book */
  function motes(color,n,rad,height){
    const g=new THREE.BufferGeometry(),pos=new Float32Array(n*3),sd=new Float32Array(n*4),r=rng(color.getHex()%9973+n);
    for(let k=0;k<n;k++){sd[k*4]=r();sd[k*4+1]=r();sd[k*4+2]=r();sd[k*4+3]=r()<.3?1+((r()*4)|0):0}
    g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('seed',new THREE.BufferAttribute(sd,4));
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,height/2,0),height);
    const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,
      uniforms:{uPhase:{value:0},uSwirl:{value:0},uCol:{value:new THREE.Color(color).multiplyScalar(2.2)},uAmt:{value:1},uPx:{value:900},uRad:{value:rad},uH:{value:height},uAtlas:{value:atlas}},
      vertexShader:`attribute vec4 seed;uniform float uPhase,uSwirl,uPx,uRad,uH;varying float vA;varying float vK;
        void main(){float life=fract(seed.x+uPhase*(.10+.08*seed.y));float ang=seed.z*6.2832+uSwirl*(.6+.8*seed.y)+life*2.;
          float rr=uRad*(.55+.6*seed.y)*(1.+.35*life);vec3 p=vec3(cos(ang)*rr,.02+life*uH,sin(ang)*rr*.8);
          vA=smoothstep(0.,.12,life)*(1.-smoothstep(.55,1.,life));vK=seed.w;
          vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
          gl_PointSize=(seed.w>.5?.016:.0065+.004*seed.y)*uPx/-mv.z;}`,
      fragmentShader:`uniform vec3 uCol;uniform float uAmt;uniform sampler2D uAtlas;varying float vA;varying float vK;
        void main(){vec2 uv=vec2((gl_PointCoord.x+floor(vK+.5))/5.,1.-gl_PointCoord.y);float a=texture2D(uAtlas,uv).a;
          gl_FragColor=vec4(uCol*a*vA*uAmt*(vK>.5?.8:1.),1.);}`});
    const p=new THREE.Points(g,m);p.raycast=noRay;p.frustumCulled=false;return p}

  /* lectern for the face-out star */
  if(L.lectern){const l=L.lectern,lg=new THREE.Group();lg.position.set(l.x,l.y,l.z);BS.add(lg);
    const wm=woodMat?woodMat('#3a2228',[.4,.4]):mat('#3a2228',.6);
    const base=new THREE.Mesh(new RoundedBoxGeometry(.29,.02,.17,2,.006),wm);base.position.set(0,.01,.0);lg.add(base);
    const tilt=new THREE.Group();tilt.position.set(0,.034,0);tilt.rotation.x=-l.tilt;lg.add(tilt);
    const back=new THREE.Mesh(new RoundedBoxGeometry(.25,.24,.012,2,.004),wm);back.position.set(0,.12,-l.T/2-.007);tilt.add(back);
    const lip=new THREE.Mesh(new RoundedBoxGeometry(.27,.014,.018,2,.004),brass);lip.position.set(0,-.004,l.T/2-.004);tilt.add(lip);
    const ledge=new THREE.Mesh(new THREE.BoxGeometry(.25,.008,l.T+.01),wm);ledge.position.set(0,-.007,-.002);tilt.add(ledge);
    [-1,1].forEach(s=>{const arm=new THREE.Mesh(new THREE.CylinderGeometry(.004,.004,.16,8),brass);arm.position.set(s*.105,.07,-.085);arm.rotation.x=.55;lg.add(arm);
      const ft=new THREE.Mesh(new THREE.SphereGeometry(.009,12,8),brass);ft.position.set(s*.13,.002,.07);ft.scale.y=.6;lg.add(ft);const ft2=ft.clone();ft2.position.z=-.07;lg.add(ft2)});
    // small brass plaque on the base front
    const pl=new THREE.Mesh(new THREE.BoxGeometry(.07,.012,.002),brass);pl.position.set(0,.01,.086);lg.add(pl)}

  L.books.forEach(P=>{
    const b=books[P.i],G=grimoire(b,P.i,P);
    const outer=new THREE.Group();outer.position.set(P.x,P.y,P.z);BS.add(outer);
    const inner=new THREE.Group();inner.add(G.bk);outer.add(inner);
    if(P.mode==='lectern'){inner.rotation.x=-P.tilt;G.bk.position.x=G.rx*.5}
    else inner.rotation.y=P.rotY;
    outer.userData.home=outer.position.clone();
    // halo behind/around, a short-range light, rising motes
    const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:haloTex,color:G.glowC.clone().multiplyScalar(1.3),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.3}));
    halo.raycast=noRay;const star=P.mode!=='standing';
    halo.scale.setScalar(star?.62:.42);halo.position.set(0,P.H*.5,P.mode==='lectern'?-.06:star?-.03:-.02);halo.renderOrder=2;outer.add(halo);
    const light=new THREE.PointLight(G.glowC,0,star?1:.6,2);light.position.set(0,P.H+.05,P.mode==='lectern'?.2:.19);light.castShadow=false;outer.add(light);
    const mo=motes(G.glowC,small?14:(star?30:16),star?.15:.08,star?.5:.36);outer.add(mo);
    const S={hv:0,hvT:0,p:0,ph:P.i*1.7,base:star?1:.75,mo,halo,light,G,P};
    const item={group:outer,book:P.i,inner,light,mode:P.mode,
      open(p){p=clamp(p);S.p=p;const pt=sstep(0,.2,p),pc=sstep(.1,1,p);G.tongue.rotation.y=pt*1.85;G.hinge.rotation.y=-pc*Math.PI*.97;G.firstM.emissiveIntensity=pc*1.4},
      setHover(h){S.hvT=h?1:0}};
    items.push(item);updaters.push(S);
  });

  /* empty slot for the next book */
  const s=L.slot,slot=new THREE.Group();slot.position.set(s.x,s.y,s.z);BS.add(slot);
  {const ln=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(s.w,s.h,s.d)),new THREE.LineDashedMaterial({color:'#eadfc8',dashSize:.015,gapSize:.012,transparent:true,opacity:.5}));
   ln.computeLineDistances();ln.position.y=s.h/2;ln.raycast=noRay;slot.add(ln); // Line raycast threshold is 1m by default: let the hit box do picking
   const hit=new THREE.Mesh(new THREE.BoxGeometry(s.w,s.h,s.d),new THREE.MeshBasicMaterial({visible:false}));hit.position.y=s.h/2;slot.add(hit)}

  /* plain filler books: one instanced draw */
  if(L.fillers.length){const fc=['#2c2c3a','#40262b','#23324a','#1d1428','#3a2a1e','#2a3328'];
    const ft=tex((()=>{const c=canvas(64,256),x=c.getContext('2d'),r=rng(42);x.fillStyle='#fff';x.fillRect(0,0,64,256);
      for(let k=0;k<900;k++){x.fillStyle=`rgba(0,0,0,${r()*.12})`;x.fillRect(r()*64,r()*256,1.5,1.5)}
      x.fillStyle='rgba(255,225,170,.55)';[20,26,226,232].forEach(y=>x.fillRect(0,y,64,2));x.fillStyle='rgba(0,0,0,.25)';x.fillRect(14,90,36,60);
      const g=x.createLinearGradient(0,0,64,0);g.addColorStop(0,'rgba(0,0,0,.35)');g.addColorStop(.3,'rgba(255,255,255,.08)');g.addColorStop(1,'rgba(0,0,0,.4)');x.fillStyle=g;x.fillRect(0,0,64,256);return c})());
    const im=new THREE.InstancedMesh(new RoundedBoxGeometry(1,1,1,2,.08),new THREE.MeshStandardMaterial({map:ft,roughness:.78}),L.fillers.length);
    const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),c=new THREE.Color();
    L.fillers.forEach((f,k)=>{if(f.flat){e.set(0,f.rot||0,0);q.setFromEuler(e);m4.compose(new THREE.Vector3(f.x,f.y,f.z),q,new THREE.Vector3(f.w,f.h,f.d))}
      else{e.set(0,0,f.lean||0);q.setFromEuler(e);const dx=f.lean?Math.sin(-f.lean)*f.h/2:0;m4.compose(new THREE.Vector3(f.x+dx,f.y+Math.cos(f.lean||0)*f.h/2+(f.lean?Math.sin(Math.abs(f.lean))*f.w/2:0),f.z),q,new THREE.Vector3(f.w,f.h,f.d))}
      im.setMatrixAt(k,m4);im.setColorAt(k,c.set(fc[f.c%fc.length]))});
    BS.add(im)}

  const v=new THREE.Vector3();
  function update(t,dt){
    const px=innerHeight*Math.min(devicePixelRatio||1,2)*1.07;
    for(const S of updaters){
      S.hv+=(S.hvT-S.hv)*Math.min(1,dt*6);
      const br=reduce?.6:.5+.5*Math.sin(t*1.15+S.ph)*(.8+.2*Math.sin(t*.37+S.ph*2));
      const k=S.base*(1+S.hv*.9);
      S.G.coverM.emissiveIntensity=(1.25+1.5*br)*k;S.G.spineM.emissiveIntensity=(1.35+1.6*br)*k;
      S.halo.material.opacity=(.2+.14*br)*k*(1-S.p*.6)*(S.P.mode==='angled'?1.35:1);S.halo.scale.setScalar((S.P.mode==='standing'?.42:.62)*(1+.05*br+.12*S.hv));
      S.light.intensity=(.2+.12*br)*k*(S.P.mode==='standing'?.6:1);
      const u=S.mo.material.uniforms;u.uPx.value=px;u.uAmt.value=(.65+.35*br)*(1+S.hv*.6);
      if(!reduce){u.uPhase.value+=dt*(1+S.hv*1.8);u.uSwirl.value+=dt*(.35+S.hv*2.6)}
    }}
  return {items,slot,update,layout:L};
}
