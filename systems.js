"use strict";
/* Gegenstände, Rucksack, sichere Zone, Schilder, Kiosk-Regale, Wischlappen und Schrei */
const SLOTS=6;
const ITEMS={
  battery:{name:'Ersatzbatterie',label:'Batterie aufheben',desc:'Lädt die Taschenlampe ein Stück auf.',c:[.3,.55,1]},
  flare:{name:'Leuchtstab',label:'Leuchtstab aufheben',desc:'Ein Stück weiter vorn abgelegt, lockt er das Wesen für einige Sekunden an.',c:[1,.25,.15]},
  fire:{name:'Fackel',label:'Fackel aufheben',desc:'Aus kurzer Entfernung trifft die Flamme. Das Wesen weicht zurück.',c:[.95,.7,.25]},
  pistol:{name:'Pistole',label:'Pistole aufheben'},
  machine:{name:'Maschinengewehr',label:'Maschinengewehr aufheben'},
  shotgun:{name:'Schrotflinte',label:'Schrotflinte aufheben'},
  revolver:{name:'Revolver',label:'Revolver aufheben'},
  pistolAmmo:{name:'Pistolenmunition',label:'Pistolenmunition aufheben'},
  machineAmmo:{name:'MG-Munition',label:'MG-Munition aufheben'},
  shotgunAmmo:{name:'Schrotmunition',label:'Schrotmunition aufheben'}
};
let INV=[],items=[],SAFE={x:0,z:0,r:4.2},MARKET=null,SHELF=null,signTex=null,handLow=0,BAGMSG='';
let GEO=null,FLATMESH=null,CABMESH=null,SHOPDRAW=null;
const inSafe=(x,z)=>Math.hypot(x-SAFE.x,z-SAFE.z)<SAFE.r;

/* Zylinder für Batterien, Leuchtstäbe und Fackeln */
function cylMesh(r,h){
  const a=[],n=12;
  for(let i=0;i<n;i++){
    const a0=i/n*6.2832,a1=(i+1)/n*6.2832,c0=Math.cos(a0),s0=Math.sin(a0),c1=Math.cos(a1),s1=Math.sin(a1);
    quad(a,[c0*r,0,s0*r],[c1*r,0,s1*r],[c1*r,h,s1*r],[c0*r,h,s0*r],[(c0+c1)/2,0,(s0+s1)/2],[0,0,1,1],12);
    quad(a,[0,h,0],[c0*r,h,s0*r],[c1*r,h,s1*r],[0,h,0],[0,1,0],[0,0,1,1],12);
  }
  return mesh(a);
}
const ITEMPARTS={
  battery:[['bat_body',[.08,.08,.1],0],['bat_cap',[.75,.75,.78],.22]],
  flare:[['fl_body',[.9,.12,.08],0],['fl_cap',[.95,.92,.6],.3]],
  fire:[['fi_stick',[.42,.26,.12],0],['fi_head',[.95,.55,.12],.45]],
  pistol:[['weapon',[.18,.19,.2],.16]],revolver:[['weapon',[.42,.4,.36],.16]],
  machine:[['longWeapon',[.13,.16,.13],.16]],shotgun:[['longWeapon',[.4,.25,.13],.16]],
  pistolAmmo:[['ammo',[.8,.65,.25],0]],machineAmmo:[['ammo',[.48,.65,.28],0]],shotgunAmmo:[['ammo',[.75,.22,.16],0]]
};
function ensureMeshes(){
  if(GEO)return;
  GEO={bat_body:cylMesh(.05,.22),bat_cap:cylMesh(.052,.02),fl_body:cylMesh(.035,.3),fl_cap:cylMesh(.038,.04),fi_stick:cylMesh(.03,.45),fi_head:cylMesh(.05,.1)};
  let weapon=[];box(weapon,-.2,0,-.08,.2,.1,.08,12);box(weapon,-.16,-.16,-.07,-.06,0,.07,12);GEO.weapon=mesh(weapon);
  let longWeapon=[];box(longWeapon,-.3,0,-.07,.3,.09,.07,12);box(longWeapon,-.15,-.15,-.06,-.07,0,.06,12);GEO.longWeapon=mesh(longWeapon);
  let ammo=[];box(ammo,-.13,0,-.1,.13,.16,.1,12);GEO.ammo=mesh(ammo);
  let a=[];quad(a,[-.8,0,.6],[.8,0,.6],[.8,0,-.6],[-.8,0,-.6],[0,1,0],[0,0,1,1],12);FLATMESH=mesh(a);
  a=[];box(a,-.5,0,-2,.5,2,2,9);box(a,-.5,2,-2,.5,2.1,2,9);CABMESH=mesh(a);
}

/* Kiosk-Regale und Theke: Bretter, Seitenwände und Waren, nach Farbe gruppiert */
const SHOPPAL=[[.85,.2,.15],[.2,.4,.85],[.95,.8,.2],[.92,.92,.9],[.2,.6,.3],[.95,.5,.15],[.15,.15,.17]];
function buildShop(){
  const wood=[],groups=SHOPPAL.map(()=>[]);
  const bl=[.02,.62,1.22,1.82];
  for(let z=0;z<N;z++)for(let x=0;x<N;x++){
    if(!SHELF||!SHELF[z*N+x])continue;
    const x0=x*CS+.06,x1=x*CS+CS-.06,z0=z*CS+.06,z1=z*CS+CS-.06;
    if(x===53){
      box(wood,x0,0,z0,x1,1.0,z1,9);
      box(wood,x0-.04,1.0,z0-.04,x1+.04,1.06,z1+.04,9);
      if(z===66)box(groups[6],x0+.2,1.06,z0+.5,x0+.9,1.18,z0+1.1,9);
      continue;
    }
    box(wood,x0,0,z0,x0+.04,2.2,z1,9);box(wood,x1-.04,0,z0,x1,2.2,z1,9);
    for(const yb of bl)box(wood,x0,yb,z0,x1,yb+.04,z1,9);
    for(let li=1;li<bl.length;li++)for(let k=0;k<5;k++){
      const px=x0+.12+k*.36,pz=z0+.1+rnd(.5),hh=rnd(.2,.34),gi=Math.floor(rnd(6));
      box(groups[gi],px,bl[li]+.04,pz,px+.28,bl[li]+.04+hh,pz+.28,12);
    }
  }
  SHOPDRAW={wood:mesh(wood),prod:SHOPPAL.map((c,i)=>[groups[i].length?mesh(groups[i]):null,c])};
}
function drawShop(U){
  if(!SHOPDRAW)return;
  draw(SHOPDRAW.wood,I);
  for(const [ms,c] of SHOPDRAW.prod){if(!ms)continue;gl.uniform3fv(U.uTint,c);draw(ms,I)}
}

function spawnItems(q){
  const far=q.filter(i=>{const [x,z]=center(i);return Math.hypot(x-P.x,z-P.z)>8});
  const near=far.filter(i=>{const [x,z]=center(i);return Math.hypot(x-P.x,z-P.z)<36});
  const out=[];
  const nearby=['pistol','pistolAmmo','shotgun','shotgunAmmo','revolver','pistolAmmo'];
  const rest=['battery','flare','fire','battery','flare',
    'pistol','pistol','pistol','machine','machine','machine','machine',
    'shotgun','shotgun','shotgun','revolver','revolver','revolver',
    'pistolAmmo','pistolAmmo','pistolAmmo','pistolAmmo','machineAmmo','machineAmmo','machineAmmo','machineAmmo',
    'shotgunAmmo','shotgunAmmo','shotgunAmmo','shotgunAmmo'];
  for(const [index,type] of nearby.concat(rest).entries()){
    let c=null;
    for(const pool of index<nearby.length?[near,far]:[far]){
      for(let t=0;t<400&&c===null&&pool.length;t++){
        const cand=pool[rnd(pool.length)|0],[x,z]=center(cand);
        if(out.every(o=>Math.hypot(o.x-x,o.z-z)>6))c=cand;
      }
      if(c!==null)break;
    }
    if(c===null)continue;
    const [x,z]=center(c);
    out.push({kind:'item',type,x,z,got:false,label:ITEMS[type].label,id:out.length});
  }
  return out;
}

function pickItem(it){
  if(it.got)return;
  if(pickCombatItem(it))return;
  if(INV.length>=SLOTS){say('Der Rucksack ist voll. Benutze erst etwas (I).',3);return}
  it.got=true;INV.push(it.type);S.target=null;mpSend({t:'item',i:it.id});
  tone(880,660,.12,.25,'triangle');
  say(`${ITEMS[it.type].name} im Rucksack. Öffne ihn mit I oder Tab.`,3.5);
}

function drawItems(){
  ensureMeshes();
  const U=world.u;
  if(state==='intro'&&IN){
    drawShop(U);
    gl.uniform3fv(U.uTint,[.09,.06,.045]);
    for(const sp of IN.spots)if(!sp.done)draw(FLATMESH,trs(sp.x,.012,sp.z,0));
    if(!IN.rag.got){gl.uniform3fv(U.uTint,[.8,.78,.68]);draw(FLATMESH,trs(IN.rag.x,.02,IN.rag.z,.3,.35))}
    gl.uniform3fv(U.uTint,[.3,.25,.18]);
    draw(CABMESH,trs(MARKET.cab[0],0,MARKET.cab[1],0));
  }
  for(const it of items){
    if(it.got)continue;
    const bob=Math.sin(S.t*2.4+it.x)*.03,yaw=S.t*.9+it.x;
    for(const [name,c,off] of ITEMPARTS[it.type]){gl.uniform3fv(U.uTint,c);draw(GEO[name],trs(it.x,.02+bob+off,it.z,yaw))}
  }
  updateSafeHud();
}

function updateSafeHud(){
  const el=$('safe');if(!el)return;
  const arrow=el.querySelector('i'),txt=el.querySelector('span');
  const dx=SAFE.x-P.x,dz=SAFE.z-P.z,d=Math.hypot(dx,dz);
  if(inSafe(P.x,P.z)){
    txt.textContent='IN DER SICHEREN ZONE';arrow.style.transform='';arrow.textContent='●';
  }else{
    arrow.textContent='▲';arrow.style.transform=`rotate(${Math.atan2(dx,-dz)-P.yaw}rad)`;
    txt.textContent=`Sichere Zone · ${Math.round(d)} m`;
  }
}

/* ---- Rucksack ---- */
function openBag(){
  if(state!=='play')return;
  state='bag';for(const k in keys)keys[k]=false;
  document.exitPointerLock&&document.exitPointerLock();
  show('bag');renderBag();
}
function closeBag(){
  if(state!=='bag')return;
  state='play';show(null);cv.focus();lock();
}
function renderBag(){
  const box=$('slots');box.innerHTML='';
  for(let i=0;i<SLOTS;i++){
    const type=INV[i],b=document.createElement('button');
    b.className='slot'+(type?'':' empty');
    if(type){b.innerHTML=`<b>${ITEMS[type].name}</b><small>${ITEMS[type].desc}</small>`;b.onclick=()=>useItem(i)}
    else b.innerHTML='<small>leer</small>';
    box.appendChild(b);
  }
  $('bagmsg').textContent=BAGMSG||'Klick auf einen Gegenstand, um ihn zu benutzen.';
}
function useItem(i){
  const type=INV[i];if(!type)return;
  if(type==='battery'){
    if(P.bat>=.98){BAGMSG='Die Taschenlampe ist schon voll.';renderBag();return}
    P.bat=Math.min(1,P.bat+.5);INV.splice(i,1);BAGMSG='Batterie eingesetzt. Die Lampe lädt auf.';
  }else if(type==='flare'){
    const fx=Math.sin(P.yaw),fz=-Math.cos(P.yaw);
    M.lure={x:P.x+fx*6,z:P.z+fz*6,t:9};INV.splice(i,1);
    BAGMSG='Der Leuchtstab zischt auf. Das Wesen wendet sich ihm zu.';
  }else if(type==='fire'){
    const d=Math.hypot(M.x-P.x,M.z-P.z);
    if(d<10&&los(P.x,P.z,M.x,M.z)){
      M.stun=5.5;INV.splice(i,1);BAGMSG='Die Flamme trifft. Es weicht zurück und schreit.';
      noise(1200,.4,.4,0);
    }else BAGMSG='Zu weit weg. Die Fackel bleibt im Rucksack.';
  }
  renderBag();
}
document.addEventListener('DOMContentLoaded',()=>$('bagclose').onclick=closeBag);

/* Schrei des Wesens, beim Angriff */
function jumpScream(){
  if(!AC)return;
  tone(1500,220,1,1.5,'sawtooth',0,.01);tone(2300,430,.55,1.2,'square',0,.01);
  noise(4500,1,1.4,0,'highpass');
  setTimeout(()=>tone(190,70,1,1,'sawtooth',0,.01),450);
}

/* ---- Schilder (4 Felder: Ausgang, Keller, Nicht stehen, Sichere Zone) ---- */
function makeSigns(){
  const c=document.createElement('canvas');c.width=1024;c.height=256;
  const g=c.getContext('2d');
  const cells=[
    ['#1d7a3e','#eaffef','AUSGANG →'],
    ['#d9b019','#111','KELLER ↓'],
    ['#a3221c','#fff1e8','NICHT STEHEN'],
    ['#1b5f3a','#d9ffe6','SICHERE ZONE']
  ];
  cells.forEach(([bg,fg,t],k)=>{
    g.fillStyle=bg;g.fillRect(k*256,0,256,256);
    g.strokeStyle='#0008';g.lineWidth=12;g.strokeRect(k*256+8,8,240,240);
    g.fillStyle=fg;g.font='bold 46px Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.fillText(t,k*256+128,128);
  });
  return upload(c);
}
