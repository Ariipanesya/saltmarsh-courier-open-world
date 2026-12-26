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
    questIndex=0; carrying=true;
    riding=VEHICLES[0]; riding.x=1240; riding.y=1520; riding.angle=-0.42;
    riding.speed=210; riding.fuel=82;
    player.x=riding.x; player.y=riding.y; player.angle=riding.angle;
    NPCS[1].x=1420; NPCS[1].y=1370;
    NPCS[0].x=860; NPCS[0].y=1620;
    toast='Riding the scooter — coast road to Lighthouse Hill';
    dialog={name:'Tomas · baker', text:'Lantern oil for Keeper Bram? Coast road, courier!'};
  } else if(shot==='map'){
    player.x=1180; player.y=1180; questIndex=0; carrying=true; mapOpen=true;
  } else if(shot==='ride'){
    questIndex=0; carrying=true;
    riding=VEHICLES[0]; riding.x=1660; riding.y=1045; riding.angle=-0.42;
    NPCS[1].x=1240; NPCS[1].y=1290;
    NPCS[4].x=1830; NPCS[4].y=1160;
    riding.speed=300; riding.fuel=64;
    player.x=riding.x; player.y=riding.y; player.angle=riding.angle; minutes=17*60+42;
    toast='Crossing the river bridge toward Lighthouse Hill';
  } else if(shot==='done'){
    questIndex=3; carrying=false; delivered=3; rewardTotal=120;
    player.x=2035; player.y=1590;
    NPCS[5].x=2145; NPCS[5].y=1605; minutes=18*60+36;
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
  const sea=ctx.createLinearGradient(0,0,0,H);
  sea.addColorStop(0,'#35a8cf'); sea.addColorStop(1,'#1f7fa8');
  ctx.fillStyle=sea; ctx.fillRect(0,0,W,H);
  ctx.save(); ctx.translate(-cam.x,-cam.y);
  // sea sparkle
  ctx.strokeStyle='rgba(255,255,255,0.4)'; ctx.lineWidth=3; ctx.lineCap='round';
  for(let i=0;i<130;i++){ const wx=(i*211)%WORLD.w, wy=(i*337)%WORLD.h;
    ctx.beginPath(); ctx.arc(wx,wy,16,Math.PI*1.15,Math.PI*1.85); ctx.stroke(); }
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
  drawGroundDetail();
  // river + bridge
  ctx.fillStyle='#57b8d8'; ctx.fillRect(RIVER.x,90,RIVER.w,WORLD.h-180);
  ctx.fillStyle='#b07a45'; ctx.fillRect(BRIDGE.x,BRIDGE.y,BRIDGE.w,BRIDGE.h);
  ctx.strokeStyle='#7a4f24'; ctx.lineWidth=5;
  for(let i=0;i<6;i++){ ctx.beginPath();
    ctx.moveTo(BRIDGE.x+i*44,BRIDGE.y); ctx.lineTo(BRIDGE.x+i*44,BRIDGE.y+BRIDGE.h); ctx.stroke(); }
    // roads
  ctx.strokeStyle='#c9ad76'; ctx.lineWidth=66; ctx.lineCap='round'; ctx.lineJoin='round';
  for(const road of ROADS){ ctx.beginPath();
    road.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.stroke(); }
  ctx.strokeStyle='#f7ead0'; ctx.lineWidth=58; ctx.lineCap='round'; ctx.lineJoin='round';
  for(const road of ROADS){ ctx.beginPath();
    road.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.stroke(); }
  ctx.strokeStyle='#d9c49a'; ctx.lineWidth=4; ctx.setLineDash([22,20]);
  for(const road of ROADS){ ctx.beginPath();
    road.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.stroke(); }
  ctx.setLineDash([]);
  // harbor pier + boats decor
  ctx.fillStyle='#8a5a33'; ctx.fillRect(250,1500,300,34);
  drawBoats();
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
  for(const pr of PROPS) drawables.push({y:pr.y, fn:()=>drawProp(pr)});
  drawables.push({y:player.y+2, fn:drawPlayer});
  drawables.sort((a,b)=>a.y-b.y).forEach(d=>d.fn());
  drawLandmarks(cam);
  drawQuestMarker();
  drawSkyLife(cam);
  // Nameplates last: torii, train, trees and roofs never cover a label.
  for(const q of labelQueue) label(q.x,q.y,q.text,q.color,q.size);
  labelQueue.length=0;
  ctx.restore();
}

// ---------- living world: seeded props, townsfolk, boats, sky life ----------
function mulberry(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0;
  let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t;
  return ((t^t>>>14)>>>0)/4294967296; }; }
const rng=mulberry(20261224);
function onIsland(x,y,m=0.94){ const dx=(x-1400)/1240, dy=(y-950)/780;
  return dx*dx+dy*dy<m; }
function distToRoads(x,y){ let best=1e9;
  for(const road of ROADS) for(let i=0;i<road.length-1;i++){
    const [ax,ay]=road[i],[bx,by]=road[i+1];
    const dx=bx-ax, dy=by-ay, L2=dx*dx+dy*dy||1;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/L2));
    best=Math.min(best,Math.hypot(x-(ax+dx*t),y-(ay+dy*t))); }
  return best; }
function scatter(n,minRoad){ const out=[]; let guard=0;
  while(out.length<n && guard++<n*60){
    const x=200+rng()*2400, y=180+rng()*1540;
    if(!onIsland(x,y)) continue;
    if(x>1500&&x<1810) continue;
    if(distToRoads(x,y)<minRoad) continue;
    out.push({x,y,r:rng()}); }
  return out; }
const TUFTS=scatter(340,40), FLOWERS=scatter(130,44), BUSHES=scatter(90,52),
      ROCKS=scatter(46,46), DIRT=scatter(60,44);
const PROPS=[];
for(const b of BUSHES) PROPS.push({kind:'bush',x:b.x,y:b.y,r:b.r});
for(const b of ROCKS) PROPS.push({kind:'rock',x:b.x,y:b.y,r:b.r});
for(const b of scatter(26,70)) PROPS.push({kind:'hay',x:b.x,y:b.y,r:b.r});
for(const b of BUILDINGS) if(rng()<0.55)
  PROPS.push({kind:rng()<0.5?'crates':'barrels',
    x:b.x+(rng()<0.5?-1:1)*(b.w/2+24), y:b.y+b.h/2+16, r:rng()});
const stallColors=['#e4572e','#0e7c86','#f2b705','#c0392b','#5b4a8a','#2a9d8f'];
DISTRICTS.forEach((d,di)=>{
  for(let i=0;i<5;i++){ const a=(i/5)*Math.PI*2+di*0.7+0.5;
    const x=d.x+Math.cos(a)*(165+rng()*70), y=d.y+Math.sin(a)*(125+rng()*55);
    if(x>1500&&x<1810||!onIsland(x,y,0.88)) continue;
    if(distToRoads(x,y)<58) continue;
    PROPS.push({kind:'stall',x,y,r:rng(),color:stallColors[(di+i)%6]}); }
  for(let i=0;i<7;i++){ const a=rng()*Math.PI*2;
    const x=d.x+Math.cos(a)*(90+rng()*190), y=d.y+Math.sin(a)*(70+rng()*140);
    if(x>1500&&x<1810||!onIsland(x,y,0.90)||distToRoads(x,y)<42) continue;
    PROPS.push({kind:'folk',x,y,r:rng(),color:stallColors[(di*2+i)%6]}); }
});
for(const b of scatter(14,64)) PROPS.push({kind:'cart',x:b.x,y:b.y,r:b.r});
const LAMPS=[];
for(const road of ROADS) for(let i=0;i<road.length-1;i++){
  const [ax,ay]=road[i],[bx,by]=road[i+1];
  const L=Math.hypot(bx-ax,by-ay), steps=Math.floor(L/210);
  for(let k=1;k<=steps;k++){ const t=k/(steps+1);
    const px=-(by-ay)/L, py=(bx-ax)/L, side=k%2?1:-1;
    LAMPS.push({x:ax+(bx-ax)*t+px*46*side, y:ay+(by-ay)*t+py*46*side}); } }
const FIELDS=[{x:760,y:560,w:330,h:170,a:0.12,c:'#e9c46a'},
  {x:980,y:1560,w:360,h:180,a:-0.08,c:'#d9a441'},
  {x:2050,y:760,w:330,h:180,a:0.2,c:'#a7c957'},
  {x:620,y:1080,w:300,h:160,a:-0.15,c:'#e9c46a'},
  {x:2180,y:1260,w:320,h:170,a:0.1,c:'#d9a441'},
  {x:1500,y:330,w:320,h:160,a:0.05,c:'#a7c957'}];
function drawGroundDetail(){
  for(const f of FIELDS){ ctx.save(); ctx.translate(f.x,f.y); ctx.rotate(f.a);
    ctx.fillStyle=f.c; ctx.globalAlpha=0.42;
    roundRect(ctx,-f.w/2,-f.h/2,f.w,f.h,18); ctx.fill(); ctx.globalAlpha=1;
    ctx.strokeStyle='rgba(120,80,20,0.35)'; ctx.lineWidth=4;
    for(let x=-f.w/2+18;x<f.w/2;x+=34){ ctx.beginPath();
      ctx.moveTo(x,-f.h/2+10); ctx.lineTo(x,f.h/2-10); ctx.stroke(); }
    ctx.restore(); }
  for(const d of [districtById('lighthouse'),districtById('shrine')]){
    ctx.strokeStyle='rgba(60,110,50,0.35)'; ctx.lineWidth=5;
    for(let i=1;i<=3;i++){ ctx.beginPath();
      ctx.ellipse(d.x,d.y,i*95,i*62,0,0,Math.PI*2); ctx.stroke(); } }
  ctx.fillStyle='rgba(160,120,70,0.35)';
  for(const d of DIRT){ ctx.beginPath();
    ctx.ellipse(d.x,d.y,34+d.r*40,16+d.r*18,d.r*3,0,Math.PI*2); ctx.fill(); }
  ctx.strokeStyle='#4e944f'; ctx.lineWidth=3; ctx.lineCap='round';
  for(const t of TUFTS){ for(let i=-1;i<=1;i++){ ctx.beginPath();
    ctx.moveTo(t.x+i*6,t.y); ctx.lineTo(t.x+i*9,t.y-13-t.r*8); ctx.stroke(); } }
  const fc=['#ff6b9d','#ffd23f','#ffffff','#c77dff'];
  for(const f of FLOWERS){ ctx.fillStyle=fc[Math.floor(f.r*4)];
    for(let i=0;i<4;i++){ ctx.beginPath();
      ctx.arc(f.x+Math.cos(i*1.7+f.r*6)*9,f.y+Math.sin(i*1.7)*7,4,0,Math.PI*2); ctx.fill(); } }
  for(const l of LAMPS){
    ctx.fillStyle='rgba(0,0,0,0.15)'; ctx.beginPath();
    ctx.ellipse(l.x,l.y+4,12,5,0,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#26324a'; ctx.lineWidth=5; ctx.beginPath();
    ctx.moveTo(l.x,l.y); ctx.lineTo(l.x,l.y-42); ctx.stroke();
    ctx.fillStyle='#ffd23f'; ctx.beginPath(); ctx.arc(l.x,l.y-48,8,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#8a5a00'; ctx.lineWidth=2; ctx.stroke(); }
}
function drawProp(pr){
  ctx.fillStyle='rgba(0,0,0,0.16)'; ctx.beginPath();
  ctx.ellipse(pr.x,pr.y+12,30,9,0,0,Math.PI*2); ctx.fill();
  if(pr.kind==='bush'){
    ctx.fillStyle='#2f7d3c';
    for(let i=0;i<3;i++){ ctx.beginPath();
      ctx.arc(pr.x+(i-1)*17,pr.y-12-Math.abs(i-1)*-6,19,0,Math.PI*2); ctx.fill(); }
    ctx.fillStyle='#57b368'; ctx.beginPath(); ctx.arc(pr.x-8,pr.y-22,13,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#ff6b9d';
    for(let i=0;i<4;i++){ ctx.beginPath();
      ctx.arc(pr.x+Math.cos(i*2.1+pr.r*5)*20,pr.y-14+Math.sin(i*2.1)*9,4,0,Math.PI*2); ctx.fill(); }
  } else if(pr.kind==='rock'){
    ctx.fillStyle='#8d99ae'; ctx.beginPath();
    ctx.moveTo(pr.x-24,pr.y+10); ctx.lineTo(pr.x-10,pr.y-18); ctx.lineTo(pr.x+12,pr.y-22);
    ctx.lineTo(pr.x+26,pr.y+8); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#b8c4d4'; ctx.beginPath();
    ctx.moveTo(pr.x-10,pr.y-18); ctx.lineTo(pr.x+12,pr.y-22); ctx.lineTo(pr.x+4,pr.y-4);
    ctx.closePath(); ctx.fill();
  } else if(pr.kind==='hay'){
    ctx.fillStyle='#e9c46a'; ctx.beginPath(); ctx.arc(pr.x,pr.y-14,24,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#b8860b'; ctx.lineWidth=4;
    for(const rr of [16,9]){ ctx.beginPath(); ctx.arc(pr.x,pr.y-14,rr,0,Math.PI*2); ctx.stroke(); }
  } else if(pr.kind==='crates'||pr.kind==='barrels'){
    if(pr.kind==='crates'){ for(let i=0;i<3;i++){
      ctx.fillStyle='#c98d4b'; const cx=pr.x+(i%2)*30-15, cy=pr.y-Math.floor(i/2)*28;
      ctx.fillRect(cx-15,cy-26,30,28); ctx.strokeStyle='#7a4f24'; ctx.lineWidth=3;
      ctx.strokeRect(cx-15,cy-26,30,28); } }
    else for(let i=0;i<3;i++){ const cx=pr.x+(i-1)*26;
      ctx.fillStyle='#8a5a33'; roundRect(ctx,cx-12,pr.y-34,24,36,8); ctx.fill();
      ctx.strokeStyle='#5d3a1a'; ctx.lineWidth=3;
      ctx.beginPath(); ctx.moveTo(cx-12,pr.y-22); ctx.lineTo(cx+12,pr.y-22);
      ctx.moveTo(cx-12,pr.y-10); ctx.lineTo(cx+12,pr.y-10); ctx.stroke(); }
  } else if(pr.kind==='stall'){
    ctx.fillStyle='#7a4f24'; ctx.fillRect(pr.x-40,pr.y-6,80,16);
    ctx.fillRect(pr.x-40,pr.y-52,7,48); ctx.fillRect(pr.x+33,pr.y-52,7,48);
    for(let i=0;i<8;i++){ ctx.fillStyle=i%2?pr.color:'#fff8e1';
      ctx.beginPath(); const sx=pr.x-48+i*12;
      ctx.moveTo(sx,pr.y-50); ctx.lineTo(sx+6,pr.y-72); ctx.lineTo(sx+12,pr.y-50);
      ctx.closePath(); ctx.fill(); }
    const gc=['#ff6b35','#ffd23f','#57b368','#c77dff'];
    for(let i=0;i<6;i++){ ctx.fillStyle=gc[i%4]; ctx.beginPath();
      ctx.arc(pr.x-30+i*12,pr.y-14,7,0,Math.PI*2); ctx.fill(); }
  } else if(pr.kind==='cart'){
    ctx.save(); ctx.translate(pr.x,pr.y); ctx.rotate(pr.r*0.9-0.45);
    ctx.fillStyle='#8a5a33'; ctx.fillRect(-36,-24,72,34);
    ctx.fillStyle='#c98d4b'; ctx.fillRect(-28,-44,26,24); ctx.fillRect(2,-40,24,20);
    ctx.strokeStyle='#7a4f24'; ctx.lineWidth=3; ctx.strokeRect(-28,-44,26,24);
    ctx.fillStyle='#26324a';
    for(const wx of [-24,24]){ ctx.beginPath(); ctx.arc(wx,14,12,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#ffd23f'; ctx.beginPath(); ctx.arc(wx,14,4,0,Math.PI*2); ctx.fill();
      ctx.fillStyle='#26324a'; }
    ctx.restore();
  } else if(pr.kind==='folk'){
    const bob=Math.abs(Math.sin(tick*0.07+pr.r*20))*3;
    ctx.fillStyle='#26324a'; ctx.fillRect(pr.x-10,pr.y+4-bob,8,20);
    ctx.fillRect(pr.x+3,pr.y+4+bob-3,8,20);
    ctx.fillStyle=pr.color; roundRect(ctx,pr.x-15,pr.y-24-bob,30,32,10); ctx.fill();
    ctx.fillStyle='#f2c79b'; ctx.beginPath(); ctx.arc(pr.x,pr.y-36-bob,14,0,Math.PI*2); ctx.fill();
    ctx.fillStyle=pr.color; ctx.beginPath();
    ctx.arc(pr.x,pr.y-41-bob,14,Math.PI,Math.PI*2); ctx.fill();
    ctx.fillRect(pr.x-15,pr.y-43-bob,30,5);
    if(pr.r>0.55){ ctx.fillStyle='#c98d4b'; ctx.fillRect(pr.x+13,pr.y-20-bob,18,16);
      ctx.strokeStyle='#7a4f24'; ctx.lineWidth=2; ctx.strokeRect(pr.x+13,pr.y-20-bob,18,16); }
  }
}
const BOATS=[{x:1655,y:560,a:0.4,c:'#e4572e'},{x:1640,y:1860,a:-0.3,c:'#0e7c86'},
  {x:320,y:760,a:0.2,c:'#f2b705'},{x:2560,y:980,a:-0.5,c:'#c0392b'},
  {x:900,y:250,a:0.1,c:'#5b4a8a'},{x:2100,y:1680,a:0.6,c:'#2a9d8f'},
  {x:1665,y:300,a:0.15,c:'#e4572e'},{x:480,y:1660,a:-0.2,c:'#0e7c86'}];
function drawBoats(){
  for(const b of BOATS){ ctx.save(); ctx.translate(b.x,b.y); ctx.rotate(b.a);
    ctx.strokeStyle='rgba(255,255,255,0.65)'; ctx.lineWidth=4; ctx.lineCap='round';
    ctx.beginPath(); ctx.moveTo(-70,14); ctx.lineTo(-34,6);
    ctx.moveTo(-76,-12); ctx.lineTo(-36,-5); ctx.stroke();
    ctx.fillStyle=b.c; ctx.beginPath();
    ctx.moveTo(-46,-16); ctx.lineTo(56,0); ctx.lineTo(-46,16); ctx.lineTo(-32,0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#7a4f24'; ctx.lineWidth=5; ctx.beginPath();
    ctx.moveTo(0,0); ctx.lineTo(0,-62); ctx.stroke();
    ctx.fillStyle='#fff8e1'; ctx.beginPath();
    ctx.moveTo(3,-60); ctx.lineTo(3,-8); ctx.lineTo(38,-8); ctx.closePath(); ctx.fill();
    ctx.fillStyle=b.c; ctx.beginPath();
    ctx.moveTo(-3,-54); ctx.lineTo(-3,-10); ctx.lineTo(-30,-10); ctx.closePath(); ctx.fill();
    ctx.restore(); }
  for(let i=0;i<10;i++){ const bx=1632+(i%2)*76, by=210+i*165;
    ctx.fillStyle=i%2?'#e4572e':'#ffd23f'; ctx.beginPath();
    ctx.arc(bx,by,10,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=3; ctx.stroke(); }
}
function drawSkyLife(cam){
  ctx.fillStyle='rgba(30,60,50,0.10)';
  for(let i=0;i<7;i++){ const cx=((i*613+tick*0.25)%(WORLD.w+500))-250;
    const cy=260+(i*331)%1400;
    ctx.beginPath(); ctx.ellipse(cx,cy,190,64,0.2,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx+110,cy+26,130,46,0.2,0,Math.PI*2); ctx.fill(); }
  ctx.strokeStyle='rgba(38,50,74,0.8)'; ctx.lineWidth=4; ctx.lineCap='round';
  for(let f=0;f<3;f++) for(let i=0;i<6;i++){
    const bx=cam.x+140+f*330+i*44+Math.sin(tick*0.02+f)*22;
    const by=cam.y+120+f*90+(i%3)*26+Math.cos(tick*0.05+i)*5;
    const flap=Math.sin(tick*0.35+i*1.3)*7;
    ctx.beginPath(); ctx.moveTo(bx-15,by-flap); ctx.quadraticCurveTo(bx-5,by+4,bx,by);
    ctx.quadraticCurveTo(bx+5,by+4,bx+15,by-flap); ctx.stroke(); }
}


const labelQueue=[];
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
  // station platform + train, parked east so the bridge deck stays clear
  const st=districtById('station');
  ctx.fillStyle='#5b4a8a'; roundRect(ctx,st.x+10,st.y+42,240,54,14); ctx.fill();
  ctx.fillStyle='#ffd23f';
  for(let i=0;i<5;i++) ctx.fillRect(st.x+28+i*44,st.y+56,30,24);
  ctx.fillStyle='#2c2340';
  for(let i=0;i<4;i++){ ctx.beginPath(); ctx.arc(st.x+48+i*56,st.y+102,14,0,Math.PI*2); ctx.fill(); }
  // river bridge nameplate south of the deck, clear of train and scooter
  const bx=BRIDGE.x+BRIDGE.w/2, by=BRIDGE.y+BRIDGE.h+42;
  if(bx>cam.x+120 && bx<cam.x+W-120 && by>cam.y+140 && by<cam.y+H-40)
    label(bx,by,'RIVER BRIDGE','#57b8d8',19);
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
  ctx.strokeStyle='rgba(90,60,30,0.45)'; ctx.lineWidth=4;
  ctx.beginPath(); ctx.moveTo(b.x-b.w/2-6,b.y-b.h/2-2); ctx.lineTo(b.x,b.y-b.h/2-32);
  ctx.lineTo(b.x+b.w/2+6,b.y-b.h/2-2); ctx.stroke();
  ctx.fillStyle='#8a5a33'; ctx.fillRect(b.x+b.w/4,b.y-b.h/2-30,14,24);
  ctx.fillStyle='rgba(255,255,255,0.55)';
  for(let i=0;i<3;i++){ ctx.beginPath();
    ctx.arc(b.x+b.w/4+7+Math.sin(tick*0.05+i)*4,b.y-b.h/2-40-i*15,7+i*3,0,Math.PI*2); ctx.fill(); }
  for(let i=0;i<6;i++){ ctx.fillStyle=i%2?'#e4572e':'#fff3d6';
    ctx.fillRect(b.x-30+i*10,b.y+b.h/2-26,10,9); }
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
    ctx.fillStyle='#ffb703';
    for(let i=0;i<5;i++){ ctx.beginPath();
      ctx.arc(t.x+Math.cos(i*2.4)*18*t.s,t.y-34*t.s+Math.sin(i*2.4)*15*t.s,4*t.s,0,Math.PI*2); ctx.fill(); }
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
  if(name && x>camNow.x+80 && x<camNow.x+W-80 && y>camNow.y+110 && y<camNow.y+H-30)
    labelQueue.push({x,y:y-84-bob,text:name,color,size:15});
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
  if(v!==riding && v.x>camNow.x+90 && v.x<camNow.x+W-90 && v.y<camNow.y+H-30)
    labelQueue.push({x:v.x,y:v.y-58,text:`${v.name} · E RIDE`,color:v.color,size:15});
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
  // Destination in the world, not only in the HUD: gold route chevrons on
  // the ground point from the courier toward the target, and when the
  // target district is off-screen its landmark stands on the horizon in
  // that direction (the lighthouse with a sweeping beacon beam), so the
  // delivery goal reads as a real place across the open world.
  const dx=target.x-player.x, dy=target.y-player.y;
  const dist=Math.hypot(dx,dy)||1, ux=dx/dist, uy=dy/dist;
  const ang=Math.atan2(uy,ux);
  for(let i=0;i<3;i++){
    const d=118+i*92+Math.sin(tick*0.09-i)*5;
    if(d>dist-70) break;
    const cx=player.x+ux*d, cy=player.y+uy*d+16;
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(ang);
    ctx.globalAlpha=0.95-i*0.14;
    ctx.fillStyle='#f2b705'; ctx.strokeStyle='#fff3d6'; ctx.lineWidth=5;
    ctx.lineJoin='round'; ctx.beginPath();
    ctx.moveTo(20,0); ctx.lineTo(-12,-19); ctx.lineTo(-4,0); ctx.lineTo(-12,19);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  ctx.globalAlpha=1;
  const onScreen=target.x>camNow.x+70&&target.x<camNow.x+W-70&&
                 target.y>camNow.y+120&&target.y<camNow.y+H-60;
  if(onScreen) return;
  // horizon point: where the ray to the target leaves the view inset
  let t=1e9;
  if(ux>0.01) t=Math.min(t,(camNow.x+W-150-player.x)/ux);
  if(ux<-0.01) t=Math.min(t,(camNow.x+150-player.x)/ux);
  if(uy>0.01) t=Math.min(t,(camNow.y+H-130-player.y)/uy);
  if(uy<-0.01) t=Math.min(t,(camNow.y+150-player.y)/uy);
  const hx=player.x+ux*t, hy=player.y+uy*t;
  // hill mound the landmark stands on
  ctx.fillStyle='rgba(46,110,58,0.9)'; ctx.beginPath();
  ctx.ellipse(hx,hy+58,86,26,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle='rgba(95,165,68,0.95)'; ctx.beginPath();
  ctx.ellipse(hx,hy+50,64,20,0,0,Math.PI*2); ctx.fill();
  if(target.id==='lighthouse'){
    // beacon beam sweeping back over the island toward the courier
    const sweep=Math.sin(tick*0.03)*0.35;
    const beamAng=Math.atan2(player.y-(hy-58),player.x-hx)+sweep;
    const grad=ctx.createLinearGradient(hx,hy-58,
      hx+Math.cos(beamAng)*330,hy-58+Math.sin(beamAng)*330);
    grad.addColorStop(0,'rgba(255,226,120,0.8)');
    grad.addColorStop(1,'rgba(255,226,120,0)');
    ctx.fillStyle=grad; ctx.beginPath(); ctx.moveTo(hx,hy-58);
    ctx.lineTo(hx+Math.cos(beamAng-0.19)*360,hy-58+Math.sin(beamAng-0.19)*360);
    ctx.lineTo(hx+Math.cos(beamAng+0.19)*360,hy-58+Math.sin(beamAng+0.19)*360);
    ctx.closePath(); ctx.fill();
    // tower: white with red bands, lamp room, gallery
    ctx.fillStyle='rgba(0,0,0,0.18)'; ctx.beginPath();
    ctx.ellipse(hx,hy+56,34,9,0,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#ffffff'; ctx.beginPath();
    ctx.moveTo(hx-19,hy+54); ctx.lineTo(hx-13,hy-44);
    ctx.lineTo(hx+13,hy-44); ctx.lineTo(hx+19,hy+54); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#e4572e';
    ctx.fillRect(hx-16.5,hy-22,33,17); ctx.fillRect(hx-18.5,hy+14,37,17);
    ctx.fillStyle='#26324a'; ctx.fillRect(hx-17,hy-52,34,9);
    ctx.fillStyle='#ffd23f'; ctx.beginPath();
    ctx.arc(hx,hy-62,13,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#8a5a00'; ctx.lineWidth=3; ctx.stroke();
    ctx.fillStyle='rgba(255,226,120,0.35)'; ctx.beginPath();
    ctx.arc(hx,hy-62,26,0,Math.PI*2); ctx.fill();
    ctx.fillStyle='#26324a'; ctx.beginPath();
    ctx.moveTo(hx-15,hy-72); ctx.lineTo(hx,hy-88); ctx.lineTo(hx+15,hy-72);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle=target.color; ctx.beginPath();
    ctx.arc(hx,hy-6,24,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=4; ctx.stroke();
    ctx.fillStyle='#fff'; ctx.font='bold 24px system-ui'; ctx.textAlign='center';
    ctx.fillText('★',hx,hy+3);
  }
  label(hx,hy+92,target.name,target.color,16);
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
  ctx.fillStyle='#cfe8f2'; ctx.font='bold 16px system-ui';
  const repStars='★'.repeat(Math.min(5,1+delivered))+'☆'.repeat(Math.max(0,4-delivered));
  ctx.fillText(`OPEN WORLD · 6 DISTRICTS · REP ${repStars}`,32,64);
  // navigation cluster: compass tape with target bearing + speed/ETA pill
  const heading=player.angle+Math.PI/2;
  const bearing=target?Math.atan2(target.x-player.x,-(target.y-player.y)):null;
  drawCompass(ctx,542,14,heading,bearing);
  const speedKmh=riding?Math.round(Math.abs(riding.speed)*0.18):player.walking?9:0;
  if(target && !debrief){
    const dist=distanceMeters(player,target);
    const etaSec=Math.round(dist/Math.max(2.5,speedKmh/3.6));
    const eta=`${Math.floor(etaSec/60)}:${String(etaSec%60).padStart(2,'0')}`;
    const headDeg=String(Math.round(((heading*180/Math.PI)%360+360)%360)).padStart(3,'0');
    ctx.fillStyle='rgba(8,38,52,0.92)'; roundRect(ctx,416,70,352,34,10); ctx.fill();
    ctx.fillStyle='#ffd23f'; ctx.font='bold 18px system-ui'; ctx.textAlign='center';
    ctx.fillText(`${speedKmh} km/h · ${headDeg}° · ◆${dist} m · ETA ${eta}`,592,94);
    ctx.textAlign='left';
  }
  // quest panel
  ctx.fillStyle='rgba(8,38,52,0.92)'; roundRect(ctx,16,84,392,132,14); ctx.fill();
  ctx.fillStyle='#ffd23f'; ctx.font='bold 18px system-ui';
  ctx.fillText(`TASK ${Math.min(questIndex+1,4)}/4 · DONE ${delivered}/4 · $${rewardTotal}`,32,112);
  ctx.fillStyle='#fff'; ctx.font='bold 25px system-ui';
  ctx.fillText(qs.done?'ALL DELIVERIES COMPLETE':qs.label,32,142);
  if(!qs.done){
    const dist=distanceMeters(player,target);
    const etaSec=Math.round(dist/Math.max(2.5,speedKmh/3.6));
    const eta=`${Math.floor(etaSec/60)}:${String(etaSec%60).padStart(2,'0')}`;
    ctx.font='bold 19px system-ui'; ctx.fillStyle='#cfe8f2';
    ctx.fillText(`→ ${target.name} · ${dist} m · ETA ${eta}`,32,170);
    ctx.font='bold 16px system-ui'; ctx.fillStyle='#ffd23f';
    ctx.fillText(carrying
      ? `CARGO ${qs.quest.kg} kg ${qs.quest.handling} · ${qs.quest.fromName} → ${qs.quest.toName}`
      : `CARGO empty · collect ${qs.quest.kg} kg ${qs.quest.handling}`,32,196);
  }
  // delivery-chain checklist: whole island route at a glance
  ctx.fillStyle='rgba(8,38,52,0.92)'; roundRect(ctx,16,228,392,150,14); ctx.fill();
  ctx.fillStyle='#ffd23f'; ctx.font='bold 17px system-ui'; ctx.textAlign='left';
  ctx.fillText('DELIVERY CHAIN · WHOLE ISLAND',32,254);
  QUESTS.forEach((q,i)=>{
    const y=282+i*26, state=i<questIndex?'done':i===questIndex?'now':'next';
    ctx.font='bold 17px system-ui';
    ctx.fillStyle=state==='done'?'#57b368':state==='now'?'#ffd23f':'#8fb6c6';
    ctx.fillText(state==='done'?'✓':state==='now'?'▶':'○',32,y);
    ctx.fillStyle=state==='next'?'#cfe8f2':'#fff';
    ctx.fillText(`${q.item} → ${districtById(q.to).name}`,58,y);
    ctx.textAlign='right'; ctx.fillStyle='#ffd23f';
    ctx.fillText(`$${q.reward}`,392,y); ctx.textAlign='left';
  });
  // status bars
  bar(16,H-104,250,player.stamina/100,'#57b368',`STAMINA ${Math.round(player.stamina)}`);
  const fuel=riding?riding.fuel:VEHICLES[0].fuel;
  bar(16,H-68,250,fuel/100,'#f2b705',`FUEL ${Math.round(fuel)}%`);
  ctx.fillStyle='rgba(8,38,52,0.92)'; roundRect(ctx,16,H-34,540,26,9); ctx.fill();
  ctx.fillStyle='#fff'; ctx.font='bold 15px system-ui';
  ctx.fillText(`WASD walk · SHIFT sprint · E ride/talk · M map · coins ${player.coins}`,28,H-16);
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
