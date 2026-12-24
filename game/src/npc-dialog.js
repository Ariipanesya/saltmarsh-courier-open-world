// Named islanders who wander their district and talk with E / click.
export const NPCS = [
  { name:'Mara', role:'ferryman', home:'harbor', x:500, y:1360, color:'#0e7c86',
    lines:['Tide turns at noon. Boat is yours if the lamp needs you.','Harbor to lighthouse is one good ride.'] },
  { name:'Tomas', role:'baker', home:'market', x:1265, y:1120, color:'#e4572e',
    lines:['Market Row never sleeps, it just naps standing up.','Fresh buns! Courier discount, always.'] },
  { name:'Keeper Bram', role:'lighthouse keeper', home:'lighthouse', x:2310, y:500, color:'#f2b705',
    lines:['I can see every roof on Saltmarsh from up there.','Storm glass is falling. Hurry.'] },
  { name:'Farmer June', role:'orchard keeper', home:'farm', x:835, y:585, color:'#5da544',
    lines:['Plums ripen fast when the wind smells of rain.','Mind the orchard rows, courier.'] },
  { name:'Conductor Ivo', role:'station master', home:'station', x:1825, y:1035, color:'#7c4dff',
    lines:['Night train waits for nobody. Well, maybe for plums.','Old Station, oldest roof on the isle.'] },
  { name:'Sister Pine', role:'shrine keeper', home:'shrine', x:2185, y:1460, color:'#2e933c',
    lines:['The pines heard your scooter before I did.','Ring the bell and the isle is whole again.'] },
];

// Talk range is generous so E / click always finds the islander.
export function nearestNpc(player, range=110){
  let best=null, bd=1e9;
  for(const n of NPCS){
    const d=Math.hypot(player.x-n.x, player.y-n.y);
    if(d<range && d<bd){ best=n; bd=d; }
  }
  return best;
}
