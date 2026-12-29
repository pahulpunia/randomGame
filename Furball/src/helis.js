/* The helicopters, as numbers. heli.js flies them, tools/make-helis.mjs builds their models.

   vmax, vback, vside  how fast forwards, backwards and sideways (m/s)   climb, sink  up and down   tilt  how far it leans to get going (deg)
   turn   how fast it turns on the spot (rad/s)   lift  what the rotor can pull, in g   legs  the middle of it above the ground when it stands
   hp, len, heat, flr, msl, gun, load  as for the jets   span  across the stub wings   seekG  how far off its nose it can guide a ground missile
   rotor: r radius, n blades, c how wide a blade is, y and z where its middle is, rpm    tail: the same for the small one, x to the side
   chin: where the gun under the nose sits, len of its barrel, how far it swings (deg): side, up, down */
'use strict';
const HELIS = {
  oncilla: {
    n: 'Oncilla', role: 'Attack helicopter', side: 'cats', gen: 'Modern', blurb: 'A small wildcat with big ears. Hides behind a hedge, pops up, and is gone before the shell gets there.',
    mass: 5.6, hp: 92, vmax: 80, vback: 28, vside: 32, climb: 13, sink: 11, tilt: 31, turn: 1.75, lift: 2.15, legs: 1.72, len: 11.6, span: 4.9, heat: 0.72, seek: 20, seekG: 38 * Math.PI / 180, msl: 2, flr: 6, load: { heat: 2, agm: 8, rkt: 28, bomb: 0 }, gun: 'chin',
    rotor: { r: 5.7, n: 4, c: 0.40, y: 1.66, z: -0.15, rpm: 330 }, tail: { r: 0.95, n: 4, c: 0.17, x: 0.34, y: 1.12, z: 6.05, rpm: 1500 }, chin: { at: [0, -1.02, -3.55], len: 1.35, side: 110, up: 36, down: 58 }
  },
  saluki: {
    n: 'Saluki', role: 'Heavy attack helicopter', side: 'hounds', gen: 'Modern', blurb: 'Long legs, long nose, long memory. Faster and tougher, but it needs room to turn round.',
    mass: 9.1, hp: 122, vmax: 88, vback: 24, vside: 26, climb: 11.5, sink: 10, tilt: 29, turn: 1.35, lift: 2.0, legs: 2.05, len: 14.6, span: 6.2, heat: 0.88, seek: 20, seekG: 38 * Math.PI / 180, msl: 2, flr: 6, load: { heat: 2, agm: 6, rkt: 42, bomb: 0 }, gun: 'chin',
    rotor: { r: 7.0, n: 5, c: 0.46, y: 2.02, z: -0.2, rpm: 270 }, tail: { r: 1.18, n: 5, c: 0.2, x: 0.4, y: 1.42, z: 7.6, rpm: 1250 }, chin: { at: [0, -1.28, -4.7], len: 1.55, side: 105, up: 34, down: 55 }
  }
};
for (const k in HELIS) { const h = HELIS[k]; h.id = k; h.kind = 'heli'; h.size = [h.len, h.span, 3.4]; }
