// Saltmarsh Courier: an open-world delivery game on one dense island.
// Walk or ride everywhere, follow the quest chain across all six
// districts, talk to islanders, and ring the shrine bell to finish.
import { WORLD, DISTRICTS, ROADS, RIVER, BRIDGE, BUILDINGS, TREES, COINS,
         districtById, terrainAt } from './world-map.js';
import { QUESTS, questState, distanceMeters } from './quest-chain.js';
import { VEHICLES, nearestVehicle, driveVehicle } from './vehicle.js';
import { NPCS, nearestNpc } from './npc-dialog.js';
import { skyAt, weatherAt, clockLabel, drawRain } from './weather-cycle.js';
import { drawMinimap, drawFullMap, drawCompass, routePoints, star, roundRect }
  from './minimap-route.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const W = canvas.width, H = canvas.height;
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const player = { x:1130, y:1245, angle:-0.6, speed:0, stamina:86, coins:12,
                 walking:false, step:0 };
let riding = null;
let questIndex = 0, carrying = true, delivered = 0, rewardTotal = 0;
let minutes = 10*60 + 24, tick = 0, mapOpen = false;
let dialog = null, debrief = null, toast = '';
const keys = {};
let camNow={x:0,y:0};

function setupShot(){
  if(shot==='cover'){
    player.x=1020; player.y=1345; questIndex=0; carrying=true;
    VEHICLES[0].x=1150; VEHICLES[0].y=1395;
    NPCS[1].x=1280; NPCS[1].y=1300;
    NPCS[0].x=640; NPCS[0].y=1290; VEHICLES[0].angle=-0.5;
    dialog={name:'Tomas · baker', text:'Lantern oil for Keeper Bram? Coast road, courier!'};
  } else if(shot==='map'){
    player.x=1180; player.y=1180; questIndex=0; carrying=true; mapOpen=true;
  } else if(shot==='ride'){
    questIndex=0; carrying=true;
    riding=VEHICLES[0]; riding.x=1490; riding.y=1115; riding.angle=-0.42;
    NPCS[1].x=1240; NPCS[1].y=1290;
    NPCS[4].x=1760; NPCS[4].y=1120;
    riding.speed=300; riding.fuel=64;
    player.x=riding.x; player.y=riding.y; minutes=17*60+42;
    toast='Crossing the river bridge toward Lighthouse Hill';
  } else if(shot==='done'){
    questIndex=3; carrying=false; delivered=3; rewardTotal=120;
    player.x=2035; player.y=1590;
    NPCS[5].x=2210; NPCS[5].y=1575; minutes=18*60+36;
    VEHICLES[0].x=1925; VEHICLES[0].y=1645; VEHICLES[0].angle=0.7;
    debrief={ title:'DELIVERY COMPLETE!', item:'Crate of plums',
      to:'Conductor Ivo · Old Station', reward:45,
      next:'FINAL TASK: pick up the Brass bell at Old Station' };
    dialog={name:'Sister Pine · shrine keeper',
      text:'Three deliveries done. One bell left, courier.'};
  }
}
setupShot();

addEventListener('keydown', e=>{
  keys[e.key.toLowerCase()] = true;
  if(e.key.toLowerCase()==='m' || e.key==='Escape') mapOpen = e.key==='Escape' ? false : !mapOpen;
  if(e.key.toLowerCase()==='e') interact();
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
});
addEventListener('keyup', e=>{ keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('click', e=>{
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX-r.left)/r.width*W, my=(e.clientY-r.top)/r.height*H;
  if(mx>W-250 && my<210){ mapOpen=true; return; }
  interact();
});

function currentTarget(){
  const qs = questState(questIndex, carrying);
  return qs.done ? null : districtById(qs.targetId);
}

function interact(){
  if(riding){ riding.speed=0; player.x=riding.x+34; player.y=riding.y+26;
    toast=`Parked the ${riding.name.toLowerCase()}`; riding=null; return; }
  const v = nearestVehicle(player);
  if(v){ riding=v; toast=`Riding the ${v.name.toLowerCase()} — E to park`; return; }
  const qs = questState(questIndex, carrying);
  const target = currentTarget();
  if(target && Math.hypot(player.x-target.x, player.y-target.y)<150){
    if(!carrying){
      carrying=true; toast=`Picked up: ${qs.quest.item}`;
      dialog={name:`${qs.quest.giver}`, text:qs.quest.line};
    } else {
      delivered++; rewardTotal+=qs.quest.reward;
      debrief={ title:'DELIVERY COMPLETE!', item:qs.quest.item,
        to:`${qs.quest.receiver} · ${target.name}`, reward:qs.quest.reward,
        next: questIndex+1<QUESTS.length
          ? `NEXT: pick up ${QUESTS[questIndex+1].item} at ${districtById(QUESTS[questIndex+1].from).name}`
          : 'The shrine bell rings over Saltmarsh. You did it!' };
      questIndex++; carrying=false;
    }
    return;
  }
  const npc = nearestNpc(player);
  if(npc) dialog={ name:`${npc.name} · ${npc.role}`,
                   text:npc.lines[tick%npc.lines.length] };
}

function update(dt){
  tick++; minutes += dt*1.4;
  const input = {
    up: keys['w']||keys['arrowup'], down: keys['s']||keys['arrowdown'],
    left: keys['a']||keys['arrowleft'], right: keys['d']||keys['arrowright'],
  };
  if(riding){
    driveVehicle(riding, input, dt, terrainAt(riding.x,riding.y));
    player.x=riding.x; player.y=riding.y; player.angle=riding.angle;
    player.walking=Math.abs(riding.speed)>20;
  } else {
    let dx=(input.right?1:0)-(input.left?1:0);
    let dy=(input.down?1:0)-(input.up?1:0);
    const sprint=(keys['shift']) && player.stamina>2;
    const terrain=terrainAt(player.x,player.y);
    const base = terrain==='road'?265:terrain==='water'?95:190;
    const speed = base*(sprint?1.65:1);
    player.walking = !!(dx||dy);
    if(player.walking){
      const L=Math.hypot(dx,dy); dx/=L; dy/=L;
      player.angle=Math.atan2(dy,dx);
      player.x+=dx*speed*dt; player.y+=dy*speed*dt;
      player.step+=dt*(sprint?13:9);
      player.stamina=Math.max(0,player.stamina-(sprint?16*dt:-7*dt));
    } else player.stamina=Math.min(100,player.stamina+10*dt);
  }
  player.x=Math.max(90,Math.min(WORLD.w-90,player.x));
  player.y=Math.max(90,Math.min(WORLD.h-90,player.y));
  for(const c of COINS){
    if(!c.taken && Math.hypot(player.x-c.x,player.y-c.y)<42){
      c.taken=true; player.coins++; toast='+1 coin from the roadside';
    }
  }
  for(const n of NPCS){
    n.x += Math.sin(tick*0.008 + n.name.length)*0.22;
    n.y += Math.cos(tick*0.006 + n.name.length*2)*0.16;
  }
}

// ---------- world rendering ----------
function camera(){
  return { x: Math.max(0,Math.min(WORLD.w-W, player.x-W/2)),
           y: Math.max(0,Math.min(WORLD.h-H, player.y-H/2)) };
}

function drawWorld(cam){
  ctx.fillStyle='#2f9ec4'; ctx.fillRect(0,0,W,H);
  ctx.save(); ctx.translate(-cam.x,-cam.y);
  // sea sparkle
  ctx.fillStyle='rgba(255,255,255,0.35)';
  for(let i=0;i<70;i++) ctx.fillRect((i*211)%WORLD.w,(i*337)%WORLD.h,26,4);
  // island
  ctx.fillStyle='#f4e3b2';
  ctx.beginPath(); ctx.ellipse(WORLD.w/2,WORLD.h/2,1320,850,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#8fd07a';
  ctx.beginPath(); ctx.ellipse(WORLD.w/2,WORLD.h/2,1240,780,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#7cc468';
  for(let i=0;i<26;i++){
    ctx.beginPath();
    ctx.ellipse(320+(i*173)%2160,300+(i*251)%1300,150,80,i,0,Math.PI*2); ctx.fill();
  }
  // orchard rows near farm
  ctx.fillStyle='#5da544';
  for(let r=0;r<4;r++) for(let c=0;c<7;c++){
    ctx.beginPath(); ctx.arc(560+c*58,330+r*52,20,0,Math.PI*2); ctx.fill();
  }
  // river + bridge
  ctx.fillStyle='#57b8d8'; ctx.fillRect(RIVER.x,90,RIVER.w,WORLD.h-180);
  ctx.fillStyle='#b07a45'; ctx.fillRect(BRIDGE.x,BRIDGE.y,BRIDGE.w,BRIDGE.h);
  ctx.strokeStyle='#7a4f24'; ctx.lineWidth=5;
  for(let i=0;i<6;i++){ ctx.beginPath();
    ctx.moveTo(BRIDGE.x+i*44,BRIDGE.y); ctx.lineTo(BRIDGE.x+i*44,BRIDGE.y+BRIDGE.h); ctx.stroke(); }
    // roads
  ctx.strokeStyle='#f7ead0'; ctx.lineWidth=58; ctx.lineCap='round'; ctx.lineJoin='round';
  for(const road of ROADS){ ctx.beginPath();
    road.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.stroke(); }
  ctx.strokeStyle='#d9c49a'; ctx.lineWidth=4; ctx.setLineDash([22,20]);
  for(const road of ROADS){ ctx.beginPath();
    road.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.stroke(); }
  ctx.setLineDash([]);
  // harbor pier + boats decor
  ctx.fillStyle='#8a5a33'; ctx.fillRect(250,1500,300,34);
  // coins
  for(const c of COINS){ if(c.taken) continue;
    ctx.fillStyle='#ffd23f'; ctx.beginPath(); ctx.arc(c.x,c.y,11,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#b8860b'; ctx.lineWidth=3; ctx.stroke();
    ctx.fillStyle='#8a5a00'; ctx.font='bold 13px system-ui'; ctx.textAlign='center';
    ctx.fillText('$',c.x,c.y+5);
  }
  // Y-sorted props: buildings, trees, npcs, vehicles, player
  const drawables=[];
  for(const b of BUILDINGS) drawables.push({y:b.y, fn:()=>drawBuilding(b)});
  for(const t of TREES) drawables.push({y:t.y, fn:()=>drawTree(t)});
  for(const n of NPCS) drawables.push({y:n.y, fn:()=>drawPerson(n.x,n.y,n.color,n.name,0)});
  for(const v of VEHICLES) if(v!==riding) drawables.push({y:v.y, fn:()=>drawVehicle(v)});
  drawables.push({y:player.y+2, fn:drawPlayer});
  drawables.sort((a,b)=>a.y-b.y).forEach(d=>d.fn());
  drawLandmarks(cam);
  drawQuestMarker();
  ctx.restore();
}

function label(x,y,text,color,size=19){
  ctx.font=`bold ${size}px system-ui`; ctx.textAlign='center';
  const tw=ctx.measureText(text).width+22;
  ctx.fillStyle='rgba(8,38,52,0.92)';
  roundRect(ctx,x-tw/2,y-size-8,tw,size+16,10); ctx.fill();
  ctx.fillStyle=color; ctx.fillRect(x-tw/2,y+6,tw,5);
  ctx.fillStyle='#fff'; ctx.fillText(text,x,y+2);
}

function drawLandmarks(cam){
  for(const d of DISTRICTS){
    if(d.x<cam.x+110||d.x>cam.x+W-110||d.y<cam.y+150) continue;
    label(d.x, d.y-118, d.name, d.color, 21);
    ctx.fillStyle=d.color;
    ctx.beginPath(); ctx.arc(d.x,d.y-86,15,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=3; ctx.stroke();
    ctx.fillStyle='#fff'; ctx.font='bold 16px system-ui'; ctx.textAlign='center';
    ctx.fillText(d.icon==='tower'?'!':d.icon==='anchor'?'⚓':'★', d.x, d.y-80);
  }
  // lighthouse tower
  const lh=districtById('lighthouse');
  ctx.fillStyle='#fff'; ctx.fillRect(lh.x-26,lh.y-150,52,150);
  ctx.fillStyle='#e4572e';
  ctx.fillRect(lh.x-26,lh.y-118,52,26); ctx.fillRect(lh.x-26,lh.y-64,52,26);
  ctx.fillStyle='#ffd23f'; ctx.beginPath(); ctx.arc(lh.x,lh.y-162,20,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle='#8a5a00'; ctx.lineWidth=3; ctx.stroke();
  // shrine gate
  const sh=districtById('shrine');
  ctx.fillStyle='#c0392b';
  ctx.fillRect(sh.x-70,sh.y-40,16,110); ctx.fillRect(sh.x+54,sh.y-40,16,110);
  ctx.fillRect(sh.x-92,sh.y-72,184,20); ctx.fillRect(sh.x-70,sh.y-28,140,13);
  // station platform + train
  const st=districtById('station');
  ctx.fillStyle='#5b4a8a'; roundRect(ctx,st.x-130,st.y+42,260,54,14); ctx.fill();
  ctx.fillStyle='#ffd23f';
  for(let i=0;i<5;i++) ctx.fillRect(st.x-112+i*48,st.y+56,32,24);
  ctx.fillStyle='#2c2340';
  for(let i=0;i<4;i++){ ctx.beginPath(); ctx.arc(st.x-92+i*62,st.y+102,14,0,Math.PI*2); ctx.fill(); }
}

function drawBuilding(b){
  ctx.fillStyle='rgba(0,0,0,0.16)';
  ctx.beginPath(); ctx.ellipse(b.x,b.y+34,b.w*0.62,16,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle=b.wall; ctx.fillRect(b.x-b.w/2,b.y-b.h/2,b.w,b.h+26);
  ctx.fillStyle=b.roof;
  ctx.beginPath();
  ctx.moveTo(b.x-b.w/2-10,b.y-b.h/2); ctx.lineTo(b.x,b.y-b.h/2-34);
  ctx.lineTo(b.x+b.w/2+10,b.y-b.h/2); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#7a4f24'; ctx.fillRect(b.x-11,b.y+b.h/2-22,22,48);
  ctx.fillStyle='#9fd8ef';
  for(let f=0;f<b.floors;f++){ ctx.fillRect(b.x-b.w/2+10,b.y-b.h/2+12+f*26,18,16);
    ctx.fillRect(b.x+b.w/2-28,b.y-b.h/2+12+f*26,18,16); }
}

function drawTree(t){
  ctx.fillStyle='rgba(0,0,0,0.14)';
  ctx.beginPath(); ctx.ellipse(t.x,t.y+16,26*t.s,9*t.s,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#7a4f24'; ctx.fillRect(t.x-5*t.s,t.y-8*t.s,10*t.s,26*t.s);
  if(t.pine){
    ctx.fillStyle='#1e6b34';
    for(let i=0;i<3;i++){ ctx.beginPath();
      ctx.moveTo(t.x-30*t.s+i*6*t.s,t.y-i*24*t.s);
      ctx.lineTo(t.x,t.y-52*t.s-i*24*t.s);
      ctx.lineTo(t.x+30*t.s-i*6*t.s,t.y-i*24*t.s); ctx.closePath(); ctx.fill(); }
  } else {
    ctx.fillStyle='#3e9b4f';
    ctx.beginPath(); ctx.arc(t.x,t.y-34*t.s,30*t.s,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#57b368';
    ctx.beginPath(); ctx.arc(t.x-16*t.s,t.y-48*t.s,19*t.s,0,Math.PI*2); ctx.fill();
  }
}

function drawPerson(x,y,color,name,step){
  const bob=Math.abs(Math.sin(step))*4;
  ctx.fillStyle='rgba(0,0,0,0.20)';
  ctx.beginPath(); ctx.ellipse(x,y+34,24,8,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#26324a';
  ctx.fillRect(x-15,y+8-bob,12,27); ctx.fillRect(x+4,y+8+bob-4,12,27);
  ctx.fillStyle=color; roundRect(ctx,x-21,y-30-bob,42,44,13); ctx.fill();
  ctx.fillStyle='#f2c79b';
  ctx.beginPath(); ctx.arc(x,y-48-bob,19,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='#26324a';
  ctx.beginPath(); ctx.arc(x,y-56-bob,19,Math.PI,Math.PI*2); ctx.fill();
  ctx.fillRect(x-19,y-58-bob,38,7);
  if(name && x>camNow.x+80 && x<camNow.x+W-80 && y>camNow.y+110) label(x,y-84-bob,name,color,15);
}

function drawVehicle(v){
  ctx.save(); ctx.translate(v.x,v.y); ctx.rotate(v.angle);
  ctx.fillStyle='rgba(0,0,0,0.20)';
  ctx.beginPath(); ctx.ellipse(0,20,v.water?62:48,14,0,0,Math.PI*2); ctx.fill();
  if(v.water){
    ctx.fillStyle=v.color;
    ctx.beginPath(); ctx.moveTo(-58,-22); ctx.lineTo(66,0); ctx.lineTo(-58,22);
    ctx.lineTo(-42,0); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#fff'; ctx.fillRect(-26,-15,44,30);
    ctx.fillStyle='#e4572e'; ctx.fillRect(-26,-15,44,9);
  } else {
    ctx.fillStyle='#1c2433';
    ctx.beginPath(); ctx.arc(-30,16,15,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(34,16,15,0,Math.PI*2); ctx.fill();
    ctx.fillStyle=v.color; roundRect(ctx,-44,-18,88,30,15); ctx.fill();
    ctx.fillStyle='#ffd23f'; ctx.beginPath(); ctx.arc(44,-4,8,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#26324a'; ctx.lineWidth=6;
    ctx.beginPath(); ctx.moveTo(28,-14); ctx.lineTo(40,-34); ctx.stroke();
    ctx.fillStyle='#26324a'; ctx.fillRect(-24,-26,38,12);
  }
  ctx.restore();
  if(v!==riding && v.x>camNow.x+90 && v.x<camNow.x+W-90)
    label(v.x,v.y-58,`${v.name} · E RIDE`,v.color,15);
}

function drawPlayer(){
  if(riding){
    drawVehicle(riding);
    drawPerson(player.x,player.y-26,'#e4572e','YOU · COURIER',player.step);
    if(carrying) drawParcel(player.x+30,player.y-44);
    return;
  }
  drawPerson(player.x,player.y,'#e4572e','YOU · COURIER',player.walking?player.step:0);
  if(carrying) drawParcel(player.x+30,player.y-30);
}

function drawParcel(x,y){
  ctx.fillStyle='#c98d4b'; ctx.fillRect(x-16,y-14,32,28);
  ctx.strokeStyle='#7a4f24'; ctx.lineWidth=3; ctx.strokeRect(x-16,y-14,32,28);
  ctx.beginPath(); ctx.moveTo(x,y-14); ctx.lineTo(x,y+14);
  ctx.moveTo(x-16,y); ctx.lineTo(x+16,y); ctx.stroke();
}

function drawQuestMarker(){
  const target=currentTarget(); if(!target) return;
  const bounce=Math.sin(tick*0.09)*8;
  ctx.fillStyle='#ffd23f'; star(ctx,target.x,target.y-176+bounce,27);
  label(target.x,target.y-196+bounce,
    carrying?'DELIVER HERE':'PICK UP HERE','#ffd23f',18);
  // dotted guide from player toward target
  ctx.strokeStyle='rgba(255,210,63,0.85)'; ctx.lineWidth=5; ctx.setLineDash([4,18]);
  ctx.lineCap='round'; ctx.beginPath();
  ctx.moveTo(player.x,player.y-10); ctx.lineTo(target.x,target.y-40); ctx.stroke();
  ctx.setLineDash([]);
}

// ---------- HUD: quest, compass, minimap route, stamina, fuel ----------

function bar(x,y,w,value,color,text){
  ctx.fillStyle='rgba(8,38,52,0.88)'; roundRect(ctx,x,y,w,26,9); ctx.fill();
  ctx.fillStyle=color; roundRect(ctx,x+3,y+3,(w-6)*Math.max(0,Math.min(1,value)),20,7); ctx.fill();
  ctx.fillStyle='#fff'; ctx.font='bold 15px system-ui'; ctx.textAlign='left';
  ctx.fillText(text,x+10,y+18);
}

function drawHud(){
  const qs=questState(questIndex,carrying);
  const target=currentTarget();
  // title chip
  ctx.fillStyle='rgba(8,38,52,0.92)'; roundRect(ctx,16,14,330,58,14); ctx.fill();
  ctx.fillStyle='#ffd23f'; ctx.font='bold 27px system-ui'; ctx.textAlign='left';
  ctx.fillText('SALTMARSH COURIER',32,44);
  ctx.fillStyle='#cfe8f2'; ctx.font='bold 15px system-ui';
  ctx.fillText('OPEN WORLD · 6 DISTRICTS · 4 DELIVERIES',32,64);
  drawCompass(ctx,W/2,14,player.angle+Math.PI/2);
  // quest panel
  ctx.fillStyle='rgba(8,38,52,0.92)'; roundRect(ctx,16,84,392,132,14); ctx.fill();
  ctx.fillStyle='#ffd23f'; ctx.font='bold 17px system-ui';
  ctx.fillText(`TASK ${Math.min(questIndex+1,4)}/4 · DONE ${delivered}/4 · $${rewardTotal}`,32,112);
  ctx.fillStyle='#fff'; ctx.font='bold 23px system-ui';
  ctx.fillText(qs.done?'ALL DELIVERIES COMPLETE':qs.label,32,142);
  if(!qs.done){
    ctx.font='bold 18px system-ui'; ctx.fillStyle='#cfe8f2';
    ctx.fillText(`→ ${target.name} · ${distanceMeters(player,target)} m · reward $${qs.quest.reward}`,32,170);
    ctx.font='15px system-ui';
    ctx.fillText(carrying?`From ${qs.quest.giver} to ${qs.quest.receiver}`
                         :`Ask ${qs.quest.giver} for the parcel`,32,196);
  }
  // status bars
  bar(16,H-104,250,player.stamina/100,'#57b368',`STAMINA ${Math.round(player.stamina)}`);
  const fuel=riding?riding.fuel:VEHICLES[0].fuel;
  bar(16,H-68,250,fuel/100,'#f2b705',`FUEL ${Math.round(fuel)}%`);
  ctx.fillStyle='rgba(8,38,52,0.92)'; roundRect(ctx,16,H-34,540,26,9); ctx.fill();
  ctx.fillStyle='#fff'; ctx.font='bold 15px system-ui';
  const speed=riding?Math.round(Math.abs(riding.speed)*0.18):player.walking?9:0;
  ctx.fillText(`WASD walk · SHIFT sprint · E ride/talk · M map · ${speed} km/h · coins ${player.coins}`,28,H-16);
  // clock/weather
  const sky=skyAt(minutes), wx=weatherAt(minutes);
  ctx.fillStyle='rgba(8,38,52,0.92)'; roundRect(ctx,W-250,H-62,234,48,12); ctx.fill();
  ctx.fillStyle='#ffd23f'; ctx.font='bold 20px system-ui'; ctx.textAlign='center';
  ctx.fillText(`${clockLabel(minutes)} ${sky.name} · ${wx}`,W-133,H-32);
  // minimap + route
  const route=qs.done?null:routePoints(carrying?qs.quest.from:qs.quest.to,qs.targetId);
  drawMinimap(ctx,W-246,86,230,156,player,route,target);
  if(toast){
    ctx.font='bold 18px system-ui';
    const tw=ctx.measureText(toast).width+36;
    ctx.fillStyle='rgba(8,38,52,0.92)';
    roundRect(ctx,W/2-tw/2,H-118,tw,36,12); ctx.fill();
    ctx.fillStyle='#ffd23f'; ctx.textAlign='center'; ctx.fillText(toast,W/2,H-94);
  }
  if(dialog){
    ctx.fillStyle='rgba(255,251,238,0.97)';
    roundRect(ctx,W/2-330,H-208,660,74,16); ctx.fill();
    ctx.strokeStyle='#e4572e'; ctx.lineWidth=4; ctx.stroke();
    ctx.fillStyle='#e4572e'; ctx.font='bold 18px system-ui'; ctx.textAlign='left';
    ctx.fillText(dialog.name,W/2-306,H-180);
    ctx.fillStyle='#26324a'; ctx.font='19px system-ui';
    ctx.fillText(`“${dialog.text}”`,W/2-306,H-150);
  }
  if(debrief){
    ctx.fillStyle='rgba(8,38,52,0.95)';
    roundRect(ctx,430,84,580,150,20); ctx.fill();
    ctx.strokeStyle='#ffd23f'; ctx.lineWidth=5; ctx.stroke();
    ctx.textAlign='center';
    ctx.fillStyle='#ffd23f'; ctx.font='bold 36px system-ui';
    ctx.fillText(debrief.title,720,130);
    ctx.fillStyle='#fff'; ctx.font='bold 22px system-ui';
    ctx.fillText(`${debrief.item} → ${debrief.to}`,720,164);
    ctx.fillStyle='#57b368'; ctx.font='bold 27px system-ui';
    ctx.fillText(`REWARD +$${debrief.reward} · TASKS ${delivered}/4`,720,198);
    ctx.fillStyle='#cfe8f2'; ctx.font='bold 17px system-ui';
    ctx.fillText(debrief.next,720,224);
  }
  if(mapOpen){
    const qs2=questState(questIndex,carrying);
    drawFullMap(ctx,W,H,player,route,target,
      qs2.done?'ALL DELIVERIES COMPLETE':`${qs2.label} → ${target.name} · ${distanceMeters(player,target)} m`);
  }
}

let last=performance.now();
function frame(now){
  const dt=Math.min(0.05,(now-last)/1000); last=now;
  if(!shot) update(dt); else { tick++; }
  const cam=camera(); camNow=cam;
  drawWorld(cam);
  const sky=skyAt(minutes);
  ctx.fillStyle=sky.tint; ctx.fillRect(0,0,W,H);
  if(weatherAt(minutes)==='RAIN') drawRain(ctx,W,H,tick);
  drawHud();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
