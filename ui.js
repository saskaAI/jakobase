"use strict";
/* Menüs, Charakterwahl, erzählte Story, Musik */
const load=(k,d)=>{try{return Object.assign(d,JSON.parse(localStorage.getItem(k)||'{}'))}catch(e){return d}};
const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const DEF={gam:1.1,vol:.8,mus:.65,sfx:.9,voice:1,sens:1,fov:70,vhs:.45,q:1,calm:false};
const CFG=load('ebene0_cfg',{...DEF});

const PERKS={run:['Sprinter','Deutlich mehr Ausdauer'],quiet:['Schleicher','Er hört dich schlechter'],tech:['Tüftler','Batterie hält viel länger']};
const CHARS=[
 {name:'Alex',job:'Urban-Explorer',skin:'#dca77f',style:'short',hair:'#4a2f1d',eyes:'#4a7bb0',coat:'#2f6e5b',pants:'#283042',wear:'hoodie',acc:'none',perk:'run',pack:true},
 {name:'Mira',job:'Elektrikerin',skin:'#b57a52',style:'bun',hair:'#1d1410',eyes:'#5a3a1e',coat:'#c9831f',pants:'#2e3a2c',wear:'jacket',acc:'none',perk:'tech'},
 {name:'Jonas',job:'Nachtwächter',skin:'#e8bd9c',style:'short',hair:'#8a8780',eyes:'#5c6b50',coat:'#232c48',pants:'#171a22',wear:'jacket',acc:'cap',perk:'quiet',beard:true,build:1.14},
 {name:'Lena',job:'Filmstudentin',skin:'#f0c6a6',style:'long',hair:'#a8431f',eyes:'#3f8a5a',coat:'#7c2436',pants:'#31405c',wear:'hoodie',acc:'phones',perk:'quiet',build:.93},
 {name:'Kofi',job:'Sanitäter',skin:'#6e4530',style:'curly',hair:'#120c0a',eyes:'#3a2414',coat:'#b32e24',pants:'#232833',wear:'jacket',acc:'none',perk:'run',beard:true,pack:true,build:1.07},
 {name:'Nora',job:'Archivarin',skin:'#eab795',style:'curly',hair:'#d0a24e',eyes:'#5f7fa8',coat:'#5a4a8a',pants:'#3a3438',wear:'shirt',acc:'glasses',perk:'tech',build:.95}];
const SAVED=load('ebene0_roster',{sel:0,edit:{}});
const hero=i=>({...CHARS[i],...(SAVED.edit[i]||{})});
let sel=clamp0(SAVED.sel);function clamp0(v){return v>=0&&v<6?v:0}
const HERO=hero(sel);

/* ---- Charakterwahl ---- */
const HKEYS=['name','style','acc','wear','perk','skin','hair','eyes','coat','pants'];
let spin=.35,dragX=null,queued=false;
function preview(){
  if(queued)return;queued=true;
  requestAnimationFrame(()=>{queued=false;const c=$('prev'),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.drawImage(renderFigure(HERO,c.width,c.height,spin),0,0)});
}
function thumb(i){const c=$('th'+i),g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.drawImage(renderFigure(hero(i),c.width,c.height,.3,'head'),0,0)}
function fields(){
  for(const k of HKEYS)$('h_'+k).value=HERO[k];
  $('cname').textContent=HERO.name;$('cjob').textContent=CHARS[sel].job;$('cperk').textContent=PERKS[HERO.perk].join(' · ');
  CHARS.forEach((c,i)=>{$('card'+i).classList.toggle('on',i===sel);$('card'+i).querySelector('b').textContent=hero(i).name});
}
function pick(i){sel=i;Object.assign(HERO,hero(i));SAVED.sel=i;save('ebene0_roster',SAVED);fields();preview()}
CHARS.forEach((c,i)=>{
  const b=document.createElement('button');b.className='card';b.id='card'+i;b.innerHTML=`<canvas id="th${i}" width="160" height="160"></canvas><b></b><small>${c.job}</small>`;
  b.onclick=()=>{pick(i);if(AC)tone(520,780,.12,.12,'triangle')};$('cards').appendChild(b);
});
for(const k of HKEYS)$('h_'+k).addEventListener('input',e=>{
  HERO[k]=e.target.value;(SAVED.edit[sel]||(SAVED.edit[sel]={}))[k]=e.target.value;save('ebene0_roster',SAVED);
  $('cname').textContent=HERO.name;$('cperk').textContent=PERKS[HERO.perk].join(' · ');$('card'+sel).querySelector('b').textContent=HERO.name;preview();thumb(sel);
});
$('prev').addEventListener('pointerdown',e=>{dragX=e.clientX;$('prev').setPointerCapture(e.pointerId)});
$('prev').addEventListener('pointermove',e=>{if(dragX!==null){spin-=(e.clientX-dragX)*.012;dragX=e.clientX;preview()}});
$('prev').addEventListener('pointerup',()=>dragX=null);
function openHero(){show('hero');fields();preview();requestAnimationFrame(()=>CHARS.forEach((c,i)=>thumb(i)))}

/* ---- Erzählerstimme ---- */
const synth=window.speechSynthesis||null;let voices=[],utter=null;
const loadVoices=()=>{voices=synth?synth.getVoices().filter(v=>/^de/i.test(v.lang)):[]};
if(synth){loadVoices();synth.onvoiceschanged=loadVoices}
function bestVoice(){loadVoices();const score=v=>(/natural|neural|premium|enhanced|erweitert/i.test(v.name)?8:0)+(/google|siri|anna|markus|petra|conrad|katja/i.test(v.name)?3:0)+(v.lang==='de-DE'?1:0);return voices.slice().sort((a,b)=>score(b)-score(a))[0]}
function speak(text,o={}){
  if(!synth||CFG.voice*CFG.vol<=0)return false;
  try{synth.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='de-DE';const v=bestVoice();if(v)u.voice=v;u.pitch=o.pitch||.85;u.rate=o.rate||.93;u.volume=CFG.voice*CFG.vol;
    u.onstart=o.onstart||null;u.onend=o.onend||null;utter=u;synth.speak(u);return true}catch(e){return false}
}
const hush=()=>{if(synth)try{synth.cancel()}catch(e){}};

/* ---- Story: Bilder direkt aus der Spielgrafik ---- */
const STORY=[
 h=>`Freitagnacht. ${h} filmt allein im Keller eines verlassenen Möbelhauses. Hinter den Regalen brummt etwas.`,
 h=>`Ein Schritt durch eine Wand, die keine war. Plötzlich ist der Boden weg. ${h} fällt, und fällt.`,
 h=>`Als du die Augen öffnest, liegst du auf feuchtem Teppich. Gelbe Wände. Neonlicht. Kein Fenster, keine Treppe, kein Empfang.`,
 h=>`Auf einem Hocker liegt eine Kassette. Eine Stimme darauf flüstert: Fünf Stück. Dann öffnet sich die Tür. Drück E, um sie aufzuheben.`,
 h=>`Und dann hörst du Schritte, die nicht deine sind. Er ist schon hier, ${h}. Renn nur, wenn du musst.`];
let shots=[],pic=0,token=0,timer=0;
function takeShots(){
  const out=[],base={x:P.x,z:P.z,yaw:P.yaw};
  const snap=(o,after)=>{
    Object.assign(P,base,{pit:o.pit||0,bob:0,torch:true,bat:1});S.camY=o.camY||0;S.t=3.3;SHOT={pow:o.pow,torch:o.torch};o.setup&&o.setup();
    render();const c=document.createElement('canvas');c.width=1280;c.height=720;const g=c.getContext('2d');g.drawImage(cv,0,0);SHOT=null;after&&after(g,c);out.push(c);
  };
  M.x=2;M.z=2;M.grace=999;
  snap({pow:.06,torch:1,pit:-.05},g=>{g.globalCompositeOperation='multiply';g.fillStyle='#7f94d6';g.fillRect(0,0,1280,720);g.globalCompositeOperation='source-over';g.drawImage(renderFigure(HERO,520,720,3.5),150,60,520,720)});
  snap({pow:1,torch:0,pit:-.55},(g,c)=>{
    const t=document.createElement('canvas');t.width=1280;t.height=720;t.getContext('2d').drawImage(c,0,0);
    g.fillStyle='#000';g.fillRect(0,0,1280,720);
    for(let i=0;i<9;i++){g.save();g.globalAlpha=i?.3:1;g.translate(640,360);g.rotate(.45+i*.025);g.scale(1.35+i*.07,1.35+i*.07);g.drawImage(t,-640,-360);g.restore()}
    for(let i=0;i<60;i++){const y=rnd(720),h=rnd(2,18);g.drawImage(c,0,y,1280,h,rnd(-60,60),y,1280,h)}
    g.save();g.translate(760,330);g.rotate(2.35);g.drawImage(renderFigure(HERO,520,720,.5),-150,-210,300,416);g.restore()});
  snap({pow:1,torch:0,camY:.2,pit:.13},g=>{const l=g.createLinearGradient(0,0,0,720);l.addColorStop(0,'#000');l.addColorStop(.3,'#0000');l.addColorStop(.72,'#0000');l.addColorStop(1,'#000');g.fillStyle=l;g.fillRect(0,0,1280,720)});
  const t=tapes[0];
  snap({pow:.55,torch:.8,camY:1.3,setup(){for(let a=0;a<48;a++){const an=a*Math.PI/24,x=t.x+Math.sin(an)*1.15,z=t.z-Math.cos(an)*1.15;if(!solidAt(x,z)&&los(x,z,t.x,t.z)){P.x=x;P.z=z;break}}P.yaw=Math.atan2(t.x-P.x,-(t.z-P.z));P.pit=-.47}});
  snap({pow:.22,torch:.75,pit:.02,setup(){let d=1.6;while(d<3.2&&!solidAt(P.x+Math.sin(P.yaw)*(d+.4),P.z-Math.cos(P.yaw)*(d+.4)))d+=.2;M.x=P.x+Math.sin(P.yaw)*d;M.z=P.z-Math.cos(P.yaw)*d;M.yaw=Math.atan2(P.x-M.x,P.z-M.z)}});
  Object.assign(P,base,{pit:0});S.camY=0;S.t=0;RW=RH=0;M.x=2;M.z=2;
  return out;
}
function showPic(){
  const mine=++token;clearTimeout(timer);hush();
  const old=$('sc'),c=old.cloneNode();old.replaceWith(c);c.getContext('2d').drawImage(shots[pic],0,0);
  const text=STORY[pic](HERO.name);$('cap').textContent=text;$('step').innerHTML=STORY.map((_,i)=>`<i class="${i<=pic?'on':''}"></i>`).join('');
  $('snext').textContent=pic<STORY.length-1?'Bild überspringen ▸':'Ins Spiel ▸';
  noise(1800,.12,.25,0,'bandpass');if(pic===1)tone(400,40,.4,2.2,'sawtooth');
  const next=ms=>{clearTimeout(timer);timer=setTimeout(()=>{if(mine===token&&state==='menu'&&!$('story').hidden)advance()},ms)};
  const fallback=text.length*75+2000;next(fallback+8000);
  let started=false;
  const ok=speak(text,{onstart:()=>{started=true},onend:()=>{if(mine===token)next(900)}});
  if(!ok)next(fallback);else setTimeout(()=>{if(mine===token&&!started)next(fallback-2500)},2500);
}
function advance(){if(++pic<STORY.length)showPic();else begin()}
function begin(){token++;clearTimeout(timer);hush();newGame();play();say(`${HERO.name}, finde die 5 Kassetten und heb sie mit E auf.`,6)}
function startStory(){newGame();shots=takeShots();pic=0;show('story');showPic()}
$('snext').onclick=advance;$('sall').onclick=begin;$('srep').onclick=showPic;

/* ---- Steuerungsleiste unten rechts ---- */
let dockKey='';
function updateDock(run){
  const k=[P.torch,run,!!(keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD),!!S.label].join();
  if(k===dockKey)return;dockKey=k;const [t,r,m,e]=k.split(',').map(v=>v==='true');
  $('d_move').classList.toggle('on',m);$('d_run').classList.toggle('on',r);$('d_torch').classList.toggle('on',t);$('d_use').classList.toggle('on',e);
  $('d_ts').textContent=t?'AN':'AUS';$('bl').classList.toggle('lit',t);$('bls').textContent=t?'AN':'AUS';
}
$('d_torch').onclick=()=>{torch();cv.focus()};$('d_use').onclick=()=>{interact();cv.focus()};$('d_pause').onclick=()=>pause();

/* ---- Gruselmusik (selbst komponiert, live erzeugt) ---- */
let musicOn=false,nextT=0,beat=0,padG=null,padO=[];
function musicStart(){
  if(!AC||musicOn)return;musicOn=true;beat=0;nextT=AC.currentTime+.1;
  padG=AC.createGain();padG.gain.setValueAtTime(.0001,AC.currentTime);padG.gain.exponentialRampToValueAtTime(.085,AC.currentTime+4);
  const lp=AC.createBiquadFilter();lp.frequency.value=560;padG.connect(lp);lp.connect(mus);lp.connect(verb);
  padO=[55,55.5,82.4,116.5,164.8,220.6].map((f,i)=>{const o=AC.createOscillator(),l=AC.createOscillator(),lg=AC.createGain();o.type='sawtooth';o.frequency.value=f;l.frequency.value=.06+i*.041;lg.gain.value=f*.012;l.connect(lg);lg.connect(o.frequency);o.connect(padG);o.start();l.start();return [o,l]});
}
function note(f,t,dur,vol,type,att=.02){const o=AC.createOscillator(),g=AC.createGain();o.type=type;o.frequency.value=f;o.detune.value=rnd(-18,18);
  g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+dur);o.connect(g);g.connect(mus);g.connect(verb);o.start(t);o.stop(t+dur+.1)}
function musicTick(){
  if(!musicOn)return;
  const talking=synth&&synth.speaking?.45:1;
  const mel=[880,0,1046.5,0,987.8,830.6,0,0,880,0,1244.5,1174.7,0,0,830.6,0,880,0,698.5,0,659.3,0,622.3,0,0,0,0,0];
  while(nextT<AC.currentTime+.4){
    const f=mel[beat%mel.length];if(f){note(f,nextT,2.4,.08*talking,'sine');note(f*2.01,nextT,.9,.016*talking,'triangle');note(f*.5,nextT+.05,1.8,.025*talking,'sine')}
    if(beat%8===0){note(55,nextT,1.6,.3*talking,'sine');note(41.2,nextT+.28,1.4,.22*talking,'sine')}
    if(beat%28===20)note(1867,nextT,3.8,.01*talking,'sawtooth',2.5);
    if(beat%56===44)note(233,nextT,4,.035*talking,'sawtooth',3);
    beat++;nextT+=.46;
  }
}
function musicStop(){
  if(!musicOn)return;musicOn=false;const t=AC.currentTime;
  padG.gain.cancelScheduledValues(t);padG.gain.setValueAtTime(padG.gain.value,t);padG.gain.linearRampToValueAtTime(0,t+1.5);
  for(const p of padO)for(const o of p)o.stop(t+1.6);
}

/* ---- Einstellungen ---- */
const CKEYS=['gam','vol','mus','sfx','voice','sens','fov','vhs'];let back='start';
const FMT={gam:v=>Math.round(v/1.1*100)+' %',sens:v=>v.toFixed(1)+'×',fov:v=>v+'°'};
function syncOpts(){
  for(const k of CKEYS){const e=$('c_'+k);e.value=CFG[k];$('v_'+k).textContent=(FMT[k]||(v=>Math.round(v*100)+' %'))(+CFG[k]);e.style.setProperty('--p',(CFG[k]-e.min)/(e.max-e.min)*100+'%')}
  $('c_calm').checked=CFG.calm;document.querySelectorAll('#c_q button').forEach(b=>b.classList.toggle('on',+b.dataset.q===CFG.q));
}
const changed=()=>{save('ebene0_cfg',CFG);volumes();syncOpts();dirty=true};
for(const k of CKEYS)$('c_'+k).addEventListener('input',e=>{CFG[k]=+e.target.value;changed()});
$('c_calm').addEventListener('change',e=>{CFG.calm=e.target.checked;changed()});
document.querySelectorAll('#c_q button').forEach(b=>b.onclick=()=>{CFG.q=+b.dataset.q;quality=1;changed()});
$('c_sfx').addEventListener('change',()=>{audioInit();tone(660,990,.3,.25,'triangle')});
$('c_voice').addEventListener('change',()=>speak('So klinge ich.'));
$('oreset').onclick=()=>{Object.assign(CFG,DEF);quality=1;changed()};
function openOpts(from){back=from;syncOpts();show('opts')}

$('o1b').onclick=()=>openOpts('start');$('o2b').onclick=()=>openOpts('pause');
$('ook').onclick=()=>{show(back);dirty=true};
$('go').onclick=()=>{audioInit();musicStart();if(synth)try{synth.speak(new SpeechSynthesisUtterance(' '))}catch(e){}openHero()};
$('hok').onclick=()=>{HERO.name=HERO.name.trim()||CHARS[sel].name;startIntro()};
$('newhero').onclick=()=>{state='menu';newGame();audioInit();musicStart();openHero()};
$('hback').onclick=()=>{musicStop();show('start')};
addEventListener('pagehide',hush);
