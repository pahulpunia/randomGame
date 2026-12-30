/* The helicopters, as numbers. heli.js flies them, tools/make-helis.mjs builds their models.

   vmax, vback, vside  how fast forwards, backwards and sideways (m/s)   climb, sink  up and down, at the most   lean  how far it leans to get going (deg)
   power  what the engines give (W for every kg): heli.js works out from it, the rotor and the mass how it climbs, speeds up and turns
   turn   how fast it turns on the spot (rad/s)   lift  what the rotor can pull before its blades stall, in g   legs  the middle of it above the ground when it stands
   hp, len, heat, flr, msl, gun  as for the jets   sets  what it can take along: one of these (KITS in arms.js), as many as fit on its four hooks   span  across the stub wings
   sight  how far to the side of its nose the sight, and with it a missile, can look (deg)
   rotor: r radius, n blades, c how wide a blade is, y and z where its middle is, rpm    tail: the same for the small one, x to the side
   chin: where the gun under the nose sits, len of its barrel, how far it swings (deg): side, up, down
   front: where the eyes in the front seat are, seen from the pilot's: down, ahead */
'use strict';
const HELIS = {
  oncilla: {
    n: 'Oncilla', role: 'Attack helicopter', side: 'cats', gen: 'Modern', blurb: 'A small wildcat with big ears. Hides behind a hedge, pops up, and is gone before the shell gets there.',
    mass: 5.6, hp: 92, vmax: 80, vback: 18, vside: 23, climb: 13, sink: 11, lean: 20, power: 285, turn: 1.4, lift: 2.3, legs: 1.72, len: 11.6, span: 4.9, heat: 0.72, seek: 20, sight: 80, msl: 2, flr: 6, sets: { mix: { heat: 2, agm: 8, rkt: 38, bomb: 0 }, hunt: { heat: 2, agm: 16, rkt: 0, bomb: 0 }, rkt: { heat: 2, agm: 0, rkt: 76, bomb: 0 }, air: { heat: 6, agm: 8, rkt: 0, bomb: 0 } }, gun: 'chin',
    rotor: { r: 5.7, n: 4, c: 0.40, y: 1.66, z: -0.15, rpm: 330 }, tail: { r: 0.95, n: 4, c: 0.17, x: 0.34, y: 1.12, z: 6.05, rpm: 1500 }, chin: { at: [0, -1.02, -3.55], len: 1.35, side: 110, up: 36, down: 58 }, front: [-0.44, -1.04]
  },
  saluki: {
    n: 'Saluki', role: 'Heavy attack helicopter', side: 'hounds', gen: 'Modern', blurb: 'Long legs, long nose, long memory. Faster and tougher, but it needs room to turn round.',
    mass: 9.1, hp: 122, vmax: 88, vback: 16, vside: 20, climb: 11.5, sink: 10, lean: 19, power: 290, turn: 1.1, lift: 2.15, legs: 2.05, len: 14.6, span: 6.2, heat: 0.88, seek: 20, sight: 80, msl: 2, flr: 6, sets: { mix: { heat: 2, agm: 8, rkt: 40, bomb: 0 }, hunt: { heat: 2, agm: 12, rkt: 0, bomb: 0 }, rkt: { heat: 2, agm: 0, rkt: 80, bomb: 0 }, air: { heat: 6, agm: 4, rkt: 0, bomb: 0 } }, gun: 'chin',
    rotor: { r: 7.0, n: 5, c: 0.46, y: 2.02, z: -0.2, rpm: 270 }, tail: { r: 1.18, n: 5, c: 0.2, x: 0.4, y: 1.42, z: 7.6, rpm: 1250 }, chin: { at: [0, -1.28, -4.7], len: 1.55, side: 105, up: 34, down: 55 }, front: [-0.50, -1.26]
  }
};
for (const k in HELIS) { const h = HELIS[k]; h.id = k; h.kind = 'heli'; h.size = [h.len, h.span, 3.4]; }
