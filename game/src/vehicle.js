// Two rideable vehicles: a road scooter and a harbor boat.
// Fuel drains while driving and refills at Harbor and Market Row pumps.
export const VEHICLES = [
  { id:'scooter', name:'SCOOTER', x:1090, y:1265, angle:-0.5, speed:0,
    maxSpeed:430, fuel:82, color:'#e4572e', water:false },
  { id:'boat', name:'FERRY BOAT', x:330, y:1560, angle:0.4, speed:0,
    maxSpeed:340, fuel:94, color:'#0e7c86', water:true },
];

export function nearestVehicle(player, range=95){
  let best=null, bd=1e9;
  for(const v of VEHICLES){
    const d=Math.hypot(player.x-v.x, player.y-v.y);
    if(d<range && d<bd){ best=v; bd=d; }
  }
  return best;
}

// Steering only bites while moving, like a real scooter or boat.
export function driveVehicle(v, input, dt, terrain){
  const accel = input.up ? 520 : input.down ? -320 : 0;
  v.speed += accel*dt;
  v.speed *= Math.pow(0.35, dt);
  if(terrain==='grass' && !v.water) v.speed *= Math.pow(0.12, dt);
  v.speed = Math.max(-140, Math.min(v.maxSpeed, v.speed));
  if(Math.abs(v.speed)>12){
    v.angle += (input.left?-1:input.right?1:0) * 2.4 * dt * Math.sign(v.speed);
  }
  if(v.fuel<=0) v.speed *= Math.pow(0.05, dt);
  else v.fuel = Math.max(0, v.fuel - Math.abs(v.speed)*dt*0.012);
  v.x += Math.cos(v.angle)*v.speed*dt;
  v.y += Math.sin(v.angle)*v.speed*dt;
  return v;
}
