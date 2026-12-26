// Saltmarsh Isle world data: one dense island, six named districts,
// roads and a bridge joining every landmark so the whole map can be
// crossed on foot, by scooter, or by boat.
export const WORLD = { w: 2800, h: 1900 };

export const DISTRICTS = [
  { id:'harbor',   name:'HARBOR',          x:430,  y:1420, color:'#0e7c86', icon:'anchor' },
  { id:'market',   name:'MARKET ROW',      x:1180, y:1180, color:'#e4572e', icon:'stall' },
  { id:'lighthouse',name:'LIGHTHOUSE HILL',x:2380, y:420,  color:'#f2b705', icon:'tower' },
  { id:'farm',     name:'ORCHARD FARM',    x:760,  y:520,  color:'#5da544', icon:'apple' },
  { id:'station',  name:'OLD STATION',     x:1750, y:980,  color:'#7c4dff', icon:'train' },
  { id:'shrine',   name:'PINE SHRINE',     x:2250, y:1520, color:'#2e933c', icon:'pine' },
];

export const ROADS = [
  [[430,1420],[820,1300],[1180,1180],[1500,1080],[1750,980],[2050,760],[2380,420]],
  [[1180,1180],[980,860],[760,520]],
  [[1750,980],[1980,1240],[2250,1520]],
  [[430,1420],[520,980],[760,520]],
  [[760,520],[1300,430],[1900,430],[2380,420]],
  [[2250,1520],[2380,980],[2380,420]],
];

// Terrain speed: roads are fastest, sand and fields slow the courier,
// river water is boat-only except at the bridge deck.
// River the bridge crosses on the Market -> Station road.
export const RIVER = { x:1580, w:150 };
export const BRIDGE = { x:1545, y:1015, w:220, h:90 };

export const BUILDINGS = [];
const palette = ['#fff3d6','#ffe0b2','#d7f0e8','#fde2e4','#e3e8ff','#fff8e1'];
function block(cx, cy, n, seed){
  for(let i=0;i<n;i++){
    const a = seed + i*2.39996;
    const r = 90 + (i%4)*62;
    BUILDINGS.push({
      x: cx + Math.cos(a)*r, y: cy + Math.sin(a)*r*0.72,
      w: 64 + (i%3)*22, h: 52 + (i%4)*14,
      roof: palette[(i+seed)%palette.length],
      wall: '#ffffff', floors: 1+(i%3),
    });
  }
}
block(1180,1180,9,1); block(430,1420,7,2); block(1750,980,8,3);
block(760,520,6,4);  block(2250,1520,5,5); block(2380,470,4,6);
// Keep the river and bridge deck clear: no house stands in the water.
for(let i=BUILDINGS.length-1;i>=0;i--)
  if(BUILDINGS[i].x>1492 && BUILDINGS[i].x<1818) BUILDINGS.splice(i,1);

export const TREES = [];
for(let i=0;i<150;i++){
  const x = 180 + ((i*173)%2440), y = 170 + ((i*289)%1560);
  if(x>1538 && x<1772) continue; // river corridor stays open water
  TREES.push({x, y, s: 0.8 + (i%5)*0.14, pine: i%3===0});
}

export const COINS = [];
for(let i=0;i<26;i++){
  const seg = ROADS[i%ROADS.length];
  const p = seg[i%seg.length];
  COINS.push({x:p[0]+((i*37)%90)-45, y:p[1]+((i*53)%70)-35, taken:false});
}

export function districtById(id){ return DISTRICTS.find(d=>d.id===id); }

export function terrainAt(x,y){
  if(x>RIVER.x && x<RIVER.x+RIVER.w && !(y>BRIDGE.y&&y<BRIDGE.y+BRIDGE.h)) return 'water';
  for(const road of ROADS) for(let i=0;i<road.length-1;i++){
    const [ax,ay]=road[i],[bx,by]=road[i+1];
    const dx=bx-ax, dy=by-ay, L2=dx*dx+dy*dy;
    let t=((x-ax)*dx+(y-ay)*dy)/L2; t=Math.max(0,Math.min(1,t));
    if(Math.hypot(x-(ax+dx*t), y-(ay+dy*t))<46) return 'road';
  }
  if(x<300||x>2520||y<240||y>1660) return 'sand';
  return 'grass';
}
