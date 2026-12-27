/* Wrong Floor: the scenes. The opening (your desk on the fourth floor at 11:52 pm, the lift that doesn't come, the wall
   that isn't there, waking up on Floor 0); the stairs down from Floor 0 (look back up them); the lift down from
   Floor -1 (something lands on its roof); and the lift up from Floor -2, which goes on up past every floor and opens on
   the roof of a car park in the rain.
   A scene is a timeline: camera keys (a smooth path through them; 'hold' stops there), events at given times, and
   captions. Main.js runs it in its 'scene' state and hands it an api (sets, floors, starting play); Space, Enter, Esc
   or the Skip button jump to its end. */
'use strict';
const Scenes = (() => {
  let cur = null;
  const CH = ['x', 'y', 'z', 'yaw', 'pitch', 'roll'];

  // ---- camera paths: cubic Hermite per channel; tangents from the neighbours, zero at the ends and 'hold' keys ----
  function prep(keys) {
    for (let i = 0; i < keys.length; i++) { const k = keys[i], p = keys[i - 1]; for (const c of CH) if (k[c] == null) k[c] = p ? p[c] : 0; }
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i], a = keys[i - 1], b = keys[i + 1]; k.m = {};
      for (const c of CH) k.m[c] = !a || !b || k.hold ? 0 : (b[c] - a[c]) / (b.t - a.t);
    }
    return keys;
  }
  function sample(keys, t) {
    if (t <= keys[0].t) return keys[0];
    const last = keys[keys.length - 1]; if (t >= last.t) return last;
    let i = 0; while (keys[i + 1].t < t) i++;
    const a = keys[i], b = keys[i + 1], h = b.t - a.t, s = (t - a.t) / h, s2 = s * s, s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2, o = {};
    for (const c of CH) o[c] = h00 * a[c] + h10 * h * a.m[c] + h01 * b[c] + h11 * h * b.m[c];
    return o;
  }

  // ---- running one ----
  function start(name, api, opts = {}) {
    const sc = SCRIPTS[name](api, opts);
    cur = Object.assign({ name, t: 0, api, fired: 0, cap: -1, dist: 0, last: null, stepEvery: 0.62, surface: 'carpet' }, sc);
    cur.events = (cur.events || []).slice().sort((a, b) => a[0] - b[0]);
    if (cur.keys) prep(cur.keys);
    UI.skip(true);
    apply(0);
  }
  function apply(dt) {
    const S = cur, P = S.api.P, G = S.api.G;
    if (S.keys) {
      const k = sample(S.keys, S.t);
      // footsteps and a little bob, from how far the camera has moved along the ground
      if (S.last && dt > 0) {
        const d = Math.hypot(k.x - S.last.x, k.z - S.last.z);
        if (d / dt > 0.35 && !S.noSteps) { S.dist += d; if (S.dist > S.stepEvery) { S.dist = 0; Sound.step(S.surface, 0.25, false); } }
      }
      const bob = S.noSteps ? 0 : Math.sin(S.dist / S.stepEvery * Math.PI) * 0.018 * (S.last && dt > 0 && Math.hypot(k.x - S.last.x, k.z - S.last.z) / dt > 0.35 ? 1 : 0);
      P.x = k.x; P.z = k.z; P.eye = k.y + bob; P.yaw = k.yaw; P.pitch = k.pitch; G.roll = k.roll;
      S.last = { x: k.x, z: k.z };
    }
    while (S.fired < S.events.length && S.events[S.fired][0] <= S.t) { const e = S.events[S.fired++]; e[1](S); if (cur !== S) return; }
    // captions: one at a time
    const caps = S.captions || []; let c = -1;
    for (let i = 0; i < caps.length; i++) if (S.t >= caps[i][0] && S.t < caps[i][0] + caps[i][1]) c = i;
    if (c !== S.cap) { S.cap = c; UI.caption(c >= 0 ? caps[c][2] : null); }
    if (S.update) S.update(S, dt);
  }
  function tick(dt) {
    if (!cur) return;
    cur.t += dt;
    apply(dt);
    if (cur && cur.t >= cur.len) finish(false);
  }
  function finish(skipped) {
    const S = cur; if (!S) return;
    cur = null; UI.caption(null); UI.skip(false);
    if (S.end) S.end(S, skipped);
  }
  function skip() { if (cur && cur.t > 0.4) { Sound.duckAll(1, 0.01); finish(true); } }
  // jump ahead to t seconds in (playing together: this screen heard about the scene a moment late)
  function seek(t) { while (cur && cur.t < t && cur.t < cur.len) { cur.t += 0.05; apply(0.05); } }

  // ---- the scripts ----
  const SCRIPTS = {
    // your desk, the walk to the lift, the wall that isn't there
    intro(api) {
      const L = api.loadSet('office'), D = L.dressed, P = api.P, M = L.marks, s = M.seat, lean = M.lean;
      const desk = L.lamps.find(l => l.name === 'desk'), lob = L.lamps.filter(l => l.name && l.name.startsWith('lobby'));
      let buzz = -1, typing = null;
      return {
        len: 32,
        keys: [
          { t: 0, x: s.x, y: s.eye, z: s.z, yaw: 0.05, pitch: -0.1, roll: 0 },
          { t: 3.4, yaw: -0.05, pitch: -0.14 },
          { t: 5.3, yaw: 0.03, pitch: -0.12, hold: true },
          { t: 6.2, yaw: 0.44, pitch: -0.5 },
          { t: 7.9, yaw: 0.42, pitch: -0.47, hold: true },
          { t: 8.8, yaw: 0.25, pitch: -0.2 },
          { t: 9.8, y: 1.62, z: s.z + 0.2, yaw: 0.1, pitch: -0.05, hold: true },
          // round the desks, through the doorway, to the lifts
          { t: 11.0, x: s.x + 0.15, z: s.z + 0.55, yaw: -1.1, pitch: 0 },
          { t: 12.4, x: 4.4, z: 5.05, yaw: -1.75 },
          { t: 13.6, x: 5.25, z: 5.95, yaw: -2.55 },
          { t: 15.2, x: 5.3, z: 7.9, yaw: -2.9 },
          { t: 16.4, x: 6.75, z: 9.1, yaw: -2.55 },
          { t: 17.8, x: 7.7, z: 10.6, yaw: -1.85 },
          { t: 18.7, x: 8.75, z: 10.9, yaw: -1.571, pitch: -0.05, hold: true },
          { t: 19.1, pitch: -0.5 },
          { t: 19.7, pitch: -0.42, hold: true },
          { t: 20.9, x: 8.1, z: 10.9, pitch: 0.38, hold: true },
          { t: 22.6, pitch: 0.36, hold: true },
          // step back to the wall opposite, and lean on it
          { t: 25.0, x: lean.x + 0.2, pitch: 0.3 },
          { t: 26.0, x: lean.x, y: 1.57, pitch: 0.28, roll: -0.015, hold: true },
          { t: 27.0, x: lean.x - 0.1, y: 1.55, pitch: 0.34, roll: -0.02 },
          // ...and it isn't there
          { t: 27.6, x: 4.75, y: 1.3, pitch: 0.85, roll: 0.08 },
          { t: 28.4, x: 3.6, y: -0.3, pitch: 1.15, roll: 0.18 },
          { t: 29.6, x: 1.6, y: -4.2, pitch: 1.3, roll: 0.3 },
          { t: 32, x: -1, y: -11, pitch: 1.35, roll: 0.36 },
        ],
        captions: [
          [1.0, 3.8, 'Thursday, 11:52 pm.'],
          [6.3, 3.8, 'Fourth floor. Everyone else went home hours ago.'],
          [11.2, 3.2, 'Time to go home.'],
          [20.6, 3.6, 'The lift was taking its time.'],
          [25.6, 2.4, 'You leaned back against the wall.'],
          [28.9, 2.8, 'The wall wasn\'t there.'],
        ],
        events: [
          [0, () => { UI.fade(true, 0); UI.fade(false, 2.2); typing = Sound.play('typing', { gain: 0.55, send: 0.1, jitter: 0 }); }],
          [5.15, () => { if (typing && Sound.ctx) typing.gain.gain.setTargetAtTime(0, Sound.ctx.currentTime, 0.06); }],
          [5.25, () => { buzz = 0; Sound.play('phone_buzz', { gain: 0.7, jitter: 0 }); }],
          [6.65, () => Sound.play('phone_buzz', { gain: 0.6, jitter: 0 })],
          [8.3, () => { D.phoneObj.visible = false; }],
          [9.0, () => Sound.play('creak', { gain: 0.35, rate: 1.4, jitter: 0.1 })],
          [9.9, () => api.flicker(desk, 0.5)],
          [18.9, () => { D.button.uniforms.uPower.value = 2.4; Sound.play('light_on', { gain: 0.5, rate: 1.3 }); }],
          [19.9, () => D.floors[0].set('6', -1)], [21.0, () => D.floors[0].set('5', -1)],
          [22.4, () => D.floors[0].set('', 0)], [22.55, () => D.floors[0].set('5', 0)], [23.6, () => D.floors[1].set('', 0)], [23.75, () => D.floors[1].set('7', 0)],
          [25.9, () => { D.floors[0].set('0', 0); D.floors[1].set('0', 0); }],
          [26.4, () => { for (const l of lob) api.flicker(l, 0.9); }],
          [27.15, () => { Sound.play('whoosh', { gain: 0.9, jitter: 0 }); Sound.play('fall_air', { gain: 0.8, at: Sound.ctx ? Sound.ctx.currentTime + 0.3 : 0, jitter: 0 }); Sound.play('heart', { gain: 0.6, jitter: 0 }); }],
          [28.1, () => UI.fade(true, 1.6)],
          [30.9, () => { Sound.play('thud', { gain: 1.2, rate: 0.75, jitter: 0, send: 0.4 }); Sound.play('boom', { gain: 0.9, jitter: 0 }); Sound.play('static', { gain: 0.35, jitter: 0 }); }],
        ],
        update(S, dt) {
          if (buzz >= 0) { buzz += dt; const on = buzz < 2.8; D.phone.uniforms.uPower.value = on ? 1.1 : Math.max(0.25, 1.1 - (buzz - 2.8)); D.phoneObj.rotation.y = 0.25 + (on && buzz % 0.7 < 0.35 ? Math.sin(buzz * 90) * 0.04 : 0); }
          // the chair rolls back as you stand
          const c = smooth(9.0, 9.9, S.t); D.chair.position.z = 4.3 + c * 0.42; D.chair.rotation.y = c * 0.5;
        },
        end(S, skipped) { api.afterIntro(skipped); },
      };
    },
    // on the floor of the yellow rooms, looking up at a ceiling panel; sit up, look round, get up
    wake(api) {
      const L = api.G.L, st = L.start, fx = -Math.sin(st.yaw), fz = -Math.cos(st.yaw);
      const at = (back, o) => Object.assign({ x: st.x - fx * back, z: st.z - fz * back }, o);
      return {
        len: 10.4, noSteps: true,
        keys: [
          at(0.75, { t: 0, y: 0.16, yaw: st.yaw + 0.5, pitch: 1.5, roll: 0.32 }),
          at(0.75, { t: 2.6, y: 0.17, yaw: st.yaw + 0.45, pitch: 1.4, roll: 0.26, hold: true }),
          at(0.7, { t: 3.4, y: 0.2, pitch: 1.3, roll: 0.22 }),
          at(0.35, { t: 4.6, y: 0.8, yaw: st.yaw + 0.25, pitch: 0.2, roll: 0.04 }),
          at(0.3, { t: 6.0, y: 0.82, yaw: st.yaw + 0.85, pitch: 0.08, roll: 0, hold: true }),
          at(0.3, { t: 7.4, y: 0.82, yaw: st.yaw - 0.7, pitch: 0.1, hold: true }),
          at(0.25, { t: 8.4, y: 0.84, yaw: st.yaw, pitch: 0.02 }),
          at(0, { t: 9.6, y: 1.62, yaw: st.yaw, pitch: 0, roll: 0, hold: true }),
        ],
        captions: [[2.4, 3.6, 'This is not the fourth floor.']],
        events: [
          [0, () => { UI.fade(true, 0); Sound.setRoom('rooms'); }],
          [0.7, () => UI.fade(false, 2.6)],
          [1.3, () => Sound.play('gasp', { gain: 0.8, jitter: 0 })],
          [3.5, () => Sound.step('carpet', 0.5, false)], [9.0, () => Sound.step('carpet', 0.4, false)],
        ],
        end(S, skipped) { Object.assign(api.P, { x: st.x, z: st.z, yaw: st.yaw, pitch: 0, eye: 1.62 }); api.G.roll = 0; api.play(skipped); },
      };
    },
  };

  // a Tenant body standing somewhere in a set (it only stares)
  function figure(api, x, y, z, yaw) {
    const m = Body.make(); m.position.set(x, y, z); m.rotation.y = yaw; m.scale.setScalar(0.95); api.G.L && Gfx.world.add(m);
    const T = { model: m, phase: 0, v: 0, age: 0, headT: 0, headTilt: 0, tilt: 0, look: 0, state: 'stare', x, z };
    return { T, m, pose(dt) { T.age += dt; Body.pose(T, dt); } };
  }
  // the camera shakes a little (a lift in its shaft)
  const shake = (P, k) => { P.x += (Math.random() - 0.5) * k; P.eye += (Math.random() - 0.5) * k; };

  Object.assign(SCRIPTS, {
    // down the stairs from Floor 0; at the bottom you look back up
    stairs(api) {
      const L = api.loadSet('stairs'), M = L.marks, top = M.top, st = M.stairs, P = api.P;
      const zEnd = st.z0 + st.run * st.n, eyeAt = z => 1.62 + st.top * clamp(1 - (z - st.z0 + 0.1) / (zEnd - st.z0 + 0.1), 0, 1);
      const it = figure(api, 1.9, st.top, 1.45, 0); it.m.visible = false;
      const topLamp = L.lamps.find(l => l.name === 'top');
      return {
        len: 11.6, stepEvery: 0.3, surface: 'concrete',
        keys: [
          { t: 0, x: top.x, y: top.y, z: top.z, yaw: Math.PI, pitch: -0.42, roll: 0 },
          { t: 1.3, z: st.z0 - 0.1, y: top.y, pitch: -0.5 },
          { t: 2.4, z: st.z0 + 0.5, y: eyeAt(st.z0 + 0.5), pitch: -0.32 },
          { t: 4.2, z: st.z0 + 2.0, y: eyeAt(st.z0 + 2.0), pitch: -0.25 },
          { t: 5.9, z: zEnd + 0.1, y: eyeAt(zEnd + 0.1), pitch: -0.08 },
          { t: 6.9, z: 6.3, y: 1.62, pitch: 0.04, hold: true },
          // a sound up behind you: look back up the stairs
          { t: 8.0, yaw: Math.PI - 0.15, hold: true },
          { t: 8.7, yaw: 0.2, pitch: 0.42, hold: true },
          { t: 9.9, yaw: 0.15, pitch: 0.44, hold: true },
          { t: 10.5, yaw: Math.PI * 0.98, pitch: 0.02 },
          { t: 11.6, z: 6.75, yaw: Math.PI, pitch: 0 },
        ],
        captions: [[1.0, 3.4, 'The stairs only went down.']],
        events: [
          [0, () => { UI.fade(true, 0); UI.fade(false, 0.8); Sound.play('door_close', { gain: 0.8, jitter: 0, send: 0.6 }); }],
          [7.6, () => { Sound.play('creak', { pos: [1.9, 4, 1.4], gain: 0.7, rate: 0.7, send: 0.6 }); it.m.visible = true; }],
          [8.75, () => Sound.play('sting', { gain: 0.6, jitter: 0 })],
          [9.7, () => { api.flicker(topLamp, 0.5); Sound.play('crackle', { pos: [1.9, 4.6, 1.7], gain: 0.7 }); }],
          [10.2, () => { topLamp.state = 'dead'; topLamp.dead = true; topLamp.flickUntil = 0; it.m.visible = false; Sound.play('thud', { pos: [1.9, 3, 2], gain: 1, rate: 0.62, send: 0.6 }); }],
          [10.6, () => { Sound.play('door_unlock', { gain: 0.8 }); Sound.play('door_open', { gain: 0.9, at: Sound.ctx ? Sound.ctx.currentTime + 0.3 : 0 }); }],
          [10.9, () => UI.fade(true, 0.7)],
        ],
        update(S, dt) { if (it.m.visible) it.pose(dt); },
        end() { api.nextFloor(1); },
      };
    },
    // the lift down from Floor -1: the doors shut, it starts, something lands on the roof
    liftDown(api) {
      const L = api.loadSet('lift'), car = L.dressed.car, M = L.marks, P = api.P;
      let open = 1, dark = 0, run = false;
      return {
        len: 9.4, noSteps: true,
        keys: [
          { t: 0, x: M.in.x, y: 1.62, z: M.in.z, yaw: Math.PI, pitch: 0.02, roll: 0 },
          { t: 4.25, pitch: 0.04, hold: true },
          { t: 4.75, pitch: 0.95, y: 1.56, roll: 0.03, hold: true },
          { t: 6.3, pitch: 0.85, y: 1.58, roll: 0.02, hold: true },
          { t: 7.1, pitch: 0.06, y: 1.62, roll: 0 },
          { t: 9.4, pitch: 0.02 },
        ],
        captions: [[4.7, 2.8, 'Something landed on the roof.']],
        events: [
          [0, () => { UI.fade(true, 0); UI.fade(false, 0.7); api.G.sceneRoom = 'lift'; car.setFloor('-1', 0); car.button.uniforms.uPower.value = 1.6; }],
          [0.5, () => Sound.play('lift_door', { gain: 0.8, jitter: 0 })],
          [2.3, () => { run = true; car.setFloor('-1', -1); Sound.play('lift_start', { gain: 0.7, jitter: 0 }); }],
          [3.3, () => { dark = 0.12; Sound.play('crackle', { gain: 0.4 }); }],
          [4.3, () => { Sound.play('thud', { gain: 1.4, rate: 0.55, jitter: 0, send: 0.5 }); Sound.play('crack', { gain: 0.9, jitter: 0 }); Sound.play('boom', { gain: 0.7, jitter: 0 }); dark = 0.45; P.shake = 0.5; }],
          [5.2, () => { Sound.play('creak', { gain: 0.8, rate: 0.6, lp: 1800 }); dark = 0.2; }],
          [5.7, () => Sound.play('growl', { gain: 0.7, rate: 0.6, lp: 700, send: 0.3 })],
          [6.0, () => car.setFloor('--', -1)], [6.25, () => car.setFloor('-7', -1)], [6.5, () => { car.setFloor('', 0); dark = 0.3; }], [6.75, () => car.setFloor('-2', 0)],
          [7.0, () => { run = false; Sound.play('lift_ding', { gain: 0.8, jitter: 0 }); }],
          [7.4, () => Sound.play('lift_door', { gain: 0.8, jitter: 0 })],
          [8.5, () => UI.fade(true, 0.8)],
        ],
        update(S, dt) {
          // the doors: shut from 0.6 to 2.1, open again from 7.5
          open = S.t < 0.6 ? 1 : S.t < 2.1 ? 1 - smooth(0.6, 2.1, S.t) : S.t < 7.5 ? 0 : smooth(7.5, 8.6, S.t);
          car.open(open);
          if (run) shake(P, 0.005);
          dark = Math.max(0, dark - dt);
          car.light.uniforms.uPower.value = dark > 0 ? (Math.random() < 0.6 ? 0.05 : 1.2) : 2.2;
        },
        end() { api.G.sceneRoom = null; api.nextFloor(2); },
      };
    },
    // the lift up from Floor -2: up, and up, past every floor there is; the doors open on the rain
    liftUp(api) {
      const L = api.loadSet('outside'), car = L.dressed.car, M = L.marks, P = api.P;
      const floors = [[0, '-2'], [1.2, '-1'], [2.3, '0'], [3.3, '1'], [4.1, '2'], [4.8, '3'], [5.4, '4'], [6.6, '5'], [7.0, '6'], [7.35, '7'], [7.65, '8'], [7.9, '9'], [8.1, '10'], [8.3, '11'], [8.5, 'R']];
      let run = false, fi = -1;
      return {
        len: 21.5, stepEvery: 0.66, surface: 'concrete',
        keys: [
          { t: 0, x: M.in.x, y: 1.62, z: M.in.z, yaw: Math.PI, pitch: 0.05, roll: 0 },
          { t: 5.0, pitch: 0.35, hold: true },
          { t: 6.6, pitch: 0.3, hold: true },
          { t: 9.3, pitch: 0.04, hold: true },
          // out into the rain
          { t: 10.3, z: M.in.z + 0.8, pitch: 0.02 },
          { t: 12.6, z: M.in.z + 3.6, x: M.in.x + 0.3, yaw: Math.PI + 0.1, pitch: 0.06 },
          { t: 14.4, z: M.in.z + 5.0, x: M.in.x + 0.5, yaw: Math.PI + 0.25, pitch: 0.3, hold: true },
          { t: 17.0, z: M.in.z + 5.2, x: M.in.x + 0.55, yaw: Math.PI + 0.4, pitch: 0.75, hold: true },
          { t: 21.5, z: M.in.z + 5.25, x: M.in.x + 0.55, yaw: Math.PI + 0.5, pitch: 0.7 },
        ],
        captions: [
          [1.0, 3.2, 'It went up for a long time.'],
          [4.8, 3.0, 'Longer than three floors.'],
          [10.8, 3.8, 'The doors opened on a car park, at night, in the rain.'],
          [15.0, 2.8, 'A real sky.'],
          [18.2, 2.8, 'Nothing hums.'],
        ],
        events: [
          [0, () => { UI.fade(true, 0); UI.fade(false, 0.8); api.G.sceneRoom = 'lift'; Sound.setRoom('lift'); car.button.uniforms.uPower.value = 1.6; L.dressed.rain.uniforms.uOn.value = 1; }],
          [0.4, () => { run = true; Sound.play('lift_start', { gain: 0.7, jitter: 0 }); }],
          [8.6, () => { run = false; Sound.play('lift_ding', { gain: 0.9, jitter: 0 }); }],
          [9.0, () => { Sound.play('lift_door', { gain: 0.8, jitter: 0 }); api.G.sceneRoom = 'outside'; Sound.setRoom('outside'); }],
          [11.0, () => Sound.step('concrete', 0.6, true)],
        ],
        update(S, dt) {
          while (fi + 1 < floors.length && S.t >= floors[fi + 1][0]) { fi++; car.setFloor(floors[fi][1], fi < floors.length - 1 ? 1 : 0); }
          car.open(S.t < 9.1 ? 0 : smooth(9.1, 10.2, S.t));
          if (run) shake(P, 0.004);
        },
        end(S, skipped) { api.ending(skipped); },
      };
    },
  });

  return { start, tick, skip, seek, finish, get on() { return !!cur; }, get name() { return cur ? cur.name : null; }, get t() { return cur ? cur.t : 0; } };
})();
