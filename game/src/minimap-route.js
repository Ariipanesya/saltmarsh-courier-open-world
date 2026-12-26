// Minimap, full island map, compass and the glowing route line.
// The route follows the road network through district waypoints.
import { WORLD, DISTRICTS, ROADS, RIVER } from './world-map.js';

export const ROUTE_WAYPOINTS = {
  'harbor>lighthouse': [[430,1420],[1180,1180],[1750,980],[2380,420]],
  'lighthouse>farm': [[2380,420],[1900,430],[1300,430],[760,520]],
  'farm>station': [[760,520],[1180,1180],[1750,980]],
  'station>shrine': [[1750,980],[1980,1240],[2250,1520]],
};

export function routePoints(fromId, toId){
  return ROUTE_WAYPOINTS[`${fromId}>${toId}`] ||
    [[districtPos(fromId).x,districtPos(fromId).y],[districtPos(toId).x,districtPos(toId).y]];
}
function districtPos(id){ return DISTRICTS.find(d=>d.id===id); }

function islandShape(ctx, x, y, w, h){
  const sx = v => x + v/WORLD.w*w, sy = v => y + v/WORLD.h*h;
  ctx.fillStyle = '#37a6c9';
  ctx.fillRect(x,y,w,h);
  ctx.fillStyle = '#f4e3b2';
  ctx.beginPath(); ctx.ellipse(x+w/2,y+h/2,w*0.47,h*0.44,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#8fd07a';
  ctx.beginPath(); ctx.ellipse(x+w/2,y+h/2,w*0.43,h*0.40,0,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#57b8d8';
  ctx.fillRect(sx(RIVER.x), sy(120), RIVER.w/WORLD.w*w, h*0.86);
  ctx.strokeStyle = '#fff7e0'; ctx.lineWidth = Math.max(2,w*0.012); ctx.lineCap='round';
  for(const road of ROADS){
    ctx.beginPath();
    road.forEach((p,i)=> i?ctx.lineTo(sx(p[0]),sy(p[1])):ctx.moveTo(sx(p[0]),sy(p[1])));
    ctx.stroke();
  }
  return {sx, sy};
}

export function drawMinimap(ctx, x, y, w, h, player, route, target){
  ctx.save();
  ctx.fillStyle='rgba(8,38,52,0.88)';
  roundRect(ctx,x-6,y-6,w+12,h+34,14); ctx.fill();
  const {sx,sy} = islandShape(ctx,x,y,w,h);
  if(route){
    ctx.strokeStyle='#ffd23f'; ctx.lineWidth=4; ctx.setLineDash([8,6]);
    ctx.beginPath();
    ctx.moveTo(sx(player.x),sy(player.y));
    for(const p of route) ctx.lineTo(sx(p[0]),sy(p[1]));
    ctx.stroke(); ctx.setLineDash([]);
  }
  for(const d of DISTRICTS){
    ctx.fillStyle=d.color;
    ctx.beginPath(); ctx.arc(sx(d.x),sy(d.y),5,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=2; ctx.stroke();
  }
  if(target){
    ctx.fillStyle='#ffd23f';
    star(ctx,sx(target.x),sy(target.y),11);
  }
  ctx.fillStyle='#fff';
  ctx.beginPath(); ctx.arc(sx(player.x),sy(player.y),6,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle='#e4572e'; ctx.lineWidth=3; ctx.stroke();
  ctx.fillStyle='#fff'; ctx.font='bold 15px system-ui'; ctx.textAlign='left';
  ctx.fillText('SALTMARSH ISLE  ·  M = MAP', x, y+h+22);
  ctx.restore();
}

export function drawFullMap(ctx, W, H, player, route, target, questLabel){
  ctx.save();
  ctx.fillStyle='#06202e'; ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#fff'; ctx.font='bold 34px system-ui'; ctx.textAlign='left';
  ctx.fillText('MAP OF SALTMARSH ISLE', 36, 52);
  ctx.font='bold 21px system-ui'; ctx.fillStyle='#ffd23f';
  ctx.fillText(questLabel, 36, 84);
  const x=60,y=105,w=W-320,h=H-150;
  const {sx,sy} = islandShape(ctx,x,y,w,h);
  if(route){
    ctx.strokeStyle='#ffd23f'; ctx.lineWidth=7; ctx.setLineDash([14,10]);
    ctx.beginPath(); ctx.moveTo(sx(player.x),sy(player.y));
    for(const p of route) ctx.lineTo(sx(p[0]),sy(p[1]));
    ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.textAlign='center';
  for(const d of DISTRICTS){
    ctx.fillStyle=d.color;
    ctx.beginPath(); ctx.arc(sx(d.x),sy(d.y),13,0,Math.PI*2); ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=3; ctx.stroke();
    ctx.font='bold 17px system-ui';
    const label=d.name, tw=ctx.measureText(label).width+16;
    ctx.fillStyle='rgba(8,38,52,0.9)';
    roundRect(ctx,sx(d.x)-tw/2,sy(d.y)-44,tw,26,8); ctx.fill();
    ctx.fillStyle='#fff'; ctx.fillText(label,sx(d.x),sy(d.y)-25);
  }
  if(target){ ctx.fillStyle='#ffd23f'; star(ctx,sx(target.x),sy(target.y),20); }
  ctx.fillStyle='#fff';
  ctx.beginPath(); ctx.arc(sx(player.x),sy(player.y),10,0,Math.PI*2); ctx.fill();
  ctx.strokeStyle='#e4572e'; ctx.lineWidth=4; ctx.stroke();
  ctx.font='bold 16px system-ui'; ctx.fillText('YOU',sx(player.x),sy(player.y)+30);
  // Legend
  const lx=W-235;
  ctx.textAlign='left'; ctx.fillStyle='#fff'; ctx.font='bold 20px system-ui';
  ctx.fillText('LEGEND',lx,140);
  ctx.font='16px system-ui';
  const rows=[['#ffd23f','Quest route'],['#ffffff','Road'],['#57b8d8','River + bridge'],
    ['#e4572e','You (courier)'],['#8fd07a','Fields & pine woods']];
  rows.forEach((r,i)=>{
    ctx.fillStyle=r[0]; ctx.fillRect(lx,162+i*34,26,14);
    ctx.fillStyle='#fff'; ctx.fillText(r[1],lx+36,175+i*34);
  });
  ctx.font='bold 16px system-ui'; ctx.fillStyle='#ffd23f';
  ctx.fillText('M / ESC  close map',lx,H-42);
  ctx.restore();
}

// Compass tape: scrolling degree ticks, cardinal labels, and a gold
// diamond on the tape at the quest target bearing. heading/bearing are
// radians with 0 = north, PI/2 = east.
export function drawCompass(ctx, cx, y, heading, bearing){
  const dirs=['N','NE','E','SE','S','SW','W','NW'];
  const W2=170, pxPerDeg=(W2*2)/150; // tape shows heading +/- 75 degrees
  const headDeg=((heading*180/Math.PI)%360+360)%360;
  ctx.save();
  ctx.fillStyle='rgba(8,38,52,0.92)';
  roundRect(ctx,cx-W2,y,W2*2,48,12); ctx.fill();
  ctx.strokeStyle='#ffd23f'; ctx.lineWidth=2; ctx.stroke();
  ctx.textAlign='center';
  // ticks every 15 degrees, cardinal label every 45
  const first=Math.ceil((headDeg-75)/15)*15;
  for(let d=first; d<=headDeg+75; d+=15){
    const x=cx+(d-headDeg)*pxPerDeg;
    const norm=((d%360)+360)%360;
    if(norm%45===0){
      ctx.fillStyle=norm===0?'#ff8a5c':'#fff';
      ctx.font='bold 21px system-ui';
      ctx.fillText(dirs[norm/45],x,y+24);
      ctx.fillStyle='#8fb6c6';
      ctx.fillRect(x-1,y+30,2,12);
    } else {
      ctx.fillStyle='#8fb6c6';
      ctx.fillRect(x-1,y+34,2,8);
    }
  }
  // quest target bearing marker, clamped to the tape edge
  if(bearing!==null && bearing!==undefined){
    let rel=((bearing-heading)*180/Math.PI+540)%360-180;
    const clamped=Math.max(-72,Math.min(72,rel));
    const x=cx+clamped*pxPerDeg;
    ctx.fillStyle='#ffd23f';
    ctx.beginPath();
    ctx.moveTo(x,y+27); ctx.lineTo(x+8,y+36); ctx.lineTo(x,y+45); ctx.lineTo(x-8,y+36);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle='#8a5a00'; ctx.lineWidth=2; ctx.stroke();
  }
  // centre caret = current heading
  ctx.fillStyle='#ffd23f';
  ctx.beginPath(); ctx.moveTo(cx-8,y+48); ctx.lineTo(cx+8,y+48); ctx.lineTo(cx,y+58); ctx.fill();
  ctx.restore();
}

export function star(ctx,x,y,r){
  ctx.beginPath();
  for(let i=0;i<10;i++){
    const a=-Math.PI/2+i*Math.PI/5, rr=i%2?r*0.45:r;
    const px=x+Math.cos(a)*rr, py=y+Math.sin(a)*rr;
    i?ctx.lineTo(px,py):ctx.moveTo(px,py);
  }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle='#8a5a00'; ctx.lineWidth=2; ctx.stroke();
}

export function roundRect(ctx,x,y,w,h,r){
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r);
  ctx.closePath();
}
