// Courier quest chain: four deliveries that force a full island crossing,
// Harbor -> Lighthouse -> Orchard Farm -> Old Station -> Pine Shrine.
export const QUESTS = [
  { from:'harbor',    to:'lighthouse', item:'Lantern oil',   giver:'Mara the ferryman',
    receiver:'Keeper Bram', reward:40,
    line:'The lamp is thirsty. Ride the coast road, mind the bridge.' },
  { from:'lighthouse',to:'farm',       item:'Storm warning', giver:'Keeper Bram',
    receiver:'Farmer June', reward:35,
    line:'Storm by dusk. Warn June before the orchard floods.' },
  { from:'farm',      to:'station',    item:'Crate of plums',giver:'Farmer June',
    receiver:'Conductor Ivo', reward:45,
    line:'Plums for the night train. Do not bruise a single one.' },
  { from:'station',   to:'shrine',     item:'Brass bell',    giver:'Conductor Ivo',
    receiver:'Sister Pine', reward:60,
    line:'The shrine bell, at last. Ring it when you arrive.' },
];

export function questState(index, carrying){
  const q = QUESTS[index];
  if(!q) return { done:true, label:'ALL DELIVERIES COMPLETE' };
  return {
    done:false, quest:q, carrying,
    targetId: carrying ? q.to : q.from,
    label: carrying ? `DELIVER: ${q.item}` : `PICK UP: ${q.item}`,
    progress: `${index + (carrying?0:0)}/4`,
  };
}

// HUD distance is shown in metres so the route always feels measurable.
export function distanceMeters(a,b){
  return Math.round(Math.hypot(a.x-b.x, a.y-b.y) / 8);
}
