'use strict';
/* ---------------- the map ---------------- */
// Positions are per area: x runs from 0 to the area's width, y from 0 (ceiling / sky) down to the floor.
const AREAS = {
  up: { name: 'UPSTAIRS', w: 1260, inside: true },
  down: { name: 'DOWNSTAIRS', w: 1720, inside: true },
  garden: { name: 'BACK GARDEN', w: 1160 },
  garage: { name: 'GARAGE', w: 1160, inside: true },
  front: { name: 'FRONT YARD', w: 1160 },
};
const MINX = 26;
const areaMax = a => AREAS[a].w - 26;
// Doors: stand next to one and press its key. `to` is the door you come out of.
const DOORS = [
  { id: 'upStairs', area: 'up', x: 1206, to: 'downStairs', key: 'act', label: 'Downstairs' },
  { id: 'downStairs', area: 'down', x: 1332, to: 'upStairs', key: 'up', label: 'Upstairs', r: 32 },
  { id: 'backDoor', area: 'down', x: 72, to: 'gardenDoor', key: 'act', label: 'Garden' },
  { id: 'gardenDoor', area: 'garden', x: 1092, to: 'backDoor', key: 'act', label: 'Kitchen' },
  { id: 'hallDoor', area: 'down', x: 1657, to: 'garageDoor', key: 'act', label: 'Garage' },
  { id: 'garageDoor', area: 'garage', x: 72, to: 'hallDoor', key: 'act', label: 'Hall' },
  { id: 'rollDoor', area: 'garage', x: 1096, to: 'drive', key: 'act', label: 'Outside' },
  { id: 'drive', area: 'front', x: 84, to: 'rollDoor', key: 'act', label: 'Garage' },
];
const DOOR = {}; for (const d of DOORS) DOOR[d.id] = d;
const doorAt = p => DOORS.find(d => d.area === p.area && Math.abs(p.x - d.x) < (d.r || 46)) || null;
// The first door to take to get from one area to another (breadth-first over the doors).
function routeDoor(from, to) {
  if (from === to) return null;
  const prev = { [from]: null }, q = [from];
  while (q.length) {
    const a = q.shift();
    for (const d of DOORS) if (d.area === a) { const b = DOOR[d.to].area; if (!(b in prev)) { prev[b] = d; q.push(b); } }
  }
  if (!(to in prev)) return null;
  let d = prev[to];
  while (d && d.area !== from) d = prev[d.area];
  return d;
}
const CHORES = {
  teeth: { name: 'Brush your teeth', area: 'up', x: 420, w: 44, dur: 1.8 },
  shower: { name: 'Take a shower', area: 'up', x: 150, w: 70, dur: 2.2 },
  bed: { name: 'Make the bed', area: 'up', x: 772, w: 130, dur: 2.2 },
  dress: { name: 'Get dressed', area: 'up', x: 1014, w: 50, dur: 1.6 },
  coffee: { name: 'Drink your coffee', area: 'down', x: 363, w: 40, dur: 1.8 },
  dishes: { name: 'Wash the dishes', area: 'down', x: 470, w: 50, dur: 2.0 },
  news: { name: 'Watch the news', area: 'down', x: 820, w: 110, dur: 2.2 },
  shoes: { name: 'Put on your shoes', area: 'down', x: 1441, w: 46, dur: 1.4 },
  keys: { name: 'Grab your keys', area: 'down', x: 1563, w: 36, dur: 1.0 },
  dog: { name: 'Feed the dog', area: 'garden', x: 212, w: 44, dur: 1.4 },
  laundry: { name: 'Fold the laundry', area: 'garage', x: 314, w: 70, dur: 2.0 },
  bike: { name: 'Pump up your bike tires', area: 'garage', x: 600, w: 56, dur: 1.6 },
  carrots: { name: 'Water the carrots', carry: true, item: 'can', from: { area: 'garden', x: 1010 }, to: { area: 'garden', x: 726 }, fromLabel: 'Grab the watering can', toLabel: 'Water the carrots' },
  mail: { name: 'Bring in the mail', carry: true, item: 'mail', from: { area: 'front', x: 1060 }, to: { area: 'down', x: 1516 }, fromLabel: 'Get the mail', toLabel: 'Put the mail in the basket' },
  trash: { name: 'Take out the trash', carry: true, item: 'trash', from: { area: 'down', x: 593 }, to: { area: 'front', x: 332 }, fromLabel: 'Take out the trash', toLabel: 'Put it in the wheelie bin' },
};
const CAR = { area: 'garage', x: 806, w: 70 };
const SPAWN = { area: 'up', x: 905 };
