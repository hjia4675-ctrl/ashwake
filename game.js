"use strict";

const $ = id => document.getElementById(id);
const canvas = $("field"), ctx = canvas.getContext("2d",{alpha:false});
const PI = Math.PI, TAU = PI * 2;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const between = (min, max) => min + Math.random() * (max - min);
const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const turn = n => Math.atan2(Math.sin(n), Math.cos(n));
const range = (x, y, a, n) => ({x:x + Math.cos(a)*n, y:y + Math.sin(a)*n});
const smallMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
let touchUI=matchMedia("(pointer: coarse)").matches, touchRotated=false;
const DASH_COOLDOWN=2.4;
const DASH_REDUCTION_CAP=80, DASH_MIN_COOLDOWN=DASH_COOLDOWN*(100-DASH_REDUCTION_CAP)/100;
const CINDER={targets:3,ticks:4,interval:.45,damage:5};
const DASH_EDGE={damage:50,time:1.4,cooldown:1.5};
const DASH_STRIKE={targets:4,mobDamage:30,bossDamage:42};
const DASH_MIRROR={heal:10,interval:6,refund:.32};
const DUST={kill:.5,limit:25,boss:10};
const REVIVE_HP_PERCENT=20;
const RELIC_STACK_LIMIT=5, RESTRICTED_RELIC_STACK_LIMIT=3;
const LEECH_KILL_HEAL=2, LEECH_LIMIT=30, LEECH_BOSS_HEAL=10;
const BASE_ASH={hit:.9,bossHit:.65,kill:1.75,perfectDodge:5.5};
const FLOOR_BELL_DAMAGE=[90,113,137,160,183,207,230];
const BELL_RELIC_REFUND={refund:15,sanctum:10};
const EMBER_ORB={cooldown:3.25,reach:455,speed:660,radius:16,damage:46,spread:.24,repeat:[1,.55,.35,.24,.16],pierce:.70,outerPower:.60};
const EMBER_SPLASH={impact:20,damage:17,targets:3,reach:72};
const EMBER_SLOW=2;
const WARDEN_ATTACKS=["slam","fan","rush"];
const WARDEN_RUSH=[
  {trigger:465,reach:470,speed:860,tell:.48,damage:26,recovery:1.14,cooldown:3.5},
  {trigger:510,reach:515,speed:1050,tell:.36,damage:31,recovery:.92,cooldown:3.05}
];
const BELL_ATTACKS=["slam","fan","sigil","rush"];
const BELL_RUSH=[
  {trigger:322,reach:300,speed:740,tell:.56,damage:33,recovery:.92},
  {trigger:396,reach:365,speed:900,tell:.43,damage:37,recovery:.78}
];
const BELL_SIGIL=[{reach:450,radius:94,recovery:.64},{reach:540,radius:100,recovery:.54,warning:.65}];
const SENTINEL_SWEEP={reach:265,arc:.72,recovery:2.05};
const FINAL_SENTINEL_WARNING=.55;
const ARCHER_FRAME=[1083,77,353,402];
const arenas = ["arena", "arena-2", "arena-3", "arena-4", "arena-5", "arena-6", "arena-7"];
const art = {};
const namedArt={floorcraft:"floorcraft.webp",reliquary:"reliquary.webp",bellstone:"sanctum.webp",hero:"hero-yellow.webp",openingSprites:"sprites-preview.webp",openingArena:"arena-preview.webp",sprites:"sprites.webp"};
function artUrl(source){return source;}
function requestArt(name,priority="auto",retry=false){
  if(art[name]&&!retry){
    if(priority==="high")art[name].fetchPriority="high";
    return art[name];
  }
  const mobileArena=touchUI&&arenas.includes(name);
  const source=namedArt[name]??(mobileArena?(name===arenas[0]?"arena-entry.webp":name+"-mobile.webp"):name+".jpg");
  const url=artUrl(source);
  const img=new Image();img.fetchPriority=priority;
  art[name]=img;
  if(mobileArena)img.onerror=()=>{img.onerror=null;img.src=artUrl(name+".jpg")};
  img.src=retry&&!url.startsWith("data:")?url+"?retry="+Date.now():url;
  return img;
}

const beasts = {
  hound: {name:"裂骨猎犬", hp:64, speed:144, r:18, size:80, color:"#f3a46e", frame:[548,92,419,367], tell:.38, damage:11},
  archer:{name:"青灯引魂者", hp:74, speed:106, r:19, size:83, color:"#73e0d6", frame:ARCHER_FRAME, tell:.63, damage:10},
  brute: {name:"紫脊石像", hp:144, speed:83, r:27, size:102, color:"#cfa1fa", frame:[49,572,430,389], tell:.78, damage:18},
  eye:   {name:"蚀日之眼", hp:90, speed:122, r:18, size:78, color:"#ffae5b", frame:[575,542,330,408], tell:.71, damage:15},
  warden:{name:"铸钟守卫", hp:3000, speed:94, r:39, size:151, color:"#d1abeb", frame:[955,513,560,461], tell:.83, damage:22, boss:true},
  bell:  {name:"永夜钟主", hp:7800, speed:126, r:49, size:184, color:"#ffaf67", frame:[955,513,560,461], tell:.68, damage:30, boss:true},
  sentinel:{name:"拦路钟影", hp:76, speed:0, r:22, size:82, color:"#ffc582", frame:ARCHER_FRAME, tell:.40, damage:20, anchored:true}
};

const schools = {
  sword:{name:"普攻", relics:[
    ["steel","✦","赤钢刃心","J 普攻伤害提高 14%。",p=>p.power*=1.14],
    ["reach","◐","焰纹护手","普攻范围提高 16%，伤害提高 5%。",p=>{p.reach*=1.16;p.power*=1.05}],
    ["quick","⌁","亡风之羽","普攻的出招和收招时间缩短 15%。",p=>p.haste*=.85],
    ["cinder","♨","沸火余烬",`每次普攻最多点燃 ${CINDER.targets} 个目标。每份在 1.8 秒内对每个点燃目标造成 ${CINDER.ticks*CINDER.damage} 点伤害。再次点燃刷新持续时间。`,p=>p.burn++],
    ["cleaver","✹","回火刃尖","武器与余烬刃的第三段普攻伤害提高 30%。",p=>p.finisherPower*=1.3],
    ["cadence","♩","拍火之谱","普攻时间缩短 10%，接招窗口最多延长 0.10 秒，受单段普攻时长限制。完美接招的伤害加成提高 8 个百分点，命中时额外获得 1 点余烬。",p=>{p.haste*=.90;p.linkEase+=.05;p.perfectPower+=.08;p.perfectAsh++}]
  ]},
  dash:{name:"闪步", relics:[
    ["steps","⟡","幽步齿轮","闪步冷却缩短 25%。",p=>p.dashRate*=.75,RESTRICTED_RELIC_STACK_LIMIT],
    ["blade","➶","逆刃之轨",`每份使闪步穿过小怪时造成 ${DASH_STRIKE.mobDamage} 点伤害，穿过首领时造成 ${DASH_STRIKE.bossDamage} 点。每次闪步最多命中 ${DASH_STRIKE.targets} 个目标。`,p=>p.dashStrike++,RESTRICTED_RELIC_STACK_LIMIT],
    ["stride","⟐","夜行者之靴","移动速度提高 20%。",p=>p.speed*=1.20],
    ["breach","↝","破阵踝甲",`闪步后 ${DASH_EDGE.time} 秒内，触发附伤的普攻最多对两个目标各附加每份 ${DASH_EDGE.damage} 点伤害。首次附伤命中后进入 ${DASH_EDGE.cooldown} 秒冷却，叠加只增加伤害。`,p=>p.dashEdge++,RESTRICTED_RELIC_STACK_LIMIT],
    ["drift","⇥","风行斗篷","闪步距离提高 15%，冷却缩短 15%。",p=>{p.dashSpeed*=1.15;p.dashRate*=.85}],
    ["mirror","⌾","镜行印",`完美闪步减少本次冷却 ${DASH_MIRROR.refund} 秒，计入 ${DASH_REDUCTION_CAP}% 总减冷却上限。恢复 ${DASH_MIRROR.heal} 点生命，回血每 ${DASH_MIRROR.interval} 秒最多触发一次。`,p=>{p.dodgeHeal+=DASH_MIRROR.heal;p.dodgeRefund+=DASH_MIRROR.refund}]
  ]},
  flame:{name:"焚球", relics:[
    ["kiln","♨","炉心炭","所有焚球的伤害提高 28%。",p=>p.skillPower*=1.28],
    ["cycle","⌘","不灭灯油","每份使焚印冷却缩短 25%，效果按乘法叠加。",p=>p.skillRate*=.75,RESTRICTED_RELIC_STACK_LIMIT],
    ["pierce","⇢","穿炉铜芯",`中央焚球伤害提高 36%，每份可多穿透两个敌人。每穿透一个，新目标承受上一次的 ${Math.round(EMBER_ORB.pierce*100)}% 穿透伤害，再结算同目标多球衰减。`,p=>{p.orbCenterPower*=1.36;p.orbPierces+=2}],
    ["wings","☄","双翼余火","所有侧翼焚球的伤害提高 48%，也强化五芒焰芯新增的焚球。",p=>p.orbSidePower*=1.48],
    ["focus","◈","聚火棱镜","扇形夹角缩小 40%，焚球伤害提高 14%。同一次施放中，从第二颗命中同一目标的焚球起，每颗的伤害倍率提高 12 个百分点。",p=>{p.orbSpread*=.60;p.skillPower*=1.14;p.orbRepeat+=.12}],
    ["range","➵","长燃灯芯","焚球飞行距离增加 15%，飞行速度提高 32%，伤害提高 13%。",p=>{p.orbReach*=1.15;p.orbSpeed*=1.32;p.skillPower*=1.13}],
    ["splash","✹","裂火晶核",`每次焚印首次命中额外造成 ${EMBER_SPLASH.impact} 点伤害，并溅射附近最多 ${EMBER_SPLASH.targets} 个敌人，各受 ${EMBER_SPLASH.damage} 点伤害。叠加提高两种伤害。`,p=>p.orbSplash++],
    ["frost","❄","霜芯烛",`焚球伤害提高 18%，命中后的减速时长每份增加 ${EMBER_SLOW} 秒。普通敌人减速 30%，首领减速 12%。`,p=>{p.skillPower*=1.18;p.orbSlow+=EMBER_SLOW}],
    ["fivefold","✶","五芒焰芯",`让焚印向两侧各多发射一颗焚球。新增焚球的基础伤害为普通侧翼焚球的 ${Math.round(EMBER_ORB.outerPower*100)}%，同样享受侧翼遗物加成。`,p=>p.orbPairs++,1]
  ]},
  bell:{name:"丧钟", relics:[
    ["doom","☉","黑日之环","丧钟对普通和精英怪伤害提高 16%，对首领提高 32%。余烬获取提高 5%。",p=>{p.ultPower*=1.16;p.ultBossPower*=1.32;p.ashRate*=1.05}],
    ["echo","♫","回音铜舌","战斗中的余烬获取提高 20%。",p=>p.ashRate*=1.20],
    ["refund","⟳","不熄钟芯",`每次释放丧钟返还 ${BELL_RELIC_REFUND.refund} 点余烬，丧钟伤害提高 10%。`,p=>{p.ultRefund+=BELL_RELIC_REFUND.refund;p.ultPower*=1.10;p.ultBossPower*=1.10},RESTRICTED_RELIC_STACK_LIMIT],
    ["requiem","✚","安魂钟绳","每次释放丧钟回复 15 点生命。",p=>p.ultHeal+=15,RESTRICTED_RELIC_STACK_LIMIT],
    ["dust","♢","拾灰王冠",`每份让非丧钟击杀小怪额外获得 ${DUST.kill} 点基础余烬，每层最多 ${DUST.limit} 点。每削去首领 20% 最大生命，额外获得 ${DUST.boss} 点基础余烬，最多触发四次。`,p=>p.dust++],
    ["sanctum","◎","回声圣盾",`丧钟范围提高 12%，施放后无敌延长 0.5 秒，并返还 ${BELL_RELIC_REFUND.sanctum} 点余烬。`,p=>{p.ultReach*=1.12;p.ultInv+=.5;p.ultRefund+=BELL_RELIC_REFUND.sanctum}]
  ]},
  ward:{name:"生存", relics:[
    ["mercy","✚","破碎圣徽","生命上限增加 25，立即回复 40 点生命。",p=>{p.maxHp+=25;p.hp+=40}],
    ["vamp","♦","温热血石",`击杀小怪时，每份回复 ${LEECH_KILL_HEAL} 点生命，每层小怪击杀回血上限每份增加 ${LEECH_LIMIT} 点。每打掉首领 20% 最大生命，每份再回 ${LEECH_BOSS_HEAL} 点，每个首领最多触发四次。`,p=>p.leech++],
    ["plate","⬡","钟铜残片","受到的伤害降低 15%。",p=>p.armor*=.85,RESTRICTED_RELIC_STACK_LIMIT],
    ["guard","◇","无声庇佑",`每份提供一次复活。受到致命伤害时消耗一次，原地恢复至最大生命值的 ${REVIVE_HP_PERCENT}%。`,p=>p.revives++],
    ["balm","✿","晚钟药囊","生命上限提高 8 点，立即回复 30 点生命。此后每进入新一层额外回复 25 点。",p=>{p.maxHp+=8;p.hp+=30;p.roomHeal+=25}],
    ["skin","◈","白铁甲片","受到的伤害降低 8%，受伤后的无敌时间延长 0.34 秒。",p=>{p.armor*=.92;p.hurtInv+=.34}]
  ]}
};
const relics=Object.entries(schools).flatMap(([school,{relics:items}])=>items.map(([id,icon,name,text,add,maxCopies=RELIC_STACK_LIMIT])=>({school,id,icon,name,text,add,maxCopies})));
const RELIC_STACK_NOTE=`同名遗物通常最多叠 ${RELIC_STACK_LIMIT} 份。${relics.filter(r=>r.maxCopies===RESTRICTED_RELIC_STACK_LIMIT).map(r=>r.name).join("、")}最多各叠 ${RESTRICTED_RELIC_STACK_LIMIT} 份。五芒焰芯每局最多获得 1 份。`;

const routes = {
  standard:{icon:"◇", name:"钟鸣捷径", color:"#ffd2a1", trade:"入场补给，武器三选一", heal:15, entryAsh:20, enemyHealth:.90, weaponReward:true},
  elite:{icon:"✹", name:"赤咒祭坛", color:"#ef8c65", trade:"强化敌群，额外遗物", heal:0, enemyDamage:1.20, enemyWindup:.88},
  shrine:{icon:"✚", name:"寂钟圣所", color:"#9be1be", trade:"补血，余烬减半", heal:40, enemyHealth:.85, ashGain:.50}
};
const ELITE_ROOMS={entry:"hound",ring:"archer"}, ELITE_COUNT=Object.keys(ELITE_ROOMS).length;
const ELITE_HEALTH=1.35, ELITE_SPEED=1.12;
const FLOOR_MOB_HEALTH=[1,1.27,1.60,2.00,2.48,3.05,3.72];
const FLOOR_ENEMY_TOTALS=[27,31,36,38,43,43,38]; // Base roster, including bosses and excluding summons and route elites.
const rooms = [
  ["余灰门廊", "h h h", "h h a h"],
  ["断钟回廊", "h a h a", "h b h a"],
  ["无灯祭坛", "a h o h b", "b o a h"],
  ["铸钟之间", "w"],
  ["霜月墓庭", "b h o a h", "b o a h o"],
  ["蚀日圣殿", "b b a o h o", "b a a o h h"],
  ["永夜钟楼", "B"]
];
const mobCode = {h:"hound",a:"archer",b:"brute",o:"eye",w:"warden",B:"bell"};
const reinforcements = [[],["h h a"],["b h o"],[],["a b h o","b o a a h"],["b h o a o","b b a h o"],[]];
const chambers = {
  entry:{name:"封门前厅",icon:"◇",note:"肃清前厅，再沿走廊探索支路。",color:"#e8b789"},
  valve:{name:"止火阀室",icon:"⟐",note:"肃清后关闭本层陷阱对你的伤害，并打开通往中庭的密道。",color:"#89d3c8",hazard:"cross"},
  coil:{name:"逆流钟室",icon:"⌘",note:"肃清后，本层的机关也能击中敌人。引它们走进发光区域。",color:"#c5aafa",hazard:"echo"},
  ring:{name:"轮转中庭",icon:"◈",note:"机关交替轰击中心和外环。内外圈之间有安全带。",color:"#efb675",hazard:"ring"},
  gate:{name:"封印出口",icon:"♜",note:"肃清其余房间才可进入。击败这里的敌人即可过层。",color:"#f3ca9a"}
};
const tips = ["J 键亮起时再按，触发完美接刃", "在敌人出手时闪步，擦过攻击可积攒额外余烬", "E 朝前射三颗焚球，贴近时更容易同时命中", "绕到守卫侧面，等它收招再反击", "余烬蓄满后按 Q，震击附近视线内的敌人", "留一次闪步穿过连环攻击", "钟主在半血后进入第二阶段"];
const roomMood=["陈灰与断钟", "蓝璃浸于积水", "幽灯照着林间祭石", "赤铜在炉火中沸腾", "霜雪覆盖无名墓碑", "星轨在紫晶间运转", "蚀日悬在钟楼之外"];
const swordMoves=[
  {name:"横扫",key:"sweep",r:82,arc:.88,power:13,total:.34,wind:.055,step:5},
  {name:"突刺",key:"thrust",r:108,width:16,power:17,total:.38,wind:.08,step:11},
  {name:"回旋",key:"cleave",r:98,arc:1.22,power:22,total:.48,wind:.105,step:9}
];

function readSave() {
  try {return JSON.parse(localStorage.getItem("ashwake-v1")) || {}} catch {return {}}
}
const prior=readSave();
const save = {runs:Number(prior.runs)||0,wins:Number(prior.wins)||0,best:Number(prior.best)||0,kills:Number(prior.kills)||0,unlocked:{...prior.unlocked},muted:prior.muted===true,touchLeft:prior.touchLeft===true,touchLarge:prior.touchLarge===true};
function storeSave(){try{localStorage.setItem("ashwake-v1",JSON.stringify(save))}catch{}}
function updateBest(){ $("best").textContent = save.runs ? `最佳 ${save.best} / 7 层 · 通关 ${save.wins}` : "最佳 — / 7 层"; }
function syncSound(){ $("sound").setAttribute("aria-pressed",String(!save.muted)); $("sound").innerHTML=save.muted ? '◖× <span>静音</span>' : '◖)) <span>音效</span>'; }

let audio, audioOut, ambientStep=0, nextTone=0;
function wakeAudio(){
  if (save.muted) return;
  try {
    if (!audio){audio=new (window.AudioContext||window.webkitAudioContext)();audioOut=audio.createGain();audioOut.gain.value=.38;audioOut.connect(audio.destination)}
    if(audio.state==="suspended") audio.resume().catch(()=>{});
  } catch {}
}
function tone(freq, end, time, volume, type="sine", delay=0){
  if(!audio||save.muted||audio.state!=="running") return;
  const t=audio.currentTime+delay, osc=audio.createOscillator(), gain=audio.createGain();
  osc.type=type;osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(Math.max(20,end),t+time);
  gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(volume,t+Math.min(.025,time/4));gain.gain.exponentialRampToValueAtTime(.001,t+time);
  osc.connect(gain);gain.connect(audioOut);osc.start(t);osc.stop(t+time+.01);
}
function sfx(name,after=0){
  switch(name){
    case "attack":tone(224,40,.105,.11,"triangle");break;
    case "hit":tone(89,38,.13,.26,"triangle");tone(430,80,.085,.08,"sawtooth");break;
    case "dash":tone(510,95,.18,.125,"triangle");break;
    case "orbs":[0,.025,.055].forEach(delay=>tone(510,92,.21,.105,"triangle",delay));break;
    case "hurt":tone(92,32,.32,.43,"triangle");break;
    case "tell":tone(265,165,.22,.08,"triangle");break;
    case "seal":tone(98,41,.32,.24,"triangle");tone(324,110,.14,.10,"sawtooth",.035);break;
    case "wardenRush":tone(102,41,.31,.24,"triangle");tone(364,96,.23,.085,"sawtooth",.025);break;
    case "bell": [61,123,185,247,370].forEach((f,i)=>tone(f,f*.99,1.8-i*.2,.22/(1+i*.6),i>1?"sine":"triangle"));break;
    case "clear": [196,247,293,392].forEach((f,i)=>tone(f,f,.57,.12,"sine",after+i*.12));break;
    case "choose":tone(440,660,.26,.15,"sine");break;
  }
}

let state="home", W=1120,H=630, scale=1, dpr=1, ox=0, oy=0, last=0, visualTime=0, hudTime=0;
let fieldLost=false, nextMobileDraw=0, mobileTime=0, slowMobile=false, cadenceFrames=0, lateFrames=0;
const MOBILE_STEP=1/60, MOBILE_DRAW_INTERVAL=1000/60;
// Keep the old ceiling on smaller devices. The frame-time monitor can
// still step down both buffers if a high-density screen cannot keep up.
const densePhone=typeof navigator!=="undefined"&&navigator.hardwareConcurrency>=6
  &&(navigator.deviceMemory??6)>=6;
let relicInventoryReturn="fight";
let player, stage=0, route="standard", kills=0, cleared=0, elapsed=0, acquired=[], foes=[], shots=[], orbs=[], debris=[], fx=[], floats=[], spawns=[], scene=0, bannerTimer=0, shake=0, hitStop=0, flash=0;
let floor, chamber, nearby, descent, pincer=null, pulse=null, nextPulse=0, pulseIndex=0;
const camera={x:0,y:0};
const keys=new Set(), pointer={x:560,y:315,down:false,id:null}, stick={x:0,y:0,id:null}, actions=new Set();
const controlPointers=new Map(), touchCasts=new Map();
let touchAim=null, weaponAim=null;
let selected=[], previousRelicOffer=[], modalChoices=[], previousFocus, lastAction="";
const scrollLockKeys=["Space","ArrowLeft","ArrowRight","ArrowUp","ArrowDown"];
const RUN_SAVE_KEY="ashwake-expedition-v1", RUN_SAVE_INTERVAL=5;
let hasStoredRun=Boolean(readRunStorage()), lastRunSave=0;

function readRunStorage(){try{return localStorage.getItem(RUN_SAVE_KEY)}catch{return null}}
function clearRunStorage(){
  hasStoredRun=false;
  try{localStorage.removeItem(RUN_SAVE_KEY)}catch{}
}
function encodeExpedition(snapshot){
  // Enemies, rooms and casts are shared by several systems. Keep their identity through a reload.
  const records=[], seen=new Map(), relicIds=new Map(relics.map(relic=>[relic,relic.id]));
  const encode=value=>{
    if(typeof value==="number"&&!Number.isFinite(value))return [String(value)];
    if(value==null||typeof value!=="object")return value;
    if(seen.has(value))return [seen.get(value)];
    const id=records.length;
    seen.set(value,id);records.push(null);
    if(relicIds.has(value))records[id]=["relic",relicIds.get(value)];
    else if(Array.isArray(value))records[id]=["array",value.map(encode)];
    else if(value instanceof Set)records[id]=["set",[...value].map(encode)];
    else if(value instanceof Map)records[id]=["map",[...value].map(([key,item])=>[encode(key),encode(item)])];
    else if(value instanceof Uint8Array||value instanceof Int8Array)records[id]=[value instanceof Uint8Array?"uint8":"int8",Array.from(value)];
    else records[id]=["object",Object.entries(value).filter(([,item])=>item!==undefined).map(([key,item])=>[key,encode(item)])];
    return [id];
  };
  const root=encode(snapshot);
  return JSON.stringify({version:1,root,records});
}
function decodeExpedition(raw){
  const {version,root,records}=JSON.parse(raw);
  if(version!==1||!Array.isArray(records))throw Error("Unsupported expedition save");
  const relicById=new Map(relics.map(relic=>[relic.id,relic]));
  const objects=records.map(([kind,data])=>{
    switch(kind){
      case "relic":if(relicById.has(data))return relicById.get(data);break;
      case "array":return [];
      case "set":return new Set();
      case "map":return new Map();
      case "uint8":return Uint8Array.from(data);
      case "int8":return Int8Array.from(data);
      case "object":return {};
    }
    throw Error("Invalid expedition save entry");
  });
  const decode=value=>{
    if(!Array.isArray(value))return value;
    const [ref]=value;
    if(typeof ref==="string")return Number(ref);
    if(!Object.hasOwn(objects,ref))throw Error("Missing expedition reference");
    return objects[ref];
  };
  records.forEach(([kind,data],id)=>{
    const target=objects[id];
    if(kind==="array")for(const value of data)target.push(decode(value));
    if(kind==="set")for(const value of data)target.add(decode(value));
    if(kind==="map")for(const [key,value] of data)target.set(decode(key),decode(value));
    if(kind==="object")for(const [key,value] of data){
      Object.defineProperty(target,key,{value:decode(value),enumerable:true,writable:true,configurable:true});
    }
  });
  return decode(root);
}
function saveExpedition(){
  if(!floor||!player||player.hp<=0||state==="home"||state==="end")return;
  lastRunSave=elapsed;
  // Rendering caches depend on the current device and can be regenerated.
  const {sceneryImage,sceneryScale,field,...map}=floor;
  try{
    localStorage.setItem(RUN_SAVE_KEY,encodeExpedition({
      stage,route,kills,cleared,elapsed,scene,player,floor:map,chamber,descent,pulse,nextPulse,pulseIndex,acquired,previousRelicOffer,
      foes,shots,spawns,orbs,weaponBolts,weaponFields,hitStop
    }));
    hasStoredRun=true;
  }catch{}
}
function restoreExpedition(){
  const raw=readRunStorage();
  if(!raw)return false;
  let run;
  try{
    run=decodeExpedition(raw);
    if(!rooms[run.stage]||!Object.hasOwn(routes,run.route)||run.player?.hp<=0||!Number.isFinite(run.player?.hp)||
      run.floor?.cells?.length!==MAZE_COLS*MAZE_ROWS||!Array.isArray(run.floor.nodes)||!Array.isArray(run.foes))throw Error("Invalid expedition");
  }catch{clearRunStorage();return false}
  ({stage,route,kills,cleared,elapsed,scene,player,floor,chamber,descent,pulse,nextPulse,pulseIndex,acquired,previousRelicOffer,
    foes,shots,spawns,orbs,weaponBolts,weaponFields,hitStop}=run);
  // Older saves kept blocked trench tiles in the room grid. Preserve
  // the room ID and restore its floor without touching any door seals.
  for(const n of floor.nodes)if(n.form==="rift"){
    for(let y=n.top;y<n.bottom;y++){
      const k=tileIndex(n.tx+3*n.flip,y);
      if(floor.features[k]!==2)continue;
      floor.features[k]=0;floor.cells[k]=2;floor.owners[k]=n.number;
      floor.viewTile=-1;
    }
  }
  player.ultRefund=acquired.reduce((total,relic)=>total+(BELL_RELIC_REFUND[relic.id]??0),0);
  for(const e of foes)if(isFinalBossSentinel(e.id,e.homeRoom)){
    e.damage=beasts.sentinel.damage;
    if(e.tell>0&&e.pattern==="sentinel"&&e.full>0&&e.full!==FINAL_SENTINEL_WARNING){
      e.tell=e.tell/e.full*FINAL_SENTINEL_WARNING;
      e.full=FINAL_SENTINEL_WARNING;
    }
  }
  lastRunSave=elapsed;
  pincer=null;
  lastAction="";last=mobileTime=nextMobileDraw=hudTime=0;
  resetInput();player.moveVX=player.moveVY=0;player.moving=false;
  debris=[];fx=[];floats=[];weaponTraces=[];bannerTimer=shake=flash=0;$("banner").classList.remove("show");
  floor.field=null;invalidateScenery();requestArt(arenas[stage],"high");warmCombatAudio(stage);
  $("home").hidden=true;$("game").hidden=false;state="pause";
  nearby=nearInteraction();resize(false);loadSprites(true);drawHud();draw();showPauseMenu();
  return true;
}

function syncTouchViewport(){
  const app=$("app"), viewport=window.visualViewport;
  const rotated=innerWidth<innerHeight;
  if(rotated!==touchRotated){
    touchRotated=rotated;app.classList.toggle("touch-rotated",rotated);resetInput();
  }
  const width=viewport?.width||innerWidth,height=viewport?.height||innerHeight;
  app.classList.toggle("touch-short",(rotated?width:height)<320);
  app.style.setProperty("--screen-width",`${width}px`);
  app.style.setProperty("--screen-height",`${height}px`);
  app.style.setProperty("--screen-left",`${viewport?.offsetLeft??0}px`);
  app.style.setProperty("--screen-top",`${viewport?.offsetTop??0}px`);
}
function resize(paint=true){
  if(touchUI)syncTouchViewport();
  const box=canvas.getBoundingClientRect();
  const width=touchRotated?box.height:box.width, height=touchRotated?box.width:box.height;
  if(!width||!height)return;
  const ratio=width/height;
  if(touchUI){
    W=clamp(Math.round(575*ratio),480,1440);H=Math.round(W/ratio);
  }else{
    H=ratio<1?820:630;W=clamp(Math.round(H*ratio),480,1350);
  }
  const budget=slowMobile?320000:densePhone?1120000:850000;
  const limit=touchUI?Math.min(slowMobile?1:densePhone?1.9:1.6,Math.sqrt(budget/(width*height))):2;
  dpr=Math.min(limit,devicePixelRatio||1);
  const pixelsWide=Math.max(1,Math.floor(width*dpr)), pixelsHigh=Math.max(1,Math.floor(height*dpr));
  if(canvas.width!==pixelsWide)canvas.width=pixelsWide;
  if(canvas.height!==pixelsHigh)canvas.height=pixelsHigh;
  scale=Math.min(width/W,height/H);ox=(width-W*scale)*.5;oy=(height-H*scale)*.5;
  if(player&&state!=="home"){
    followCamera();
    loadSprites();
    if(paint)draw();
  }
}
function followCamera(dt=0){
  const blend=dt?1-Math.exp(-dt*10):1;
  camera.x+=(clamp(player.x-W/2,0,WORLD_W-W)-camera.x)*blend;
  camera.y+=(clamp(player.y-H*(touchUI ? .47 : .52),0,WORLD_H-H)-camera.y)*blend;
}
function makePlayer(){
  return {x:W/2,y:H*.71,r:15,hp:115,maxHp:115,ash:0,power:1,reach:1,haste:1,finisherPower:1,burn:0,linkEase:0,perfectPower:0,perfectAsh:0,
    moveVX:0,moveVY:0,
    skillPower:1,orbReach:1,orbSpeed:1,orbSpread:1,orbRepeat:0,orbCenterPower:1,orbSidePower:1,orbPierces:0,orbPairs:1,orbSplash:0,orbSlow:0,
    dashRate:1,dashSpeed:1,dashStrike:0,dashEdge:0,dodgeHeal:0,dodgeHealCd:0,dodgeRefund:0,skillRate:1,ashRate:1,dust:0,dustUsed:0,
    ultPower:1,ultBossPower:1,ultReach:1,ultHeal:0,ultInv:0,ultRefund:0,leech:0,leechUsed:0,roomHeal:0,hurtInv:0,armor:1,revives:0,speed:255,a:-PI/2,
    attack:0,attackTotal:0,pending:null,buffer:null,edge:0,edgeCd:0,edgeSerial:0,dashCd:0,dashMinCd:0,skill:0,dash:0,dashA:0,inv:0,combo:0,comboT:0,step:0,moving:0,dashHits:new Set(),weapons:[],weaponSlot:0,weaponCd:0,weaponCdTotal:1,parry:0,parryAngle:0,weaponInput:0};
}
function enemyHealth(id,level,path,elite=false){
  const def=beasts[id];
  if(def.boss)return def.hp;
  const scale=mobHealthScale(level,path)*(elite?ELITE_HEALTH:1);
  return Math.round(def.hp*scale);
}
function mobHealthScale(level,path){
  return FLOOR_MOB_HEALTH[level]*(level>0?(routes[path].enemyHealth??1):1);
}
function isFinalBossSentinel(id,room){
  return id==="sentinel"&&stage===rooms.length-1&&room===floor.nodes[1];
}
function spawn(id,x,y,elite=false,homeRoom=chamber){
  const def=beasts[id], hp=enemyHealth(id,stage,route,elite);
  const damage=def.damage*(def.boss||isFinalBossSentinel(id,homeRoom)?1:(routes[route].enemyDamage??1));
  const e={id,x,y,r:def.r,color:def.color,hp,maxHp:hp,damage,elite,homeRoom,boss:!!def.boss,cd:between(.34,1.05),tell:0,full:1,flash:0,stun:0,kx:0,ky:0,face:1,phase:1,cycle:0,seed:between(0,TAU),burn:0,burnTick:0};
  if(def.anchored)e.anchored=true;
  foes.push(e);save.unlocked[id]=true;
  fx.push({type:"ring",x,y,r:def.r*1.6,life:.55,max:.55,color:def.color});
}
function buildFloor(level=stage,path=route){
  const def=rooms[level], boss=def.length===2, deckSource=boss?rooms[level-1]:def;
  const deck=[deckSource[1+Math.floor(Math.random()*(deckSource.length-1))],...reinforcements[level]].join(" ").split(" ");
  const map=mazeLayout(boss);
  const details=["entry","gate","valve","coil","ring"];
  if(Math.random()<.5)[details[2],details[3]]=[details[3],details[2]];
  const bossCount=boss?1:0, roomCount=map.nodes.length-bossCount;
  const mobCount=FLOOR_ENEMY_TOTALS[level]-bossCount;
  const perRoom=Math.floor(mobCount/roomCount), remainder=mobCount%roomCount;
  const combatRooms=map.nodes.filter(node=>!boss||node.number!==1);
  if(path==="elite"){
    const hasElite=node=>Number(Boolean(ELITE_ROOMS[details[node.number]]));
    combatRooms.sort((a,b)=>hasElite(a)-hasElite(b));
  }
  const extraSlots=combatRooms.slice(0,remainder);
  let offset=Math.floor(Math.random()*deck.length);
  for(const node of map.nodes){
    const kind=details[node.number];
    const bossRoom=kind==="gate"&&boss;
    const count=perRoom+Number(extraSlots.includes(node));
    const codes=bossRoom?[def[1]]:Array.from({length:count},()=>deck[offset++%deck.length]);
    if(!bossRoom){
      if(!codes.some(code=>code==="h"||code==="b"))codes[0]="h";
      if(level>0&&!codes.some(code=>code==="a"||code==="o"))codes[count-1]=level>=4?"o":"a";
    }
    const cache=kind==="coil"||(level>=3&&kind==="valve");
    Object.assign(node,{kind,cache,lineup:codes.join(" "),visited:false,done:false,claimed:false,pending:0});
  }
  const gate=map.nodes[1];
  map.loot=[];map.armories=[];
  map.tribute=null;map.elitesDefeated=0;
  map.merchant=rollMerchant(map);
  map.pedestal={x:gate.x,y:gate.y+70};
  const options=level===6?["standard"]:Object.keys(routes);
  map.arches=options.map((path,i)=>({path,x:gate.x+(i-(options.length-1)/2)*126,y:gate.top*TILE+48}));
  return map;
}
function entrySupply(path){
  const rules=routes[path];
  return {hp:rules.heal+player.roomHeal,ash:rules.entryAsh??0};
}
const arrivalFloors=new WeakSet();
function enter(name){
  route=name;
  const arena=arenas[stage];
  if(touchUI)for(const name of arenas)if(name!==arena)delete art[name];
  requestArt(arena,"high");
  if(stage>0){
    const supply=entrySupply(name);
    player.hp=Math.min(player.maxHp,player.hp+supply.hp);
    player.ash=Math.min(100,player.ash+supply.ash);
  }
  floor=buildFloor();arrivalFloors.add(floor);invalidateScenery();
  chamber=null;nearby=null;pincer=null;
  state="fight";scene=0;closeModal();resetInput();
  foes=[];shots=[];orbs=[];spawns=[];debris=[];fx=[];floats=[];weaponBolts=[];weaponFields=[];weaponTraces=[];flash=0;shake=0;hitStop=0;
  const origin=floor.nodes[0];
  Object.assign(player,{x:origin.x,y:origin.y+116,a:-PI/2,attack:0,attackTotal:0,pending:null,buffer:null,edge:0,skill:0,dash:0,dashCd:0,dashMinCd:0,inv:.8,combo:0,comboT:0,parry:0,weaponInput:0,leechUsed:0,dustUsed:0});
  player.moveVX=player.moveVY=0;
  followCamera();discover();drawHud();
  warmCombatAudio(stage);
}
function chamberName(node){
  if(!node)return "迷宫甬道";
  if(node.kind==="gate"&&rooms[stage].length===2)return beasts[mobCode[rooms[stage][1]]].name;
  return chambers[node.kind].name;
}
function queueEnemy(node,id,x,y,delay,elite=false){
  const radius=beasts[id].r;
  if(!standOn(floor,x,y,radius)){
    const field=mapDistances(floor,tileAt(node.x,node.y));
    const alternatives=[];
    for(let cy=node.top+1;cy<node.bottom-1;cy++)for(let cx=node.left+1;cx<node.right-1;cx++){
      const k=tileIndex(cx,cy), px=(cx+.5)*TILE,py=(cy+.5)*TILE;
      if(floor.owners[k]===node.number&&field[k]>=0&&standOn(floor,px,py,radius))alternatives.push({x:px,y:py,d:Math.hypot(px-x,py-y)});
    }
    const next=alternatives.sort((a,b)=>a.d-b.d).find(point=>spawns.every(spawn=>dist(point,spawn)>35))??node;
    x=next.x;y=next.y;
  }
  node.pending++;
  spawns.push({node,id,x,y,at:scene+delay,elite});
}
function scheduleRoom(node){
  const enemies=node.lineup.split(" ").map(code=>mobCode[code]);
  if(enemies.length===1){queueEnemy(node,enemies[0],node.x,node.y,.58);return}
  const champion=route==="elite"?ELITE_ROOMS[node.kind]:null, championIndex=enemies.length;
  if(champion)enemies.push(champion);
  const spin=between(-.24,.24), flip=Math.random()<.5?-1:1;
  const spread=clamp(enemies.length*14+76,145,205);
  enemies.forEach((id,i)=>{
    const a=-PI/2+spin+flip*TAU*i/enemies.length;
    queueEnemy(node,id,node.x+Math.cos(a)*spread,node.y+Math.sin(a)*spread*.78,.35+(i%3)*.15,i===championIndex);
  });
}
function discover(){
  const tx=Math.floor(player.x/TILE),ty=Math.floor(player.y/TILE), k=tileIndex(tx,ty);
  const node=floor.nodes[floor.owners[k]]??null, bossDoor=floor.bossDoor;
  const enteringBossRoom=bossDoor&&node===floor.nodes[1]&&!node.visited;
  if(enteringBossRoom){
    const inside=(player[bossDoor.axis]-bossDoor.boundary)*bossDoor.inward;
    if(inside<=player.r)return;
    bossDoor.locked=true;floor.viewTile=-1;shake=Math.max(shake,5);sfx("seal");
  }
  if(k!==floor.viewTile){
    floor.viewTile=k;floor.field=null;
    for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
      const x=tx+dx,y=ty+dy;
      if(x<0||y<0||x>=MAZE_COLS||y>=MAZE_ROWS||dx*dx+dy*dy>18)continue;
      const at=tileIndex(x,y);
      if(!floor.cells[at]||floor.seen[at])continue;
      if(floor.seals[at]&&dx*dx+dy*dy<=4||floorSight(floor,player,{x:(x+.5)*TILE,y:(y+.5)*TILE}))floor.seen[at]=1;
    }
  }
  if(node===chamber)return;
  chamber=node;pulse=null;nextPulse=scene+2.4;pulseIndex=0;
  if(node&&!node.visited){
    node.visited=true;scheduleRoom(node);
    const note=enteringBossRoom?"房门已封闭 · 肃清房间后开启":node.kind==="entry"?roomMood[stage]:roomForms[node.form].name+" · "+chambers[node.kind].note;
    announce(chamberName(node),note+(floor.merchant?.node===node?" · 收钟人在此，肃清后可交易":""),1.65);
  }
}
function loadSprites(retry=false){
  // The lightweight atlas covers native sprite size on ordinary phone viewports.
  const preview=art.openingSprites;
  if(touchUI&&scale*dpr<=.94&&preview?.complete&&preview.naturalWidth)return;
  const failed=art.sprites?.complete&&!art.sprites.naturalWidth;
  if(!failed||retry)requestArt("sprites","high",Boolean(failed));
}
function begin(){
  $("startLabel").textContent="开始远征";$("start").setAttribute("aria-busy","false");
  wakeAudio(); $("home").hidden=true;$("game").hidden=false;
  slowMobile=false;terrainReduced=false;cadenceFrames=lateFrames=mobileTime=nextMobileDraw=last=0;
  resize(false);
  loadSprites(true);
  stage=0;kills=0;cleared=0;elapsed=0;descent=null;acquired=[];previousRelicOffer=[];lastAction="";player=makePlayer();enter("standard");
  saveExpedition();
  if(touchUI)draw();
  $("pause").focus({preventScroll:true});$("pause").blur();
}
function home(){
  state="home";resetInput();closeModal();$("game").hidden=true;$("home").hidden=false;
  if(touchUI){
    canvas.width=canvas.height=scenery.width=scenery.height=1;
    if(floor){floor.sceneryImage=null;invalidateScenery()}
    for(const arena of arenas)delete art[arena];
  }
  $("startLabel").textContent=hasStoredRun?"继续远征":"开始远征";
  updateBest();$("start").focus();
}
function announce(title, note, time){
  const el=$("banner");el.replaceChildren(document.createTextNode(title));
  if(note){const small=document.createElement("small");small.textContent=note;el.append(small)}
  bannerTimer=time;el.classList.add("show");
}

function ash(n){
  const total=player.ash+n*player.ashRate*(routes[route].ashGain??1);
  player.ash=clamp(Math.round(total*1e6)/1e6,0,100);
}
function sparks(x,y,color,count=12,speed=165,a=null){
  if(touchUI){
    count=Math.min(Math.ceil(count*(slowMobile?.32:.55)),(slowMobile?64:128)-debris.length);
  }
  for(let i=0;i<count;i++){
    const direction=a===null?between(0,TAU):a+between(-.8,.8), v=between(35,speed), life=between(.16,.51);
    debris.push({x,y,vx:Math.cos(direction)*v,vy:Math.sin(direction)*v,color,r:between(1,3),life,max:life});
  }
}
function label(x,y,text,color){floats.push({x,y,text,color,life:.65,max:.65})}
function ring(x,y,r,color,life=.48){fx.push({type:"ring",x,y,r,color,life,max:life})}
function ignite(e){
  if(!player.burn||e.hp<=0)return false;
  if(e.burn<=0)e.burnTick=CINDER.interval;
  e.burn=CINDER.ticks;
  e.burnDamage=CINDER.damage*player.burn;
  return true;
}
function rewardBossDamage(e,previousHp){
  const p=player;
  const step=hp=>Math.min(4,Math.floor((e.maxHp-hp)*5/e.maxHp));
  const crossed=step(e.hp)-step(previousHp);
  if(!crossed)return;
  if(p.leech)p.hp=Math.min(p.maxHp,p.hp+LEECH_BOSS_HEAL*p.leech*crossed);
  if(p.dust)ash(DUST.boss*p.dust*crossed);
}
function hurt(e, raw, a, force=1, silent=false, charge=true, killCharge=true){
  if(e.hp<=0)return;
  const p=player, previousHp=e.hp;
  const h=Math.round(raw*(player.fury&&player.hp<player.maxHp*.4?1.55:1));
  e.hp-=h;e.flash=.12;
  if(e.boss&&(p.leech||p.dust))rewardBossDamage(e,previousHp);
  if(!silent){
    if(!e.boss){
      if(!e.anchored){e.kx=Math.cos(a)*145*force;e.ky=Math.sin(a)*145*force}
      if(e.tell<=0)e.stun=.085;
    }
    label(e.x,e.y-e.r-12,h,e.boss?"#ffce9c":"#fff0cf");sparks(e.x,e.y-11,e.color,8,180,a);
    if(charge)ash(e.boss?BASE_ASH.bossHit:BASE_ASH.hit);
  }
  if(e.hp<=0){
    playDeathSound(e);
    dropWeapon(e);
    kills++;
    if(killCharge){
      const extra=e.boss?0:Math.max(0,Math.min(DUST.kill*p.dust,DUST.limit*p.dust-p.dustUsed));
      p.dustUsed+=extra;
      ash(BASE_ASH.kill+extra);
    }
    if(!e.boss&&p.leech){
      const healing=Math.min(LEECH_KILL_HEAL*p.leech,LEECH_LIMIT*p.leech-p.leechUsed,p.maxHp-p.hp);
      if(healing>0){
        p.hp+=healing;p.leechUsed+=healing;
        label(p.x,p.y-52,"+"+healing,"#b3e69b");
      }
    }
    if(e.elite&&route==="elite"&&++floor.elitesDefeated===ELITE_COUNT){
      floor.tribute={x:e.x,y:e.y,choices:null};
      label(e.x,e.y-48,"赤咒馈赠可领取",routes.elite.color);
    }
    ring(e.x,e.y,e.r*2.2,e.color,.35);sparks(e.x,e.y-12,e.color,e.boss?58:20,240);
  }
}
function damage(n,source){
  const p=player;
  if(p.dash>0){
    if(!p.perfect){
      p.perfect=true;ash(BASE_ASH.perfectDodge);
      if(p.dodgeHeal&&p.dodgeHealCd===0&&p.hp<p.maxHp){p.hp=Math.min(p.maxHp,p.hp+p.dodgeHeal);p.dodgeHealCd=DASH_MIRROR.interval}
      p.dashCd=Math.max(p.dashMinCd,p.dashCd-p.dodgeRefund);
      label(p.x,p.y-36,"完美闪步","#91efe8");ring(p.x,p.y,73,"#91efe8");tone(620,950,.28,.14);
    }
    return;
  }
  if(p.inv>0||p.hp<=0)return;
  if(p.parry>0&&source&&Math.abs(turn(angle(p,source)-p.parryAngle))<=SHIELD_GUARD.angle){
    p.parry=0;p.inv=.28;
    heroCue("block",p.parryAngle);
    const cast=makeWeaponCast(weaponBook.shield,false,false,makeImpact("shieldCounter"));
    weaponStrike(p,p.parryAngle,{shape:"arc",reach:153,arc:SHIELD_GUARD.angle,falloff:SHIELD_GUARD.falloff,stagger:.24},SHIELD_GUARD.counter,cast);
    label(p.x,p.y-48,"格挡反震",cast.color);
    if(!cast.hits.size)playCombatCue("shieldCounter");
    return;
  }
  const hit=Math.ceil(n*p.armor);
  p.hp=Math.max(0,p.hp-hit);p.inv=.72+p.hurtInv;
  heroCue("hurt");
  if(p.hp===0&&p.revives>0){
    p.revives--;p.hp=p.maxHp*REVIVE_HP_PERCENT/100;p.inv=Math.max(p.inv,1.05);
    flash=.23;shake=8;hitStop=.06;
    ring(p.x,p.y,98,"#fcd595",.65);sparks(p.x,p.y-12,"#ffe0a6",28,260);
    label(p.x,p.y-46,"复活 · "+p.hp,"#ffe0a6");
    announce("无声庇佑",`恢复至 ${p.hp} 点生命 · 剩余复活 ${p.revives} 次`,1.6);
    sfx("choose");return;
  }
  flash=.46;shake=13;hitStop=.045;sfx("hurt");
  sparks(p.x,p.y-10,"#ff6750",24,230);label(p.x,p.y-24,"−"+hit,"#ff897d");
  if(source){const a=angle(source,p);walkBody(floor,p,Math.cos(a)*29,Math.sin(a)*29)}
}

function aimTarget(max,forward=false){
  let nearest=null, best=Infinity;
  for(const e of foes){
    const d=dist(e,player), offset=Math.abs(turn(angle(player,e)-player.a));
    if(e.hp<=0||d>max+e.r||!floorSight(floor,player,e))continue;
    const score=d+(forward?offset*28:0);
    if(score<best){best=score;nearest=e}
  }
  return nearest;
}
function aim(mouse,max,forward){
  const target=mouse?{x:pointer.x+camera.x,y:pointer.y+camera.y}:aimTarget(max,forward);
  return target?angle(player,target):player.a;
}
function linkOpen(p){
  if(p.buffer||p.comboT<=0||p.attackTotal<=0||p.dash>0||p.parry>0)return false;
  const margin=.10+p.linkEase;
  const lead=Math.min(margin,p.attackTotal*.30);
  const grace=Math.min(margin,Math.max(.045,p.attackTotal*.24));
  return p.attack<=lead&&p.comboT>=(p.comboSpan??.68)-p.attackTotal-grace;
}
function queueBasicAttack(mouse){
  const p=player;
  if(!p.buffer&&p.dash<=0)p.buffer={mouse,perfect:linkOpen(p)};
}
function perfectAttackScale(p,heavy){return (heavy?1.22:1.14)+p.perfectPower}
function slash(mouse,perfect=false){
  const p=player;
  p.combo=p.comboT>0?(p.combo+1)%3:0;
  p.comboSpan=p.comboT=.68;
  if(activeWeapon()){weaponAttack(mouse,perfect);return}
  const move=swordMoves[p.combo];
  p.a=aim(mouse,move.r*p.reach+30,p.moving);
  p.attackTotal=move.total*p.haste;p.attack=p.attackTotal;
  p.pending={move,a:p.a,perfect,at:p.attack-move.wind*p.haste};
  if(perfect)tone(540,885,.15,.13,"triangle");
}
function dashEdgeReady(p){return p.edge>0&&p.edgeCd===0}
function triggerDashEdge(p){p.edge=0;p.edgeCd=DASH_EDGE.cooldown}
function resolveSlash({move,a,perfect}){
  const p=player, r=move.r*p.reach, heavy=move.key==="cleave", thrust=move.key==="thrust";
  walkBody(floor,p,Math.cos(a)*move.step,Math.sin(a)*move.step);
  fx.push({type:"slash",x:p.x,y:p.y-5,a,r,arc:move.arc,key:move.key,perfect,life:heavy?.31:.24,max:heavy?.31:.24});
  if(perfect)ring(p.x,p.y,41,"#f8d7a2",.24);
  let hits=0,burned=0;
  const edge=dashEdgeReady(p)?DASH_EDGE.damage*p.dashEdge:0;
  const impact=makeImpact("starter",p.combo,perfect);
  for(const e of foes){
    if(e.hp<=0||!floorSight(floor,p,e))continue;
    const d=dist(p,e), offset=turn(angle(p,e)-a);
    if(thrust){
      const along=d*Math.cos(offset), across=Math.abs(d*Math.sin(offset));
      if(along< -e.r*.5||along>r+e.r||across>move.width+e.r*.72)continue;
    }else if(d>r+e.r||Math.abs(offset)>move.arc+.12)continue;
    if(!hits&&edge)triggerDashEdge(p);
    const raw=move.power*p.power*(heavy?p.finisherPower:1)*(perfect?perfectAttackScale(p,heavy):1)+(hits<2?edge:0);
    hurt(e,raw,a,heavy?1.4:thrust?.74:1,false,hits<2);
    playImpact(impact,e);
    if(burned<CINDER.targets&&ignite(e))burned++;
    if(heavy&&perfect&&!e.boss&&e.hp>0){e.tell=0;e.stun=.21;e.cd=Math.max(e.cd,.37)}
    hits++;
  }
  if(hits){
    if(perfect){ash(1+p.perfectAsh);label(p.x,p.y-46,"完美接刃","#ffe2a4")}
    shake=heavy?8:thrust?5:3;hitStop=heavy?.043:thrust?.028:.017;
  }else tone(thrust?380:heavy?165:240,45,heavy?.16:.1,.11,"triangle");
}
function dashCooldown(p){return Math.max(DASH_MIN_COOLDOWN,DASH_COOLDOWN*p.dashRate)}
function dash(dx,dy){
  const p=player;if(p.dashCd>0||p.dash>0)return;
  p.dashA=dx||dy?Math.atan2(dy,dx):p.a;p.a=p.dashA;p.dash=.218;p.dashCd=dashCooldown(p);p.dashMinCd=DASH_MIN_COOLDOWN;p.perfect=false;p.dashHits.clear();sfx("dash");
  p.pending=null;p.buffer=null;p.attack=0;p.comboT=0;p.parry=0;
  heroCue("dodge");
  p.dashImpact=p.dashStrike?makeImpact("dashImpact"):null;
  if(p.dashEdge){p.edge=DASH_EDGE.time;p.edgeSerial++}
  ring(p.x,p.y,38,"#f9946b",.3);
}
function skill(dx,dy,direction=null){
  const p=player;
  if(p.skill>0)return;
  const a=direction??(p.dash>0?p.dashA:Math.hypot(dx,dy)>.12?Math.atan2(dy,dx):p.a);
  p.a=a;p.skill=EMBER_ORB.cooldown*p.skillRate;
  heroCue("throwAt",a);
  const cast={hits:new Map(),speed:EMBER_ORB.speed*p.orbSpeed,repeat:p.orbRepeat,splash:p.orbSplash,slow:p.orbSlow,impact:makeImpact("emberImpact",0,false,5)};
  const spread=EMBER_ORB.spread*p.orbSpread*Math.min(1,2/p.orbPairs);
  for(let i=0;i<=2*p.orbPairs;i++){
    const side=i%2?-(i+1)/2:i/2, direction=a+side*spread;
    const start=range(p.x,p.y,direction,12);
    const outer=Math.abs(side)>=2?EMBER_ORB.outerPower:1;
    const damage=EMBER_ORB.damage*p.skillPower*(side?p.orbSidePower:p.orbCenterPower)*outer;
    orbs.push({...start,a:direction,side,damage,left:EMBER_ORB.reach*p.orbReach,passes:side?1:1+p.orbPierces,hit:new Set(),cast});
  }
  sparks(p.x,p.y-8,"#ffc38b",13,147,a);sfx("orbs");
}
function moveOrb(orb,dt){
  const {cast,a}=orb, distance=Math.min(orb.left,cast.speed*dt);
  const cos=Math.cos(a), sin=Math.sin(a), contacts=[];
  let travel=distance;
  for(let d=0;d<=distance;d+=5){
    if(!standOn(floor,orb.x+cos*d,orb.y+sin*d,6)){travel=Math.max(0,d-5);break}
  }
  if(travel===distance&&!standOn(floor,orb.x+cos*distance,orb.y+sin*distance,6))travel=Math.max(0,distance-5);
  for(const e of foes){
    if(e.hp<=0||orb.hit.has(e))continue;
    const x=e.x-orb.x,y=e.y-orb.y,along=x*cos+y*sin,cross=x*sin-y*cos;
    const r=e.r+EMBER_ORB.radius;
    if(Math.abs(cross)>r)continue;
    const span=Math.sqrt(r*r-cross*cross), entry=along-span;
    if(entry<=travel&&along+span>=0&&floorSight(floor,orb,e))contacts.push({e,entry:Math.max(0,entry)});
  }
  contacts.sort((first,second)=>first.entry-second.entry);
  for(const {e,entry} of contacts){
    if(e.hp<=0)continue;
    const repeats=cast.hits.get(e)??0, pierceScale=EMBER_ORB.pierce**orb.hit.size;
    const splash=cast.splash&&cast.hits.size===0;
    const impact=range(orb.x,orb.y,a,entry);
    const multiplier=EMBER_ORB.repeat[Math.min(repeats,EMBER_ORB.repeat.length-1)]+(repeats?cast.repeat:0);
    hurt(e,orb.damage*multiplier*pierceScale+(splash?EMBER_SPLASH.impact*cast.splash:0),a,.28,false,repeats===0);
    playImpact(cast.impact,e,Math.abs(orb.side)*.07);
    cast.hits.set(e,repeats+1);orb.hit.add(e);
    if(cast.slow)e.slow=Math.max(e.slow??0,cast.slow);
    if(splash){
      const nearby=foes.filter(other=>other!==e&&other.hp>0&&dist(e,other)<=EMBER_SPLASH.reach+other.r&&floorSight(floor,e,other));
      nearby.sort((a,b)=>dist(e,a)-dist(e,b));
      for(const other of nearby.slice(0,EMBER_SPLASH.targets))hurt(other,EMBER_SPLASH.damage*cast.splash,a,0,true);
      if(nearby.length)playCombatCue("emberBurst",0,false,.37);
      ring(e.x,e.y,EMBER_SPLASH.reach,"#ff985e",.25);
    }
    ring(impact.x,impact.y,31,"#ffc48d",.23);
    if(orb.hit.size>=orb.passes){orb.left=0;return}
  }
  orb.x+=cos*travel;orb.y+=sin*travel;orb.left-=travel;
  if(travel<distance){orb.left=0;ring(orb.x,orb.y,19,"#eab181",.18)}
}
function ultimate(){
  const p=player;if(p.ash<100)return;
  p.inv=Math.max(p.inv,.75+p.ultInv);p.hp=Math.min(p.maxHp,p.hp+p.ultHeal);
  const reach=560*p.ultReach;
  const impact=makeImpact("bellImpact",0,false,1);
  p.ash=Math.min(100,p.ultRefund);
  heroCue("bell");
  playCombatCue("bellCast",0,false,.61);
  for(const e of foes)if(e.hp>0&&dist(p,e)<=reach&&floorSight(floor,p,e)){
    hurt(e,FLOOR_BELL_DAMAGE[stage]*(e.boss?p.ultBossPower:p.ultPower),angle(p,e),2.3,true,false,false);
    playImpact(impact,e);
    if(e.hp>0&&!e.boss)e.stun=.5;
  }
  shots=shots.filter(s=>dist(p,s)>reach||!floorSight(floor,p,s));fx.push({type:"nova",x:p.x,y:p.y,r:reach,life:.89,max:.89});
  sparks(p.x,p.y,"#ffd195",60,420);shake=17;hitStop=.09;
}

function fire(e,a,speed=300,life=3){
  const pos=range(e.x,e.y,a,e.r+5);
  shots.push({...pos,a,speed,life,r:e.boss?7:6,color:e.color,damage:e.damage});
}
function nextWardenAttack(e,distance=0){
  const planned=WARDEN_ATTACKS[e.cycle%WARDEN_ATTACKS.length], tuning=WARDEN_RUSH[e.phase-1];
  const ready=(e.rushReadyAt??0)<=scene;
  if(ready&&distance>=190&&distance<=tuning.trigger)return "rush";
  return planned==="rush"&&!ready?"fan":planned;
}
function slamRadius(e){
  if(e.id==="bell")return e.phase===2?192:164;
  return e.boss?(e.phase===2?178:145):101;
}
function bossAttackReach(e,pattern){
  if(e.id==="warden")return pattern==="rush"?WARDEN_RUSH[e.phase-1].trigger:pattern==="fan"?215:158;
  if(pattern==="rush")return BELL_RUSH[e.phase-1].trigger;
  if(pattern==="slam")return slamRadius(e);
  if(pattern==="fan")return 355;
  return BELL_SIGIL[e.phase-1].reach;
}
function nextBellAttack(e,distance){
  const planned=BELL_ATTACKS[e.cycle%BELL_ATTACKS.length];
  return distance<bossAttackReach(e,planned)?planned:"sigil";
}
function predictRunner(p,room,seconds,maxLead){
  const speed=Math.hypot(p.moveVX,p.moveVY);
  if(speed<24)return p;
  const travelTime=Math.min(seconds,maxLead/speed);
  const dx=p.x-room.x,dy=p.y-room.y,radius=Math.hypot(dx,dy);
  if(radius>=125){
    const tangent=(dx*p.moveVY-dy*p.moveVX)/radius;
    if(Math.abs(tangent)>=speed*.82){
      const radial=(dx*p.moveVX+dy*p.moveVY)/radius;
      const heading=Math.atan2(dy,dx)+clamp(tangent*travelTime/radius,-1.45,1.45);
      return range(room.x,room.y,heading,radius+radial*travelTime);
    }
  }
  return {x:p.x+p.moveVX*travelTime,y:p.y+p.moveVY*travelTime};
}
function updatePincer(){
  const p=player;
  if(!chamber||chamber.done||floor.bossDoor&&floor.nodes[1]===chamber){pincer=null;return}
  if(pincer?.room!==chamber)pincer={room:chamber,x:p.x,y:p.y,at:scene,sweep:0,curve:0,turns:0,planAt:0,guards:new Map()};
  const plan=pincer, elapsed=scene-plan.at;
  if(elapsed<.15)return;
  const dx=p.x-plan.x, dy=p.y-plan.y, heading=Math.atan2(dy,dx);
  const bend=plan.heading===undefined?0:turn(heading-plan.heading);
  Object.assign(plan,{x:p.x,y:p.y,at:scene,heading});

  if(Math.hypot(dx,dy)<105*elapsed||Math.abs(bend)>2){
    plan.heading=undefined;plan.sweep=plan.curve=plan.turns=0;
  }else if(Math.abs(bend)>.07){
    const sameTurn=bend*plan.curve>=0;
    plan.turns=sameTurn?plan.turns+1:1;
    plan.sweep=Math.min(1.5,(sameTurn?plan.sweep:0)+Math.abs(bend));
    plan.curve=clamp(bend/elapsed,-2.65,2.65);
  }else{
    plan.sweep=Math.max(0,plan.sweep-.12);
    if(!plan.sweep)plan.turns=0;
  }

  if(plan.sweep<.57||plan.turns<2){plan.active=false;plan.guards.clear();plan.planAt=0;return}
  if(scene<plan.planAt)return;
  plan.planAt=scene+.72;
  const pack=foes.filter(e=>e.homeRoom===chamber&&e.hp>0&&!e.boss&&!e.anchored&&dist(e,p)<540);
  plan.active=pack.length>=2;plan.guards.clear();
  if(!plan.active)return;

  const melee=pack.filter(e=>e.id==="hound"||e.id==="brute").sort((a,b)=>dist(a,p)-dist(b,p));
  if(melee.length>1)melee.shift(); // Keep the nearest melee enemy chasing.
  const positions=[];
  for(const lead of (pack.length>=5?[.82,1.28]:[.82])){
    let winner=null;
    for(const e of melee){
      if(plan.guards.has(e))continue;
      const target=pincerPoint(lead,e.r,point=>positions.every(other=>dist(other,point)>=62));
      if(!target)continue;
      const steps=dist(e,target)/beasts[e.id].speed;
      if(!winner||steps<winner.steps)winner={e,target,steps};
    }
    if(winner){
      const {e,target}=winner;
      plan.guards.set(e,{target,field:null});positions.push(target);
    }
  }
}
function pincerPoint(seconds,r,accept){
  const p=player, speed=Math.hypot(p.moveVX,p.moveVY);
  if(speed<60)return null;
  const heading=Math.atan2(p.moveVY,p.moveVX);
  for(const lead of [1,.76,.54]){
    const travel=Math.min(seconds*lead,315/speed), bend=clamp(pincer.curve*travel,-1.6,1.6);
    const stride=speed*travel*(Math.abs(bend)>.01?Math.sin(bend/2)/(bend/2):1);
    const point=range(p.x,p.y,heading+bend/2,stride);
    if(floor.owners[tileAt(point.x,point.y)]===pincer.room.number&&standOn(floor,point.x,point.y,r)&&accept(point))return point;
  }
  return null;
}
function pincerGuardStep(e,guard){
  const {target}=guard;
  const steps=Math.ceil(dist(e,target)/(TILE/4));
  let clear=true;
  for(let i=1;i<=steps;i++){
    const fraction=i/steps;
    if(!standOn(floor,e.x+(target.x-e.x)*fraction,e.y+(target.y-e.y)*fraction,e.r)){clear=false;break}
  }
  if(clear)return target;
  const room=pincer.room.number;
  const field=guard.field??(guard.field=mapDistances(floor,tileAt(target.x,target.y),
    (k,x,y)=>floor.owners[k]===room&&standOn(floor,(x+.5)*TILE,(y+.5)*TILE,e.r)));
  const x=Math.floor(e.x/TILE),y=Math.floor(e.y/TILE);
  let best=field[tileIndex(x,y)], next=null;
  for(const [dx,dy] of tileDirections){
    const nx=x+dx,ny=y+dy, mark=field[tileIndex(nx,ny)];
    if(mark<0||best>=0&&mark>=best)continue;
    next={x:(nx+.5)*TILE,y:(ny+.5)*TILE};best=mark;
  }
  return next;
}
function beginTell(e,p,bossAttack){
  const d=beasts[e.id], windup=e.boss?(e.phase===2?(e.id==="bell"?.75:.79):1):(routes[route].enemyWindup??1);
  e.attackA=angle(e,p);e.tx=p.x;e.ty=p.y;
  if(!e.boss)e.pattern=e.id;
  else if(e.id==="warden")e.pattern=bossAttack??nextWardenAttack(e);
  else e.pattern=bossAttack??nextBellAttack(e,dist(e,p));
  const rush=e.pattern==="rush"?(e.id==="warden"?WARDEN_RUSH:BELL_RUSH)[e.phase-1]:null;
  e.full=isFinalBossSentinel(e.id,e.homeRoom)?FINAL_SENTINEL_WARNING:(rush?.tell??d.tell*windup);e.tell=e.full;
  if(pincer?.active&&e.homeRoom===pincer.room&&!e.boss&&!e.anchored){
    const archer=e.id==="archer", eye=e.id==="eye";
    if(archer||eye||e.id==="hound"&&pincer.guards.has(e)){
      const lead=e.full+(archer?Math.min(dist(e,p),290)/(e.elite?340:280):0);
      const target=pincerPoint(lead,0,point=>(archer||eye||dist(e,point)<123)&&floorSight(floor,e,point));
      if(target){e.attackA=angle(e,target);e.tx=target.x;e.ty=target.y}
    }
  }
  if(rush&&!prepareBossRush(e,p,rush)){
    // No movement is possible. Never play a zero-length charge and its
    // recovery. Reposition first, or telegraph a normal close-range slam.
    if(dist(e,p)>=Math.min(slamRadius(e),bossAttackReach(e,"slam"))){
      e.pattern=null;e.full=e.tell=0;
      return false;
    }
    e.pattern="slam";e.attackA=angle(e,p);e.full=e.tell=d.tell*windup;
  }
  e.cycle++;
  if(e.pattern==="sigil"){
    e.marks=prepareBellSigils(e,p);
    // Keep the existing prediction lead and extend only the visible warning.
    e.full=e.tell=BELL_SIGIL[e.phase-1].warning??e.full;
  }
  if(e.anchored){
    const target=predictRunner(p,e.homeRoom??e,e.full,112);
    e.attackA=angle(e,target);
    tone(357,281,.23,.17,"triangle");
  }
  if(e.boss||e.id==="eye")sfx("tell");
  return true;
}
function traceBossRush(e,heading,reach){
  const steps=Math.ceil(reach/(TILE/8)), ux=Math.cos(heading),uy=Math.sin(heading);
  let distance=0;
  for(let i=1;i<=steps;i++){
    const travel=reach*i/steps, x=e.x+ux*travel,y=e.y+uy*travel;
    if(floor.nodes[floor.owners[tileAt(x,y)]]!==e.homeRoom||!standOn(floor,x,y,e.r))break;
    distance=travel;
  }
  return {ux,uy,distance};
}
function prepareBossRush(e,p,tuning){
  const distance=dist(e,p);
  const aimAt=predictRunner(p,e.homeRoom??e,e.full+Math.min(distance,tuning.reach)/tuning.speed,330);
  const direct=e.attackA;
  e.attackA=angle(e,aimAt);
  let path=traceBossRush(e,e.attackA,tuning.reach);
  if(e.attackA!==direct&&path.distance<Math.min(145,distance*.63)){
    const alternate=traceBossRush(e,direct,tuning.reach);
    if(alternate.distance>path.distance){e.attackA=direct;path=alternate}
  }
  if(path.distance<=0)return false;
  e.rush={tuning,...path,traveled:0,hit:false};
  if(tuning.cooldown)e.rushReadyAt=scene+tuning.cooldown;
  if(Math.abs(path.ux)>.15)e.face=path.ux>0?-1:1;
  return true;
}
function queueBossReinforcements(e){
  const node=e.homeRoom, p=player;
  if(!node)return;
  const projected=predictRunner(p,node,.82,210), heading=angle(node,projected);
  const tangent=(p.x-node.x)*p.moveVY-(p.y-node.y)*p.moveVX;
  const flankHeading=heading+(tangent<0?-1:1)*PI*.62;
  const field=mapDistances(floor,tileAt(p.x,p.y));
  const r=beasts.sentinel.r, spots=[];
  for(let y=node.top;y<node.bottom;y++)for(let x=node.left;x<node.right;x++){
    const k=tileIndex(x,y), px=(x+.5)*TILE,py=(y+.5)*TILE;
    if(floor.owners[k]!==node.number||field[k]<0||!standOn(floor,px,py,r))continue;
    const spot={x:px,y:py};
    if(dist(spot,p)>=102&&dist(spot,e)>=e.r+r+12&&dist(spot,node)>=190)spots.push(spot);
  }
  const anchors=[];
  for(const [direction,delay] of [[heading,.68],[flankHeading,1.08]]){
    const dx=Math.cos(direction),dy=Math.sin(direction);
    const edgeX=dx>0?node.right*TILE-node.x:node.x-node.left*TILE;
    const edgeY=dy>0?node.bottom*TILE-node.y:node.y-node.top*TILE;
    const extent=Math.min((edgeX-58)/Math.max(.01,Math.abs(dx)),(edgeY-58)/Math.max(.01,Math.abs(dy)));
    const desired=range(node.x,node.y,direction,extent);
    let anchor=null,best=Infinity;
    for(const spot of spots){
      if(anchors.some(other=>dist(other,spot)<260))continue;
      const score=dist(spot,desired);
      if(score<best){best=score;anchor=spot}
    }
    if(anchor){anchors.push(anchor);queueEnemy(node,"sentinel",anchor.x,anchor.y,delay)}
  }
  const flank=range(node.x,node.y,(anchors[0]?angle(node,anchors[0]):heading)+PI,132);
  queueEnemy(node,e.id==="bell"?"eye":"hound",flank.x,flank.y,.90);
}
function stepBossRush(e,dt){
  const rush=e.rush, {tuning,ux,uy}=rush, p=player;
  const travel=Math.min(rush.distance-rush.traveled,tuning.speed*dt);
  if(!rush.hit&&travel>0){
    const along=clamp((p.x-e.x)*ux+(p.y-e.y)*uy,0,travel);
    const contact={x:e.x+ux*along,y:e.y+uy*along};
    if(dist(contact,p)<e.r+p.r&&floorSight(floor,contact,p)){
      rush.hit=true;damage(tuning.damage,contact);
    }
  }
  e.x+=ux*travel;e.y+=uy*travel;rush.traveled+=travel;
  if(rush.traveled>=rush.distance){
    e.rush=null;e.cd=tuning.recovery;e.recoveringRush=true;shake=Math.max(shake,5);
    ring(e.x,e.y,e.r*1.62,e.color,.34);sparks(e.x,e.y,e.color,17,205,e.attackA);
  }
}
function strike(e){
  const p=player, distance=dist(e,p), facing=Math.abs(turn(angle(e,p)-e.attackA));
  const sight=floorSight(floor,e,p);
  switch(e.pattern){
    case "hound": {
      walkBody(floor,e,Math.cos(e.attackA)*93,Math.sin(e.attackA)*93);
      const reach=Math.abs(turn(angle(e,p)-e.attackA));
      if(sight&&((distance<123&&facing<.39)||dist(e,p)<29||(dist(e,p)<39&&reach<.8)))damage(e.damage,e);
      sparks(e.x,e.y,e.color,10,145);e.cd=between(1.0,1.28);break;
    }
    case "archer":
      [0,...(e.elite?[-.19,.19]:[])].forEach(n=>fire(e,e.attackA+n,e.elite?340:280));e.cd=between(1.45,2.1);break;
    case "eye":{
      const target={x:e.tx,y:e.ty};if(dist(target,p)<68&&floorSight(floor,target,p))damage(e.damage,target);
      ring(e.tx,e.ty,82,e.color);sparks(e.tx,e.ty,e.color,24,225);e.cd=between(1.55,2.05);break;
    }
    case "sentinel":{
      if(sight&&distance<=SENTINEL_SWEEP.reach&&facing<=SENTINEL_SWEEP.arc)damage(e.damage,e);
      fx.push({type:"sentinel-sweep",x:e.x,y:e.y,a:e.attackA,life:.24,max:.24,r:SENTINEL_SWEEP.reach});
      tone(202,109,.23,.25,"triangle");e.cd=SENTINEL_SWEEP.recovery;break;
    }
    case "brute":case "slam":{
      const r=slamRadius(e);if(sight&&distance<r)damage(e.damage,e);
      ring(e.x,e.y,r*1.09,e.color,.52);sparks(e.x,e.y,e.color,e.boss?37:22,260);shake=e.boss?8:4;e.cd=e.boss?.93:1.63;break;
    }
    case "fan": {
      const count=e.phase===2?19:e.id==="warden"?10:13;
      const speed=e.id==="bell"?(e.phase===2?300:255):(e.phase===2?252:222);
      for(let i=0;i<count;i++)fire(e,e.attackA+TAU*i/count,speed,4.2);
      if(e.phase===2)for(let i=-1;i<=1;i++)fire(e,e.attackA+.13*i,e.id==="bell"?450:390,2.3);
      ring(e.x,e.y,93,e.color,.45);e.cd=e.phase===2?.68:.97;break;
    }
    case "sigil": {
      for(const s of e.marks){if(dist(s,p)<s.r&&floorSight(floor,s,p))damage(e.damage,s);ring(s.x,s.y,s.r*1.12,e.color);sparks(s.x,s.y,e.color,16,210)}
      e.cd=BELL_SIGIL[e.phase-1].recovery;break;
    }
    case "rush":
      sfx(e.id==="bell"?"bell":"wardenRush");ring(e.x,e.y,e.r*1.48,"#ff9d71",.29);sparks(e.x,e.y,e.color,16,220,e.attackA+PI);break;
  }
}
function prepareBellSigils(e,p){
  const room=e.homeRoom;
  const inside=point=>floor.owners[tileAt(point.x,point.y)]===room?.number&&standOn(floor,point.x,point.y);
  let target=p;
  for(const lead of [1,.75,.5,.25]){
    const predicted=predictRunner(p,room??e,e.full*lead,170*lead);
    if(inside(predicted)&&floorSight(floor,p,predicted)){target=predicted;break}
  }
  const spots=[{x:target.x,y:target.y,r:BELL_SIGIL[e.phase-1].radius}];
  if(e.phase===2){
    const heading=dist(p,target)>8?angle(p,target):e.attackA;
    for(const offset of [0,-PI/2,PI/2]){
      const spot=range(target.x,target.y,heading+offset,136);
      if(inside(spot)&&floorSight(floor,target,spot))spots.push({...spot,r:76});
    }
  }
  return spots;
}
// Bosses are wider than one tile. A path between walkable tile centres
// can wedge them against a pillar. Navigate its body-clear corners instead.
const bossRoutes=new WeakMap();
function bossLaneClear(nav,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,r=nav.half;
  for(const c of nav.pillars){
    if(Math.max(a.x,b.x)<c.x-r||Math.min(a.x,b.x)>c.x+r||
       Math.max(a.y,b.y)<c.y-r||Math.min(a.y,b.y)>c.y+r)continue;
    // Segment vs. the square pillar expanded by the boss collision radius.
    if(Math.abs((c.x-a.x)*dy-(c.y-a.y)*dx)<=r*(Math.abs(dx)+Math.abs(dy)))return false;
  }
  return true;
}
function bossNavigation(room,radius){
  const cached=bossRoutes.get(room);
  if(cached?.radius===radius)return cached;
  const half=TILE/2+radius,points=[],pillars=[];
  const nav={radius,half,points,pillars};
  for(let row=room.top;row<room.bottom;row++)for(let col=room.left;col<room.right;col++){
    if(openTile(floor,col,row))continue;
    const x=(col+.5)*TILE,y=(row+.5)*TILE;
    pillars.push({x,y});
    for(const sx of [-1,1])for(const sy of [-1,1]){
      const p={x:x+sx*(half+2),y:y+sy*(half+2)};
      if(floor.owners[tileAt(p.x,p.y)]===room.number&&standOn(floor,p.x,p.y,radius))points.push(p);
    }
  }
  // Four pillars, at most sixteen corners. The sealed room is static.
  const costs=points.map(a=>points.map(b=>bossLaneClear(nav,a,b)?dist(a,b):Infinity));
  for(let k=0;k<points.length;k++)for(const row of costs)
    for(let j=0;j<points.length;j++)row[j]=Math.min(row[j],row[k]+costs[k][j]);
  nav.costs=costs;bossRoutes.set(room,nav);
  return nav;
}
function bossWaypoint(e,p){
  const room=e.homeRoom;
  if(room?.form!=="nave")return null;
  const nav=bossNavigation(room,e.r);
  if(bossLaneClear(nav,e,p))return null;
  // The player can hug a pillar more closely than either boss can.
  const goal={x:p.x,y:p.y};
  for(const c of nav.pillars){
    const dx=p.x-c.x,dy=p.y-c.y;
    if(Math.max(Math.abs(dx),Math.abs(dy))>nav.half+2)continue;
    if(Math.abs(dx)>Math.abs(dy))goal.x=c.x+Math.sign(dx)*(nav.half+2);
    else goal.y=c.y+Math.sign(dy)*(nav.half+2);
  }
  goal.x=clamp(goal.x,room.left*TILE+e.r+1,room.right*TILE-e.r-1);
  goal.y=clamp(goal.y,room.top*TILE+e.r+1,room.bottom*TILE-e.r-1);
  if(bossLaneClear(nav,e,goal))return goal;
  let best=Infinity,next=null;
  for(let j=0;j<nav.points.length;j++){
    const last=nav.points[j];
    if(!bossLaneClear(nav,last,goal))continue;
    const tail=dist(last,goal);
    for(let i=0;i<nav.points.length;i++){
      const first=nav.points[i],cost=nav.costs[i][j]+tail;
      if(cost>=best||!bossLaneClear(nav,e,first))continue;
      const start=dist(e,first);
      if(start>.5&&start+cost<best){best=start+cost;next=first}
    }
  }
  return next;
}
function stepEnemy(e,dt){
  const p=player,d=beasts[e.id], a=angle(e,p), distance=dist(e,p);
  // Opposite corners of the same locked arena can be over 690 units apart.
  if((e.boss||e.anchored)?chamber!==e.homeRoom:distance>690&&!e.rush){
    if(e.rush){e.cd=e.rush.tuning.recovery;e.rush=null}
    e.tell=0;return;
  }
  e.flash=Math.max(0,e.flash-dt);e.cd-=dt;e.stun-=dt;
  if(e.kx||e.ky){
    walkBody(floor,e,e.kx*dt,e.ky*dt);
    const decay=Math.pow(.003,dt);e.kx*=decay;e.ky*=decay;
  }
  if(e.burn>0){
    e.burnTick-=dt;
    if(e.burnTick<=0){e.burn--;hurt(e,e.burnDamage,a,0,true);e.burnTick+=CINDER.interval}
  }
  e.slow=Math.max(0,(e.slow||0)-dt);
  if(e.hp<=0)return;
  if(e.boss&&e.phase===1&&e.hp<e.maxHp*.5){
    e.phase=2;e.tell=0;e.rush=null;e.recoveringRush=false;e.cd=.5;ring(e.x,e.y,160,e.color,.8);sfx("bell");
    announce(e.id==="bell"?"永夜震鸣":"钟铜崩裂","第二阶段 · 两只钟影占据外圈",1.3);
    queueBossReinforcements(e);
  }
  if(e.tell>0){e.tell-=dt;if(e.tell<=0)strike(e);return}
  if(e.rush){stepBossRush(e,dt);return}
  if(e.recoveringRush){if(e.cd>0)return;e.recoveringRush=false}
  if(e.stun>0)return;
  const sight=floorSight(floor,e,p);
  if(Math.abs(Math.cos(a))>.15)e.face=Math.cos(a)>0?-1:1;
  if(e.anchored){
    if(sight&&e.cd<=0&&distance<SENTINEL_SWEEP.reach+22&&!foes.some(other=>other!==e&&other.hp>0&&other.homeRoom===e.homeRoom&&(other.boss||other.anchored)&&(other.tell>0||other.rush))){
      beginTell(e,p);
    }
    return;
  }
  const ranged=e.id==="archer"||e.id==="eye";
  const guard=pincer?.active?pincer.guards.get(e):null;
  const desired=e.id==="archer"?264:e.id==="eye"?203:e.boss?105:e.id==="brute"?85:83;
  const bossAttack=e.boss?(e.id==="warden"?nextWardenAttack(e,distance):nextBellAttack(e,distance)):null;
  const reach=bossAttack?bossAttackReach(e,bossAttack):ranged?460:desired+15;
  if(sight&&e.cd<=0&&distance<reach&&(!e.boss||!foes.some(other=>other.hp>0&&other.anchored&&other.homeRoom===e.homeRoom&&other.tell>0))){
    if(beginTell(e,p,bossAttack))return;
  }
  const intercept=guard?pincerGuardStep(e,guard):null;
  const moving=intercept?(dist(e,intercept)>10?1:0):!sight||distance>desired?1:ranged&&distance<desired-65?-.71:0;
  const speed=d.speed*(e.elite?ELITE_SPEED:1)*(e.phase===2?1.23:1)*(e.slow>0?(e.boss?.88:.7):1);
  const waypoint=e.boss&&moving?bossWaypoint(e,p):null;
  let direction=waypoint?angle(e,waypoint):intercept?angle(e,intercept):a;
  if(!sight&&!intercept&&!waypoint){
    const x=Math.floor(e.x/TILE),y=Math.floor(e.y/TILE);
    const field=floor.field??(floor.field=mapDistances(floor,tileAt(p.x,p.y)));
    let best=field[tileIndex(x,y)], step=null;
    for(const [dx,dy] of tileDirections){
      const nx=x+dx, ny=y+dy, mark=field[tileIndex(nx,ny)];
      if(mark>=0&&(best<0||mark<best)){best=mark;step={x:(nx+.5)*TILE,y:(ny+.5)*TILE}}
    }
    if(!step)return;
    direction=angle(e,step);
  }
  const stride=waypoint?Math.min(speed*dt,dist(e,waypoint)):speed*dt*moving*(intercept?1.15:1);
  walkBody(floor,e,Math.cos(direction)*stride,Math.sin(direction)*stride);
  for(const other of foes){
    if(other===e||other.hp<=0)continue;
    const dx=e.x-other.x,dy=e.y-other.y,gapSquared=dx*dx+dy*dy,limit=(e.r+other.r)*.88;
    if(gapSquared>0&&gapSquared<limit*limit){
      const gap=Math.sqrt(gapSquared), push=(limit-gap)*dt*9/gap;
      walkBody(floor,e,dx*push,dy*push);
    }
  }
  if(distance<e.r+p.r&&distance>0){const push=(e.r+p.r-distance)*dt*10;walkBody(floor,e,-Math.cos(a)*push,-Math.sin(a)*push)}
}

function markPulse(pattern){
  const left=chamber.left*TILE,top=chamber.top*TILE,w=(chamber.right-chamber.left)*TILE,h=(chamber.bottom-chamber.top)*TILE;
  const r=Math.min(w,h), center={x:chamber.x,y:chamber.y};
  if(pattern==="cross"){
    const width=56;
    return [{x:left,y:player.y-width/2,w,h:width},{x:player.x-width/2,y:top,w:width,h}];
  }
  if(pattern==="echo"){
    const enemy=foes.find(e=>e.homeRoom===chamber&&e.hp>0);
    return [{x:player.x,y:player.y,r:65},...(enemy?[{x:enemy.x,y:enemy.y,r:58}]:[])];
  }
  return [{...center,r:r*(pulseIndex%2?.23:.45),inner:pulseIndex%2?0:r*.31}];
}
function withinPulse(target,zone){
  if(zone.w)return target.x>=zone.x&&target.x<=zone.x+zone.w&&target.y>=zone.y&&target.y<=zone.y+zone.h;
  const distance=dist(target,zone);
  return distance<=zone.r&&distance>=(zone.inner??0);
}
function stepChamber(){
  if(!chamber||chamber.done)return;
  const pattern=chambers[chamber.kind].hazard;
  if(!pattern||!foes.some(e=>e.homeRoom===chamber&&e.hp>0)||(floor.safe&&!floor.hostile))return;
  if(pulse){
    if(scene<pulse.at)return;
    const {zones}=pulse;
    if(!floor.safe&&zones.some(zone=>withinPulse(player,zone)))damage(10);
    if(floor.hostile)for(const e of foes)if(floor.nodes[floor.owners[tileAt(e.x,e.y)]]===chamber&&zones.some(zone=>withinPulse(e,zone)))hurt(e,42,0,0,true);
    for(const z of zones){
      const x=z.w?z.x+z.w/2:z.x,y=z.h?z.y+z.h/2:z.y;
      sparks(x,y,floor.safe?"#9de5d4":"#ffa273",16,195);
      if(z.r)ring(x,y,z.r,floor.safe?"#9de5d4":"#ffa273",.33);
    }
    pulse=null;sfx("hit");
  }else if(scene>=nextPulse){
    pulseIndex++;pulse={zones:markPulse(pattern),at:scene+.85};
    nextPulse=scene+4.25;sfx("tell");
  }
}
function clearChamber(node){
  node.done=true;floor.cleared++;
  if(node.kind==="valve"){floor.safe=true;floor.viewTile=-1}
  if(node.kind==="coil")floor.hostile=true;
  if(chamber===node)pulse=null;
  const bossRoom=node.kind==="gate"&&rooms[stage].length===2;
  if(bossRoom){floor.bossDoor.locked=false;floor.viewTile=-1}
  sfx("clear",bossRoom?Math.max(0,bossDeathAudioUntil-(audio?.currentTime??0)):0);
  if(floor.cleared===floor.nodes.length){
    if(touchUI&&stage+1<arenas.length)requestArt(arenas[stage+1],"low");
    cleared=stage+1;
    const weaponReward=stage>0&&routes[route].weaponReward;
    if(weaponReward){
      const side=floor.armories.some(loot=>loot.x>floor.pedestal.x)?-1:1;
      addWeaponArmory({x:floor.pedestal.x+side*3*TILE,y:floor.pedestal.y},"钟鸣武库");
    }
    const next=stage===6?"走到北侧，敲响永夜钟":"走近烛台领取遗物，再从北侧门廊下行";
    const rewardNote=weaponReward?"钟鸣武库已开启 · 烛台旁可选武器":"";
    announce(stage===6?"钟主已倒下":"本层肃清",[bossRoom?"房门已开启":"",rewardNote,next].filter(Boolean).join(" · "),2.2);
  }else if(floor.cleared===floor.nodes.length-1){
    floor.viewTile=-1;announce("封印解除","现在可以沿走廊前往出口",1.8);
  }else if(chamber===node){
    const note=node.kind==="valve"?"陷阱失去伤害，青色密门已开启":node.kind==="coil"?"机关现在可以伤敌":"沿走廊继续探索";
    announce("已肃清 · "+chamberName(node),note+(node.cache?" · 房间中央有余火匣":""),1.35);
  }
}
function tick(dt){
  const p=player;elapsed+=dt;scene+=dt;
  if(bannerTimer>0){bannerTimer-=dt;if(bannerTimer<=0)$("banner").classList.remove("show")}
  for(const s of spawns)if(scene>=s.at){spawn(s.id,s.x,s.y,s.elite,s.node);s.node.pending--}
  spawns=spawns.filter(s=>scene<s.at);
  for(const k of ["attack","dashCd","dashMinCd","skill","inv","comboT","edge","edgeCd","weaponCd","parry","weaponInput","dodgeHealCd"])p[k]=Math.max(0,p[k]-dt);
  let dx=Number(keys.has("KeyD")||keys.has("ArrowRight"))-Number(keys.has("KeyA")||keys.has("ArrowLeft"))+stick.x;
  let dy=Number(keys.has("KeyS")||keys.has("ArrowDown"))-Number(keys.has("KeyW")||keys.has("ArrowUp"))+stick.y;
  const len=Math.hypot(dx,dy);if(len>1){dx/=len;dy/=len}
  if(actions.has("switch"))switchWeapon();
  if(actions.has("weapon")&&activeWeapon()){
    p.weaponInput=.24;weaponAim=touchCasts.get("weapon")??null;
  }
  if(actions.has("dash"))dash(dx,dy);
  if(p.weaponInput>0&&castWeapon(!weaponAim&&lastAction==="mouse",weaponAim))p.weaponInput=0;
  if(!p.weaponInput)weaponAim=null;
  if(actions.has("ult"))ultimate();
  if(actions.has("skill")){
    const touch=touchCasts.get("skill");
    const target=touch&&touch.angle===null?aimTarget(EMBER_ORB.reach*p.orbReach):null;
    skill(dx,dy,touch?.angle??(target?angle(p,target):null));
  }
  if(p.dash>0){
    p.moveVX=p.moveVY=0;
    p.dash=Math.max(0,p.dash-dt);
    const stride=785*p.dashSpeed*dt;
    walkBody(floor,p,Math.cos(p.dashA)*stride,Math.sin(p.dashA)*stride);
    fx.push({type:"ghost",x:p.x,y:p.y,a:p.a,id:p.weapons[p.weaponSlot],life:.22,max:.22});
    if(p.dashStrike)for(const e of foes){
      if(p.dashHits.size>=DASH_STRIKE.targets)break;
      if(e.hp<=0||p.dashHits.has(e)||dist(p,e)>=e.r+30||!floorSight(floor,p,e))continue;
      const damage=(e.boss?DASH_STRIKE.bossDamage:DASH_STRIKE.mobDamage)*p.dashStrike;
      p.dashHits.add(e);hurt(e,damage,p.dashA,.65);playImpact(p.dashImpact,e);
    }
  }else{
    const stride=p.speed*dt*(p.pending?.78:1);
    const x=p.x,y=p.y;
    walkBody(floor,p,dx*stride,dy*stride);p.moving=len>.08;
    p.moveVX=dt>0?(p.x-x)/dt:0;p.moveVY=dt>0?(p.y-y)/dt:0;
    if(p.pending&&p.attack<=p.pending.at){const swing=p.pending;p.pending=null;if(swing.weapon)resolveWeapon(swing);else resolveSlash(swing)}
    const attackHeld=controlPointers.has(skillButtons[0]);
    if(len>.08&&p.attack===0&&p.parry===0&&!pointer.down&&!attackHeld)p.a=Math.atan2(dy,dx);
    if(p.attack===0&&p.parry===0){
      if(p.buffer){const input=p.buffer;p.buffer=null;slash(input.mouse,input.perfect)}
      else if(keys.has("KeyJ")||pointer.down||attackHeld)slash(lastAction==="mouse"&&!attackHeld);
    }
  }
  p.step+=dt*(len>0?13:4);p.moving=len>.08;actions.clear();touchCasts.clear();
  stepHeroMotion(p,dt);
  discover();followCamera(dt);
  stepWeaponCombat(dt);
  for(const orb of orbs)moveOrb(orb,dt);
  orbs=orbs.filter(orb=>orb.left>0);
  updatePincer();
  for(const e of foes)if(e.hp>0)stepEnemy(e,dt);
  for(const s of shots){
    const end=range(s.x,s.y,s.a,s.speed*dt);
    if(!floorSight(floor,s,end)){s.life=0;continue}
    s.x=end.x;s.y=end.y;s.life-=dt;
    if(dist(s,p)<s.r+p.r){s.life=0;damage(s.damage,range(s.x,s.y,s.a+PI,24));sparks(s.x,s.y,s.color,7,92)}
  }
  stepChamber();
  foes=foes.filter(e=>e.hp>0);shots=shots.filter(s=>s.life>0);
  if(p.hp<=0){finish(false);return}
  for(const node of floor.nodes)if(node.visited&&!node.done&&!node.pending&&!foes.some(e=>e.homeRoom===node))clearChamber(node);
  nearby=nearInteraction();
  if(audio&&audio.currentTime>=nextTone){
    const note=[55,55,65.4,49,55,73.4,65.4,49][ambientStep++%8];
    tone(note,note,2.1,.14,"sine");tone(note*2,note*1.998,1.35,.05,"triangle",.14);nextTone=audio.currentTime+1.9;
  }
}

const spiritColors=["#db724c","#63adf5","#a9d578","#ffa458","#bfd9ff","#bc82fd","#f8695e"];
const motes=Array.from({length:48},()=>({x:Math.random(),y:Math.random(),speed:between(7,30),r:between(.6,2),a:between(.14,.52),phase:between(0,TAU)}));
const spriteSilhouettes=new Map([
  [beasts.hound.frame,[[-41,-8],[-35,-28],[-44,-45],[-30,-42],[-17,-32],[6,-36],[17,-48],[23,-58],[32,-44],[44,-34],[43,-25],[29,-19],[32,4],[21,5],[15,-12],[-12,-10],[-19,5],[-29,5],[-24,-13]]],
  [beasts.archer.frame,[[0,-73],[12,-66],[14,-52],[25,-44],[30,-54],[24,-70],[28,-76],[38,-56],[40,-32],[31,-16],[27,3],[1,7],[-8,-9],[-16,3],[-26,3],[-20,-46],[-11,-56],[-12,-66]]],
  [beasts.brute.frame,[[0,-72],[16,-63],[20,-53],[35,-49],[43,-30],[39,-11],[24,-9],[25,5],[8,5],[1,-10],[-9,5],[-26,5],[-24,-10],[-39,-10],[-45,-31],[-36,-49],[-20,-53],[-15,-65]]],
  [beasts.eye.frame,[[-37,-33],[-27,-45],[-33,-62],[-10,-52],[0,-58],[9,-52],[33,-62],[27,-45],[37,-33],[26,-19],[20,-12],[0,-6],[-20,-12],[-26,-19]]],
  [beasts.warden.frame,[[0,-79],[13,-69],[23,-75],[24,-55],[39,-50],[46,-32],[42,-12],[30,-13],[32,5],[13,5],[6,-14],[-5,-14],[-13,5],[-31,5],[-30,-13],[-42,-12],[-46,-32],[-39,-50],[-24,-55],[-23,-75],[-13,-69]]],
  [beasts.bell.frame,[[0,-85],[10,-69],[26,-80],[24,-58],[42,-51],[38,-38],[49,-20],[34,-18],[41,6],[12,5],[1,-7],[-10,6],[-42,5],[-33,-19],[-48,-21],[-38,-38],[-43,-51],[-24,-58],[-26,-80],[-10,-69]]]
]);
const scenery=document.createElement("canvas");

const glowSheet=document.createElement("canvas"), glowStamps=new Map();
const GLOW_SIZE=48, GLOW_COLUMNS=6, GLOW_CAPACITY=GLOW_COLUMNS*GLOW_COLUMNS;
let glowPen;
let sceneryRetryAt=0, sceneryLost=false;
const stoneColors=["#30272c","#28313e","#29382f","#3a2a2a","#35404c","#352b43","#392730"];
function inView(x,y,margin=128){
  return x>=camera.x-margin&&x<=camera.x+W+margin&&y>=camera.y-margin&&y<=camera.y+H+margin;
}
function oval(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,TAU);ctx.fill()}
function circle(x,y,r,color,width=1){ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
function glowStamp(color){
  if(!glowPen){
    glowSheet.width=glowSheet.height=GLOW_SIZE*GLOW_COLUMNS;
    glowPen=glowSheet.getContext("2d");
  }
  if(!glowPen||glowPen.isContextLost?.())return null;
  const cached=glowStamps.get(color);
  if(cached)return cached;
  let slot=glowStamps.size;
  if(slot===GLOW_CAPACITY){
    const oldest=glowStamps.keys().next().value;
    slot=glowStamps.get(oldest).slot;glowStamps.delete(oldest);
  }
  const x=slot%GLOW_COLUMNS*GLOW_SIZE,y=Math.floor(slot/GLOW_COLUMNS)*GLOW_SIZE, half=GLOW_SIZE/2;
  const fade=glowPen.createRadialGradient(x+half,y+half,0,x+half,y+half,half);
  fade.addColorStop(0,color);fade.addColorStop(1,color+"00");
  glowPen.clearRect(x,y,GLOW_SIZE,GLOW_SIZE);glowPen.fillStyle=fade;glowPen.fillRect(x,y,GLOW_SIZE,GLOW_SIZE);
  const stamp={x,y,slot};glowStamps.set(color,stamp);
  return stamp;
}
function glow(x,y,r,color,pen=ctx){
  if(color[0]==="#"&&(color.length===7||color.length===9)){
    const stamp=glowStamp(color.slice(0,7));
    if(stamp){
      const alpha=pen.globalAlpha;
      pen.globalAlpha=alpha*(color.length===9?parseInt(color.slice(7),16)/255:1);
      try{
        pen.drawImage(glowSheet,stamp.x,stamp.y,GLOW_SIZE,GLOW_SIZE,x-r,y-r,r*2,r*2);
        return;
      }catch{
        glowStamps.clear();
      }finally{
        pen.globalAlpha=alpha;
      }
    }
  }
  const g=pen.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,"transparent");pen.fillStyle=g;pen.fillRect(x-r,y-r,r*2,r*2);
}

function line(x,y,tx,ty,color,width,pen=ctx){pen.beginPath();pen.moveTo(x,y);pen.lineTo(tx,ty);pen.strokeStyle=color;pen.lineWidth=width;pen.stroke()}

function spriteImage(){
  const img=art.sprites;
  if(img?.complete&&img.naturalWidth)return img;
  const preview=art.openingSprites;
  return preview?.complete&&preview.naturalWidth?preview:null;
}
function drawSpriteFrame(img,[x,y,w,h],dx,dy,dw,dh){
  const scale=img.naturalWidth/1536;
  ctx.drawImage(img,x*scale,y*scale,w*scale,h*scale,dx,dy,dw,dh);
}
// Cache at twice the drawn size; keep the original art as the loss/loading fallback.
const litArt=new Map();
function illuminated(id,img,frame,tint,flash=false){
  const key=flash?id+"-hit":id,prev=litArt.get(key);
  if(prev?.img===img&&!prev.pen.isContextLost?.())return prev.sheet;
  if(!img?.naturalWidth)return null;
  const sheet=document.createElement("canvas");
  const height=id==="hero"?77:beasts[id].size,w=Math.round(height*frame[2]/frame[3]*2),h=height*2;
  sheet.width=w+12;sheet.height=h+12;
  const pen=sheet.getContext("2d");
  if(!pen||pen===ctx||pen.isContextLost?.())return null;
  const s=id==="hero"?1:img.naturalWidth/1536;
  const stamp=(x,y)=>pen.drawImage(img,frame[0]*s,frame[1]*s,frame[2]*s,frame[3]*s,x,y,w,h);
  if(!flash){
    stamp(4,3);stamp(8,5);
    pen.globalCompositeOperation="source-in";
    const rim=pen.createLinearGradient(0,0,0,h);
    rim.addColorStop(0,id==="hero"?"#fff3c4":tint+"e8");rim.addColorStop(.42,tint+"79");rim.addColorStop(.87,tint+"00");
    pen.fillStyle=rim;pen.fillRect(0,0,w+12,h+12);pen.globalCompositeOperation="source-over";
    if(id==="warden")pen.filter="hue-rotate(238deg) saturate(.8)";
  }
  stamp(6,6);pen.filter="none";
  pen.globalCompositeOperation="source-atop";
  if(flash)pen.fillStyle="#fff2d8b8";
  else{
    const shine=pen.createLinearGradient(w*.18,0,w*.67,h);
    shine.addColorStop(0,"#fff3d94d");shine.addColorStop(.4,tint+"00");shine.addColorStop(.92,"#120a203b");shine.addColorStop(1,"#05031361");
    pen.fillStyle=shine;
  }
  pen.fillRect(0,0,w+12,h+12);
  sheet.addEventListener("contextlost",()=>litArt.delete(key));
  litArt.set(key,{sheet,img,pen});
  return sheet;
}
// The near eye sits on the left in mask space. The far half narrows as the head turns.
function drawEyeMask(g,x,y,sx,sy,front=false,closed=false,tilt=0){
  g.save();g.translate(x,y);g.rotate(tilt);g.scale(sx,sy);
  const limit=front?51:43;
  const band=g.createLinearGradient(-20,-27,-6,26);
  band.addColorStop(0,"#3c3834");band.addColorStop(.33,"#1c1b1a");
  band.addColorStop(.75,"#101112");band.addColorStop(1,"#090a0c");
  g.beginPath();g.moveTo(0,-18.6);
  g.bezierCurveTo(-11,-18.6,-14,-26.4,-28,-26.4);
  g.bezierCurveTo(-58,-26.4,-60,26.8,-28,26.8);
  g.bezierCurveTo(-13,26.8,-12,14.5,0,14.5);
  g.bezierCurveTo(12,14.5,14,26.8,28,26.8);
  g.bezierCurveTo(limit,26.8,limit+1,10,limit+1,0);
  g.bezierCurveTo(limit+1,-14,limit-6,-26.4,28,-26.4);
  g.bezierCurveTo(15,-26.4,10,-18.6,0,-18.6);
  g.closePath();
  g.save();g.translate(0,1.4);g.strokeStyle="#6f321c77";g.lineWidth=2.8;g.stroke();g.restore();
  g.fillStyle=band;g.fill();
  const rim=g.createLinearGradient(0,-26,0,19);
  rim.addColorStop(0,"#ffe4b16b");rim.addColorStop(.5,"#572d160f");rim.addColorStop(1,"#080808cc");
  g.strokeStyle=rim;g.lineWidth=.88;g.stroke();
  for(const side of [-1,1]){
    g.save();g.translate(side*28,0);g.scale(1,1.11);
    if(!front&&side===1){g.transform(.71,0,-.095,.96,0,0)}
    if(closed){
      g.beginPath();g.moveTo(-10,0);g.quadraticCurveTo(0,6,10,0);
      g.strokeStyle="#d8f8f2";g.lineWidth=3.3;g.lineCap="round";g.stroke();
    }else{
      const oval=(cx,cy,rx,ry,fill)=>{
        g.fillStyle=fill;g.beginPath();g.ellipse(cx,cy,rx,ry,0,0,TAU);g.fill();
      };
      const white=g.createRadialGradient(-4,-6,1,0,-2,17);
      white.addColorStop(0,"#fffef8");white.addColorStop(.68,"#fafbff");white.addColorStop(1,"#c8cddc");
      oval(0,0,12.9,14.5,white);
      const iris=g.createRadialGradient(0,-.4,3,0,-.4,8.2);
      iris.addColorStop(0,"#027e80");iris.addColorStop(.64,"#18d2ca");iris.addColorStop(1,"#8cebe4");
      oval(0,-.4,8,8.6,iris);oval(0,-.4,4.6,5.4,"#041717");
      oval(-1.8,-3.35,1.12,1.22,"#d5fff9");
    }
    g.restore();
  }
  g.restore();
}

function drawHeroModel(size){
  const img=art.hero;
  if(img?.complete&&img.naturalWidth){
    const width=size*img.naturalWidth/img.naturalHeight;
    const lit=illuminated("hero",img,[0,0,img.naturalWidth,img.naturalHeight],"#ffe6a7");
    if(lit)ctx.drawImage(lit,-width/2-3,-size*.91-3,width+6,size+6);
    else ctx.drawImage(img,-width/2,-size*.91,width,size);
    drawEyeMask(ctx,-size*.066,-size*.82,-size*.00208,size*.0021);
    return;
  }

  ctx.save();ctx.scale(size/77,size/77);
  oval(-10,-2,8,8,"#a57a3e");oval(10,-2,8,8,"#a57a3e");
  oval(0,-30,22,30,"#f6c648");oval(-3,-24,16,17,"#f9e7bb");
  oval(-3,-56,14,14,"#ffda54");
  drawEyeMask(ctx,-4.5,-57,-.204,.207);
  ctx.restore();
}
function drawSpriteSilhouette(frame,size,color){
  const outline=spriteSilhouettes.get(frame);
  ctx.save();ctx.scale(size/100,size/100);ctx.lineJoin="round";
  ctx.beginPath();ctx.moveTo(...outline[0]);
  for(let i=1;i<outline.length;i++)ctx.lineTo(...outline[i]);
  ctx.closePath();
  ctx.fillStyle="#1c1522";ctx.fill();
  ctx.lineWidth=3;ctx.strokeStyle=color;ctx.stroke();
  if(frame===beasts.eye.frame){
    oval(0,-31,19,10,color);oval(0,-31,5,9,"#211325");
  }else if(frame===beasts.hound.frame){
    line(21,-35,31,-33,color,4);
  }else{
    line(-7,-56,-1,-54,color,3);line(1,-54,7,-56,color,3);
  }
  ctx.restore();
}
function sprite(frame,x,y,size,face,fallback,tilt=0,mob=null){
  const img=spriteImage(),[,,sw,sh]=frame,w=size*sw/sh;
  ctx.save();ctx.translate(x,y);ctx.rotate(tilt);ctx.scale(face,1);
  if(img){
    const lit=mob&&illuminated(mob.id,img,frame,fallback,mob.flash>0);
    if(lit){
      const pad=3*size/beasts[mob.id].size;
      ctx.drawImage(lit,-w/2-pad,-size*.87-pad,w+pad*2,size+pad*2);
    }else drawSpriteFrame(img,frame,-w/2,-size*.87,w,size);
  }else drawSpriteSilhouette(frame,size,fallback);
  ctx.restore();
}

// One painting, one world-space transform. The loading preview and complete map
// use the same coordinates, including the floor under the passages.
function paintLandscape(pen,map,level,img){
  // Anchor the outer scenery to the full expedition footprint, not individual rooms.
  const left=(Math.min(...map.nodes.map(n=>n.left))-4)*TILE;
  const right=(Math.max(...map.nodes.map(n=>n.right))+4)*TILE;
  const top=Math.min(...map.nodes.map(n=>n.top))*TILE;
  const bottom=Math.max(...map.nodes.map(n=>n.bottom))*TILE;
  const h=bottom+3*TILE;
  pen.fillStyle=img?"#0d0b16":stoneColors[level];pen.fillRect(0,0,WORLD_W,WORLD_H);
  if(img){
    // Map each part of the painting once. Keep distant landmarks in the perimeter
    // while letting the unbroken central surface cover the entire playable height.
    const rim=[[.052,.105,.07],[.083,.225,.12],[.069,.20,.109],[.066,.22,.079],
               [.09,.204,.13],[.096,.164,.118],[.082,.182,.092]][level];
    const sx=[0,rim[0]*img.width,(1-rim[0])*img.width,img.width];
    const sy=[0,rim[1]*img.height,(1-rim[2])*img.height,img.height];
    const dx=[left,left+4*TILE,right-4*TILE,right],dy=[0,top,bottom,h];
    for(let j=0;j<3;j++)for(let i=0;i<3;i++){
      pen.drawImage(img,sx[i],sy[j],sx[i+1]-sx[i],sy[j+1]-sy[j],dx[i],dy[j],dx[i+1]-dx[i],dy[j+1]-dy[j]);
    }
    const edge=Math.max(1,img.width*.012);
    for(let j=0;j<3;j++){
      const sh=sy[j+1]-sy[j],dh=dy[j+1]-dy[j];
      pen.drawImage(img,0,sy[j],edge,sh,0,dy[j],left,dh);
      pen.drawImage(img,img.width-edge,sy[j],edge,sh,right,dy[j],WORLD_W-right,dh);
    }
    pen.drawImage(img,0,img.height-2,img.width,2,left,h,right-left,WORLD_H-h);
  }

  for(const sign of [-1,1]){
    const x=sign===1?right:left;
    const fade=pen.createLinearGradient(x-sign*144,0,x+sign*115,0);
    fade.addColorStop(0,"#09091100");fade.addColorStop(.58,"#090815c4");fade.addColorStop(1,"#0a0915fa");
    pen.fillStyle=fade;pen.fillRect(x-sign*144,0,sign*740,WORLD_H);
  }
  const below=pen.createLinearGradient(0,h-137,0,h+50);
  below.addColorStop(0,"#09071100");below.addColorStop(1,"#0b0a13fa");
  pen.fillStyle=below;pen.fillRect(0,h-137,WORLD_W,320);
  pen.fillStyle=level===4?"#10132249":"#0f101721";
  pen.fillRect(0,0,WORLD_W,WORLD_H);

  // Keep the empty space neutral while the detailed masonry is loading.
  pen.beginPath();
  for(let y=0;y<MAZE_ROWS;y++){
    for(let x=0;x<MAZE_COLS;){
      if(map.cells[tileIndex(x,y)]){x++;continue}
      const start=x++;
      while(x<MAZE_COLS&&!map.cells[tileIndex(x,y)])x++;
      pen.rect(start*TILE,y*TILE,(x-start)*TILE,TILE);
    }
  }
  pen.fillStyle="#100f17";pen.fill();
}
// Collect complete runs, including bends at room entrances. No wall or shadow
// can cross a walkable tile. The strips share a single coordinate along an edge.
function landscapeBanks(map){
  const banks=[];
  for(let side=0;side<4;side++){
    const across=side%2===0,rows=across?MAZE_ROWS:MAZE_COLS,cols=across?MAZE_COLS:MAZE_ROWS;
    const offset=[-MAZE_COLS,1,MAZE_COLS,-1][side];
    for(let row=1;row<rows-1;row++){
      let start=-1;
      for(let col=1;col<cols;col++){
        const k=across?tileIndex(col,row):tileIndex(row,col);
        const wall=map.cells[k]&&!map.cells[k+offset]&&map.features[k+offset]!==1;
        if(wall&&start<0)start=col;
        if(!wall&&start>=0){
          const u=side<2?start:col,v=row+(side===1||side===2?1:0);
          banks.push({side,x:(across?u:v)*TILE,y:(across?v:u)*TILE,len:(col-start)*TILE});
          start=-1;
        }
      }
    }
  }
  return banks;
}
const parapetTone="#9b836b",lanternTone="#e9aa67";
function paintBank(pen,level,bank){
  const {x,y,side,len}=bank,stone=parapetTone,c=lanternTone;
  const high=side===0,depth=high?42:side===2?14:23;
  pen.save();pen.translate(x,y);pen.rotate(side*PI/2);
  const shade=pen.createLinearGradient(0,-depth-35,0,high?61:33);
  shade.addColorStop(0,"#07061100");shade.addColorStop(.32,"#0605138c");
  shade.addColorStop(.55,"#070613bb");shade.addColorStop(1,"#08061200");
  pen.fillStyle=shade;
  pen.beginPath();pen.moveTo(0,-depth);pen.lineTo(-20,-depth-35);pen.lineTo(len+20,-depth-35);
  pen.lineTo(len,-depth);pen.lineTo(len,0);pen.lineTo(len+26,high?61:33);pen.lineTo(-26,high?61:33);pen.lineTo(0,0);pen.fill();
  const stonework=pen.createLinearGradient(0,-depth,0,0);
  stonework.addColorStop(0,stone+"a8");stonework.addColorStop(.13,"#1b1824ec");
  stonework.addColorStop(.24,stone+"65");stonework.addColorStop(.49,"#201b2ae3");
  stonework.addColorStop(.91,"#12101dda");stonework.addColorStop(1,stone+"8c");
  pen.fillStyle=stonework;pen.fillRect(0,-depth,len,depth);
  pen.fillStyle="#070510c9";pen.fillRect(0,-1,len,3);
  pen.fillStyle=stone+"b5";pen.fillRect(0,-depth,len,1.5);
  // Irregular weathered blocks. Decorative noise is independent of encounter RNG.
  let seed=(x*57+y*43+side*239+level*71)>>>0;
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  // Broken slate, moss and cinders sit against the stonework in irregular clusters.
  for(let i=0;i<len/24;i++){
    const u=noise()*len,v=-depth-3-noise()*26;
    for(let j=0;j<4;j++){
      const dx=u+noise()*36-18,dy=v-noise()*17,r=1.4+noise()*5;
      pen.beginPath();pen.moveTo(dx-r,dy);pen.lineTo(dx-r*.5,dy-r*.72);pen.lineTo(dx+r*.55,dy-r*.63);
      pen.lineTo(dx+r,dy);pen.lineTo(dx+r*.63,dy+r*.61);pen.lineTo(dx-r*.51,dy+r*.4);pen.closePath();
      pen.fillStyle="#0c081292";pen.fill();
      pen.beginPath();pen.moveTo(dx-r,dy);pen.lineTo(dx-r*.5,dy-r*.72);pen.lineTo(dx+r*.55,dy-r*.63);
      pen.strokeStyle=stone+"52";pen.lineWidth=.95;pen.stroke();
    }
  }

  for(let pos=0;pos+2<len;){
    const w=Math.min(len-pos,24+Math.floor(noise()*40));
    pen.fillStyle=noise()>.5?"#0b071824":stone+"13";pen.fillRect(pos,-depth,w,depth-2);
    pen.fillStyle="#090a138e";pen.fillRect(pos,-depth,2,depth);
    pen.fillStyle=stone+"5e";pen.fillRect(pos+2,-depth,1,depth*.63);
    if(high){
      pen.fillStyle=stone+"3e";pen.fillRect(pos+4,-depth+10,w-6,2);
      pen.fillStyle="#0c08156e";pen.fillRect(pos+4,-depth+15,w-6,15);
    }
    if(w>30&&noise()<.62){
      const u=pos+w*.54,v=-depth-1;
      pen.fillStyle="#0f0b17cb";pen.fillRect(u-9,v,18,depth+3);
      pen.fillStyle=stone+"6d";pen.fillRect(u-7,v,14,depth-2);
      pen.fillStyle="#1b1720";pen.fillRect(u-4,v+3,8,depth-8);
      pen.fillStyle=stone+"bc";pen.fillRect(u-8,v,16,2);
    }
    pos+=w;
  }
  for(const u of [0,len]){
    pen.beginPath();pen.ellipse(u,-4,6,6,0,0,TAU);
    pen.fillStyle="#16141e";pen.fill();pen.strokeStyle=stone+"99";pen.lineWidth=1.2;pen.stroke();
    pen.fillStyle=stone+"c3";pen.fillRect(u-1.5,-6,3,3);
  }
  if(len>=TILE*4){
    for(let i=1,n=Math.ceil(len/265);i<=n;i++){
      const u=len*i/(n+1),v=-depth*.6;
      const aura=pen.createRadialGradient(u,v,0,u,v,97);
      aura.addColorStop(0,c+"92");aura.addColorStop(.28,c+"39");aura.addColorStop(1,c+"00");
      pen.fillStyle=aura;pen.fillRect(u-97,v-97,194,194);
      // Recessed lancets cast three tapering strips of light across the sill.
      pen.save();pen.translate(u,0);
      const beam=pen.createLinearGradient(0,0,0,118);
      beam.addColorStop(0,c+"65");beam.addColorStop(.32,c+"25");beam.addColorStop(1,c+"00");
      const pane=pen.createLinearGradient(0,-depth,0,0);
      pane.addColorStop(0,"#321f2c");pane.addColorStop(.56,c);pane.addColorStop(.92,"#fff4cf");
      pen.fillStyle="#090716";pen.fillRect(-31,-depth,62,depth+2);
      for(const i of [-1,0,1]){
        const a=i*17,h=i?depth*.75:depth;
        pen.beginPath();pen.moveTo(a-6,-2);pen.lineTo(a-6,-h*.54);
        pen.quadraticCurveTo(a-6,-h*.82,a,-h);pen.quadraticCurveTo(a+6,-h*.82,a+6,-h*.54);
        pen.lineTo(a+6,-2);pen.closePath();pen.strokeStyle=stone;pen.lineWidth=1.6;pen.stroke();
        pen.fillStyle=pane;pen.fill();pen.fillStyle="#1a112090";
        pen.fillRect(a-1,-h+2,2,h-2);pen.fillRect(a-6,-h*.45,12,1.5);
        pen.fillStyle=beam;pen.beginPath();pen.moveTo(a-6,0);pen.lineTo(a+6,0);
        pen.lineTo(a*1.8+40,118);pen.lineTo(a*1.8+14,118);pen.fill();
      }
      for(const x of [-30,30]){
        pen.fillStyle="#0a0810";pen.fillRect(x-5,-depth-3,10,depth+6);
        pen.fillStyle=stone;pen.fillRect(x-4,-depth,2,depth);
        pen.fillStyle=stone+"ba";pen.fillRect(x-6,-depth-4,12,3);pen.fillRect(x-6,0,12,2);
      }
      pen.restore();
    }
  }
  pen.restore();
}

const scenicPlates=new Map();
function scenicPlate(key,w,h,paint,readback=false){
  if(scenicPlates.has(key))return scenicPlates.get(key);
  const sheet=document.createElement("canvas");sheet.width=w;sheet.height=h;
  const pen=sheet.getContext("2d",readback?{willReadFrequently:true}:undefined);
  if(!pen||pen===ctx||pen.isContextLost?.())return null;
  paint(pen,w,h);
  sheet.addEventListener("contextlost",()=>scenicPlates.delete(key));
  scenicPlates.set(key,sheet);return sheet;
}
function forgeWheel(p){
  p.translate(180,180);
  const bronze=p.createLinearGradient(-85,-164,100,172);
  ["#533824","#eeb875","#604335","#332632","#916449","#48332a","#1b1622"].forEach((c,i)=>bronze.addColorStop(i/6,c));
  function trim(r,width,style){
    p.beginPath();p.arc(0,0,r,0,TAU);p.strokeStyle=style;p.lineWidth=width;p.stroke();
  }
  p.lineJoin="round";
  p.beginPath();
  for(let j=0;j<48;j++){
    for(const [offset,r] of [[0,157],[.15,157],[.24,175],[.69,175],[.8,157]]){
      const a=(j+offset)*TAU/48;p.lineTo(Math.cos(a)*r,Math.sin(a)*r);
    }
  }
  p.closePath();p.moveTo(145,0);p.arc(0,0,145,0,TAU,true);
  p.fillStyle=bronze;p.fill();p.strokeStyle="#130f1c";p.lineWidth=3;p.stroke();
  trim(150,2,"#ebbd868f");trim(143,4,"#231926");trim(136,7,bronze);trim(111,3,bronze);
  for(let i=0;i<12;i++){
    p.rotate(PI/6);
    p.beginPath();p.moveTo(22,-13);p.lineTo(58,-5);p.lineTo(109,-8);p.lineTo(139,-21);
    p.lineTo(139,21);p.lineTo(109,8);p.lineTo(58,5);p.lineTo(22,13);p.closePath();
    p.strokeStyle="#1a141d";p.lineWidth=3;p.stroke();p.fillStyle=bronze;p.fill();
    p.fillStyle="#e5b776bb";p.fillRect(42,-3,79,1.4);
    for(const r of [46,119,146]){
      p.beginPath();p.arc(r,0,3,0,TAU);p.fillStyle="#241720";p.fill();p.fillStyle="#d7ab71";p.fillRect(r-2,-2,3,2);
    }
    for(let j=0;j<4;j++){p.fillRect(151,-1,6,1.6);p.rotate(PI/24)}
    p.rotate(-PI/6);
  }
  trim(30,23,bronze);trim(27,2,"#241823");trim(38,2,"#d79056");trim(15,9,"#241720");
}
function wheel(x,y,r,angle,opacity){
  const sheet=scenicPlate("wheel",360,360,forgeWheel);
  if(!sheet)return;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.globalAlpha*=opacity;
  ctx.drawImage(sheet,-r,-r,r*2,r*2);ctx.restore();
}

function* paintEntrances(pen,map,color){
  for(const entrance of map.entrances){
    pen.save();pen.translate(entrance.x,entrance.y);pen.rotate(entrance.a);pen.scale(entrance.sign,1);
    const light=pen.createRadialGradient(0,0,18,0,0,151);
    light.addColorStop(0,color+"23");light.addColorStop(.6,color+"12");light.addColorStop(1,color+"00");
    pen.fillStyle=light;pen.fillRect(-151,-151,302,302);
    // A shallow brass sill leaves the original ground visible across the entire doorway.
    for(const d of [-6,6]){
      pen.fillStyle="#160f1c80";pen.fillRect(d-2,-130,4,260);
      pen.fillStyle="#c3a27a87";pen.fillRect(d-1,-130,1.5,260);
    }
    for(const side of [-1,1]){
      for(let j=0;j<5;j++){
        pen.fillStyle="#e2bb8598";pen.fillRect(-4,side*(96+j*6),8,1.5);
      }
    }

    for(const post of [-139,139]){
      pen.save();pen.translate(4,post);pen.scale(entrance.sign,1);pen.rotate(-entrance.a);pen.scale(.82,.74);
      paintBrazier(pen,0,0,color,true);
      pen.restore();
    }

    pen.restore();
    yield;
  }
}
let terrainJob=null,sceneryStone=null,sceneryRelief=null,sceneryCraft=null;
function invalidateScenery(){
  if(floor)floor.sceneryScale=0;
  terrainJob=null;sceneryRetryAt=0;
}
// The source is a high lancet window. Its mullions cut one broad shaft
// of light. The same projection continues across both the stone and the bronze.
const skylight=["#ffbd68","#8af3ff","#c1f983","#ffae50","#c8e6ff","#c195ff","#ff7855"];
function windowLight(q,w,h){
  const fade=q.createLinearGradient(0,0,0,h);
  fade.addColorStop(0,"#fff0");fade.addColorStop(.32,"#fffe");fade.addColorStop(.71,"#fffa");fade.addColorStop(1,"#fff0");
  q.fillStyle=fade;
  for(let i=-1;i<=1;i++){
    const x=w/2+i*84,y=469-Math.abs(i)*56;
    q.beginPath();q.moveTo(x-37,0);q.lineTo(x+37,0);q.lineTo(x+37,y-61);
    q.quadraticCurveTo(x+36,y-26,x,y);q.quadraticCurveTo(x-36,y-26,x-37,y-61);
    q.closePath();q.fill();
  }
  q.globalCompositeOperation="destination-out";q.fillStyle="#000";
  q.fillRect(0,247,w,8);q.fillRect(0,344,w,5);
  // The ribs and quatrefoils share the actual window's projection.
  q.lineWidth=4;q.strokeStyle="#000";
  for(const k of [-1,0,1]){
    const x=w/2+k*84,y=469-Math.abs(k)*56;
    q.fillRect(x-2,0,4,y-105);
    q.beginPath();
    for(const dir of [-1,1]){
      q.moveTo(x,y-114);q.bezierCurveTo(x,y-88,x+dir*18,y-78,x+dir*36,y-69);
      q.moveTo(x,y-114);q.bezierCurveTo(x,y-158,x+dir*25,y-157,x+dir*37,y-178);
    }
    q.stroke();
    for(let i=0;i<4;i++){
      q.beginPath();q.arc(x+Math.sin(i*PI/2)*12,y-58+Math.cos(i*PI/2)*15,12,0,TAU);q.stroke();
    }
  }
}
// Reflected fire is cut by the rough face of the stone. It is baked
// before the abyss is removed, so it cannot float off the ledge.
function fireOnStone(p,map,level){
  if(lightLevel!==level)scenicPlates.delete("fire-on-stone");
  const reflection=scenicPlate("fire-on-stone",128,192,(q,w,h)=>{
    const c=["#ffac5d","#7cdfff","#c4ee73","#ff892e","#ace4ff","#cc96ff","#ff6742"][level];
    let s=781;
    const rnd=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
    q.translate(w/2,0);
    for(let j=0;j<3;j++){
      q.save();q.scale([.57,.21,.068][j],1);
      const r=[104,94,80][j],v=59-j*6;
      const glint=q.createRadialGradient(0,v,0,0,v,r);
      glint.addColorStop(0,j===2?"#fff2cecb":c+"8a");glint.addColorStop(.33,c+(j?"55":"33"));glint.addColorStop(1,c+"00");
      q.fillStyle=glint;q.fillRect(-r,0,r*2,v+r);q.restore();
    }
    q.globalCompositeOperation="destination-out";
    for(let j=0;j<380;j++){
      const y=rnd()*h;
      q.fillStyle="rgba(0,0,0,"+(.12+.73*rnd())+")";
      q.fillRect((rnd()-.5)*84-10,y,3+rnd()*(12+y*.18),.55+rnd()*1.7);
    }
  });
  if(!reflection)return;
  p.save();p.globalCompositeOperation="lighter";
  const sheen=[.58,.83,.4,.55,.78,.52,.53][level];
  for(const n of map.nodes){
    for(let y=n.top;y<n.bottom;y++)for(let x=n.left;x<n.right;x++){
      const k=tileIndex(x,y);
      if(map.features[k]!==3||!map.cells[k+Math.sign(n.tx-x)]||!map.cells[k+Math.sign(n.ty-y)*MAZE_COLS])continue;
      const inward=Math.sign(n.tx-x);
      p.save();p.translate((x+.5)*TILE,(y+.5)*TILE);
      p.transform(1,0,inward*.27,1,0,0);
      p.globalAlpha=sheen;
      p.drawImage(reflection,-49,-23,98,171);p.restore();
    }
  }
  for(const gate of map.entrances){
    p.globalAlpha=sheen*.64;
    for(const side of [-1,1]){
      const x=gate.x+(gate.a===0?4*gate.sign:139*side),y=gate.y+(gate.a===0?139*side:4*gate.sign);
      p.drawImage(reflection,x-33,y-14,66,118);
    }
  }
  p.restore();
}
// Feather the shadow into connecting passages instead of ending at the door.
function rakeStone(p,level){
  const hot=level===0||level===3||level===6;
  p.save();
  const dark=p.createRadialGradient(-255,158,41,-207,131,374);
  dark.addColorStop(0,hot?"#120c19bf":"#080e1bae");
  dark.addColorStop(.42,hot?"#150c1b90":"#0a0e1e91");
  dark.addColorStop(.78,"#120e182f");dark.addColorStop(1,"#120e1800");
  p.fillStyle=dark;p.fillRect(-584,-247,750,756);
  p.globalCompositeOperation="screen";
  const bounce=p.createRadialGradient(-288,120,2,-288,120,211);
  bounce.addColorStop(0,hot?"#d9662c36":"#497fa02c");bounce.addColorStop(1,"#59322b00");
  p.fillStyle=bounce;p.fillRect(-501,-93,426,426);p.restore();
}
function finishStone(p,level,map){
  const stamp=scenicPlate("lancets",320,500,windowLight);
  const light=skylight[level];
  if(level!==lightLevel){
    scenicPlates.delete("slanted-light");lightLevel=level;
  }
  const lit=stamp&&scenicPlate("slanted-light",320,500,(q,w,h)=>{
    for(const [s,alpha] of [[9,.1],[4,.13],[0,.35]]){
      q.globalAlpha=alpha;
      for(const dx of s?[-s,s]:[0])q.drawImage(stamp,dx,s*.46);
    }
    q.globalAlpha=1;q.globalCompositeOperation="source-in";q.fillStyle=light;q.fillRect(0,0,w,h);
  });
  for(const n of map.nodes){
    const sign=n.flip;
    p.save();p.translate(n.x,n.y);
    const pool=p.createRadialGradient(0,-18,82,0,-18,417);
    pool.addColorStop(0,"#0d0b1900");pool.addColorStop(.52,"#09091832");pool.addColorStop(.76,"#06071760");pool.addColorStop(1,"#06071700");
    p.fillStyle=pool;p.fillRect(-418,-436,836,836);

    p.scale(sign,1);
    rakeStone(p,level);
    const fall=p.createRadialGradient(134,-96,12,134,-96,326);
    fall.addColorStop(0,light+"4f");fall.addColorStop(.62,light+"17");fall.addColorStop(1,light+"00");
    p.globalCompositeOperation="soft-light";p.fillStyle=fall;p.fillRect(-171,-417,630,630);
    if(lit){
      p.transform(1,0,-.64,1,0,0);
      const boss=n.form==="nave",seal=hasSeal(n);
      p.globalAlpha=boss ? .31 : seal ? .69 : .86;
      p.globalCompositeOperation="overlay";p.drawImage(lit,-74,-356,317,616);
      p.globalAlpha=boss ? .14 : seal ? .49 : .36;
      p.globalCompositeOperation=seal?"lighter":"screen";p.drawImage(lit,-74,-356,317,616);
    }
    p.restore();
  }
  fireOnStone(p,map,level);
}
let lightLevel=-1;

// The atlas is optional. A failed or late request leaves the painted floor usable.
function masonryAtlas(){
  const a=art.bellstone;
  return a?.complete&&a.naturalWidth===1254&&a.naturalHeight===1254?a:null;
}
// Each theme now uses the stone, metal or ice from its own arena. Select only
// the walkable material. The world-space period is the distance between halls;
// its joins fall outside the rooms and continue across their thresholds.
const floorSamples=[
  [.272,.117,.728,.831], [.151,.212,.853,.865], [.185,.229,.826,.846],
  [.145,.190,.859,.922], [.157,.212,.847,.884], [.172,.200,.826,.784],
  [.181,.215,.808,.743]
];
function* paveWorld(p,img,level,area,map){
  const origin=map.nodes[0],w=17*TILE;
  const h=(level>=1&&level<=4?7:14)*TILE;
  const [l,t,r,b]=floorSamples[level],iw=img.naturalWidth,ih=img.naturalHeight;
  const x0=origin.x-w*.5,y0=origin.y-h*.5;
  p.fillStyle="#10111a";p.fillRect(area.left,area.top,area.right-area.left,area.bottom-area.top);
  p.imageSmoothingEnabled=true;
  const firstX=Math.floor((area.left-x0)/w),lastX=Math.floor((area.right-x0)/w);
  for(let j=Math.floor((area.top-y0)/h);y0+j*h<area.bottom;j++){
    for(let i=firstX;i<=lastX;i++){
      const sx=i%2?-1:1,sy=j%2?-1:1;
      p.save();p.translate(x0+(i+.5)*w,y0+(j+.5)*h);p.scale(sx,sy);
      // The crop is reflected across a matching edge rather than reset at a door.
      p.drawImage(img,l*iw,t*ih,(r-l)*iw,(b-t)*ih,-w/2-.5,-h/2-.5,w+1,h+1);
      p.restore();
    }
    if(touchUI)yield;
  }
}
// A flake breaks away from a real joint, leaving a shallow shelf of
// exposed stone. The coordinate axes follow the joint and the window.
function wornJoint(p,a,vx,vy,len,ox,oy,split,wear,step,strength,seed){
  // Keep weathering independent of both the layout and the combat RNG.
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const side=rnd()<.5+step*.34?1:-1;
  const span=Math.min(len*Math.min(split,1-split)*.97,9+rnd()*17);
  const depth=3+wear*4+rnd()*9;
  p.save();
  p.transform(vx/len,vy/len,ox*side,oy*side,a.x+vx*split,a.y+vy*split);
  p.globalAlpha=Math.min(.96,(.51+.49*strength)*(.8+.2*wear));
  // Powder collects in the low part of the seam, feathering into the
  // face. A broken rim on the lit side casts a shorter shadow.
  const stain=p.createRadialGradient(0,0,0,0,0,span*1.96);
  stain.addColorStop(0,"#100e12a8");stain.addColorStop(.46,"#231c174c");stain.addColorStop(1,"#1b130900");
  p.save();p.scale(1.25,.69);p.fillStyle=stain;p.fillRect(-span*2,-span*2,span*4,span*4);p.restore();
  const ridge=[];
  for(let k=0;k<=10;k++){
    const t=k===0||k===10?k/10:(k+rnd()*.72-.36)*.1;
    ridge.push([span*(2*t-1),depth*Math.min(1,t*3,(1-t)*2.4)*(.52+.59*rnd())]);
  }
  function shelf(scale,lo,hi){
    p.beginPath();
    for(let k=lo;k<=hi;k++)p.lineTo(ridge[k][0],ridge[k][1]*scale);
  }
  shelf(1,0,10);p.closePath();p.fillStyle="#0d0b14ba";p.fill();
  shelf(.81,1,9);p.fillStyle=side>0?"#b4a58d62":"#80756548";p.fill();
  shelf(1,2,5);p.strokeStyle=side>0?"#ffe5b791":"#d2be9e5a";p.lineWidth=1.13;p.stroke();
  shelf(1,6,9);p.strokeStyle="#f3dfbb51";p.lineWidth=.78;p.stroke();
  // A few large spalls leave a tapered split. Its lip catches light
  // only part of the way down. Small fragments stay close to the break.
  if(rnd()<.4){
    const [x,y]=ridge[5],drift=rnd()*1.6-.8,reach=24+rnd()*31;
    let dx=x,dy=y;
    for(let k=0;k<3;k++){
      p.beginPath();p.moveTo(dx,dy);
      for(let i=0;i<3;i++){
        dx+=drift*reach/9+(rnd()-.5)*8;dy+=reach/9*(.55+.9*rnd());
        p.lineTo(dx,dy);
      }
      p.save();p.translate(.68,side*.53);p.lineWidth=2.45-k*.76;p.strokeStyle="#f9e4c04e";p.stroke();p.restore();
      p.lineWidth=2.15-k*.74;p.strokeStyle="#080811d9";p.stroke();
      if(k===0&&wear>.86){
        const dir=drift<0?1:-1;
        p.beginPath();p.moveTo(dx,dy);p.lineTo(dx+dir*7,dy+3);
        p.lineTo(dx+dir*10,dy+2);p.lineTo(dx+dir*(14+rnd()*6),dy+4+rnd()*9);
        p.strokeStyle="#100c17a8";p.lineWidth=.88;p.stroke();
      }
    }
  }
  for(let k=0;k<9;k++){
    const x=(rnd()-.5)*span*2.8,y=rnd()**2*(depth+7)+1,r=.42+rnd()**2*1.7;
    p.beginPath();p.moveTo(x-r,y);p.lineTo(x+r*.54,y-r*.74);p.lineTo(x+r,y+r*.31);p.lineTo(x,y+r*.6);p.closePath();
    p.fillStyle=k%3?"#100d15a1":"#dac39765";p.fill();
  }
  p.restore();
}
// Lay the entire floor in one pass. A stone can span several courses, and
// adjacent stones share the very same corner and fracture coordinates.
function* layFlagstones(p,map,level,craft,density){
  const dx=[95,82,87,89,99,88,91][level],dy=[75,64,64,67,77,70,68][level];
  const cols=Math.ceil(WORLD_W/dx)+2,rows=Math.ceil(WORLD_H/dy)+2,stride=cols+1;
  let seed=71347+level*3593+map.nodes[1].slot*523;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const vertices=[],blocks=[],grid=new Array(cols*rows);
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    vertices.push({x:(i-.75+(rnd()-.5)*.34)*dx,y:(j-.75+(rnd()-.5)*.26)*dy});
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const k=j*cols+i;if(grid[k])continue;
    let w=rnd()<.42?1:rnd()<.76?2:3,h=rnd()<(w===1 ? .43 : .26)?2:1;
    w=Math.min(w,cols-i);
    for(let s=1;s<w;s++)if(grid[k+s]){w=s;break}
    h=Math.min(h,rows-j);
    const a=j*stride+i,b=a+h*stride;
    const x=(vertices[a].x+vertices[b+w].x)*.5,y=(vertices[a].y+vertices[b+w].y)*.5;
    // Keep T-junctions on the longer edge. A continuous slab has no
    // internal joints, even where two smaller stones abut its rim.
    for(const t of [a,b])for(let s=1;s<w;s++){
      const l=vertices[t],r=vertices[t+w],v=vertices[t+s];
      v.y=l.y+(r.y-l.y)*(v.x-l.x)/(r.x-l.x)+(rnd()-.5)*2.5;
    }
    if(h===2)for(const t of [a,a+w]){
      const l=vertices[t],r=vertices[t+2*stride],v=vertices[t+stride];
      v.x=l.x+(r.x-l.x)*(v.y-l.y)/(r.y-l.y)+(rnd()-.5)*2.5;
    }
    // Ignore stones entirely below the void. Use the room's window side
    // for the bevels, with shallower wear below the two intact seals.
    let visible=false;
    const right=Math.min(MAZE_COLS-1,Math.floor((i+w-.5)*dx/TILE));
    const bottom=Math.min(MAZE_ROWS-1,Math.floor((j+h-.55)*dy/TILE));
    for(let ty=Math.max(0,Math.floor((j-1)*dy/TILE));ty<=bottom&&!visible;ty++)
      for(let tx=Math.max(0,Math.floor((i-1)*dx/TILE));tx<=right;tx++)
        if(map.cells[tileIndex(tx,ty)]){visible=true;break}
    const room=map.nodes.find(n=>Math.abs(n.x-x)<(n.right-n.left)*TILE*.5+32&&Math.abs(n.y-y)<(n.bottom-n.top)*TILE*.5+32);
    const strength=room&&hasSeal(room) ? .23+.47*clamp((Math.hypot(room.x-x,room.y-y)-100)/178,0,1):.95;
    const block={a,b,room,w,x,y,h,rise:rnd(),tone:rnd(),visible,sign:room?.flip||1,strength};
    blocks.push(block);
    for(let r=0;r<h;r++)for(let s=0;s<w;s++)grid[k+r*cols+s]=block;
  }
  // Render the relief directly into the final slab clip. A second room
  // bitmap would filter the thin tool edges again before reaching the map.
  const resume=()=>{p.save();p.lineJoin="round";p.lineCap="round"};
  const corner=k=>p.lineTo(vertices[k].x,vertices[k].y);
  for(const n of [...map.nodes,null]){
    const relief=craft&&n&&!hasSeal(n)?roomCuts(n,level,craft,density):null;
    resume();
    for(const {a,b,w,h,x,y,tone,rise,visible,room,sign,strength} of blocks){
      if(!visible||(room||null)!==n)continue;
      const u=sign*w*dx*.36,v=h*dy*.4;
      const face=p.createLinearGradient(x+u,y-v,x-u,y+v);
      face.addColorStop(0,rise>.46?"#fce6c337":"#c1d8e521");
      face.addColorStop(.26+.46*tone,rise>.55?"#e2dccb0e":"#12132017");
      face.addColorStop(1,rise<.58?"#08091361":"#120f1b35");
      p.globalAlpha=strength*(.43+.53*tone);p.fillStyle=face;p.beginPath();
      for(let s=0;s<w;s++)corner(a+s);
      for(let s=0;s<h;s++)corner(a+w+s*stride);
      for(let s=w;s>0;s--)corner(b+s);
      for(let s=h;s>0;s--)corner(a+s*stride);
      p.closePath();p.fill();
      if(relief){
        const polish=clamp(.61+rise*.29+tone*.37,.63,1);
        p.save();p.clip();
        p.translate(n.x-Math.round((tone-.5)*3.4*density)/density,n.y-Math.round((rise-.5)*4*density)/density);
        p.scale(n.flip,1);
        for(const mark of relief){
          if(Math.abs((x-n.x)*n.flip-mark.x)>w*dx*.5+dx*.5+mark.rx||
             Math.abs(y-n.y-mark.y)>h*dy*.5+dy*.5+mark.ry)continue;
          const {tile,x:cx,y:cy,width,height,angle,opacity}=mark;
          p.save();p.translate(cx,cy);p.rotate(angle);p.scale(Math.sign(width),Math.sign(height));
          const tw=Math.abs(width),th=Math.abs(height);
          p.globalAlpha=level>0?Math.min(1,opacity*polish*1.1):opacity*polish;p.globalCompositeOperation="overlay";
          p.drawImage(tile,-tw/2,-th/2,tw,th);
          p.globalAlpha=mark.reflectance*opacity*polish;p.globalCompositeOperation="source-over";
          p.drawImage(tile,-tw/2,-th/2,tw,th);
          p.restore();
        }
        p.restore();
      }
    }
    p.restore();
    if(touchUI)yield;
  }
  resume();
  // Each shared edge is cut once. Height difference controls the shadow
  // width, while the exposed lip receives a broken line of reflected light.
  const edge=(a,b,near,far)=>{
    if(near===far||(!near.visible&&!far.visible))return;
    const vx=b.x-a.x,vy=b.y-a.y,len=Math.hypot(vx,vy);
    const side=vy>Math.abs(vx)?near.sign:1,ox=-vy/len*side,oy=vx/len*side;
    const high=side===1?near:far,low=side===1?far:near;
    const wear=rnd(),step=low.rise-high.rise;
    const gap=.61+wear*1.22+Math.abs(step)*1.2;
    const split=.23+.5*rnd(),nick=rnd()<.27?1.8+3.6*rnd():.4*rnd();
    const ts=[0,split*.55,split-.075,split,split+.053,split+.13,(1+split)*.5+.022,1];
    const offsets=[0,rnd()*1.8-.9,rnd()*1.4-.7,nick,nick*.48,-.44,rnd()*1.6-.8,0];
    const stroke=(from,to,shift,width,color)=>{
      p.beginPath();p.lineWidth=width;p.strokeStyle=color;
      for(let s=from;s<=to;s++){
        const m=offsets[s]+shift;
        p.lineTo(a.x+vx*ts[s]+ox*m,a.y+vy*ts[s]+oy*m);
      }
      p.stroke();
    };
    p.globalAlpha=(near.strength+far.strength)*(.23+wear*.24);
    if(Math.abs(step)>.25)stroke(0,7,step*5.4,gap+8+Math.abs(step)*9,"#07081537");
    stroke(0,7,step*2.9,gap+4+Math.abs(step)*6,"#0807114a");
    stroke(0,7,step*.84,gap+2.1,"#100e195c");
    stroke(0,7,0,gap,"#060710bc");
    const lip=gap*.5+.68;
    stroke(0,7,lip+.54,2.46,"#fbe1b52c");
    if(high.rise>.53)stroke(1,6,lip+2.1,3.45,"#ffeaca20");
    stroke(rnd()<.5?0:1,2,lip,.72+high.rise*.74,"#ffedca82");
    if(step<.34)stroke(4,rnd()<.5?6:7,lip,1,"#fff3d75e");
    if(wear>.53&&split<.5){
      const span=6+wear*6+high.rise*5,depth=2.4+high.rise*4.7;
      const pt=(t,z)=>p.lineTo(a.x+vx/len*t+ox*z,a.y+vy/len*t+oy*z);
      p.beginPath();pt(0,-.35);pt(span,0);pt(span*.43,depth*.64);pt(.25,depth);p.closePath();
      p.fillStyle="#090a14bf";p.fill();
      p.beginPath();pt(1.6,depth+.3);pt(span*.43,depth*.64+.28);pt(span-.5,.63);
      p.lineWidth=.96;p.strokeStyle="#ffe3b597";p.stroke();
    }
    if(nick>1){
      stroke(2,4,.9+lip,1.25,"#fce7bf8c");
      if(wear>.64){
        const x=a.x+vx*split+ox*nick,y=a.y+vy*split+oy*nick;
        p.beginPath();p.moveTo(x,y);
        for(let s=1;s<=4;s++){
          const l=nick+s*(2+nick*.55),t=(rnd()-.47)*.088;
          p.lineTo(x+ox*l+vx*t,y+oy*l+vy*t);
        }
        p.strokeStyle="#0b081696";p.lineWidth=1.14;p.stroke();
      }
    }
    if(wear>.69){
      wornJoint(p,a,vx,vy,len,ox,oy,split,wear,step,(near.strength+far.strength)*.5,seed^0x461c38a7);
    }
  };
  for(let j=0;j<rows;j++){
    for(let i=0;i<cols;i++){
      const k=j*cols+i,v=j*stride+i;
      if(j)edge(vertices[v],vertices[v+1],grid[k],grid[k-cols]);
      if(i)edge(vertices[v],vertices[v+stride],grid[k-1],grid[k]);
    }
    if(touchUI&&j%5===4){p.restore();yield;resume()}
  }
  p.restore();
}
// Directional roughness reconstructed once for the whole floor. This is
// a continuous surface in world coordinates rather than a per-room decal.
function honedStone(q,w,h){
  let seed=973;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const pix=q.createImageData(w,h),a=pix.data;
  const noise=Float32Array.from({length:w*h},()=>rnd()-.5);
  const read=(x,y)=>noise[(y&(h-1))*w+(x&(w-1))];
  const height=(x,y,s)=>{
    const i=Math.floor(x/s),j=Math.floor(y/s);
    let u=x/s-i,v=y/s-j;
    u=u*u*(3-2*u);v=v*v*(3-2*v);
    const m=i*s,n=j*s;return (read(m,n)*(1-u)+read(m+s,n)*u)*(1-v)+(read(m,n+s)*(1-u)+read(m+s,n+s)*u)*v;
  };
  // Split the broad stone along layers. The chipped lips, small pores
  // and tool marks use the same continuous coordinates across the joints.
  const stone=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const grain=height(x,y,4),tooth=height(x,y,2);
    const bedding=height(x,y,32)+height(x,y,16)*.53+height(x,y,8)*.23+grain*.105;
    const seam=clamp((bedding+.075)*13,0,1);
    const z=bedding*19+seam*8+grain*4+tooth*3+read(x,y)*1.45;
    // Expose porous stone along the softer strata. Deep pits cluster
    // together instead of spreading high-frequency noise over the art.
    const weak=clamp((.18-Math.abs(bedding+.14))*5.8+tooth*.5,0,1);
    const pits=clamp((grain*.7+read(x,y)*.46+tooth*.58-.2)*4.8,0,1);
    stone[y*w+x]=z-weak*(5.4+15*pits);
  }
  const sample=(x,y)=>stone[(y&(h-1))*w+(x&(w-1))];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=y*w+x,z=stone[k],grain=read(x,y);
    const slope=sample(x-1,y+1)-sample(x+1,y-1);
    const ridge=sample(x-3,y+3)-sample(x+3,y-3);
    const pit=Math.max(0,(sample(x-2,y)+sample(x+2,y)+sample(x,y-2)+sample(x,y+2))*.25-z);
    const tone=128+grain*32+(z-4)*.68+clamp(slope*3.72+ridge*1.36,-54,54)-pit*2.8;
    // Dust sits in the deeper pockets. Keep the high ridges clean.
    const dust=clamp((-z-4)*.093,0,1)*clamp(.44+pit*.16,0,1);
    a[k*4]=tone-24*dust;a[k*4+1]=tone-36*dust;a[k*4+2]=tone-48*dust;a[k*4+3]=255;
  }
  q.putImageData(pix,0,0);
}
function polishStone(p,area,level){
  p.save();
  const {left,top,right,bottom}=area;
  const grain=scenicPlate("worn-stone",512,256,honedStone);
  const pattern=grain&&p.createPattern(grain,"repeat");
  if(pattern){
    p.globalCompositeOperation="overlay";p.globalAlpha=.68;
    p.fillStyle=pattern;p.fillRect(left,top,right-left,bottom-top);
  }
  p.globalAlpha=1;p.globalCompositeOperation="soft-light";
  p.fillStyle=["#a1846e","#6b8194","#75816a","#8c6a53","#7896ac","#746a8b","#834a44"][level];
  p.fillRect(left,top,right-left,bottom-top);p.restore();
}

function cutAbyss(p,map,level){
  // Mask only non-walkable runs. Internal pillars retain a floor.
  p.beginPath();
  for(let y=0;y<MAZE_ROWS;y++){
    let start=-1;
    for(let x=0;x<=MAZE_COLS;x++){
      const k=tileIndex(x,y);
      const empty=x<MAZE_COLS&&!map.cells[k]&&map.features[k]!==1;
      if(empty&&start<0)start=x;
      else if(!empty&&start>=0){
        p.rect(start*TILE,y*TILE,(x-start)*TILE,TILE);start=-1;
      }
    }
  }
  p.clip();
  p.clearRect(0,0,WORLD_W,WORLD_H);

}
// Nine independent 418px panels. Only the current floor's masks are retained.
function reliefAtlas(){
  const a=art.reliquary;
  return a?.complete&&a.naturalWidth===1254&&a.naturalHeight===1254?a:null;
}
let reliefLevel=-1,reliefDensity=0;
function hasSeal(n){return n.form==="landing"||n.form==="nave"}
// The atlas supplies relief information for the stonework.
function floorcraftAtlas(){
  const a=art.floorcraft;
  return a?.complete&&a.naturalWidth===1254&&a.naturalHeight===1254?a:null;
}
// Guide long cuts by the actual motif. Their centre lines describe the
// route of the tool; only the depth profile is used on the floor.
function carvingRibs(q,id,w,h){
  if(typeof Path2D==="undefined"||!Path2D.prototype.addPath||(id!==1&&id!==4&&id!==8&&id!==12))return null;
  const path=new Path2D(),fine=new Path2D();
  const ellipse=(p,x,y,a,b,angle=0,start=0,end=2*Math.PI)=>{
    p.moveTo(x+Math.cos(angle)*a*Math.cos(start)-Math.sin(angle)*b*Math.sin(start),
             y+Math.sin(angle)*a*Math.cos(start)+Math.cos(angle)*b*Math.sin(start));
    p.ellipse(x,y,a,b,angle,start,end);
  };
  if(id===12){
    // The pinions share a shoulder and taper out individually.
    path.moveTo(27,210);path.bezierCurveTo(66,146,80,104,139,90);
    path.bezierCurveTo(196,76,239,65,289,22);
    path.bezierCurveTo(260,81,203,106,136,116);
    path.bezierCurveTo(105,120,78,163,61,190);
    for(let i=0;i<9;i++){
      const t=i/8,a=.02+1.44*t;
      const x=98+193*Math.cos(a),y=74+195*Math.sin(a);
      const bx=157-86*t,by=113+62*t;
      path.moveTo(bx,by);path.quadraticCurveTo(x-36*t,y+33*(1-t),x,y);
      path.quadraticCurveTo(x-25*t+2,y+62*(1-t)+5,bx-15,by+10);
      fine.moveTo(bx+8,by+5);fine.quadraticCurveTo(x-56*t-23,y+26*(1-t),x-13*(1-t),y-11*t+5);
    }
    for(let i=0;i<5;i++){
      const x=68+i*15,y=174-i*11;
      path.moveTo(x,y);path.quadraticCurveTo(x+4,y+41,x+30-i,y+19-i);
      path.quadraticCurveTo(x+14,y+13,x+13,y-8);
    }
  }else if(id===4){
    // Broken rose window. Leave one sector open and chip the outer ribs.
    const x=150,y=151;
    for(const r of [18,30,102,110,133])ellipse(r===110?fine:path,x,y,r,r,0,.61,5.99);
    for(let i=1;i<=10;i++){
      const a=i*Math.PI/6,c=Math.cos(a),s=Math.sin(a);
      const pt=(r,v)=>[x+r*c-v*s,y+r*s+v*c];
      path.moveTo(...pt(30,0));path.bezierCurveTo(...pt(64,-13),...pt(79,-31),...pt(101,0));
      path.bezierCurveTo(...pt(79,31),...pt(64,13),...pt(30,0));
      ellipse(fine,...pt(79,0),10,8,a);
      ellipse(path,...pt(120,0),7,13,a);
      fine.moveTo(...pt(31,9));fine.lineTo(...pt(98,26));
    }
  }else if(id===8){
    // Cut concentric ripples around the lotus without a surrounding disk.
    for(const [x,y,r] of [[86,189,38],[140,223,25],[219,120,16]]){
      for(let i=-3;i<=3;i++){
        const a=i*.47,s=Math.sin(a),c=Math.cos(a),tx=x+s*r,ty=y-c*r;
        path.moveTo(x,y);
        path.quadraticCurveTo(x+s*r*.62-c*r*.22,y-c*r*.62-s*r*.22,tx,ty);
        path.quadraticCurveTo(x+s*r*.62+c*r*.22,y-c*r*.62+s*r*.22,x,y);
      }
      ellipse(fine,x,y,r*.91,r*.28,0,-.15,3.35);
    }
    for(let j=0;j<5;j++){
      const r=14+j*13;
      ellipse(j%2?fine:path,166,134,r,r*.55,-.24,.28+j*.15,4.55-j*.23);
      ellipse(fine,166,134,r+4,r*.55+4,-.24,4.47,5.97-j*.16);
    }
    for(const j of [0,1,2])ellipse(j===1?fine:path,116,182,83+j*13,49+j*8,-.23,-.53,1.10-j*.13);
  }else{
    // Peacock crest, folded wing and the eyes in the trailing feathers.
    path.addPath(new Path2D("M30 190 Q80 164 96 137 Q125 94 177 113 C208 120 214 101 197 80 C175 48 206 19 233 41 L255 53 L230 56 C193 61 256 107 211 154 Q191 177 147 175 Q94 175 52 212 M190 127 C158 99 120 126 94 161 Q169 164 190 127 Z"));
    fine.addPath(new Path2D("M196 125 Q223 121 207 82 M169 133 Q148 147 116 151 M182 138 Q169 153 145 158"));
    for(let i=0;i<5;i++){
      const x=55+36*i,y=228+24*Math.sin(i*.88)-8*i;
      const bx=111+i*19,by=171-i*2;
      path.moveTo(bx,by);path.quadraticCurveTo(x-18,y-20,x,y);
      path.quadraticCurveTo(x+26,y-2,bx+8,by+1);
      ellipse(fine,x+6,y-12,6,9,.42);
    }
    ellipse(path,220,46,3,3);
    for(const r of [91,99])ellipse(fine,184,93,r,r,0,2.79,4.65);
  }
  q.save();q.scale(w/304,h/304);q.fillStyle="#000";q.fillRect(0,0,304,304);q.lineCap="round";q.lineJoin="round";
  for(const [line,size] of [[path,1],[fine,.57]]){
    for(const [width,tone] of [[6.4,18],[5.1,63],[3.8,111],[2.45,176],[1.08,251]]){
      q.strokeStyle="rgb("+tone+","+tone+","+tone+")";q.lineWidth=width*size;q.stroke(line);
    }
  }
  q.restore();
  return q.getImageData(0,0,w,h).data;
}
// Cut each motif below the polished plane. Height is measured in panel
// pixels; zero is intact stone. Scratch arrays are shared across panels.
let floorHeights;
function temperPanel(q,w,h,id,sx,sy,accent=false,refine=false){
  let pic;
  try{pic=q.getImageData(0,0,w,h)}catch{return false}
  const a=pic.data,size=w*h;
  const res=w/304;
  if(!floorHeights||floorHeights.lum.length<size){
    floorHeights={lum:new Uint8Array(size),H:new Float32Array(size),
      field:new Float32Array(size),dist:new Float32Array(size)};
  }
  const {lum,H,field,dist}=floorHeights;
  const wet=id===8||id===9,seal=id===16,metal=id===2||id===11||id===12||seal;
  const round=seal||id===11||id===5||id===1;
  const threshold=[131,142,94,110,105,171,146,105,89,109,110,119,125,135,139,148,87][id];
  // Broad, low-contrast subjects lose their silhouette in the window shafts.
  const faint=accent&&(id===0||id===2||id===3||id===5||id===9||id===13);
  const gain=faint ? .78 : .58,peak=faint ? 51 : 36;
  H.fill(0,0,size);field.fill(-95,0,size);dist.fill(8*res,0,size);
  // Recover continuous shapes instead of embossing every bright grain
  // of the reference. A wider first pass removes isolated specks.
  for(let i=0,k=0;i<size;i++,k+=4){
    const r=a[k],g=a[k+1],b=a[k+2];
    const c=Math.max(r,g,b)-Math.min(r,g,b);
    lum[i]=Math.min(255,(r*3+g*6+b)*.1+c*(id===1||id===4||id===10 ? .57 : .27));
  }
  for(let y=3;y<h-3;y++)for(let x=3;x<w-3;x++){
    const i=y*w+x;
    const near=lum[i-1]+lum[i+1]+lum[i-w]+lum[i+w];
    const diagonals=lum[i-w-1]+lum[i-w+1]+lum[i+w-1]+lum[i+w+1];
    const far=lum[i-3]+lum[i+3]+lum[i-3*w]+lum[i+3*w];
    field[i]=(lum[i]*4+near*2+diagonals+far)*.05-threshold;
  }
  const ribs=carvingRibs(q,id,w,h);
  if(!ribs){
    // Subpixel contour distance, then a pair of chamfer sweeps. The cutting
    // tool has constant width even where the original contrast varies.
    for(let y=3;y<h-3;y++)for(let x=3;x<w-3;x++){
      const i=y*w+x,f=field[i];
      const gx=field[i+1]-field[i-1],gy=field[i+w]-field[i-w];
      const g2=gx*gx+gy*gy;
      if(g2>100&&4*f*f<g2*2.25)dist[i]=Math.abs(f)*2/Math.sqrt(g2);
    }
    for(let i=w+1;i<size-w-1;i++)dist[i]=Math.min(dist[i],dist[i-1]+1,dist[i-w]+1,dist[i-w-1]+1.414,dist[i-w+1]+1.414);
    for(let i=size-w-2;i>w;i--)dist[i]=Math.min(dist[i],dist[i+1]+1,dist[i+w]+1,dist[i+w+1]+1.414,dist[i+w-1]+1.414);
  }
  const chips=new Float32Array(1024);
  let seed=527+id*359;
  for(let i=0;i<chips.length;i++)chips[i]=((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296-.5;
  function wear(x,y){
    const i=x|0,j=y|0,k=i+j*32,u=x-i,v=y-j;
    return (chips[k]*(1-u)+chips[k+1]*u)*(1-v)+(chips[k+32]*(1-u)+chips[k+33]*u)*v;
  }
  const depth=seal?2.55:wet?3.6:3.9;
  // Measure local contrast at the same scale in the original atlas at
  // every density. Reuse field after the distance sweeps, never moving
  // the contours or adding colour from the reference to the stone.
  const detailPass=refine&&!ribs;
  const radius=Math.min(5,Math.max(2,Math.round(w/(seal?414:303)*2.2)));
  const row=radius*w;
  for(let y=5;y<h-5;y++)for(let x=5;x<w-5;x++){
    const i=y*w+x;
    // Outside a traced groove leave exactly the original slab. This also
    // skips the weathering calculation for most high-density samples.
    if(ribs&&!ribs[4*i])continue;
    const u=(x-w*.5)/(147*res),v=(y-h*.5)/(147*res);
    const d=u*u+v*v-(round?0:.59)*u*u*v*v;
    if(d>=1)continue;
    const erosion=wear(x/(47*res)+9,y/(47*res)+11)+.47*wear(x/(11*res),y/(11*res));
    const edge=clamp((1-d)*6,0,1);
    const strength=edge*(seal?1:clamp((.87-d)*2.95+erosion*.91,0,1));
    const f=field[i],s=(f>0?dist[i]:-dist[i])/res;
    if(ribs){
      const groove=ribs[4*i]/255;
      const abrasion=clamp(.52+erosion*.22,.33,.78);
      // The shoulders of a cut catch the light. Break the two lips
      // irregularly, leaving the original slab untouched between strokes.
      const lip=4*groove*(1-groove);
      const chip=clamp((lum[i]-threshold-f)*.013,-.36,.36);
      const nick=clamp((chips[(i+17*y)&1023]-.32)*2,0,.35);
      H[i]=-strength*Math.max(0,groove*depth*(.68+abrasion*.52)+lip*(chip+nick))*res;
      continue;
    }
    // Bevel down from the uncut lip, seat the groove, then leave a
    // lower island of stone inside it. Width varies with wear, not colour.
    const wall=clamp((s+2.15+erosion*.52)*.41,0,1);
    const core=clamp((s-.64)*.32,0,1);
    const face=clamp(1.32-f*.009,.57,1.36);
    const channel=wall*(depth*(1-core)+face*core);
    const cut=clamp((f+threshold-lum[i])*.021,-.62,.74);
    const tool=clamp(1+erosion*.28,.68,1.12);
    const detail=clamp((f+threshold-48)*.019,0,1);
    // Retain continuous shallow modelling between the main grooves.
    const height=clamp((144-f-threshold)*.023+cut*.68,0,2.75);
    const weight=seal ? .27 :clamp(.28+dist[i]*.053/res,.28,.62);
    H[i]=-strength*Math.max(0,height*(1-weight)+channel*tool*weight+cut*.18*detail)*res;
    if(detailPass){
      const surround=(lum[i-radius]+lum[i+radius]+lum[i-row]+lum[i+row]+
        lum[i-row-radius]+lum[i-row+radius]+lum[i+row-radius]+lum[i+row+radius])*.125;
      const contrast=f+threshold-surround;
      // Suppress fine grain and bound the response on strong edges.
      const local=contrast*Math.min(1,Math.abs(contrast)*.13);
      const high=accent?clamp((f+threshold*.29)*gain,0,peak)*.85:0;
      field[i]=strength*(high+clamp(local*(seal ? .96 : faint ? 1.39 : 1.05),-31,39));
    }
  }
  const len=Math.hypot(sx,sy),lx=sx/len,ly=sy/len;
  const ray=s=>Math.round(lx*s)-w*Math.round(ly*s);
  const step1=ray(1.5),step2=ray(3),step3=ray(6*res),border=Math.ceil(6*res);
  const stride=w*3;
  a.fill(0);
  for(let y=border;y<h-border;y++)for(let x=border;x<w-border;x++){
    const i=y*w+x,k=i*4,z=H[i];
    if(!z&&!H[i+step1]&&!H[i+step2]&&!H[i+step3]&&!H[i-1]&&!H[i+1]&&!H[i-w]&&!H[i+w])continue;
    const nx=(H[i-1]-H[i+1])*.4+(H[i-3]-H[i+3])*.033;
    const ny=(H[i+w]-H[i-w])*.4+(H[i+stride]-H[i-stride])*.033;
    const inv=1/Math.sqrt(1+nx*nx+ny*ny),slope=nx*lx+ny*ly;
    // Sample the horizon towards the window: nearby crests cast a short
    // shadow even onto otherwise perfectly flat patches of paving.
    const horizon=Math.max((H[i+step1]-z)*.67,(H[i+step2]-z)/3,(H[i+step3]-z)/(6*res));
    const shadow=clamp((horizon-.53)*1.05,0,1);
    const cavity=clamp((H[i-3]+H[i+3]+H[i-stride]+H[i+stride])*.25-z,0,2);
    const diffuse=(.57+.822*slope)*inv-.57;
    const half=(.886+.463*slope)*inv;
    const spec=clamp((half-.922)*12.8,0,1);
    const sheen=spec*spec*(metal?73:wet?67:58)*(1-shadow);
    const rim=ribs&&z>-.8*res?Math.max(0,slope)*(1-shadow)*32:0;
    // Worn high points reflect the window only on the light-facing lip.
    let bounce=0;
    if(detailPass&&z<0){
      const incident=clamp(.84+.46*slope,.42,1.1);
      bounce=field[i]*(field[i]>0?incident*(1-.91*shadow):1-.51*shadow);
    }
    // Keep the bevel readable without painting flat areas of the panel.
    const response=refine
      ? (diffuse*222-shadow*82-32*cavity+sheen*.92+rim)+z*(9/res)+bounce
      : diffuse*198-shadow*70-30*cavity+z*7+sheen+rim;
    if(response<0){
      a[k]=5;a[k+1]=6;a[k+2]=10;a[k+3]=Math.min(232,-response*1.52);
    }else{
      a[k]=seal?250:226;a[k+1]=seal?214:222;a[k+2]=seal?155:214;
      a[k+3]=Math.min(247,response*2.09);
    }
  }
  q.putImageData(pic,0,0);
  return true;
}
function floorPanel(atlas,id,sx,sy,side,accent,refine){
  const x=Math.round(sx*2),y=Math.round(sy*2);
  return scenicPlate("floor-panel-"+id+"-"+x+"-"+y+"-"+side,side,side,(q,w,h)=>{
    const u=5+Math.floor(id%4*313.5),v=5+Math.floor(id/4)*313.5;
    if(refine)q.imageSmoothingQuality="high";
    q.drawImage(atlas,u,v,303,303,0,0,w,h);
    if(!temperPanel(q,w,h,id,x*.5,y*.5,accent,refine))q.clearRect(0,0,w,h);
  },true);
}
function roomCuts(n,level,atlas,density){
  const cuts=[],turn=level%2,shift=(n.slot+level)%3-1;
  const lay=(id,x,y,width,height,angle,opacity)=>{
    const ca=Math.cos(angle),sa=Math.sin(angle),w=Math.abs(width),h=Math.abs(height);
    const vector=id===1||id===4||id===8||id===12;
    const refine=level>0;
    const cap=touchUI?(slowMobile||terrainReduced?304:vector?608:refine?552:448):vector?768:refine?736:544;
    const side=clamp(8*Math.ceil(Math.max(w,h)*density*(refine?1.07:1)/8),304,cap);
    const tile=floorPanel(atlas,id,(ca-sa)*Math.sign(width),(ca+sa)*Math.sign(height),side,refine&&!vector,refine);
    const reflectance=refine ? (vector ? .25 : .24) : .27;
    if(tile)cuts.push({tile,x,y,width,height,angle,reflectance,opacity:Math.min(1,opacity*1.16),
      rx:(Math.abs(ca)*w+Math.abs(sa)*h)*.5,ry:(Math.abs(sa)*w+Math.abs(ca)*h)*.5});
  };
  switch(n.form){
    case "cloister":
      if(turn){
        // A broken acanthus frieze turns around opposing column bases.
        lay(0,131,-76,329,302,.28,.68);
        lay(0,-131,76,329,302,Math.PI+.28,.62);
        lay(14,-62,-135,194,157,.41,.52);
      }else{
        lay(1,0,-10,414,382,shift*.1,.78);
        lay(14,203,122,192,157,-.16,.59);
      }
      break;
    case "chapel":
      if(turn){
        // The broken side of the window faces into the aisle.
        lay(4,84,-44,383,370,.12+shift*.09,.9);
      }else lay(5,44,-26,362,366,0,.7);
      break;
    case "gallery":
      if(turn){
        lay(13,-22*shift,-10,471,399,shift*.17,.78);
        lay(14,249,53,184,140,.28,.51);
      }else{
        for(const side of [-1,1])lay(12,side*161,0,side*329,312,side*.12,.76);
      }
      break;
    case "basin":
      // The shallow shore is deliberately off centre, with stones underfoot.
      if(turn){
        lay(9,-23,24,516,428,-.2,.79);
        lay(8,171,-87,-290,253,.26,.59);
      }else{
        lay(8,-37,18,573,481,.09*shift,.82);
        lay(14,203,-101,211,165,-.15,.52);
      }
      break;
    case "archives":
      if(turn){
        lay(10,69,-37,472,440,-.13+shift*.1,.78);
        lay(15,-60,130,188,170,.24,.8);
      }else{
        lay(11,77,3,408,407,.32*shift,.77);
        lay(15,-143,-122,219,184,-.32,.7);
      }
      break;
    case "switchback":
      // Alternate wood and inlaid stone across the two offset landings.
      if(turn){
        lay(7,0,0,469,530,0,.8);
        for(const s of [-1,1])lay(6,s*192,s*105,264,268,0,.61);
      }else{
        lay(6,0,0,525,483,-.08,.62);
        for(const s of [-1,1])lay(7,s*189,s*111,286,295,Math.PI/2,.68);
      }
      break;
    case "rift":
      lay(3,-51,4,541,480,turn?1.5:-.1,.65);
      break;
  }
  return cuts;
}
function paintReliefs(p,atlas,level,map,density){
  if(reliefLevel!==level||reliefDensity!==density){
    scenicPlates.delete("seal");reliefLevel=level;reliefDensity=density;
    for(const k of scenicPlates.keys())if(k.startsWith("floor-panel-")||k.startsWith("seal-cut-"))scenicPlates.delete(k);
  }
  // Transfer the highlights into the paving itself. The dark values and
  // joints of the material remain continuous, including through the wings.
  const refine=level>0;
  const side=clamp(8*Math.ceil(452*density/8),304,touchUI?(refine&&!slowMobile&&!terrainReduced?552:432):refine?680:528);
  const sealSide=refine?Math.max(414,side):414;
  const seal=scenicPlate("seal",sealSide,sealSide,(q,w,h)=>{
    if(refine)q.imageSmoothingQuality="high";
    const u=418*(level%3)+2,v=418*Math.floor(level/3)+2;
    q.drawImage(atlas,u,v,414,414,0,0,w,h);
    q.globalCompositeOperation="multiply";
    q.globalAlpha=.72;q.drawImage(atlas,u,v,414,414,0,0,w,h);
    q.globalAlpha=1;
    const fade=q.createRadialGradient(w*.5,h*.5,w*70/414,w*.5,h*.5,w*.5);
    fade.addColorStop(0,"#000");fade.addColorStop(.6,"#000e");fade.addColorStop(.84,"#0009");fade.addColorStop(1,"#0000");
    q.globalCompositeOperation="destination-in";q.fillStyle=fade;q.fillRect(0,0,w,h);
  });
  if(!seal)return false;
  for(const n of map.nodes)if(hasSeal(n)){
    const d=n.form==="landing"?413:452;
    const carving=scenicPlate("seal-cut-"+n.flip,side,side,(q,w,h)=>{
      if(refine)q.imageSmoothingQuality="high";
      const u=418*(level%3)+2,v=418*Math.floor(level/3)+2;
      q.drawImage(atlas,u,v,414,414,0,0,w,h);
      if(!temperPanel(q,w,h,16,n.flip,1,false,refine))q.clearRect(0,0,w,h);
    },true);
    p.save();p.translate(n.x,n.y);p.scale(1,.89);
    const opacity=n.form==="landing" ? .95 : level===0 ? .48 : .54;
    p.globalAlpha=opacity*.39;
    p.globalCompositeOperation="overlay";p.drawImage(seal,-d/2,-d/2,d,d);
    p.globalAlpha=opacity*[.36,.275,.34,.315,.265,.345,.325][level]*(refine ? .81 : 1);
    p.globalCompositeOperation="lighter";p.drawImage(seal,-d/2,-d/2,d,d);
    if(carving){
      p.globalAlpha=refine?Math.min(1,opacity*1.12):opacity;p.globalCompositeOperation="overlay";
      p.drawImage(carving,-d/2,-d/2,d,d);
      p.globalAlpha=(refine ? .32 : .42)*opacity;p.globalCompositeOperation="source-over";
      p.drawImage(carving,-d/2,-d/2,d,d);
    }
    p.restore();
  }
  return true;
}

// The nave and ruined side chapels share one horizontal projection.
// Compose a continuous floor first. Silhouettes and masonry are registered
// to each room so they stay in place when the camera crosses a threshold.
const chapelLayouts=new WeakMap();
const votives=[
  [[45,348],[362,33]],[[365,41]],[[335,149]],
  [[355,47]],[[45,165],[349,312]],[[338,60]],
  [[66,355]],[[298,122],[41,285]],[[309,167]]
];
function chapelFragment(a,id){
  return scenicPlate("chapel-"+id,408,408,(q,w,h)=>{
    const u=id%3*418+5,v=Math.floor(id/3)*418+5;
    q.drawImage(a,u,v,w,h,0,0,w,h);
    // Fade into the same foundation on all four sides. The broken edges
    // overlap at different angles; no square patches or mirrored borders.
    q.globalCompositeOperation="destination-in";
    for(const vertical of [true,false]){
      const g=q.createLinearGradient(0,0,vertical?0:w,vertical?h:0);
      for(const [s,c] of [[0,"#0000"],[.04,"#0003"],[.105,"#000c"],[.17,"#000"],[.80,"#000"],[.92,"#0009"],[.98,"#0001"],[1,"#0000"]])g.addColorStop(s,c);
      q.fillStyle=g;q.fillRect(0,0,w,h);
    }
    const fade=q.createRadialGradient(204,204,156,204,204,251);
    fade.addColorStop(0,"#000");fade.addColorStop(.69,"#000c");fade.addColorStop(1,"#0000");
    q.fillStyle=fade;q.fillRect(0,0,w,h);
  });
}
function chapelLayout(map,level){
  const old=chapelLayouts.get(map);
  if(old&&old.level===level)return old;
  const ruins=[],focus=[],lights=[],used=new Set(),corners=[];
  const place=(x,y,d,id,angle,flip,opacity,main=false)=>{
    const part={x,y,d,id,angle,flip,opacity};
    (main?focus:ruins).push(part);
    for(const [u,v] of votives[id]){
      const dx=(u-209)*d*flip/408,dy=(v-209)*d/408;
      const tx=x+dx*Math.cos(angle)-dy*Math.sin(angle);
      const ty=y+dx*Math.sin(angle)+dy*Math.cos(angle);
      lights.push({x:tx,y:ty,amount:opacity*(main?.97:.68)});
    }
  };
  const pitch=17*TILE,rise=14*TILE;
  const secondary=[8,7,2,7,8,8,7],aside=[3,8,7,0,1,1,3];
  for(const n of map.nodes){
    // A single unique feature for the landing. The end of the opposite
    // aisle carries a different ruin so the same statue never faces itself.
    const exterior=[-1,1].filter(side=>!map.nodes.some(m=>m.ty===n.ty&&side*(m.x-n.x)>0));
    for(const side of [-1,1]){
      const edge=(side<0?n.left:n.right)*TILE;
      if(!exterior.includes(side)){
        if(side<0)continue;
        const m=map.nodes.find(b=>b.ty===n.ty&&b.x>n.x);
        const cx=(edge+m.left*TILE)*.5;
        place(cx,n.y-174,346,7,-.055,-n.flip,.8);
        place(cx,n.y+178,319,8,.12,n.flip,.72);
        continue;
      }
      const main=(n.number===0||n.number===1)&&side===exterior[0];
      const id=main?level:n.number===1?aside[level]:n.number===2?secondary[level]:n.number===3?7:8;
      const flip=side*([1,3,4,6].includes(id)?-1:1);
      const d=main?[364,348,391,331,348,332,364][level]:344;
      const cy=n.y+(main?[68,40,30,30,52,26,35][level]:-55*n.flip);
      const cx=edge+side*(main?139:155);
      place(cx+side*283,cy-116,380,7,side*.09,-side,.62);
      place(cx+side*258,cy+197,326,id===8?7:8,-side*.17,side,.72);
      place(cx,cy,d,id,(main?.07:.24)*side*n.flip,flip,main?.96:.83,true);
    }
    for(const sign of [-1,1]){
      const atY=n.y+sign*rise*.5;
      for(const dir of [-1,1]){
        const atX=n.x+dir*pitch*.5;
        const key=atX+"/"+atY;
        if(used.has(key))continue;
        used.add(key);
        const k=(n.slot+(sign>0?3:0)+(dir>0?2:0))%5;
        const id=[7,8,7,secondary[level],7][k];
        corners.push([atX+dir*(42-k*13),atY,347+13*k,id,dir*(k*.07-.14),sign*dir,.7]);
      }
      const edge=(sign<0?n.top:n.bottom)*TILE;
      const across=map.nodes.some(m=>m.tx===n.tx&&sign*(m.y-n.y)>0);
      if(sign<0&&across)continue;
      const y=across?atY:edge+sign*135;
      const orient=n.flip*sign;
      place(n.x-154*orient,y,339,7,sign*.08,orient,.76);
      place(n.x+148*orient,y+sign*14,337,secondary[level],-sign*.26,-orient,.76);
    }
  }
  // A narrow elbow gets one composition. Never superimpose two flights.
  for(const args of corners){
    const [x,y,d]=args;
    if(ruins.some(s=>Math.hypot(s.x-x,s.y-y)<.385*(s.d+d)))continue;
    place(...args);
  }
  const result={parts:ruins.concat(focus),lights,level};
  chapelLayouts.set(map,result);
  return result;
}
function chapelAir(key,color){
  const noise=scenicPlate("mist-bank",208,92,mistBank);
  return noise&&scenicPlate(key,208,92,(q,w,h)=>{
    q.drawImage(noise,0,0);q.globalCompositeOperation="source-in";
    q.fillStyle=color;q.fillRect(0,0,w,h);
  });
}
function drawVaultInterior(){
  const a=sceneryStone,o=floor.nodes[0],material=floor.sceneryImage;
  const t=smallMotion||slowMobile?0:visualTime;
  const {parts,lights}=chapelLayout(floor,stage);
  ctx.save();
  ctx.fillStyle="#100e18";ctx.fillRect(camera.x-16,camera.y-16,W+32,H+32);
  // Continue the actual paving courses through broken edges and into the
  // side aisles. Keep outer stone dark enough to identify the play area.
  if(material?.naturalWidth){
    const w=17*TILE,h=(stage>=1&&stage<=4?7:14)*TILE;
    const [l,u,r,b]=floorSamples[stage],iw=material.naturalWidth,ih=material.naturalHeight;
    const left=Math.floor((camera.x-16-o.x)/w+.5),top=Math.floor((camera.y-16-o.y)/h+.5);
    ctx.globalAlpha=.47;
    for(let j=top;o.y+(j-.5)*h<camera.y+H+16;j++){
      for(let i=left;o.x+(i-.5)*w<camera.x+W+16;i++){
        ctx.save();ctx.translate(o.x+i*w,o.y+j*h);ctx.scale(i%2?-1:1,j%2?-1:1);
        ctx.drawImage(material,l*iw,u*ih,(r-l)*iw,(b-u)*ih,-w*.5-.5,-h*.5-.5,w+1,h+1);
        ctx.restore();
      }
    }
  }
  for(const s of parts){
    if(!inView(s.x,s.y,s.d*.72))continue;
    const panel=chapelFragment(a,s.id);
    if(!panel)continue;
    ctx.save();ctx.translate(s.x,s.y);ctx.rotate(s.angle);ctx.scale(s.flip,1);
    // A dark contact patch under each piece prevents see-through marble.
    ctx.globalAlpha=.9;
    glow(-2,11,s.d*.63,"#08070ffc");
    ctx.globalAlpha=.78+.22*s.opacity;
    ctx.drawImage(panel,-s.d*.5,-s.d*.5,s.d,s.d);ctx.restore();
  }
  ctx.globalAlpha=1;
  ctx.fillStyle="#0a09154b";ctx.fillRect(camera.x-16,camera.y-16,W+32,H+32);
  // Warm niches and cold dust occupy the same space as the actual stone.
  const mist=slowMobile?null:chapelAir("aisle-dust","#a79db0");
  if(mist){
    const ray=scenicPlate("chapel-rays",160,288,(q,w,h)=>{
      for(const [u,r,k] of [[77,73,.36],[62,17,.4],[112,29,.47],[31,5,.35],[144,5,.21]]){
        const g=q.createLinearGradient(u-r,0,u+r,0);
        g.addColorStop(0,"#fff0");g.addColorStop(.5,"#fff4ca");g.addColorStop(1,"#fff0");
        q.globalAlpha=k;q.fillStyle=g;q.fillRect(u-r,0,r*2,h);
      }
      const f=q.createLinearGradient(0,0,0,h);
      f.addColorStop(0,"#fff0");f.addColorStop(.32,"#fff");f.addColorStop(.72,"#fff5");f.addColorStop(1,"#fff0");
      q.globalAlpha=1;q.globalCompositeOperation="destination-in";q.fillStyle=f;q.fillRect(0,0,w,h);
    });
    if(ray)for(const s of parts){
      if(s.opacity<.8||!inView(s.x,s.y,324))continue;
      ctx.save();ctx.translate(s.x,s.y);ctx.transform(1,0,-.64,1,0,0);
      ctx.globalCompositeOperation="lighter";
      ctx.globalAlpha=(s.opacity>.9?.24:.105)*(.87+.13*Math.sin(t*.56+s.y));
      ctx.drawImage(ray,-106,-s.d*.75,176,s.d*1.14);ctx.restore();
    }
  }
  ctx.globalCompositeOperation="lighter";
  for(const s of lights){
    if(!inView(s.x,s.y,98))continue;
    const flicker=.9+.06*Math.sin(t*6.1+s.y)+.04*Math.sin(t*9+s.x);
    ctx.globalAlpha=s.amount*flicker;
    glow(s.x,s.y,85,"#ff8d364e");glow(s.x,s.y,28,"#ffbb6380");
  }
  for(const n of floor.nodes){
    if(!inView(n.x,n.y,673))continue;
    const phase=n.number*1.48+t*.2;
    for(const k of [-1,1]){
      const x=(k<0?n.left:n.right)*TILE+83*k;
      if(!inView(x,n.y,390))continue;
      ctx.globalAlpha=.72;
      glow(x,n.y-66,268,skylight[stage]+"4a");
      if(mist){
        ctx.globalAlpha=.18+.06*Math.sin(phase+k);
        ctx.drawImage(mist,x-236+Math.cos(phase)*53,n.y-168*k-92,476,209);
      }
    }
  }
  ctx.restore();
}
// Broken courses are laid along the maze contour. Rubble runs right up
// to the sill, on the same side of it as the fallen statuary.
function ruinStone(p,a,u,v,w,h,k,shade){
  const samples=[[4,3,62,34],[11,41,42,24],[705,1193,88,43],[1010,366,64,30],[340,772,64,45],[737,1190,68,40]];
  const [x,y,b,d]=samples[k%samples.length];
  const cut=Math.min(w*.22,h*.34);
  p.save();p.translate(u,v);
  p.beginPath();p.moveTo(-w*.5+cut,0);p.lineTo(w*.5-cut*.44,.3);
  p.lineTo(w*.5,cut*.61);p.lineTo(w*.5-1,h-cut*.73);
  p.lineTo(w*.5-cut*1.45,h);p.lineTo(-w*.5+cut*.46,h-.8);
  p.lineTo(-w*.5,h-cut);p.lineTo(-w*.5+.2,cut*.51);p.closePath();
  p.lineWidth=1.2;p.strokeStyle="#0a070d9a";p.stroke();p.clip();
  p.drawImage(a,x,y,b,d,-w*.5,0,w,h);
  p.fillStyle=shade;p.fillRect(-w*.5,0,w,h);
  p.fillStyle="#dfc89d2a";p.beginPath();p.moveTo(-w*.5,0);p.lineTo(-w*.5+cut*1.5,0);p.lineTo(-w*.5,h*.65);p.fill();
  p.fillStyle="#edd8ad53";p.fillRect(-w*.5,0,w,1.1);
  p.fillStyle="#080511a8";p.fillRect(-w*.5,h-2.4,w,2.4);p.restore();
}
function brokenCourse(p,a,{x,y,len,side}){
  let seed=(x*67+y*139+side*407)>>>0;
  const pick=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  p.save();p.translate(x,y);p.rotate(side*PI/2);
  const shadow=p.createLinearGradient(0,-87,0,0);
  shadow.addColorStop(0,"#07060e00");shadow.addColorStop(.42,"#06050b6a");shadow.addColorStop(.74,"#03020acb");shadow.addColorStop(1,"#08060fff");
  p.fillStyle=shadow;p.fillRect(-12,-87,len+24,87);
  p.fillStyle="#0e0b11";p.fillRect(-20,-21,len+40,22);
  const count=Math.max(1,Math.round(len/57)),w=len/count;
  for(let j=0;j<count;j++){
    const u=(j+.5)*w;
    // Uneven break line and footings; the height change stays very low.
    for(let k=0;k<4;k++){
      const size=4+pick()*13;
      p.save();p.translate(u+(pick()-.5)*w,-17-pick()*26);p.rotate(pick()*2.3-.9);
      ruinStone(p,a,0,-size*.4,size*1.37,size*.77,Math.floor(pick()*6),"#0b091880");p.restore();
    }
    const depth=15+pick()*9;
    p.save();p.translate(u,-depth);p.rotate((pick()-.5)*.065);
    ruinStone(p,a,0,-7,w+1,depth+6,Math.floor(pick()*6),"#120d18a6");
    ruinStone(p,a,0,0,w,depth,Math.floor(pick()*6),side===0||side===3?"#37222833":"#1e111b6a");
    p.fillStyle="#161019c9";p.fillRect(-w*.5,depth-6,w,4);
    p.fillStyle="#bf9155a8";p.fillRect(-w*.5+1,depth-5,w-3,1.35);
    if(pick()>.57){
      p.fillStyle="#dda96466";p.fillRect(-w*.5+2,depth-3,w*.62,.85);
    }
    p.restore();
  }
  p.restore();
}
function chapelCorners(p,a,banks){
  const dim=[[0,-1],[1,0],[0,1],[-1,0]],ends=new Map();
  for(const {x,y,len,side} of banks){
    const [u,v]=dim[side];ends.set(x-v*len+(y+u*len)*WORLD_W,{len,side});
  }
  for(const {x,y,len,side} of banks){
    const prev=ends.get(x+y*WORLD_W);
    if(!prev||prev.side%2===side%2)continue;
    const cx=x+(dim[prev.side][0]+dim[side][0])*12,cy=y+(dim[prev.side][1]+dim[side][1])*12;
    const k=Math.floor((x+3*y)/TILE);
    const broad=Math.min(len,prev.len)>=104;
    ruinStone(p,a,cx,cy-15,36,35,k,"#08061186");
    ruinStone(p,a,cx,cy-16,broad?33:27,broad?31:28,k+1,"#271a2245");
    if(broad){
      // A carved rosette at the actual junction, under a broken gold rim.
      p.save();p.beginPath();p.arc(cx,cy,11,0,TAU);p.clip();
      p.drawImage(a,427,125,60,59,cx-11,cy-11,22,22);
      p.restore();
    }
  }
}
function prayerCandles(p,a,banks){
  const group=scenicPlate("votive",96,96,(q,w,h)=>{
    q.drawImage(a,665,909,96,96,0,0,w,h);
    const g=q.createRadialGradient(49,47,19,49,47,47);
    g.addColorStop(0,"#000");g.addColorStop(.57,"#000e");g.addColorStop(1,"#0000");
    q.globalCompositeOperation="destination-in";q.fillStyle=g;q.fillRect(0,0,w,h);
  });
  if(!group)return;
  for(const {x,y,len,side} of banks){
    if(len<192)continue;
    const nx=[0,1,0,-1][side],ny=[-1,0,1,0][side];
    const n=len>465?2:1;
    for(let j=0;j<n;j++){
      const u=(j+.39+.2*Math.sin(x+y+side))*len/n;
      const cx=x-ny*u+nx*25,cy=y+nx*u+ny*25;
      p.drawImage(group,cx-35,cy-34,70,70);
      glow(cx,cy,73,"#ff8b323f",p);glow(cx,cy,23,"#ffd3877a",p);
    }
  }
}
function stoneContact(p,level,{x,y,side,len}){
  p.save();p.translate(x,y);p.rotate(side*PI/2);
  const depth=side===0?67:side===2?32:47;
  const shade=p.createLinearGradient(0,0,0,depth);
  shade.addColorStop(0,"#04030bf2");shade.addColorStop(.075,"#060510ac");shade.addColorStop(.38,"#08081446");shade.addColorStop(1,"#08061100");
  p.fillStyle=shade;p.beginPath();p.moveTo(0,0);p.lineTo(len,0);
  p.lineTo(len+23,depth);p.lineTo(-23,depth);p.fill();
  // Let light from the wax sconces spill onto the same floor joint.
  if(len>=192){
    const count=len>465?2:1;
    for(let i=0;i<count;i++){
      const u=(i+.39+.2*Math.sin(x+y+side))*len/count;
      p.save();p.translate(u,0);p.scale(1,1.43);
      glow(0,-12,75,"#ffa33c3c",p);p.restore();
    }
  }
  // Chips cluster beside the foot of the wall. Never consume encounter RNG.
  let seed=(x*187+y*93+level*203+side*37)>>>0;
  const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<len/17;i++){
    const u=next()*len,v=next()**3*24;
    for(let j=0;j<3;j++){
      const dx=u+next()*20-10,dy=v+next()*7,s=next()**2*5+1;
      p.beginPath();p.moveTo(dx-s,dy);p.lineTo(dx,dy-s*.89);p.lineTo(dx+s*.9,dy-s*.55);
      p.lineTo(dx+s,dy+s*.46);p.lineTo(dx-s*.32,dy+s*.74);p.closePath();
      p.fillStyle="#100e16b9";p.fill();
      p.fillStyle=j?parapetTone+"95":skylight[level]+"a7";
      p.beginPath();p.moveTo(dx-s*.9,dy-s*.69);p.lineTo(dx+s*.8,dy-s*.58);
      p.lineTo(dx+s*.42,dy-s*.2);p.closePath();p.fill();
    }
  }
  p.restore();
}
function* buildStoneEdges(p,a,map,level,banks){
  p.save();cutAbyss(p,map,level);
  for(const bank of banks)brokenCourse(p,a,bank);
  chapelCorners(p,a,banks);
  prayerCandles(p,a,banks);
  p.restore();
  yield;
  for(const bank of banks){
    stoneContact(p,level,bank);
    if(bank.side!==0||bank.len<155)continue;
    const count=Math.ceil(bank.len/285);
    for(let j=0;j<=count;j++){
      const x=bank.x+bank.len*j/count,y=bank.y;
      const owner=map.owners[tileAt(clamp(x,bank.x+1,bank.x+bank.len-1),y+1)];
      const room=map.nodes[owner];
      const sign=room?room.flip:1;
      // A short cast shadow ties the low sill to the paving.
      p.save();p.translate(x,y);p.scale(sign,1);
      const cast=p.createLinearGradient(0,0,0,57);
      cast.addColorStop(0,"#050410cb");cast.addColorStop(.43,"#09071454");cast.addColorStop(1,"#10071900");
      p.fillStyle=cast;
      p.beginPath();p.moveTo(-18,0);p.lineTo(18,0);
      p.lineTo(-18,58);p.lineTo(-61,58);p.fill();
      p.restore();
    }
  }
}

// Do not allocate the empty outer thirds of the map at device density.
// Keep a guard band for the coping and its cast shadow.
let sceneryLeft=0,sceneryTop=0,terrainReduced=false;
function terrainBounds(map,stone){
  if(!stone)return {left:0,top:0,right:WORLD_W,bottom:WORLD_H};
  let left=WORLD_W,top=WORLD_H,right=0,bottom=0;
  for(const n of map.nodes){
    left=Math.min(left,n.left*TILE);top=Math.min(top,n.top*TILE);
    right=Math.max(right,n.right*TILE);bottom=Math.max(bottom,n.bottom*TILE);
  }
  return {left:Math.max(0,left-156),top:Math.max(0,top-216),
    right:Math.min(WORLD_W,right+156),bottom:Math.min(WORLD_H,bottom+304)};
}
function terrainDensity(){
  if(!masonryAtlas()||terrainReduced)return touchUI?.5:1;
  if(touchUI)return densePhone&&!slowMobile&&scale*dpr>1.1 ? 1.25 : 1;
  return scale*dpr>1.55 ? 1.7 : 1.5;
}
function* paintMaze(map,level,img,density,stone,relief,craft){
  const area=terrainBounds(map,stone);
  const width=Math.ceil((area.right-area.left)*density),height=Math.ceil((area.bottom-area.top)*density);
  if(scenery.width!==width)scenery.width=width;
  if(scenery.height!==height)scenery.height=height;
  const pen=scenery.getContext("2d",{alpha:true}), color=spiritColors[level];
  if(!pen||pen.isContextLost?.())return false;
  sceneryLeft=area.left;sceneryTop=area.top;
  pen.setTransform(density,0,0,density,-area.left*density,-area.top*density);
  const material=img?.naturalWidth>=950?img:null;
  if(stone&&material)yield* paveWorld(pen,material,level,area,map);
  else paintLandscape(pen,map,level,img);
  yield;
  const sculpted=relief&&paintReliefs(pen,relief,level,map,density);
  if(stone&&material)yield* layFlagstones(pen,map,level,sculpted?craft:null,density);
  const banks=landscapeBanks(map);
  if(material&&stone)polishStone(pen,area,level);
  yield;
  finishStone(pen,level,map);
  yield;
  if(stone)yield* buildStoneEdges(pen,stone,map,level,banks);

  else for(let i=0;i<banks.length;i++){
    paintBank(pen,level,banks[i]);
    if(touchUI&&i%7===6)yield;
  }
  for(const node of map.nodes){paintRoomFeatures(pen,map,level,color,[node],sculpted);yield}

  yield* paintEntrances(pen,map,color);
  return !pen.isContextLost?.();
}
function advanceScenery(map,level,img,density){
  const stone=masonryAtlas(),relief=reliefAtlas(),craft=floorcraftAtlas();
  if(!terrainJob||terrainJob.map!==map||terrainJob.img!==img||terrainJob.density!==density||terrainJob.stone!==stone||terrainJob.relief!==relief||terrainJob.craft!==craft){
    terrainJob={map,img,density,stone,relief,craft,steps:paintMaze(map,level,img,density,stone,relief,craft)};

    map.sceneryScale=0;
  }
  const deadline=Date.now()+3;
  let result, slices=0;
  do{
    result=terrainJob.steps.next();slices++;
  }while(!result.done&&(!touchUI||slices<8&&Date.now()<deadline));
  if(!result.done)return;
  terrainJob=null;
  if(result.value){map.sceneryImage=img;map.sceneryScale=density;sceneryStone=stone;sceneryRelief=relief;sceneryCraft=craft}
  else{terrainReduced=true;sceneryRetryAt=Date.now()+750}
}
function prepareScenery(map,level,img,density){
  if(sceneryLost||(map.sceneryScale===density&&map.sceneryImage===img&&sceneryStone===masonryAtlas()&&sceneryRelief===reliefAtlas()&&sceneryCraft===floorcraftAtlas())||Date.now()<sceneryRetryAt)return;
  try{
    advanceScenery(map,level,img,density);
  }catch{
    terrainJob=null;map.sceneryScale=0;terrainReduced=true;sceneryRetryAt=Date.now()+750;
  }
}
function startExpedition(){
  if(state==="home"&&hasStoredRun){
    wakeAudio();
    if(restoreExpedition())return;
    hasStoredRun=false;
  }
  begin();
}
function drawBasicTerrain(img){
  ctx.fillStyle="#100d13";ctx.fillRect(camera.x-12,camera.y-12,W+24,H+24);
  const left=Math.max(0,Math.floor((camera.x-12)/TILE)), right=Math.min(MAZE_COLS,Math.ceil((camera.x+W+12)/TILE));
  const top=Math.max(0,Math.floor((camera.y-12)/TILE)), bottom=Math.min(MAZE_ROWS,Math.ceil((camera.y+H+12)/TILE));
  try{paintLandscape(ctx,floor,stage,img)}
  catch{paintLandscape(ctx,floor,stage,null)}

  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
    const i=tileIndex(x,y), cells=floor.cells, feature=floor.features[i];
    if(cells[i])continue;
    const wall=cells[i-MAZE_COLS]||cells[i+MAZE_COLS]||cells[i-1]||cells[i+1];
    if(!wall&&feature!==1)continue;
    ctx.fillStyle=feature===1?"#4d3d49":"#332b35";
    ctx.fillRect(x*TILE+1,y*TILE+1,TILE-2,TILE-2);
  }
}
function drawArena(){
  const image=requestArt(arenas[stage]);
  const entry=stage===0&&touchUI?requestArt("openingArena"):null;
  const preview=entry?.complete&&entry.naturalWidth?entry:null;
  const img=image.complete&&image.naturalWidth?image:preview;
  const density=terrainDensity();
  prepareScenery(floor,stage,img,density);
  if(!sceneryLost&&floor.sceneryScale===density){
    try{
      if(sceneryStone)drawVaultInterior();
      ctx.drawImage(scenery,(camera.x-sceneryLeft)*density,(camera.y-sceneryTop)*density,W*density,H*density,camera.x,camera.y,W,H);
      return;
    }catch{
      floor.sceneryScale=0;terrainReduced=true;sceneryRetryAt=Date.now()+750;
    }
  }
  drawBasicTerrain(preview??img);
}
// Mist, window light and falling material belong to the scene. Only
// small cached light masks are moved. They never sample combat randomness.
const climate=[
  {fog:"#ad97bc",sun:"#ffca7a",dust:"#ffce7e",wind:13},
  {fog:"#79d7e5",sun:"#8ee9ff",dust:"#bef9ff",wind:-10},
  {fog:"#a6c879",sun:"#e0fe94",dust:"#ebffac",wind:9},
  {fog:"#db7650",sun:"#ffac5f",dust:"#ffad48",wind:-19},
  {fog:"#c5dcfa",sun:"#c3e5ff",dust:"#e9f8ff",wind:25},
  {fog:"#a88ee6",sun:"#d0b1ff",dust:"#fcddff",wind:-7},
  {fog:"#ab5770",sun:"#ff795d",dust:"#ff985e",wind:16}
];
let airLevel=-1;
function mistBank(p,w,h){
  // Curl a continuous field at several scales, then feather its silhouette.
  let seed=7573;
  const field=Float32Array.from({length:4096},()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296));
  const texel=(x,y)=>field[(x&63)+((y&63)<<6)];
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y);
    let a=x-i,b=y-j;a*=a*(3-2*a);b*=b*(3-2*b);
    return (texel(i,j)*(1-a)+texel(i+1,j)*a)*(1-b)+(texel(i,j+1)*(1-a)+texel(i+1,j+1)*a)*b;
  }
  const image=p.createImageData(w,h),data=image.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=(x+.5)/w,v=(y+.5)/h;
    const a=u*5.3+noise(u*4+5,v*3)*1.22,b=v*3.8+noise(u*5,v*2+9)*1.7;
    const d=noise(a,b)*.55+noise(a*2.1,b*2.4)*.28+noise(a*5,b*6)*.12+noise(a*11,b*13)*.05;
    const edge=Math.max(0,1-(u*2-1)**2-(v*2-1)**2);
    const i=(x+y*w)*4;
    data[i]=data[i+1]=data[i+2]=255;
    data[i+3]=255*edge*edge*clamp((d-.22)*1.82,0,1);
  }
  p.putImageData(image,0,0);
}
function airMasks(){
  if(airLevel!==stage){
    for(const key of ["cool-mist","lit-mist","daylight"])scenicPlates.delete(key);
    airLevel=stage;
  }
  const cloud=scenicPlate("mist-bank",208,92,mistBank);
  if(!cloud)return null;
  const colored=(key,color)=>scenicPlate(key,208,92,(p,w,h)=>{
    p.drawImage(cloud,0,0);p.globalCompositeOperation="source-in";
    p.fillStyle=color;p.fillRect(0,0,w,h);
  });
  const c=climate[stage];
  return {cool:colored("cool-mist",c.fog),lit:colored("lit-mist",c.sun)};
}
function drawLowMist(time){
  const masks=airMasks();
  if(!masks?.cool||!masks.lit)return;
  const c=climate[stage],cold=stage===1||stage===4;
  // Ground fog hugs the masonry, leaving the playing area open. The
  // distant layer moves less than the camera, the torch smoke rises.
  ctx.save();ctx.globalCompositeOperation="lighter";
  const stride=504;
  const drift=time*c.wind*.68-camera.x*.48;
  const offset=((drift%stride)+stride)%stride;
  for(let i=-1;i*stride+offset<W+stride;i++){
    const x=offset+i*stride,phase=i-Math.floor(drift/stride);
    const y=H*(.81+.087*Math.sin(phase*2.1+time*.21-camera.y*.003));
    ctx.globalAlpha=cold?.31:.205;
    ctx.drawImage(masks.cool,camera.x+x-407,camera.y+y-103,814,249);
  }
  if(!touchUI)for(const n of floor.nodes){
    if(!inView(n.x,n.y,424))continue;
    const rise=(time*.081+n.number*.618)%1;
    ctx.globalAlpha=.16*Math.sin(rise*PI);
    ctx.drawImage(masks.lit,n.x+n.flip*(218-65*rise)-160,n.y+80-195*rise,322,164);
  }
  ctx.restore();
}
function sunShafts(p,w,h){
  // Narrow shafts fall between the broad ones, separated by the
  // silhouette of the window tracery. Their edges open towards the floor.
  const sun=climate[stage].sun;
  for(const [x,r,strength] of [[.43,.42,.19],[.24,.082,.52],[.36,.023,.35],[.5,.115,.46],[.62,.018,.45],[.74,.063,.49],[.84,.018,.27]]){
    const g=p.createLinearGradient((x-r)*w,0,(x+r)*w,0);
    g.addColorStop(0,sun+"00");g.addColorStop(.35,sun+"ba");g.addColorStop(.55,sun);g.addColorStop(1,sun+"00");
    p.globalAlpha=strength;p.fillStyle=g;p.fillRect((x-r)*w,0,2*r*w,h);
  }
  const fade=p.createLinearGradient(0,0,0,h);
  fade.addColorStop(0,"#fff0");fade.addColorStop(.22,"#fff");fade.addColorStop(.58,"#fff9");fade.addColorStop(1,"#fff0");
  p.globalCompositeOperation="destination-in";p.globalAlpha=1;p.fillStyle=fade;p.fillRect(0,0,w,h);
}
function clerestory(n,time){
  const side=n.flip,sky=climate[stage].sun;
  const phase=time*.48+n.number*2.32,strength=.87+.13*Math.sin(phase);
  const boss=n.form==="nave";
  ctx.save();ctx.translate(n.x,n.y);ctx.scale(side,1);
  ctx.globalCompositeOperation="lighter";
  ctx.globalAlpha=(boss?.49:.9)*strength;
  glow(220,-188,261,sky+"65");
  const beam=scenicPlate("daylight",192,320,sunShafts);
  if(beam){
    ctx.save();ctx.transform(1,0,-.64,1,0,0);
    ctx.globalAlpha=(boss?.18:.47)*strength;
    ctx.drawImage(beam,-66+4*Math.sin(phase),-399,327,623);
    ctx.restore();
  }
  if(!smallMotion){
    ctx.fillStyle="#fff9ce";
    for(let i=0;i<(touchUI?12:26);i++){
      const t=(time*(.042+i%3*.013)+i*.38197)%1;
      const y=114-t*395,x=-6+(i*47%218)-y*.64+Math.sin(time*.83+i)*12;
      ctx.globalAlpha=(.5+.43*Math.sin(phase*3+i*4))*Math.sin(t*PI);
      if(i%6===0)glow(x,y,9,sky+"bb");
      ctx.fillRect(x,y,1.35+i%2*.6,2.3);
    }
  }
  ctx.restore();
}

function castOnStone(entity,time){
  const hero=entity===player,id=hero?"hero":entity.id;
  if(entity.anchored||slowMobile&&!hero&&!entity.boss)return;
  const img=hero?art.hero:spriteImage();
  if(!img?.complete||!img.naturalWidth||!img.naturalHeight)return;
  const frame=hero?[0,0,img.naturalWidth,img.naturalHeight]:beasts[id].frame;
  const lit=illuminated(id,img,frame,hero?"#ffe6a7":entity.color);
  if(!lit)return;
  const memo=litArt.get(id);
  if(!memo.shadow){
    const sheet=document.createElement("canvas");
    sheet.width=Math.ceil(lit.width/2);sheet.height=Math.ceil(lit.height/2);
    const pen=sheet.getContext("2d");
    if(!pen||pen===ctx||pen.isContextLost?.())return;
    pen.drawImage(lit,0,0,sheet.width,sheet.height);pen.globalCompositeOperation="source-in";
    const ink=pen.createLinearGradient(0,0,0,sheet.height);
    ink.addColorStop(0,"#03020a33");ink.addColorStop(.5,"#040309b3");ink.addColorStop(1,"#02010af5");
    pen.fillStyle=ink;pen.fillRect(0,0,sheet.width,sheet.height);
    sheet.addEventListener("contextlost",()=>memo.shadow=null);
    memo.shadow=sheet;
  }
  const {x,y}=entity,face=hero?(Math.cos(entity.a)>.07?-1:1):entity.face;
  const h=(hero?77:beasts[id].size*(entity.elite?1.1:1))+6,w=h*lit.width/lit.height;
  const room=floor.nodes[floor.owners[tileAt(x,y)]];
  const rake=room?room.flip*.32-(x-room.x)*.0012:.34;
  const suspended=id==="eye"||id==="archer",length=entity.boss?.39:.61;
  ctx.save();ctx.translate(x,y+4);
  if((stage===1||stage===4)&&!slowMobile){
    ctx.save();ctx.transform(face,0,.04,-.69,0,suspended?6:2);
    ctx.globalAlpha=stage===1?.33:.16;
    const bands=touchUI?3:6,sh=lit.height/bands,dh=h/bands;
    for(let i=0;i<bands;i++){
      const offset=Math.sin(y*.15+i*1.2+time*3)*(1-i/bands)*2.8;
      ctx.drawImage(lit,0,i*sh,lit.width,sh,-w*.5+offset,dh*i-h*.92,w,dh);
    }
    ctx.restore();
    if(hero&&stage===1&&entity.moving&&!smallMotion){
      const k=time*2%1;
      ctx.beginPath();ctx.ellipse(0,0,17+32*k,6+12*k,0,0,TAU);ctx.strokeStyle="#bceaff";ctx.lineWidth=1.1;ctx.globalAlpha=.59*(1-k);ctx.stroke();
    }
  }
  ctx.globalAlpha=suspended?.42:stage===1?.41:.77;
  ctx.transform(face,0,rake,-length,0,suspended?5:0);
  ctx.drawImage(memo.shadow,-w*.5,-h*.91,w,h);
  ctx.restore();
}
function wetLight(){
  if(slowMobile)return;
  ctx.save();ctx.globalCompositeOperation="lighter";
  for(const orb of orbs)if(inView(orb.x,orb.y,70)){
    glow(orb.x,orb.y+6,54,"#ff783b46");
    oval(orb.x,orb.y+8,11,3,"#ffb46150");
  }
  for(const f of fx){
    if(!inView(f.x,f.y,160))continue;
    if(f.type==="slash"){
      ctx.globalAlpha=clamp(f.life/f.max,0,1);
      glow(f.x+Math.cos(f.a)*f.r*.64,f.y+Math.sin(f.a)*f.r*.64,106,f.perfect?"#ffd87469":"#ff712d56");
    }
  }
  for(const trace of weaponTraces){
    if(!inView(trace.x,trace.y,150))continue;
    ctx.globalAlpha=clamp(trace.time/trace.max,0,1);
    glow(trace.x,trace.y,clamp(trace.r,58,137),trace.color+"31");
  }
  ctx.restore();
}
// Lighting stays in world space below telegraphs, so a dark corner never hides a tell.
const firePositions=new WeakMap();
function drawFirelight(time,color){
  if(smallMotion||slowMobile||!floor.sceneryScale)return;
  let fires=firePositions.get(floor);
  if(!fires){
    fires=[];
    for(const n of floor.nodes)for(let y=n.top;y<n.bottom;y++)for(let x=n.left;x<n.right;x++){
      const k=tileIndex(x,y),type=floor.features[k];
      if(type===3){
        if(!floor.cells[k+Math.sign(n.tx-x)]||!floor.cells[k+Math.sign(n.ty-y)*MAZE_COLS])continue;
      }else if(type!==1||n.form!=="nave")continue;
      fires.push({x:x*TILE+26,y:y*TILE+(type===3?8:6)});
    }
    firePositions.set(floor,fires);
  }
  ctx.save();ctx.globalCompositeOperation="lighter";
  for(const {x,y} of fires){
    if(!inView(x,y,96))continue;
    const t=time*7+x*.31+y*.83,f=Math.sin(t)+.5*Math.sin(2.27*t);
    glow(x,y-11,76+f*9,color+"48");
    if(!touchUI){
      const u=(time*.31+x*.01)%1;
      const haze=chapelAir("incense","#e3af82");
      if(haze){
        ctx.globalAlpha=.28*Math.sin(u*PI);
        ctx.drawImage(haze,x-64-29*u,y-72-97*u,127,92);ctx.globalAlpha=1;
      }
    }
    for(let i=-1;i<=1;i++){
      const a=x+i*7,v=t+i*4,h=(i?19:33)+6*Math.sin(v)+f*3,w=5*Math.cos(v*.7);
      ctx.beginPath();ctx.moveTo(a-4,y);
      ctx.bezierCurveTo(a-7,y-8,a-w,y-h*.6,a+w,y-h);
      ctx.bezierCurveTo(a-w*.6,y-h*.43,a+8,y-8,a+4,y);
      ctx.fillStyle=i?color+"91":"#ffd48b99";ctx.fill();
      const u=(time*.87+x*.012+y*.017+i*.367+1)%1;
      ctx.globalAlpha=Math.sin(u*PI);
      ctx.fillStyle=i?color:"#ffe3a8";ctx.fillRect(a+Math.sin(v*.41)*u*12,y-16-u*59,1.7,3);
      ctx.globalAlpha=1;
    }
  }
  ctx.restore();
}
// Contain themed shafts and mist inside the same runs as the paving.
// Cache on a weak key so neither saves nor subsequent floors inherit paths.
const naveMasks=new WeakMap();
function confineDaylight(map){
  if(typeof Path2D==="undefined")return;
  let mask=naveMasks.get(map);
  if(!mask){
    mask=new Path2D();
    for(let y=0;y<MAZE_ROWS;y++){
      let start=-1;
      for(let x=0;x<=MAZE_COLS;x++){
        const k=tileIndex(x,y);
        const inside=x<MAZE_COLS&&(map.cells[k]||map.features[k]===1);
        if(inside&&start<0)start=x;
        else if(!inside&&start>=0){
          mask.rect(start*TILE-3,y*TILE-3,(x-start)*TILE+6,TILE+6);start=-1;
        }
      }
    }
    naveMasks.set(map,mask);
  }
  ctx.clip(mask);
}
function drawLight(){
  const p=player,c=spiritColors[stage],time=smallMotion?0:visualTime;
  drawFirelight(time,c);
  const reach=slowMobile?112:211;
  glow(p.x,p.y-10,reach,p.ash>=100?"#ffbf612a":"#ffc57b17");
  if(!slowMobile)for(const gate of floor.entrances){
    if(!inView(gate.x,gate.y,214))continue;
    const across=gate.a===0;
    for(const sign of [-1,1]){
      const x=gate.x+(across?4*gate.sign:-139*sign),y=gate.y+(across?139*sign:4*gate.sign)-14;
      const flare=Math.sin(time*6+x)*.65+Math.sin(time*11+y)*.35;
      glow(x,y,84+flare*8,c+"45");glow(x,y,25+flare*3,"#ffae5ba2");
      oval(x,y-2,2.3,5+flare,"#ffebbc");
    }
  }
  if(slowMobile)return;
  ctx.save();confineDaylight(floor);
  drawLowMist(time);
  for(const n of floor.nodes){
    if(!inView(n.x,n.y,430))continue;
    clerestory(n,time);
    const y=n.top*TILE;
    for(const side of [-1,1]){
      const x=n.x+side*(n.right-n.left)*TILE*.326;
      glow(x,y+10,140+9*Math.sin(time*2.2+x),c+(stage===3?"38":"20"));
    }
  }
  ctx.restore();
}
let shadeKey="",shade;
function drawMist(){
  const c=climate[stage],time=smallMotion?0:visualTime;
  const snow=stage===4,forest=stage===2,embers=stage===3||stage===6;
  const limit=slowMobile?7:touchUI?25:motes.length;
  for(let i=0;i<limit;i++){
    const m=motes[i],near=i%7===0&&!slowMobile;
    const layer=near?1.16:.48+(i%3)*.16;
    const wave=Math.sin(time*(snow?.92:.49)+m.phase);
    const u=m.x*W+wave*(snow?46:21)+time*c.wind*layer-camera.x*layer;
    const fall=snow?1.66:forest?.37:embers?-1.77:stage===1?-.24:-.62;
    const v=m.y*H+time*m.speed*fall+9*Math.sin(time*.87+m.phase)-camera.y*layer;
    const f=((v%H)+H)%H;
    const x=camera.x+((u%W)+W)%W,y=camera.y+f;
    if(!floor.cells[tileAt(x,y)])continue;
    const r=m.r*(near?1.65:1);
    const twinkle=.7+.3*Math.sin(m.phase+time*1.85);
    const edge=clamp(Math.min(f,H-f)/42,0,1);
    ctx.globalAlpha=clamp(m.a*edge*twinkle*1.56,0,1);
    if(near){
      glow(x,y,r*6,c.dust+"a7");
      if(!forest&&!embers)continue;
    }
    if(embers){
      line(x,y,x-c.wind*.092,y+r*3.2,c.dust,r*.81);
      oval(x,y,r*.62,r*.75,"#fff4c0");
    }else if(forest){
      if(i%4===0){
        ctx.save();ctx.translate(x,y);ctx.rotate(wave*1.8+m.phase);
        oval(0,0,r*3,r*(.34+.52*Math.abs(Math.cos(time*2+m.phase))),"#d9b56e");ctx.restore();
      }else{
        if(i%3===0&&!slowMobile)glow(x,y,11,"#bfff6ec2");
        oval(x,y,r*.77,r*.86,c.dust);
      }
    }else if(stage===5&&i%4===0)weaponGlint(x,y,r*2.5,c.dust);
    else if(stage===1&&i%3===0)circle(x,y,r*1.45,c.dust,.77);
    else oval(x,y,r*.76,r,c.dust);
  }
  ctx.globalAlpha=1;
  if(!slowMobile){
    ctx.save();ctx.translate(camera.x,camera.y);ctx.scale(W,H);
    const key=W+"x"+H;
    if(key!==shadeKey){
      shade=ctx.createRadialGradient(.5,.49,.19,.5,.49,.71);
      shade.addColorStop(0,"#0c091300");shade.addColorStop(.53,"#0c091332");shade.addColorStop(.86,"#0c091381");shade.addColorStop(1,"#03020ad9");
      shadeKey=key;
    }
    ctx.fillStyle=shade;ctx.fillRect(0,0,1,1);ctx.restore();
  }
}

function dial(x,y,r,angle,color,count,depth){
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.beginPath();
  for(let i=0;i<count;i++){
    const a=TAU*i/count,dx=Math.cos(a),dy=Math.sin(a),inner=r-(i%3?depth*.45:depth);
    ctx.moveTo(dx*r,dy*r);ctx.lineTo(dx*inner,dy*inner);
  }
  ctx.lineWidth=1.6;ctx.strokeStyle=color;ctx.stroke();ctx.restore();
}
function groundShadow(x,y,r,airborne){
  ctx.save();ctx.translate(x+3,y+5);ctx.scale(1,.4);
  glow(0,0,r*2,"#04020aee");
  if(!airborne)oval(-1,0,r*1.12,r*.71,"#05040aa3");
  ctx.restore();
}

function drawSentinelSweep(x,y,a,r,fill,edge,width){
  ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,r,a-SENTINEL_SWEEP.arc,a+SENTINEL_SWEEP.arc);ctx.closePath();
  ctx.fillStyle=fill;ctx.fill();ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke();
}
function drawTell(e){
  if(e.tell<=0)return;
  const pulse=clamp(1-e.tell/e.full,0,1),red=pulse>.78?"#ffd191":"#ff805f";
  const disk=(x,y,r)=>{
    if(!inView(x,y,r+6))return;
    oval(x,y,r,r,pulse>.78?"#df342c53":"#bb21363c");
    circle(x,y,r,"#480c1aba",5.5);circle(x,y,r,"#ff735dda",2.5);
    circle(x,y,Math.max(1,r*pulse),red,2.1);
    if(!slowMobile)dial(x,y,r-2,0,"#ffb09aec",24,9);
    for(let i=0;i<4;i++){
      const a=PI/2*i,dx=Math.cos(a),dy=Math.sin(a);
      const d=r-6;
      ctx.beginPath();ctx.moveTo(x+dx*(d-6),y+dy*(d-6));
      ctx.lineTo(x+dx*d-4*dy,y+dy*d+4*dx);ctx.lineTo(x+dx*d+4*dy,y+dy*d-4*dx);
      ctx.fillStyle="#ffe8b7";ctx.fill();
    }
    weaponGlint(x,y,5+3*pulse,"#ffd5a9");
  };

  switch(e.pattern){
    case "hound":{
      const n=122,width=25;
      ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.attackA);
      ctx.fillStyle="#fa47382b";ctx.fillRect(0,-width,n,width*2);ctx.fillStyle="#ef634864";ctx.fillRect(0,-width,pulse*n,width*2);ctx.strokeStyle="#f37d68b8";ctx.strokeRect(0,-width,n,width*2);
      for(let i=1;i<=3;i++){
        const u=24*i+33*pulse;line(u-7,-8,u,0,red,2);line(u,0,u-7,8,red,2);
      }
      ctx.restore();break;
    }
    case "rush":{
      const reach=Math.max(.01,e.rush.distance), width=(e.r+player.r)*2;
      ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.attackA);ctx.lineCap="round";
      line(0,0,reach,0,"#fa6a5580",width+3);
      line(0,0,reach,0,"#582337d9",width);
      line(0,0,Math.max(.01,reach*pulse),0,"#ff673e5f",width-3);
      const arrowColor=pulse>.72?"#ffe2af":"#ffa37f";
      for(let x=46;x<=reach;x+=55){
        line(x-13,-15,x,0,arrowColor,3);line(x,0,x-13,15,arrowColor,3);
      }
      ctx.restore();break;
    }
    case "archer":{
      const a=range(e.x,e.y,e.attackA,Math.max(W,H));
      ctx.setLineDash([7,8]);line(e.x,e.y,a.x,a.y,"#8affe5a9",1+pulse);ctx.setLineDash([]);break;
    }
    case "brute":case "slam":disk(e.x,e.y,slamRadius(e));break;
    case "eye":disk(e.tx,e.ty,68);break;
    case "sentinel":
      drawSentinelSweep(e.x,e.y,e.attackA,SENTINEL_SWEEP.reach,"#8e355058","#ffa673db",2.5);
      drawSentinelSweep(e.x,e.y,e.attackA,Math.max(1,SENTINEL_SWEEP.reach*pulse),"#f96d533e","#ffc38e99",1.5);
      break;
    case "sigil":for(const s of e.marks)disk(s.x,s.y,s.r);break;
    case "fan":{
      const count=e.phase===2?19:e.id==="warden"?10:13;
      for(let i=0;i<count;i++){const a=e.attackA+i*TAU/count,s=range(e.x,e.y,a,e.r+18),t=range(e.x,e.y,a,e.r+38+pulse*31);line(s.x,s.y,t.x,t.y,"#ffad7fbe",2.2)}break;
    }
  }
}
function drawSentinel(e){
  ctx.save();ctx.translate(e.x,e.y);
  oval(0,2,27,12,"#211525");
  oval(0,0,24,9,"#322234");circle(0,0,28,"#b58d615f",1.5);
  ctx.translate(0,-27);
  ctx.beginPath();ctx.moveTo(-22,12);ctx.quadraticCurveTo(-13,3,-13,-12);ctx.quadraticCurveTo(-11,-27,0,-27);
  ctx.quadraticCurveTo(11,-27,13,-12);ctx.quadraticCurveTo(13,3,22,12);ctx.closePath();
  ctx.fillStyle=e.flash>0?"#d8b28a":"#51394b";ctx.fill();ctx.strokeStyle="#d8a96f";ctx.lineWidth=2;ctx.stroke();
  ctx.beginPath();ctx.moveTo(-15,8);ctx.quadraticCurveTo(-7,-15,-9,-20);ctx.lineTo(-4,-24);
  ctx.quadraticCurveTo(-6,0,-8,7);ctx.fillStyle="#ffdb903f";ctx.fill();
  line(-15,6,15,6,"#d89d6c",1.8);line(-10,-16,10,-16,"#d89d6c",1.8);
  line(-18,12,18,12,"#f4cb99",2.5);oval(0,12,16,4,"#241724");oval(0,17,3,4,e.color);
  ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(6,-8);ctx.lineTo(0,2);ctx.lineTo(-6,-8);ctx.closePath();
  ctx.fillStyle=e.tell>0?"#ffe4b4":e.color;ctx.fill();
  glow(0,-8,e.tell>0?35:18,e.tell>0?"#ff743970":"#ffa85942");weaponGlint(0,-8,3,"#fff8ca");
  ctx.restore();
}
// Phase-two regalia lives behind the danger layer. It has no hitbox or timers.
function hammerMetal(p,w,h){
  // Striations, small pits and directional specular bands are clipped to the metal.
  p.save();p.setTransform(1,0,0,1,0,0);p.globalCompositeOperation="source-atop";
  const sheen=p.createLinearGradient(0,h*.81,w,h*.17);
  for(const [z,tone] of [[0,"#100a17c9"],[.33,"#2d121685"],[.52,"#0a0510aa"],[.63,"#ffc15f15"],[.7,"#1f112580"],[.89,"#26140f11"],[1,"#fff2a22b"]])sheen.addColorStop(z,tone);
  p.fillStyle=sheen;p.fillRect(0,0,w,h);
  let seed=124;
  const noise=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const count=Math.round(w*h*(touchUI?.004:.009));
  for(let i=0;i<count;i++){
    const x=w*noise(),y=h*noise(),length=noise()**3*12+1;
    p.fillStyle=i%4?"#13071258":"#fff4c45b";
    p.fillRect(x,y,length,.6+noise()*2);
  }
  p.restore();
}
function bossWing(p,w,h){
  p.scale(2,2);p.translate(8,119);p.lineJoin="round";
  function blade(x,y,tx,ty,w,short){
    p.save();p.translate(x,y);p.rotate(Math.atan2(ty-y,tx-x));
    const l=Math.hypot(tx-x,ty-y);
    const face=p.createLinearGradient(0,-w,0,w);
    const shades=short?["#ffeeb2","#b8844d","#322835","#171421","#6e381f","#f29045"]:
      ["#ffd683","#f29044","#552928","#1d1423","#712719","#ff791a"];

    shades.forEach((c,i)=>face.addColorStop(i/5,c));
    p.beginPath();p.moveTo(0,0);p.lineTo(l*.19,-w*.92);p.quadraticCurveTo(l*.71,-w*.4,l,-w*1.48);
    p.quadraticCurveTo(l*.8,w*.59,l*.37,w);p.lineTo(l*.11,w*.8);p.closePath();
    p.strokeStyle="#211220";p.lineWidth=3.5;p.stroke();p.fillStyle=face;p.fill();
    p.save();p.clip();
    const spine=p.createLinearGradient(0,0,l,0);
    spine.addColorStop(0,"#110f1aee");spine.addColorStop(.45,"#170b1a85");spine.addColorStop(.9,"#ff901c1f");spine.addColorStop(1,"#ffeea780");
    p.fillStyle=spine;p.fillRect(0,-w*2,l,4*w);p.restore();
    p.beginPath();p.moveTo(l*.12,-w*.32);p.quadraticCurveTo(l*.55,w*.1,l,-w*1.48);p.lineTo(l*.48,-w*.13);
    p.fillStyle=short?"#fbd58e74":"#ffc36e8c";p.fill();
    p.beginPath();p.moveTo(l*.25,w*.64);p.lineTo(l*.56,w*.12);p.lineTo(l*.51,w*.37);
    p.quadraticCurveTo(l*.85,-w*.36,l,-w*1.48);
    p.strokeStyle=short?"#e0a557":"#ffb03f";p.lineWidth=1.25;p.stroke();
    p.beginPath();p.moveTo(l*.19,-w*.93);p.quadraticCurveTo(l*.71,-w*.4,l,-w*1.48);
    p.strokeStyle="#ffe9a8";p.lineWidth=1.35;p.stroke();
    for(let j=1;j<=4;j++){
      const m=j*.106+.19;
      p.beginPath();p.moveTo(l*m,w*.54);p.lineTo((m+.06)*l,-w*.23);p.strokeStyle="#190d1ba8";p.lineWidth=1.6;p.stroke();
      p.beginPath();p.arc(l*m,w*.29,1.1,0,TAU);p.fillStyle="#f9ab66a1";p.fill();
    }
    p.restore();
  }
  const burn=p.createRadialGradient(103,0,8,103,0,109);
  burn.addColorStop(0,"#ffa42aa3");burn.addColorStop(.53,"#ff42094b");burn.addColorStop(1,"#ff2a0000");
  p.fillStyle=burn;p.fillRect(-5,-110,218,220);
  for(let i=0;i<11;i++){
    const k=i/10;
    blade(20+28*k,2+42*k,206-92*k+Math.sin(i*2)*13,-73+167*k,17-5*k,false);
  }
  for(let i=0;i<8;i++)blade(21,i*4,172-87*i/7,-77+18*i,16,true);
  for(let i=0;i<5;i++)blade(7,16+i*4,117-11*i,-72+21*i,13,true);
  // The gilded folding spar joins all three tiers to the pauldrons.
  for(const [width,color] of [[12,"#2b1922"],[9,"#b97a3b"],[5,"#3e2523"],[1.4,"#fff2b3"]]){
    p.beginPath();p.moveTo(10,29);p.quadraticCurveTo(29,-47,98,-45);p.lineTo(157,-71);
    p.strokeStyle=color;p.lineWidth=width;p.stroke();
  }
  p.translate(97,-45);p.rotate(.22);
  for(const [r,c] of [[15,"#301721"],[12,"#ffb253"],[9,"#631f16"],[5,"#fff2a8"]]){
    p.beginPath();p.moveTo(0,-r);p.lineTo(.68*r,0);p.lineTo(0,r);p.lineTo(-.68*r,0);p.closePath();
    p.fillStyle=c;p.fill();
  }
  hammerMetal(p,w,h);
}
function crystalShard(p,w,h){
  p.scale(2,2);p.translate(19,102);
  for(const [x,y,c] of [[-14,-31,"#342448"],[14,-34,"#b09bee"],[0,-23,"#7555cb"]]){
    p.beginPath();p.moveTo(0,0);p.lineTo(x,y);p.lineTo(0,-98);p.lineTo(x===0?9:1,-29);p.closePath();
    p.fillStyle=c;p.fill();p.lineWidth=1.1;p.strokeStyle="#e6dbff";p.stroke();
  }
  p.beginPath();p.moveTo(-8,-39);p.lineTo(0,-71);p.lineTo(5,-42);p.lineTo(0,-24);
  p.fillStyle="#fffaffbb";p.fill();
  for(let i=0;i<9;i++){
    const x=(i%2?1:-1)*(2+i*.52),y=-82+i*6;
    p.beginPath();p.moveTo(0,y+11);p.lineTo(x,y);p.lineTo(x*.42,y+21);p.closePath();
    p.fillStyle=i%2?"#dca0ff8d":"#17083472";p.fill();
  }
  p.strokeStyle="#fff3c9";p.lineWidth=1.8;
  for(const y of [-38,-31]){p.beginPath();p.moveTo(-13,y);p.lineTo(0,y+12);p.lineTo(13,y);p.stroke()}
  hammerMetal(p,w,h);
}
function drawAscension(e,time){
  if(!e.boss||e.phase!==2||!inView(e.x,e.y,272))return;
  const bell=e.id==="bell",c=bell?"#ff641f":"#aa73ff";
  const turn=fx.find(f=>f.type==="ring"&&f.max===.8&&f.r===160&&f.color===e.color);
  const u=turn&&!smallMotion?clamp(turn.life/turn.max,0,1):0;
  const spread=1-u*u*u,beat=Math.sin(time*2.4);
  ctx.save();ctx.translate(e.x,e.y-(bell?94:76));
  glow(0,0,220,c+"4d");
  if(bell){
    const wing=scenicPlate("wing",464,472,bossWing);
    if(wing)for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);ctx.translate(26,-6);
      ctx.rotate((smallMotion?0:beat*.066)+u*.62);
      ctx.scale(.45+spread*.55,.67+.31*spread);
      ctx.globalAlpha=e.tell>0?.8:.98;
      ctx.drawImage(wing,-8,-119,232,236);
      ctx.globalAlpha=1;
      ctx.globalCompositeOperation="lighter";
      glow(97,-45,46,"#ff804dbc");
      weaponGlint(97,-45,7+2*beat,"#fff2a4");
      if(!slowMobile)for(let i=0;i<13;i++){
        const k=(time*.57+i*.379)%1,x=85+97*Math.sin(i*49)**2+29*k,y=68-i*9-63*k;
        ctx.globalAlpha=Math.sin(k*PI);
        line(x,y,x-3,y+6,"#ffaf43",1.7);
      }
      ctx.restore();
    }
  }else{
    const shard=scenicPlate("spire",76,210,crystalShard);
    if(shard)for(let i=-4;i<=4;i++){
      const a=i*.416*spread+.045*beat,r=(53+5*Math.sin(time*2+i))*spread;
      ctx.save();ctx.rotate(a);ctx.translate(0,-r);
      const len=94+19*Math.cos(i*PI)+11*beat;
      glow(0,-55,63,"#b181ff89");ctx.drawImage(shard,-19,-len,38,len);
      if(i%2===0)weaponGlint(0,-len+3,4.8,"#ffeaff");
      ctx.restore();
    }
  }
  if(u>0){ctx.globalAlpha=u;glow(0,0,244,"#ffedb98a");circle(0,0,258*spread,c+"a4",3)}
  ctx.restore();
}
function drawMob(e){
  const d=beasts[e.id], size=d.size*(e.elite?1.1:1), airborne=e.id==="eye"||e.id==="archer";
  const rushing=e.rush&&e.tell<=0;
  if(rushing&&e.rush.traveled>0){
    const tail=range(e.x,e.y,e.attackA+PI,Math.min(e.rush.traveled,96));
    ctx.save();ctx.lineCap="round";
    line(tail.x,tail.y,e.x,e.y,e.color+"37",e.r*1.3);
    line(tail.x,tail.y,e.x,e.y,"#ff9d71a0",3);
    ctx.restore();
  }
  const bob=Math.sin(visualTime*(e.tell>0?13:5)+e.seed)*(airborne?5:1.7);
  groundShadow(e.x,e.y,e.r,airborne);
  if(!slowMobile||e.tell>0||e.boss)glow(e.x,e.y-14,e.r*2.6,e.color+(e.tell>0?"42":e.boss?"29":"19"));
  const time=smallMotion?0:visualTime;
  if(e.elite||e.boss){
    const color=e.elite?"#ff8054":e.color;
    circle(e.x,e.y,e.r+7,color+"b1",1.6);
    dial(e.x,e.y,e.r+12,time*.54,color+"aa",18,7);
    if(e.boss){
      const y=e.y-size*.53,rad=size*.42;
      const phase=e.phase===2,shade=phase?(e.id==="bell"?"#ff644d":"#bf87ff"):e.color;
      glow(e.x,y,rad*1.68,shade+(phase?"55":"30"));
      if(!slowMobile){
        wheel(e.x,y,rad+21,-time*(phase?.39:.14),phase?.78:.51);
        if(phase){
          const halo=e.id==="bell"?"#ff683b":"#bf92ff";
          circle(e.x,y,rad+8,halo+"98",4);circle(e.x,y,rad+8,"#fff1bdc9",1.4);
        }
      }
      circle(e.x,y,rad,shade+"98",1.5);circle(e.x,y,rad-6,shade+"81",1);
      dial(e.x,y,rad+7,-time*.21,shade+"cb",48,phase?14:10);
      if(phase)for(let i=0;i<6;i++){
        const a=i*PI/3+time*.33;
        weaponGlint(e.x+Math.cos(a)*rad,e.y-size*.53+Math.sin(a)*rad,5,"#ffe1af");
      }
    }
  }
  const tilt=rushing?e.rush.ux*.14:e.tell>0?Math.sin(time*25)*.024:0;
  if(e.anchored)drawSentinel(e);
  else sprite(d.frame,e.x,e.y+bob,size,e.face,e.color,tilt,e);
  if(e.flash>.045){
    const power=clamp((e.flash-.045)/.075,0,1),a=angle(player,e);
    const x=e.x-Math.cos(a)*e.r*.46,y=e.y-size*.32-Math.sin(a)*e.r*.33;
    glow(x,y,26+power*21,e.color+"72");
    if(!smallMotion&&!slowMobile){
      // A tapered glint on the near edge of the target, without extra particles.
      ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.globalCompositeOperation="lighter";
      ctx.globalAlpha=power*.85;
      const span=(e.boss?31:21)*(1.45-power*.65);
      ctx.beginPath();ctx.moveTo(-span*.62,0);ctx.lineTo(0,-3.7*power);
      ctx.lineTo(span,0);ctx.lineTo(0,3.7*power);ctx.closePath();
      ctx.fillStyle="#ffb86d";ctx.fill();
      for(const side of [-1,1]){
        ctx.beginPath();ctx.moveTo(3,side*2);ctx.lineTo(span*.84,side*span*.73);
        ctx.lineTo(7,side*2);ctx.fillStyle="#fff4cc";ctx.fill();
      }
      ctx.restore();
    }
    weaponGlint(x,y,power*8,"#fff8da");
  }
  if(e.burn>0){
    const x=e.x+e.r*.55,y=e.y-size*.6;
    glow(x,y,20,"#ff6628b8");oval(x,y,3,5,"#ffd489");oval(x+3,y-6+2*Math.sin(time*18),1,2,"#fff39b");
  }

  if(!e.boss&&e.hp<e.maxHp){
    const w=e.r*1.75, y=e.y-size*.85-6;
    const hp=w*clamp(e.hp/e.maxHp,0,1),x=e.x-w/2;
    ctx.fillStyle="#100c17dd";ctx.fillRect(x-2,y-1,w+4,6);
    ctx.fillStyle=e.color;ctx.fillRect(x,y,hp,3.4);
    ctx.fillStyle="#fff1d099";ctx.fillRect(x,y,hp,1);

  }
}
// Visual-only cloth follows the previous rendered pose. Never write to player or the save.
const sash={points:[],last:-1,owner:null,level:-1};
function drawSash(p,pose,pen=ctx){
  const t=smallMotion?0:visualTime,dt=t-sash.last;
  // Use the same mirrored, rotated collar joint as the pin. Keep the cloth
  // simulation in world space so turning around never mirrors its momentum.
  const back=pose?.back,front=pose?.front,face=pose?-pose.dir:(Math.cos(p.a)>.07?-1:1);
  const pin=back?0:-7,lean=pose?.lean??0;
  const x=p.x+(pose?pose.dir*(pose.neckX+pin*Math.cos(lean)-3*Math.sin(lean)):face*4);
  const y=p.y+(pose?pose.neckY+pin*Math.sin(lean)+3*Math.cos(lean):-47);

  const knots=sash.points,n=10;
  const reset=sash.owner!==p||sash.level!==stage||dt<0||dt>.18||!knots.length||Math.hypot(knots[0].x-x,knots[0].y-y)>76;
  const speed=p.dash>0?1:Math.min(.88,Math.hypot(p.moveVX,p.moveVY)/300);
  const heading=p.dash>0?p.dashA:Math.atan2(p.moveVY,p.moveVX);
  const windX=-Math.cos(heading)*speed,windY=-Math.sin(heading)*speed;
  if(reset||smallMotion){
    for(let i=0;i<=n;i++)knots[i]={x:x+(back?windX*3+1:face*4.5)*i,y:y+(back?4.2*i:.26*i*i),dx:0,dy:0};
  }else if(dt>0){
    const steps=Math.ceil(dt*70),delta=dt/steps;
    const rx=knots[0].x,ry=knots[0].y;
    for(let j=1;j<=steps;j++){
      knots[0].x=rx+(x-rx)*j/steps;knots[0].y=ry+(y-ry)*j/steps;
      for(let i=1;i<=n;i++){
        const a=knots[i],b=knots[i-1],s=i/n;
        const dx=a.x,dy=a.y;
        const breeze=Math.sin(6*t-s*6)*.76+Math.cos(11*t-8*s)*.44;
        const stretch=back?4.1+speed*1.65:5.8+speed*1.8;
        const forceX=back?windX*2.5+(.62+speed*.69)*breeze+.16:
          (1-speed)*face*(2.1-1.5*s)+windX*3+(front?face*speed*1.4:0);
        const forceY=back?1.65+Math.max(0,windY)*1.4:
          .18+s*(1-speed)+windY*(front?.46:2)+breeze*(.65+speed*.32);

        let u=a.x-b.x+(a.dx*.7+330*forceX)*delta,v=a.y-b.y+(a.dy*.7+330*forceY)*delta;
        // A sudden reversal or backpedal cannot pull the ribbon over the head.
        if(back)v=Math.max(v,Math.abs(u)*.62,2);
        else{
          if(i<=3)u=face*Math.max(1,face*u);
          if(front)v=Math.max(v,-.36*Math.abs(u));
        }
        const k=stretch/Math.max(.001,Math.hypot(u,v));
        a.x=b.x+u*k;a.y=b.y+v*k;
        a.dx=clamp((a.x-dx)/delta,-700,700);a.dy=clamp((a.y-dy)/delta,-700,700);
      }
    }
  }
  sash.last=t;sash.owner=p;sash.level=stage;
  pen.save();
  if(pose){pen.scale(pose.dir,1);pen.translate(-p.x,-p.y)}
  pen.lineJoin="round";pen.lineCap="round";
  const ready=p.ash>=100,accent=activeWeapon()?.color??"#ffcb73";
  const tip=knots[n];
  if(ready||p.dash>0)glow(tip.x,tip.y,23,accent+"6f",pen);
  // Stroke the silhouette first so the hem is continuous across all cloth joints.
  pen.strokeStyle="#480e21";pen.lineWidth=9;pen.beginPath();
  pen.moveTo(knots[0].x,knots[0].y);
  for(let i=1;i<=n;i++)pen.lineTo(knots[i].x,knots[i].y);
  pen.stroke();
  for(let i=n;i>0;i--){
    const a=knots[i],b=knots[i-1];
    line(a.x,a.y,b.x,b.y,i%6<2?"#aa182b":"#d03736",7.6-i*.16,pen);
  }
  pen.lineWidth=1.2;pen.strokeStyle=ready?"#fff4ae":"#ff995b";pen.beginPath();
  pen.moveTo(knots[0].x,knots[0].y-3);
  for(let i=1;i<=n;i++)pen.lineTo(knots[i].x,knots[i].y-2.6);
  pen.stroke();

  const end=knots[n-1];line(tip.x,tip.y,end.x,end.y,accent,4,pen);
  weaponGlint(tip.x,tip.y,ready?4.5:2.7,"#ffe09d",pen);
  pen.restore();
}

function drawClasp(p,y,face,lean){
  ctx.save();ctx.translate(p.x,y);ctx.rotate(lean);ctx.scale(face,1);
  ctx.beginPath();ctx.moveTo(-13,-49);ctx.quadraticCurveTo(0,-42,13,-50);
  ctx.lineTo(15,-44);ctx.quadraticCurveTo(1,-37,-15,-44);ctx.closePath();
  ctx.fillStyle="#922131";ctx.fill();ctx.lineWidth=1.1;ctx.strokeStyle="#6c1c29";ctx.stroke();
  ctx.beginPath();ctx.moveTo(-13,-48);ctx.quadraticCurveTo(1,-41,13,-49);
  ctx.strokeStyle="#fd8353";ctx.stroke();
  oval(7,-44,4.1,4.5,"#763c20");oval(7,-44,3.2,3.6,"#ffc866");weaponGlint(7,-45,2.4,"#fffce2");
  ctx.restore();
}
// Pose data lives only in the renderer. Its clock pauses with the fight and hit stop.
let heroRig;
function motionFor(p){
  if(!heroRig||heroRig.owner!==p||heroRig.level!==stage||heroRig.last>elapsed){
    const a=p.a||0;
    heroRig={owner:p,level:stage,last:elapsed,phase:.08,vx:0,vy:0,run:0,start:-10,stop:-10,moving:false,dir:Math.cos(a)>.08?1:-1,
      look:Math.cos(a),up:0,slot:p.weapons[p.weaponSlot],swap:-10,throwAt:-10,bell:-10,
      weapon:-10,dodge:-10,hurt:-10,block:-10,strike:a,spell:a};
  }
  return heroRig;
}
function heroCue(kind,a){
  const r=motionFor(player);
  r[kind]=elapsed;
  if(kind==="throwAt")r.spell=a;
  if(kind==="weapon"||kind==="block")r.strike=a;
  if(kind==="dodge")r.weapon=r.block=r.throwAt=-10;
}
function stepHeroMotion(p,dt){
  const r=motionFor(p),id=p.weapons[p.weaponSlot];
  if(id!==r.slot){r.slot=id;r.swap=elapsed;r.weapon=r.block=-10}
  r.last=elapsed;
  if(p.pending)r.strike=p.pending.a;
  const speed=Math.hypot(p.moveVX,p.moveVY),amount=Math.min(1,speed/220);
  // Advance by actual ground travel. Preserve the last gait direction through
  // deceleration so both feet can settle instead of crossing at the origin.
  const moving=speed>4;
  if(moving!==r.moving){
    if(moving){if(elapsed-r.stop>.18)r.phase=.09;r.start=elapsed;r.stop=-10}
    else if(p.dash<=0&&r.run>.38){r.stop=elapsed;r.start=-10}
    r.moving=moving;
  }
  if(moving)r.phase=(r.phase+dt*speed/(52+42*amount))%1;
  const follow=1-Math.exp(-dt*26);
  r.run+=(amount-r.run)*(1-Math.exp(-dt*(moving?23:18)));
  if(moving){
    const turn=r.run<.28?1:follow;
    r.vx+=(p.moveVX/speed-r.vx)*turn;
    r.vy+=(p.moveVY/speed-r.vy)*turn;
  }
  const a=p.dash>0?p.dashA:p.parry>0?p.parryAngle:elapsed-r.throwAt<.17?r.spell:p.attack>0?r.strike:p.a;
  const look=Math.cos(a);
  r.look+=(look-r.look)*follow;
  if(Math.abs(look)>.14&&(p.attack>0||p.dash>0||Math.abs(r.look)>.08))r.dir=Math.sign(look);
  if(speed>8||p.attack>0||p.dash>0||elapsed-r.throwAt<.2)r.up+=(-Math.sin(a)-r.up)*follow;
}
function poseEase(t){t=clamp(t,0,1);return t*t*(3-2*t)}
function poseMix(x,y,t){return x+(y-x)*t}
function posePulse(t,peak,end){
  return t<peak?poseEase(t/peak):1-poseEase((t-peak)/(end-peak));
}

// Rest lengths measured on the 22-joint Ashwake rig, projected to the
// original sprite. Limbs get extra reach for foreshortening at gameplay scale.
const heroBones={shoulder:.219*55,hip:.124*55,neck:.54*55,
  upper:.233*61,fore:.200*61,thigh:Math.hypot(.183,.021)*65,shin:Math.hypot(.174,.021)*65};

function heroPose(p){
  const r=motionFor(p),now=elapsed,id=p.weapons[p.weaponSlot],combo=p.combo;
  const dodge=now-r.dodge;
  const launch=posePulse(dodge,.028,.087);
  const slide=poseEase((dodge+.015)/.082)*(1-poseEase((dodge-.145)/.13));
  const settle=posePulse(dodge-.162,.078,.205);
  const hurt=posePulse(now-r.hurt+.034,.054,.245),bell=posePulse(now-r.bell+.045,.145,.54);
  const orb=posePulse(now-r.throwAt+.047,.098,.36),castKick=posePulse(now-r.throwAt-.04,.064,.24),guard=p.parry>0?poseEase(p.parry/.135):0;
  const swap=posePulse(now-r.swap+.066,.09,.29),block=posePulse(now-r.block+.07,.09,.31);
  const skillT=now-r.weapon,weaponSkill=id&&id===r.slot&&skillT<.56&&p.comboT===0;
  const basic=p.attack>0&&p.attackTotal>0&&p.comboT>0;
  const move=basic?(weaponBook[id]?.moves||swordMoves)[combo]:null;
  const strike=basic||weaponSkill||block>0;
  const a=p.dash>0?p.dashA:guard?p.parryAngle:p.pending?p.pending.a:strike?r.strike:orb?r.spell:p.a;
  const aimX=Math.cos(a);
  const dir=(strike||guard||p.dash>0)&&Math.abs(aimX)>.14 ? Math.sign(aimX) : r.dir;
  const ax=dir*aimX,ay=Math.sin(a),aim=Math.atan2(ay,Math.max(0,ax));
  const vertical=ay*ay;
  const hammer=id==="hammer",bow=id==="bow",pair=id==="gauntlets"||id==="daggers";
  const heavy=weaponSkill||basic&&combo===2;
  const power=hammer||id==="glaive",jab=id==="spear"||!id&&combo===1||id==="gauntlets";
  const shield=id==="shield";
  let wind=0,hit=block,follow=0,release=0,drive=block,weight=0,recoil=0,loadTime=0;
  if(move){
    // The hip opens first, then the shoulder. The weapon crosses the aim
    // line exactly at move.wind, even with attack-speed relics.
    const contact=move.wind/(move.total||move.cycle),t=clamp(1-p.attack/p.attackTotal,0,1);
    const before=t/contact,apex=power?.59:.49;
    release=(t-contact)/(1-contact);loadTime=before;
    wind=posePulse(before,apex,1);
    drive=poseEase((before-.27)/.63)*(1-poseEase((release-.05)/.78));
    hit=poseEase((before-apex)/(1-apex))*(1-poseEase((release-.09)/.61));
    follow=posePulse(release,power?.31:.23,.84);
    recoil=posePulse(release,.14,.58);
    weight=poseEase(before/apex)*(1-poseEase((release-.32)/.68));
  }else if(weaponSkill){
    release=hammer?(skillT-.12)/.39:skillT/.44;
    wind=hammer?posePulse(skillT,.071,.12):0;
    hit=posePulse(release+.126,.126,.71);
    drive=hammer?poseEase((skillT-.032)/.064)*(1-poseEase(release/.85)):hit;
    follow=posePulse(release,.31,.86);
    recoil=posePulse(release,.14,.63);
    weight=(hammer?poseEase(skillT/.059):1)*(1-poseEase((release-.29)/.71));
  }
  weight=Math.max(weight,guard,block);
  const swing=heavy?1.15:1,side=combo===1&&!weaponSkill?-1:1;
  const push=(bow?-.25*wind-.35*recoil:drive-.58*wind)*swing,act=weight;
  const run=r.run*(1-slide),vx=r.vx*dir,vy=r.vy,cycle=r.phase*TAU;
  const stride=Math.cos(cycle-.75)*run;
  const bounce=Math.cos(2*cycle-1.47)*run;
  const starting=posePulse(now-r.start,.058,.20)*run;
  const brake=posePulse(now-r.stop,.043,.185)*(1-slide);
  const breath=smallMotion?0:Math.sin(visualTime*2.86);
  const castLoad=posePulse(now-r.bell,.041,.118);
  const load=hammer?-1.6*wind+5*hit+2.3*recoil:bow?1.1*wind:2.5*wind+(shield?4.6:2.5)*hit;
  const crouch=load+2.2*castKick+3.6*guard+4.4*settle+3.5*hurt+2.8*brake+2*starting+2*launch+5*castLoad;
  // Near-vertical attacks need a weight shift across the stance too. In
  // projection a forward lean shortens the distance between head and belt.
  const dip=vertical*(5.8*slide+2.2*drive+1.7*run);
  const hipY=-17.6+crouch+slide*2.2+bounce*2.65-.85*run+breath*.78*(1-run)-bell*5+ay*push*1.8;
  const hipX=-1.5*stride+push*ax*(jab?6.5:4.4)+slide*ax*2+vx*2.5*brake-1.8*hurt+vertical*side*2.1*push;
  const tiltDrive=bow?-.09*wind-.12*recoil:(hammer?.346:jab?.275:shield?.31:.24)*push;
  const lean=(.235*run+.105*starting-.15*brake)*vx*(1-.72*act)
    +.81*ax*slide+.14*ax*settle+ax*tiltDrive+.145*guard-.235*hurt-.14*bell+.21*orb-.12*castKick+.019*breath*(1-run)
    +vertical*(.13*side*push+.18*slide-.073*stride);
  const bodyX=hipX+Math.sin(lean)*21,bodyY=hipY-21*Math.cos(lean)+dip*.55;
  const neckX=hipX+Math.sin(lean)*heroBones.neck,neckY=hipY-heroBones.neck*Math.cos(lean)+dip;
  const headAngle=lean*.44+ay*(act*.14+.06)-.19*bell+.095*hurt-.058*stride+.075*recoil-.06*starting;
  const facing=strike||guard||p.dash>0 ? -ay : r.up;
  const back=facing>.68,front=facing<-.72||(!strike&&run>.2&&Math.abs(r.look)<.4&&!back&&Math.abs(vx)>.28);
  const twist=(drive-wind)*side*(bow?-1:1)*.78-.58*stride*(1-act);
  const staff=id==="prism"||id==="bellstaff";
  const rest=staff ? -.98+aim*.21 : bow ? -.13+aim*.29 :
    aim*.38-.30+(hammer||id==="glaive" ? -.24 : id==="spear" ? -.13 : id==="shield"||pair ? .23 : 0);
  // Counter-swing the arms against the planted leg. Brace long weapons
  // closer to the ribs and let the free hand pass the belt on every step.
  const swingArm=(power||bow||id==="spear")?.54:1;
  const idleSwing=.29*stride*swingArm+.056*breath*(1-run)+.21*brake;
  let angle=rest+idleSwing-.18*run,reach=22,high=0,off=0,tilt=0;
  let gx=bodyX+(bow?27:21)+(back?3:0)-9*stride*swingArm;
  let gy=bodyY+(bow?10:16)-7*run+4*stride*swingArm+1.5*breath*(1-run);
  let lx=bodyX-16+15*stride+4*run,ly=bodyY+18-7*run-7*stride;
  let otherAngle=-.9+idleSwing,draw=0;
  if(pair){
    lx=bodyX-19+10*stride;ly=bodyY+(id==="daggers"?18:8)-4*run-6*stride;
    gy-=4;
    // The far fist turns forward with the near fist. A reverse-grip
    // dagger stays outside the body when facing away.
    otherAngle=(id==="daggers"?2.48+vertical*1.08*Math.sign(-ay):-1.05+ay*.91)+.23*stride;
    if(id==="gauntlets")angle=-.34+aim*.64+idleSwing;
  }
  if(strike||guard){
    switch(id){
      case "bow":
        reach=32-4*recoil;high=-6-3*wind-2*recoil;
        draw=move?poseEase(loadTime)*(1-poseEase(release/.092)):1-poseEase(skillT/.058);
        tilt=-.14*recoil+.12*follow;
        break;
      case "spear":
        reach=32+4*hit;high=(side<0?-6:2)-4*wind;off=-18*wind-6*follow;
        tilt=-.21*wind+.105*follow;
        break;
      case "hammer":
        // Raise the head behind the shoulder, strike low and let it kick back.
        reach=27;off=-14*wind-5*follow;high=-29*wind+4*hit+2*recoil-6*follow;
        tilt=-2.22*wind+.39*hit+.19*recoil-.16*follow;
        break;
      case "gauntlets":
        reach=34;high=-4+side*5*wind-7*follow;off=-18*wind-7*follow;
        tilt=side<0?.85*wind-.68*follow:-.38*wind+.21*follow;
        break;
      case "daggers":
        reach=30;tilt=heavy?-.29*wind:side*(-1.85*wind+1.27*follow);
        off=-14*wind-7*follow;high=heavy?1:side*(-14*wind+10*follow);
        break;
      case "shield":
        reach=guard?24+6*hit:31;high=-3-4*hit+4*wind;off=-14*wind-5*recoil;
        tilt=heavy&&!guard?.65*(follow-wind):-.23*wind;
        break;
      case "prism":
        reach=27;off=-11*wind-4*recoil;high=-6-12*wind-3*recoil;
        tilt=-1.16*wind-.37*recoil+.16*follow;
        break;
      case "bellstaff":
        reach=23;high=-11-9*wind+6*follow;off=-8*wind;
        tilt=side*(-1.42*wind+1.09*follow)-.43*hit;
        break;
      case "sickle":
        reach=31;off=-16*wind-9*follow;high=-4-12*wind+8*follow;
        tilt=side*(-1.58*wind+.88*follow);
        break;
      default:{
        const stab=!id&&combo===1;
        reach=stab?34:28;
        // Slash through a slanted plane. The finisher draws a wider sweep
        // into the foreground, with the sword coming back over the shoulder.
        const sweep=heavy?-1:side;
        const cut=stab?-.22*wind:sweep*(-(heavy?.95:1.75)*wind+(heavy?1.34:power?.43:.67)*follow);
        tilt=cut;high=stab?1:cut*(cut>0?4:8);
        off=stab?-17*wind:-Math.abs(cut)*6-6*follow;
      }
    }
    // For fast moves even a single frame just before impact reads as a wind-up.
    const frontReach=reach+(heavy?1:0);
    const clearance=back?(bow?14:10):bow?4:1;
    const targetX=bodyX+(frontReach+off)*(.43+.57*Math.abs(ax))+vertical*clearance;
    const targetY=bodyY+8+ay*(ay>0?16:14)+high*(1-.52*vertical)+.42*off*ay-(back&&bow?6*vertical:0);
    const left=pair&&side<0;
    const farX=pair?poseMix(targetX,bodyX-(back?21:15),vertical):targetX;
    // Keep the offhand cut on the shorter arc around the wrist.
    const farAim=otherAngle+Math.atan2(Math.sin(aim-otherAngle),Math.cos(aim-otherAngle));
    if(left){
      lx=poseMix(lx,farX,weight);ly=poseMix(ly,targetY,weight);
      otherAngle=poseMix(otherAngle,farAim,weight)+tilt;
      gx-=11*weight*(1-vertical);gy-=4*weight;angle-=.7*weight;
    }else{
      gx=poseMix(gx,targetX,weight);gy=poseMix(gy,targetY,weight);
      angle=poseMix(angle,aim,weight)+tilt;
      if(pair&&heavy){
        lx=poseMix(lx,farX-8*(1-vertical),weight);ly=poseMix(ly,targetY+9*(1-vertical),weight);
        otherAngle=poseMix(otherAngle,farAim+.28*(1-vertical),weight);
      }else{
        lx+=6*wind-5*hit;ly-=9*act+5*follow;
      }
    }
  }
  // A separate casting arm allows an orb to be released while attacking.
  const free=(1-act)*(1-slide);
  if(!strike&&orb>0){gx-=10*orb;gy+=4*orb;angle+=.63*orb}
  const casting=orb*(1-bell)*(1-slide);
  const palm=32-8*castKick;
  lx=poseMix(lx,bodyX+Math.cos(r.spell)*dir*palm,casting);
  ly=poseMix(ly,bodyY+Math.sin(r.spell)*22+3-7*castKick,casting);
  gx+=free*(3*swap-5*hurt);gy-=free*(12*swap+6*hurt);angle-=free*(1.19*swap+.7*hurt);
  const open=bell*(1-slide),spread=24-10*castLoad,raise=bodyY-15+22*castLoad;
  gx=poseMix(gx,bodyX+spread,open);gy=poseMix(gy,raise,open);angle=poseMix(angle,-.97,open);
  lx=poseMix(lx,bodyX-spread,open);ly=poseMix(ly,raise,open);otherAngle=poseMix(otherAngle,-2.17,open);
  gx=poseMix(gx,bodyX-18-4*vertical,slide);gy=poseMix(gy,bodyY+7-10*ay,slide);
  // Trail the hilt on the outside of the turn, not across the chest.
  if(slide>0){
    const trailing=Math.atan2(-ay-.23,-Math.max(.36,Math.abs(ax)));
    angle+=Math.atan2(Math.sin(trailing-angle),Math.cos(trailing-angle))*slide;
  }
  lx=poseMix(lx,bodyX+24*ax,slide);ly=poseMix(ly,bodyY+ay*15+4,slide);
  otherAngle=poseMix(otherAngle,aim,slide);
  // Place both hands on a common rigid shaft, or on opposite sides of the bow.
  const ux=Math.cos(angle),uy=Math.sin(angle);
  const size=(pair ? .61 : .71)*(1-.13*slide);
  // Project the shaft and all its contact points together. Only the
  // longitudinal axis shortens when pointing into or out of the floor.
  const sweepDepth=(!id&&combo!==1||id==="glaive")?follow*(heavy?.32:.18):0;
  const along=1-((.10+.19*vertical)*uy*uy+sweepDepth)*(1-slide);
  const hold=(1-open)*(1-casting)*(1-slide);
  const nock=(34*size+21*draw)*along;
  if(bow){
    const pull=poseEase(weight*1.8)*hold;
    // The string snaps ahead. The archer's fingers carry past the cheek.
    const fingers=nock+21*recoil*along;
    lx=poseMix(lx,gx-fingers*ux,pull);ly=poseMix(ly,gy-fingers*uy+3*follow,pull);
  }else if(hammer||id==="spear"||id==="glaive"){
    const spacing=(id==="spear"?16+3*hit:14+2*wind)*along;
    lx=poseMix(lx,gx-spacing*ux,hold);ly=poseMix(ly,gy-spacing*uy,hold);
  }
  const nocked=bow&&strike&&release<0&&weight>.42&&hold>.99;
  const tether=id==="sickle"&&!weaponSkill&&weaponBolts.find(b=>b.id==="sickle");
  return {id,dir,run,vx,vy,phase:r.phase,stride,back,front,lean,hipX,hipY,bodyX,bodyY,neckX,neckY,headAngle,size,along,nock,nocked,tether,
    gx,gy,lx,ly,angle,otherAngle,draw,pair,ax,ay,slide,push,hit,hurt,bell,casting,act,guard,heavy,weaponSkill,
    launch,settle,twist,brake,wind,recoil};
}

// One tiny atlas from the existing model. The original eyes, smile and belly stay
// intact. Only the newly exposed joints and the back need hand-painted shading.
function makeHeroParts(g){
  const img=art.hero;
  g.scale(3,3);
  const ramp=(x,y,r,colors)=>{
    const s=g.createRadialGradient(x,y,0,x,y,r);
    colors.forEach(([at,c])=>s.addColorStop(at,c));return s;
  };
  const spot=(x,y,w,h,c)=>{
    g.beginPath();g.ellipse(x,y,w,h,0,0,TAU);g.fillStyle=c;g.fill();
  };
  const skin=(x,y,r)=>ramp(x,y,r,[[0,"#ffee86"],[.48,"#f5cf37"],[.79,"#e9a327"],[1,"#b56820"]]);
  // Torso and back, at (22,24) and (68,24).
  for(const back of [false,true]){
    g.save();g.translate(back?68:22,24);
    g.beginPath();g.moveTo(-11,-20);
    g.bezierCurveTo(-16,-16,-20,-4,-17,9);
    g.bezierCurveTo(-14,23,11,23,16,11);
    g.bezierCurveTo(21,0,14,-17,11,-20);g.closePath();
    g.fillStyle=skin(5,-10,33);g.fill();
    g.strokeStyle="#ffdb72";g.lineWidth=.65;g.stroke();g.clip();
    if(!back){
      g.save();g.scale(-1,1);
      g.drawImage(img,18,70,121,151,-17.6,-20.5,35.9,40.6);g.restore();
    }
    const shade=g.createLinearGradient(0,-20,0,20);
    shade.addColorStop(0,"#62241284");shade.addColorStop(.31,"#c1590000");shade.addColorStop(.71,"#84240000");shade.addColorStop(1,"#49201a75");
    g.fillStyle=shade;g.fillRect(-20,-20,40,41);g.restore();
  }
  for(let view=0;view<3;view++)for(let closed=0;closed<=1;closed++){
    g.save();g.translate(18+view*36,64+closed*32);
    // Pivot at the neck. Positive X looks toward the weapon.
    g.beginPath();g.moveTo(-14,4);g.bezierCurveTo(-7,-4,-13,-18,0,-19);
    g.bezierCurveTo(13,-19,8,-5,14,4);g.quadraticCurveTo(0,9,-14,4);g.closePath();
    g.fillStyle=skin(1,-17,26);g.fill();
    g.strokeStyle="#fff3b0";g.lineWidth=.85;g.stroke();
    if(view===0){
      g.save();g.scale(-1,1);
      g.drawImage(img,31,0,109,87,-14.7,-19.25,29.5,23.85);
      g.restore();
    }else if(view===1){
      g.beginPath();g.moveTo(-5,-7);g.quadraticCurveTo(-.8,-5,4,-7);
      g.strokeStyle="#875219";g.lineWidth=.63;g.stroke();
    }
    if(view===0)drawEyeMask(g,4.73,-11.95,.157,.161,false,closed);
    if(view===1)drawEyeMask(g,0,-12.14,.191,.182,true,closed);

    g.restore();
  }
  // Tapered upper and lower limbs. Their round ends overlap at the joints.
  for(let i=0;i<4;i++){
    const x=120+18*i,rx=i===2?5.2:i===3?4.4:4.05,ry=i===3?2.95:i===1?3.33:rx-.55;
    g.save();g.translate(x,9);
    const light=g.createLinearGradient(-rx,0,rx,0);
    light.addColorStop(0,"#bd6a1a");light.addColorStop(.22,"#e29a1e");light.addColorStop(.72,"#f5cb3d");light.addColorStop(1,"#fbe169");
    g.fillStyle=light;g.beginPath();g.moveTo(-rx,0);g.arc(0,0,rx,PI,TAU);
    g.lineTo(ry,16);g.arc(0,16,ry,0,PI);g.closePath();g.fill();
    if(i%2){
      g.clip();const dip=g.createLinearGradient(0,2,0,19);
      dip.addColorStop(0,"#ac541000");dip.addColorStop(.65,"#a453193b");dip.addColorStop(1,i===1?"#473022":"#724020");
      g.fillStyle=dip;g.fillRect(-6,0,12,22);
    }
    g.restore();
  }
  g.translate(126,47);
  g.beginPath();g.moveTo(-4,1);g.quadraticCurveTo(-3,-4,1,-3);g.bezierCurveTo(6,-1,11,-2,11,2);
  g.bezierCurveTo(10,4,5,3,2,3);g.quadraticCurveTo(-5,4,-4,1);
  g.fillStyle=ramp(2,-3,8,[[0,"#e3b65d"],[.63,"#9d723b"],[1,"#674829"]]);g.fill();
  g.strokeStyle="#452b21";g.lineWidth=.72;g.stroke();
  spot(9,1.2,1.1,.7,"#e4bd7a");
  g.translate(26,0);
  spot(0,0,4.26,4.35,ramp(1,-2,7,[[0,"#a1814e"],[.33,"#725638"],[.9,"#372922"]]));
  spot(1.6,-2,2.4,1.55,"#95703e");spot(1.8,-2.7,1.4,.52,"#f2bf75");
}

function poseLimb(g,s,i,x,y,tx,ty){
  const dx=tx-x,dy=ty-y;
  g.save();g.translate(x,y);g.rotate(Math.atan2(-dx,dy));
  g.scale(1,Math.max(.42,Math.hypot(dx,dy)/16));
  g.drawImage(s,(113+i*18)*3,6,42,90,-7,-7,14,30);g.restore();
}
// Solve the bend along a two-link chain with a fixed endpoint. The elbow
// and knee move into the picture plane when the limb is foreshortened.
function poseJoint(g,s,i,x,y,tx,ty,l1,l2,pole,depth){
  const dx=tx-x,dy=ty-y,d=Math.max(.01,Math.hypot(dx,dy));
  const t=clamp(.5+(l1*l1-l2*l2)/(2*d*d),.46,.65);
  const bend=Math.sqrt(Math.max(0,l1*l1-(t*d)**2))*pole/Math.max(4,d);
  const kx=x+dx*t+dy*bend,ky=y+dy*t-dx*bend;
  if(depth){g.save();g.globalAlpha*=.91}
  poseLimb(g,s,i,x,y,kx,ky);
  poseLimb(g,s,i+1,kx,ky,tx,ty);
  if(depth)g.restore();
}
function poseFoot(g,s,b,side){
  const f=(b.phase+(side>0?0:.5))%1;
  const stance=.49-.17*b.run,reach=(52+42*b.run)*stance*.5;
  const swing=clamp((f-stance)/(1-stance),0,1);
  // A planted sole travels at ground speed. After toe-off the heel trails
  // the pelvis, folds towards it, then extends ahead for the next contact.
  const tread=f<stance?1-2*f/stance:
    -1-.19*posePulse(swing,.19,.43)+2.105*poseEase((swing-.17)/.74)-.105*poseEase((swing-.91)/.09);
  const lift=posePulse(swing,.39,1),toe=.94*posePulse(swing,.27,.68)-.39*posePulse(swing-.61,.22,.39);
  const weight=(1-.53*b.act)*(1-b.settle),run=b.run*weight;
  const travel=tread*reach*poseEase(Math.min(1,b.run*2.6))*weight,sideView=Math.abs(b.vx)*run;
  const hx=b.hipX+side*(heroBones.hip-3.65*sideView),hy=b.hipY-3;
  const plant=b.hit*6.6+b.guard*3.8+b.wind*2.4+b.settle*7+b.brake*3;
  const step=side*plant+(side>0?-6:-21)*b.slide;
  const x=side*(9-5*sideView)+travel*b.vx+step*b.ax-3*b.launch*b.ax+side*plant*b.ay*b.ay*.46;
  const floor=2+side*1.12+travel*b.vy*.46+step*b.ay*.41;
  const rise=lift*(6.2+6.1*run)*run+(side<0?10.6:4.6)*b.slide+b.bell*5;
  const y=floor-rise;
  const bend=(b.front||b.back?side*.48:1)*(.64+.31*run+.23*b.hit);
  g.save();g.globalAlpha=.53*clamp(1-rise/10,0,1);
  g.fillStyle="#170c19";g.beginPath();g.ellipse(x+2,floor+3,8.2,2.1,0,0,TAU);g.fill();g.restore();
  poseJoint(g,s,2,hx,hy,x,y,heroBones.thigh,heroBones.shin,bend,side<0);
  g.save();g.translate(x,y);g.rotate(toe*run+(.69-side*.27)*b.slide);
  if(b.front||b.back)g.scale(side*.73,1);
  g.drawImage(s,360,126,57,30,-6,-5,19,10);g.restore();
}
function poseArm(g,s,b,near){
  const sign=near?1:-1;
  const tx=near?b.gx:b.lx,ty=near?b.gy:b.ly;
  const shared=!near&&(b.id==="spear"||b.id==="hammer"||b.id==="glaive");
  const cross=!near&&b.pair&&b.act>0;
  // Bring the shoulder round a little when reaching across the chest.
  const reach=poseEase((tx-b.bodyX+10)/30);
  let x=b.bodyX+sign*(heroBones.shoulder-b.act*2.6)+b.twist*sign*3;
  let y=b.bodyY-2+sign*(1.8*b.stride+2*b.twist)-2*b.wind;
  if(!near)x+=(shared||cross?13:8)*reach;
  if(near)x-=18*b.slide;
  const d=Math.hypot(tx-x,ty-y);
  const shrug=clamp((d-heroBones.upper-heroBones.fore)/Math.max(1,d),0,.32);
  x+=shrug*(tx-x);y+=shrug*(ty-y);
  const bend=near?-.84:.88-1.84*poseEase((tx-x+3)/15);
  poseJoint(g,s,0,x,y,tx,ty,heroBones.upper,heroBones.fore,bend,!near);
}
function poseGrip(g,s,x,y,glove){
  if(!glove)g.drawImage(s,438,123,36,36,x-6,y-6,12,12);
}

function poseWeapon(g,b,other){
  const {id}=b,x=other?b.lx:b.gx,y=other?b.ly:b.gy,a=other?b.otherAngle:b.angle;
  const size=b.size;
  g.save();g.translate(x,y);
  if(id==="shield"){
    // The crest stays above the point. Turn the face of the shield
    // towards the blow instead of rotating it like a sword.
    g.translate(4*Math.cos(a),3*Math.sin(a));
    g.rotate(.38*b.lean+.16*Math.sin(a)-.14*b.guard);
    g.scale(.81+.19*Math.abs(b.ay),1);
    paintWeapon(id,-12*size,0,0,size,g,true);g.restore();return;
  }
  g.rotate(a);
  if(!b.pair)g.scale(b.along,1);
  if(id==="bow"){
    // The grip, tips and string all use the bow's own coordinates.
    const tail=-b.nock/b.along,tip=tail+51;
    paintWeapon(id,-26*size,0,0,size,g,true);
    g.beginPath();g.moveTo(-31*size,-37*size);g.lineTo(tail,0);g.lineTo(-31*size,37*size);
    g.strokeStyle="#fff2c8";g.lineWidth=1.05;g.stroke();
    if(b.nocked){
      g.beginPath();g.moveTo(tail,0);g.lineTo(tip,0);g.strokeStyle="#dba671";g.lineWidth=2;g.stroke();
      g.beginPath();g.moveTo(tip+5,0);g.lineTo(tip-4,-3);g.lineTo(tip-2,0);g.lineTo(tip-4,3);
      g.fillStyle="#fff4d5";g.fill();
    }
  }else if(id==="sickle"&&b.tether){
    g.fillStyle="#694530";g.fillRect(-10,-2.7,22,5.4);
    g.fillStyle="#ccec8f";g.fillRect(9,-4,4,8);
  }else if(id){
    paintWeapon(id,0,0,0,size,g,true);
    if(id==="sickle"){
      // Leave the chain hanging from the pommel when the grip turns.
      g.translate(-22*size,0);g.scale(1/b.along,1);g.rotate(-a);
      g.rotate(.17*b.stride+.33*b.push+.53*b.slide);
      g.lineWidth=1.18;g.strokeStyle=weaponBook[id].color;
      for(let i=0;i<5;i++){
        g.beginPath();g.ellipse(0,2.6+i*3.1,i%2?1.05:2.05,3,0,0,TAU);g.stroke();
      }
    }
    if(id==="prism"||id==="bellstaff"){
      g.beginPath();g.arc((id==="prism"?64:48)*size,0,2+4*b.hit,0,TAU);
      g.fillStyle=weaponBook[id].color;g.fill();
    }
  }else{
    g.fillStyle="#462132";g.fillRect(-7,-2,16,4);
    g.beginPath();g.moveTo(4,-4);g.lineTo(26,-3);g.lineTo(37,0);g.lineTo(26,3);g.lineTo(4,4);g.closePath();
    g.strokeStyle="#53231c";g.lineWidth=1.3;g.stroke();g.fillStyle="#c66438";g.fill();
    g.fillStyle="#fff0c7";g.fillRect(5,-3,21,1.7);g.fillStyle="#ffbb67";g.fillRect(6,-.6,26,1.2);
    g.fillStyle="#ffda85";g.fillRect(3,-7,2.6,14);
  }
  g.restore();
}
function paintHeroBody(g,s,b,p){
  g.save();g.translate(b.bodyX,b.bodyY);g.rotate(b.lean);
  g.scale(1-.074*Math.abs(b.twist)+.045*b.recoil,1-.052*b.recoil+.035*b.slide);
  g.drawImage(s,b.back?141:3,6,126,126,-21,-16,42,42);
  g.restore();
  const blink=!smallMotion&&(visualTime+1.13)%3.71<.102||b.hurt>.69;
  const view=b.back?2:b.front?1:0;
  g.save();g.translate(b.neckX,b.neckY-2);g.rotate(b.headAngle);
  g.drawImage(s,view*108+3,blink?230:134,102,82,-17,-58/3,34,82/3);g.restore();
  g.save();g.translate(b.neckX,b.neckY);g.rotate(b.lean);
  g.beginPath();g.moveTo(-13,-2);g.quadraticCurveTo(1,5,13,-2);
  g.lineTo(15,3);g.quadraticCurveTo(1,11,-15,3);g.closePath();
  g.fillStyle="#9c2330";g.fill();g.lineWidth=1;g.strokeStyle="#661c29";g.stroke();
  g.beginPath();g.moveTo(-13,-1);g.quadraticCurveTo(2,6,13,-1);g.strokeStyle="#ff9662";g.stroke();
  if(b.back){
    g.restore();
    drawSash(p,b,g);
    g.save();g.translate(b.neckX,b.neckY);g.rotate(b.lean);
  }
  g.translate(b.back?0:-7,3);
  g.fillStyle="#ffbe57";g.beginPath();g.arc(0,0,3.5,0,TAU);g.fill();
  g.fillStyle="#fffae6";g.fillRect(-1,-2,1.6,4);g.fillRect(-2,-1,4,1.6);g.restore();
}
function heroFrame(p){
  const img=art.hero;
  if(!img?.complete||!img.naturalWidth)return null;
  const s=scenicPlate("hero-parts",564,324,makeHeroParts);
  const density=touchUI?1.5:2;
  const sheet=scenicPlate("hero-pose-"+density,224*density,208*density,()=>{});
  const g=sheet?.getContext("2d");
  if(!s||!g||g.isContextLost?.())return null;
  const b=heroPose(p);
  g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,sheet.width,sheet.height);
  g.setTransform(density*b.dir,0,0,density,112*density,132*density);
  const glove=b.id==="gauntlets";
  const twoHands=b.id==="spear"||b.id==="hammer"||b.id==="glaive"||b.id==="bow"&&b.act>.1;
  const nearBehind=b.back&&b.slide<.45;
  const farBehind=b.back||(!b.pair&&!twoHands&&!b.casting);
  if(!b.back)drawSash(p,b,g);
  poseFoot(g,s,b,-1);poseFoot(g,s,b,1);
  // At each depth draw arms, weapon, then fingers. Both grips on a
  // shared shaft belong behind the torso and sash when facing away.
  for(let layer=0;layer<2;layer++){
    if(layer===1)paintHeroBody(g,s,b,p);
    const near=nearBehind===(layer===0),far=farBehind===(layer===0);
    if(far)poseArm(g,s,b,false);
    if(near){poseArm(g,s,b,true);poseWeapon(g,b,false)}
    if(far&&b.pair)poseWeapon(g,b,true);
    if(near)poseGrip(g,s,b.gx,b.gy,glove||b.id==="shield");
    if(far)poseGrip(g,s,b.lx,b.ly,glove);
  }
  if(b.casting>0||b.bell>0){
    g.beginPath();g.arc(b.lx,b.ly,2.3+3*b.casting,0,TAU);
    g.fillStyle=b.bell>0?"#fff8bf":"#ffd480";g.globalAlpha=Math.max(b.casting,b.bell);g.fill();g.globalAlpha=1;
  }
  return {sheet,b};
}

function castHeroOnStone(actor,time){
  const {x,y}=player,sheet=actor.sheet;
  const room=floor.nodes[floor.owners[tileAt(x,y)]];
  const rake=room?room.flip*.32-(x-room.x)*.0012:.34;
  ctx.save();ctx.translate(x,y+4);
  if((stage===1||stage===4)&&!slowMobile){
    ctx.save();ctx.transform(1,0,.04,-.69,0,2);
    ctx.globalAlpha=stage===1?.33:.16;
    const bands=touchUI?3:6,sh=sheet.height/bands,dh=208/bands;
    for(let i=0;i<bands;i++){
      const offset=Math.sin(y*.15+i*1.2+time*3)*(1-i/bands)*2.8;
      ctx.drawImage(sheet,0,i*sh,sheet.width,sh,-112+offset,dh*i-132,224,dh);
    }
    ctx.restore();
    if(stage===1&&player.moving&&!smallMotion){
      const k=time*2%1;
      ctx.beginPath();ctx.ellipse(0,0,17+32*k,6+12*k,0,0,TAU);ctx.strokeStyle="#bceaff";ctx.lineWidth=1.1;ctx.globalAlpha=.59*(1-k);ctx.stroke();
    }
  }
  const shadow=scenicPlate("hero-cast",168,156,()=>{});
  const g=shadow?.getContext("2d");
  if(g&&!g.isContextLost?.()){
    g.globalCompositeOperation="copy";g.drawImage(sheet,0,0,168,156);
    g.globalCompositeOperation="source-in";g.fillStyle="#03020abc";g.fillRect(0,0,168,156);
    ctx.globalAlpha=stage===1?.41:.77;ctx.transform(1,0,rake,-.61,0,0);
    ctx.drawImage(shadow,-112,-132,224,208);
  }
  ctx.restore();
}
// A crown of chased brass feathers. Each vane pivots independently about
// the shoulder. The enamel, raised rib and edge reflection share a single atlas.
function gildedFeather(p,w,h){
  const metal=p.createLinearGradient(0,0,0,h);
  ["#fff8d8","#ffd172","#c7772c","#fbd28b","#743b28","#361c25","#ffae54"].forEach((c,i)=>metal.addColorStop(i/6,c));
  p.translate(2,20);
  p.beginPath();p.moveTo(0,1);p.bezierCurveTo(53,-24,134,-2,233,-18);
  p.quadraticCurveTo(195,3,139,6);p.lineTo(154,2);p.quadraticCurveTo(102,18,36,11);
  p.lineTo(0,1);p.closePath();p.fillStyle=metal;p.fill();
  p.lineWidth=1.4;p.strokeStyle="#ffda89";p.stroke();
  p.beginPath();p.moveTo(3,1);p.bezierCurveTo(96,-7,134,4,231,-18);
  p.strokeStyle="#fff9cf";p.lineWidth=1.6;p.stroke();
  p.beginPath();p.moveTo(32,0);p.lineTo(54,-6);p.lineTo(83,-3);p.lineTo(54,5);p.closePath();
  p.fillStyle="#632421";p.fill();p.strokeStyle="#f8ce76";p.stroke();
  p.fillStyle="#fff1be";p.fillRect(49,-2,9,2.5);
}
function showSeraph(x,y,spread,alpha,size){
  if(alpha<.015||smallMotion||slowMobile)return;
  const feather=scenicPlate("oath-quill",240,40,gildedFeather);
  if(!feather)return;
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);ctx.globalAlpha=alpha;
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    glow(86,-35,127,"#ff952d58");
    for(let i=0;i<9;i++){
      const open=poseEase((spread-i*.032)*1.5);
      const len=(204-13.7*i)*(.37+.63*open);
      ctx.save();ctx.translate(8+i*2,-6+i*1.6);
      ctx.rotate(-1.27+.054*i+open*(.61+.074*i));
      ctx.drawImage(feather,-2,-11,len,22);
      if(i<4)weaponGlint(len*.94,-8,3.1+open,"#fff6c4");
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.restore();
}
function procession(){
  // Spawn light stays fixed to the landing. No camera/aim transform or input lock.
  if(smallMotion||slowMobile||scene>=1.95||!arrivalFloors.has(floor))return;
  const node=floor.nodes[0],x=node.x,y=node.y+116;
  const t=scene,open=poseEase((t+.06)/.74);
  const alpha=(1-poseEase((t-.79)/1.16))*clamp(1-Math.hypot(player.x-x,player.y-y)/164,0,1);
  if(alpha<.02)return;
  const c=skylight[stage];
  const beam=scenicPlate("altar-light",192,384,(p,w,h)=>{
    for(let i=0;i<23;i++){
      const offset=(i*47%155)-77,width=2+(i*23%13);
      const g=p.createLinearGradient(0,0,0,h);
      g.addColorStop(0,"#ffbd5500");g.addColorStop(.68,"#ffbf562a");g.addColorStop(.94,"#fff4b554");g.addColorStop(1,"#ffdd9e00");
      p.fillStyle=g;p.beginPath();p.moveTo(96+offset,0);p.lineTo(96+offset+width,0);
      p.lineTo(96+offset*.44+width*.51,h);p.lineTo(96+offset*.44,h);p.fill();
    }
  });
  ctx.save();ctx.translate(x,y);ctx.globalCompositeOperation="lighter";ctx.globalAlpha=alpha;
  glow(0,-73,206,c+"55");glow(0,-5,93,"#ffb1599a");
  if(beam)ctx.drawImage(beam,-122,-461,244,480);
  ctx.save();ctx.scale(1,.43);
  const r=44+open*107;
  dial(0,0,r,t*.69,"#ffe4a6ab",36,15);
  circle(0,0,r-7,c+"98",7);circle(0,0,r-7,"#fff1c4ca",1.7);
  ctx.restore();
  for(let i=0;i<(touchUI?22:36);i++){
    const q=(t*.46+i*.618)%1,u=Math.sin(4.32*i+t*.62)*(39+q*170),v=-q*(109+i*37%151);
    ctx.globalAlpha=alpha*Math.sin(q*PI);
    if(i%4===0)weaponGlint(u,v,3.1,"#fff0be");
    else line(u,v,u+1,v+8,c,1.5);
  }
  ctx.restore();
  showSeraph(x,y-42,open,alpha*.82,.96+.06*Math.sin(3*t));
}
function drawPlayer(actor=heroFrame(player)){
  const p=player;
  groundShadow(p.x,p.y,22,false);
  const ready=p.ash>=100,time=smallMotion?0:visualTime;
  glow(p.x,p.y,64,ready?"#ffae5376":"#ff874344");
  if(ready){
    if(scene>1.95)showSeraph(p.x,p.y-43,.86+.07*Math.sin(time*3.5),.72,.34);
    dial(p.x,p.y+2,29,time*.64,"#ffe0a6",18,6);
    for(let i=0;i<3;i++){
      const a=time*1.61+i*TAU/3;
      weaponGlint(p.x+26*Math.cos(a),p.y+22*Math.sin(a),3,"#fff8cf");
    }
  }
  if(p.dash>0){
    ctx.save();ctx.translate(p.x,p.y-13);ctx.rotate(p.dashA);
    for(const sign of [-1,1]){
      const col=p.perfect?"#99f4f7":"#ffd58e";
      ctx.beginPath();ctx.moveTo(9,sign*7);ctx.quadraticCurveTo(-25,sign*22,-76,sign*8);
      ctx.quadraticCurveTo(-32,sign*26,9,sign*7);ctx.fillStyle=col;ctx.fill();
    }
    ctx.restore();
  }
  circle(p.x,p.y+2,20,p.ash>=100?"#ffe093":"#f9a674",p.ash>=100?2.3:1.25);
  if(linkOpen(p)){circle(p.x,p.y+2,26,"#ffe5a7",2);glow(p.x,p.y,42,"#ffd18c43")}
  if(p.revives)circle(p.x,p.y+2,25,"#ffedbf91",1.2);
  const head=range(p.x,p.y+2,p.a,25),left=range(head.x,head.y,p.a+2.45,6),right=range(head.x,head.y,p.a-2.45,6);
  ctx.fillStyle="#ffdfb3";ctx.beginPath();ctx.moveTo(head.x,head.y);ctx.lineTo(left.x,left.y);ctx.lineTo(right.x,right.y);ctx.fill();
  if(p.inv>0&&p.dash<=0&&Math.sin(visualTime*43)<0)ctx.globalAlpha=scene<.8?.89:.56;
  if(actor){
    ctx.drawImage(actor.sheet,p.x-112,p.y-132,224,208);
  }else{
    const face=Math.cos(p.a)>.07?-1:1;
    drawSash(p,null);equippedHero(p,p.y,face,0);drawClasp(p,p.y,face,0);
  }

  if(p.parry>0){ctx.beginPath();ctx.arc(p.x,p.y,35,p.parryAngle-SHIELD_GUARD.angle,p.parryAngle+SHIELD_GUARD.angle);ctx.strokeStyle="#ffe094";ctx.lineWidth=3;ctx.stroke()}
  ctx.globalAlpha=1;
}
function drawSlash(f){
  const t=1-f.life/f.max, heavy=f.key==="cleave", r=f.r*(.88+.12*t);
  ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.a);ctx.globalCompositeOperation="lighter";
  if(f.key==="thrust"){
    const g=ctx.createLinearGradient(0,0,r,0);g.addColorStop(0,"#f5572720");g.addColorStop(.55,"#fa774cba");g.addColorStop(1,f.perfect?"#fff1af":"#ffd4bb");
    const width=(f.perfect?24:19)*(1-.45*t);
    ctx.beginPath();ctx.moveTo(0,width*.45);ctx.quadraticCurveTo(r*.56,width,r,0);ctx.quadraticCurveTo(r*.62,-width,0,-width*.45);ctx.closePath();ctx.fillStyle=g;ctx.fill();
    line(r*.1,0,r,0,"#fff1db",2.6);ctx.restore();return;
  }
  const start=-f.arc, end=Math.min(f.arc,start+(f.arc*2)*(.5+1.65*t));
  const g=ctx.createRadialGradient(0,0,r*.50,0,0,r);
  g.addColorStop(0,"#fb512800");g.addColorStop(.51,"#f654362c");g.addColorStop(.87,heavy?"#ff874fe8":"#ef5238a8");g.addColorStop(.98,f.perfect?"#fff1baf7":"#ffe3afcf");g.addColorStop(1,"#ffad6c10");
  ctx.beginPath();ctx.arc(0,0,r,start,end);ctx.arc(0,0,r*(heavy?.62:.73),end,start,true);ctx.closePath();ctx.fillStyle=g;ctx.fill();
  ctx.beginPath();ctx.arc(0,0,r*.974,start*.91,end*.96);ctx.strokeStyle=f.perfect?"#fff1b7":"#ffe9beac";ctx.lineWidth=heavy?3.6:2.1;ctx.stroke();
  const x=Math.cos(end)*r*.95,y=Math.sin(end)*r*.95;
  weaponGlint(x,y,f.perfect?11:7,"#fff3cb");
  for(let i=1;i<=3;i++){
    const rad=r*(.99-.067*i);
    ctx.beginPath();ctx.arc(0,0,rad,start+.11*i,end);
    ctx.strokeStyle=i===1?"#ffc078dc":"#ff6a3988";ctx.lineWidth=heavy?2.5:1.25;ctx.stroke();
  }

  ctx.restore();
}
function drawEmber(orb){
  const outer=Math.abs(orb.side)>=2,r=outer?7.5:orb.side?9:10.5;
  // Lift the start of the trail to the casting palm, then meet the ground-plane path.
  const lift=1-poseEase((elapsed-(heroRig?.throwAt??-10))/.21);
  const x=orb.x+Math.cos(orb.a)*lift*9,y=orb.y-8+lift*(Math.sin(orb.a)*9-23),heat=outer?"#ffbd52":"#ff712b";
  const wave=smallMotion?0:Math.sin(visualTime*32+orb.side*3)*.22;
  glow(x,y,r*4.7,heat+"8b");
  ctx.save();ctx.translate(x,y);ctx.rotate(orb.a);ctx.scale(r,r);
  ctx.beginPath();ctx.moveTo(.65,.75);ctx.quadraticCurveTo(-1,1.32,-5.8,wave);
  ctx.quadraticCurveTo(-2,-.3,-3.7,-.8);ctx.quadraticCurveTo(-1.6,-.45,.6,-.91);
  ctx.fillStyle=heat+"a3";ctx.fill();
  for(let side=-1;side<=1;side+=2){
    ctx.beginPath();ctx.moveTo(-.22,side*.65);
    ctx.quadraticCurveTo(-1.8,side*.59+wave,-4.7,side*.3+wave);
    ctx.quadraticCurveTo(-2,side*.24-wave,-.1,-side*.37);
    ctx.fillStyle=side>0?"#fff8c990":"#ffbc55ce";ctx.fill();
    if(!slowMobile)oval(-3+side*wave*6,side*1.13+wave,.21,.082,"#ffda91");
  }
  oval(0,0,1,1,heat);circle(0,0,1,"#ffe09c",.15);
  oval(.1,0,.74,.72,"#ffcf61");oval(.25,-.03,.48,.51,"#fffbe0");
  ctx.beginPath();ctx.arc(.04,0,1.24,-1.1,1.14);ctx.lineWidth=.1;ctx.strokeStyle="#ffda9bdb";ctx.stroke();
  ctx.restore();
}
function bellWave(f,life){
  const r=Math.max(1,f.r*(1-life)*1.25),x=f.x,y=f.y;
  ctx.save();ctx.translate(x,y);
  glow(0,0,Math.min(r,550),"#ff932b49");
  if(!smallMotion)glow(0,-20,160*life,"#ffd27a7a");
  circle(0,0,r,"#ffa64d62",18);circle(0,0,r,"#ffe49b",4.6);
  circle(0,0,r*.88,"#ffba62b2",2.1);circle(0,0,r*.85,"#fff1bd",1.3);
  if(r>40&&!slowMobile){
    dial(0,0,r-5,.18*life,"#ffdaa1",72,Math.min(25,r*.1));
    ctx.beginPath();
    for(let i=0;i<12;i++){
      const a=i*PI/6-.31*life,c=Math.cos(a),s=Math.sin(a),z=r*.82;
      ctx.moveTo(r*.99*c,r*.99*s);ctx.lineTo(z*c+s*9,z*s-c*9);
      ctx.lineTo(z*.91*c,z*.91*s);ctx.lineTo(z*c-s*9,z*s+c*9);ctx.closePath();
    }
    ctx.fillStyle="#ffc26555";ctx.fill();ctx.strokeStyle="#ffdc9ebe";ctx.lineWidth=1.4;ctx.stroke();
  }
  const rise=1-life;
  if(!slowMobile&&r>20){
    ctx.save();ctx.globalCompositeOperation="lighter";
    for(let i=0;i<24;i++){
      const angle=i*TAU/24+.087*rise,l=r*(i%3?.89:.68);
      const u=Math.cos(angle),v=Math.sin(angle);
      line(l*u,l*v,r*u,r*v,i%3?"#ff8e373e":"#ffcf8480",i%3?1.7:4);
      if(i%3===0)weaponGlint(r*u,r*v,life*12,"#fff6c0");
    }
    ctx.restore();
  }
  ctx.translate(0,-97-71*rise);ctx.scale(.77+.64*rise,.77+.64*rise);
  glow(0,-16,134,"#ffad3c9a");
  ctx.save();ctx.globalCompositeOperation="lighter";
  const ray=ctx.createLinearGradient(0,-215,0,63);
  ray.addColorStop(0,"#ffc87f00");ray.addColorStop(.82,"#ffd07a73");ray.addColorStop(1,"#f5893000");
  ctx.fillStyle=ray;
  for(const x of [-52,-37,-26,4,18,44])ctx.fillRect(x,-215,x%3?3:12,278);
  circle(0,-19,65,"#ffd47cbe",1.4);
  dial(0,-19,71,smallMotion?0:rise*.75,"#ffe6a2",36,11);
  ctx.restore();
  ctx.rotate(smallMotion?0:Math.sin(rise*16)*.17*life);
  const gold=ctx.createLinearGradient(-42,-34,41,3);
  ["#ffab39","#ffefae","#bf6925","#6c311c","#fdb55a","#ffeaa6"].forEach((c,i)=>gold.addColorStop(i/5,c));
  circle(0,-64,7,"#fff4ae",3.5);
  ctx.beginPath();ctx.moveTo(-42,6);ctx.quadraticCurveTo(-26,-3,-25,-31);
  ctx.bezierCurveTo(-23,-65,23,-65,25,-31);ctx.quadraticCurveTo(26,-3,42,6);
  ctx.closePath();ctx.fillStyle=gold;ctx.fill();ctx.strokeStyle="#fff6bf";ctx.lineWidth=2.1;ctx.stroke();
  for(const [z,w] of [[-38,24],[-31,25],[-4,33],[2,39]]){
    line(-w,z+1,w,z+1,"#703313",2);line(-w,z,w,z,"#fff1ae",1.7);
  }
  oval(0,8,43,6,"#fff0a6");oval(0,8,39,4,"#6e311c");
  oval(0,11,7,7,"#ffcf65");weaponGlint(0,-18,9,"#fffac5");weaponGlint(-29,5,9,"#fffaea");
  ctx.restore();

}
function drawEffects(actor){
  for(const orb of orbs)if(inView(orb.x,orb.y,65))drawEmber(orb);

  for(const s of shots){
    if(touchUI&&!inView(s.x,s.y,36))continue;
    const tail=range(s.x,s.y,s.a+PI,24);
    glow(s.x,s.y,24,s.color+"88");line(s.x,s.y,tail.x,tail.y,s.color+"65",5.2);
    line(s.x,s.y,tail.x,tail.y,s.color,1.4);oval(s.x,s.y,s.r*.9,s.r*.9,"#350e20");
    circle(s.x,s.y,s.r,s.color,1.8);oval(s.x,s.y,s.r*.6,s.r*.6,"#fff3ce");

  }
  for(const f of fx){
    if(touchUI&&!inView(f.x,f.y,Math.max(100,(f.r??0)*1.25)))continue;
    const life=clamp(f.life/f.max,0,1);ctx.globalAlpha=life;
    if(f.type==="slash")drawSlash(f);
    if(f.type==="ghost"){
      ctx.globalAlpha=life*.19;
      if(!slowMobile&&actor&&actor.b.id===f.id)ctx.drawImage(actor.sheet,f.x-112,f.y-132,224,208);
      else if(!slowMobile)equippedHero({x:f.x,a:f.a,weapons:[f.id],weaponSlot:0,dash:1},f.y,Math.cos(f.a)>.07?-1:1,0);
      glow(f.x,f.y-11,34,"#ffcb8d");
    }
    if(f.type==="ring"){
      const r=Math.max(1,f.r*(1-life));
      circle(f.x,f.y,r,f.color,1+life*3);
      if(!slowMobile&&life>.35){
        glow(f.x,f.y,Math.min(85,f.r),f.color+"49");
        if(f.r>50)circle(f.x,f.y,r*.81,"#fff2ccad",1.5);
        if(f.max===.35||f.r<35)weaponGlint(f.x,f.y-8,17*life,"#fff8cd");
      }
    }
    if(f.type==="sentinel-sweep")drawSentinelSweep(f.x,f.y,f.a,f.r,"#fe945759","#ffdba4",3.5);
    if(f.type==="nova")bellWave(f,life);

  }
  ctx.globalAlpha=1;
  ctx.globalCompositeOperation="lighter";
  for(const d of debris)if(inView(d.x,d.y,24)){
    const life=clamp(d.life/d.max,0,1);ctx.globalAlpha=life;
    line(d.x,d.y,d.x-d.vx*.054,d.y-d.vy*.054,d.color,d.r);
    if(d.r>2&&!slowMobile){glow(d.x,d.y,8,d.color+"5a");oval(d.x,d.y,1.4,1.4,"#fff1b5")}
  }
  ctx.globalCompositeOperation="source-over";
  ctx.textAlign="center";ctx.font="800 19px system-ui";
  for(const f of floats)if(!touchUI||inView(f.x,f.y,40)){
    ctx.globalAlpha=clamp(f.life*3,0,1);
    const size=smallMotion?1:1+Math.max(0,f.life-.48)*1.7;
    ctx.save();ctx.translate(f.x,f.y);ctx.scale(size,size);
    ctx.lineWidth=4;ctx.strokeStyle="#110910de";ctx.strokeText(f.text,0,0);ctx.fillStyle=f.color;ctx.fillText(f.text,0,0);ctx.restore();
  }

  ctx.globalAlpha=1;
}


function drawChamber(){
  for(const node of floor.nodes){
    const {x,y}=node;
    if(x<camera.x-150||x>camera.x+W+150||y<camera.y-150||y>camera.y+H+150)continue;
    if(!node.visited&&chamber!==node)continue;
    const color=chambers[node.kind].color, size=node.kind==="gate"?80:58;
    const mosaic=node.form==="landing"||node.form==="nave"||node.form==="cloister";
    glow(x,y,140,color+(mosaic?"14":"24"));
    if(!mosaic){circle(x,y,size,color+"60",1.5);circle(x,y,size*.74,color+"52",1)}
    ctx.textAlign="center";ctx.font="700 25px Georgia";ctx.fillStyle=color+"ab";
    if(!sceneryRelief||!floor.sceneryScale||!hasSeal(node))ctx.fillText(chambers[node.kind].icon,x,y+8);
    if(node.cache&&node.done&&!node.claimed){glow(x,y,61,"#a1d2a051");circle(x,y,25,"#a1d2a0",2);ctx.fillStyle="#bce3ac";ctx.fillText("✚",x,y+8)}
  }
  if(!pulse)return;
  const danger=floor.safe?"#8be7d2":"#ff795f", progress=clamp(1-(pulse.at-scene)/.85,0,1);
  ctx.fillStyle=danger+"2d";ctx.strokeStyle=danger+"b5";ctx.lineWidth=1.5+progress;
  for(const z of pulse.zones){
    if(z.w){
      ctx.fillRect(z.x,z.y,z.w,z.h);ctx.strokeRect(z.x,z.y,z.w,z.h);
      ctx.fillStyle=danger+"38";
      ctx.fillRect(z.x,z.y,z.w>z.h?z.w*progress:z.w,z.w>z.h?z.h:z.h*progress);
      ctx.fillStyle=danger+"2d";
    }else{
      ctx.beginPath();ctx.arc(z.x,z.y,z.r,0,TAU);
      if(z.inner){ctx.moveTo(z.x+z.inner,z.y);ctx.arc(z.x,z.y,z.inner,0,TAU,true)}
      ctx.fill();ctx.stroke();
      const radius=(z.inner??0)+(z.r-(z.inner??0))*progress;
      circle(z.x,z.y,Math.max(1,radius),danger,2.2);
      ctx.strokeStyle=danger+"b5";
    }
  }
}
// Seals are fixed for the lifetime of a floor. Join their tiles into a
// single door, including the extra width at bends. No artwork goes in saves.
const thresholdCache=new WeakMap();
function thresholdSpans(map){
  if(thresholdCache.has(map))return thresholdCache.get(map);
  const spans=[];
  for(let i=0;i<map.seals.length;i++){
    const lock=map.seals[i];if(!lock)continue;
    const x=i%MAZE_COLS,y=Math.floor(i/MAZE_COLS);
    if((x&&map.seals[i-1]===lock)||map.seals[i-MAZE_COLS]===lock)continue;
    const upright=map.seals[i+MAZE_COLS]===lock;
    let n=1;
    while((upright?y+n<MAZE_ROWS:x+n<MAZE_COLS)&&map.seals[i+n*(upright?MAZE_COLS:1)]===lock)n++;
    spans.push({x:(x+(upright?1:n)*.5)*TILE,y:(y+(upright?n:1)*.5)*TILE,span:n*TILE,lock,upright});
  }
  thresholdCache.set(map,spans);
  return spans;
}
// Take the actual materials from the ruin atlas. Each sample's long
// axis follows the relief, leadwork, root, oak grain, wing, or brocade.
const gateMaterials=[
  [231,578,141,61,-.57,"#3c281d","#dfa364"],
  [694,159,174,76,1.26,"#102635","#80bedc"],
  [937,204,194,85,1.12,"#1b2418","#b2cb74"],
  [123,455,147,43,-.34,"#301d1d","#ff7b36"],
  [528,589,155,58,1.16,"#1e2737","#c5e2f6"],
  [1044,530,191,70,-.85,"#281831","#b793d9"],
  [1158,975,193,78,1.32,"#2a1219","#cd4332"]
];
// A small height buffer for the hardware only. Overlapping surfaces are
// resolved before lighting, so rolled links can pass through each other.
// This runs when the closed gate is baked, never in its normal draw path.
function gateIronwork(p,gate,level){
  const boss=gate.lock===BOSS_ROOM_SEAL,bolt=gate.lock===2;
  const extent=gate.span/2-19,upright=gate.upright;
  const d=2,w=(extent+14)*2*d,h=74*d;
  const sheet=document.createElement("canvas");
  sheet.width=w;sheet.height=h;
  const q=sheet.getContext("2d");
  if(!q||q===ctx||q.isContextLost?.())return;
  const pic=q.createImageData(w,h);if(!pic?.data)return;
  const z=new Float32Array(w*h),metal=new Uint8Array(w*h),pixels=pic.data;
  let seed=(gate.x*57+gate.y*133+level*973)>>>0;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  // Sweep a round bar through 3D, storing only the exposed surface.
  function dab(x,y,height,r,kind){
    x=x*d+w/2;y=y*d+h/2;
    const a=Math.ceil(x-r*d),b=x+r*d,c=Math.ceil(y-r*d),e=y+r*d;
    for(let v=c;v<=e;v++)for(let u=a;u<=b;u++){
      const k=v*w+u,f=r*r-((u-x)*(u-x)+(v-y)*(v-y))/(d*d);
      if(f<=0)continue;
      const front=height+Math.sqrt(f);
      if(front>z[k]){z[k]=front;metal[k]=kind}
    }
  }
  function chain(y0,y1,sag,lift){
    const n=Math.max(7,2*Math.round(extent/(boss?12.3:10.9))+1),pitch=2*extent/n;
    const radius=pitch*.36,straight=pitch*.295,bar=pitch*.14;
    for(let i=0;i<n;i++){
      const t=(i+.5)/n;
      // Pull from the middle, with a little slack either side of the lock.
      const bend=1-Math.abs(t*2-1);
      const x=(t*2-1)*extent,y=y0+(y1-y0)*t+sag*bend*(1.35-.35*bend);
      const slope=(y1-y0+(t<.5?2:-2)*sag*(1.35-.7*bend))/(2*extent);
      const a=i===(n-1)/2?Math.atan2(y1-y0,2*extent):Math.atan(slope)+(rand()-.5)*.09;
      const roll=(i%2?-.99:.54)+(rand()-.5)*.33;
      const ca=Math.cos(a),sa=Math.sin(a),cr=Math.cos(roll),sr=Math.sin(roll);
      const link=(u,v)=>dab(x+u*ca-v*cr*sa,y+u*sa+v*cr*ca,lift+v*sr,bar,1);
      for(const side of [-1,1]){
        for(let j=0;j<=16;j++)link(straight*(j/8-1),side*radius);
        for(let j=0;j<=28;j++){
          const turn=PI*(j/28-.5);
          link(side*(straight+radius*Math.cos(turn)),radius*Math.sin(turn));
        }
      }
    }
    for(const s of [-1,1]){
      const y=s>0?y1:y0;
      for(let j=-4;j<=4;j+=.5)dab(s*extent,y+j,lift+2,1.85,2);
      for(const j of [-4,4])dab(s*extent,y+j,lift+3,1.7,3);
    }
  }
  if(boss){chain(-15,9,3,7);chain(11,-13,2,15)}
  else if(!bolt)chain(-13,-11,11,7);

  // The bow of the padlock passes behind one side of the fastening.
  // The body always hangs down in screen space, including on vertical doors.
  const a=(upright?-PI/2:0)+(bolt ? .09:boss?-.12:-.19);
  const ca=Math.cos(a),sa=Math.sin(a),anchor=bolt?0:boss?1:-1;
  const scale=boss?1.13:bolt ? .92:1,base=boss?17:9;
  function shackle(x,y,depth){
    dab((x*ca-y*sa)*scale,anchor+(x*sa+y*ca)*scale,base+depth,2.08*scale,1);
  }
  for(let j=0;j<=52;j++){
    const u=j*PI/52;
    shackle(6.2*Math.cos(u),.2-6.8*Math.sin(u),1+3*Math.cos(u));
  }
  for(let j=0;j<8;j+=.35){shackle(-6.2,j,-2+j*.76);shackle(6.2,j,4)}
  // Laminated lock case, clipped corners, raised iron bands, old brass
  // escutcheon. The key slot is cut into the plate, not painted on top.
  for(let j=-27*d;j<=27*d;j++)for(let i=-27*d;i<=27*d;i++){
    const x=(i*ca+j*sa)/(d*scale),y=(j*ca-i*sa)/(d*scale)-12.5;
    const u=Math.abs(x),v=Math.abs(y);
    const rim=Math.min(11.8-u,9.6-v,(17.5-u-v)*.707);
    if(rim<0)continue;
    const k=(j+h/2+anchor*d)*w+i+w/2;
    let height=base+6+Math.min(rim,1.35)-.04*y,kind=2;
    if(rim<.72)kind=1;
    if(rim>1.4&&rim<2.05)height-=.78;
    if(rim>2.05)height+=.55;
    const rail=Math.min(1.62-Math.abs(u-7.9),rim-.95);
    if(rail>0){height+=.85+Math.min(rail,.7);kind=1}
    const key=Math.sqrt(x*x+(y+.5)*(y+.5)*.82);
    if(key<5.05){
      height+=1.1+Math.min(.8,5.05-key);kind=3;
      if(key>3.78&&key<4.35)height-=.68;
      if(x*x+(y+1.45)*(y+1.45)<1.65*1.65||u<.82&&y>-.7&&y<3.4){
        height-=3.7;kind=4;
      }
    }
    const head=(u-7.9)**2+(v-5.1)**2;
    if(head<2.3){height+=Math.sqrt(2.3-head);kind=3}
    z[k]=height;metal[k]=kind;
  }

  // Raking light and contact shadows follow the room, not the link.
  const right=upright?-w:1,down=upright?1:w;
  const tones=[[0,0,0],[88,84,81],[58,52,50],[125,89,52],[10,8,8]];
  const tint=gateMaterials[level][6];
  const spill=[1,3,5].map(k=>parseInt(tint.slice(k,k+2),16)/255);
  for(let y=3;y<h-3;y++)for(let x=3;x<w-3;x++){
    const i=y*w+x,k=i*4,v=z[i],kind=metal[i];
    const cast=z[i-3*down+2*right]>v+1.35;
    if(!kind){
      pixels[k+3]=cast?138:z[i-down]||z[i+right]?86:0;
      continue;
    }
    const dx=clamp(z[i-right]-z[i+right],-2,2),dy=clamp(z[i-down]-z[i+down],-2,2);
    const inv=1/Math.sqrt(1+dx*dx+dy*dy);
    const lit=(.42*dx-.69*dy+.59)*inv;
    const shine=Math.max(0,(.26*dx-.41*dy+.874)*inv);
    const occlusion=clamp((z[i+1]+z[i-1]+z[i+w]+z[i-w])*.25-v,0,1);
    const light=(.41+.76*Math.max(0,lit))*(cast ? .59:1)*(1-.42*occlusion);
    const grain=rand(),rust=clamp(.43*Math.sin(.42*x+.31*y)+.28*Math.sin(.14*x-.64*y)+grain-.72,0,1);
    const gloss=(kind===1?139:kind===3?84:42)*shine**19*(1-rust)*(cast ? .18:1);
    const mineral=kind===4?0:Math.max(0,dx-dy)*inv*25;
    for(let c=0;c<3;c++){
      const oxide=rust*(c===0?36:c===1?4:-15);
      pixels[k+c]=kind===4?9:(tones[kind][c]+oxide+grain*27-12)*light+gloss+mineral*spill[c];
    }
    pixels[k+3]=255;
  }
  q.putImageData(pic,0,0);
  p.drawImage(sheet,-w/(2*d),-h/(2*d),w/d,h/d);
}
function forgeThreshold(p,gate,level,open,stone){
  const {span,lock}=gate,r=span/2,secret=lock===2,boss=lock===BOSS_ROOM_SEAL;
  const [sx,sy,sw,sh,angle,dark,light]=gateMaterials[level];
  const leak=boss?"#d84e2d":light;
  let seed=(gate.x*811+gate.y*37+level*211)>>>0;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const band=(y,h,...colors)=>{
    const g=p.createLinearGradient(0,y,0,y+h);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
  };
  const fill=(x,y,w,h,c)=>{p.fillStyle=c;p.fillRect(x,y,w,h)};
  function block(x,y,w,h,k,shade){
    if(stone)ruinStone(p,stone,x,y,w,h,k,shade);
    else fill(x-w/2,y,w,h,stoneColors[level]);
  }
  function rivet(x,y,s){
    p.beginPath();p.arc(x,y+.6,s+1,0,TAU);p.fillStyle="#07060bdd";p.fill();
    p.beginPath();p.arc(x,y,s,0,TAU);p.fillStyle="#655448";p.fill();
    fill(x-s*.48,y-s,s,.75,"#ddc9a0b5");
  }
  // Crops are bounded by chipped lips and proper side faces. A lengthwise
  // sample keeps the carving aligned to the actual axis of the passage.
  function relief(x,y,w,h,u,v,du,dv,a){
    if(!stone)return;
    p.save();p.beginPath();p.rect(x,y,w,h);p.clip();
    p.translate(x+w/2,y+h/2);p.scale(w/du,h/dv);p.rotate(-a);
    const extent=Math.ceil(Math.hypot(du,dv)*.5);
    p.drawImage(stone,u-extent,v-extent,extent*2,extent*2,-extent,-extent,extent*2,extent*2);
    p.restore();
  }
  const iron=band(-21,44,"#766557","#272026","#483c35","#1c1720","#100f14");
  function strap(x,width){
    p.save();p.translate(x,0);p.rotate((rnd()-.5)*.045);
    fill(-width*.5-1,-22,width+3,49,"#06050ad1");
    fill(-width*.5,-22,width,45,iron);
    fill(-width*.5,-22,1,43,"#cbb08866");
    fill(-width*.5,-22,width,1.1,"#ffe4ad8c");
    for(const y of [-16,15])rivet(0,y,1.5);
    p.restore();
  }
  function leaf(side){
    p.save();p.scale(side,1);
    const w=r-8;
    fill(1,-23,w+8,50,"#110e12");
    const count=Math.ceil(w/42);
    for(let j=0;j<count;j++)block(1+(j+.5)*w/count,-22,w/count+2,45,level+j,dark+"4a");
    // Set the weathered panel inside its metal channel. The reveal
    // darkens towards the hinge, leaving just a sliver of light at the seam.
    fill(1,-19,w,38,"#07060bd6");
    relief(2,-17,w,34,sx,sy,sw,sh,angle);
    fill(2,-17,w,34,band(-17,34,"#03020ac7",dark+"38",dark+"0a","#09070d74"));
    const sideShade=p.createLinearGradient(1,0,r,0);
    sideShade.addColorStop(0,"#06050cbe");sideShade.addColorStop(.13,"#06040a08");
    sideShade.addColorStop(.65,dark+"13");sideShade.addColorStop(1,"#06050bcc");
    fill(1,-22,w,45,sideShade);
    for(const y of [-21,16]){
      fill(2,y,w,5,band(y,5,"#97816b","#40362f","#1c1619","#0c0911"));
      fill(4,y,w*.31,.7,"#e9d2af70");
    }
    if(level===3){
      for(let x=16;x<r-24;x+=17){
        fill(x,-16,4,32,"#100a09b8");
        fill(x+.6,-15,1.2,30,band(-15,30,"#431f15",light,"#ffb348","#441711"));
      }
    }
    // Recessed drifts and trapped grit gather against the lower rail.
    for(let j=0;j<w*.81;j++){
      const x=rnd()*w,y=16-rnd()**3*(level===4?11:6);
      fill(x,y,.5+rnd()*2.7,.4+rnd(),level===4?"#d9edff73":rnd()<.75?"#0b080e80":"#cfb08e54");
    }
    strap(r-20,10);
    if(w>105)strap(w*(side===1?.51:.59),6);
    strap(6,8);
    p.restore();
  }
  if(!open){
    fill(-r-7,-35,span+14,91,band(-35,91,"#05040a00","#0504099c","#06040bde","#05040bbc","#05040c00"));
    fill(-r,-20,span,51,"#09080c");
    fill(-r,19,span,12,band(19,12,"#615044","#302529","#161119","#05030a"));
    leaf(-1);leaf(1);
    fill(-1.5,-22,3,46,"#070609");
    glow(0,-2,49,leak+"56",p);
    fill(-.72,-22,1.44,46,band(-22,46,dark,leak,leak,dark));
    // An iron sliding bolt secures the shortcut. The main doors have
    // ancient chains, doubled and crossed at the boss chamber.
    if(secret){
      fill(-34,-4,68,13,"#080611bb");
      fill(-34,-5,68,9,band(-5,9,"#9c8a70","#514941","#1e2020","#100f13"));
      for(const x of [-21,21]){
        fill(x-4,-9,9,18,"#0b080fe1");
        fill(x-3,-9,6,16,band(-9,16,"#92836b","#4c5f54","#252421","#484337"));
        rivet(x,-6,1.1);rivet(x,5,1.1);
      }
    }
    gateIronwork(p,gate,level);
  }else{
    for(const y of [-8,7]){
      fill(-r,y,span,2.7,"#0c0a1291");fill(-r,y+2.6,span,.95,"#a08c7066");
    }
  }
  // Match the adjacent parapet, including its depth and irregular joints.
  for(const side of [-1,1]){
    p.save();p.translate(side*r,0);p.scale(side,1);
    fill(-20,-31,38,74,band(-31,74,"#07050b00","#07050bba","#07050bf1","#07050b00"));
    block(3,-26,33,61,level+1,"#0e0b16a0");
    block(2,-29,31,30,level+3,"#170e1b53");
    block(3,0,32,29,level+4,"#100f185e");
    block(0,-20,24,42,level+2,"#20172272");
    relief(-10,-19,20,38,555,1110,55,91,-.47);
    fill(-10,-19,20,38,band(-19,38,"#110f1a33",dark+"36","#0606139c"));
    for(const s of [-1,1]){
      block(1,s*24-6,36,15,level+(s>0?3:1),"#1a121a49");
      fill(-14,s*24+5,30,1,"#ba97606e");
    }
    if(!open){
      glow(-17,1,39,leak+"47",p);
      fill(-15,-14,1.5,28,band(-14,28,dark,leak,dark));
    }
    p.restore();
  }
}
function drawStoneThresholds(){
  const stone=masonryAtlas();
  for(const gate of thresholdSpans(floor)){
    const {x,y,lock,span,upright}=gate;
    if(!inView(x,y,span*.5+60))continue;
    const open=sealOpen(floor,lock);
    if(open&&(lock===BOSS_ROOM_SEAL||lock===1&&floor.bossDoor?.locked))continue;
    const w=span+50,h=114;
    if(!gate.sheet||gate.open!==open||gate.stone!==stone||gate.level!==stage){
      const sheet=document.createElement("canvas"),d=touchUI?1.5:2;
      sheet.width=Math.ceil(w*d);sheet.height=Math.ceil(h*d);
      const g=sheet.getContext("2d");
      if(g&&g!==ctx&&!g.isContextLost?.()){
        g.setTransform(d,0,0,d,sheet.width/2,sheet.height/2);
        forgeThreshold(g,gate,stage,open,stone);
        sheet.addEventListener("contextlost",()=>{if(gate.sheet===sheet)gate.sheet=null});
        gate.sheet=sheet;gate.stone=stone;gate.open=open;gate.level=stage;
      }else gate.sheet=null;
    }
    ctx.save();ctx.translate(x,y);if(upright)ctx.rotate(PI/2);
    if(gate.sheet)ctx.drawImage(gate.sheet,-w/2,-h/2,w,h);
    else forgeThreshold(ctx,gate,stage,open,null);
    if(!open){
      ctx.globalAlpha*=.09+(smallMotion?0:.035*Math.sin(visualTime*2.1));
      glow(0,0,43,gateMaterials[stage][6],ctx);
    }
    ctx.restore();
  }
}
function drawThresholds(){
  drawStoneThresholds();
  for(const door of floor.doors){
    if(dist(player,door)>195)continue;
    const combat=door.type===BOSS_ROOM_SEAL, open=sealOpen(floor,door.type);
    if((combat&&open)||(door.type===1&&floor.bossDoor?.locked))continue;
    ctx.textAlign="center";ctx.font="700 14px system-ui";ctx.strokeStyle="#130e18";ctx.lineWidth=4;
    ctx.fillStyle=combat?"#ffad8f":door.type===2?"#ace9cf":"#ecd4b0";
    const message=combat?"首领战 · 房门封闭":door.type===2?(open?"止火密道":"止火密门 · 阀门未关闭"):(open?"封印出口":"封印出口 · 尚余 "+(floor.nodes.length-floor.cleared-1)+" 间");
    const labelY=door.y-(open?30:45);
    ctx.strokeText(message,door.x,labelY);ctx.fillText(message,door.x,labelY);
  }
  if(floor.tribute){
    const {x,y}=floor.tribute, color=routes.elite.color;
    glow(x,y,72,color+"6e");circle(x,y,24,color,1.6);
    ctx.fillStyle=color;ctx.textAlign="center";ctx.font="700 23px system-ui";ctx.fillText(routes.elite.icon,x,y+8);
  }
  if(floor.cleared!==floor.nodes.length)return;
  const {x,y}=floor.pedestal;
  const t=smallMotion?0:visualTime;
  if(!floor.rewarded&&stage<6){
    glow(x,y,78,"#ffb14a80");circle(x,y,22,"#f7ca91",1.8);dial(x,y,30,t*.5,"#ffe495",24,6);
    weaponGlint(x,y-14+Math.sin(t*3)*3,12,"#fff1bf");
  }
  if(floor.rewarded||stage===6)for(const arch of floor.arches){
    if(!inView(arch.x,arch.y,100))continue;
    const color=routes[arch.path].color;
    ctx.save();ctx.translate(arch.x,arch.y);
    glow(0,-5,75,color+"62");oval(0,25,36,8,"#0b0616be");
    ctx.beginPath();ctx.moveTo(-24,24);ctx.lineTo(-24,-4);
    ctx.quadraticCurveTo(-24,-24,0,-40);ctx.quadraticCurveTo(24,-24,24,-4);ctx.lineTo(24,24);ctx.closePath();
    ctx.fillStyle="#100f1f";ctx.fill();ctx.strokeStyle="#372128";ctx.lineWidth=9;ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
    glow(0,2,31,color+"99");
    for(const side of [-1,1]){
      line(29*side,-26,29*side,25,"#d2a976",2);
      line(26*side,16,32*side,16,"#d2a976",3);
      weaponGlint(29*side,-25,4,color);
    }
    for(let i=0;i<3;i++)line(-20-4*i,18+i*5,20+4*i,18+i*5,color+"d0",1.6);
    weaponGlint(0,-38,5,"#ffdfae");
    ctx.textAlign="center";ctx.font="700 19px system-ui";ctx.fillStyle="#fff3d5";
    ctx.fillText(routes[arch.path].icon,0,4+2*Math.sin(t*2));
    ctx.font="700 14px system-ui";ctx.fillStyle=color;ctx.strokeStyle="#100914";ctx.lineWidth=4;
    const title=stage===6?"永夜钟":routes[arch.path].name;
    ctx.strokeText(title,0,47);ctx.fillText(title,0,47);ctx.restore();

  }
}
function drawTouchAim(){
  if(!touchAim||touchAim.angle===null)return;
  const p=player, {act,angle:a,strength}=touchAim, weapon=activeWeapon();
  if(act==="skill"&&p.skill>0 || act==="weapon"&&(!weapon||p.weaponCd>0))return;
  const color=act==="skill"?"#ff9c70":weapon.color;
  ctx.save();ctx.lineCap="round";
  if(act==="skill"){
    const spread=EMBER_ORB.spread*p.orbSpread*Math.min(1,2/p.orbPairs), edge=spread*p.orbPairs;
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.arc(p.x,p.y,199,a-edge,a+edge);ctx.closePath();
    ctx.fillStyle=color+"20";ctx.fill();
    for(let side=-p.orbPairs;side<=p.orbPairs;side++){
      const end=range(p.x,p.y,a+side*spread,side===0?199:160);
      line(p.x,p.y,end.x,end.y,color+(side===0?"bc":"6f"),side===0?2.5:1.2);
    }
  }else{
    const groundTarget=weapon===weaponBook.prism;
    const end=groundTarget?weaponGround(p,a,80+175*strength):range(p.x,p.y,a,172);
    line(p.x,p.y,end.x,end.y,color+"34",12);line(p.x,p.y,end.x,end.y,color+"b9",2.4);
    if(groundTarget)circle(end.x,end.y,34,color+"9e",2);
  }
  ctx.restore();
}
function draw(){
  if(fieldLost||!ctx||ctx.isContextLost?.())return;
  if(state==="fight")syncLinkCue();
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle="#0d0a10";ctx.fillRect(0,0,canvas.width/dpr,canvas.height/dpr);ctx.translate(ox,oy);ctx.scale(scale,scale);
  ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);ctx.clip();
  if(!smallMotion&&shake>0)ctx.translate(between(-shake,shake)*.63,between(-shake,shake)*.63);
  ctx.translate(-camera.x,-camera.y);
  drawArena();
  drawLight();
  const lightTime=smallMotion?0:visualTime;
  const actor=heroFrame(player);
  if(actor)castHeroOnStone(actor,lightTime);else castOnStone(player,lightTime);
  for(const e of foes){
    if(inView(e.x,e.y,135)){
      if(sceneryRelief&&floor.sceneryScale&&!slowMobile)glow(e.x,e.y-e.r*1.1,e.r*3.3,"#08031391");
      castOnStone(e,lightTime);
    }
    if(e.boss)drawAscension(e,lightTime);
  }
  wetLight();
  drawChamber();
  procession();
  drawThresholds();
  drawWeaponDrops();
  drawMerchant();
  for(const s of spawns)if(s.at-scene<.7&&(!touchUI||inView(s.x,s.y,70))){
    const f=clamp(1-(s.at-scene)/.7,0,1), c=beasts[s.id].color;
    glow(s.x,s.y,44+22*f,c+"47");circle(s.x,s.y,33*(1-f)+10,c,2);circle(s.x,s.y,16+25*f,c+"7f",1.5);
  }
  const visible=[];
  for(const e of foes){
    const nearby=inView(e.x,e.y,175);
    if(nearby)visible.push(e);
    if(e.tell<=0)continue;
    const warningReach=e.rush?e.rush.distance+e.r+player.r:e.anchored?SENTINEL_SWEEP.reach:175;
    if(e.pattern==="sigil"||nearby||inView(e.x,e.y,warningReach))drawTell(e);
  }
  drawTouchAim();
  const entities=[...visible,player].sort((a,b)=>a.y-b.y);
  for(const entity of entities)entity===player?drawPlayer(actor):drawMob(entity);
  drawWeaponCombat(actor);
  drawEffects(actor);
  drawMist();
  const fade=descent&&state==="descend"?1-descent.time/.36:touchUI&&stage===0?0:Math.max(0,1-scene/.48);
  if(fade>0){ctx.fillStyle=`rgba(9,7,13,${clamp(fade,0,1)})`;ctx.fillRect(camera.x,camera.y,W,H)}
  if(flash>0&&!smallMotion){const g=ctx.createRadialGradient(player.x,player.y,H*.23,player.x,player.y,H*.68);g.addColorStop(0,"#e5263900");g.addColorStop(1,`rgba(196,24,48,${flash*.9})`);ctx.fillStyle=g;ctx.fillRect(camera.x,camera.y,W,H)}
  ctx.restore();
}
function stepEffects(dt){
  shake=Math.max(0,shake-dt*45);flash=Math.max(0,flash-dt*1.65);
  if(debris.length){
    const decay=Math.pow(.1,dt);
    for(const d of debris){d.x+=d.vx*dt;d.y+=d.vy*dt;d.vx*=decay;d.vy*=decay;d.life-=dt}
    debris=debris.filter(d=>d.life>0);
  }
  for(const f of fx)f.life-=dt;
  for(const f of floats){f.y-=dt*44;f.life-=dt}
  if(fx.length)fx=fx.filter(f=>f.life>0);
  if(floats.length)floats=floats.filter(f=>f.life>0);
}

const skillButtons=[...document.querySelectorAll(".abilities button")];
let linkCue=false;
function syncLinkCue(force=false){
  const link=linkOpen(player);
  if(link===linkCue&&!force)return;
  linkCue=link;
  const nextMove=player.comboT>0?(player.combo+1)%3:0;
  const next=(activeWeapon()?.moves??swordMoves)[nextMove].name;
  skillButtons[0].classList.toggle("link",link);
  const label=link?(touchUI?"接刃":"接刃 · "+next):next;
  if($("swordState").textContent!==label)$("swordState").textContent=label;
}
function drawHud(){
  const p=player,name=rooms[stage][0], boss=foes.find(e=>e.boss);
  $("hpText").textContent=`${Math.ceil(p.hp)} / ${p.maxHp}`;
  $("hpFill").style.width=p.hp/p.maxHp*100+"%";$("ashFill").style.width=p.ash+"%";
  $("roomText").textContent=`${String(stage+1).padStart(2,"0")} / 07 · ${name}`;
  $("chamberText").textContent=`${chamber?roomForms[chamber.form].name:chamberName(chamber)} · ${floor.cleared}/${floor.nodes.length} 间肃清`;
  const routeLabel=$("routeText"), rules=routes[route];
  let progress="";
  if(route==="elite")progress=floor.tribute?" · 馈赠可领":floor.elitesDefeated===ELITE_COUNT?" · 馈赠已领":` · 精英 ${floor.elitesDefeated}/${ELITE_COUNT}`;
  routeLabel.textContent=stage>0?rules.name+progress:"";routeLabel.style.color=rules.color;
  const rail=$("traverse");
  if(rail.dataset.stage!==String(stage)){
    rail.dataset.stage=String(stage);rail.innerHTML=rooms.map((_,i)=>`<i class="${i===stage?"here":i<stage?"done":""}"></i>`).join("");
  }
  $("killText").textContent=`击败 ${kills}`;$("bossHud").hidden=!boss;
  if(boss){$("bossName").textContent=beasts[boss.id].name+(boss.phase===2?" · 二阶段":"");$("bossFill").style.width=boss.hp/boss.maxHp*100+"%"}
  const charges=[p.attack===0?1:1-p.attack/p.attackTotal,1-p.dashCd/dashCooldown(p),1-p.skill/(EMBER_ORB.cooldown*p.skillRate),p.ash/100,activeWeapon()?1-p.weaponCd/p.weaponCdTotal:0,p.weapons.length===2?1:0];
  const cooling=[false,p.dashCd>0,p.skill>0,false,p.weaponCd>0,false];
  skillButtons.forEach((b,i)=>{b.style.setProperty("--charge",clamp(charges[i],0,1)*100+"%");b.classList.toggle("ready",charges[i]>=.999);b.classList.toggle("cooling",cooling[i])});
  const weapon=activeWeapon(), spare=weaponBook[p.weapons[1-p.weaponSlot]];
  $("weaponName").textContent=weapon?.name??"余烬刃";
  $("weaponName").style.color=weapon?.color??"";
  $("spareName").textContent=spare?" / "+spare.name:"";
  $("weaponSwap").title=spare?"切换到"+spare.name+"（T）":"拾取第二把武器后可切换";
  $("weaponSkill").title=weapon?`${weapon.skill}（R） · ${weaponSkillDetail(weapon)}`:"拾取武器后解锁专属技能";
  $("weaponSkill").disabled=!weapon;$("weaponSwap").disabled=!spare;
  syncLinkCue(true);
  const countdown=seconds=>Math.max(.1,seconds).toFixed(1)+(touchUI?"":" 秒");
  $("weaponState").textContent=p.weaponCd>0?countdown(p.weaponCd):weapon?.skill??"武技";
  $("switchState").textContent="切武器";
  $("dashState").textContent=p.dashCd>0?countdown(p.dashCd):"闪步";
  $("orbState").textContent=p.skill>0?countdown(p.skill):p.orbPairs>1?`焚印 ×${2*p.orbPairs+1}`:"焚印";
  $("ultState").textContent=p.ash>=100?"丧钟就绪":`${touchUI?"":"余烬 "}${Math.floor(p.ash)}%`;
  $("interact").hidden=!nearby;
  $("interactLabel").textContent=nearby?.label??"";
  $("interactDetail").textContent=nearby?.detail??"";
  $("combatTip").textContent=chamber&&chambers[chamber.kind].hazard&&!chamber.done?chambers[chamber.kind].note:tips[stage];
  const list=$("relicRow"), key=acquired.map(x=>x.id).join();
  if(list.dataset.key!==key){list.dataset.key=key;list.innerHTML=[...new Set(acquired)].map(r=>`<span title="${r.name}：${r.text}">${r.icon} ${relicTitle(r)}</span>`).join("")}
}

function showModal(body, choices=[]){
  if($("curtain").hidden)previousFocus=document.activeElement;
  const panel=$("panel");
  const touchPause=touchUI&&state==="pause";
  const touchMerchant=touchUI&&state==="merchant";
  const touchRelics=touchUI&&(state==="reward"||state==="tribute");
  panel.classList.toggle("pause-panel",touchPause);
  panel.classList.toggle("merchant-panel",touchMerchant);
  panel.classList.toggle("relic-choice-panel",touchRelics);
  modalChoices=choices;panel.innerHTML=body;$("curtain").hidden=false;
  $("home").inert=true;$("game").inert=true;
  if(touchUI){
    syncTouchViewport();
    const footer=!touchPause&&!touchMerchant&&!touchRelics&&panel.querySelector(":scope > .button-row:last-child");
    panel.classList.toggle("modal-with-footer",Boolean(footer));
    if(footer){
      const content=document.createElement("div");content.className="modal-content";
      while(panel.firstChild!==footer)content.append(panel.firstChild);
      panel.prepend(content);
    }
    panel.scrollTop=0;
    panel.focus({preventScroll:true});
  }else panel.querySelector("button")?.focus();
}
function closeModal(){
  $("curtain").hidden=true;$("home").inert=false;$("game").inert=false;modalChoices=[];
  if((!touchUI||lastAction==="keyboard")&&previousFocus?.getClientRects().length)previousFocus.focus({preventScroll:true});
  previousFocus=null;
}
const heading=(title,desc="")=>`<h2 id="panelTitle" class="panel-title">${title}</h2>${desc?`<p>${desc}</p>`:""}`;
const btn=(id,name,primary=false)=>`<button class="${primary?"primary":"outline"}" id="${id}">${name}</button>`;
const row=(...btns)=>`<div class="button-row">${btns.join("")}</div>`;
const grid=entries=>`<div class="guide-grid">${entries.map(([key,value])=>`<div><b>${key}</b>${value}</div>`).join("")}</div>`;
function cards(list,kind="",disabled=false){
  return `<div class="choices ${kind}">${list.map((item,i)=>{
    const copies=relicCopies(item);
    const stack=`上限 ${item.maxCopies} 份`;
    const school=`${schools[item.school].name} · ${stack}${copies?` · 已有 ${copies} 份`:""}`;
    return `<button class="card" data-pick="${i}" data-school="${item.school}"${disabled?" disabled":""}><span class="icon" aria-hidden="true">${item.icon}</span><kbd>${(i+1)%10}</kbd><span class="school">${school}</span><b>${item.name}</b><small>${item.text}</small></button>`;
  }).join("")}</div>`;
}
function floorPlanMarkup(){
  const tiles=new Map(), markers=[];
  for(let y=0;y<MAZE_ROWS;y++)for(let x=0;x<MAZE_COLS;x++){
    const k=tileIndex(x,y);
    if(!floor.seen[k])continue;
    const owner=floor.nodes[floor.owners[k]];
    const color=floor.seals[k]&&!openTile(floor,x,y)?"#a34c48":owner?.done?"#9e7968":owner?"#5b4256":"#77545e";
    tiles.set(color,(tiles.get(color)??"")+`M${x} ${y}h1v1h-1z`);
  }
  const square=(x,y,size,color)=>`<rect x="${x/TILE-size/2}" y="${y/TILE-size/2}" width="${size}" height="${size}" fill="${color}"/>`;
  for(const item of [...floor.loot,...floor.armories]){
    if(!floor.seen[tileAt(item.x,item.y)]||player.weapons.includes(item.id))continue;
    markers.push(square(item.x,item.y,.4,item.id?weaponBook[item.id].color:"#ffe3a7"));
  }
  if(floor.tribute){
    const {x,y}=floor.tribute;
    markers.push(square(x,y,.55,routes.elite.color));
  }
  const shop=floor.merchant;
  if(shop?.node.visited&&!shop.sold){
    markers.push(`<path d="M0 -.55 .55 0 0 .55 -.55 0Z" transform="translate(${shop.x/TILE} ${shop.y/TILE})" fill="${merchantColor}"/>`);
  }
  markers.push(`<circle cx="${player.x/TILE}" cy="${player.y/TILE}" r=".56" fill="#ffe5a0"/>`);
  return `<svg class="map-wires" viewBox="0 0 ${MAZE_COLS} ${MAZE_ROWS}" preserveAspectRatio="none" aria-hidden="true"><g shape-rendering="crispEdges">${[...tiles].map(([color,path])=>`<path fill="${color}" d="${path}"/>`).join("")}</g>${markers.join("")}</svg>`;
}
function showFloorMap(){
  state="map-preview";resetInput();
  const nodes=floor.nodes.filter(node=>node.visited).map(node=>{
    const detail=chambers[node.kind];
    return `<span class="map-node ${node===chamber?"current":""}" style="--map-x:${node.x/WORLD_W*100}%;--map-y:${(node.y-68)/WORLD_H*100}%;--map-color:${detail.color}">${detail.icon} ${chamberName(node)}${node.done?" ✓":""}${node.cache&&node.done&&!node.claimed?" ✚":""}</span>`;
  }).join("");
  const map=`<div class="floor-map">${floorPlanMarkup()}${nodes}</div>`;
  const trapStatus=floor.safe?"陷阱无伤，密道已开":"可关闭陷阱对你的伤害";
  const shop=floor.merchant;
  const shopNote=shop?.node.visited&&!shop.sold?`<span class="merchant-marker">◆ 收钟人 · ${MERCHANT_PRICE} 余烬</span>`:"";
  const switches=`<div class="map-status"><span class="${floor.safe?"on":""}">止火阀 · ${trapStatus}</span><span class="${floor.hostile?"on":""}">逆流钟 · ${floor.hostile?"机关可伤敌":"可让机关伤敌"}</span>${floor.tribute?'<span class="on">红色方点 · 赤咒馈赠</span>':""}${shopNote}</div>`;
  const status=floor.bossDoor?.locked?"首领房已封闭":floor.cleared>=floor.nodes.length-1?"出口封印已开":"出口封印未开";
  showModal(heading(rooms[stage][0],`已肃清 ${floor.cleared} / ${floor.nodes.length} 间 · ${status} · 金圆点是你，彩色方点是武器`)+switches+map+row(btn("closeFloorMap","继续探索",true)));
  $("closeFloorMap").onclick=closeFloorMap;
}
function closeFloorMap(){
  if(state!=="map-preview")return;
  state="fight";closeModal();
}
function exitDetails(path,level){
  const rules=routes[path], supply=entrySupply(path);
  const healing=Math.min(supply.hp,player.maxHp-player.hp);
  const ash=Math.min(supply.ash,100-player.ash);
  const recovery=`入场回复 ${healing} 点生命（最多 ${supply.hp}）`+(supply.ash?`，补充 ${Math.floor(ash)} 点余烬（最多 ${supply.ash}）`:"");
  const scale=mobHealthScale(level,path);
  const increase=Math.round((scale/mobHealthScale(level-1,route)-1)*100);
  const next=rooms[level], bossId=next.length===2?mobCode[next[1]]:null;
  const bossNote=bossId?`\n${beasts[bossId].name} · ${enemyHealth(bossId,level,path)} 点生命。`:"";
  const scaling=`第 ${level+1} 层普通怪生命比当前层约 ${increase>=0?"+":""}${increase}%。${bossNote}`;
  const sentinelNote=bossId==="bell"?`\n永夜钟主召出的钟影固定预警 ${FINAL_SENTINEL_WARNING} 秒，基础伤害 ${beasts.sentinel.damage} 点。`:"";
  if(path==="elite")return `${recovery}\n小怪和精英伤害 +${Math.round((rules.enemyDamage-1)*100)}%，出手前摇缩短 ${Math.round((1-rules.enemyWindup)*100)}%。${scaling}${sentinelNote}\n前厅和轮转中庭各多一只精英，生命 +${Math.round((ELITE_HEALTH-1)*100)}%、移速 +${Math.round((ELITE_SPEED-1)*100)}%。击败两只可额外三选一，立即获得一件遗物。`;
  const reduction=Math.round((1-rules.enemyHealth)*100);
  const healthEffect=`下一层普通怪和精英怪的最大生命比同层基础值低 ${reduction}%。`;
  if(path==="shrine")return `${recovery}\n${healthEffect}${scaling}\n本层战斗中获得的余烬减少 ${Math.round((1-rules.ashGain)*100)}%。`;
  return `${recovery}\n${healthEffect}${scaling}\n肃清下一层后，烛台旁的钟鸣武库提供 ${ARMORY_OFFER_COUNT} 把随机武器，可选一把。`;
}
function nearInteraction(){
  if(floor.cleared===floor.nodes.length){
    if(!floor.rewarded&&stage<6){
      if(dist(player,floor.pedestal)<66)return {type:"relic",label:"点亮烛台 · 领取遗物"};
    }else{
      const arch=floor.arches.find(exit=>dist(player,exit)<60);
      if(arch){
        const detail=stage===6?"结算远征":exitDetails(arch.path,stage+1);
        return {type:"arch",path:arch.path,detail,label:stage===6?"敲响永夜钟":"查看路线 · "+routes[arch.path].name};
      }
    }
  }
  const armory=floor.armories.find(loot=>dist(player,loot)<74&&floorSight(floor,player,loot));
  if(armory)return {type:"armory",loot:armory,label:armory.title+" · 武器三选一",detail:"可在离开本层前领取"};
  if(floor.tribute&&dist(player,floor.tribute)<68&&floorSight(floor,player,floor.tribute))return {type:"tribute",label:"领取赤咒馈赠 · 三选一"};
  const merchant=merchantInteraction();
  if(merchant)return merchant;
  if(chamber?.cache&&chamber.done&&!chamber.claimed&&dist(player,chamber)<66)return {type:"cache",label:"打开余火匣"};
  const loot=floor.loot.filter(item=>!player.weapons.includes(item.id)&&dist(player,item)<62&&floorSight(floor,player,item)).sort((a,b)=>dist(player,a)-dist(player,b))[0];
  return loot?{type:"weapon",loot,label:"拾取 · "+weaponBook[loot.id].name,detail:weaponBook[loot.id].role}:null;
}
function interact(){
  if(state!=="fight")return;
  const target=nearInteraction();
  if(!target)return;
  if(target.type==="armory"||target.type==="weapon")openWeaponLoot(target.loot);
  else if(target.type==="tribute")showRelicChoice(true);
  else if(target.type==="merchant")showMerchant();
  else if(target.type==="cache"){
    state="cache";resetInput();
    showModal(heading("余火匣","任选一份补给。")+row(btn("cacheHeal","回复 10 生命",true),btn("cacheAsh","获得 7 余烬"),btn("cacheClose","稍后再来")));
    $("cacheHeal").onclick=()=>claimCache(true);$("cacheAsh").onclick=()=>claimCache(false);$("cacheClose").onclick=closeCache;
  }else if(target.type==="relic")showRelicChoice();
  else if(stage===6)finish(true);
  else showRoutes();
}
function showRoutes(){
  state="routes";resetInput();
  const level=stage+1, next=rooms[level];
  const paths=floor.arches.map(arch=>arch.path);
  const choices=paths.map((path,i)=>{
    const {name,icon,trade,color}=routes[path];
    return `<button class="card" data-pick="${i}" style="--accent:${color}"><span class="icon" aria-hidden="true">${icon}</span><kbd>${i+1}</kbd><b>${name}</b><span class="school">${trade}</span><small>${exitDetails(path,level)}</small></button>`;
  }).join("");
  const title=`下一层 · ${next[0]}`;
  const note=next.length===2?"清空其余房间后解封首领房。":`第 ${level+1} 层 · 选中路线后立即下行。`;
  const armoryNote=floor.armories.length?" 武库奖励可跳过。想领取可以先返回本层。":"";
  showModal(heading(title,note+armoryNote)+`<div class="choices route-options">${choices}</div>`+row(btn("routesBack","返回本层")),paths.map(path=>()=>descend(path)));
  $("routesBack").onclick=closeOptionalChoice;
}
function closeOptionalChoice(){
  state="fight";closeModal();
}
function descend(path){
  if(state!=="routes")return;
  state="descend";nearby=null;descent={path,time:.36};resetInput();closeModal();drawHud();sfx("bell");
  saveExpedition();
}
function closeCache(){
  if(state!=="cache")return;
  state="fight";closeModal();
}
function claimCache(heal){
  if(state!=="cache"||!chamber?.cache||chamber.claimed)return;
  chamber.claimed=true;
  if(heal)player.hp=Math.min(player.maxHp,player.hp+10);
  else player.ash=Math.min(100,player.ash+7);
  sfx("choose");closeCache();nearby=null;drawHud();saveExpedition();
}
function canTakeRelic(relic){return relicCopies(relic)<relic.maxCopies}
function relicCopies(relic){return acquired.filter(r=>r===relic).length}
function relicTitle(relic){
  const copies=relicCopies(relic);
  return relic.name+(copies>1?` ×${copies}`:"");
}
function showRelicInventory(){
  if(state!=="fight"&&state!=="pause")return;
  relicInventoryReturn=state;
  state="relic-inventory";resetInput();
  const owned=[...new Set(acquired)];
  const entries=owned.map(relic=>`<li class="inventory-relic">
    <span class="inventory-icon" aria-hidden="true">${relic.icon}</span>
    <div><h3>${relic.name}</h3><div class="inventory-count">${schools[relic.school].name} · 已获 ${relicCopies(relic)} / ${relic.maxCopies} 份</div><p>${relic.text}</p></div>
  </li>`).join("");
  const summary=owned.length?`已获得 ${owned.length} 种，共 ${acquired.length} 份。`:"本局还没有获得遗物。";
  showModal(`<div class="inventory-heading"><div>${heading("本局遗物",summary)}</div>${btn("closeRelicInventory",relicInventoryReturn==="pause"?"返回暂停":"继续战斗")}</div>`+
    (owned.length?`<ul class="inventory-list" tabindex="0" aria-label="已获得的遗物">${entries}</ul>`:""));
  $("closeRelicInventory").onclick=closeRelicInventory;
}
function closeRelicInventory(){
  if(state!=="relic-inventory")return;
  state=relicInventoryReturn;
  if(state==="pause"){
    showPauseMenu();$("pauseRelics").focus({preventScroll:true});
  }else closeModal();
}
function offerRelics(count){
  const pool=relics.filter(canTakeRelic);
  const pick=items=>items.splice(Math.floor(Math.random()*items.length),1)[0];
  const bySchool=[];
  for(const school of Object.keys(schools)){
    const options=pool.filter(r=>r.school===school);
    const fresh=options.filter(r=>!previousRelicOffer.includes(r));
    if(options.length)bySchool.push(pick(fresh.length?fresh:options));
  }
  if(count<bySchool.length){
    const distinct=[];
    while(distinct.length<count)distinct.push(pick(bySchool));
    return distinct;
  }
  const spare=pool.filter(r=>!bySchool.includes(r));
  while(bySchool.length<count&&spare.length)bySchool.push(pick(spare));
  return bySchool;
}
function showRelicChoice(bonus=false){
  state=bonus?"tribute":"reward";resetInput();
  if(bonus){
    if(!floor.tribute.choices||floor.tribute.choices.some(r=>!canTakeRelic(r)))floor.tribute.choices=offerRelics(3);
    selected=floor.tribute.choices;
    showModal(heading("赤咒馈赠","两名精英已击败。选择一件遗物，持有上限见卡片。")+cards(selected,"rewards bonus")+row(btn("tributeBack","稍后再领")),selected.map((_,i)=>()=>chooseRelic(i)));
    $("tributeBack").onclick=closeOptionalChoice;
    return;
  }
  selected=floor.rewardOffer??offerRelics(5);floor.rewardOffer=previousRelicOffer=selected;
  const note=`已通过第 ${cleared} 重试炼 · 选择一件。`;
  showModal(heading("余烬遗物",note+(touchUI?"":RELIC_STACK_NOTE))+cards(selected,"rewards"),selected.map((_,i)=>()=>chooseRelic(i)));
  saveExpedition();
}
function chooseRelic(i){
  const bonus=state==="tribute";
  if((state!=="reward"&&!bonus)||!selected[i])return;
  const r=selected[i];
  if(!grantRelic(r))return;
  if(bonus)floor.tribute=null;
  else{floor.rewarded=true;floor.rewardOffer=null}
  sfx("choose");state="fight";closeModal();nearby=nearInteraction();
  announce(relicTitle(r),bonus?"已领取赤咒馈赠":"沿北侧门廊前往下一层",1.5);drawHud();saveExpedition();
}
function grantRelic(relic){
  if(!canTakeRelic(relic))return false;
  const p=player, previousDashCooldown=dashCooldown(p), skillRate=p.skillRate;
  acquired.push(relic);relic.add(p);
  const nextDashCooldown=dashCooldown(p);
  if(nextDashCooldown!==previousDashCooldown)p.dashCd=Math.max(p.dashMinCd,p.dashCd*nextDashCooldown/previousDashCooldown);
  if(p.skillRate!==skillRate)p.skill*=p.skillRate/skillRate;
  p.hp=clamp(p.hp,0,p.maxHp);p.ash=clamp(p.ash,0,100);
  return true;
}
function finish(win){
  state="end";resetInput();sfx(win?"bell":"hurt");save.runs++;save.kills+=kills;save.best=Math.max(save.best,cleared);if(win)save.wins++;
  clearRunStorage();
  storeSave();updateBest();
  const secs=Math.floor(elapsed), time=`${Math.floor(secs/60)}:${String(secs%60).padStart(2,"0")}`;
  showModal(heading(win?"钟响，长夜消散":"余烬熄灭",win?"永夜钟主已倒下。拂晓自钟楼升起。":"钟声尚未响起。下一次远征将重新抽取敌群与遗物。")+
    grid([["试炼进度",`${cleared} / 7`],["击败敌人",kills],["战斗时长",time],["收集遗物",acquired.length]])+
    (acquired.length?`<p class="muted">${[...new Set(acquired)].map(relicTitle).join(" · ")}</p>`:"")+row(btn("again","再度远征",true),btn("return","返回主界面")));
  $("again").onclick=startExpedition;$("return").onclick=home;
}
function pause(){
  if(state!=="fight")return;
  state="pause";resetInput();showPauseMenu();saveExpedition();
}
function showPauseMenu(){
  const loadout=player.weapons.map((id,i)=>{
    const w=weaponBook[id];
    return [`${i===player.weaponSlot?"当前 · ":"备用 · "}${w.name}`,`${w.basic}<br><b>R ${w.skill} · ${w.cd} 秒</b>${weaponSkillDetail(w)}`];
  });
  if(player.leech)loadout.push([`温热血石 ×${player.leech}`,`击杀小怪回复 ${LEECH_KILL_HEAL*player.leech} 点，本层已用 ${player.leechUsed} / ${LEECH_LIMIT*player.leech} 点。每打掉首领 20% 最大生命，回复 ${LEECH_BOSS_HEAL*player.leech} 点。`]);
  if(player.dashStrike)loadout.push([`逆刃之轨 ×${player.dashStrike}`,`闪步穿过小怪造成 ${DASH_STRIKE.mobDamage*player.dashStrike} 点伤害，对首领造成 ${DASH_STRIKE.bossDamage*player.dashStrike} 点伤害。`]);
  if(acquired.some(r=>r.id==="guard"))loadout.push(["无声庇佑",`剩余复活 ${player.revives} 次，每次原地恢复至最大生命值的 ${REVIVE_HP_PERCENT}%。`]);
  const basics=touchUI?"点按自动瞄准，长按连击。亮起「接刃」时再次点按。":"左键 / J 普攻，T 切武器。普攻键亮起时点按可完美接招。";
  const ember=touchUI?"点按自动瞄准，拖动再松手可指定方向。":"E · 朝移动方向发射焚球。";
  const details=grid([...loadout,["普攻与切换",basics],["闪步",`${touchUI?"沿摇杆方向":"空格"} · 短暂无敌，基础冷却 ${DASH_COOLDOWN} 秒。总减冷却上限 ${DASH_REDUCTION_CAP}%，最短 ${DASH_MIN_COOLDOWN.toFixed(2)} 秒。`],["焚印",ember+"基础三颗。获得五芒焰芯后发射五颗。"],["丧钟",`${touchUI?"":"Q · "}消耗 100 余烬，本层对附近可见敌人造成 ${FLOOR_BELL_DAMAGE[stage]} 点基础伤害。`]]);
  showModal(heading("远征暂停",`${rooms[stage][0]} · 第 ${stage+1} 重试炼`)+
    (touchUI?`<div class="pause-body" tabindex="0" role="region" aria-label="本局装备和操作说明">${details}</div>`:details)+
    (touchUI?`<div class="touch-options">${btn("touchHand","")}${btn("touchSize","")}</div>`:"")+
    row(btn("resume","继续战斗",true),btn("pauseRelics","查看遗物"),btn("muteGame",save.muted?"开启音效":"关闭音效"),btn("leave","结束远征")));
  $("resume").onclick=resume;$("pauseRelics").onclick=showRelicInventory;$("leave").onclick=confirmLeave;
  $("muteGame").onclick=()=>{toggleSound();$("muteGame").textContent=save.muted?"开启音效":"关闭音效"};
  if(touchUI){
    const hand=$("touchHand"), size=$("touchSize");
    const showOptions=()=>{
      hand.textContent=save.touchLeft?"摇杆在右":"摇杆在左";
      size.textContent=save.touchLarge?"按键大小 · 大":"按键大小 · 标准";
    };
    hand.onclick=()=>{save.touchLeft=!save.touchLeft;syncTouchLayout();showOptions();storeSave()};
    size.onclick=()=>{save.touchLarge=!save.touchLarge;syncTouchLayout();showOptions();storeSave()};
    showOptions();
  }
}
function confirmLeave(){
  showModal(heading("结束本次远征？","本局将结算至已通过的层数，遗物会随远征结束。")+row(btn("stay","继续战斗",true),btn("exitRun","结束并结算")));
  $("stay").onclick=resume;$("exitRun").onclick=()=>finish(false);
}
function resume(){
  if(state!=="pause")return;
  wakeAudio();resetInput();
  if(floor.rewardOffer&&!floor.rewarded){showRelicChoice();return}
  state=descent?"descend":"fight";closeModal();
}
function showGuide(){
  if(touchUI){
    wakeAudio();showModal(heading("触屏操作","游戏以横屏显示。请横着拿手机，暂停菜单可交换摇杆位置或放大按键。")+
      grid([["移动",`在${save.touchLeft?"右":"左"}下方按住并拖动，摇杆会出现在手指附近。`],["普攻","点按自动瞄准，长按连续出招。亮起「接刃」时再点按可触发完美接招。"],["闪步","点按立即朝移动方向闪避。松开摇杆时，沿角色当前朝向闪避。"],["焚印与武技","点按自动选目标。按住技能朝想打的方向拖动，松手释放。拖回起点再松手可取消。"],["丧钟","余烬满 100% 后点按，震击附近敌人。"],["探索","靠近武器、烛台和门时，点出现的交互键。地图和遗物在屏幕上方。"]])+row(btn("dismiss","返回",true)));
    $("dismiss").onclick=closeModal;return;
  }
  wakeAudio();showModal(heading("守钟人的武技","沿走廊探索、肃清整层，再走到出口烛台与下行阶梯。")+
    grid([["移动","WASD / 方向键，触屏使用左侧摇杆"],["武器普攻","J 自动瞄准，鼠标左键朝光标出招。长按连击，光环亮起时点按可强化下一招。"],["武器与专属技","小怪有 5% 几率掉落武器，按 F 拾取。最多携带两把，按 T 切换，按 R 释放专属技。两把武器共用专属技冷却。"],["铸钟武库","第四层首领掉三把不同的武器，可在下行前三选一，也可跳过。触屏可直接点击武技、切换和拾取。"],["闪步","空格无敌闪避，可取消剑招。完美闪步额外积攒余烬。"],["焚印","按 E 或点一下技能按钮，朝移动方向扇形发射焚球，基础三颗，可通过遗物增加。站定时沿当前朝向发射。"],["丧钟",`Q 消耗 100 余烬，对视线内的敌人造成伤害，并清除附近弹幕。基础伤害从首层的 ${FLOOR_BELL_DAMAGE[0]} 点开始，随层数提高。`],["探索","M 查看已走过的区域。靠近烛台、补给箱或阶梯，按 F 或点交互按钮。"]])+row(btn("dismiss","返回",true)));
  $("dismiss").onclick=closeModal;
}
function records(){
  const lore={hound:"锁定前方后会直线扑袭。看到地面红线时向侧面闪避。",archer:"喜欢保持距离。青色虚线标示它的射击方向。",brute:"沉重的双拳会震击周围，攻击前有明显蓄力。",eye:"把爆裂刻印放在你刚才的位置。走出圆环即可躲开。",warden:"拉开距离时会预判你的跑位，亮起冲撞线后迅速突进，半血后更快。可急停、掉头或横闪，再趁收招反击。半血召唤裂骨猎犬和两只拦路钟影。",bell:"远处的符印会预判你的跑位，看到圆环就变向。突进时向红线侧面闪避。半血后符印扩散，弹幕加速，并召出蚀日之眼和两只拦路钟影。",sentinel:"两只钟影分守首领房外圈，轮流预警并快速扫击扇形区域。绕到侧面或用远程武器先击破它。"};
  const known=Object.entries(beasts).map(([id,b])=>[save.unlocked[id]?b.name:"未遭遇",save.unlocked[id]?lore[id]:"在远征中首次遭遇后解锁"]);
  showModal(heading("远征档案",`远征 ${save.runs} 次 · 通关 ${save.wins} 次 · 最深 ${save.best} / 7 层 · 累计击败 ${save.kills}`)+grid(known)+row(btn("dismiss","返回",true)));
  $("dismiss").onclick=closeModal;
}
function toggleSound(){save.muted=!save.muted;if(!save.muted)wakeAudio();if(audioOut)audioOut.gain.value=save.muted?0:.38;syncSound();storeSave()}

function syncTouchLayout(){
  const app=$("app");
  app.classList.toggle("touch-ui",touchUI);
  app.classList.toggle("touch-left",save.touchLeft);
  app.classList.toggle("touch-large",save.touchLarge);
  const swap=$("weaponSwap"), controls=$(touchUI?"gameActions":"combatAbilities");
  if(swap.parentElement!==controls)controls.append(swap);
}
function resetInput(){
  keys.clear();actions.clear();touchCasts.clear();touchAim=null;weaponAim=null;
  if(player){player.buffer=null;player.weaponInput=0}
  resetCanvasPointer();resetStick();
  for(const [button,id] of controlPointers){
    controlPointers.delete(button);button.classList.remove("is-pressed");releasePointer(button,id);
  }
}
function releasePointer(element,id){if(id!==null&&element.hasPointerCapture?.(id))element.releasePointerCapture(id)}
function resetCanvasPointer(){
  const id=pointer.id;pointer.id=null;pointer.down=false;releasePointer(canvas,id);
}
function controlDelta(event,x,y){
  const dx=event.clientX-x, dy=event.clientY-y;
  return touchRotated?{x:dy,y:-dx}:{x:dx,y:dy};
}
function controlPoint(event,box){
  return controlDelta(event,box.left+(touchRotated?box.width:0),box.top);
}
function point(event){
  const local=controlPoint(event,canvas.getBoundingClientRect());
  pointer.x=(local.x-ox)/scale;pointer.y=(local.y-oy)/scale;
}
canvas.addEventListener("pointermove",e=>{if(e.pointerType!=="touch"&&state==="fight")point(e)});
canvas.addEventListener("pointerdown",e=>{
  if(state!=="fight"||e.pointerType==="touch"||e.button!==0||pointer.id!==null)return;
  wakeAudio();lastAction="mouse";point(e);pointer.id=e.pointerId;pointer.down=true;
  queueBasicAttack(true);canvas.setPointerCapture(e.pointerId);e.preventDefault();
});
for(const type of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(type,e=>{if(e.pointerId===pointer.id)resetCanvasPointer()});
canvas.addEventListener("contextmenu",e=>e.preventDefault());

const movementZone=$("touchMove"), pad=$("stick"), stickKnob=pad.firstElementChild;
function resetStick(){
  const id=stick.id;
  stick.id=null;stick.x=0;stick.y=0;stickKnob.style.transform="";
  pad.style.removeProperty("--stick-x");pad.style.removeProperty("--stick-y");pad.classList.remove("is-pressed");
  releasePointer(movementZone,id);
}
function moveStick(e){
  if(stick.id!==e.pointerId)return;
  const {x:dx,y:dy}=controlDelta(e,stick.startX,stick.startY), distance=Math.hypot(dx,dy);
  const power=clamp((distance-6)/34,0,1), factor=distance?power/distance:0;
  stick.x=dx*factor;stick.y=dy*factor;
  stickKnob.style.transform=`translate(${stick.x*stick.knobTravel}px,${stick.y*stick.knobTravel}px)`;
}
movementZone.onpointerdown=e=>{
  if(state!=="fight"||stick.id!==null||e.button>0)return;
  e.preventDefault();wakeAudio();lastAction="touch";
  const area=movementZone.getBoundingClientRect(), radius=pad.getBoundingClientRect().width/2;
  const origin=controlPoint(e,area), width=touchRotated?area.height:area.width, height=touchRotated?area.width:area.height;
  Object.assign(stick,{id:e.pointerId,startX:e.clientX,startY:e.clientY,knobTravel:radius*.54});
  pad.style.setProperty("--stick-x",`${clamp(origin.x,radius,width-radius)}px`);
  pad.style.setProperty("--stick-y",`${clamp(origin.y,radius,height-radius)}px`);
  pad.classList.add("is-pressed");movementZone.setPointerCapture(e.pointerId);
};
movementZone.onpointermove=moveStick;
for(const type of ["pointerup","pointercancel","lostpointercapture"])movementZone.addEventListener(type,e=>{if(e.pointerId===stick.id)resetStick()});

function updateTouchAim(e){
  if(!touchAim||touchAim.id!==e.pointerId)return;
  const {x:dx,y:dy}=controlDelta(e,touchAim.x,touchAim.y), distance=Math.hypot(dx,dy);
  touchAim.angle=distance>=11?Math.atan2(dy,dx):null;
  touchAim.dragged||=touchAim.angle!==null;
  touchAim.strength=clamp((distance-11)/56,0,1);
}
for(const b of skillButtons){
  b.onpointerdown=e=>{
    if(state!=="fight"||b.disabled||e.button>0||controlPointers.has(b))return;
    const act=b.dataset.act, canAim=e.pointerType==="touch"&&(act==="skill"||act==="weapon");
    if(canAim&&touchAim)return;
    e.preventDefault();b.setPointerCapture(e.pointerId);wakeAudio();lastAction="touch";
    controlPointers.set(b,e.pointerId);b.classList.add("is-pressed");
    if(canAim)touchAim={id:e.pointerId,act,x:e.clientX,y:e.clientY,angle:null,dragged:false,strength:0};
    else if(act==="attack")queueBasicAttack(false);
    else actions.add(act);
  };
  b.onpointermove=updateTouchAim;
  const endPress=(e,cast)=>{
    if(controlPointers.get(b)!==e.pointerId)return;
    controlPointers.delete(b);b.classList.remove("is-pressed");
    if(touchAim?.id===e.pointerId){
      if(cast&&state==="fight"){
        updateTouchAim(e);
        const {act,angle,strength,dragged}=touchAim;
        if(!dragged||angle!==null){lastAction="touch";actions.add(act);touchCasts.set(act,{angle,strength})}
      }
      touchAim=null;
    }
    releasePointer(b,e.pointerId);
  };
  b.onpointerup=e=>endPress(e,true);
  b.onpointercancel=b.onlostpointercapture=e=>endPress(e,false);
  b.onclick=e=>{
    if(e.detail!==0||state!=="fight")return;
    lastAction="keyboard";
    if(b.dataset.act==="attack")queueBasicAttack(false);
    else actions.add(b.dataset.act);
  };
}
document.addEventListener("pointerdown",e=>{
  if(e.pointerType==="touch"&&!touchUI){touchUI=true;syncTouchLayout();resize();if(player&&state!=="home")drawHud()}
},true);
const modalPanel=$("panel");
let panelSwipe=null, draggedPanelArea=null;
modalPanel.addEventListener("pointerdown",e=>{
  if(e.isPrimary===false&&panelSwipe?.items.isConnected)return;
  panelSwipe=null;draggedPanelArea=null;
  if(e.pointerType!=="touch"||!touchRotated)return;
  const scrollAreas=".panel, .modal-content, .pause-body, .merchant-panel > .choices, .relic-choice-panel > .choices, .inventory-list";
  for(let items=e.target.closest(scrollAreas);items;items=items.parentElement?.closest(scrollAreas)){
    if(items.scrollHeight<=items.clientHeight||getComputedStyle(items).overflowY==="hidden")continue;
    panelSwipe={id:e.pointerId,items,x:e.clientX,y:e.clientY,top:items.scrollTop};break;
  }
});
modalPanel.addEventListener("pointermove",e=>{
  if(panelSwipe?.id!==e.pointerId||!panelSwipe.items.isConnected)return;
  const {x,y}=controlDelta(e,panelSwipe.x,panelSwipe.y);
  if(!draggedPanelArea){
    if(Math.abs(y)<9||Math.abs(y)<Math.abs(x))return;
    draggedPanelArea=panelSwipe.items;
    draggedPanelArea.setPointerCapture(e.pointerId);
  }
  panelSwipe.items.scrollTop=panelSwipe.top-y;
});
for(const type of ["pointerup","pointercancel"]){
  modalPanel.addEventListener(type,e=>{if(panelSwipe?.id===e.pointerId)panelSwipe=null});
}
modalPanel.addEventListener("lostpointercapture",e=>{
  if(panelSwipe?.id===e.pointerId&&panelSwipe.items===e.target)panelSwipe=null;
});
modalPanel.addEventListener("click",e=>{
  if(e.detail===0||!draggedPanelArea?.contains(e.target))return;
  draggedPanelArea=null;e.preventDefault();e.stopImmediatePropagation();
},true);
modalPanel.addEventListener("click",e=>{
  const button=e.target.closest("[data-pick]");if(button)modalChoices[Number(button.dataset.pick)]?.();
});
window.addEventListener("keydown",e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(!$("curtain").hidden&&e.code==="Tab"){
    const all=[...$("panel").querySelectorAll('button:not(:disabled), [tabindex="0"]')], first=all[0], last=all.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
  }
  if(e.code==="Escape"&&!e.repeat){
    if(state==="relic-inventory"){closeRelicInventory();return}
    if(state==="fight")pause();else if(state==="pause")resume();else if(state==="map-preview")closeFloorMap();else if(state==="cache")closeCache();else if(state==="weapon")closeWeaponLoot();else if(state==="merchant")leaveMerchant();else if(state==="routes"||state==="tribute")closeOptionalChoice();else if(state==="home")closeModal();return;
  }
  if(e.code==="KeyI"&&!e.repeat){
    if(state==="relic-inventory")closeRelicInventory();else showRelicInventory();
    return;
  }
  if(e.code==="KeyM"&&!e.repeat){
    if(state==="fight")showFloorMap();else if(state==="map-preview")closeFloorMap();
    return;
  }
  if(!e.repeat&&/^Digit[0-9]$/.test(e.code)&&modalChoices.length){modalChoices[(Number(e.code.slice(-1))||10)-1]?.();return}
  if(state!=="fight")return;
  if(scrollLockKeys.includes(e.code))e.preventDefault();
  keys.add(e.code);
  if(e.code==="KeyJ"&&!e.repeat){lastAction="keyboard";queueBasicAttack(false)}
  if(!e.repeat){
    if(e.code==="Space")actions.add("dash");
    if(e.code==="KeyE")actions.add("skill");
    if(e.code==="KeyQ")actions.add("ult");
    if(e.code==="KeyR")actions.add("weapon");
    if(e.code==="KeyT")actions.add("switch");
    if(e.code==="KeyF")interact();
  }
});
window.addEventListener("keyup",e=>keys.delete(e.code));
function parkExpedition(){
  resetInput();
  if(state==="fight"||state==="descend"){state="pause";showPauseMenu()}
  saveExpedition();
}
window.addEventListener("blur",parkExpedition);
window.addEventListener("pagehide",parkExpedition);
function redrawSurfaces(){
  invalidateScenery();last=nextMobileDraw=mobileTime=0;
  if(player&&state!=="home"&&!document.hidden)resize();
}
canvas.addEventListener("contextlost",()=>{
  fieldLost=true;
  if(state==="fight")pause();
});
canvas.addEventListener("contextrestored",()=>{fieldLost=false;redrawSurfaces()});
scenery.addEventListener("contextlost",()=>{sceneryLost=true;terrainReduced=true;invalidateScenery()});
scenery.addEventListener("contextrestored",()=>{sceneryLost=false;redrawSurfaces()});
glowSheet.addEventListener("contextrestored",()=>glowStamps.clear());
document.addEventListener("visibilitychange",()=>{
  if(document.hidden)parkExpedition();
  else if(touchUI)requestAnimationFrame(redrawSurfaces);
});
window.addEventListener("pageshow",e=>{if(e.persisted&&touchUI)requestAnimationFrame(redrawSurfaces)});
window.addEventListener("resize",resize);
window.visualViewport?.addEventListener("resize",()=>{if(touchUI)resize()});
window.visualViewport?.addEventListener("scroll",()=>{if(touchUI)syncTouchViewport()});
window.addEventListener("orientationchange",resetInput);
$("guide").onclick=showGuide;$("records").onclick=records;$("sound").onclick=toggleSound;$("pause").onclick=pause;
$("mapButton").onclick=()=>{if(state==="fight")showFloorMap()};
$("relicButton").onclick=showRelicInventory;
$("interact").onclick=interact;
for(let i=0;i<(touchUI?12:30);i++){
  const m=document.createElement("i");m.className="ember";m.style.cssText=`--x:${between(0,100)}%;--r:${between(1,3)}px;--dx:${between(-70,55)}px;--time:${between(5,12)}s;--delay:${between(-12,0)}s`;$("embers").append(m);
}

function advanceFight(dt){
  visualTime=(visualTime+dt)%86400;stepEffects(dt);
  if(hitStop>0)hitStop-=dt;else tick(dt);
}
function trackMobileCadence(dt){
  if(slowMobile||dt<=0)return;
  cadenceFrames++;
  if(dt>.023)lateFrames++;
  if(cadenceFrames<36)return;
  slowMobile=lateFrames>=12;
  cadenceFrames=lateFrames=0;
  if(slowMobile){resize(false);nextMobileDraw=0}
}
function loop(ms){
  requestAnimationFrame(loop);
  if(document.hidden||fieldLost||!ctx||(state!=="fight"&&state!=="descend")){last=mobileTime=0;return}
  const dt=last?clamp((ms-last)/1000,0,touchUI?MOBILE_STEP*4:.033):0;last=ms;
  if(touchUI)trackMobileCadence(dt);
  if(state==="fight"){
    if(touchUI){
      mobileTime=Math.min(mobileTime+dt,MOBILE_STEP*4);
      while(mobileTime+1e-6>=MOBILE_STEP&&state==="fight"){
        mobileTime=Math.max(0,mobileTime-MOBILE_STEP);
        advanceFight(MOBILE_STEP);
      }
    }else advanceFight(dt);
    hudTime-=dt;if(hudTime<=0){hudTime=touchUI?.1:.078;drawHud()}
    if(elapsed-lastRunSave>=RUN_SAVE_INTERVAL)saveExpedition();
  }else{
    descent.time-=dt;
    if(descent.time<=0){const {path}=descent;descent=null;stage++;enter(path);saveExpedition()}
  }
  if(!touchUI||ms>=nextMobileDraw-.5){
    nextMobileDraw=Math.max(nextMobileDraw+MOBILE_DRAW_INTERVAL,ms+MOBILE_DRAW_INTERVAL/2);
    draw();
  }
}
function enableStart(){
  if($("start").dataset.ready==="true")return;
  $("start").onclick=startExpedition;$("start").disabled=false;$("start").setAttribute("aria-busy","false");
  $("startLabel").textContent=hasStoredRun?"继续远征":"开始远征";$("startStatus").hidden=true;
  $("start").dataset.ready="true";
  if(touchUI&&!hasStoredRun)requestArt(arenas[0],"low");
  requestArt("bellstone","low");
  requestArt("reliquary","low");
  requestArt("floorcraft","low");
}
if(ctx){
  syncTouchLayout();resize();syncSound();updateBest();
  const openingImages=[requestArt("hero","high"),requestArt("openingSprites","high")];
  if(touchUI)openingImages.push(requestArt("openingArena","high"));
  const pending=openingImages.filter(img=>!img.complete);
  if(!pending.length)enableStart();
  else{
    const timeout=setTimeout(enableStart,400);
    const ready=()=>{if(pending.every(img=>img.complete)){clearTimeout(timeout);enableStart()}};
    for(const img of pending){img.addEventListener("load",ready,{once:true});img.addEventListener("error",ready,{once:true})}
  }
  $("app").classList.add("boot-ready");
  requestAnimationFrame(loop);
}else window.ashwakeStartError?.("游戏画面初始化失败。点击重新加载再试一次。");
