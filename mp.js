"use strict";
/* Mehrspieler zu zweit: direkte WebRTC-Verbindung (DataChannel, UDP-basiert), Verbindungscode per Kopieren.
   Host hat das Monster. Beide haben denselben Plan, weil der Zufallsstand aus einem gemeinsamen Startwert kommt. */
const VERSION='ebene-v7';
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
  const c=$('mpMap'),g=c.getContext('2d'),scale=c.width/N,world=N*CS;
  g.fillStyle='#17160f';g.fillRect(0,0,c.width,c.height);
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){
    g.fillStyle=solid[z*N+x]?'#393321':'#93814a';
    g.fillRect(x*scale,z*scale,scale,scale);
  }
  const marker=(x,z,color,angle,size)=>{
    const px=x/world*c.width,py=z/world*c.height;
    g.save();g.translate(px,py);g.rotate(angle);
    g.fillStyle=color;g.strokeStyle='#111';g.lineWidth=1.5;
    g.beginPath();g.moveTo(0,-size);g.lineTo(size*.75,size);g.lineTo(0,size*.55);g.lineTo(-size*.75,size);g.closePath();g.fill();g.stroke();
    g.restore();
  };
  for(const t of tapes)if(!t.got){
    const x=t.x/world*c.width,z=t.z/world*c.height;
    g.beginPath();g.arc(x,z,3.2,0,Math.PI*2);g.fillStyle='#f4d45e';g.fill();g.strokeStyle='#231d0c';g.lineWidth=1;g.stroke();
  }
  marker(P.x,P.z,'#fff2a1',P.yaw,4.5);
  const R=connected&&MP.remote;
  if(R&&R.alive)marker(R.x,R.z,'#5deaff',R.yaw||0,5);
}
function drawRemote(){
  const g=overlayCtx(),w=innerWidth,h=innerHeight;g.clearRect(0,0,w,h);
  const R=MP.remote;if(!R||!R.alive||!MP.sprite||!LASTVP||state!=='play')return;
  const top=projectW(LASTVP,R.x,1.85,R.z),foot=projectW(LASTVP,R.x,0,R.z);
  if(top&&foot){
    const hp=foot.y-top.y,wp=hp*640/900;
    g.save();g.globalAlpha=.92;g.shadowColor='#55eaff';g.shadowBlur=18;
    g.drawImage(MP.sprite,foot.x-wp/2,top.y,wp,hp);
    g.restore();
    g.font='700 11px Inter, sans-serif';g.textAlign='center';g.lineWidth=3;g.strokeStyle='#071014';g.fillStyle='#8bf3ff';
    g.strokeText('MITSPIELER',foot.x,top.y-6);g.fillText('MITSPIELER',foot.x,top.y-6);
  }
}

/* Nachrichten vom Mitspieler */
function mpHandle(m){
  if(m.t==='hello'){
    if(m.v!==VERSION){mpStatus('Andere Version ('+m.v+'). Beide brauchen dieselbe Version, sonst passt das Labyrinth nicht.');MP.dc.close();return}
    const fig=renderFigure(m.hero,640,900,.12,'full');
    const c=document.createElement('canvas');c.width=640;c.height=900;c.getContext('2d').drawImage(fig,0,0);MP.sprite=c;
    mpStatus('Verbunden. '+(MP.role==='host'?'Du kannst das Spiel starten.':'Warte, bis der Host startet.'));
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
  dc.onopen=()=>{if(MP===session)mpSend({t:'hello',v:VERSION,hero:HERO})};
  dc.onmessage=e=>{if(MP===session)try{mpHandle(JSON.parse(e.data))}catch(err){console.error(err)}};
  dc.onclose=()=>{if(MP!==session)return;if(session.remote)session.remote.alive=false;if(state==='play')mpStatus('Verbindung verloren.')};
}
function mpStatus(t){const el=$('mpStat');if(el)el.textContent=t}

/* ICE-Kandidaten abwarten, damit der Code alle Adressen enthält */
function iceDone(pc){return new Promise(res=>{if(pc.iceGatheringState==='complete')return res();pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete')res()});setTimeout(res,6000)})}
const enc=d=>btoa(unescape(encodeURIComponent(JSON.stringify(d))));
const dec=s=>JSON.parse(decodeURIComponent(escape(atob(s.trim()))));
const rtc=()=>new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});

function mpCreateHost(){
  MODE='host';MP={role:'host'};
  $('mpFriendlyOption').hidden=false;
  MP.pc=rtc();
  setupChannel(MP.pc.createDataChannel('ebene'));
  mpStatus('Code wird erstellt …');
  MP.pc.createOffer().then(o=>MP.pc.setLocalDescription(o)).then(()=>iceDone(MP.pc)).then(()=>{
    $('mpOut').value=enc(MP.pc.localDescription);
    mpStatus('Schick diesen Code an deinen Mitspieler. Dann füge seinen Antwort-Code unten ein und drück Verbinden.');
  }).catch(e=>mpStatus('Fehler: '+e.message));
}
function mpCreateJoin(){MODE='join';MP={role:'guest'};$('mpFriendlyOption').hidden=true;mpStatus('Füge den Code des Hosts unten ein und drück Verbinden.')}
function mpConnect(){
  const code=$('mpIn').value;if(!code.trim()){mpStatus('Bitte einen Code einfügen.');return}
  try{
    if(MODE==='host'){
      MP.pc.setRemoteDescription(dec(code)).then(()=>mpStatus('Verbinde …')).catch(e=>mpStatus('Code passt nicht: '+e.message));
    }else if(MODE==='join'){
      MP.pc=rtc();MP.pc.ondatachannel=e=>setupChannel(e.channel);
      mpStatus('Antwort wird erstellt …');
      MP.pc.setRemoteDescription(dec(code)).then(()=>MP.pc.createAnswer()).then(a=>MP.pc.setLocalDescription(a)).then(()=>iceDone(MP.pc)).then(()=>{
        $('mpOut').value=enc(MP.pc.localDescription);
        mpStatus('Schick diesen Antwort-Code an den Host. Dann wartet ihr auf die Verbindung.');
      }).catch(e=>mpStatus('Code passt nicht: '+e.message));
    }else mpStatus('Erst „Spiel erstellen“ oder „Beitreten“ wählen.');
  }catch(e){mpStatus('Code passt nicht: '+e.message)}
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
  $('mpbtn').onclick=()=>{show('mp');mpStatus('Ein Spieler erstellt ein Spiel, der andere tritt bei. Beide brauchen dieselbe Version.')};
  $('mpHost').onclick=mpCreateHost;
  $('mpJoin').onclick=mpCreateJoin;
  $('mpGo').onclick=mpConnect;
  $('mpBegin').onclick=mpBegin;
  $('mpBack').onclick=()=>show('start');
});
