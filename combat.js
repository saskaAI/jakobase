"use strict";
const WEAPONS={
  torch:{name:'Taschenlampe'},
  knife:{name:'Messer',damage:40,range:2.1,delay:.55},
  pistol:{name:'Pistole',damage:34,range:30,delay:.3,ammo:'pistol',key:'3'},
  machine:{name:'Maschinengewehr',damage:18,range:30,delay:.11,ammo:'machine',key:'4'},
  shotgun:{name:'Schrotflinte',damage:80,range:14,delay:.8,ammo:'shotgun',key:'5',width:1},
  revolver:{name:'Revolver',damage:60,range:32,delay:.6,ammo:'pistol',key:'6'}
};
let combat,extraMonsters=[],spawnTimer=0,nextMonsterId=1,hitFlashTimer=null;

function resetCombat(){
  combat={weapon:'torch',owned:{torch:true,knife:true},ammo:{pistol:0,machine:0,shotgun:0},health:100,cooldown:0,hits:{}};
  extraMonsters=[];spawnTimer=8;nextMonsterId=1;attackHeld=false;
  M.hp=200;M.dead=false;
  $('hitfx').classList.remove('on');
  updateCombatHud();
}
function updateCombatHud(){
  const w=combat.weapon,ammo=combat.ammo[WEAPONS[w].ammo];
  $('weaponName').textContent=WEAPONS[w].name+(ammo===undefined?'':` · ${ammo} Schuss`);
  $('healthText').textContent=`Leben: ${combat.health} %`;
}
function selectWeapon(w){
  if(state!=='play')return;
  if(!combat.owned[w]){say('Diese Waffe musst du erst finden.',2);return}
  combat.weapon=w;
  P.torch=w==='torch'&&P.bat>.02;
  updateCombatHud();
}
function cycleWeapon(){
  const all=['torch','knife','pistol','machine','shotgun','revolver'],start=all.indexOf(combat.weapon);
  for(let i=1;i<=all.length;i++){const w=all[(start+i)%all.length];if(combat.owned[w]){selectWeapon(w);return}}
}
function pickCombatItem(it){
  const ammoItems={pistolAmmo:['pistol',18],machineAmmo:['machine',45],shotgunAmmo:['shotgun',10]};
  if(!WEAPONS[it.type]&&!ammoItems[it.type])return false;
  it.got=true;S.target=null;mpSend({t:'item',i:it.id});
  if(WEAPONS[it.type]){
    combat.owned[it.type]=true;
    say(`${ITEMS[it.type].name} gefunden. Wähle sie mit ${WEAPONS[it.type].key}.`,3);
  }else{
    const [w,amount]=ammoItems[it.type];
    combat.ammo[w]+=amount;say(`${ITEMS[it.type].name}: +${amount} Schuss.`,3);
  }
  tone(880,660,.12,.25,'triangle');updateCombatHud();return true;
}
function bloodFlash(){
  const el=$('hitfx');el.classList.add('on');
  clearTimeout(hitFlashTimer);hitFlashTimer=setTimeout(()=>el.classList.remove('on'),250);
}
function damagePlayer(amount,monster){
  if(state!=='play'||!Number.isFinite(amount)||amount<=0)return;
  combat.health=Math.max(0,combat.health-amount);bloodFlash();updateCombatHud();
  if(combat.health>0){say('Du wurdest getroffen!',1.5);return}
  if(!monster){S.cause='friendly';mpSend({t:'lose',cause:'friendly'});finish(false);return}
  state='dying';S.dead=0;noise(120,.9,.5,0);P.torch=true;P.bat=1;power=1;P.pit=0;
  $('hud').hidden=true;musicStop();if(AC){humG.gain.value=0;droneG.gain.value=0}
}
function damageMonster(id,amount){
  if(!Number.isFinite(amount)||amount<=0)return;
  const enemy=id===0?M:extraMonsters.find(e=>e.id===id);
  if(!enemy||enemy.dead||enemy.hp<=0)return;
  enemy.hp=Math.max(0,enemy.hp-amount);enemy.grace=0;
  if(enemy.hp===0){enemy.dead=true;enemy.state='wander';if(id!==0)extraMonsters=extraMonsters.filter(e=>e!==enemy)}
}
function attack(){
  if(state!=='play'||combat.cooldown>0)return;
  const weapon=combat.weapon,w=WEAPONS[weapon];
  if(weapon==='torch')return;
  if(w.ammo&&combat.ammo[w.ammo]<=0){combat.cooldown=.35;say('Keine Munition.',1.5);tone(180,120,.08,.08,'square');return}
  combat.cooldown=w.delay;
  if(w.ammo)combat.ammo[w.ammo]--;
  updateCombatHud();
  if(weapon==='knife')tone(450,180,.12,.1,'sawtooth');
  else{noise(weapon==='machine'?2500:1800,.5,.13,0,'highpass');tone(160,55,.35,.12,'square');P.noise=25}
  const fx=Math.sin(P.yaw),fz=-Math.cos(P.yaw),candidates=[];
  if(!M.dead)candidates.push({target:M,id:0});
  for(const enemy of extraMonsters)if(!enemy.dead)candidates.push({target:enemy,id:enemy.id});
  if(MP&&MP.friendlyFire&&MP.remote&&MP.remote.alive)candidates.push({target:MP.remote,id:'friend'});
  let best=null,near=w.range;
  for(const candidate of candidates){
    const target=candidate.target,dx=target.x-P.x,dz=target.z-P.z,along=dx*fx+dz*fz,side=Math.abs(dx*fz-dz*fx);
    if(along<=0||along>near||side>(w.width||.65))continue;
    const height=1.62+Math.tan(P.pit)*along;
    if(height<0||height>2.5||!los(P.x,P.z,target.x,target.z))continue;
    best=candidate;near=along;
  }
  if(!best)return;
  bloodFlash();
  if(best.id==='friend'){mpSend({t:'friendlyHit',damage:w.damage});return}
  if(MP&&MP.role==='guest')mpSend({t:'enemyHit',id:best.id,damage:w.damage});
  else damageMonster(best.id,w.damage);
}
function spawnMonster(){
  const players=[P];
  if(MP&&MP.remote&&MP.remote.alive)players.push(MP.remote);
  const target=players[Math.floor(Math.random()*players.length)];
  const positions=open.filter(i=>{
    const [x,z]=center(i),d=Math.hypot(x-target.x,z-target.z);
    return d>8&&d<20&&!inSafe(x,z);
  });
  if(!positions.length)return false;
  const concealed=positions.filter(i=>{const [x,z]=center(i);return !los(target.x,target.z,x,z)});
  const pool=concealed.length?concealed:positions;
  const [x,z]=center(pool[Math.floor(Math.random()*pool.length)]);
  extraMonsters.push({id:nextMonsterId++,x,z,yaw:0,stun:0,lure:null,state:'search',path:[],goal:cellOf(target.x,target.z),think:0,lost:0,step:0,last:0,grace:1.5,growl:2,seen:false,duck:0,hp:80,dead:false});
  return true;
}
function updateCombat(dt){
  combat.cooldown=Math.max(0,combat.cooldown-dt);
  for(const id in combat.hits)combat.hits[id]=Math.max(0,combat.hits[id]-dt);
  if(attackHeld||keys.Space)attack();
  if(!MP||MP.role==='host'){
    spawnTimer-=dt;
    if(spawnTimer<=0){
      if(extraMonsters.length>=3)spawnTimer=5;
      else spawnTimer=spawnMonster()?12+Math.random()*8:3;
    }
    const main=M;
    try{for(const enemy of extraMonsters){M=enemy;monsterAI(dt)}}finally{M=main}
  }
  for(const enemy of [M,...extraMonsters]){
    if(enemy.dead||enemy.hp<=0||enemy.grace>0||inSafe(P.x,P.z))continue;
    const id=enemy===M?0:enemy.id;
    if(!combat.hits[id]&&Math.hypot(enemy.x-P.x,enemy.z-P.z)<.95&&los(enemy.x,enemy.z,P.x,P.z)){
      combat.hits[id]=1.2;damagePlayer(34,true);
      if(state!=='play')return;
    }
  }
}
function drawExtraMonsters(vp,cam,dir,pw,torch){
  const main=M;
  try{for(const enemy of extraMonsters){M=enemy;drawMonster(vp,cam,dir,pw,torch,false)}}finally{M=main}
}
