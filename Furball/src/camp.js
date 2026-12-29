/* What the missions are about: the Hounds' trucks, and what stands in their camp. In the fight they are tanks too (tank.js, armour.js), only with a body
   made of boxes and nothing that shoots.  tame: no gun, nobody aims.  wheeled: a truck.  still: a building, it stays where it is.
   box: [x0, y0, z0, x1, y1, z1, armour, name, { top: armour of the roof, front: [armour, name] }], heights from the ground, the front is at -z.
   topple: from this height up it falls over, crush: how far it caves in, bang: how big it goes up, end: what is said then.  inside: as in tanks.js. The kinds load, radar, tanks, store and post are what the thing is there for: with that broken it is done for (ENDS in armour.js). */
'use strict';
const CAMP = {
  kibble: {
    n: 'Kibble truck', role: 'Truck', blurb: 'Eight tonnes of dog food.', end: 'Kibble everywhere!', tame: true, wheeled: true, mass: 13, hp: 22, vmax: 12, vrev: 4, turn: 46, grip: 0.8, size: [7.4, 2.5, 3.15], gauge: 2.04, belt: 0.36, wheels: [-2.55, 1.35, 2.70], rw: 0.52, front: [-2.55, 0.52, 0.52], back: [2.70, 0.52, 0.52],
    box: [[-0.5, 0.62, -3.5, 0.5, 1.12, 3.5, 8, 'Frame'], [-1.2, 1.0, -3.65, 1.2, 2.78, -1.95, 4, 'Cab'], [-1.22, 1.14, -1.75, 1.22, 3.05, 3.65, 3, 'Load']], thin: 3, bang: 0.7,
    inside: [['Driver', 'crew', 0, -0.95, 1.25, -3.10, -0.35, 2.45, -2.25], ['Engine', 'engine', 0, -0.5, 0.75, -3.45, 0.5, 1.35, -2.15], ['Fuel', 'fuel', 0, 0.75, 0.62, -1.55, 1.18, 1.10, -0.55], ['Kibble', 'load', 0, -1.1, 1.25, -1.6, 1.1, 2.35, 3.5]]
  },
  radar: {
    n: 'Radar', role: 'Building', blurb: 'Shows their jets the way.', end: 'The radar is down', tame: true, still: true, mass: 400, size: [6.4, 5.2, 10.8], box: [[-1.3, 0, -2.7, 1.3, 2.7, 2.7, 10, 'Cabin'], [-0.7, 2.7, -0.7, 0.7, 8.2, 0.7, 6, 'Tower'], [-2.3, 8.3, -1.0, 2.3, 10.7, 1.0, 2, 'Dish']], thin: 10, topple: 2.7, bang: 0.8,
    inside: [['Electronics', 'radar', 0, -1.1, 0.3, -2.4, 1.1, 2.4, 2.4], ['Dish', 'radar', 0, -2.2, 8.4, -0.8, 2.2, 10.6, 0.8]]
  },
  fuel: {
    n: 'Fuel depot', role: 'Building', blurb: 'Two big tanks. Do not stand next to them.', end: 'The fuel went up', tame: true, still: true, mass: 400, size: [6.4, 11.6, 5.6], box: [[0.5, 0, -2.6, 5.6, 5.2, 2.6, 8, 'Fuel tank'], [-5.6, 0, -2.6, -0.5, 5.2, 2.6, 8, 'Fuel tank']], thin: 8, crush: 0.75, bang: 3,
    inside: [['Fuel tank', 'tanks', 0, 0.7, 0.2, -2.4, 5.4, 4.9, 2.4], ['Fuel tank', 'tanks', 0, -5.4, 0.2, -2.4, -0.7, 4.9, 2.4]]
  },
  depot: {
    n: 'Ammo bunker', role: 'Building', blurb: 'Earth on top, a steel door in front.', end: 'The ammunition went up', tame: true, still: true, mass: 900, size: [11.4, 9.6, 4.4], box: [[-4.4, 0, -4.6, 4.4, 4.2, 5.4, 420, 'Earth', { top: 130, front: [55, 'Blast door'] }]], thin: 130, crush: 0.7, bang: 2.4,
    inside: [['Ammunition', 'store', 0, -3.2, 0.2, -3.6, 3.2, 3.0, 4.4]]
  },
  hq: {
    n: 'Command bunker', role: 'Building', blurb: 'Where they decide when it is time for walkies.', end: 'The bunker is gone', tame: true, still: true, mass: 900, size: [9.6, 12.4, 4.6], box: [[-5.4, 0, -4.0, 5.4, 3.3, 4.0, 230, 'Concrete', { top: 150 }], [-1.9, 3.3, -1.6, 1.9, 4.5, 1.6, 120, 'Lookout', { top: 90 }]], thin: 90, crush: 0.55, bang: 1.5,
    inside: [['Command post', 'post', 0, -4.6, 0.2, -3.2, 4.6, 2.9, 3.2]]
  }
};
for (const k in CAMP) { const t = CAMP[k]; Object.assign(t, { id: k, kind: 'tank', side_: 'hounds', team: 1, cg: 1.1, len: t.size[0], span: t.size[1], flr: 0, msl: 0, crew: 1, camp: true, load: 0, slew: 0, lift: 0, ammo: [] }, t.still ? { hp: 1, vmax: 0, vrev: 0, turn: 0, grip: 1, wheels: [], rw: 0.3, gauge: 2, belt: 0.3 } : {}); TANKS[k] = t; }
