"use strict";

const J=(name,shape,damage,reach,cycle,wind,extra={})=>({name,shape,damage,reach,cycle,wind,...extra});
const SHIELD_GUARD={time:1.10,angle:1.42,bash:50,counter:105,falloff:.50};
const BOW_VOLLEY={damage:144,side:62,falloff:.54,spread:.18,stagger:.9};
const DAGGER_LUNGE_DAMAGE=124, GAUNTLET_JUMP_SCALE=.65, GAUNTLET_SKILL_DAMAGE=112;
const weaponBook={
  glaive:{name:"日蚀大剑",icon:"⚔",color:"#ffc079",role:"宽面压制 · 慢出手",basic:"两挥一圈。每段打中 1／2–3／第 4 个起的目标时，分别造成 100%／66%／36% 伤害。",moves:[J("开锋","arc",42,145,.50,.13,{arc:1.17,falloff:.66,crowdFalloff:.36}),J("反斩","arc",44,153,.53,.16,{arc:1.38,falloff:.66,crowdFalloff:.36}),J("日轮","area",52,115,.64,.22,{falloff:.66,crowdFalloff:.36})],skill:"断日",cd:9.5,detail:"两道重斩分别造成 58 和 40 点，第二斩延迟 0.38 秒。每斩沿用普攻的群伤递减。"},
  spear:{name:"白霜枪",icon:"➶",color:"#afedff",role:"长线穿刺 · 走廊压制",basic:"前两刺可命中两个目标。第三刺更宽，可命中四个并减速。额外目标承受 80% 伤害。",moves:[J("探锋","line",31,198,.34,.07,{width:14,limit:2,falloff:.8}),J("穿骨","line",36,211,.39,.09,{width:19,limit:2,falloff:.8}),J("霜贯","line",50,244,.53,.14,{width:23,limit:4,falloff:.8,slow:.9})],skill:"霜脊",cd:9.5,detail:"向前打出 430 距离的冰脊，至多击中四个敌人。首个受 96 点伤害，其余受 70%，均减速 2 秒。"},
  sickle:{name:"墓藤链镰",icon:"☾",color:"#bbeb91",role:"回旋牵引 · 需要站位",basic:"镰刃较宽。去程穿透时，后续目标受 72% 伤害，回程为 40%。第三抛更远，可多切中一个目标。",moves:[J("左掷","bolt",27,268,.46,.09,{offset:-.10,back:.4,size:17,limit:2,falloff:.72}),J("右掷","bolt",29,279,.49,.10,{offset:.10,back:.4,size:17,limit:2,falloff:.72}),J("回割","bolt",35,320,.61,.13,{back:.4,size:21,limit:3,falloff:.72})],skill:"收魂索",cd:10,detail:"扫过扇区，普通怪被拉近最多 115 距离。第一个目标受 78 点伤害，第 2–3 个承受 72%，第 4 个起承受 38%。"},
  bow:{name:"骨羽长弓",icon:"⌁",color:"#f8dfb9",role:"远程点杀 · 一线穿透",basic:"第二箭最多打两个目标，第二个承受 58%。第三箭最多打三个，后两个分别承受 62% 和 38%。",moves:[J("轻羽","bolt",33,470,.40,.08,{size:6,speed:980,limit:1}),J("连弦","bolt",37,490,.43,.09,{size:7,speed:1020,limit:2,falloff:.58}),J("贯星矢","bolt",53,535,.57,.16,{size:8,speed:1150,limit:3,pierce:[1,.62,.38]})],skill:"钉影",cd:9.5,detail:`重箭前两个目标分别受 ${BOW_VOLLEY.damage}、${Math.round(BOW_VOLLEY.damage*BOW_VOLLEY.falloff)} 点伤害。两侧各一支 ${BOW_VOLLEY.side} 点的箭。每个敌人最多中一箭，重箭打断首个命中的普通怪。`},
  hammer:{name:"炉心锤",icon:"◆",color:"#ffa778",role:"打断群怪 · 收招较重",basic:"砸击前侧地面。额外目标承受 74%，第 4 个起承受 34%。第三锤范围最大，可打断普通怪。",moves:[J("落砧","slam",43,72,.55,.18,{area:70,falloff:.74,crowdFalloff:.34}),J("裂石","slam",46,86,.58,.20,{area:76,falloff:.74,crowdFalloff:.34}),J("震炉","slam",57,75,.73,.26,{area:97,falloff:.74,crowdFalloff:.34,stagger:.33})],skill:"三重地裂",cd:11,detail:"前方三个震区依次炸开，每区首个目标受 58 点，第 2–3 个承受 75%，第 4 个起承受 38%。同一敌人最多中两次，第二次再乘 45%。"},
  daggers:{name:"黑鸦双匕",icon:"⨯",color:"#e6b8ff",role:"贴身高频 · 穿阵脱身",basic:"左右快割后接范围更宽的追刺。每招小幅前移，额外目标承受 72% 伤害。",moves:[J("左掠","arc",27,77,.24,.045,{arc:.95,step:10,falloff:.72}),J("右掠","arc",28,80,.26,.047,{arc:1.04,step:12,falloff:.72}),J("追喙","line",45,104,.34,.075,{width:32,step:19,falloff:.72})],skill:"鸦影穿身",cd:8,detail:`突进最多 175 距离，0.50 秒内免伤。首个目标受 ${DAGGER_LUNGE_DAMAGE} 点伤害，沿途其余目标承受 68%。`},
  gauntlets:{name:"雷纹拳套",icon:"ϟ",color:"#a6c9ff",role:"近身连锁 · 越打越密",basic:`三拳各打一个主目标，第三拳再向最多三个邻近敌人跳电，每跳 ${Math.round(GAUNTLET_JUMP_SCALE*100)}% 伤害。`,moves:[J("直拳","line",32,72,.27,.05,{width:20,step:14,limit:1}),J("钩拳","arc",36,80,.30,.06,{arc:.90,step:10,limit:1}),J("鸣拳","chain",53,97,.43,.09,{arc:.95,step:10,limit:1,jumps:3,jumpScale:GAUNTLET_JUMP_SCALE})],skill:"奔雷",cd:9.5,detail:`正面首个目标受 ${GAUNTLET_SKILL_DAMAGE} 点伤害，随后向邻近敌人最多跳转四次，每跳 ${GAUNTLET_SKILL_DAMAGE/2} 点。`},
  shield:{name:"铜狮斗盾",icon:"⬟",color:"#ffe094",role:"抗压反击 · 需要看准出手",basic:"两次正面盾撞后以宽盾扫击，第三击可打断普通怪。额外目标承受 65% 伤害。",moves:[J("撞盾","arc",36,89,.33,.08,{arc:.84,step:13,falloff:.65}),J("顶肩","line",43,107,.36,.10,{width:31,step:17,falloff:.65}),J("狮扫","arc",54,111,.47,.12,{arc:1.30,stagger:.28,falloff:.65})],skill:"守门反震",cd:11.5,detail:`先盾击 ${SHIELD_GUARD.bash} 点，再宽角架盾 ${SHIELD_GUARD.time} 秒。挡住正面一次攻击时反震 ${SHIELD_GUARD.counter} 点，并打断普通怪。额外目标承受 50% 伤害。`},
  prism:{name:"折光晶杖",icon:"◇",color:"#a5ffe7",role:"远程溅射 · 连击蓄尾",basic:"晶弹命中后，最多溅射三个邻近目标，各承受 38% 伤害。第三弹爆区更大。",moves:[J("碎晶","bolt",28,364,.37,.08,{size:8,speed:760,limit:1,splash:53}),J("冷辉","bolt",31,382,.40,.09,{size:9,speed:770,limit:1,splash:57}),J("折射","bolt",47,402,.53,.15,{size:11,speed:725,limit:1,splash:77})],skill:"棱光三棱",cd:10,detail:"在瞄准位置及两侧布下三处延迟爆光，每处首个目标受 66 点，第 2–3 个承受 68%，第 4 个起承受 40%。同一敌人最多中两次，第二次再乘 35%。"},
  bellstaff:{name:"缚灵手钟",icon:"♜",color:"#d2b3f7",role:"环状控场 · 需要调位",basic:"三段都是环形。额外目标承受 68%，第 4 个起承受 29%。第三圈打到内圈时再乘 66%。",moves:[J("轻鸣","area",25,94,.34,.07,{falloff:.68,crowdFalloff:.29}),J("回鸣","area",31,120,.40,.11,{falloff:.68,crowdFalloff:.29}),J("远鸣","area",52,193,.57,.18,{inner:72,falloff:.68,crowdFalloff:.29})],skill:"葬歌",cd:11.5,detail:"连响四次，每次 23 点。额外目标承受 70%，第 4 个起承受 38%，命中均刷新减速。"}
};
const weaponIds=Object.keys(weaponBook);
const activeWeapon=()=>weaponBook[player.weapons[player.weaponSlot]];
const WEAPON_SKILL_GROWTH=7;
const weaponSkillScale=(level=stage)=>(1+WEAPON_SKILL_GROWTH/100)**level;
const DROP_CHANCE=.05;
const ARMORY_OFFER_COUNT=3;
let weaponBolts=[], weaponFields=[], weaponTraces=[];

function weaponAttack(mouse,perfect){
  const p=player, weapon=activeWeapon(), move=weapon.moves[p.combo];
  p.a=aim(mouse,move.reach*p.reach+30,p.moving);
  p.attackTotal=move.cycle*p.haste;p.attack=p.attackTotal;
  p.comboSpan=p.comboT=Math.max(.68,p.attackTotal+.135);
  p.pending={move,weapon,a:p.a,perfect,at:p.attack-move.wind*p.haste};
}
function weaponHit(cast,e,damage,a,force=.58){
  if(e.hp<=0)return;
  const first=!cast.hits.has(e), count=cast.hits.get(e)??0;
  cast.hits.set(e,count+1);
  const sameEdge=dashEdgeReady(player)&&cast.edge===player.edgeSerial;
  const addEdge=first&&cast.edgeHits<2&&(cast.edgeHits>0||sameEdge);
  if(addEdge){if(!cast.edgeHits)triggerDashEdge(player);cast.edgeHits++}
  const charge=first&&cast.charged<2;
  if(charge)cast.charged++;
  hurt(e,damage*(cast.damageScale??1)+(addEdge?cast.edgeDamage:0),a,force,false,charge);
  playImpact(cast.impact,e);
  if(first&&cast.basic&&cast.burned<CINDER.targets&&ignite(e))cast.burned++;
  if(first&&cast.perfect&&!cast.perfectPaid){
    ash(1+player.perfectAsh);cast.perfectPaid=true;
    label(player.x,player.y-46,"完美接招","#ffe2a4");
  }
}
function makeWeaponCast(weapon,basic=false,perfect=false,impact=null){
  return {color:weapon.color,hits:new Map(),charged:0,basic,burned:0,perfect,edge:basic&&player.edge>0?player.edgeSerial:null,
    edgeDamage:DASH_EDGE.damage*player.dashEdge,edgeHits:0,impact,damageScale:basic?1:weaponSkillScale()};
}
function traceWeapon(origin,a,shape,r,color,extra={}){
  weaponTraces.push({x:origin.x,y:origin.y,a,shape,r,color,time:.28,max:.28,...extra});
}
function weaponTargets(origin,a,move){
  const result=[];
  for(const e of foes){
    if(e.hp<=0)continue;
    const d=dist(origin,e), delta=turn(angle(origin,e)-a);
    if(d>move.reach+e.r||!floorSight(floor,origin,e))continue;
    if(move.shape==="line"&&(Math.cos(delta)*d< -e.r*.35||Math.abs(Math.sin(delta)*d)>move.width+e.r*.7))continue;
    if((move.shape==="arc"||move.shape==="chain")&&Math.abs(delta)>move.arc+Math.min(.25,e.r/Math.max(1,d)))continue;
    result.push(e);
  }
  return result.sort((a,b)=>dist(origin,a)-dist(origin,b)).slice(0,move.limit);
}
function staggerWeapon(e,time){
  if(time&&!e.boss&&e.hp>0){e.stun=Math.max(e.stun,time);e.tell=0;e.cd=Math.max(e.cd,time+.13)}
}
function weaponFalloff(move,index){
  if(index===0)return 1;
  return (index>=3?move.crowdFalloff:undefined)??move.falloff??1;
}
function weaponStrike(origin,a,move,damage,cast){
  const targets=weaponTargets(origin,a,move);
  for(const [i,e] of targets.entries()){
    const inner=move.inner&&dist(origin,e)<move.inner?.66:1;
    weaponHit(cast,e,damage*inner*weaponFalloff(move,i),angle(origin,e));
    staggerWeapon(e,move.stagger);
    if(move.slow)e.slow=Math.max(e.slow??0,move.slow);
    if(move.pull&&!e.boss&&!e.anchored){const pull=Math.min(move.pull,Math.max(0,dist(e,origin)-46));walkBody(floor,e,Math.cos(angle(e,origin))*pull,Math.sin(angle(e,origin))*pull)}
  }
  if(move.shape==="chain"&&targets.length){
    const jumpDamage=damage*(move.jumpScale??.5);
    let from=targets[0];
    for(let i=0;i<move.jumps;i++){
      const next=weaponTargets(from,a,{shape:"area",reach:108}).find(e=>!cast.hits.has(e));
      if(!next)break;
      traceWeapon(from,angle(from,next),"lightning",dist(from,next),cast.color);
      weaponHit(cast,next,jumpDamage,angle(from,next),.2);from=next;
    }
  }
  traceWeapon(origin,a,move.shape,move.reach,cast.color,{arc:move.arc,width:move.width});
  return targets.length;
}
function launchWeapon(origin,a,move,damage,cast,id){
  const start=range(origin.x,origin.y,a,8);
  if(!standOn(floor,start.x,start.y))return;
  weaponBolts.push({...start,a,home:{x:start.x,y:start.y},move,damage,cast,id,left:move.reach,hit:new Set(),back:false});
}
function resolveWeapon({weapon,move,a,perfect}){
  const p=player, id=p.weapons[p.weaponSlot], finisher=p.combo===2;
  const cast=makeWeaponCast(weapon,true,perfect,makeImpact(id,p.combo,perfect));
  const damage=move.damage*p.power*(finisher?p.finisherPower:1)*(perfect?perfectAttackScale(p,finisher):1);
  const reach=move.reach*p.reach;
  if(move.step)walkBody(floor,p,Math.cos(a)*move.step,Math.sin(a)*move.step);
  if(move.shape==="bolt"){
    launchWeapon(p,a+(move.offset??0),{...move,reach},damage,cast,id);
    tone(420,190,.12,.09,"triangle");return;
  }
  let origin=p, shape=move.shape;
  if(shape==="slam"){origin=weaponGround(p,a,reach);shape="area"}
  const count=weaponStrike(origin,a,{...move,shape,reach:move.area?move.area*p.reach:reach},damage,cast);
  if(count){shake=move.cycle>.5?5:2;hitStop=move.cycle>.5?.033:.014}
  else tone(270,65,.12,.08,"triangle");
}
function weaponGround(origin,a,length,radius=4){
  let end={x:origin.x,y:origin.y};
  const steps=Math.max(1,Math.ceil(length/8));
  for(let i=1;i<=steps;i++){
    const next=range(origin.x,origin.y,a,length*i/steps);
    if(!standOn(floor,next.x,next.y,radius))break;
    end=next;
  }
  return end;
}
function moveWeaponBolts(dt){
  for(const bolt of weaponBolts){
    const {move,cast}=bolt, dx=Math.cos(bolt.a),dy=Math.sin(bolt.a);
    const distance=Math.min(bolt.left,(move.speed??680)*dt), end=weaponGround(bolt,bolt.a,distance);
    let travel=dist(bolt,end);
    if(travel>distance-.01)travel=distance;
    const hits=[];
    for(const e of foes){
      if(e.hp<=0||bolt.hit.has(e)||(move.oncePerVolley&&cast.hits.has(e)))continue;
      const x=e.x-bolt.x,y=e.y-bolt.y,along=x*dx+y*dy,cross=x*dy-y*dx,r=e.r+move.size;
      if(Math.abs(cross)>r)continue;
      const half=Math.sqrt(r*r-cross*cross);
      if(along-half<=travel&&along+half>=0&&floorSight(floor,bolt,e))hits.push({e,at:Math.max(0,along-half)});
    }
    hits.sort((a,b)=>a.at-b.at);
    let stopped=false;
    for(const {e,at} of hits){
      bolt.hit.add(e);
      const index=bolt.hit.size-1;
      const scale=bolt.back?move.back:move.pierce?.[index]??(index?move.falloff??.78:1);
      weaponHit(cast,e,bolt.damage*scale,bolt.a,.34);
      if(!index)staggerWeapon(e,move.stagger);
      ring(e.x,e.y,22+move.size,cast.color,.2);
      if(move.splash){
        const nearby=weaponTargets(e,bolt.a,{shape:"area",reach:move.splash}).filter(other=>!cast.hits.has(other));
        for(const other of nearby.slice(0,3))weaponHit(cast,other,bolt.damage*.38,angle(e,other),.16);
      }
      if(bolt.hit.size>=(move.limit??3)){travel=at;stopped=true;break}
    }
    bolt.x+=dx*travel;bolt.y+=dy*travel;bolt.left-=travel;
    if(stopped||travel<distance||bolt.left<.1){
      if(move.back&&!bolt.back&&dist(bolt,bolt.home)>12){bolt.a=angle(bolt,bolt.home);bolt.left=dist(bolt,bolt.home);bolt.hit.clear();bolt.back=true}
      else bolt.left=0;
    }
  }
  weaponBolts=weaponBolts.filter(bolt=>bolt.left>0);
}
function placeWeaponField(origin,a,cast,r,delay,damage,options={}){
  weaponFields.push({x:origin.x,y:origin.y,a,cast,r,delay,damage,...options});
}
function stepWeaponCombat(dt){
  moveWeaponBolts(dt);
  for(const f of weaponFields){
    f.delay-=dt;
    if(f.delay>0||f.done)continue;
    if(f.arc){weaponStrike(f,f.a,{shape:"arc",reach:f.r,arc:f.arc,falloff:f.falloff,crowdFalloff:f.crowdFalloff},f.damage,f.cast)}
    else{
      let struck=0;
      for(const e of weaponTargets(f,f.a,{shape:"area",reach:f.r})){
        const hits=f.cast.hits.get(e)??0;
        if(hits>=(f.limit??4))continue;
        weaponHit(f.cast,e,f.damage*weaponFalloff(f,struck++)*(hits?(f.repeat??1):1),angle(f,e),.24);
        if(f.slow)e.slow=Math.max(e.slow??0,f.slow);
      }
      traceWeapon(f,f.a,"area",f.r,f.cast.color);
    }
    f.done=true;
  }
  weaponFields=weaponFields.filter(f=>!f.done);
  for(const f of weaponTraces)f.time-=dt;
  weaponTraces=weaponTraces.filter(f=>f.time>0);
}
function castWeapon(mouse,touch=null){
  const p=player, weapon=activeWeapon(), id=p.weapons[p.weaponSlot];
  if(!weapon||p.weaponCd>0||p.dash>0||p.pending)return false;
  const aimRange=id==="bow"?620:id==="prism"?360:460;
  const cast=makeWeaponCast(weapon,false,false,makeImpact(id+"R",0,false,4));
  const a=touch?.angle??(id==="shield"&&!mouse&&!touch?p.a:aim(mouse,aimRange,true));
  p.a=a;p.weaponCd=p.weaponCdTotal=weapon.cd;
  heroCue("weapon",a);
  p.attack=p.attackTotal=Math.max(p.attack,.25);p.comboT=0;
  if(p.buffer)p.buffer.perfect=false;
  sparks(p.x,p.y-15,weapon.color,14,166,a);tone(275,690,.23,.13,"triangle");
  switch(id){
    case "glaive":
      weaponStrike(p,a,{shape:"arc",reach:172,arc:1.18,falloff:.66,crowdFalloff:.36},58,cast);
      placeWeaponField(p,a,cast,184,.38,40,{arc:.8,falloff:.66,crowdFalloff:.36});break;
    case "spear":weaponStrike(p,a,{shape:"line",reach:430,width:21,slow:2,limit:4,falloff:.7},96,cast);break;
    case "sickle":weaponStrike(p,a,{shape:"arc",reach:267,arc:1.17,pull:115,falloff:.72,crowdFalloff:.38},78,cast);break;
    case "bow":{
      const volley=BOW_VOLLEY;
      launchWeapon(p,a,{reach:650,size:12,speed:1350,limit:2,falloff:volley.falloff,stagger:volley.stagger,oncePerVolley:true},volley.damage,cast,id);
      for(const side of [-1,1])launchWeapon(p,a+side*volley.spread,{reach:500,size:8,speed:1080,limit:1,oncePerVolley:true},volley.side,cast,id);
      break;
    }
    case "hammer":
      [62,142,226].forEach((length,i)=>placeWeaponField(weaponGround(p,a,length),a,cast,71,.12+i*.18,58,{limit:2,repeat:.45,falloff:.75,crowdFalloff:.38}));break;
    case "daggers":{
      const start={x:p.x,y:p.y};
      const end=weaponGround(p,a,175,p.r);Object.assign(p,end);p.inv=Math.max(p.inv,.50);
      for(let i=1;i<=4;i++){const ghost=range(start.x,start.y,a,dist(start,end)*i/5);fx.push({type:"ghost",...ghost,a,id,life:.24,max:.24})}
      weaponStrike(start,a,{shape:"line",reach:dist(start,p)+12,width:32,falloff:.68},DAGGER_LUNGE_DAMAGE,cast);break;
    }
    case "gauntlets":weaponStrike(p,a,{shape:"chain",reach:143,arc:1.03,limit:1,jumps:4},GAUNTLET_SKILL_DAMAGE,cast);break;
    case "shield":
      weaponStrike(p,a,{shape:"arc",reach:108,arc:.95,falloff:SHIELD_GUARD.falloff},SHIELD_GUARD.bash,cast);
      p.parry=SHIELD_GUARD.time;p.parryAngle=a;ring(p.x,p.y,48,weapon.color,.42);break;
    case "prism":{
      const manual=touch?.angle!=null;
      const target=manual?null:mouse?{x:pointer.x+camera.x,y:pointer.y+camera.y}:aimTarget(aimRange,true);
      const distance=manual?80+175*touch.strength:clamp(target?dist(p,target):170,80,255);
      const center=weaponGround(p,a,distance);
      const spots=[center,...[-1,1].map(side=>weaponGround(center,a+side*PI/2,82))];
      spots.forEach((point,i)=>placeWeaponField(point,a,cast,74,.37+i*.07,66,{limit:2,repeat:.35,falloff:.68,crowdFalloff:.4}));break;
    }
    case "bellstaff":
      for(let i=0;i<4;i++)placeWeaponField(p,a,cast,132,.24+i*.42,23,{slow:.65,falloff:.7,crowdFalloff:.38});break;
  }
  return true;
}
function switchWeapon(){
  if(player.weapons.length<2)return;
  player.weaponSlot=1-player.weaponSlot;
  Object.assign(player,{pending:null,buffer:null,comboT:0,parry:0,weaponInput:0});
  const weapon=activeWeapon();
  label(player.x,player.y-58,weapon.name,weapon.color);sfx("choose");drawHud();
}

function weaponDropPoint({x,y}){
  const clearance=player.r+4;
  if(standOn(floor,x,y,clearance))return {x,y};
  const tx=Math.floor(x/TILE),ty=Math.floor(y/TILE);
  const insideTile=(col,row)=>({
    x:clamp(x,col*TILE+clearance,(col+1)*TILE-clearance),
    y:clamp(y,row*TILE+clearance,(row+1)*TILE-clearance)
  });
  if(openTile(floor,tx,ty))return insideTile(tx,ty);

  const reachable=mapDistances(floor,tileAt(player.x,player.y));
  let nearest=null, gap=Infinity;
  for(let row=ty-1;row<=ty+1;row++)for(let col=tx-1;col<=tx+1;col++){
    if(!openTile(floor,col,row)||reachable[tileIndex(col,row)]<0)continue;
    const point=insideTile(col,row), distance=Math.hypot(point.x-x,point.y-y);
    if(distance<gap){nearest=point;gap=distance}
  }
  return nearest??{x:player.x,y:player.y};
}
function addWeaponArmory(origin,title,random=Math.random){
  const pool=[...weaponIds];
  for(let i=pool.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [pool[i],pool[j]]=[pool[j],pool[i]];
  }
  floor.armories.push({...weaponDropPoint(origin),title,pool});
}
function armoryChoices(armory){return armory.pool.filter(id=>!player.weapons.includes(id)).slice(0,ARMORY_OFFER_COUNT)}
function dropWeapon(e,random=Math.random){
  if(e.id==="warden"){addWeaponArmory(e,"铸钟武库",random);return}
  if(e.boss||random()>=DROP_CHANCE)return;
  const id=weaponIds[Math.floor(random()*weaponIds.length)];
  const point=weaponDropPoint(e);
  floor.loot.push({...point,id});
  label(point.x,point.y-36,weaponBook[id].name,weaponBook[id].color);
}
function weaponSkillDetail(weapon){
  const percent=Number((weaponSkillScale()*100).toFixed(1));
  return `${weapon.detail} 以上为首层数值，本层伤害为首层的 ${percent}%。`;
}
function weaponCard(id,index,disabled=false){
  const w=weaponBook[id];
  return `<button class="card armament" style="--metal:${w.color}" data-pick="${index}"${disabled?" disabled":""}><span class="icon" aria-hidden="true">${w.icon}</span><kbd>${index+1}</kbd><b>${w.name}</b><span class="school">${w.role}</span><small><strong>普攻 · ${w.moves.map(move=>move.damage).join(" / ")}</strong> ${w.basic}</small><small><strong>${w.skill} · ${w.cd} 秒</strong> ${weaponSkillDetail(w)}</small></button>`;
}
function openWeaponLoot(loot){
  state="weapon";resetInput();
  const armory=Boolean(loot.pool), choices=armory?armoryChoices(loot):[loot.id];
  const title=armory?loot.title:"发现 · "+weaponBook[loot.id].name;
  showModal(heading(title,armory?"可任选一把。武库在本层有效。":"拾取后立刻装备。两格都装满时，可选择换下哪一把。")+
    `<div class="choices armory ${armory?"":"one"}">${choices.map((id,i)=>weaponCard(id,i)).join("")}</div>`+row(btn("lootClose","稍后再选")),choices.map(id=>()=>takeWeapon(loot,id)));
  $("lootClose").onclick=closeWeaponLoot;
}
function takeWeapon(loot,id){
  if(player.weapons.includes(id))return;
  if(player.weapons.length===2){
    chooseWeaponSlot(id,"换下的武器留在原地。",slot=>equipWeapon(loot,id,slot),()=>openWeaponLoot(loot));
  }else equipWeapon(loot,id,player.weapons.length);
}
function chooseWeaponSlot(id,note,onPick,onBack){
  showModal(heading("装入哪一格？",`即将装备${weaponBook[id].name}。${note}`)+
    `<div class="choices armory replace">${player.weapons.map((carried,i)=>weaponCard(carried,i)).join("")}</div>`+row(btn("lootBack","返回武器选择")),player.weapons.map((_,i)=>()=>onPick(i)));
  $("lootBack").onclick=onBack;
}
function equipWeapon(loot,id,slot){
  const drops=loot.pool?floor.armories:floor.loot;
  const index=drops.indexOf(loot);
  if(index===-1||player.weapons.includes(id))return;
  drops.splice(index,1);
  equipCarriedWeapon(id,slot,loot);
  closeWeaponLoot();
}
function equipCarriedWeapon(id,slot,origin){
  const old=player.weapons[slot];
  if(old)floor.loot.push({...weaponDropPoint(origin),id:old});
  player.weapons[slot]=id;player.weaponSlot=slot;
  Object.assign(player,{pending:null,buffer:null,comboT:0,parry:0,weaponInput:0});
  label(player.x,player.y-52,"装备 · "+weaponBook[id].name,weaponBook[id].color);sfx("choose");
}
function closeWeaponLoot(){
  state="fight";closeModal();nearby=nearInteraction();drawHud();
}

const weaponModels={
  glaive:{blade:[[6,-7],[42,-11],[67,-7],[83,0],[67,7],[42,11],[6,7]],guard:[[0,-17],[9,-11],[13,0],[9,11],[0,17],[4,0]]},
  spear:{shaft:73,blade:[[59,-4],[70,-12],[89,0],[70,12],[59,5],[69,0]],guard:[[42,0],[54,-7],[62,0],[54,7]]},
  sickle:{shaft:31,blade:[[24,4],[29,-18],[42,-31],[61,-34],[73,-25],[59,-29],[45,-22],[38,-7],[41,7]],guard:[[18,-6],[32,-6],[37,4],[28,10]],chain:true},
  bow:{bow:true},
  hammer:{shaft:47,blade:[[28,-19],[34,-25],[57,-25],[66,-16],[66,16],[57,25],[34,25],[28,19]],guard:[[37,-16],[60,-16],[60,16],[37,16]]},
  daggers:{blade:[[4,-5],[33,-8],[48,-3],[38,4],[14,7],[5,4]],guard:[[-1,-12],[9,-8],[9,8],[-1,12],[2,0]]},
  gauntlets:{blade:[[-12,-8],[-2,-14],[17,-14],[25,-8],[27,7],[17,14],[-4,14],[-12,7]],guard:[[2,0],[11,-11],[21,0],[11,11]]},
  shield:{blade:[[-7,-20],[11,-29],[30,-20],[31,11],[12,29],[-7,11]],guard:[[-3,-12],[12,-22],[25,-12],[24,9],[12,21],[-3,9]]},
  prism:{shaft:51,blade:[[45,0],[60,-17],[75,-11],[84,0],[75,11],[60,17]],guard:[[51,0],[62,-11],[76,0],[62,11]]},
  bellstaff:{shaft:39,blade:[[22,-15],[46,-16],[58,-22],[66,-17],[66,17],[58,22],[46,16],[22,15],[33,10],[33,-10]],guard:[[57,-20],[65,-17],[65,17],[57,20]]}
};
const weaponCanvases=new Map();
function weaponModel(id,held=false){
  // Only handheld models omit pickup handles or have moving parts.
  const key=held&&(id==="bow"||id==="gauntlets"||id==="shield"||id==="sickle")?"held-"+id:id;
  if(weaponCanvases.has(key))return weaponCanvases.get(key);
  const w=weaponBook[id], shape=weaponModels[id], canvas=document.createElement("canvas");
  canvas.width=272;canvas.height=176;const pen=canvas.getContext("2d");
  if(!pen||pen.isContextLost?.())return null;
  pen.scale(2,2);pen.translate(37,44);pen.lineJoin="round";
  const metal=pen.createLinearGradient(0,-27,0,24);
  metal.addColorStop(0,"#fff2c4");metal.addColorStop(.28,w.color);metal.addColorStop(.46,"#fff9ed");
  metal.addColorStop(.51,w.color);metal.addColorStop(.52,"#49394b");metal.addColorStop(.82,w.color);metal.addColorStop(1,"#31202a");
  const poly=(points,fill,stroke="#1d1420",width=1.6)=>{
    pen.beginPath();points.forEach(([x,y],i)=>i?pen.lineTo(x,y):pen.moveTo(x,y));pen.closePath();
    pen.fillStyle=fill;pen.fill();pen.strokeStyle=stroke;pen.lineWidth=width;pen.stroke();
  };
  const mark=(x,y,r)=>{
    poly([[x-r,y],[x,y-r],[x+r,y],[x,y+r]],w.color,"#251827",1.5);
    poly([[x-r*.8,y],[x,y-r*.8],[x+r*.6,y]],"#fffde4","transparent");
    poly([[x-r*.8,y],[x,y+r*.8],[x+r*.6,y]],"#39245288","transparent");
  };
  if(shape.bow){
    pen.beginPath();pen.moveTo(-5,-37);pen.bezierCurveTo(24,-31,32,-15,26,0);pen.bezierCurveTo(32,15,24,31,-5,37);
    pen.lineWidth=8;pen.strokeStyle="#2a1a20";pen.stroke();pen.lineWidth=5;pen.strokeStyle=metal;pen.stroke();
    if(!held){
      pen.beginPath();pen.moveTo(-6,-36);pen.lineTo(-11,0);pen.lineTo(-6,36);pen.strokeStyle="#f5dfb6";pen.lineWidth=1.4;pen.stroke();
    }

    for(const side of [-1,1])poly([[9,side*31],[26,side*28],[23,side*15]],metal);
    if(!held)poly([[-9,-2],[37,-2],[43,0],[37,2],[-9,2]],metal);
    mark(25,0,5);
  }else{
    if(!held||(id!=="shield"&&id!=="gauntlets")){
      poly([[-25,-4],[shape.shaft??11,-4],[shape.shaft??11,4],[-25,4]],shape.shaft?metal:"#5b352e");
      for(let x=-22;x<4;x+=5)poly([[x,-4],[x+2,-4],[x+6,4],[x+4,4]],"#d7a27c","#3d2831",.6);
    }
    poly(shape.blade,metal,w.color+"ad",1.4);
    // Bake the bevel and reflected edge once, including the smaller pickup model.
    pen.save();pen.clip();
    const edge=pen.createLinearGradient(-5,-10,65,19);
    edge.addColorStop(0,"#1e0e1b66");edge.addColorStop(.36,"#fff8d900");edge.addColorStop(.39,"#fffdf47a");
    edge.addColorStop(.52,"#fff8d900");edge.addColorStop(.83,"#30173942");edge.addColorStop(1,"#fff9dc70");
    pen.fillStyle=edge;pen.fillRect(-16,-39,110,78);
    pen.strokeStyle="#fff8e4ae";pen.lineWidth=3;pen.stroke();
    pen.restore();
    if(id==="glaive"||id==="daggers"||id==="spear"){
      const tip=shape.blade[id==="glaive"?3:2][0], base=id==="spear"?69:10;
      poly([[base,0],[base+5,-3],[tip-1,0],[base+5,2]],"#352233","#fff3cc80",.8);
      mark(base+6,0,2.8);
    }
    poly(shape.guard,id==="shield"?"#48303a":w.color,"#33202d",1.5);
    if(id==="shield"){mark(12,-6,8);poly([[3,0],[21,0],[16,13],[8,13]],metal)}
    else if(id==="hammer"){mark(49,0,10);mark(49,0,4)}
    else if(id==="gauntlets"){for(const x of [6,14,22])mark(x,0,4)}
    else if(id==="bellstaff"){mark(48,0,6);mark(68,0,5)}
    else if(id==="prism"){mark(64,0,8);mark(31,0,4)}
    else mark(6,0,4);
    if(shape.chain&&!held){for(let i=0;i<5;i++){pen.beginPath();pen.ellipse(-21-i*2,5+i*4,3.1,5.1,0,0,TAU);pen.lineWidth=1.4;pen.strokeStyle=w.color;pen.stroke()}}
  }
  canvas.addEventListener("contextlost",()=>weaponCanvases.delete(key));
  weaponCanvases.set(key,canvas);return canvas;
}
function paintWeapon(id,x,y,a,size,pen=ctx,held=false){
  const model=weaponModel(id,held);
  if(!model)return;
  pen.save();pen.translate(x,y);pen.rotate(a);pen.scale(size,size);
  pen.drawImage(model,-37,-44,136,88);pen.restore();
}

function equippedHero(p,y,face,tilt){
  const id=p.weapons[p.weaponSlot], w=weaponBook[id];
  ctx.save();ctx.translate(p.x,y);ctx.rotate(tilt);ctx.scale(face,1);
  drawHeroModel(77);
  const directional=Math.atan2(Math.sin(p.a)*.55,Math.cos(p.a)*face);
  const moving=p.attack>0?1-p.attack/p.attackTotal:0;
  const sweep=moving?Math.sin(moving*PI)*((id==="glaive"||id==="sickle")?.95:.36):0;
  const pose=p.parry>0?Math.PI:directional-.20+sweep*(p.combo%2===0?1:-1);
  const x=-20-(p.attack>0?8*Math.sin(moving*PI):0), handY=-18;
  if(id==="daggers"||id==="gauntlets")paintWeapon(id,13,handY-5,pose-.54,.52,ctx,true);
  if(id==="shield")paintWeapon(id,x-8,handY,.16*Math.sin(p.a),.71,ctx,true);
  else if(id)paintWeapon(id,x,handY,pose,p.dash>0?.6:.71,ctx,id==="gauntlets");
  else{
    ctx.save();ctx.translate(x,handY);ctx.rotate(pose);
    line(-7,0,7,0,"#402633",5);
    ctx.beginPath();ctx.moveTo(4,-3.8);ctx.lineTo(26,-3);ctx.lineTo(36,0);ctx.lineTo(26,3);ctx.lineTo(4,3.8);ctx.closePath();
    ctx.lineWidth=1.2;ctx.strokeStyle="#53231c";ctx.stroke();ctx.fillStyle="#c66438";ctx.fill();
    line(6,-2,26,-2,"#fff0c7",1.65);line(7,0,33,0,"#ffbb67",1.1);
    line(4,-7,4,7,"#c49459",2.4);weaponGlint(4,0,2.5,"#fff2b4");ctx.restore();
  }
  if(w&&id!=="shield"&&id!=="gauntlets"){oval(x,handY,5,4,"#372530");oval(x-1,handY-1,3,2,w.color+"b2")}
  ctx.restore();
}
// These paths use only the existing visual clock and attack traces. All coordinates
// except the cached glow stamps are local to the projectile or strike.
function weaponGlint(x,y,r,color,pen=ctx){
  pen.beginPath();pen.moveTo(x-r,y);pen.lineTo(x-r*.16,y-r*.2);pen.lineTo(x,y-r*1.5);
  pen.lineTo(x+r*.16,y-r*.2);pen.lineTo(x+r,y);pen.lineTo(x+r*.16,y+r*.2);
  pen.lineTo(x,y+r*1.5);pen.lineTo(x-r*.16,y+r*.2);pen.closePath();
  pen.fillStyle=color;pen.fill();
}

// Cache only a visual offset at release. The shot must not follow
// subsequent movement of the bow or staff, even during a quick swap.
const releaseOffsets=new WeakMap();
function drawWeaponBolt(bolt,actor){
  const {a,id,cast,move}=bolt,c=cast.color,s=move.size;
  // Project the launch at hand height. Bolts keep their ground-plane collision path.
  const travel=bolt.back?bolt.left:move.reach-bolt.left;
  const lift=1-poseEase(travel/165),lead=id==="bow"?13:id==="prism"?32:16;
  let offset;
  if(lift>0&&(id==="bow"||id==="prism")){
    offset=releaseOffsets.get(bolt);
    const hand=actor?.b;
    if(!offset&&hand?.id===id&&travel<84&&hand.act>.3){
      const tip=id==="bow"?0:64*hand.size*hand.along;
      offset={
        x:hand.dir*(hand.gx+Math.cos(hand.angle)*tip)-8*Math.cos(a),
        y:hand.gy+Math.sin(hand.angle)*tip-8*Math.sin(a)
      };
      releaseOffsets.set(bolt,offset);
    }
  }
  const x=bolt.x+lift*(offset?.x??lead*Math.cos(a)),y=bolt.y+lift*(offset?.y??lead*Math.sin(a)-28);
  if(id==="sickle"&&actor?.b.tether===bolt){
    const hand=actor.b,tx=player.x+hand.dir*hand.gx,ty=player.y+hand.gy;
    if(Math.hypot(tx-x,ty-y)<345){
      ctx.save();ctx.beginPath();ctx.moveTo(tx,ty);
      ctx.quadraticCurveTo((tx+x)/2,(ty+y)/2+(bolt.back?16:6),x,y);
      ctx.lineWidth=2.6;ctx.strokeStyle="#473f39";ctx.stroke();
      ctx.setLineDash?.([3,2]);ctx.strokeStyle="#d5e9a2";ctx.lineWidth=1.4;ctx.stroke();ctx.restore();
    }
  }

  const length=Math.min(id==="bow"?(cast.basic?64:90):43,offset?travel+20:Infinity);
  glow(x,y,s*2+17,c+"63");
  ctx.save();ctx.translate(x,y);ctx.rotate(a);
  ctx.beginPath();ctx.moveTo(-length,0);ctx.lineTo(0,-s*.76);ctx.lineTo(7,0);ctx.lineTo(0,s*.76);
  ctx.closePath();ctx.fillStyle=c+"4d";ctx.fill();
  line(-length*.82,0,5,0,c+"a8",1.8);
  if(id==="sickle"){
    ctx.rotate(visualTime*24-a);
    ctx.beginPath();ctx.arc(0,0,s,-2.4,1.2);ctx.strokeStyle=c+"b5";ctx.lineWidth=2.8;ctx.stroke();
    paintWeapon(id,-7,3,0,.42);
  }else if(id==="bow"){
    line(-29,0,11,0,"#fff9ed",2.1);
    ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-3,-s*.76);ctx.lineTo(1,0);ctx.lineTo(-3,s*.76);
    ctx.closePath();ctx.fillStyle="#fff6e0";ctx.fill();
    for(let i=0;i<2;i++){
      const t=-14-i*7;
      line(t,0,t-7,-s*.63,c,1.8);line(t,0,t-7,s*.63,c,1.8);
    }
    if(!cast.basic)weaponGlint(0,0,s*.82,"#fffbe4");
  }else{
    ctx.beginPath();ctx.moveTo(s*1.35,0);ctx.lineTo(0,s);ctx.lineTo(-s*1.35,0);ctx.lineTo(0,-s);
    ctx.closePath();ctx.fillStyle=c+"8a";ctx.fill();ctx.lineWidth=1.5;ctx.strokeStyle=c;ctx.stroke();
    weaponGlint(0,0,s*.65,"#ffffff");
    const sides=Math.sin(visualTime*14)*s;
    oval(-s*1.7,sides,2.7,1.4,c);oval(-s*1.7,-sides,2.7,1.4,c);
  }
  ctx.restore();
}
function weaponCrescent(r,a,depth,c){
  // Two smooth inner curves taper to the endpoints of a circular cutting edge.
  const x=r*Math.cos(a),y=r*Math.sin(a),inside=r-depth;
  const cx=2*r*Math.cos(a*.5)-(x+inside)*.5-depth*.77,cy=2*r*Math.sin(a*.5)-y*.5;
  ctx.beginPath();ctx.arc(0,0,r,-a,a);
  ctx.quadraticCurveTo(cx,cy,inside,0);ctx.quadraticCurveTo(cx,-cy,x,-y);
  ctx.fillStyle=c;ctx.fill();
}
function drawWeaponSweep(f,t){
  const c=f.color,a=f.arc??1,r=f.r*(.9+.09*t);
  const shield=c===weaponBook.shield.color, sickle=c===weaponBook.sickle.color;
  weaponCrescent(r,a,r*.19,c+"61");
  weaponCrescent(r,a*.97,r*.074,c);
  weaponCrescent(r,a*.87,2.7,"#fff9eb");
  if(shield||sickle){
    ctx.beginPath();
    for(let i=-3;i<=3;i++){
      const b=i*a/3.6,dx=Math.cos(b),dy=Math.sin(b),inner=r*(sickle?.76:.84);
      ctx.moveTo(dx*r,dy*r);ctx.lineTo(dx*inner-dy*4,dy*inner+dx*4);ctx.lineTo(dx*inner+dy*4,dy*inner-dx*4);
    }
    ctx.fillStyle=c+"a9";ctx.fill();
  }else{
    ctx.rotate(-a*.22);
    weaponCrescent(r*(.81-.08*t),a*.78,3.7,c+"ce");
    ctx.rotate(a*.22);
  }
  const b=a*(t*1.6-.8);
  weaponGlint(Math.cos(b)*r,Math.sin(b)*r,4+6*(1-t),"#fffce8");
}
function drawWeaponLine(f,t){
  const r=f.r,c=f.color,w=f.width??9;
  if(f.shape==="lightning"||c===weaponBook.gauntlets.color){
    const k=Math.min(9,r*.11)*(1-.45*t);
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(r*.25,k*.52);ctx.lineTo(r*.35,-k);
    ctx.lineTo(r*.56,k*.9);ctx.lineTo(r*.7,-k*.65);ctx.lineTo(r,0);
    ctx.lineJoin="bevel";ctx.strokeStyle=c+"50";ctx.lineWidth=10;ctx.stroke();
    ctx.strokeStyle=c;ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle="#ffffff";ctx.lineWidth=1.7;ctx.stroke();
    weaponGlint(r,0,9-4*t,"#f0faff");
    return;
  }
  ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(r*.68,-w*.75);ctx.lineTo(r,0);ctx.lineTo(r*.68,w*.75);
  ctx.closePath();ctx.fillStyle=c+"51";ctx.fill();
  if(c===weaponBook.spear.color){
    ctx.beginPath();
    const count=r>300?9:5;
    for(let i=1;i<=count;i++){
      const x=r*i/(count+1),d=(i%2?1:-1)*w*(.6+.4*t);
      ctx.moveTo(x-10,0);ctx.lineTo(x+6,d);ctx.lineTo(x+2,0);
    }
    ctx.fillStyle=c+"ba";ctx.fill();
    line(0,0,r,0,c,5);line(0,0,r,0,"#faffff",2);
  }else{
    for(const side of [-1,1]){
      line(0,w*side*.58,r,-w*side*.56,c,5);
      line(0,w*side*.58,r,-w*side*.56,"#fff6ff",1.5);
    }
  }
  weaponGlint(r*.95,0,10-5*t,"#ffffff");
}
function drawWeaponPulse(f,t){
  const {r,color:c}=f, wave=r*(1-.42*(1-t)**2);
  circle(0,0,r,c+"96",1.5);circle(0,0,wave,c+"4b",10);circle(0,0,wave,c,2.9);
  if(c===weaponBook.hammer.color){
    ctx.beginPath();
    for(let i=0;i<7;i++){
      const b=TAU*i/7,dx=Math.cos(b)*wave,dy=Math.sin(b)*wave;
      ctx.moveTo(dx*.1,dy*.1);ctx.lineTo(dx*.43-dy*.09,dy*.43+dx*.09);
      ctx.lineTo(dx*.54+dy*.05,dy*.54-dx*.05);ctx.lineTo(dx*.96,dy*.96);
    }
    ctx.strokeStyle=c+"63";ctx.lineWidth=6;ctx.stroke();
    ctx.strokeStyle="#fff0c9";ctx.lineWidth=1.6;ctx.stroke();
  }else if(c===weaponBook.glaive.color){
    ctx.rotate(t*1.6);
    weaponCrescent(r,1.49,r*.17,c+"bb");ctx.rotate(PI);weaponCrescent(r,1.49,r*.17,c+"bb");
  }else{
    const crystal=c===weaponBook.prism.color;
    if(!crystal)circle(0,0,wave*.78,c+"bc",1.6);
    const n=crystal?6:10;
    for(let i=0;i<n;i++){
      const a=TAU*i/n+t*.29;
      weaponGlint(wave*Math.cos(a),wave*Math.sin(a),crystal?7:4,"#fffefa");
    }
  }
}
function drawWeaponCombat(actor){
  for(const b of weaponBolts)if(inView(b.x,b.y,96))drawWeaponBolt(b,actor);
  for(const f of weaponFields)if(!f.arc&&f.delay<.48&&inView(f.x,f.y,f.r+8)){
    const c=f.cast.color,t=1-f.delay/.48;
    oval(f.x,f.y,f.r,f.r,c+"12");circle(f.x,f.y,f.r,c+"91",1.5);
    ctx.save();ctx.translate(f.x,f.y);ctx.rotate(t*.9);
    const sides=c===weaponBook.prism.color?3:c===weaponBook.hammer.color?4:8;
    ctx.beginPath();
    for(let i=0;i<sides;i++){
      const a=TAU*i/sides;ctx.lineTo(f.r*.87*Math.cos(a),f.r*.87*Math.sin(a));
    }
    ctx.closePath();ctx.strokeStyle=c+"79";ctx.lineWidth=1.2;ctx.stroke();
    circle(0,0,f.r*(1-t),c+"c3",1.8);weaponGlint(0,0,5+t*8,c);ctx.restore();
  }
  for(const f of weaponTraces){
    if(!inView(f.x,f.y,f.r+24))continue;
    const opacity=f.time/f.max,t=1-opacity;
    ctx.save();ctx.globalAlpha=opacity;
    if(f.shape==="area")glow(f.x,f.y,f.r*(.68+.32*t),f.color+"57");
    ctx.translate(f.x,f.y);ctx.rotate(f.a);
    if(f.shape==="line"||f.shape==="lightning")drawWeaponLine(f,t);
    else if(f.shape==="area")drawWeaponPulse(f,t);
    else drawWeaponSweep(f,t);
    ctx.restore();
  }
}
const weaponBeams=new Map();
function drawWeaponBeam(x,y,c){
  let image=weaponBeams.get(c);
  if(!image){
    image=document.createElement("canvas");image.width=44;image.height=86;
    const pen=image.getContext("2d");
    if(!pen||pen.isContextLost?.())return;
    const light=pen.createLinearGradient(0,0,0,86);
    light.addColorStop(0,c+"00");light.addColorStop(.65,c+"5a");light.addColorStop(1,c+"a8");
    pen.fillStyle=light;
    for(let i=0;i<3;i++){
      const w=[21,9,1.2][i];
      pen.beginPath();pen.moveTo(22-w,0);pen.lineTo(22+w,0);
      pen.lineTo(22+w*.35,86);pen.lineTo(22-w*.35,86);pen.closePath();
      pen.globalAlpha=[.32,.47,1][i];pen.fill();
    }
    image.addEventListener("contextlost",()=>weaponBeams.delete(c));
    weaponBeams.set(c,image);
  }
  ctx.drawImage(image,x-22,y-86);
}
function drawWeaponDrops(){
  for(const item of floor.loot){
    if(!inView(item.x,item.y,94))continue;
    const c=weaponBook[item.id].color,x=item.x,y=item.y+Math.sin(visualTime*3+x)*4;
    oval(x,item.y+5,21,7,"#09060bbd");glow(x,y,44,c+"55");
    ctx.beginPath();ctx.ellipse(x,item.y+3,20,6,0,0,TAU);ctx.lineWidth=1.4;ctx.strokeStyle=c+"be";ctx.stroke();
    drawWeaponBeam(x,item.y+3,c);
    for(let i=0;i<3;i++){
      const t=(visualTime*.61+x*.07+i/3)%1;
      weaponGlint(x+Math.sin(i*4+x)*13,item.y-58*t,3*Math.sin(t*PI),c);
    }
    paintWeapon(item.id,x-7,y-14,-.65,.43);
  }
  for(const armory of floor.armories){
    const {x,y}=armory;
    if(!inView(x,y,112))continue;
    const options=armoryChoices(armory);
    glow(x,y,92,"#ffd49572");oval(x,y+12,51,17,"#20101dcc");
    circle(x,y,44,"#ffcb84",1.6);circle(x,y,49,"#ffcb8480",1);
    for(let i=0;i<6;i++){
      const a=TAU*i/6+visualTime*.3;
      weaponGlint(x+Math.cos(a)*44,y+Math.sin(a)*44,4,"#fff1c2");
    }
    options.forEach((id,i)=>{
      const px=x+(i-1)*32;
      drawWeaponBeam(px,y+12,weaponBook[id].color);
      paintWeapon(id,px-5,y-26+Math.sin(visualTime*3+i)*4,-.82,.4);
    });
  }
}
