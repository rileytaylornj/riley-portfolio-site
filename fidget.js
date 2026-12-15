/* fidget.js: a small hands-on toy inside each opened book, tied to that project's topic.
   Fidget.mount(host, kind) draws into host (a <figure>), Fidget.stop() halts the loop.
   kinds: 'lock'    combination dial, then a case-opening reel   (CS Lockbox)
          'candles' drag the price, RSI and Bollinger bands react (CS2 Market Analysis Bot)
          'tickets' tap to file tickets, the bot triages them     (Networking Team Bot)
   A book picks its toy with  toy:'lock' | 'candles' | 'tickets'  in S.books. No sound, on purpose. */
(function(){
const C={bg:'#0d0912',panel:'#140e1b',line:'#eadfc822',bone:'#eadfc8',dim:'#8d7f9c',amber:'#f2a541',red:'#ff3b4a',green:'#3cf2b0',plum:'#2a1d3a'};
const MONO='JetBrains Mono, ui-monospace, monospace';
const TAU=Math.PI*2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>1-Math.pow(1-t,3);
const W=300,H=260;
const buzz=ms=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}};

let live=null;
function stop(){if(live){cancelAnimationFrame(live.raf);live.ro&&live.ro.disconnect();live=null}}

function mount(host,kind){
  stop();host.innerHTML='';if(!TOYS[kind]){host.hidden=true;return}host.hidden=false;
  const cv=document.createElement('canvas');cv.setAttribute('role','img');
  const cap=document.createElement('figcaption');
  host.append(cv,cap);
  const x=cv.getContext('2d');let dpr=1;
  const fit=()=>{dpr=Math.min(3,window.devicePixelRatio||1);cv.width=W*dpr;cv.height=H*dpr};fit();
  const toy=TOYS[kind]();cv.setAttribute('aria-label',toy.label);cap.innerHTML=toy.hint;
  // pointer in toy space (W x H)
  const P=e=>{const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*W/r.width,y:(e.clientY-r.top)*H/r.height}};
  cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);toy.down&&toy.down(P(e));e.preventDefault()});
  cv.addEventListener('pointermove',e=>{toy.move&&toy.move(P(e),cv.hasPointerCapture(e.pointerId))});
  const up=e=>{toy.up&&toy.up(P(e))};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('pointerleave',()=>toy.leave&&toy.leave());
  cv.tabIndex=0;cv.addEventListener('keydown',e=>{if(toy.key&&toy.key(e.key))e.preventDefault()});
  const me={raf:0};live=me;let last=performance.now();
  const frame=now=>{if(live!==me)return;const dt=Math.min(.05,(now-last)/1000);last=now;
    if(Math.abs(dpr-Math.min(3,window.devicePixelRatio||1))>.01)fit();
    x.setTransform(dpr,0,0,dpr,0,0);toy.step(dt,now/1000);toy.draw(x,now/1000);cv.style.cursor=toy.cursor||'grab';
    me.raf=requestAnimationFrame(frame)};
  me.raf=requestAnimationFrame(frame);
}

/* ---------- shared drawing bits ---------- */
function bg(x){x.fillStyle=C.bg;x.fillRect(0,0,W,H);
  // faint dotwork so it sits in the same world as the covers
  x.fillStyle='#eadfc80a';for(let j=6;j<H;j+=12)for(let i=6+(j/12%2)*6;i<W;i+=12)x.fillRect(i,j,1,1);
  x.strokeStyle=C.line;x.lineWidth=1;x.strokeRect(.5,.5,W-1,H-1)}
function txt(x,s,X,Y,col,size=10,align='left',weight=600){x.font=`${weight} ${size}px ${MONO}`;x.fillStyle=col;x.textAlign=align;x.textBaseline='middle';x.fillText(s,X,Y)}
function glowOn(x,col,b){x.shadowColor=col;x.shadowBlur=b}
function glowOff(x){x.shadowBlur=0}
const rr=(x,X,Y,w,h,r)=>{x.beginPath();x.roundRect?x.roundRect(X,Y,w,h,r):x.rect(X,Y,w,h)};

/* ================= CS Lockbox: crack the dial, then open a case ================= */
const RAR=[['Mil-Spec','#4b69ff',.62],['Restricted','#8847ff',.2],['Classified','#d32ce6',.1],['Covert','#eb4b4b',.06],['Rare special','#e4ae39',.02]];
function pickRar(){let r=Math.random();for(const q of RAR){if(r<q[2])return q;r-=q[2]}return RAR[0]}
const TOYS={};
TOYS.lock=()=>{
  const N=40,cx=150,cy=160,R=68;
  let ang=0,vel=0,drag=null,still=0,lastNum=0,flash=0,pulse=0;
  let combo=[],stage=0,state='dial',t0=0,reel=null,shackle=0,wins=0;
  const newCombo=()=>{combo=[];while(combo.length<3){const n=(Math.random()*N)|0;if(!combo.length||Math.abs(n-combo[combo.length-1])>4)combo.push(n)}stage=0};
  newCombo();
  const num=()=>(((Math.round(-ang/TAU*N))%N)+N)%N;
  const toNum=n=>-n/N*TAU;
  function startReel(){state='reel';t0=0;const items=[];for(let i=0;i<46;i++)items.push(pickRar());
    reel={items,win:40,off:0,land:40*54+(Math.random()*30-15)};wins++}
  return {
    label:'A combination dial. Turn it to each number in the combination to unlock the case.',
    hint:'<b>Fidget</b> \u00b7 drag the dial to each number, pause, repeat',
    get cursor(){return state!=='dial'?'pointer':drag?'grabbing':'grab'},
    down(p){if(state==='done'){state='dial';shackle=0;newCombo();return}
      if(state!=='dial')return;drag={a:Math.atan2(p.y-cy,p.x-cx),t:performance.now()};vel=0},
    move(p,held){if(!drag||!held)return;const a=Math.atan2(p.y-cy,p.x-cx);let d=a-drag.a;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;
      const now=performance.now();ang+=d;vel=lerp(vel,d/Math.max(.008,(now-drag.t)/1000),.5);drag.a=a;drag.t=now;still=0},
    up(){drag=null},
    key(k){if(state!=='dial')return false;if(k==='ArrowLeft'||k==='ArrowDown'){ang+=TAU/N;still=0;return true}if(k==='ArrowRight'||k==='ArrowUp'){ang-=TAU/N;still=0;return true}return false},
    step(dt){
      pulse+=dt;flash=Math.max(0,flash-dt*2.5);
      if(state==='dial'){
        if(!drag){ang+=vel*dt;vel*=Math.pow(.04,dt);
          // detent: settle onto the nearest number once slow
          if(Math.abs(vel)<1.2){const tgt=Math.round(ang/(TAU/N))*(TAU/N);ang=lerp(ang,tgt,1-Math.pow(.0005,dt))}}
        const n=num();if(n!==lastNum){lastNum=n;buzz(3)}
        const slow=drag?Math.abs(vel)<.4:Math.abs(vel)<.25;still=slow?still+dt:0;
        if(still>.45&&n===combo[stage]){stage++;flash=1;still=-1;buzz(15);if(stage===3){state='open';t0=0}}
      }else if(state==='open'){t0+=dt;shackle=ease(clamp(t0/.5,0,1));if(t0>.9)startReel()}
      else if(state==='reel'){t0+=dt;const k=clamp(t0/3.6,0,1);reel.off=reel.land*ease(k);
        if(k>=1){state='done';t0=0;buzz(30)}}
      else if(state==='done'){t0+=dt;if(t0>4.5){state='dial';shackle=0;newCombo()}}
    },
    draw(x,t){bg(x);
      // combination slots
      txt(x,'COMBINATION',14,18,C.dim,9);
      combo.forEach((n,i)=>{const X=14+i*38,Y=28,ok=i<stage,cur=i===stage&&state==='dial';
        rr(x,X,Y,34,22,2);x.fillStyle=ok?'#3cf2b01f':C.panel;x.fill();x.strokeStyle=ok?C.green:cur?C.amber:C.line;x.lineWidth=1;x.stroke();
        txt(x,String(n).padStart(2,'0'),X+17,Y+11.5,ok?C.green:cur?C.amber:C.dim,12,'center',700)});
      txt(x,state==='dial'?(still>.1&&num()===combo[stage]?'hold\u2026':'turn to '+String(combo[stage]).padStart(2,'0')):state==='open'?'unlocked':'opening case',W-14,39,state==='dial'?C.dim:C.green,9,'right');
      if(state==='reel'||state==='done'){drawReel(x,t);return}
      // shackle (pops up when unlocked)
      const lift=shackle*12,sy=cy-R-14-lift;x.strokeStyle=stage>=3?C.green:'#cfc3ab';x.lineWidth=6;x.lineCap='round';
      if(stage>=3){glowOn(x,C.green,10)}
      x.beginPath();x.moveTo(cx-22,cy-R+2);x.lineTo(cx-22,sy);x.arc(cx,sy,22,Math.PI,0);x.lineTo(cx+22,cy-R+2-lift*1.4);x.stroke();glowOff(x);
      // body ring
      x.save();x.translate(cx,cy);
      const g=x.createRadialGradient(-20,-24,6,0,0,R+12);g.addColorStop(0,'#2b2133');g.addColorStop(1,'#0f0a14');
      x.beginPath();x.arc(0,0,R+10,0,TAU);x.fillStyle=g;x.fill();x.strokeStyle=C.amber+'aa';x.lineWidth=2;x.stroke();
      if(flash>0){glowOn(x,C.green,24*flash);x.strokeStyle=`rgba(60,242,176,${flash})`;x.lineWidth=3;x.beginPath();x.arc(0,0,R+10,0,TAU);x.stroke();glowOff(x)}
      // rotating face
      x.rotate(ang);
      x.beginPath();x.arc(0,0,R,0,TAU);x.fillStyle='#1a1222';x.fill();
      for(let i=0;i<N;i++){const a=i/N*TAU-Math.PI/2,big=i%5===0,r0=R-(big?14:8);
        x.strokeStyle=big?C.bone:'#eadfc866';x.lineWidth=big?2:1;x.beginPath();x.moveTo(Math.cos(a)*r0,Math.sin(a)*r0);x.lineTo(Math.cos(a)*(R-3),Math.sin(a)*(R-3));x.stroke();
        if(i%10===0){x.save();x.translate(Math.cos(a)*(R-26),Math.sin(a)*(R-26));x.rotate(a+Math.PI/2);txt(x,String(i),0,0,C.bone,11,'center',700);x.restore()}}
      // knurled knob + sigil
      x.beginPath();x.arc(0,0,R*.42,0,TAU);x.fillStyle='#241a2d';x.fill();
      for(let i=0;i<36;i++){const a=i/36*TAU;x.strokeStyle='#eadfc81c';x.lineWidth=1;x.beginPath();x.moveTo(Math.cos(a)*R*.34,Math.sin(a)*R*.34);x.lineTo(Math.cos(a)*R*.42,Math.sin(a)*R*.42);x.stroke()}
      x.strokeStyle=C.amber;x.lineWidth=1.5;x.beginPath();for(let i=0;i<=3;i++){const a=i/3*TAU-Math.PI/2;x.lineTo(Math.cos(a)*R*.24,Math.sin(a)*R*.24)}x.stroke();
      x.restore();
      // keyhole pulse + pointer
      const kp=.5+.5*Math.sin(t*3);glowOn(x,C.red,8+kp*8);x.fillStyle=stage>=3?C.green:C.red;x.beginPath();x.arc(cx,cy,5,0,TAU);x.fill();glowOff(x);
      x.fillStyle=C.amber;x.beginPath();x.moveTo(cx,cy-R-1);x.lineTo(cx-6,cy-R-11);x.lineTo(cx+6,cy-R-11);x.closePath();x.fill();
      txt(x,String(num()).padStart(2,'0'),W-14,H-16,C.bone,11,'right',700);
      txt(x,'cases opened '+wins,14,H-16,C.dim,9);
    }
  };
  function drawReel(x,t){
    const top=78,h=92,iw=50,gap=4,mid=W/2;
    rr(x,10,top-8,W-20,h+16,3);x.fillStyle=C.panel;x.fill();x.strokeStyle=C.line;x.stroke();
    x.save();x.beginPath();x.rect(12,top-6,W-24,h+12);x.clip();
    reel.items.forEach((q,i)=>{const X=mid-iw/2+i*(iw+gap)-reel.off;if(X<-iw||X>W)return;
      const g=x.createLinearGradient(0,top,0,top+h);g.addColorStop(0,'#1f1628');g.addColorStop(1,q[1]+'55');rr(x,X,top,iw,h,2);x.fillStyle=g;x.fill();
      x.fillStyle=q[1];x.fillRect(X,top+h-4,iw,4);
      // little blade silhouette
      x.save();x.translate(X+iw/2,top+h/2-6);x.rotate(-.6);x.fillStyle='#eadfc8cc';x.fillRect(-16,-2.5,26,5);x.fillStyle=q[1];x.fillRect(-22,-3.5,7,7);x.restore()});
    x.restore();
    // edge fades + center line
    const fl=x.createLinearGradient(10,0,70,0);fl.addColorStop(0,C.bg);fl.addColorStop(1,'#0d091200');x.fillStyle=fl;x.fillRect(10,top-8,60,h+16);
    const fr=x.createLinearGradient(W-10,0,W-70,0);fr.addColorStop(0,C.bg);fr.addColorStop(1,'#0d091200');x.fillStyle=fr;x.fillRect(W-70,top-8,60,h+16);
    glowOn(x,C.amber,10);x.fillStyle=C.amber;x.fillRect(mid-1,top-12,2,h+24);glowOff(x);
    if(state==='done'){const q=reel.items[Math.round((reel.off)/(iw+gap))]||reel.items[reel.win];const k=ease(clamp(t0/.4,0,1));
      x.globalAlpha=k;glowOn(x,q[1],18);txt(x,q[0].toUpperCase(),mid,top+h+34,q[1],15,'center',800);glowOff(x);
      txt(x,'tap to lock it again',mid,top+h+56,C.dim,9,'center');x.globalAlpha=1}
    else txt(x,'rolling\u2026',mid,top+h+34,C.dim,10,'center');
  }
};

/* ================= CS2 Market Analysis Bot: drag the price, watch the signal ================= */
TOYS.candles=()=>{
  const n=34,cw=7,X0=12,X1=W-44,top=40,ch=128,rtop=190,rh=44;
  const candles=[];let p=40;
  for(let i=0;i<n;i++){const o=p;p=Math.max(5,p+(Math.random()-.5)*2.4+Math.sin(i/5)*.5);const c=p;candles.push({o,c,h:Math.max(o,c)+Math.random()*1.2,l:Math.min(o,c)-Math.random()*1.2})}
  let live={o:p,c:p,h:p,l:p},tick=0,drag=false,target=null,vel=0,sig='HOLD',sigT=0,alerts=[],py=0,hover=false;
  let lo=0,hi=1;
  const closes=()=>candles.map(k=>k.c).concat(live.c);
  function rsi(arr,per=14){if(arr.length<per+1)return 50;let g=0,l=0;for(let i=arr.length-per;i<arr.length;i++){const d=arr[i]-arr[i-1];if(d>0)g+=d;else l-=d}if(l===0)return 100;const rs=g/l;return 100-100/(1+rs)}
  function bands(arr,per=20){const out=[];for(let i=0;i<arr.length;i++){if(i<per-1){out.push(null);continue}const s=arr.slice(i-per+1,i+1),m=s.reduce((a,b)=>a+b)/per,sd=Math.sqrt(s.reduce((a,b)=>a+(b-m)**2,0)/per);out.push([m,m+2*sd,m-2*sd])}return out}
  const yOf=v=>top+ch-(v-lo)/(hi-lo)*ch, vOf=y=>lo+(top+ch-y)/ch*(hi-lo);
  return {
    label:'A live candlestick chart. Drag up or down to move the price; the RSI and buy or sell signal react.',
    hint:'<b>Fidget</b> \u00b7 drag the price up or down and watch the signal',
    get cursor(){return drag?'grabbing':'ns-resize'},
    down(pt){drag=true;target=vOf(pt.y);py=pt.y},
    move(pt,held){hover=true;py=pt.y;if(drag&&held)target=vOf(pt.y)},
    up(){drag=false;target=null},leave(){hover=false},
    key(k){if(k==='ArrowUp'){vel+=6;return true}if(k==='ArrowDown'){vel-=6;return true}return false},
    step(dt,t){
      // price: spring toward the pointer while held, else a gentle random walk with momentum
      if(target!=null){vel+=(target-live.c)*dt*30;vel*=Math.pow(.02,dt)}else{vel+=(Math.random()-.5)*dt*26;vel*=Math.pow(.25,dt)}
      live.c=Math.max(1,live.c+vel*dt);live.h=Math.max(live.h,live.c);live.l=Math.min(live.l,live.c);
      tick+=dt;if(tick>.55){tick=0;candles.push(live);if(candles.length>n)candles.shift();live={o:live.c,c:live.c,h:live.c,l:live.c}}
      const all=candles.concat(live);const mn=Math.min(...all.map(k=>k.l)),mx=Math.max(...all.map(k=>k.h));const pad=(mx-mn)*.12+1;
      lo=lerp(lo||mn-pad,mn-pad,1-Math.pow(.02,dt));hi=lerp(hi||mx+pad,mx+pad,1-Math.pow(.02,dt));
      const r=rsi(closes());const ns=r<30?'BUY':r>70?'SELL':'HOLD';
      if(ns!==sig){sig=ns;sigT=0;if(ns!=='HOLD'){alerts.unshift({s:ns,p:live.c,t:0});alerts.length=Math.min(alerts.length,2);buzz(12)}}
      sigT+=dt;alerts.forEach(a=>a.t+=dt);alerts=alerts.filter(a=>a.t<3.2);
    },
    draw(x,t){bg(x);
      const arr=closes(),bb=bands(arr),r=rsi(arr),all=candles.concat(live);
      txt(x,'AK \u00b7 REDLINE   1m',14,18,C.dim,9);
      const col=sig==='BUY'?C.green:sig==='SELL'?C.red:C.bone;
      rr(x,W-70,8,58,22,2);x.fillStyle=col+'22';x.fill();x.strokeStyle=col;x.stroke();
      if(sig!=='HOLD')glowOn(x,col,10+6*Math.sin(t*6));txt(x,sig,W-41,19.5,col,11,'center',800);glowOff(x);
      // grid
      x.strokeStyle='#eadfc80f';x.lineWidth=1;for(let i=0;i<=4;i++){const y=top+i*ch/4;x.beginPath();x.moveTo(X0,y);x.lineTo(X1,y);x.stroke()}
      const xi=i=>X0+4+i*((X1-X0-8)/(n));
      // bollinger band fill
      x.beginPath();let st=false;bb.forEach((b,i)=>{if(!b)return;const X=xi(i)+cw/2;if(!st){x.moveTo(X,yOf(b[1]));st=true}else x.lineTo(X,yOf(b[1]))});
      for(let i=bb.length-1;i>=0;i--){const b=bb[i];if(!b)break;x.lineTo(xi(i)+cw/2,yOf(b[2]))}x.closePath();x.fillStyle='#f2a5410f';x.fill();
      [1,2,0].forEach(k=>{x.beginPath();st=false;bb.forEach((b,i)=>{if(!b)return;const X=xi(i)+cw/2,Y=yOf(b[k]);st?x.lineTo(X,Y):(x.moveTo(X,Y),st=true)});x.strokeStyle=k?'#f2a54155':'#f2a541aa';x.setLineDash(k?[2,3]:[]);x.stroke();x.setLineDash([])});
      // candles
      all.forEach((k,i)=>{const X=xi(i),up=k.c>=k.o,c=up?C.green:C.red;x.strokeStyle=c;x.lineWidth=1;x.beginPath();x.moveTo(X+cw/2,yOf(k.h));x.lineTo(X+cw/2,yOf(k.l));x.stroke();
        const y0=yOf(Math.max(k.o,k.c)),y1=yOf(Math.min(k.o,k.c));x.fillStyle=i===all.length-1?c:up?c+'cc':c+'bb';x.fillRect(X,y0,cw,Math.max(1.5,y1-y0))});
      // price tag + drag handle
      const yl=yOf(live.c);x.strokeStyle='#eadfc855';x.setLineDash([3,3]);x.beginPath();x.moveTo(X0,yl);x.lineTo(X1,yl);x.stroke();x.setLineDash([]);
      rr(x,X1+2,yl-8,40,16,2);x.fillStyle=drag?C.amber:C.bone;x.fill();txt(x,live.c.toFixed(2),X1+22,yl+.5,C.bg,9,'center',800);
      if(drag||hover){x.strokeStyle=C.amber+'88';x.beginPath();x.arc(X1-6,clamp(py,top,top+ch),6,0,TAU);x.stroke()}
      // RSI pane
      txt(x,'RSI 14',14,rtop-8,C.dim,9);txt(x,r.toFixed(0),W-14,rtop-8,col,9,'right',800);
      x.fillStyle='#eadfc808';x.fillRect(X0,rtop+rh*.3,X1-X0,rh*.4);
      [.3,.7].forEach(f=>{x.strokeStyle='#eadfc826';x.setLineDash([2,3]);x.beginPath();x.moveTo(X0,rtop+rh*f);x.lineTo(X1,rtop+rh*f);x.stroke()});x.setLineDash([]);
      x.beginPath();for(let i=15;i<=arr.length;i++){const v=rsi(arr.slice(0,i)),X=xi(i-1)+cw/2,Y=rtop+rh*(1-v/100);i===15?x.moveTo(X,Y):x.lineTo(X,Y)}
      x.strokeStyle=C.bone;x.lineWidth=1.4;x.stroke();
      // alerts, like the bot's Discord pings
      alerts.forEach((a,i)=>{const k=clamp(a.t/.25,0,1)*clamp((3.2-a.t)/.4,0,1),c=a.s==='BUY'?C.green:C.red;x.globalAlpha=k;
        rr(x,X0+6,top+6+i*24+(1-k)*-6,150,20,2);x.fillStyle='#0d0912ee';x.fill();x.strokeStyle=c+'aa';x.stroke();
        txt(x,`\u25c9 ${a.s} signal @ ${a.p.toFixed(2)}`,X0+14,top+16.5+i*24+(1-k)*-6,c,9);x.globalAlpha=1});
    }
  };
};

/* ================= Networking Team Bot: file tickets, the bot triages them ================= */
TOYS.tickets=()=>{
  const lanes=[{n:'INTAKE',x:14},{n:'IN PROGRESS',x:110},{n:'RESOLVED',x:206}],LW=80,LT=58,LB=196,TH=17;
  const PRI=[['P1',C.red],['P2',C.amber],['P3',C.green]];
  let tk=[],id=1040,botT=0,look={x:150,y:30},msg='tap to file a ticket',msgT=0,hist=[],hT=0,drag=null,blink=0,eyeHit=0;
  const pos=(lane,idx)=>({x:lanes[lane].x+4,y:LB-TH-2-idx*(TH+3)});
  const inLane=l=>tk.filter(k=>k.lane===l&&k!==drag?.k);
  function relayout(){[0,1,2].forEach(l=>{const L=tk.filter(k=>k.lane===l).sort((a,b)=>a.ord-b.ord);L.forEach((k,i)=>{const p=pos(l,i);k.tx=p.x;k.ty=p.y})})}
  let ord=0;
  function file(px){if(inLane(0).length>=7){msg='intake full, the bot is on it';msgT=0;return}
    const p=Math.random()<.2?0:Math.random()<.55?1:2;const k={id:++id,p,lane:0,ord:ord++,x:lanes[0].x+4,y:LT-20,vy:0,tx:0,ty:0,rot:(Math.random()-.5)*.5,age:0};tk.push(k);relayout();
    msg=`#${k.id} filed \u00b7 ${PRI[p][0]}`;msgT=0;buzz(5)}
  function botStep(){
    // close one finished ticket, else pick the most urgent from intake
    const wip=tk.filter(k=>k.lane===1).sort((a,b)=>b.age-a.age)[0];
    if(wip&&wip.age>2.2&&(Math.random()<.6||!tk.some(k=>k.lane===0))){wip.lane=2;wip.ord=ord++;wip.stamp=0;msg=`#${wip.id} resolved`;look={x:wip.x+36,y:wip.y};}
    else{const q=tk.filter(k=>k.lane===0).sort((a,b)=>a.p-b.p||a.ord-b.ord)[0];if(q&&tk.filter(k=>k.lane===1).length<7){q.lane=1;q.ord=ord++;q.age=0;msg=`#${q.id} triaged \u00b7 ${PRI[q.p][0]} first`;look={x:q.x+36,y:q.y}}else return}
    msgT=0;eyeHit=1;
    const done=tk.filter(k=>k.lane===2).sort((a,b)=>a.ord-b.ord);if(done.length>7)done[0].gone=0;
    relayout()}
  // a few tickets already waiting, so the board is alive when the book opens
  for(let i=0;i<3;i++)file();msg='tap to file a ticket';
  const hit=pt=>tk.find(k=>!k.gone&&pt.x>=k.x&&pt.x<=k.x+LW-8&&pt.y>=k.y&&pt.y<=k.y+TH);
  return {
    label:'A ticket board with three lanes. Tap to file tickets; the bot triages them by priority and resolves them.',
    hint:'<b>Fidget</b> \u00b7 tap to file tickets, drag them between lanes',
    get cursor(){return drag?'grabbing':'pointer'},
    down(pt){const k=hit(pt);if(k){drag={k,dx:pt.x-k.x,dy:pt.y-k.y};return}file(pt.x)},
    move(pt,held){if(drag&&held){drag.k.x=pt.x-drag.dx;drag.k.y=pt.y-drag.dy}},
    up(pt){if(!drag)return;const k=drag.k;drag=null;let l=0,b=1e9;lanes.forEach((L,i)=>{const d=Math.abs(pt.x-(L.x+LW/2));if(d<b){b=d;l=i}});
      if(l!==k.lane){k.lane=l;k.ord=ord++;k.age=0;if(l===2)k.stamp=0;msg=`#${k.id} moved by hand`;msgT=0;buzz(6)}relayout()},
    key(k){if(k===' '||k==='Enter'){file(0);return true}return false},
    step(dt){botT+=dt;msgT+=dt;blink+=dt;eyeHit=Math.max(0,eyeHit-dt*2);
      const load=tk.filter(k=>k.lane<2).length;if(botT>Math.max(.45,1.2-load*.06)){botT=0;botStep()}
      tk.forEach(k=>{if(drag&&drag.k===k)return;k.age+=dt;k.x=lerp(k.x,k.tx,1-Math.pow(.0008,dt));
        // drop in with a little bounce
        const dy=k.ty-k.y;k.vy+=dy*dt*120;k.vy*=Math.pow(.004,dt);k.y+=k.vy*dt;k.rot=lerp(k.rot,0,1-Math.pow(.02,dt));
        if(k.stamp!=null)k.stamp=Math.min(1,k.stamp+dt*3);if(k.gone!=null)k.gone+=dt});
      tk=tk.filter(k=>!(k.gone>.5));if(tk.some(k=>k.gone===0))relayout();
      hT+=dt;if(hT>.25){hT=0;hist.push(load);if(hist.length>48)hist.shift()}},
    draw(x,t){bg(x);
      // bot eye (the sigil watching the queue)
      const ex=150,ey=24,open=(blink%4)<3.88?1:.15;
      x.strokeStyle=C.bone;x.lineWidth=1.5;x.beginPath();x.moveTo(ex,ey-15);x.lineTo(ex+19,ey+11);x.lineTo(ex-19,ey+11);x.closePath();x.stroke();
      x.beginPath();x.ellipse(ex,ey+3,11,5*open,0,0,TAU);x.stroke();
      const lx=clamp((look.x-ex)/40,-1,1)*4,ly=clamp((look.y-ey)/80,-1,1)*1.5*open;
      glowOn(x,C.red,6+eyeHit*14);x.fillStyle=C.red;x.beginPath();x.arc(ex+lx,ey+3+ly,2.6*open+.4,0,TAU);x.fill();glowOff(x);
      txt(x,'TICKET BOT',14,18,C.dim,9);
      x.globalAlpha=clamp(1.6-msgT*.25,.45,1);txt(x,msg,W-14,18,C.bone,9,'right');x.globalAlpha=1;
      // lanes
      lanes.forEach((L,i)=>{rr(x,L.x,LT-14,LW,LB-LT+18,2);x.fillStyle=C.panel;x.fill();x.strokeStyle=C.line;x.stroke();
        txt(x,L.n,L.x+6,LT-5,i===2?C.green:i===1?C.amber:C.dim,8);
        txt(x,String(tk.filter(k=>k.lane===i&&!k.gone).length),L.x+LW-6,LT-5,C.dim,8,'right')});
      // tickets
      tk.slice().sort((a,b)=>(drag&&a===drag.k)-(drag&&b===drag.k)).forEach(k=>{const a=k.gone!=null?1-k.gone*2:1;if(a<=0)return;x.globalAlpha=a;
        x.save();x.translate(k.x+(LW-8)/2,k.y+TH/2);x.rotate(k.rot+(drag&&drag.k===k?.05:0));const w=LW-8,c=PRI[k.p][1];
        if(drag&&drag.k===k){x.shadowColor='#000';x.shadowBlur=12;x.shadowOffsetY=4}
        rr(x,-w/2,-TH/2,w,TH,2);x.fillStyle=k.lane===2?'#1b2a24':'#221a2b';x.fill();x.shadowBlur=0;x.shadowOffsetY=0;
        x.fillStyle=c;x.fillRect(-w/2,-TH/2,3,TH);
        txt(x,'#'+k.id,-w/2+8,.5,C.bone,8.5,'left',700);txt(x,PRI[k.p][0],w/2-5,.5,c,8,'right',800);
        if(k.lane===1){const pr=clamp(k.age/2.2,0,1);x.fillStyle=C.amber+'66';x.fillRect(-w/2+3,TH/2-2,(w-3)*pr,2)}
        if(k.stamp){x.globalAlpha=a*k.stamp;x.strokeStyle=C.green;x.lineWidth=1.4;x.beginPath();x.moveTo(w/2-28,0);x.lineTo(w/2-24,4);x.lineTo(w/2-18,-4);x.stroke()}
        x.restore();x.globalAlpha=1});
      // workload sparkline + naive forecast
      const sx=14,sy=216,sw=W-28,sh=30;txt(x,'QUEUE',sx,sy-6,C.dim,8);txt(x,'forecast \u2504',sx+sw,sy-6,C.amber,8,'right');
      x.strokeStyle='#eadfc814';x.strokeRect(sx+.5,sy+.5,sw,sh);
      const M=Math.max(6,...hist),hx=i=>sx+i/(48+12)*sw,hy=v=>sy+sh-2-v/M*(sh-4);
      if(hist.length>1){x.beginPath();hist.forEach((v,i)=>i?x.lineTo(hx(i),hy(v)):x.moveTo(hx(i),hy(v)));x.strokeStyle=C.bone;x.lineWidth=1.3;x.stroke();
        // least squares over the last 16 samples, projected 12 ahead
        const s=hist.slice(-16),m=s.length,mx=(m-1)/2,my=s.reduce((a,b)=>a+b,0)/m;let nu=0,de=0;s.forEach((v,i)=>{nu+=(i-mx)*(v-my);de+=(i-mx)**2});const sl=de?nu/de:0;
        const i0=hist.length-1,v0=my+sl*(m-1-mx);x.beginPath();x.moveTo(hx(i0),hy(v0));x.lineTo(hx(i0+12),hy(clamp(v0+sl*12,0,M)));x.setLineDash([3,3]);x.strokeStyle=C.amber;x.stroke();x.setLineDash([])}
    }
  };
};

window.Fidget={mount,stop,kinds:Object.keys(TOYS)};
})();
