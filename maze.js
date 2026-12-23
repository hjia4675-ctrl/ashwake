"use strict";

const TILE=52, MAZE_COLS=59, MAZE_ROWS=48;
const WORLD_W=MAZE_COLS*TILE, WORLD_H=MAZE_ROWS*TILE;
const BOSS_ROOM_SEAL=3;
const tileIndex=(x,y)=>y*MAZE_COLS+x;
const tileAt=(x,y)=>tileIndex(Math.floor(x/TILE),Math.floor(y/TILE));
const tileDirections=[[-1,0],[1,0],[0,-1],[0,1]];

const roomForms={
  landing:{name:"阶梯前庭",crop:[.13,.25,.71,.58]},
  nave:{name:"多层主殿",crop:[.14,.12,.72,.75]},
  cloister:{name:"四柱回廊",crop:[.26,.3,.48,.58]},
  rift:{name:"断层双桥",crop:[.08,.43,.78,.45]},
  chapel:{name:"偏殿龛室",crop:[.38,.18,.56,.61]},
  switchback:{name:"错台长廊",crop:[.28,.16,.62,.67]},
  basin:{name:"阶环沉庭",crop:[.14,.31,.73,.5]},
  archives:{name:"折角藏库",crop:[.19,.13,.72,.64]},
  gallery:{name:"双翼长厅",crop:[.13,.22,.74,.55]}
};

function roomFeature(form,x,y,w,h,flip){
  const u=x*flip;
  const corner=Math.abs(x)>=w-1&&Math.abs(y)>=h-1;
  if(form==="cloister"&&Math.abs(x)===3&&Math.abs(y)===2)return 1;
  if(form==="rift"&&x===3*flip&&(y===0||Math.abs(y)>=3)&&Math.abs(y)<h)return 2;
  if(form==="archives"&&u===-3&&y>=1&&y<=3)return 1;
  if(form==="switchback"&&Math.abs(x)>=3&&Math.abs(x)<=4&&Math.abs(y)===2&&x*y*flip>0)return 1;
  if(form==="chapel"&&u>=3&&y>=2&&y<=3)return 3;
  if(form==="gallery"&&Math.abs(x)>=4&&Math.abs(y)>=h-1)return 3;
  if(form==="nave"&&Math.abs(x)===4&&Math.abs(y)===2)return 1;
  if(form==="landing"&&corner&&y>0)return 3;
  if(form!=="nave"&&form!=="landing"&&corner)return 3;
  if(form==="archives"&&u>=4&&y<=-2)return 3;
  return 0;
}

function mazeLayout(bossFloor=false){
  const cells=new Uint8Array(MAZE_COLS*MAZE_ROWS), doors=[], entrances=[];
  let bossDoor=null;
  const owners=new Int8Array(cells.length).fill(-1);
  const seals=new Uint8Array(cells.length),features=new Uint8Array(cells.length);
  const seen=new Uint8Array(cells.length);
  const wing=Math.random()<.5?0:2;
  const entrySlot=7, gateSlot=Math.random()<.5?wing:1;
  const neighbors=(a,b)=>Math.abs(a%3-b%3)+Math.abs(Math.floor(a/3)-Math.floor(b/3))===1;
  const shuffle=list=>{
    for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}
    return list;
  };
  const slots=[entrySlot,gateSlot,...shuffle([4,3+wing,6+wing])];

  const forms=["landing","nave",...shuffle(["cloister","rift","chapel","switchback","basin","archives","gallery"]).slice(0,3)];
  const mazeRooms=slots.map((slot,i)=>{
    const tx=29+(slot%3-1)*17+(wing===0?8:-8),ty=8+Math.floor(slot/3)*14;
    const form=forms[i], flip=Math.random()<.5?-1:1;
    const halfW=form==="gallery"?7:form==="chapel"?5:6;
    const halfH=form==="gallery"?4:form==="chapel"?4:5;
    const node={slot,tx,ty,form,flip,number:i,x:(tx+.5)*TILE,y:(ty+.5)*TILE,
      left:tx-halfW,right:tx+halfW+1,top:ty-halfH,bottom:ty+halfH+1};
    for(let y=node.top;y<node.bottom;y++)for(let x=node.left;x<node.right;x++){
      const k=tileIndex(x,y), feature=roomFeature(form,x-tx,y-ty,halfW,halfH,flip);
      features[k]=feature;
      if(!feature){cells[k]=2;owners[k]=i}
    }
    return node;
  });
  const regular=mazeRooms.filter(n=>n.number!==1);
  const possibilities=[];
  for(const a of regular)for(const b of regular)if(a.number<b.number&&neighbors(a.slot,b.slot))possibilities.push([a,b]);
  const groups=mazeRooms.map(n=>n.number), paths=[], spare=[];
  for(const [a,b] of shuffle(possibilities)){
    if(groups[a.number]===groups[b.number]){spare.push([a,b]);continue}
    const old=groups[b.number],next=groups[a.number];
    groups.forEach((g,i)=>{if(g===old)groups[i]=next});
    paths.push([a,b,0]);
  }
  if(spare.length){
    const [a,b]=spare[0];paths.push([a,b,2]);
  }
  const gate=mazeRooms[1], connection=shuffle(regular.filter(n=>neighbors(n.slot,gateSlot)))[0];
  paths.push([connection,gate,1]);

  function carve(x,y){
    const k=tileIndex(x,y);
    if(!cells[k]){cells[k]=1;features[k]=0}
  }
  for(const [a,b,lock] of paths){
    const sameRow=a.ty===b.ty;
    const first=(sameRow?a.tx<b.tx:a.ty<b.ty)?a:b, last=first===a?b:a;
    const start=sameRow?first.tx:first.ty, end=sameRow?last.tx:last.ty;
    const cross=sameRow?a.ty:a.tx;
    const offsetA=Math.floor(Math.random()*5)-2,offsetB=Math.floor(Math.random()*5)-2;
    const bend=Math.floor((start+end)/2);
    const edgeA=sameRow?first.right:first.bottom, edgeB=sameRow?last.left:last.top;
    for(const [edge,offset,sign] of [[edgeA,offsetA,1],[edgeB,offsetB,-1]]){
      const center=(cross+offset+.5)*TILE;
      entrances.push({x:sameRow?edge*TILE:center,y:sameRow?center:edge*TILE,a:sameRow?0:Math.PI/2,sign});
    }
    if(lock){
      const center=cross+(offsetA+offsetB)/2;
      doors.push({type:lock,x:((sameRow?bend:center)+.5)*TILE,y:((sameRow?center:bend)+.5)*TILE});
    }
    let bossDoorTile=-1;
    if(bossFloor&&lock===1){
      const inward=last===gate?1:-1;
      const edge=inward===1?edgeB:edgeA;
      const center=cross+(inward===1?offsetB:offsetA);
      bossDoorTile=inward===1?edge-1:edge;
      bossDoor={type:BOSS_ROOM_SEAL,axis:sameRow?"x":"y",boundary:edge*TILE,inward,locked:false,
        x:((sameRow?bossDoorTile:center)+.5)*TILE,y:((sameRow?center:bossDoorTile)+.5)*TILE};
      doors.push(bossDoor);
    }
    for(let along=start;along<=end;along++){
      const from=cross+(along===bend?Math.min(offsetA,offsetB):along<bend?offsetA:offsetB);
      const to=cross+(along===bend?Math.max(offsetA,offsetB):along<bend?offsetA:offsetB);
      const fromRoom=along<bend?along-edgeA:edgeB-1-along;
      const lower=along!==bend&&(fromRoom===0||fromRoom===1)?2:1;
      const upper=along!==bend&&fromRoom===0?2:1;
      for(let normal=from-lower;normal<=to+upper;normal++){
        const x=sameRow?along:normal,y=sameRow?normal:along;
        if(along>=edgeA-1&&along<=edgeB)carve(x,y);
        if(lock&&along===bend)seals[tileIndex(x,y)]=lock;
        if(along===bossDoorTile)seals[tileIndex(x,y)]=BOSS_ROOM_SEAL;
      }
    }
    if(!lock&&Math.abs(offsetA-offsetB)<=2){
      const side=Math.random()<.5?-1:1, turnOffset=cross+offsetA+side*2;
      for(let i=-1;i<=1;i++)for(let j=0;j<=1;j++){
        if(edgeA<=bend+i&&bend+i<edgeB){const n=turnOffset+side*j;carve(sameRow?bend+i:n,sameRow?n:bend+i)}
      }
    }
  }
  return {cells,owners,seals,features,seen,doors,bossDoor,entrances,nodes:mazeRooms,cleared:0,safe:false,hostile:false,rewarded:false,viewTile:-1,field:null};
}

function sealOpen(map,lock){
  if(lock===1)return map.cleared>=map.nodes.length-1;
  if(lock===2)return map.safe;
  return lock!==BOSS_ROOM_SEAL||!map.bossDoor.locked;
}
function openTile(map,tx,ty){
  if(tx<0||tx>=MAZE_COLS||ty<0||ty>=MAZE_ROWS)return false;
  const k=tileIndex(tx,ty);
  return map.cells[k]!==0&&sealOpen(map,map.seals[k]);
}
function standOn(map,x,y,r=0){
  const left=Math.floor((x-r)/TILE),right=Math.floor((x+r)/TILE),top=Math.floor((y-r)/TILE),bottom=Math.floor((y+r)/TILE);
  for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++)if(!openTile(map,col,row))return false;
  return true;
}
function walkBody(map,body,dx,dy){
  if(!dx&&!dy)return;
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/(TILE*.33)));
  const x=dx/steps,y=dy/steps,r=body.r??0;
  for(let i=0;i<steps;i++){
    if(x&&standOn(map,body.x+x,body.y,r))body.x+=x;
    if(y&&standOn(map,body.x,body.y+y,r))body.y+=y;
  }
}
function floorSight(map,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/(TILE/4)));
  let previousX, previousY;
  for(let i=1;i<=steps;i++){
    const x=Math.floor((a.x+dx*i/steps)/TILE),y=Math.floor((a.y+dy*i/steps)/TILE);
    if(x===previousX&&y===previousY)continue;
    if(!openTile(map,x,y))return false;
    previousX=x;previousY=y;
  }
  return true;
}
function mapDistances(map,origin,canEnter){
  const result=new Int16Array(map.cells.length).fill(-1);
  const queue=new Int16Array(result.length);
  let size=1;
  queue[0]=origin;result[origin]=0;
  for(let i=0;i<size;i++){
    const k=queue[i],x=k%MAZE_COLS,y=Math.floor(k/MAZE_COLS);
    for(const [dx,dy] of tileDirections){
      const nx=x+dx,ny=y+dy;
      const n=tileIndex(nx,ny);
      if(result[n]>=0||!openTile(map,nx,ny)||canEnter&&!canEnter(n,nx,ny))continue;
      result[n]=result[k]+1;queue[size++]=n;
    }
  }
  return result;
}

const formTints={landing:"#e6ae6c",nave:"#d2ab77",cloister:"#aa95c2",rift:"#81c2df",chapel:"#ce89a5",switchback:"#d49b77",basin:"#8bbeb3",archives:"#b1a37b",gallery:"#a5acd4"};
const floorMaterial=["#351c19","#142b38","#1d3429","#4a2117","#253a47","#291f46","#3e1d29"];
function paintBrazier(pen,x,y,color,flame){
  pen.save();pen.translate(x,y);
  pen.save();pen.translate(4,15);pen.scale(1,.59);
  const shadow=pen.createRadialGradient(0,0,13,0,0,51);
  shadow.addColorStop(0,"#07050aff");shadow.addColorStop(.5,"#08040dc4");shadow.addColorStop(1,"#08040d00");
  pen.fillStyle=shadow;pen.fillRect(-51,-51,102,102);pen.restore();
  const metal=pen.createLinearGradient(-24,-4,24,5);
  ["#15121b","#62503b","#d7ac71","#6c4230","#32252a","#120f16","#483333","#161219","#bb8054","#37252a"].forEach((v,i)=>metal.addColorStop(i/9,v));
  function tier(r,cy,h,fill){
    pen.beginPath();
    for(let i=0;i<8;i++){
      const a=(i+.5)*Math.PI/4;
      pen.lineTo(r*Math.cos(a),cy+h*Math.sin(a));
    }
    pen.closePath();pen.fillStyle=fill;pen.fill();pen.strokeStyle="#130e1add";pen.lineWidth=1.8;pen.stroke();
  }
  tier(30,7,23,metal);tier(30,2,22,"#322a32");tier(26,0,21,metal);tier(21,-1,17,"#191522");
  for(let j=-2;j<=2;j++){
    const h=22-Math.abs(j)*2;
    pen.fillStyle=metal;pen.fillRect(j*6-2,-8,5,h);
    pen.fillStyle="#fed5937a";pen.fillRect(j*6-2,-8,1.1,h);
    pen.fillStyle="#170e19";pen.fillRect(j*6-2,h-12,4,2);
  }
  tier(22,-7,14,metal);tier(24,-12,14,metal);tier(20,-13,10,"#181520");
  if(flame){
    const light=pen.createRadialGradient(0,-16,0,0,-16,88);
    light.addColorStop(0,"#fff1b7fc");light.addColorStop(.14,color+"b6");light.addColorStop(.36,color+"35");light.addColorStop(1,color+"00");
    pen.fillStyle=light;pen.fillRect(-88,-104,176,176);
    pen.beginPath();pen.ellipse(0,-13,19,9,0,0,Math.PI*2);pen.strokeStyle="#fce2a6";pen.lineWidth=1.4;pen.stroke();
    for(let i=0;i<17;i++){
      const a=i*2.4,dx=Math.cos(a)*15,dy=Math.sin(a)*6-13;
      pen.beginPath();pen.ellipse(dx,dy,2.7,1.8,a*.5,0,Math.PI*2);
      pen.fillStyle=i%3?"#412224":"#ffe2ac";pen.fill();
    }
    const fire=pen.createLinearGradient(0,-10,0,-46);
    fire.addColorStop(0,"#fff5ca");fire.addColorStop(.45,color);fire.addColorStop(1,color+"4d");
    for(const [dx,h,r,k] of [[-7,20,5,-4],[7,25,6,3],[0,36,8,6],[-1,21,5,2],[8,13,2,-1]]){
      pen.beginPath();pen.moveTo(dx-r,-14);
      pen.bezierCurveTo(dx-r*1.4,-18,dx+4,-18-h*.38,dx+k,-13-h);
      pen.bezierCurveTo(dx+1,-7-h*.55,dx+r*1.4,-22,dx+r,-14);
      pen.quadraticCurveTo(dx,-7,dx-r,-14);pen.fillStyle=h<22&&dx>-5?"#fffacf":fire;pen.fill();
    }
    for(let i=0;i<7;i++){
      pen.fillStyle=i%2?color:"#ffe6b3";pen.fillRect((i*17)%27-13,-32-(i*11)%21,1.2,2);
    }
  }else{
    tier(16,-14,8,"#846953");tier(14,-14,6,"#29212d");
    pen.beginPath();pen.moveTo(-5,-14);pen.lineTo(1,-26);pen.lineTo(5,-14);pen.lineTo(0,-10);pen.closePath();
    pen.fillStyle=color;pen.fill();pen.strokeStyle="#ffdea6";pen.lineWidth=1;pen.stroke();
  }
  pen.restore();
}
// Cut stone and enamel are baked into the floor, never drawn per frame.
function cathedralInlay(p,level,x,y,r,opacity=1){
  const [base,deep,gem,light]=[
    ["#311c23","#65212a","#d66a27","#ffe092"],
    ["#101f34","#123e61","#339bbd","#beeeff"],
    ["#142c28","#175046","#76a84f","#e5ff9a"],
    ["#291a20","#793024","#e55619","#ffd579"],
    ["#192738","#365577","#8cc4d9","#ecffff"],
    ["#251933","#4b277a","#9e66da","#ffc5fc"],
    ["#23141e","#64142b","#cf3043","#ffbf7a"]
  ][level];
  p.save();p.translate(x,y);p.scale(r/120,r/130);p.globalAlpha*=opacity;
  const steps=[12,8,9,12,6,8,10][level],step=2*Math.PI/steps;
  const metal=p.createLinearGradient(-87,-98,77,94);
  ["#8f5439","#f5d991","#8d5b3d","#695040","#c9a06c","#71503d","#f5d89b"].forEach((c,i)=>metal.addColorStop(i/6,c));
  const ink="#100e1a",wash=p.createRadialGradient(0,0,23,0,0,119);
  wash.addColorStop(0,base);wash.addColorStop(.62,deep);wash.addColorStop(.86,base);wash.addColorStop(1,ink);
  const ring=(radius,width,color,fill)=>{
    p.beginPath();p.arc(0,0,radius,0,Math.PI*2);
    if(fill){p.fillStyle=fill;p.fill()}
    p.strokeStyle=color;p.lineWidth=width;p.stroke();
  };
  const enamel=(points,fill,edge=ink,width=1.7)=>{
    p.beginPath();p.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)p.lineTo(points[i],points[i+1]);
    p.closePath();p.fillStyle=fill;p.fill();p.strokeStyle=edge;p.lineWidth=width;p.stroke();
  };
  p.lineJoin="round";ring(119,4,ink,wash);ring(116,1.8,metal);ring(108,1,metal);
  const enamelLight=p.createLinearGradient(0,-110,0,-37);
  enamelLight.addColorStop(0,light);enamelLight.addColorStop(.19,gem);enamelLight.addColorStop(.72,deep);enamelLight.addColorStop(1,ink);
  for(let i=0;i<steps;i++){
    p.save();p.rotate(i*step);
    const long=i%2===0;
    p.beginPath();p.arc(0,0,99,-Math.PI/2,-Math.PI/2+step);
    p.quadraticCurveTo(0,-82,0,-39);p.closePath();
    p.fillStyle=long?base:deep;p.fill();p.strokeStyle=metal;p.lineWidth=1.25;p.stroke();
    if(level===0){ // Faceted rays and small spear tips around an eclipsed sun.
      const d=long?114:91;
      enamel([0,-d,13,-73,0,-36,-13,-73],metal);
      enamel([0,6-d,0,-43,-9,-73],gem);
      enamel([0,6-d,10,-73,0,-43],deep);
      enamel([0,-95,4,-74,0,-64,-4,-74],light,metal,1);
    }else if(level===1||level===2){
      p.beginPath();p.moveTo(-4,-37);
      if(level===1){
        p.bezierCurveTo(-39,-66,-26,-95,14,-107);
        p.bezierCurveTo(-3,-85,-12,-77,14,-64);
      }else{
        p.bezierCurveTo(-21,-51,-26,-83,12,-106);
        p.bezierCurveTo(7,-77,35,-76,-4,-37);
      }
      p.closePath();p.fillStyle=enamelLight;p.fill();p.strokeStyle=metal;p.lineWidth=2;p.stroke();
      p.beginPath();p.moveTo(-3,-40);p.quadraticCurveTo(level===1?-24:-4,-80,8,-98);
      p.lineWidth=1.55;p.strokeStyle=light+"9b";p.stroke();
    }else if(level===3){
      enamel([-9,-108,9,-108,9,-92,17,-91,11,-58,5,-48,-6,-48,-15,-88,-9,-92],metal);
      enamel([-6,-92,8,-92,3,-55,-4,-55],enamelLight);
      enamel([0,-88,4,-79,0,-69,-4,-79],light);
    }else if(level===4){
      for(const s of [-1,1]){
        enamel([0,-108,6*s,-91,0,-38],long?light:gem);
        for(const z of [60,82])enamel([0,-z,25*s,8-z,32*s,-z-6,14*s,1-z,0,-z-12],enamelLight,metal,1.1);
      }
    }else if(level===5){
      enamel([0,-110,26,-59,-14,-42],enamelLight,metal);
      enamel([0,-110,0,-67,26,-59],light+"ac");
      enamel([0,-100,0,-67,-14,-42],deep);
      enamel([0,-64,23,-57,-10,-43],gem);
    }else{
      for(const s of [-1,1]){
        p.beginPath();p.moveTo(0,-39);p.quadraticCurveTo(27*s,-68,18*s,-101);
        p.quadraticCurveTo(5*s,-80,0,-89);p.closePath();
        p.fillStyle=enamelLight;p.fill();p.strokeStyle=metal;p.lineWidth=1.4;p.stroke();
      }
      enamel([0,-112,5,-92,0,-59,-5,-92],deep,metal);
    }
    enamel([0,-119,6,-112,0,-106,-6,-112],long?light:gem);
    p.restore();
  }
  ring(45,5,ink,base);ring(43,2,metal);ring(38,1.3,gem);
  const heart=p.createRadialGradient(-5,-3,14,0,0,37);
  heart.addColorStop(0,"#12121e");heart.addColorStop(.7,base);heart.addColorStop(1,gem);
  ring(34,1.4,light+"ca",heart);
  // Directional wear and a single soft specular break across the tesserae.
  const reflection=p.createLinearGradient(-55,-103,37,94);
  reflection.addColorStop(0,"#02031116");reflection.addColorStop(.34,"#fff6cd21");
  reflection.addColorStop(.38,"#ffd69707");reflection.addColorStop(.8,"#06061477");reflection.addColorStop(1,"#03021233");
  ring(118,1,metal,reflection);
  p.restore();
}
function paintRoomFeatures(pen,map,level,color,nodes=map.nodes,sculpted=false){
  function ellipse(x,y,rx,ry,fill,stroke,width=1){
    pen.beginPath();pen.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    if(fill){pen.fillStyle=fill;pen.fill()}
    if(stroke){pen.strokeStyle=stroke;pen.lineWidth=width;pen.stroke()}
  }
  function stripe(x,y,w,h,accent){
    pen.fillStyle="#100b16a2";pen.fillRect(x,y+3,w,h+3);
    pen.fillStyle=accent+"7b";pen.fillRect(x,y,w,1.5);
  }
  function lantern(x,y,tint){
    const glow=pen.createRadialGradient(x,y,0,x,y,52);
    glow.addColorStop(0,tint+"86");glow.addColorStop(.33,tint+"3c");glow.addColorStop(1,tint+"00");
    pen.fillStyle=glow;pen.fillRect(x-52,y-52,104,104);
    ellipse(x,y+5,10,5,"#0f0b15c9");
    ellipse(x,y,6,4,tint+"cf","#30212a",2);
    ellipse(x,y-1,2.6,1.7,"#fff1c4");
  }
  function inlay(x,y,r,tint,points){
    pen.save();pen.translate(x,y);pen.scale(1,.92);
    const slate=pen.createRadialGradient(0,0,0,0,0,r);
    slate.addColorStop(0,"#150d1b36");slate.addColorStop(.64,"#10101e48");
    slate.addColorStop(1-25/r,"#10091889");slate.addColorStop(1-22/r,"#15101bd9");
    slate.addColorStop(1-9/r,"#43322abf");slate.addColorStop(1,"#110e16d6");
    ellipse(0,0,r,r,slate,"#0d081390",6);
    const brass=pen.createLinearGradient(-r*.84,-r*.62,r*.84,r*.62);
    ["#785141","#ffdf97","#835e43",tint,"#543832","#eec58a","#8a664a","#ffdca5"].forEach((c,i)=>brass.addColorStop(i/7,c));
    for(const ring of [r,r-5,r-23]){
      ellipse(0,2,ring,ring,null,"#080510ce",4.2);
      ellipse(0,0,ring,ring,null,brass,ring===r?2.5:1.4);
    }
    pen.beginPath();
    for(let i=0;i<points;i++){
      const a=i*2*Math.PI/points,u=Math.cos(a),v=Math.sin(a);
      const start=r-(i%3?11:21);
      pen.moveTo(start*u,start*v);pen.lineTo((r-4)*u,(r-4)*v);
      if(i%3===0){
        pen.moveTo((r-25)*u,(r-25)*v);pen.lineTo(start*u+6*v,start*v-6*u);
        pen.lineTo((r+3)*u,(r+3)*v);pen.lineTo(start*u-6*v,start*v+6*u);pen.closePath();
      }
    }
    pen.lineJoin="round";pen.fillStyle=brass;pen.fill();
    pen.strokeStyle="#0c0913";pen.lineWidth=3;pen.stroke();
    pen.strokeStyle=brass;pen.lineWidth=1.25;pen.stroke();pen.restore();
  }
  for(const n of nodes){
    const tint=formTints[n.form], w=(n.right-n.left)*TILE,h=(n.bottom-n.top)*TILE;
    const left=n.left*TILE,top=n.top*TILE;
    pen.save();pen.beginPath();
    for(let y=n.top;y<n.bottom;y++)for(let x=n.left;x<n.right;x++)if(map.owners[tileIndex(x,y)]===n.number)pen.rect(x*TILE,y*TILE,TILE,TILE);
    pen.clip();
    const rake=(n.flip>0?-.36:.36);
    // With continuous stone, keep the passages and physical obstacles.
    // The painted motifs and beams are for the fallback artwork.
    if(!sculpted||n.form==="rift"){
    const lighting=pen.createRadialGradient(n.x,n.y,0,n.x,n.y,Math.min(w,h)*.48);
    lighting.addColorStop(0,tint+"14");lighting.addColorStop(1,tint+"00");
    pen.fillStyle=lighting;pen.fillRect(left,top,w,h);

    switch(n.form){
      case "landing":
      case "nave":{
        if(sculpted)break;
        const nave=n.form==="nave",half=nave?100:70;
        const axis=n.y,rad=nave?193:139;
        const cloth=pen.createLinearGradient(n.x-half,top,n.x+half,top);
        cloth.addColorStop(0,"#120c1887");cloth.addColorStop(.1,floorMaterial[level]+"a3");
        cloth.addColorStop(.51,floorMaterial[level]+"64");cloth.addColorStop(.9,floorMaterial[level]+"a3");cloth.addColorStop(1,"#120c1887");
        for(const side of [-1,1]){
          const start=side>0?axis+rad*.91:top,len=side>0?top+h-start:axis-rad*.91-top;
          pen.fillStyle=cloth;pen.fillRect(n.x-half,start,half*2,len);
          for(const edge of [-1,1]){
            for(const inset of [0,6,17]){
              pen.fillStyle=tint+(inset===6?"47":"83");
              pen.fillRect(n.x+edge*(half-inset),start,inset===0?2:1,len);
            }
            const x=n.x+edge*(half-11);
            pen.beginPath();
            for(let y=start+9;y<start+len;y+=16){
              pen.moveTo(x,y-6);pen.lineTo(x-4,y);pen.lineTo(x,y+6);pen.lineTo(x+4,y);pen.closePath();
            }
            pen.strokeStyle=tint+"76";pen.lineWidth=1;pen.stroke();
          }
          stripe(n.x-half-8,axis+side*rad*.91,half*2+16,4,tint);
        }
        inlay(n.x,axis,rad,tint,nave?72:48);
        cathedralInlay(pen,level,n.x,axis,rad-24,nave?.68:.83);

        break;
      }
      case "basin":
        ellipse(n.x,n.y+8,212,151,"#11182184",tint+"9c",3);
        ellipse(n.x,n.y+14,193,129,null,tint+"68",3);
        ellipse(n.x,n.y+19,171,110,floorMaterial[level]+"98",tint+"42",2);
        ellipse(n.x-18,n.y+18,119,72,null,tint+"38",1.2);
        for(let i=0;i<6;i++)ellipse(n.x+(i%2?1:-1)*(29+22*i),n.y-33+(i*21)%89,32-i*2,5,null,tint+"46");
        break;
      case "rift":{
        const fault=(n.tx+3*n.flip+.5)*TILE;
        const cold=pen.createLinearGradient(fault-79,n.y,fault+75,n.y);
        cold.addColorStop(0,tint+"00");cold.addColorStop(.40,tint+"36");cold.addColorStop(.60,tint+"36");cold.addColorStop(1,tint+"00");
        pen.fillStyle=cold;pen.fillRect(fault-79,n.y-h*.42,154,h*.84);
        for(const direction of [-1,1]){
          const y=n.y+direction*78;
          pen.fillStyle="#28232f";pen.fillRect(fault-57,y-36,114,72);
          for(let x=-52;x<53;x+=14){pen.fillStyle=tint+"56";pen.fillRect(fault+x,y-34,2,68)}
          for(const side of [-1,1]){
            stripe(fault-61,y+side*39,122,4,tint);
            lantern(fault+side*61,y-32,tint);
          }
        }
        break;
      }
      case "cloister":
        pen.strokeStyle=tint+"6f";pen.lineWidth=3;pen.strokeRect(n.x-128,n.y-102,256,204);
        pen.strokeStyle=tint+"38";pen.strokeRect(n.x-118,n.y-92,236,184);
        cathedralInlay(pen,level,n.x,n.y,94,.57);
        break;
      case "chapel":{
        const x=n.x+142*n.flip,y=n.y-82;
        ellipse(x,y,102,76,floorMaterial[level]+"bb",tint+"73",3);
        cathedralInlay(pen,level,x,y,78,.72);
        for(let i=0;i<4;i++)stripe(x-82,y+71+i*8,164,4,tint);
        break;
      }
      case "switchback":
        for(const side of [-1,1])for(let i=0;i<4;i++)stripe(n.x+(side<0?-180:8),n.y+side*83+i*9,172,4,tint);
        break;
      case "archives":
        for(let i=-2;i<=2;i++){
          pen.fillStyle=i%2?"#140e16a0":floorMaterial[level]+"90";pen.fillRect(n.x+i*63-30,top,51,h);
          pen.fillStyle=tint+"57";pen.fillRect(n.x+i*63-33,top,2,h);
        }
        break;
      case "gallery":
        for(const side of [-1,1]){
          const x=n.x+side*194,y=n.y-28*side;
          pen.fillStyle=floorMaterial[level]+"c9";pen.fillRect(x-92,y-91,184,182);
          ellipse(x,y,66,50,null,tint+"9b",2);ellipse(x,y,45,33,null,tint+"63");
        }
        break;
    }
    }
    if(!sculpted){
    // Local grain stays fixed across repaints without advancing the encounter RNG.
    let grain=(n.tx*7127+n.ty*131+level*191+n.form.length)>>>0;
    const noise=()=>((grain=(Math.imul(grain,1664525)+1013904223)>>>0)/4294967296);
    pen.save();
    if(level===1){
      // Blue glass reflected in broken ribbons on the flooded stone.
      for(let i=0;i<7;i++){
        const x=left+w*(i+.5)/7,y=top+(i%2?.63:.06)*h+noise()*31;
        const light=pen.createLinearGradient(x,y,x,y+148);
        light.addColorStop(0,"#80e8ff50");light.addColorStop(.42,"#59c4fa25");light.addColorStop(1,"#57cfff00");
        pen.fillStyle=light;
        for(let j=0;j<45;j++){
          const d=noise(),u=x+Math.sin(d*31)*4+(noise()-.5)*(15+50*d);
          pen.fillRect(u-10,y+d*148,2+noise()*24,.8+noise()*1.7);
        }
        pen.beginPath();
        for(let j=0;j<3;j++){
          const r=8+j*8;
          pen.moveTo(x+r,y+70);
          pen.ellipse(x,y+70,r,r*.26,0,0,2+noise()*3);
        }
        pen.lineWidth=1;pen.strokeStyle="#b5ebff39";pen.stroke();
      }
    }else if(level===5){
      pen.translate(n.x,n.y);pen.rotate(.31*n.flip);
      for(let j=0;j<3;j++){
        const a=noise()*6.28,r=w*(.32+.07*j),s=h*(.2+.05*j);
        pen.beginPath();pen.ellipse(0,0,r,s,0,a,a+2.84);
        pen.strokeStyle="#e3b3ff52";pen.lineWidth=.9;pen.stroke();
        for(let i=0;i<19;i++){
          const t=a+noise()*2.8,x=Math.cos(t)*r,y=Math.sin(t)*s;
          ellipse(x,y,1.3,1.3,"#eddbff83");
          if(i%6===0){
            ellipse(x,y,4,4,null,"#cf92ff81");
            pen.fillStyle="#ffe3fc8b";pen.fillRect(x-.6,y-7,1.2,14);
          }
        }
      }
    }else{
      for(let i=0;i<10;i++){
        const a=i%4*Math.PI/2,u=noise()-.5;
        pen.save();pen.translate(n.x+w*(Math.cos(a)*.51-Math.sin(a)*u),n.y+h*(Math.sin(a)*.51+Math.cos(a)*u));
        pen.rotate(a+Math.PI+(noise()-.5)*.85);
        if(level===2){
          const length=75+noise()*98,q=noise()*5;
          pen.beginPath();pen.moveTo(0,0);
          for(let x=0;x<length;x+=5)pen.lineTo(x,Math.sin(q+x*.064)*18);
          pen.lineWidth=4;pen.strokeStyle="#101911ad";pen.stroke();
          pen.lineWidth=1.1;pen.strokeStyle="#8b966079";pen.stroke();
          for(let x=2;x<length;x+=8){
            const dir=x%16>8?1:-1,s=4+noise()*7;
            pen.save();pen.translate(x,Math.sin(q+x*.064)*18);
            pen.rotate(dir*(.7+noise()));
            pen.beginPath();pen.moveTo(0,0);pen.quadraticCurveTo(s,-s*.9,s*2,0);
            pen.quadraticCurveTo(s,s*.68,0,0);pen.fillStyle=noise()>.6?"#598346bf":"#26412cda";pen.fill();
            pen.strokeStyle="#111e1796";pen.stroke();
            pen.fillStyle="#b6ca797c";pen.fillRect(1,-1,s*1.5,.85);
            pen.restore();
          }
        }else{
          // Weathered slate, furnace seams, frost fractures and gilded faults.
          const hot=level===3,ice=level===4,gold=level===6;
          const ink=hot?"#ff8925c5":ice?"#def6ffac":gold?"#ffbe708e":"#b8aaa345";
          let x=0,y=0;
          pen.beginPath();pen.moveTo(0,0);
          for(let j=0;j<9;j++){
            x+=3+noise()*15;y+=(noise()-.5)*27;pen.lineTo(x,y);
            if(j%3===1){
              const dy=(noise()-.5)*49;
              pen.lineTo(x+3,y+dy);pen.lineTo(x+noise()*23,y+dy*1.3);
              pen.moveTo(x,y);
            }
          }
          pen.lineJoin="round";
          if(hot||ice){
            pen.lineWidth=11;pen.strokeStyle=hot?"#ff502112":"#a0daff12";pen.stroke();
          }
          pen.lineWidth=hot?4:2.4;pen.strokeStyle=hot?"#6f1d12a8":ice?"#5886b577":"#0d0d15a5";pen.stroke();
          pen.lineWidth=hot?1.65:1;pen.strokeStyle=ink;pen.stroke();
        }
        pen.restore();
      }
    }
    pen.restore();
    // Soft bands of light are baked once. Obstacle shadows point away from the clerestory.
    pen.save();pen.globalCompositeOperation="lighter";

    pen.translate(n.x,top);pen.transform(1,0,rake,1,0,0);
    for(const d of [-2,-1,0,1,2]){
      const x=d*33-rake*h*.36;
      const beam=pen.createLinearGradient(x,0,x,h*.95);
      beam.addColorStop(0,color+"00");beam.addColorStop(.32,color+"1a");beam.addColorStop(1,color+"00");
      pen.fillStyle=beam;pen.fillRect(x,0,d%2?10:26,h);
    }
    pen.restore();
    }
    for(let j=n.top;j<n.bottom;j++)for(let i=n.left;i<n.right;i++){
      if(map.features[tileIndex(i,j)]!==1)continue;
      const px=i*TILE,py=(j+1)*TILE;
      const cast=pen.createLinearGradient(0,py,0,py+80);
      cast.addColorStop(0,"#05040ad3");cast.addColorStop(1,"#08081600");
      pen.fillStyle=cast;pen.beginPath();pen.moveTo(px,py);pen.lineTo(px+TILE,py);
      pen.lineTo(px+TILE+rake*80,py+80);pen.lineTo(px+rake*80,py+80);pen.fill();
    }

    pen.restore();
    for(let y=n.top;y<n.bottom;y++)for(let x=n.left;x<n.right;x++){
      const k=tileIndex(x,y), type=map.features[k];
      if(type!==1&&type!==2&&type!==3)continue;
      const px=x*TILE,py=y*TILE;
      if(type===2){
        const pit=pen.createLinearGradient(px,py,px+TILE,py);
        pit.addColorStop(0,tint+"52");pit.addColorStop(.18,"#130f1b");pit.addColorStop(.58,"#080710");pit.addColorStop(1,tint+"43");
        pen.fillStyle=pit;pen.fillRect(px,py,TILE,TILE);
        pen.fillStyle="#120d19";pen.fillRect(px+3,py+3,4,TILE-6);pen.fillRect(px+TILE-7,py+3,4,TILE-6);
        if((x+y)%2)ellipse(px+25,py+27,15,4,color+"24");
      }else{
        if(type===3){
          // Return the corners to the underlying landscape; the outer wall already follows this cut.

          const inward=Math.sign(n.tx-x),up=Math.sign(n.ty-y);
          if(!map.cells[k+inward]||!map.cells[k+up*MAZE_COLS])continue;
          paintBrazier(pen,px+26,py+22,color,true);
        }else{
          ellipse(px+31,py+43,32,12,"#10091194");
          paintBrazier(pen,px+26,py+20,color,n.form==="nave");
        }
      }
    }
  }
}
