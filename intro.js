"use strict";
/* Kiosk-Intro: Lappen nehmen → wischen → Chef kommt durch den Gang → Keller → Schrank → Boden bricht ein → Labyrinth. */
const BOSS={name:'Brandt',skin:'#d8a583',style:'short',hair:'#8d8b86',eyes:'#4a4f58',coat:'#1f2433',pants:'#17191f',wear:'jacket',acc:'glasses',perk:'run',build:1.12};
const BOSS_LINES=[
  'He, du! Lass den Lappen liegen. Du musst in den Keller.',
  'Hinter dem Lager ist die Treppe. Die Tür klemmt, schieb sie einfach ein Stück auf.',
  'Im Schrank neben der Treppe liegt noch Ware. Hol die raus.',
  'Und mach das Licht erst an, wenn du unten bist. Da unten ist es nicht allein.'
];
let IN=null,CAR=null,LASTVP_OK=true;
const setFade=a=>{$('fade').style.opacity=a};
const subSet=(text,who)=>{const s=$('sub');s.textContent=text?(who?who+': ':'')+text:'';s.classList.toggle('on',!!text)};
function overlayCtx(){const c=$('ov');if(c.width!==innerWidth||c.height!==innerHeight){c.width=innerWidth;c.height=innerHeight}return c.getContext('2d')}
function roundR(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r)}

/* Sätze einzeln sprechen, mit leicht wechselnder Tonhöhe und Geschwindigkeit, damit es weniger nach Roboter klingt */
function speakHuman(text,onEnd){
  if(!synth||CFG.voice*CFG.vol<=0){if(onEnd)setTimeout(onEnd,1500);return}
  try{
    synth.cancel();
    const parts=text.split(/(?<=[.!?])\s+/),v=bestVoice();
    parts.forEach((p,i)=>{
      const u=new SpeechSynthesisUtterance(p);u.lang='de-DE';if(v)u.voice=v;
      u.rate=.9+rnd(-.04,.03);u.pitch=.98+rnd(-.05,.04);u.volume=CFG.voice*CFG.vol;
      if(i===parts.length-1&&onEnd)u.onend=onEnd;
      synth.speak(u);
    });
  }catch(e){if(onEnd)setTimeout(onEnd,1500)}
}

/* Zeilen nacheinander anzeigen; die Erzählung bleibt als Text, der Chef wird gesprochen */
function sayLines(lines,done){IN.q=lines.slice();IN.done=done||null;nextLine()}
function nextLine(){
  if(!IN)return;
  const l=IN.q.shift();
  if(!l){subSet('');const d=IN.done;IN.done=null;if(d)d();return}
  IN.cur=l;IN.curT=Math.max(3.2,l.t.length*.07+1);
  subSet(l.t,l.who||'');
  if(l.who)speakHuman(l.t);
}
function introObj(a,b){$('o1').textContent=a;$('o2').textContent=b;$('o2').style.opacity=1}
const inRoomNow=()=>P.x>14&&P.x<32&&P.z>114&&P.z<132;
const dist2=(ax,az,bx,bz)=>Math.hypot(ax-bx,az-bz);

function startIntro(){
  audioInit();musicStart();MP=null;
  newGame('market');
  state='intro';show(null);
  $('hud').hidden=false;document.body.classList.add('intro');
  buildShop();
  const fig=renderFigure(BOSS,640,900,.12,'full');
  const bc=document.createElement('canvas');bc.width=640;bc.height=900;bc.getContext('2d').drawImage(fig,0,0);
  const path=MARKET.bossPath.map(p=>p.slice());
  IN={t:0,phase:'rag',hasRag:false,cleaned:0,wipe:null,cur:null,curT:0,q:[],done:null,fallT:0,ended:false,lbl:'',
    spots:MARKET.spots.map(([x,z])=>({kind:'spot',x,z,done:false})),
    rag:{x:MARKET.rag[0],z:MARKET.rag[1],got:false},
    B:{x:path[0][0],z:path[0][1],vis:false,walking:false,path,bi:0},bossCv:bc};
  P.x=MARKET.start[0];P.z=MARKET.start[1];P.yaw=Math.PI/2;P.pit=0;camYaw=null;
  S.drop=0;
  introObj('☐ Wischlappen hinter dem Tresen nehmen','☐ Die 5 Flecken im Laden wischen');
  say('Hinter dem Tresen liegt ein Lappen. Such ihn und drück E.',5);
  cv.focus();lock();
  setFade(1);setTimeout(()=>setFade(0),80);
}

/* Projektion Welt → Bildschirm mit der letzten Kamera-Matrix */
function projectW(m,x,y,z){
  const cx=m[0]*x+m[4]*y+m[8]*z+m[12],cy=m[1]*x+m[5]*y+m[9]*z+m[13],cw=m[3]*x+m[7]*y+m[11]*z+m[15];
  if(cw<=.05)return null;
  return {x:(cx/cw*.5+.5)*innerWidth,y:(.5-cy/cw*.5)*innerHeight};
}
function drawOverlay(){
  const g=overlayCtx(),w=innerWidth,h=innerHeight;g.clearRect(0,0,w,h);
  if(IN.B.vis&&LASTVP){
    const top=projectW(LASTVP,IN.B.x,1.85,IN.B.z),foot=projectW(LASTVP,IN.B.x,0,IN.B.z);
    if(top&&foot){const hp=foot.y-top.y,wp=hp*640/900;g.drawImage(IN.bossCv,foot.x-wp/2,top.y,wp,hp)}
  }
  if(IN.hasRag&&IN.phase!=='fall'){
    const k=IN.wipe?Math.sin(IN.wipe.t*9):0,cx=w*.8+k*40,cy=h*.82+(IN.wipe?Math.abs(k)*20:0);
    g.save();g.translate(cx,cy);g.rotate(-.25+k*.12);
    g.fillStyle='#cfc9ad';g.strokeStyle='#5a5540';g.lineWidth=4;roundR(g,-120,-60,240,130,18);g.fill();g.stroke();
    g.fillStyle='#6b5a2a99';[[-40,-10,30],[30,20,22],[-5,25,18]].forEach(([x,y,r])=>{g.beginPath();g.arc(x,y,r,0,6.2832);g.fill()});
    g.restore();
  }
}

/* Ziel in Reichweite für E */
function introTarget(){
  if(!IN||IN.cur||IN.wipe)return null;
  if(IN.phase==='rag'){return !IN.rag.got&&dist2(P.x,P.z,IN.rag.x,IN.rag.z)<2.2?{kind:'rag'}:null}
  if(IN.phase==='clean'){
    let best=null,bd=2.2;
    for(const sp of IN.spots){if(sp.done)continue;const d=dist2(P.x,P.z,sp.x,sp.z);if(d<bd){bd=d;best=sp}}
    return best;
  }
  if(IN.phase==='cab'){
    const c=MARKET.cab;if(dist2(P.x,P.z,c[0],c[1])<2.6)return {kind:'cab'};
  }
  return null;
}
function introInteract(){
  if(!IN||IN.ended||IN.wipe)return;
  const t=introTarget();if(!t)return;
  if(t.kind==='rag'){
    IN.rag.got=true;IN.hasRag=true;IN.phase='clean';noise(700,.2,.3,0,'highpass');
    introObj('☑ Wischlappen genommen','☐ Die 5 Flecken im Laden wischen 0/5');
    say('Der Lappen ist nass. Geh an die Flecken und drück E zum Wischen.',4);
    return;
  }
  if(t.kind==='spot'){IN.wipe={sp:t,t:0};noise(500,.15,1.6,0,'highpass');return}
  if(t.kind==='cab'){
    IN.phase='fall';IN.fallT=IN.t;
    INV.push('fire');
    introObj('☑ Laden gewischt','☑ Im Schrank nachgesehen');
    $('prompt').classList.remove('on');IN.lbl='';
    sayLines([{t:'Eine Fackel und ein Feuerzeug, ganz hinten im Schrank. Dann knackt das Holz unter dir.'}],()=>{});
    noise(1400,.5,.5,0);tone(60,30,.6,.8);
  }
}
function finishWipe(){
  const sp=IN.wipe.sp;IN.wipe=null;sp.done=true;IN.cleaned++;noise(900,.22,.5,0,'highpass');
  introObj('☑ Wischlappen genommen',`☐ Die 5 Flecken im Laden wischen ${IN.cleaned}/5`);
  if(IN.cleaned<5){say('Ein Fleck weniger.',1.6);return}
  introObj('☑ 5 Flecken gewischt','☐ Der Chef kommt aus dem Gang');
  IN.phase='boss';IN.B.vis=true;IN.B.walking=true;
}
function startBossLines(){
  sayLines(BOSS_LINES.map(t=>({who:BOSS.name,t})),()=>{IN.phase='keller';introObj('☑ 5 Flecken gewischt','☐ Hinter dem Lager in den Keller gehen')});
}

function tickIntro(dt){
  if(!IN||IN.ended)return;
  IN.t+=dt;S.t+=dt;const T=IN.t;
  flick=Math.sin(T*23)>.93?.3:1;

  /* Zeilen weiterschalten */
  if(IN.cur){IN.curT-=dt;if(IN.curT<=0){IN.cur=null;nextLine()}}

  /* Wischen dauert einen Moment */
  if(IN.wipe){IN.wipe.t+=dt;if(IN.wipe.t>=1.6)finishWipe()}

  /* Chef läuft aus dem Gang in den Laden */
  if(IN.B.walking){
    const B=IN.B,tg=B.path[B.bi+1],dx=tg[0]-B.x,dz=tg[1]-B.z,d=Math.hypot(dx,dz),st=1.5*dt;
    if(d<=st){B.x=tg[0];B.z=tg[1];B.bi++;if(B.bi>=B.path.length-1){B.walking=false;startBossLines()}}
    else{B.x+=dx/d*st;B.z+=dz/d*st}
  }

  /* Bewegung wie im Spiel, Sicht bleibt frei */
  if(IN.phase!=='fall'&&!IN.wipe){
    const mz=(keys.KeyW?1:0)-(keys.KeyS?1:0)-touchMove[1];
    const mx=(keys.KeyD?1:0)-(keys.KeyA?1:0)+touchMove[0];
    if(keys.ArrowLeft)P.yaw-=1.8*dt;
    if(keys.ArrowRight)P.yaw+=1.8*dt;
    const ml=Math.hypot(mx,mz),k=ml>1?1/ml:1;
    const s=Math.sin(P.yaw),c=Math.cos(P.yaw),sp=2.1*dt,ox=P.x,oz=P.z;
    move(P,(s*mz+c*mx)*sp*k,(-c*mz+s*mx)*sp*k,.28);
    const moved=Math.hypot(P.x-ox,P.z-oz);P.bob+=moved*2.9;
    if(IN.phase==='keller'&&inRoomNow()){IN.phase='cab';introObj('☑ Hinter dem Lager gefunden','☐ Im Schrank nachsehen');say('Der Schrank. Drück E.',3)}
  }

  /* Eingabeaufforderung */
  const tg=introTarget();const lbl=tg?({rag:'Wischlappen nehmen',spot:'Wischen',cab:'Schrank öffnen'})[tg.kind]:'';
  if(lbl!==IN.lbl){IN.lbl=lbl;$('prompt').innerHTML=lbl?`<kbd>E</kbd>${lbl}`:'';$('prompt').classList.toggle('on',!!lbl)}

  /* Einsturz: Kamera sinkt, Schwarz, dann Labyrinth */
  if(IN.phase==='fall'){
    const f=T-IN.fallT;
    if(f>1.6){
      S.drop=-Math.min(2.6,(f-1.6)*1.6)+Math.sin(T*41)*.02;
      P.pit=Math.sin(T*27)*.03*Math.min(1,f);
      if(f>2.2)setFade(Math.min(1,(f-2.2)/1.2));
      if(f>3.6)endIntro();
    }
  }
  drawOverlay();
}
function endIntro(){
  if(!IN||IN.ended)return;
  IN.ended=true;hush();setFade(1);
  setTimeout(startMazeFromIntro,1200);
}
function skipIntro(){if(IN&&!IN.ended)endIntro()}
function startMazeFromIntro(){
  IN=null;newGame('maze');state='play';show(null);$('hud').hidden=false;
  document.body.classList.remove('intro');
  S.drop=.35;subSet('');overlayCtx().clearRect(0,0,innerWidth,innerHeight);
  setTimeout(()=>setFade(0),60);
  say('Du liegst unten. Irgendwo hier sind fünf Kassetten. Die grüne Zone ist sicher.',6);
  cv.focus();lock();
}

/* ---- Ende: Auto fährt weg ---- */
function startCar(){
  state='car';show(null);$('hud').hidden=true;subSet('');cv.style.visibility='hidden';
  CAR={t:0,eng:[]};
  if(AC){
    const t=AC.currentTime,f=AC.createBiquadFilter(),g=AC.createGain();
    f.type='lowpass';f.frequency.setValueAtTime(260,t);f.frequency.linearRampToValueAtTime(760,t+10);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.8,t+1);g.gain.linearRampToValueAtTime(.0001,t+11.4);
    f.connect(g);g.connect(sfx);
    for(const [ty,a,b,vol] of [['sawtooth',38,92,1],['square',76,184,.14],['sawtooth',19,46,.8]]){
      const o=AC.createOscillator(),og=AC.createGain();o.type=ty;o.frequency.setValueAtTime(a,t);o.frequency.linearRampToValueAtTime(b,t+10);
      og.gain.value=vol*.5;o.connect(og);og.connect(f);o.start(t);o.stop(t+11.5);CAR.eng.push(o);
    }
  }
}
function carTick(dt){
  if(!CAR)return;
  CAR.t+=dt;const T=CAR.t,c=overlayCtx(),w=innerWidth,h=innerHeight,hor=h*.56;
  let g=c.createLinearGradient(0,0,0,hor);g.addColorStop(0,'#03050a');g.addColorStop(1,'#1c2230');c.fillStyle=g;c.fillRect(0,0,w,hor+2);
  g=c.createLinearGradient(0,hor,0,h);g.addColorStop(0,'#17191e');g.addColorStop(1,'#050506');c.fillStyle=g;c.fillRect(0,hor,w,h-hor);
  c.strokeStyle='#ffffff12';c.lineWidth=2;
  for(let k=-7;k<=7;k++){c.beginPath();c.moveTo(w/2,hor);c.lineTo(w/2+k*w*.2,h);c.stroke()}
  for(let k=0;k<10;k++){
    const d=Math.pow((T*.18+k/10)%1,1.7),side=k%2?1:-1,x=w/2+side*w*(.05+.42*d),y=hor+(h*.5-hor)*d*.6,r=6+70*d;
    const gr=c.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,'rgba(255,205,130,.55)');gr.addColorStop(1,'rgba(255,205,130,0)');c.fillStyle=gr;c.fillRect(x-r,y-r,2*r,2*r);
  }
  const p=Math.min(1,T/9),s=1-.93*(p*p*.6+p*.4),cw=Math.min(w,h)*.62*s,ch=cw*.36,cx=w/2+Math.sin(T*1.3)*4*s,base=hor+(h*.86-hor)*s,top=base-ch*1.05;
  const pool=c.createRadialGradient(cx,base,0,cx,base,cw*.7);pool.addColorStop(0,'rgba(255,30,30,.22)');pool.addColorStop(1,'rgba(255,30,30,0)');
  c.fillStyle=pool;c.fillRect(cx-cw*.7,base-cw*.35,cw*1.4,cw*.7);
  c.fillStyle='#07080b';c.fillRect(cx-cw*.46,base-ch*.22,cw*.92,ch*.22);
  c.fillStyle='#1b1f28';roundR(c,cx-cw/2,top+ch*.25,cw,ch*.75,ch*.14);c.fill();
  c.fillStyle='#10131a';c.beginPath();c.moveTo(cx-cw*.36,top+ch*.25);c.lineTo(cx+cw*.36,top+ch*.25);c.lineTo(cx+cw*.26,top-ch*.22);c.lineTo(cx-cw*.26,top-ch*.22);c.closePath();c.fill();
  const gw=c.createLinearGradient(cx-cw*.26,0,cx+cw*.26,0);gw.addColorStop(0,'#2a3446');gw.addColorStop(.5,'#0c0f15');gw.addColorStop(1,'#1d2433');
  c.fillStyle=gw;c.beginPath();c.moveTo(cx-cw*.3,top+ch*.2);c.lineTo(cx+cw*.3,top+ch*.2);c.lineTo(cx+cw*.22,top-ch*.16);c.lineTo(cx-cw*.22,top-ch*.16);c.closePath();c.fill();
  for(const sd of [-1,1]){const lx=cx+sd*cw*.38,ly=top+ch*.6;c.save();c.shadowColor='#ff1a1a';c.shadowBlur=cw*.12;c.fillStyle='#ff2a2a';roundR(c,lx-cw*.07,ly-ch*.1,cw*.14,ch*.2,ch*.05);c.fill();c.restore()}
  c.fillStyle='#d8d2a0';c.fillRect(cx-cw*.1,top+ch*.62,cw*.2,ch*.12);
  c.fillStyle='#0a0b0e';c.fillRect(cx-cw*.42,base-ch*.2,cw*.14,ch*.2);c.fillRect(cx+cw*.28,base-ch*.2,cw*.14,ch*.2);
  if(T>9.6){c.fillStyle=`rgba(0,0,0,${Math.min(1,(T-9.6)/1.4)})`;c.fillRect(0,0,w,h)}
  if(T>11)carEnd();
}
function carEnd(){
  if(!CAR)return;CAR=null;
  cv.style.visibility='visible';overlayCtx().clearRect(0,0,innerWidth,innerHeight);
  finishShow(true);
}
