// Day clock and weather: dawn, noon, dusk, night, with passing rain.
// Purely visual tints plus a readable HUD chip; never hides labels.
export function skyAt(minutes){
  const t = ((minutes % 1440) + 1440) % 1440;
  if(t < 360)  return { name:'NIGHT', tint:'rgba(10,24,64,0.34)' };
  if(t < 540)  return { name:'DAWN',  tint:'rgba(255,166,88,0.16)' };
  if(t < 1020) return { name:'DAY',   tint:'rgba(255,255,255,0)' };
  if(t < 1200) return { name:'DUSK',  tint:'rgba(255,120,60,0.20)' };
  return { name:'NIGHT', tint:'rgba(10,24,64,0.30)' };
}

export function weatherAt(minutes){
  const phase = Math.floor(minutes / 180) % 4;
  return ['CLEAR','BREEZE','RAIN','CLEAR'][phase];
}

export function clockLabel(minutes){
  const t = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  const hh = String(Math.floor(t/60)).padStart(2,'0');
  const mm = String(t%60).padStart(2,'0');
  return `${hh}:${mm}`;
}

// Rain streaks are screen-space so they read at any camera position.
export function drawRain(ctx, w, h, tick){
  ctx.save();
  ctx.strokeStyle = 'rgba(190,225,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for(let i=0;i<90;i++){
    const x = (i*97 + tick*7) % w;
    const y = (i*61 + tick*13) % h;
    ctx.moveTo(x,y); ctx.lineTo(x-6,y+18);
  }
  ctx.stroke();
  ctx.restore();
}
