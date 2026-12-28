/* The jets: how each one flies. Every number here can be tuned on its own; sim.js turns them into forces.

   vc     corner speed (m/s): the slowest speed at which it can pull gMax. This is where it turns tightest.
   gMax   most G the flight computer allows.          gHard  with the limiter off (the "hard pull").
   ab,mil push from the engines per kg (m/s2) with afterburner and at full dry power.
   vmax   top speed at sea level (m/s) on afterburner.
   bleed  speed lost per second (m/s2) while pulling gMax at vc: low = keeps its speed in a turn.
   roll   roll rate (deg/s).   aMax / aHard  how far (deg) the nose can point away from where it is going, normally / limiter off.
   snap   how quickly it answers the stick (seconds, less is quicker).
   heat   how bright it is to a heat-seeker (1 = normal).   seek  how far off the nose (deg) its missiles can lock.
   hp, len, span (m), msl (missiles carried), flr (flare bursts), gun (see GUNS). */
'use strict';
const GUNS = {
  // v: speed out of the barrel, drag: how fast the air slows a shell down (share of its speed per metre), reach: as far as it is worth firing
  vulcan: { n: '20 mm cannon', rof: 58, v: 1050, dmg: 7.6, spread: 0.0036, ammo: 520, life: 1.7, drag: 0.00062, reach: 1000 },
  revolver: { n: '27 mm cannon', rof: 32, v: 1080, dmg: 13.2, spread: 0.003, ammo: 300, life: 1.75, drag: 0.00056, reach: 1050 },
  twin: { n: 'twin 30 mm cannon', rof: 30, v: 940, dmg: 15.8, spread: 0.0046, ammo: 280, life: 1.8, drag: 0.0005, reach: 950 },
  coil: { n: 'coilgun', rof: 24, v: 1900, dmg: 14.5, spread: 0.0018, ammo: 260, life: 1.1, coil: true, drag: 0.0005, reach: 1300 },
  sting: { n: 'light cannon', rof: 40, v: 1050, dmg: 5.5, spread: 0.0055, ammo: 400, life: 1.5, drag: 0.0007, reach: 850 }
};
const JETS = {
  // ---- modern ----
  ocelot: { n: 'Ocelot', role: 'Light fighter', side: 'cats', gen: 'Modern', blurb: 'Small, single engine, turns inside almost anything. The one to learn on.',
    vc: 172, gMax: 9.2, gHard: 10.8, ab: 12.6, mil: 7.8, vmax: 395, bleed: 19.5, roll: 285, aMax: 24, aHard: 48, snap: 0.13, heat: 0.9, seek: 15, hp: 96, len: 14.8, span: 10.2, msl: 4, flr: 5, gun: 'vulcan' },
  caracal: { n: 'Caracal', role: 'Air superiority', side: 'cats', gen: 'Modern', blurb: 'Two huge engines and a big wing. Climbs like a rocket and keeps its speed in a fight.',
    vc: 187, gMax: 9, gHard: 10.4, ab: 14.6, mil: 9, vmax: 440, bleed: 18.4, roll: 225, aMax: 25, aHard: 46, snap: 0.17, heat: 1.2, seek: 15, hp: 116, len: 19.2, span: 13.2, msl: 6, flr: 5, gun: 'vulcan' },
  lynx: { n: 'Lynx', role: 'Carrier fighter', side: 'cats', gen: 'Modern', blurb: 'Points its nose anywhere, at any speed. Loses speed doing it, so make the shot count.',
    vc: 164, gMax: 8.2, gHard: 9.8, ab: 12, mil: 7.8, vmax: 380, bleed: 22.5, roll: 240, aMax: 33, aHard: 62, snap: 0.13, heat: 1.05, seek: 17, hp: 110, len: 17.2, span: 12.4, msl: 6, flr: 6, gun: 'vulcan' },
  jackal: { n: 'Jackal', role: 'Interceptor', side: 'hounds', gen: 'Modern', blurb: 'A slim delta wing. Very fast, snaps round once, then needs room to get its speed back.',
    vc: 167, gMax: 9.3, gHard: 10.8, ab: 11.9, mil: 7.4, vmax: 425, bleed: 26, roll: 300, aMax: 28, aHard: 50, snap: 0.13, heat: 0.95, seek: 14, hp: 92, len: 15, span: 9, msl: 4, flr: 5, gun: 'revolver' },
  mastiff: { n: 'Mastiff', role: 'Heavy fighter', side: 'hounds', gen: 'Modern', blurb: 'Big, tough and heavily armed, with nozzles that swing it round on the spot.',
    vc: 184, gMax: 8.8, gHard: 10.2, ab: 13.8, mil: 8.6, vmax: 420, bleed: 20.5, roll: 205, aMax: 29, aHard: 78, snap: 0.18, heat: 1.25, seek: 17, hp: 128, len: 21, span: 14.4, msl: 8, flr: 6, gun: 'twin', tvc: 1 },
  // ---- near future ----
  margay: { n: 'Margay', role: 'Stealth fighter', side: 'cats', gen: 'Near future', blurb: 'Hard to lock, locks you from far off its nose, and turns on thrust alone when the air gives up.',
    vc: 176, gMax: 9.6, gHard: 11.2, ab: 14.2, mil: 10, vmax: 455, bleed: 18.2, roll: 265, aMax: 29, aHard: 80, snap: 0.13, heat: 0.62, seek: 34, hp: 100, len: 17.6, span: 12.6, msl: 6, flr: 6, gun: 'revolver', tvc: 1 },
  smilodon: { n: 'Smilodon', role: 'Coilgun fighter', side: 'cats', gen: 'Near future', blurb: 'Forward-swept wings round a coilgun that reaches the target almost at once.',
    vc: 170, gMax: 10, gHard: 11.6, ab: 13.6, mil: 9.2, vmax: 430, bleed: 21, roll: 310, aMax: 30, aHard: 66, snap: 0.11, heat: 0.95, seek: 20, hp: 104, len: 17, span: 12, msl: 4, flr: 6, gun: 'coil' },
  cerberus: { n: 'Cerberus', role: 'Command fighter', side: 'hounds', gen: 'Near future', blurb: 'The Hounds\' newest. Fast, quiet, and it never hunts alone.',
    vc: 178, gMax: 9.8, gHard: 11.4, ab: 14.8, mil: 10.2, vmax: 465, bleed: 17.8, roll: 260, aMax: 30, aHard: 82, snap: 0.13, heat: 0.7, seek: 34, hp: 118, len: 19.4, span: 13.6, msl: 8, flr: 7, gun: 'coil', tvc: 1 },
  whippet: { n: 'Whippet', role: 'Drone', side: 'hounds', gen: 'Near future', blurb: 'No pilot, so nothing to black out.', drone: true,
    vc: 158, gMax: 12, gHard: 13, ab: 13, mil: 9.5, vmax: 400, bleed: 23, roll: 360, aMax: 26, aHard: 40, snap: 0.09, heat: 0.55, seek: 14, hp: 42, len: 8.6, span: 7.2, msl: 2, flr: 2, gun: 'sting' }
};
for (const k in JETS) {
  const j = JETS[k]; j.id = k; j.aMaxR = j.aMax * DEG; j.aHardR = j.aHard * DEG; j.rollR = j.roll * DEG;
  // what its drag has to be for thrust and drag to balance at vmax
  j.cd0 = j.ab * thrustAt(0, j.vmax) / (j.vmax * j.vmax * waveDrag(j.vmax / SOUND));
}
// jet engines push a little harder with speed and less in thin air
function thrustAt(h, v) { return Math.pow(airAt(h), 0.72) * (0.9 + 0.28 * Math.min(1.3, v / SOUND)); }
// drag climbs steeply around the speed of sound
function waveDrag(m) { return 1 + 1.05 * ss(0.88, 1.12, m) + 0.15 * Math.max(0, m - 1.1); }
