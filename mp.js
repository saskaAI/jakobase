"use strict";
/* Mehrspieler zu zweit: direkte WebRTC-Verbindung (DataChannel, UDP-basiert), Verbindungscode per Kopieren.
   Host hat das Monster. Beide haben denselben Plan, weil der Zufallsstand aus einem gemeinsamen Startwert kommt. */
const VERSION='ebene-v8';
let MP=null,MODE=null;

/* Gemeinsamer Zufallsstand für das Labyrinth */
function mulberry(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* Ziel des Monsters: der nächste Spieler. Ohne Mehrspieler immer man selbst. */
function mpTarget(){
  if(!MP||!MP.remote||!MP.remote.alive)return P;
  const dl=Math.hypot(MP.remote.x-M.x,MP.remote.z-M.z),dp=Math.hypot(P.x-M.x,P.z-M.z);
  return dl<dp?MP.remote:P;
}
/* Gast: Monster-Position kommt vom Host, die Berührung prüft der eigene Client */
function guestMonster(dt){
  if(MP.mx!==undefined){
    M.x+=(MP.mx-M.x)*Math.min(1,dt*10);M.z+=(MP.mz-M.z)*Math.min(1,dt*10);
    let da=MP.myaw-M.yaw;da=Math.atan2(Math.sin(da),Math.cos(da));M.yaw+=da*Math.min(1,dt*10);
    if(MP.mst)M.state=MP.mst;if(MP.mg!==undefined)M.grace=MP.mg;
  }
  return {dist:Math.hypot(P.x-M.x,P.z-M.z),see:los(M.x,M.z,P.x,P.z),local:true};
}

function mpSend(obj){if(MP&&MP.dc&&MP.dc.readyState==='open')MP.dc.send(JSON.stringify(obj))}
function mpTick(dt){
  if(!MP||!MP.dc)return;
  MP.t=(MP.t||0)+dt;
  if(MP.t>=.1){
    MP.t=0;
    mpSend({t:'p',x:P.x,z:P.z,yaw:P.yaw,torch:P.torch,noise:P.noise,alive:state!=='dying'});
    if(MP.role==='host')mpSend({t:'m',x:M.x,z:M.z,yaw:M.yaw,st:M.state,mg:M.grace,hp:M.hp,dead:M.dead,extra:extraMonsters.map(e=>({id:e.id,x:e.x,z:e.z,yaw:e.yaw,state:e.state,grace:e.grace,step:e.step,duck:e.duck,hp:e.hp}))});
  }
  if(state==='dying'&&!MP.lost){MP.lost=true;mpSend({t:'lose'})}
  drawRemote();
}
let miniMapTimer=0;
function updateMiniMap(dt){
  miniMapTimer-=dt;
  if(miniMapTimer<=0){miniMapTimer=.1;drawMiniMap()}
}
function drawMiniMap(){
  const panel=$('mpMapPanel');
  panel.hidden=false;
  const connected=MP&&MP.dc&&MP.dc.readyState==='open';
  $('mpMapFriend').hidden=!connected;
  const c=$('mpMap'),g=c.getContext('2d'),half=c.width/2,scale=c.width/64,edge=half-10;
  const cx=clamp(P.x,32,N*CS-32),cz=clamp(P.z,32,N*CS-32);
  const project=(x,z)=>({x:(x-cx)*scale,y:(z-cz)*scale});
  g.fillStyle='#17160f';g.fillRect(0,0,c.width,c.height);
  const x0=Math.max(0,Math.floor((cx-32)/CS)),x1=Math.min(N-1,Math.floor((cx+32)/CS));
  const z0=Math.max(0,Math.floor((cz-32)/CS)),z1=Math.min(N-1,Math.floor((cz+32)/CS));
  for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){
    const p=project(x*CS,z*CS);
    g.fillStyle=solid[z*N+x]?'#332b18':'#b8a663';
    g.fillRect(half+p.x,half+p.y,Math.ceil(CS*scale),Math.ceil(CS*scale));
  }
  const marker=(x,z,color,angle,size)=>{
    const p=project(x,z),factor=Math.min(1,edge/Math.max(Math.abs(p.x),Math.abs(p.y),1));
    g.save();g.translate(half+p.x*factor,half+p.y*factor);g.rotate(factor<1?Math.atan2(p.x,-p.y):angle);
    g.fillStyle=color;g.strokeStyle='#111';g.lineWidth=1.5;
    g.beginPath();g.moveTo(0,-size);g.lineTo(size*.75,size);g.lineTo(0,size*.55);g.lineTo(-size*.75,size);g.closePath();g.fill();g.stroke();
    g.restore();
  };
  for(const t of tapes)if(!t.got){
    const p=project(t.x,t.z);
    if(Math.max(Math.abs(p.x),Math.abs(p.y))>edge){marker(t.x,t.z,'#ffe04e',0,7);continue}
    g.beginPath();g.arc(half+p.x,half+p.y,5,0,Math.PI*2);g.fillStyle='#ffe04e';g.fill();g.strokeStyle='#231d0c';g.lineWidth=2;g.stroke();
  }
  for(const item of items)if(!item.got&&['pistol','machine','shotgun','revolver'].includes(item.type)){
    const p=project(item.x,item.z);
    if(Math.max(Math.abs(p.x),Math.abs(p.y))>edge)continue;
    g.fillStyle='#d5a5ff';g.strokeStyle='#1b1024';g.lineWidth=2;
    g.fillRect(half+p.x-4,half+p.y-4,8,8);g.strokeRect(half+p.x-4,half+p.y-4,8,8);
  }
  marker(P.x,P.z,'#ffffff',P.yaw,7);
  const R=connected&&MP.remote;
  if(R&&R.alive)marker(R.x,R.z,'#5deaff',R.yaw||0,5);
}
function drawRemote(){
  const g=overlayCtx(),w=innerWidth,h=innerHeight;g.clearRect(0,0,w,h);
  const R=MP.remote;if(!R||!R.alive||!MP.hero||!LASTVP||state!=='play')return;
  const top=projectW(LASTVP,R.x,1.85,R.z),foot=projectW(LASTVP,R.x,0,R.z);
  if(top&&foot){
    const angle=Math.atan2(P.x-R.x,-(P.z-R.z))-R.yaw,view=((Math.round(angle/(Math.PI/4))%8)+8)%8;
    if(!MP.sprites[view]&&S.t>=(MP.nextSprite||0)){
      const fig=renderFigure(MP.hero,320,450,view*Math.PI/4,'full');
      const c=document.createElement('canvas');c.width=320;c.height=450;c.getContext('2d').drawImage(fig,0,0);
      MP.sprites[view]=c;MP.nextSprite=S.t+.75;
    }
    const sprite=MP.sprites[view]||MP.sprite;
    if(!sprite)return;
    const hp=foot.y-top.y,wp=hp*640/900;
    g.save();g.globalAlpha=.92;g.shadowColor='#55eaff';g.shadowBlur=18;
    g.drawImage(sprite,foot.x-wp/2,top.y,wp,hp);
    g.restore();
    g.font='700 11px Inter, sans-serif';g.textAlign='center';g.lineWidth=3;g.strokeStyle='#071014';g.fillStyle='#8bf3ff';
    g.strokeText('MITSPIELER',foot.x,top.y-6);g.fillText('MITSPIELER',foot.x,top.y-6);
  }
}

/* Nachrichten vom Mitspieler */
function mpHandle(m){
  if(m.t==='hello'){
    if(m.v!==VERSION){mpStatus('Andere Version ('+m.v+'). Beide brauchen dieselbe Version, sonst passt das Labyrinth nicht.');MP.dc.close();return}
    const fig=renderFigure(m.hero,320,450,0,'full');
    const c=document.createElement('canvas');c.width=320;c.height=450;c.getContext('2d').drawImage(fig,0,0);MP.hero=m.hero;MP.sprite=c;MP.sprites={0:c};
    mpStatus('Verbunden. '+(MP.role==='host'?'Du kannst das Spiel starten.':'Warte, bis der Host startet.'));
    $('mpInput').hidden=true;$('mpOutput').hidden=true;$('mpClipStat').textContent='';
    if(MP.role==='host')$('mpBegin').hidden=false;
  }
  else if(m.t==='start'){MP.friendlyFire=!!m.friendlyFire;startMP(m.seed)}
  else if(m.t==='p'){MP.remote=Object.assign(MP.remote||{},m)}
  else if(m.t==='m'){MP.mx=m.x;MP.mz=m.z;MP.myaw=m.yaw;MP.mst=m.st;MP.mg=m.mg;M.hp=m.hp;M.dead=m.dead;extraMonsters=m.extra}
  else if(m.t==='enemyHit'&&MP.role==='host')damageMonster(m.id,m.damage);
  else if(m.t==='friendlyHit'&&MP.friendlyFire)damagePlayer(m.damage,false);
  else if(m.t==='tape'){
    const q=tapes.find(x=>x.id===m.i);
    if(q&&!q.got&&state==='play'){q.got=true;S.n=tapes.filter(x=>x.got).length;objectives();say('Der Mitspieler hat eine Kassette gefunden.',3)}
  }
  else if(m.t==='item'){const q=items.find(x=>x.id===m.i);if(q)q.got=true}
  else if(m.t==='lose'){if(state==='play'||state==='intro'){S.cause=m.cause;finish(false)}}
  else if(m.t==='win'){if(state==='play')finish(true)}
}
function setupChannel(dc){
  const session=MP;
  MP.dc=dc;
  dc.onopen=()=>{if(MP===session&&session.dc===dc)mpSend({t:'hello',v:VERSION,hero:HERO})};
  dc.onmessage=e=>{if(MP===session&&session.dc===dc)try{mpHandle(JSON.parse(e.data))}catch(err){console.error(err)}};
  dc.onclose=()=>{if(MP!==session||session.dc!==dc)return;if(session.remote)session.remote.alive=false;if(state==='play')mpStatus('Verbindung verloren.')};
}
function mpStatus(t){const el=$('mpStat');if(el)el.textContent=t}

/* ICE-Kandidaten abwarten, damit der Code alle Adressen enthält */
function iceDone(pc){return new Promise(res=>{if(pc.iceGatheringState==='complete')return res();pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete')res()});setTimeout(res,6000)})}
const enc=d=>btoa(unescape(encodeURIComponent(JSON.stringify(d))));
const dec=s=>JSON.parse(decodeURIComponent(escape(atob(s.trim()))));
const rtc=()=>new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});

function mpReset(){
  const old=MP;MP=null;MODE=null;
  if(old&&old.pc)old.pc.close();
  $('mpIn').value='';$('mpOut').value='';$('mpClipStat').textContent='';
  $('mpInput').hidden=true;$('mpOutput').hidden=true;$('mpFriendlyOption').hidden=true;
  $('mpBegin').hidden=true;$('mpGo').disabled=false;
}
function mpWatchConnection(session){
  const pc=session.pc;
  pc.onconnectionstatechange=()=>{
    if(MP!==session||session.pc!==pc)return;
    if(pc.connectionState==='failed'){
      $('mpBegin').hidden=true;
      mpStatus('Verbindung fehlgeschlagen. Erstellt das Spiel erneut und tauscht neue Codes aus.');
    }
  };
}
async function mpCreateHost(){
  mpReset();MODE='host';const session=MP={role:'host'};
  $('mpFriendlyOption').hidden=false;
  $('mpOutLabel').textContent='1. Einladungscode an deinen Mitspieler schicken';
  $('mpInLabel').textContent='2. Antwortcode deines Mitspielers einfügen';
  $('mpGo').textContent='Verbinden';
  mpStatus('Einladungscode wird erstellt …');
  try{
    session.pc=rtc();mpWatchConnection(session);setupChannel(session.pc.createDataChannel('ebene'));
    const offer=await session.pc.createOffer();
    if(MP!==session)return;
    await session.pc.setLocalDescription(offer);await iceDone(session.pc);
    if(MP!==session)return;
    $('mpOut').value=enc(session.pc.localDescription);
    $('mpOutput').hidden=false;$('mpInput').hidden=false;
    mpStatus('Kopiere deinen Einladungscode und schicke ihn deinem Mitspieler. Füge danach seinen Antwortcode ein.');
  }catch(e){if(MP===session)mpStatus('Einladung konnte nicht erstellt werden: '+e.message)}
}
function mpCreateJoin(){
  mpReset();MODE='join';MP={role:'guest'};
  $('mpInLabel').textContent='1. Einladungscode des Hosts einfügen';
  $('mpOutLabel').textContent='2. Antwortcode an den Host schicken';
  $('mpGo').textContent='Antwort erstellen';$('mpInput').hidden=false;
  mpStatus('Füge den Einladungscode des Hosts ein und klicke auf „Antwort erstellen“.');
}
async function mpConnect(){
  const code=$('mpIn').value;
  if(!code.trim()){mpStatus('Bitte zuerst einen Code einfügen.');return}
  const session=MP,mode=MODE;
  if(!session||(mode!=='host'&&mode!=='join')){mpStatus('Erst „Spiel erstellen“ oder „Beitreten“ wählen.');return}
  $('mpGo').disabled=true;$('mpClipStat').textContent='';
  try{
    let description;
    try{description=dec(code)}catch(e){throw new Error('Ungültiger Code. Bitte vollständig kopieren und erneut einfügen.')}
    const expected=mode==='host'?'answer':'offer';
    if(!description||description.type!==expected)throw new Error(mode==='host'?'Bitte den Antwortcode des Mitspielers verwenden.':'Bitte den Einladungscode des Hosts verwenden.');
    if(mode==='host'){
      mpStatus('Verbinde …');
      await session.pc.setRemoteDescription(description);
    }else{
      if(session.pc){session.dc=null;session.pc.close()}
      session.pc=rtc();mpWatchConnection(session);
      const pc=session.pc;pc.ondatachannel=e=>{if(MP===session&&session.pc===pc)setupChannel(e.channel)};
      mpStatus('Antwortcode wird erstellt …');
      await session.pc.setRemoteDescription(description);
      if(MP!==session)return;
      const answer=await session.pc.createAnswer();
      if(MP!==session)return;
      await session.pc.setLocalDescription(answer);await iceDone(session.pc);
      if(MP!==session)return;
      $('mpOut').value=enc(session.pc.localDescription);
      $('mpInput').hidden=true;$('mpOutput').hidden=false;
      mpStatus('Kopiere den Antwortcode und schicke ihn dem Host. Danach verbindet ihr euch automatisch.');
    }
  }catch(e){
    if(MP!==session)return;
    $('mpGo').disabled=false;
    mpStatus('Verbindung nicht möglich: '+e.message);
  }
}
async function mpCopy(){
  const field=$('mpOut'),session=MP;
  if(!field.value){$('mpClipStat').textContent='Es gibt noch keinen Code zum Kopieren.';return}
  try{
    if(!navigator.clipboard||!navigator.clipboard.writeText)throw new Error('Zwischenablage nicht verfügbar');
    await navigator.clipboard.writeText(field.value);
    if(MP!==session)return;
    $('mpClipStat').textContent='Code kopiert. Schicke ihn deinem Mitspieler.';
  }catch(e){
    if(MP!==session)return;
    field.focus();field.select();
    $('mpClipStat').textContent='Automatisches Kopieren nicht möglich. Der Code ist markiert: Kopiere ihn mit Strg+C oder über das Kontextmenü.';
  }
}
async function mpPaste(){
  const field=$('mpIn'),session=MP;
  try{
    if(!navigator.clipboard||!navigator.clipboard.readText)throw new Error('Zwischenablage nicht verfügbar');
    const text=await navigator.clipboard.readText();
    if(MP!==session)return;
    if(!text.trim()){$('mpClipStat').textContent='Die Zwischenablage enthält keinen Code.';field.focus();return}
    field.value=text;field.focus();$('mpClipStat').textContent='Code eingefügt. Klicke jetzt auf „'+$('mpGo').textContent+'“.';
  }catch(e){
    if(MP!==session)return;
    field.focus();
    $('mpClipStat').textContent='Automatisches Einfügen nicht möglich. Füge den Code mit Strg+V oder über das Kontextmenü ein.';
  }
}
function mpBegin(){
  if(!MP||MP.role!=='host'||!MP.dc||MP.dc.readyState!=='open')return;
  const seed=(Math.random()*1e9)|0;
  MP.friendlyFire=$('mpFriendly').checked;
  mpSend({t:'start',seed,friendlyFire:MP.friendlyFire});startMP(seed);
}

/* Spielstart für beide: gleiches Labyrinth, Gast steht in der Nähe des Hosts */
function startMP(seed){
  IN=null;MP.lost=false;MP.remote=null;
  RNG=mulberry(seed);
  newGame('maze');
  const s0={x:P.x,z:P.z};
  if(MP.role==='guest'){
    for(const [dx,dz] of [[2,0],[-2,0],[0,2],[0,-2],[2,2],[-2,-2]]){
      if(!solidAt(s0.x+dx,s0.z+dz)){P.x=s0.x+dx;P.z=s0.z+dz;break}
    }
  }
  state='play';show(null);$('hud').hidden=false;$('mpMapPanel').hidden=false;document.body.classList.remove('intro');
  S.drop=0;subSet('');
  play();
  say(MP.role==='host'?'Mehrspieler. Ihr seid zu zweit. Findet die fünf Kassetten.':'Mehrspieler. Du bist zu zweit. Findet die fünf Kassetten.',6);
}

document.addEventListener('DOMContentLoaded',()=>{
  $('mpbtn').onclick=()=>{mpReset();show('mp');mpStatus('Ein Spieler erstellt ein Spiel, der andere tritt bei. Beide brauchen dieselbe Version.')};
  $('mpHost').onclick=mpCreateHost;
  $('mpJoin').onclick=mpCreateJoin;
  $('mpGo').onclick=mpConnect;
  $('mpCopy').onclick=mpCopy;
  $('mpPaste').onclick=mpPaste;
  $('mpBegin').onclick=mpBegin;
  $('mpBack').onclick=()=>{mpReset();show('start')};
});
