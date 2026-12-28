/* The tanks, as numbers: how they drive, what they shoot, and their shape. The same shape is what shells hit (armour.js), what the hit picture
   shows, and what tools/make-tanks.mjs builds the model round, so what you see is what you aim at.

   Metres, seconds, degrees, millimetres of armour. Heights count from the ground. x right, z towards the back, so the front is at -z.
   mass (t), hp: engine per tonne, vmax / vrev (m/s), turn: how fast it spins on the spot (deg/s), grip: how well it holds a slope.
   size: [length, width of the hull, height], gauge: between the middles of the tracks, belt: width of a track, wheels: where the road wheels stand, rw: their radius.
   side: the hull seen from the side, going round [z, y, armour, name of the plate], tub: half its width between the tracks, deck: half its width above them,
         split: the height where one becomes the other, flank / sponson: armour of those sides.
   turret: at [z, y0, y1]: where it turns and from where to where it reaches; ring: half of it seen from above, front to back [x, z, armour, slope, name]; roof.
   gun: at [z, y] from the turret's middle, len: how far the muzzle is from there, up / down: how far it lifts, mantlet [half width, y0, y1, armour].
   rounds: what it carries (ROUNDS), load: seconds to reload, slew / lift: how fast turret and gun move (deg/s).
   inside: what is in there [name, kind, in the turret?, x0, y0, z0, x1, y1, z1]. Kinds: crew, ammo, engine, gears, fuel, breech, ring. */
'use strict';
const ROUNDS = {
  // pen: up close, drop: per second squared, drag: like a small shell's. he: r how far the blast reaches, dmg to aircraft, blast: armour it gets through
  ap120: { n: 'Armour-piercing', k: 'ap', v: 1550, pen: 430, drag: 0.000055, cal: 120, hurt: 1.15, load: 1 }, he120: { n: 'High explosive', k: 'he', v: 940, pen: 46, drag: 0.00016, cal: 120, hurt: 1, load: 1, he: { r: 10, dmg: 160, blast: 42 } },
  ap130: { n: 'Armour-piercing', k: 'ap', v: 1590, pen: 475, drag: 0.000055, cal: 130, hurt: 1.3, load: 1 }, he130: { n: 'High explosive', k: 'he', v: 920, pen: 52, drag: 0.00016, cal: 130, hurt: 1.1, load: 1, he: { r: 11.5, dmg: 180, blast: 48 } },
  ap90: { n: 'Armour-piercing', k: 'ap', v: 1380, pen: 300, drag: 0.00007, cal: 90, hurt: 0.85, load: 1 }, he90: { n: 'High explosive', k: 'he', v: 880, pen: 36, drag: 0.00018, cal: 90, hurt: 0.8, load: 1, he: { r: 7.5, dmg: 110, blast: 30 } }
};
const TANKS = {
  manul: {
    n: 'Manul', role: 'Battle tank', side_: 'cats', blurb: 'Low, round-shouldered and grumpy. Its cheeks stop nearly everything; the plate under its nose does not.',
    mass: 56, hp: 23.5, vmax: 18.5, vrev: 8.5, turn: 46, grip: 0.85, size: [6.9, 3.5, 2.42], gauge: 2.78, belt: 0.62, wheels: [-2.45, -1.58, -0.71, 0.16, 1.03, 1.90, 2.72], rw: 0.34, front: [-3.18, 0.72, 0.31], back: [3.28, 0.70, 0.33],
    side: [[-2.72, 0.42, 45, 'Belly'], [-3.45, 0.96, 250, 'Lower front plate'], [-1.72, 1.52, 135, 'Upper front plate'], [3.28, 1.60, 32, 'Deck'], [3.45, 1.12, 40, 'Rear plate'], [3.05, 0.45, 40, 'Rear plate']], tub: 1.06, deck: 1.72, split: 1.04, flank: 62, sponson: 58, skirt: 12,
    turret: { at: [-0.35, 1.58, 2.36], roof: 38, floor: 30, ring: [[0.44, -1.62, 340, 8, 'Turret front'], [1.38, -1.02, 510, 32, 'Turret cheek'], [1.52, 0.62, 125, 14, 'Turret side'], [1.18, 2.12, 82, 8, 'Turret rear side'], [0, 2.12, 45, 0, 'Turret rear']] }, cupola: [0.55, 0.5, 0.33, 0.22, 70],
    gun: { at: [-1.62, 1.95], len: 5.25, bore: 0.085, up: 20, down: 9, mantlet: [0.46, 1.70, 2.22, 330] }, rounds: ['ap120', 'he120'], ammo: [28, 12], load: 6.4, slew: 38, lift: 24,
    inside: [['Driver', 'crew', 0, -0.35, 0.55, -2.30, 0.35, 1.35, -1.45], ['Gunner', 'crew', 1, 0.32, 1.00, -0.95, 0.92, 2.15, -0.15], ['Commander', 'crew', 1, 0.32, 1.15, 0.05, 0.92, 2.30, 0.80], ['Loader', 'crew', 1, -0.95, 1.00, -0.55, -0.32, 2.15, 0.35], ['Ammunition', 'ammo', 1, -0.98, 1.72, 1.20, 0.98, 2.22, 1.98], ['Ammunition', 'ammo', 0, -1.00, 0.58, -2.35, -0.48, 1.32, -1.45], ['Engine', 'engine', 0, -0.82, 0.58, 1.55, 0.82, 1.42, 2.72], ['Gearbox', 'gears', 0, -0.90, 0.52, 2.74, 0.90, 1.22, 3.18], ['Fuel', 'fuel', 0, -1.62, 1.08, 0.95, -1.08, 1.50, 2.45], ['Fuel', 'fuel', 0, 1.08, 1.08, 0.95, 1.62, 1.50, 2.45], ['Gun breech', 'breech', 1, -0.22, 1.74, -1.45, 0.22, 2.16, -0.35], ['Turret drive', 'ring', 0, -0.95, 1.40, -1.35, 0.95, 1.56, 0.60]]
  },
  rottweiler: {
    n: 'Rottweiler', role: 'Heavy tank', side_: 'hounds', blurb: 'Bigger gun, thicker head. It keeps its shells right under the crew, so make the first shot count.',
    mass: 63, hp: 19.5, vmax: 16.2, vrev: 6.5, turn: 38, grip: 0.85, size: [7.3, 3.66, 2.52], gauge: 2.92, belt: 0.66, wheels: [-2.72, -1.78, -0.84, 0.10, 1.04, 1.98, 2.86], rw: 0.36, front: [-3.36, 0.76, 0.33], back: [3.46, 0.74, 0.35],
    side: [[-2.85, 0.42, 45, 'Belly'], [-3.66, 1.02, 238, 'Lower front plate'], [-2.02, 1.60, 150, 'Upper front plate'], [3.45, 1.66, 35, 'Deck'], [3.64, 1.15, 45, 'Rear plate'], [3.2, 0.45, 45, 'Rear plate']], tub: 1.10, deck: 1.80, split: 1.08, flank: 72, sponson: 66, skirt: 14,
    turret: { at: [-0.30, 1.64, 2.44], roof: 42, floor: 30, ring: [[0.40, -1.80, 380, 12, 'Turret front'], [1.62, -0.92, 560, 40, 'Turret cheek'], [1.62, 0.95, 110, 20, 'Turret side'], [1.05, 1.92, 80, 12, 'Turret rear side'], [0, 1.92, 50, 0, 'Turret rear']] }, cupola: [-0.55, 0.45, 0.34, 0.22, 80],
    gun: { at: [-1.80, 1.99], len: 5.75, bore: 0.092, up: 15, down: 6, mantlet: [0.42, 1.74, 2.26, 370] }, rounds: ['ap130', 'he130'], ammo: [22, 10], load: 7.6, slew: 32, lift: 20,
    inside: [['Driver', 'crew', 0, -0.35, 0.55, -2.55, 0.35, 1.38, -1.70], ['Gunner', 'crew', 1, -0.98, 1.05, -0.85, -0.34, 2.18, -0.05], ['Commander', 'crew', 1, 0.34, 1.05, -0.55, 0.98, 2.32, 0.30], ['Ammunition', 'ammo', 0, -0.86, 0.50, -0.90, 0.86, 0.84, 0.72], ['Ammunition', 'ammo', 0, 0.45, 0.58, -2.50, 1.02, 1.32, -1.65], ['Engine', 'engine', 0, -0.85, 0.58, 1.65, 0.85, 1.48, 2.85], ['Gearbox', 'gears', 0, -0.95, 0.52, 2.88, 0.95, 1.25, 3.34], ['Fuel', 'fuel', 0, -1.70, 1.12, 0.60, -1.14, 1.56, 2.30], ['Fuel', 'fuel', 0, 1.14, 1.12, 0.60, 1.70, 1.56, 2.30], ['Gun breech', 'breech', 1, -0.24, 1.78, -1.62, 0.24, 2.22, -0.40], ['Turret drive', 'ring', 0, -1.00, 1.46, -1.40, 1.00, 1.62, 0.75]]
  },
  munchkin: {
    n: 'Munchkin', role: 'Light tank', side_: 'cats', blurb: 'Short legs, quick feet. Nothing on it stops a tank shell, so be somewhere else when one arrives.',
    mass: 21, hp: 31, vmax: 21.5, vrev: 11, turn: 62, grip: 0.95, size: [5.4, 2.85, 2.18], gauge: 2.26, belt: 0.46, wheels: [-1.92, -1.10, -0.28, 0.54, 1.36, 2.12], rw: 0.31, front: [-2.50, 0.66, 0.27], back: [2.62, 0.64, 0.28],
    side: [[-2.15, 0.40, 20, 'Belly'], [-2.72, 0.86, 48, 'Lower front plate'], [-1.30, 1.36, 42, 'Upper front plate'], [2.58, 1.42, 15, 'Deck'], [2.72, 1.02, 20, 'Rear plate'], [2.4, 0.42, 20, 'Rear plate']], tub: 0.88, deck: 1.40, split: 0.94, flank: 26, sponson: 26, skirt: 0,
    turret: { at: [-0.10, 1.40, 2.10], roof: 18, floor: 15, ring: [[0.36, -1.18, 80, 20, 'Turret front'], [0.98, -0.72, 62, 32, 'Turret cheek'], [1.10, 0.35, 34, 22, 'Turret side'], [0.82, 1.42, 26, 12, 'Turret rear side'], [0, 1.42, 22, 0, 'Turret rear']] }, cupola: [0.42, 0.35, 0.28, 0.2, 25],
    gun: { at: [-1.18, 1.74], len: 4.1, bore: 0.062, up: 20, down: 10, mantlet: [0.36, 1.52, 1.96, 85] }, rounds: ['ap90', 'he90'], ammo: [32, 14], load: 4.3, slew: 52, lift: 34,
    inside: [['Driver', 'crew', 0, -0.62, 0.52, -1.95, -0.05, 1.22, -1.20], ['Gunner', 'crew', 1, 0.24, 0.90, -0.75, 0.76, 1.95, -0.05], ['Commander', 'crew', 1, 0.24, 1.00, 0.10, 0.76, 2.05, 0.70], ['Ammunition', 'ammo', 1, -0.75, 1.50, 0.62, 0.75, 1.95, 1.32], ['Ammunition', 'ammo', 0, -0.80, 0.55, -0.90, -0.30, 1.05, 0.30], ['Engine', 'engine', 0, 0.10, 0.52, -2.05, 0.80, 1.15, -1.05], ['Gearbox', 'gears', 0, -0.75, 0.48, -2.42, 0.75, 0.92, -2.08], ['Fuel', 'fuel', 0, -0.80, 0.55, 1.45, 0.80, 1.10, 2.25], ['Gun breech', 'breech', 1, -0.18, 1.56, -1.05, 0.18, 1.92, -0.15], ['Turret drive', 'ring', 0, -0.75, 1.26, -0.85, 0.75, 1.38, 0.65]]
  },
  dachshund: {
    n: 'Dachshund', role: 'Light tank', side_: 'hounds', blurb: 'Long, low and hard to spot behind a hedge. Digs in, waits, and bites ankles.',
    mass: 23, hp: 28, vmax: 20, vrev: 9.5, turn: 50, grip: 0.95, size: [6.5, 2.9, 1.98], gauge: 2.32, belt: 0.46, wheels: [-2.45, -1.72, -0.99, -0.26, 0.47, 1.20, 1.93, 2.62], rw: 0.29, front: [-3.05, 0.62, 0.26], back: [3.14, 0.62, 0.27],
    side: [[-2.62, 0.38, 20, 'Belly'], [-3.26, 0.80, 52, 'Lower front plate'], [-1.45, 1.26, 45, 'Upper front plate'], [3.12, 1.32, 15, 'Deck'], [3.27, 0.96, 20, 'Rear plate'], [2.95, 0.40, 20, 'Rear plate']], tub: 0.90, deck: 1.42, split: 0.90, flank: 28, sponson: 26, skirt: 0,
    turret: { at: [0.55, 1.30, 1.92], roof: 18, floor: 15, ring: [[0.34, -1.25, 85, 24, 'Turret front'], [1.05, -0.62, 66, 38, 'Turret cheek'], [1.08, 0.45, 34, 26, 'Turret side'], [0.74, 1.30, 26, 14, 'Turret rear side'], [0, 1.30, 22, 0, 'Turret rear']] }, cupola: [-0.40, 0.30, 0.27, 0.18, 25],
    gun: { at: [-1.25, 1.60], len: 4.35, bore: 0.062, up: 18, down: 7, mantlet: [0.34, 1.40, 1.80, 90] }, rounds: ['ap90', 'he90'], ammo: [30, 12], load: 4.7, slew: 46, lift: 30,
    inside: [['Driver', 'crew', 0, -0.35, 0.50, -2.30, 0.30, 1.15, -1.50], ['Gunner', 'crew', 1, -0.78, 0.85, -0.80, -0.26, 1.80, -0.10], ['Commander', 'crew', 1, 0.24, 0.90, -0.40, 0.76, 1.88, 0.35], ['Ammunition', 'ammo', 0, -0.72, 0.46, -0.10, 0.72, 0.76, 1.20], ['Ammunition', 'ammo', 1, -0.66, 1.40, 0.60, 0.66, 1.80, 1.20], ['Engine', 'engine', 0, -0.72, 0.52, 1.75, 0.72, 1.20, 2.62], ['Gearbox', 'gears', 0, -0.78, 0.48, 2.64, 0.78, 1.00, 3.02], ['Fuel', 'fuel', 0, 0.36, 0.52, -2.35, 0.85, 1.10, -1.45], ['Gun breech', 'breech', 1, -0.18, 1.44, -1.12, 0.18, 1.78, -0.20], ['Turret drive', 'ring', 0, -0.75, 1.18, -0.20, 0.75, 1.29, 1.25]]
  },
  birder: {
    n: 'Birder', role: 'Anti-aircraft tank', side_: 'cats', blurb: 'Sits still, stares at the sky, chatters its teeth. Two fast cannons and four small heat-seekers.',
    mass: 38, hp: 22, vmax: 16.5, vrev: 7.5, turn: 44, grip: 0.85, size: [6.4, 3.3, 3.05], gauge: 2.62, belt: 0.56, wheels: [-2.25, -1.40, -0.55, 0.30, 1.15, 2.00, 2.60], rw: 0.33, front: [-2.95, 0.70, 0.30], back: [3.05, 0.68, 0.31],
    side: [[-2.52, 0.42, 25, 'Belly'], [-3.20, 0.92, 60, 'Lower front plate'], [-1.55, 1.46, 55, 'Upper front plate'], [3.05, 1.52, 20, 'Deck'], [3.2, 1.08, 25, 'Rear plate'], [2.82, 0.45, 25, 'Rear plate']], tub: 1.00, deck: 1.62, split: 1.00, flank: 32, sponson: 30, skirt: 0,
    turret: { at: [-0.05, 1.50, 2.70], roof: 16, floor: 15, ring: [[0.62, -1.10, 34, 10, 'Turret front'], [0.96, -0.75, 32, 14, 'Turret cheek'], [0.98, 0.70, 24, 8, 'Turret side'], [0.80, 1.35, 22, 6, 'Turret rear side'], [0, 1.35, 20, 0, 'Turret rear']] }, cupola: [0, 0.2, 0.3, 0.2, 20],
    gun: { at: [-0.15, 2.18], len: 3.3, bore: 0.03, up: 84, down: 6, twin: 1.32, mantlet: null }, stream: 'flak', sam: 4, load: 0, slew: 88, lift: 70, eye: 0.25,
    inside: [['Driver', 'crew', 0, -0.35, 0.52, -2.15, 0.35, 1.28, -1.35], ['Gunner', 'crew', 1, -0.60, 1.00, -0.55, -0.05, 2.20, 0.20], ['Commander', 'crew', 1, 0.05, 1.05, -0.50, 0.62, 2.40, 0.25], ['Ammunition', 'ammo', 1, -0.85, 1.55, 0.35, 0.85, 2.15, 1.15], ['Engine', 'engine', 0, -0.80, 0.56, 1.45, 0.80, 1.38, 2.50], ['Gearbox', 'gears', 0, -0.86, 0.50, 2.52, 0.86, 1.16, 2.95], ['Fuel', 'fuel', 0, -0.90, 0.55, -1.20, -0.45, 1.20, 0.60], ['Turret drive', 'ring', 0, -0.85, 1.32, -0.95, 0.85, 1.48, 0.85]]
  },
  pointer: {
    n: 'Pointer', role: 'Anti-aircraft tank', side_: 'hounds', blurb: 'Freezes, lifts its nose at anything with wings, and does not let go.',
    mass: 40, hp: 20, vmax: 15.5, vrev: 6.5, turn: 40, grip: 0.85, size: [6.7, 3.4, 3.1], gauge: 2.70, belt: 0.58, wheels: [-2.45, -1.55, -0.65, 0.25, 1.15, 2.05, 2.75], rw: 0.34, front: [-3.08, 0.72, 0.31], back: [3.20, 0.70, 0.32],
    side: [[-2.65, 0.42, 25, 'Belly'], [-3.36, 0.96, 65, 'Lower front plate'], [-1.80, 1.50, 58, 'Upper front plate'], [3.18, 1.56, 20, 'Deck'], [3.35, 1.10, 25, 'Rear plate'], [2.95, 0.45, 25, 'Rear plate']], tub: 1.02, deck: 1.66, split: 1.02, flank: 34, sponson: 32, skirt: 0,
    turret: { at: [0.10, 1.54, 2.72], roof: 16, floor: 15, ring: [[0.55, -1.30, 36, 22, 'Turret front'], [1.02, -0.70, 34, 24, 'Turret cheek'], [1.04, 0.80, 24, 14, 'Turret side'], [0.70, 1.45, 22, 10, 'Turret rear side'], [0, 1.45, 20, 0, 'Turret rear']] }, cupola: [0, 0.3, 0.3, 0.2, 20],
    gun: { at: [-0.20, 2.20], len: 3.4, bore: 0.03, up: 82, down: 5, twin: 1.40, mantlet: null }, stream: 'flak', sam: 4, load: 0, slew: 80, lift: 64, eye: 0.25,
    inside: [['Driver', 'crew', 0, -0.35, 0.52, -2.30, 0.35, 1.30, -1.50], ['Gunner', 'crew', 1, 0.05, 1.00, -0.60, 0.62, 2.25, 0.15], ['Commander', 'crew', 1, -0.62, 1.05, -0.55, -0.05, 2.45, 0.20], ['Ammunition', 'ammo', 1, -0.85, 1.58, 0.40, 0.85, 2.18, 1.22], ['Engine', 'engine', 0, -0.82, 0.56, 1.60, 0.82, 1.42, 2.62], ['Gearbox', 'gears', 0, -0.88, 0.50, 2.64, 0.88, 1.20, 3.08], ['Fuel', 'fuel', 0, 0.45, 0.55, -1.30, 0.92, 1.25, 0.70], ['Turret drive', 'ring', 0, -0.88, 1.36, -0.85, 0.88, 1.52, 1.00]]
  }
};
for (const k in TANKS) { const t = TANKS[k]; t.id = k; t.kind = 'tank'; t.cg = 1.1; t.len = t.size[0]; t.span = t.size[1]; t.flr = 0; t.msl = t.sam || 0; t.crew = t.inside.filter(m => m[1] === 'crew').length; t.side = t.side; t.team = t.side_ === 'cats' ? 0 : 1; }
