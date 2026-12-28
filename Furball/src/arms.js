/* Everything that shoots, as numbers. Tune here; sim.js moves what comes out of them.

   GUNS     streams of small shells. n: name, rof: shells a second, v: speed out of the barrel, dmg: what one does to an aircraft,
            pen: millimetres of armour it goes through up close, drag: how fast the air slows a shell (share of its speed per metre),
            reach: as far as it is worth firing, life: seconds until it is forgotten, ammo: how many before it has to wait.
   ROUNDS   what a tank's gun fires, one at a time. drop: metres per second squared, he: goes off on what it hits (r: how far that reaches,
            blast: millimetres of armour the blast itself gets through).
   MISSILES anything that flies on its own: heat-seekers, guided missiles, rockets, bombs. */
'use strict';
const GUNS = {
  vulcan: { n: '20 mm cannon', rof: 58, v: 1050, dmg: 7.6, spread: 0.0036, ammo: 520, life: 1.7, drag: 0.00062, reach: 1000, pen: 46 },
  revolver: { n: '27 mm cannon', rof: 32, v: 1080, dmg: 13.2, spread: 0.003, ammo: 300, life: 1.75, drag: 0.00056, reach: 1050, pen: 62 },
  twin: { n: 'twin 30 mm cannon', rof: 30, v: 940, dmg: 15.8, spread: 0.0046, ammo: 280, life: 1.8, drag: 0.0005, reach: 950, pen: 68 },
  coil: { n: 'coilgun', rof: 24, v: 1900, dmg: 14.5, spread: 0.0018, ammo: 260, life: 1.1, coil: true, drag: 0.0005, reach: 1300, pen: 110 },
  sting: { n: 'light cannon', rof: 40, v: 1050, dmg: 5.5, spread: 0.0055, ammo: 400, life: 1.5, drag: 0.0007, reach: 850, pen: 36 }
};
// shells drop faster than they really would: guns are for close up
const SHELL_G = G0 * 2.2;
const MISSILES = {
  heat: { n: 'heat-seeker', guide: 'heat', boost: 2.5, push: 285, lag: 0.17, gMax: 31, cd: 0.000072, life: 12, near: 9.5, gimbal: 68 * DEG, turn: 0.00066, slow: 190 }
};
