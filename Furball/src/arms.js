/* Everything that shoots, as numbers. Tune here; sim.js moves what comes out of them.

   GUNS     streams of small shells. n: name, rof: shells a second, v: speed out of the barrel, dmg: what one does to an aircraft,
            pen: millimetres of armour it goes through up close, drag: how fast the air slows a shell (share of its speed per metre),
            reach: as far as it is worth firing, life: seconds until it is forgotten, ammo: how many before it has to wait.
   (what a tank's big gun fires is with the tanks: ROUNDS in tanks.js)
   MISSILES anything that flies on its own: heat-seekers, guided missiles, rockets, bombs. */
'use strict';
const GUNS = {
  vulcan: { n: '20 mm cannon', rof: 58, v: 1050, dmg: 7.6, spread: 0.0036, ammo: 520, life: 1.7, drag: 0.00062, reach: 1000, pen: 46 },
  revolver: { n: '27 mm cannon', rof: 32, v: 1080, dmg: 13.2, spread: 0.003, ammo: 300, life: 1.75, drag: 0.00056, reach: 1050, pen: 62 },
  twin: { n: 'twin 30 mm cannon', rof: 30, v: 940, dmg: 15.8, spread: 0.0046, ammo: 280, life: 1.8, drag: 0.0005, reach: 950, pen: 68 },
  coil: { n: 'coilgun', rof: 24, v: 1900, dmg: 14.5, spread: 0.0018, ammo: 260, life: 1.1, coil: true, drag: 0.0005, reach: 1300, pen: 110 },
  sting: { n: 'light cannon', rof: 40, v: 1050, dmg: 5.5, spread: 0.0055, ammo: 400, life: 1.5, drag: 0.0007, reach: 850, pen: 36 },
  // anti-aircraft tanks, and the gun under a helicopter's chin
  flak: { n: 'twin 35 mm cannon', rof: 18, v: 1180, dmg: 13, spread: 0.0042, ammo: 320, life: 3.2, drag: 0.00042, reach: 2300, pen: 74 },
  chin: { n: '30 mm chin gun', rof: 10.5, v: 860, dmg: 11, spread: 0.0045, ammo: 300, life: 3.2, drag: 0.00055, reach: 1500, pen: 62 }
};
// shells drop faster than they really would: guns are for close up
const SHELL_G = G0 * 2.2;
const MISSILES = {
  heat: { n: 'heat-seeker', s: 'AIR', guide: 'heat', boost: 2.5, push: 285, lag: 0.17, gMax: 31, cd: 0.000072, life: 12, near: 9.5, gimbal: 68 * DEG, turn: 0.00066, slow: 190 },
  /* For the ground. guide: 'spot' flies to whatever was locked, 'free' goes where it was pointed, 'drop' falls. pen: millimetres of armour the warhead
     gets through when it hits a tank squarely, boom: what it does to everything inside then, gap: seconds between two of them, row: they go on leaving while
     the button is held, fill: seconds until somebody has hung up new ones, by: how many at a time
     he: the blast. r: how far it reaches (m), dmg: to aircraft, blast: armour it gets through right beside it, fall: metres until only a third of that is left,
     wreck: to houses, wide: how far houses, walls and trees feel it, size: how big it looks and sounds */
  agm: { n: 'ground missile', s: 'AGM', guide: 'spot', boost: 3.4, push: 170, lag: 0.10, gMax: 24, cd: 0.00011, life: 24, gimbal: 80 * DEG, turn: 0.0014, slow: 60, pen: 860, hurt: 1.2, boom: 62, he: { r: 8, dmg: 150, blast: 46, size: 1 }, gap: 0.8, fill: 38, by: 1 },
  rkt: { n: 'rockets', s: 'RKT', guide: 'free', boost: 0.95, push: 520, lag: 0.1, gMax: 1, cd: 0.0003, life: 7, gimbal: 9, turn: 0, slow: 0, spread: 0.0075, pen: 250, hurt: 1, boom: 20, he: { r: 8.5, dmg: 95, blast: 56, size: 0.75 }, gap: 0.09, row: true, fill: 11, by: 7 },
  bomb: { n: 'bombs', s: 'BOMB', guide: 'drop', boost: 0, push: 0, lag: 0.1, gMax: 1, cd: 0.00002, life: 40, gimbal: 9, turn: 0, slow: 0, pen: 0, hurt: 1, he: { r: 72, dmg: 700, blast: 520, fall: 10, size: 5, wreck: 3600, wide: 40 }, gap: 0.12, row: true, fill: 30, by: 1 }
};
/* What an aircraft takes along to a battle on the ground. It is one of these, chosen before it takes off: a jet has room for one kind of weapon, a
   helicopter for two. (How many of each: `kits` in jets.js, `sets` in helis.js.) n: name, d: what it is good for */
const KITS = {
  mix: { n: 'Mixed', d: 'Guided missiles for tanks, rockets for everything else.' }, hunt: { n: 'Tank hunter', d: 'Guided missiles on every hook, and nothing else.' }, agm: { n: 'Guided missiles', d: 'They lock from far away and find their own way.' },
  bomb: { n: 'Bombs', d: 'The biggest bang there is: one ends everything round it. Hold the button to drop a whole row. You have to fly right over them.' }, rkt: { n: 'Rockets', d: 'A whole salvo on one pass. Best against light armour.' }, air: { n: 'Air to air', d: 'Only heat-seekers: keep their aircraft off your side.' }
};
// what can be picked in a battle on the ground, in the order of the keys, and how near and how far a ground missile locks (further when somebody has marked the target)
const LOADS = ['heat', 'agm', 'rkt', 'bomb'], GLOCK = { min: 350, max: 4200, marked: 5800, time: 1.3, cone: 17 * DEG };
