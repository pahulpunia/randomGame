/* Wrong Floor: the places between the floors, built by hand. The office where it starts (fourth floor, 11:52 pm),
   the stairwell down from Floor 0, the lift, and the car park outside at the end. A set is a level like makeFloor's
   (wall boxes, lamps, models, props), so gfx.js draws it and the same lightmap lights it; scenes.js moves the camera
   through it. Each set has build(B), the layout (plain data, works without a browser), and dress(L, world), the
   moving and glowing things a scene needs (screens, lift indicators, doors), which it returns by name. */
'use strict';
const SET_DEFS = {
  stairs: { kind: 'stairs', label: '0', name: 'Stairs', light: [1.0, 0.84, 0.6], amb: 0.012, reach: 6, falloff: 1.5, power: 0.85, fog: [0.008, 0.008, 0.01], fogDen: 0.09, exposure: 1.15, surface: 'concrete' },
  lift: { kind: 'lift', label: '-1', name: 'Lift', light: [1.0, 0.93, 0.8], amb: 0.015, reach: 4, falloff: 1.1, power: 0.9, fog: [0.02, 0.01, 0.006], fogDen: 0.12, exposure: 1.1, surface: 'metal' },
  outside: { kind: 'outside', label: 'G', name: 'Outside', light: [1.0, 0.84, 0.64], amb: 0.045, reach: 13, falloff: 4.5, power: 0.75, fog: [0.03, 0.03, 0.04], fogDen: 0.028, exposure: 1.15, surface: 'concrete', puddles: true },
  office: { kind: 'office', label: '4', name: 'Fourth floor', light: [0.93, 0.96, 1.0], amb: 0.028, reach: 7, falloff: 2.1, power: 0.8, fog: [0.012, 0.016, 0.026], fogDen: 0.03, exposure: 1.0, surface: 'carpet' },
};

function setBuilder(def, W, H, C = 2) {
  const N = Math.ceil(W / C), T = 0.2;
  const boxes = [], lamps = [], decor = [], props = [], items = [], floors = [], ceils = [], marks = {};
  const B = {
    def, W, H, C, N, T, marks, props, decor, items, cars: [],
    // any box; kind 'wall' is drawn with the set's wall material, 'prop' is only there to bump into
    box(x0, z0, x1, z1, y0, y1, kind = 'wall', extra = {}) { const b = Object.assign({ x0, z0, x1, z1, y0, y1, kind, solid: y0 < 1.5, tall: y0 < 1.2 && y1 > 1.75 }, extra); boxes.push(b); return b; },
    // a wall along x or z (one of x or z the same at both ends), T thick, centred on that line
    wall(x0, z0, x1, z1, y0 = 0, y1 = H, extra) {
      return x0 === x1 ? B.box(x0 - T / 2, Math.min(z0, z1) - T / 2, x0 + T / 2, Math.max(z0, z1) + T / 2, y0, y1, 'wall', extra)
        : B.box(Math.min(x0, x1) - T / 2, z0 - T / 2, Math.max(x0, x1) + T / 2, z0 + T / 2, y0, y1, 'wall', extra);
    },
    solid(x0, z0, x1, z1, h) { return B.box(x0, z0, x1, z1, 0, h, 'prop'); },
    // things drawn with vertex colours: boxes (corners) and cylinders
    prop(x0, y0, z0, x1, y1, z1, col) { props.push({ t: 'box', b: [x0, y0, z0, x1, y1, z1], col }); },
    cyl(x, y, z, r, len, col, axis = 'y', seg = 10) { props.push({ t: 'cyl', c: [x, y, z], r, len, col, axis, seg }); },
    model(name, x, z, o = {}) { const it = Object.assign({ name, x, z, rot: 0, s: 1 }, o); decor.push(it); return it; },
    // a lamp; hidden ones are light without a fitting (a monitor's glow, the city through the windows)
    lamp(x, z, o = {}) {
      const st = o.state || 'ok';
      const lp = { x, z, base: o.power != null ? o.power : def.power, state: st, cur: 0, target: 0, t: Math.random() * 10, alongX: o.alongX !== false, dead: st === 'dead', hidden: !!o.hidden, reach: o.reach, falloff: o.falloff, name: o.name };
      lamps.push(lp); return lp;
    },
    floor(x0, z0, x1, z1) { floors.push([x0, z0, x1, z1]); },
    ceil(x0, z0, x1, z1) { ceils.push([x0, z0, x1, z1]); },
    room(x0, z0, x1, z1) { B.floor(x0 - T / 2, z0 - T / 2, x1 + T / 2, z1 + T / 2); B.ceil(x0 - T / 2, z0 - T / 2, x1 + T / 2, z1 + T / 2); },
    mark(name, o) { marks[name] = o; },
    finish() {
      const core = levelCore({ def, W, C, N, boxes, lamps });
      return Object.assign(core, {
        def, isSet: true, N, C, H, W, T, idx: (x, z) => z * N + x, boxes, lamps, items, decor, props, floors, ceils, marks,
        cars: B.cars, pipes: [], vents: [], cams: [], pillars: [], darkZones: [], tenantCells: [], cellLamp: new Int16Array(N * N).fill(-1),
        start: marks.start || { x: W / 2, z: W / 2, yaw: 0 }, fusesNeeded: 0, fusesHeld: 0, fusesIn: 0, powered: true,
      });
    },
  };
  return B;
}

const SETS = {
  // ---- the office: open plan with windows on the city, desks in two rows, a lift lobby through a doorway ----
  // Office x 1..13, z 1..9 (windows along z = 1); lobby x 5..9.6, z 9..12.6 (lifts on its east wall). Its west
  // wall is the one that isn't there: a single face, nothing behind it.
  office: {
    W: 16, H: 2.7,
    build(B) {
      const H = B.H, FR = [0.1, 0.1, 0.11];
      B.room(1, 1, 13, 9); B.room(5, 9, 9.6, 12.6);
      // windows along the north wall: sill, header, frames
      B.wall(1, 1, 13, 1, 0, 0.85); B.wall(1, 1, 13, 1, 2.35, H);
      for (let x = 1; x <= 13.01; x += 1.5) B.prop(x - 0.04, 0.85, 0.88, x + 0.04, 2.35, 1.1, FR);
      B.prop(1, 0.85, 0.88, 13, 0.9, 1.16, [0.42, 0.42, 0.43]);   // the window board
      B.box(1, 0.9, 13, 1.1, 0.85, 2.35, 'prop', { solid: true });
      B.wall(1, 1, 1, 9); B.wall(13, 1, 13, 9);
      B.wall(1, 9, 6.2, 9); B.wall(7.4, 9, 13, 9); B.box(6.2, 8.9, 7.4, 9.1, 2.15, H, 'wall');
      // the lobby
      B.wall(9.6, 9, 9.6, 12.6); B.wall(5, 12.6, 9.6, 12.6);
      B.box(4.9, 9.1, 5.0, 12.5, 0, H, 'wall', { only: '+x', solid: false });
      // desks in two rows, monitors, keyboards; chairs (yours is dressed separately so it can roll)
      const desks = [[2.8, 3.3], [6.6, 3.3], [10.4, 3.3], [2.8, 6.4], [6.6, 6.4], [10.4, 6.4]];
      desks.forEach(([x, z], i) => {
        B.model('metal_office_desk', x, z, { s: [0.8, 0.95, 0.85] });
        B.solid(x - 0.8, z - 0.4, x + 0.8, z + 0.4, 0.75);
        const mx = x + (i ? (i % 2 ? 0.25 : -0.2) : 0);
        B.prop(mx - 0.11, 0.75, z - 0.32, mx + 0.11, 0.765, z - 0.16, [0.06, 0.06, 0.065]);
        B.prop(mx - 0.025, 0.765, z - 0.27, mx + 0.025, 0.95, z - 0.23, [0.07, 0.07, 0.075]);
        if (i) B.prop(mx - 0.29, 0.94, z - 0.27, mx + 0.29, 1.3, z - 0.24, [0.035, 0.035, 0.04]);
        B.prop(mx - 0.22, 0.75, z + 0.08, mx + 0.22, 0.77, z + 0.22, [0.13, 0.13, 0.14]);
        B.prop(mx + 0.3, 0.75, z + 0.1, mx + 0.36, 0.775, z + 0.2, [0.1, 0.1, 0.11]);
        if (i) chair(B, x + (i % 3 - 1) * 0.15, z + 0.95, (i * 1.7) % 1.2 - 0.6);
        if (i === 2 || i === 4) B.model('office_notepads', x - 0.45, z + 0.02, { y: 0.75, rot: 0.3 * i, s: 0.42 });
        if (i % 2 === 1) B.model('stationery_supplies', x + 0.55, z - 0.2, { y: 0.75, rot: -0.4 + i * 0.3 });
      });
      // low partitions between the desks
      for (const x of [4.7, 8.5]) for (const z of [3.3, 6.4]) { B.prop(x - 0.025, 0, z - 0.62, x + 0.025, 1.15, z + 0.62, [0.12, 0.14, 0.17]); B.prop(x - 0.035, 1.15, z - 0.64, x + 0.035, 1.18, z + 0.64, [0.3, 0.3, 0.32]); B.solid(x - 0.04, z - 0.62, x + 0.04, z + 0.62, 1.15); }
      // the far corner: boxes waiting to be moved, an armchair, the water cooler, the clock
      B.model('cardboard_box_01', 12.45, 2.0, { rot: 0.2, s: 1.3 }); B.model('cardboard_box_01', 12.4, 2.05, { y: 0.44, rot: -0.3, s: 1.15 }); B.model('cardboard_box_01', 12.5, 2.75, { rot: 1.4, s: 1.25 });
      B.model('modern_arm_chair_01', 12.2, 4.6, { rot: -Math.PI / 2 - 0.3 });
      B.items.push({ type: 'cooler', x: 12.65, z: 8.4, face: 1 });
      B.model('wall_clock', 12.9, 6.0, { y: 2.0, rot: -Math.PI / 2, anchor: 'wall' });
      B.model('fire_alarm', 5.9, 8.9, { y: 1.35, rot: Math.PI, anchor: 'wall', s: 1.3 });
      B.model('security_camera_01', 12.9, 1.12, { y: 2.35, rot: -Math.PI * 0.75, anchor: 'wall' });
      // the fire exit to the stairs, on the west wall
      B.prop(1.08, 0, 7.1, 1.13, 2.1, 8.2, [0.2, 0.17, 0.12]); B.prop(1.13, 0, 7.15, 1.16, 2.05, 8.15, [0.3, 0.22, 0.12]); B.prop(1.16, 0.98, 7.3, 1.22, 1.02, 7.85, [0.5, 0.48, 0.42]);
      // the lobby: two lifts on the east wall, a cleaner's sign
      for (const z of [10.05, 11.75]) {
        B.prop(9.44, 0, z - 0.62, 9.5, 2.28, z + 0.62, [0.17, 0.17, 0.18]);
        B.prop(9.41, 0, z - 0.52, 9.44, 2.12, z - 0.006, [0.42, 0.43, 0.45]); B.prop(9.41, 0, z + 0.006, 9.44, 2.12, z + 0.52, [0.42, 0.43, 0.45]);
      }
      B.prop(9.45, 1.0, 10.8, 9.5, 1.3, 11.0, [0.3, 0.3, 0.31]);
      B.model('WetFloorSign_01', 8.7, 12.1, { rot: -0.8, s: 1.1 });
      B.model('plastic_broom', 8.95, 12.42, { rot: Math.PI, roll: 0.25 });
      // lamps: most of the office is off at night; yours, one far one, the lobby; light from the screen and the city
      for (const x of [2.8, 6.6, 10.4]) for (const z of [2.4, 4.8, 7.2]) B.lamp(x, z, { state: (x === 2.8 && z === 4.8) || (x === 10.4 && z === 7.2) ? 'ok' : 'dead', name: x === 2.8 && z === 4.8 ? 'desk' : undefined, power: x === 2.8 ? 0.62 : 0.7 });
      B.lamp(7.3, 10.2, { name: 'lobby1', power: 0.85 }); B.lamp(7.3, 11.8, { name: 'lobby2', power: 0.85 });
      B.lamp(2.8, 3.2, { hidden: true, power: 0.32, reach: 1.9, falloff: 0.65, name: 'screen' });
      for (const x of [2.5, 6, 9.5, 12]) B.lamp(x, 1.5, { hidden: true, power: 0.16, reach: 4.5, falloff: 2.4 });
      B.mark('seat', { x: 2.8, z: 4.28, eye: 1.17 });
      B.mark('lean', { x: 5.32, z: 10.9 });
      B.mark('liftCall', { x: 9.45, z: 10.9 });
    },
    // the glowing and moving things: the city in the windows, your screen, your phone, your chair, the lifts' floor numbers
    dress(L, world) {
      const out = {};
      // the desks' tops are bright white in their texture: a little greyer at night
      if (Gfx.MODELS.metal_office_desk) for (const p of Gfx.MODELS.metal_office_desk.parts) p.mat.uniforms.uTint.value.setScalar(0.7);
      // the city: one far picture behind the windows (lit windows, a glow along the horizon, aircraft lights)
      const city = flatMat(canvasPic(1024, 512, (x, w, h) => drawCity(x, w, h, true, 5)), 1.0);
      const cq = new THREE.Mesh(new THREE.PlaneGeometry(80, 26), city); cq.position.set(7, 1, -32); world.add(cq);
      // your monitor: a spreadsheet nobody will read
      const screen = Gfx.glowMat(0xffffff, 0.9); screen.userData.ownMat = true;
      screen.uniforms.uMap.value = canvasPic(256, 160, (x, w, h) => {
        x.fillStyle = '#0f1a2a'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d3a5c'; x.fillRect(0, 0, w, 14); x.fillStyle = '#2b4f7a'; x.fillRect(0, 14, 22, h);
        x.strokeStyle = 'rgba(120,160,200,.28)'; x.lineWidth = 1;
        for (let y = 24; y < h; y += 9) { x.beginPath(); x.moveTo(22, y); x.lineTo(w, y); x.stroke(); }
        for (let c = 22; c < w; c += 38) { x.beginPath(); x.moveTo(c, 14); x.lineTo(c, h); x.stroke(); }
        const r = rng(3); x.fillStyle = 'rgba(200,220,240,.55)';
        for (let y = 18; y < h - 4; y += 9) for (let c = 26; c < w - 30; c += 38) if (r() < 0.8) x.fillRect(c, y, 8 + r() * 24, 3);
        x.strokeStyle = '#7fd0ff'; x.lineWidth = 2; x.strokeRect(136, 72, 38, 9);
      });
      screen.uniforms.uUseMap.value = 1;
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.32), screen); sm.position.set(2.8, 1.12, 2.995 + 0.016); world.add(sm);
      const bezel = new THREE.Mesh(new Gfx.Geo().box(2.8 - 0.29, 0.94, 2.98, 2.8 + 0.29, 1.3, 3.01, [0.03, 0.03, 0.035]).build(), Gfx.propMat); world.add(bezel);
      out.screen = screen;
      // your phone, face up by the keyboard: dark until it buzzes
      const phone = new THREE.Group(); phone.position.set(2.42, 0.75, 3.5); phone.rotation.y = 0.25;
      phone.add(new THREE.Mesh(new Gfx.Geo().cbox(0, 0.005, 0, 0.075, 0.01, 0.155, [0.02, 0.02, 0.022]).build(), Gfx.propMat));
      const ps = Gfx.glowMat(0xffffff, 0); ps.userData.ownMat = true;
      ps.uniforms.uMap.value = canvasPic(64, 128, (x, w, h) => {
        x.fillStyle = '#0d1018'; x.fillRect(0, 0, w, h); x.fillStyle = '#e8ecf4'; x.font = 'bold 20px Arial'; x.textAlign = 'center'; x.fillText('23:53', w / 2, 30);
        x.fillStyle = '#2d8cff'; x.beginPath(); x.roundRect ? x.roundRect(6, 54, 52, 26, 6) : x.rect(6, 54, 52, 26); x.fill();
        x.fillStyle = '#fff'; x.fillRect(11, 61, 38, 3); x.fillRect(11, 68, 26, 3);
      });
      ps.uniforms.uUseMap.value = 1;
      const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.142), ps); pm.rotation.x = -Math.PI / 2; pm.position.y = 0.0105; phone.add(pm);
      world.add(phone); out.phone = ps; out.phoneObj = phone;
      // your chair, so it can roll back when you stand
      out.chair = chairObject(); out.chair.position.set(2.8, 0, 4.3); world.add(out.chair);
      // the lifts' floor numbers, and the call button
      out.floors = [10.05, 11.75].map(z => {
        const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d');
        const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
        const m = Gfx.glowMat(0xffffff, 1.2); m.userData.ownMat = true; m.uniforms.uMap.value = tex; m.uniforms.uUseMap.value = 1;
        const q = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), m); q.position.set(9.4, 2.42, z); q.rotation.y = -Math.PI / 2; world.add(q);
        world.add(new THREE.Mesh(new Gfx.Geo().box(9.42, 2.33, z - 0.19, 9.46, 2.51, z + 0.19, [0.02, 0.02, 0.02]).build(), Gfx.propMat));
        const set = (text, arrow) => { x.fillStyle = '#090302'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#ff6a2a'; x.font = 'bold 46px "VT323", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 74, 34); if (arrow) { x.beginPath(); x.moveTo(20, arrow > 0 ? 22 : 42); x.lineTo(32, arrow > 0 ? 42 : 22); x.lineTo(8, arrow > 0 ? 42 : 22); x.fill(); } tex.needsUpdate = true; };
        set('7', -1); return { set, mat: m };
      });
      const btn = Gfx.glowMat(0xffb050, 0.15); btn.userData.ownMat = true;
      const bm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 14), btn); bm.rotation.z = Math.PI / 2; bm.position.set(9.44, 1.15, 10.9); world.add(bm); out.button = btn;
      // the floor number on the lobby wall, the green sign over the fire exit
      const sign = flatMat(canvasPic(256, 256, (x, w, h) => {
        x.fillStyle = '#1b1c20'; x.fillRect(0, 0, w, h); x.fillStyle = '#d8d6cc'; x.font = 'bold 180px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('4', w / 2, 112);
        x.font = 'bold 24px Arial'; x.fillText('FOURTH FLOOR', w / 2, 222);
      }), 0.55, true);
      const sq = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.5), sign); sq.position.set(7.0, 1.7, 12.48); sq.rotation.y = Math.PI; world.add(sq);
      const ex = Gfx.glowMat(0xffffff, 1.4); ex.userData.ownMat = true; ex.uniforms.uMap.value = canvasPic(256, 96, (x, w, h) => { x.fillStyle = '#0a3a12'; x.fillRect(0, 0, w, h); x.fillStyle = '#8cff9a'; x.font = 'bold 64px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('EXIT', w / 2, 52); }); ex.uniforms.uUseMap.value = 1;
      const em = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.5), ex); em.position.set(1.14, 2.32, 7.65); world.add(em);
      return out;
    },
  },
};

// ---- the stairwell down from Floor 0: one long flight of painted concrete, a bulb at each end, a door at the bottom ----
// x 1..2.8, the top landing z 1..2.2 (2.52 m up), 13 steps down to the bottom landing z 5.84..7.4.
SETS.stairs = {
  W: 8.5, H: 5.4,
  build(B) {
    const H = B.H, top = 2.52, rise = 0.18, run = 0.28, z0 = 2.2, n = 13, CON = [0.27, 0.27, 0.26], NOSE = [0.45, 0.37, 0.08];
    B.room(1, 1, 2.8, 7.4);
    B.wall(1, 1, 1, 7.4); B.wall(2.8, 1, 2.8, 7.4); B.wall(1, 1, 2.8, 1); B.wall(1, 7.4, 2.8, 7.4);
    B.prop(1, 0, 1, 2.8, top, z0, CON);
    // each step a block; its edge painted yellow (worn), so you can see where it drops
    for (let i = 0; i < n; i++) { const y = top - rise * (i + 1), za = z0 + run * i, v = i % 2 ? 1 : 0.9; B.prop(1, 0, za, 2.8, y, za + run, CON.map(c => c * v)); B.prop(1.04, y, za + run - 0.055, 2.76, y + 0.006, za + run, NOSE); }
    // the door you came through (behind you at the top) and the one at the bottom
    B.prop(1.45, top, 1.08, 2.35, top + 2.05, 1.13, [0.16, 0.17, 0.18]);
    B.prop(1.45, 0, 7.27, 2.35, 2.05, 7.32, [0.17, 0.18, 0.19]); B.prop(1.5, 0.98, 7.2, 2.3, 1.04, 7.27, [0.4, 0.4, 0.38]);
    B.lamp(1.9, 1.7, { power: 0.8, name: 'top' }); B.lamp(1.9, 6.7, { power: 0.75, name: 'bottom', state: 'flicker' });
    B.lamp(1.9, 7.1, { hidden: true, power: 0.12, reach: 1.6, falloff: 0.6 });
    B.mark('top', { x: 1.9, z: 1.55, y: top + 1.62 }); B.mark('stairs', { z0, run, n, top, rise });
  },
  dress(L, world) {
    const out = {};
    // the handrail, sloping down the east wall
    world.add(tube([2.7, 2.52 + 0.9, 2.1], [2.7, 0.9, 5.95], 0.025, [0.12, 0.1, 0.07]));
    // stencilled floor numbers: 0 at the top, -1 by the door at the bottom
    const stencil = (text, x, y, z, ry, size) => { const m = flatMat(canvasPic(256, 256, (c, w, h) => { c.fillStyle = '#2a3a30'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9d2b8'; c.font = 'bold 150px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 8); }), 0.9, true); const q = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m); q.position.set(x, y, z); q.rotation.y = ry; world.add(q); };
    stencil('0', 1.0 + 0.11, 3.9, 1.7, Math.PI / 2, 0.42);
    stencil('-1', 2.8 - 0.11, 1.65, 6.5, -Math.PI / 2, 0.5);
    const sign = Gfx.glowMat(0xffffff, 0.8); sign.userData.ownMat = true; sign.uniforms.uMap.value = canvasPic(256, 64, (c, w, h) => { c.fillStyle = '#e8e4da'; c.fillRect(0, 0, w, h); c.fillStyle = '#a81e16'; c.font = 'bold 34px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CAR PARK  -1', w / 2, h / 2 + 2); }); sign.uniforms.uUseMap.value = 1;
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.155), sign); sm.position.set(1.9, 2.3, 7.29); sm.rotation.y = Math.PI; world.add(sm);
    return out;
  },
};

// ---- the lift: a steel car (built in dress), its doors onto a dark block corridor (the Pipeworks' kind) ----
SETS.lift = {
  W: 8, H: 2.6,
  build(B) {
    const H = B.H, cx = 3.8;
    liftShaft(B, cx, 3.0);
    // the corridor beyond the doors: block walls, one orange bulb at the far end
    B.room(3.0, 4.5, 4.6, 7.6);
    B.wall(3.0, 4.5, 3.0, 7.6); B.wall(4.6, 4.5, 4.6, 7.6); B.wall(3.0, 7.6, 4.6, 7.6);
    B.lamp(3.8, 7.0, { power: 0.5, name: 'far', reach: 3.5 });
    B.mark('in', { x: cx, z: 3.55 });
  },
  dress(L, world) { return { car: liftCar(world, 3.8, 3.0) }; },
};

// ---- outside at last: the roof of a car park at night, in the rain; the lift comes up in a concrete tower ----
// Roof x 4..36, z 4..36, a parapet round it; the tower x 18..21.6, z 4..7.4, its lift doors facing +z.
SETS.outside = {
  W: 40, H: 5.6, C: 2.9,
  build(B) {
    const H = B.H;
    B.floor(3.8, 3.8, 36.2, 36.2);
    for (const [a, b, c, d] of [[4, 4, 36, 4], [4, 36, 36, 36], [4, 4, 4, 36], [36, 4, 36, 36]]) B.wall(a, b, c, d, 0, 1.1);
    // the lift tower: concrete walls round the shaft, a roof
    B.wall(18, 4, 18, 7.4, 0, 3.3); B.wall(21.6, 4, 21.6, 7.4, 0, 3.3); B.wall(18, 7.4, 19.25, 7.4, 0, 3.3); B.wall(20.35, 7.4, 21.6, 7.4, 0, 3.3); B.box(19.25, 7.3, 20.35, 7.5, 2.35, 3.3, 'wall');
    B.box(17.8, 3.8, 21.8, 7.6, 3.3, 3.5, 'wall');
    liftShaft(B, 19.8, 4.2, 7.4);
    // parked cars in two rows, street lamps between them
    const rows = [[11, 0], [27, 1]];
    let k = 0;
    for (const [z, flip] of rows) for (let x = 7; x <= 33; x += 2.9) {
      if ((x > 16 && x < 23.5) || ((k * 7) % 5 === 1)) { k++; continue; }
      B.cars.push({ x, z: z + (flip ? -1.95 : 1.95), alongX: false, color: (k * 3) % 6, seed: 1000 + k * 77, covered: k % 4 === 2, cell: 0 }); k++;
    }
    for (const c of B.cars) B.box(c.x - 0.9, c.z - 1.95, c.x + 0.9, c.z + 1.95, 0, 1.45, 'car');
    for (const x of [8, 16, 24, 32]) for (const z of [11, 27]) B.lamp(x, z, { power: x === 16 && z === 11 ? 0 : 0.8, state: x === 16 && z === 11 ? 'dead' : (x === 32 && z === 27 ? 'flicker' : 'ok') });
    B.lamp(19.8, 4.9, { hidden: true, power: 0.9, reach: 2.2, falloff: 0.9, name: 'car' });
    B.model('concrete_road_barrier', 33.5, 18, { rot: Math.PI / 2 }); B.model('concrete_road_barrier', 33.5, 19.7, { rot: Math.PI / 2 + 0.1 });
    B.model('utility_box_01', 22.3, 5.2, { rot: -Math.PI / 2 });
    B.model('old_tyre', 23.2, 7.9, { rot: 0.4, tilt: Math.PI / 2, y: 0.08 });
    B.model('metal_jerrycan', 17.4, 7.0, { rot: 2.2 });
    B.mark('in', { x: 19.8, z: 4.75 });
  },
  dress(L, world) {
    const out = { car: liftCar(world, 19.8, 4.2) };
    // the sky: dark, with the city's glow low down; the skyline all round; the rain
    const sky = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
      uniforms: { uTime: Gfx.U.uTime },
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime; varying vec3 vD;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main() { vec3 d = normalize(vD); float y = d.y; vec3 top = vec3(0.014, 0.016, 0.026), hor = vec3(0.13, 0.085, 0.075);
          vec3 c = mix(hor, top, smoothstep(-0.03, 0.42, y)); c *= 1.0 - smoothstep(0.0, -0.2, y) * 0.7;
          // low cloud, moving, lit orange-grey from the city below
          vec2 q = d.xz / max(y, 0.06) * 1.4 + vec2(uTime * 0.025, uTime * 0.01);
          float cl = n2(q) * 0.5 + n2(q * 2.1 + 3.0) * 0.3 + n2(q * 4.3 + 7.0) * 0.2;
          cl = smoothstep(0.38, 0.82, cl) * smoothstep(0.02, 0.2, y);
          c = mix(c, vec3(0.15, 0.125, 0.115) * (0.7 + 0.5 * (1.0 - y)), cl * 0.8);
          gl_FragColor = vec4(c + (h(floor(vD.xz * 2.0)) - 0.5) * 0.004, 1.0); }` }));
    sky.position.set(20, 0, 20); sky.renderOrder = -1; sky.userData.ownMat = true; world.add(sky);
    const city = flatMat(canvasPic(2048, 256, (x, w, h) => drawCity(x, w, h, false, 9)), 0.9, false, true);
    city.map.wrapS = THREE.RepeatWrapping;
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(90, 90, 30, 48, 1, true), city); ring.position.set(20, 7, 20); world.add(ring);
    out.rain = rain(world, [17.7, 3.7, 21.9, 7.7]);
    return out;
  },
};

// the lift shaft's walls (for sight and light: they keep the car's light in) round a car at (cx, z0)
function liftShaft(B, cx, z0, frontZ) {
  const w = 0.8, d = 1.45;
  B.box(cx - w - 0.1, z0 - 0.1, cx + w + 0.1, z0, 0, 2.4, 'prop', { solid: true, tall: true });
  B.box(cx - w - 0.1, z0, cx - w, z0 + d, 0, 2.4, 'prop', { solid: true, tall: true }); B.box(cx + w, z0, cx + w + 0.1, z0 + d, 0, 2.4, 'prop', { solid: true, tall: true });
  B.box(cx - w, z0 + d, cx - 0.45, z0 + d + 0.08, 0, 2.4, 'prop', { solid: true, tall: true }); B.box(cx + 0.45, z0 + d, cx + w, z0 + d + 0.08, 0, 2.4, 'prop', { solid: true, tall: true });
  B.lamp(cx, z0 + d / 2, { power: 0.8, reach: 2.4, falloff: 1.0, name: 'liftLamp', hidden: true });
}
// the car itself: brushed steel, a handrail, the panel and its floor numbers, two doors that slide apart
function liftCar(world, cx, z0) {
  const w = 0.8, d = 1.45, h = 2.35, steel = Gfx.texMat(Gfx.TEX.brushed), g = new THREE.Group(); world.add(g);
  const slab = (x0, y0, za, x1, y1, zb, m = steel) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, zb - za), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (za + zb) / 2); g.add(b); return b; };
  slab(cx - w, 0, z0 - 0.04, cx + w, h, z0); slab(cx - w - 0.04, 0, z0, cx - w, h, z0 + d); slab(cx + w, 0, z0, cx + w + 0.04, h, z0 + d);
  slab(cx - w, 0, z0 + d, cx - 0.45, h, z0 + d + 0.05); slab(cx + 0.45, 0, z0 + d, cx + w, h, z0 + d + 0.05); slab(cx - 0.45, 2.1, z0 + d, cx + 0.45, h, z0 + d + 0.05);
  slab(cx - w, h, z0, cx + w, h + 0.05, z0 + d + 0.05);
  g.add(new THREE.Mesh(new Gfx.Geo().box(cx - w, 0, z0, cx + w, 0.012, z0 + d, [0.03, 0.03, 0.032]).cyl(cx, 0.92, z0 + 0.06, 0.018, 1.4, [0.25, 0.25, 0.24], 'x', 8).build(), Gfx.propMat));
  // the light in the ceiling
  const lightM = Gfx.glowMat(0xfff2dc, 2.2); lightM.userData.ownMat = true;
  const lp = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.8), lightM); lp.rotation.x = Math.PI / 2; lp.position.set(cx, h - 0.004, z0 + d / 2); g.add(lp);
  // the panel by the doors, and the floor number over them
  slab(cx + 0.5, 0.95, z0 + d - 0.04, cx + 0.72, 1.45, z0 + d - 0.005, Gfx.texMat(Gfx.TEX.brushed));
  const btn = Gfx.glowMat(0xffb050, 0.12); btn.userData.ownMat = true;
  for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 12), k === 1 ? btn : Gfx.propMat); b.rotation.x = Math.PI / 2; b.position.set(cx + 0.61, 1.36 - k * 0.1, z0 + d - 0.045); g.add(b); }
  const c = document.createElement('canvas'); c.width = 128; c.height = 64; const x = c.getContext('2d'), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const ind = Gfx.glowMat(0xffffff, 1.3); ind.userData.ownMat = true; ind.uniforms.uMap.value = tex; ind.uniforms.uUseMap.value = 1;
  const im = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.13), ind); im.position.set(cx, 2.22, z0 + d - 0.005); im.rotation.y = Math.PI; g.add(im);
  const setFloor = (text, arrow) => { x.fillStyle = '#080302'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#ff6a2a'; x.font = 'bold 46px "VT323", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 76, 34); if (arrow) { x.beginPath(); x.moveTo(20, arrow > 0 ? 22 : 42); x.lineTo(32, arrow > 0 ? 42 : 22); x.lineTo(8, arrow > 0 ? 42 : 22); x.fill(); } tex.needsUpdate = true; };
  setFloor('', 0);
  // the doors: two panels meeting in the middle; open(k) slides them apart (0 shut, 1 open)
  const doors = [-1, 1].map(sg => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.1, 0.03), steel); m.position.set(cx + sg * 0.225, 1.05, z0 + d + 0.09); g.add(m); return { m, sg }; });
  const open = k => { for (const D of doors) D.m.position.x = cx + D.sg * (0.225 + k * 0.43); };
  open(0);
  return { group: g, setFloor, open, light: lightM, button: btn };
}

// a sloping tube between two points (a handrail), vertex-coloured
function tube(a, b, r, col) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), len = A.distanceTo(Bv);
  const g = new THREE.CylinderGeometry(r, r, len, 8, 1).toNonIndexed(); const n = g.attributes.position.count, cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) cols.set(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const m = new THREE.Mesh(g, Gfx.propMat); m.position.copy(A).add(Bv).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize()); return m;
}
// rain: streaks that fall round the camera (worked out in the shader from uTime and uCam), none under `roof`
function rain(world, roof) {
  const n = 2600, pos = new Float32Array(n * 6), seed = new Float32Array(n * 6), end = new Float32Array(n * 2), r = rng(77);
  for (let i = 0; i < n; i++) { const a = r(), b = r(), c = r(); for (let k = 0; k < 2; k++) { seed.set([a, b, c], i * 6 + k * 3); end[i * 2 + k] = k; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3)); g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uCam: Gfx.U.uCam, uTime: Gfx.U.uTime, uRoof: { value: new THREE.Vector4(...roof) }, uOn: { value: 1 } },
    vertexShader: `attribute vec3 aSeed; attribute float aEnd; uniform vec3 uCam; uniform float uTime; uniform vec4 uRoof; varying float vA;
      void main() { float S = 22.0, Hh = 11.0; vec3 p;
        p.x = uCam.x + (fract(aSeed.x - uCam.x / S) - 0.5) * S; p.z = uCam.z + (fract(aSeed.y - uCam.z / S) - 0.5) * S;
        p.y = uCam.y - 4.5 + fract(aSeed.z - uTime * 0.95) * Hh - aEnd * 0.42; p.x += aEnd * 0.06;
        vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float under = step(uRoof.x, p.x) * step(p.x, uRoof.z) * step(uRoof.y, p.z) * step(p.z, uRoof.w);
        vA = 0.2 * smoothstep(18.0, 1.5, -mv.z) * (1.0 - aEnd * 0.7) * (1.0 - under) * step(0.0, p.y); }`,
    fragmentShader: 'uniform float uOn; varying float vA; void main() { gl_FragColor = vec4(vec3(0.62, 0.66, 0.76) * vA * uOn, 1.0); }' });
  const ls = new THREE.LineSegments(g, m); ls.frustumCulled = false; world.add(ls); m.userData.ownMat = true;
  return m;
}
// a far-off city at night: towers with lit windows, red lights on the tall ones, street lights low down
function drawCity(x, w, h, sky, seed = 5) {
  if (sky) { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#04060c'); g.addColorStop(0.55, '#0a0e1a'); g.addColorStop(0.72, '#231a1c'); g.addColorStop(0.8, '#0b0b10'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  else x.clearRect(0, 0, w, h);
  const r = rng(seed), base = sky ? 0.78 : 0.86;
  for (let layer = 0; layer < 3; layer++) {
    let bx = -20;
    while (bx < w) {
      const bw = (24 + r() * 70) * (w / 1024 > 1.5 ? 0.8 : 1), bh = (0.12 + r() * (layer === 2 ? 0.32 : 0.22)) * h * (sky ? 1 : 1.5), top = h * base - bh + layer * (sky ? 18 : 6), shade = 6 + layer * 4;
      x.fillStyle = `rgb(${shade},${shade + 1},${shade + 4})`; x.fillRect(bx, top, bw, h - top);
      for (let wy = top + 6; wy < h - 6; wy += 7) for (let wx = bx + 4; wx < bx + bw - 4; wx += 6) if (r() < (layer === 2 ? 0.16 : 0.1)) { const warm = r() < 0.7; x.fillStyle = warm ? `rgba(255,${190 + r() * 50 | 0},${110 + r() * 60 | 0},${0.35 + r() * 0.5})` : `rgba(170,200,255,${0.3 + r() * 0.4})`; x.fillRect(wx, wy, 3, 3); }
      if (bh > h * 0.36 && r() < 0.6) { x.fillStyle = '#ff2a1a'; x.fillRect(bx + bw / 2, top - 3, 3, 3); }
      bx += bw + r() * 8;
    }
  }
  for (let i = 0; i < (sky ? 160 : 400); i++) { x.fillStyle = `rgba(255,${170 + r() * 60 | 0},90,${0.4 + r() * 0.5})`; x.fillRect(r() * w, h * (0.86 + r() * 0.12), 2, 2); }
}

// an office chair, as vertex-coloured boxes and cylinders (into a Geo-like builder)
function chairParts(add, x, z, rot) {
  const c = Math.cos(rot), s = Math.sin(rot), at = (dx, dz) => [x + dx * c + dz * s, z - dx * s + dz * c], K = [0.045, 0.045, 0.05], K2 = [0.07, 0.07, 0.075];
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + rot, ex = x + Math.cos(a) * 0.27, ez = z + Math.sin(a) * 0.27; add('box', [Math.min(x, ex) - 0.02, 0.06, Math.min(z, ez) - 0.02, Math.max(x, ex) + 0.02, 0.09, Math.max(z, ez) + 0.02], K); add('cyl', [ex, 0.03, ez], 0.028, 0.03, K, 'x'); }
  add('cyl', [x, 0.26, z], 0.028, 0.36, K2, 'y');
  const seat = at(0, 0), back = at(0, 0.24);
  add('box', [seat[0] - 0.24, 0.43, seat[1] - 0.24, seat[0] + 0.24, 0.5, seat[1] + 0.24], K);
  add('box', [back[0] - 0.22, 0.58, back[1] - 0.03, back[0] + 0.22, 1.06, back[1] + 0.03], K);
}
function chair(B, x, z, rot) { chairParts((t, a, b, c, d, e) => t === 'box' ? B.prop(...a, b) : B.cyl(a[0], a[1], a[2], b, c, d, e), x, z, rot); B.solid(x - 0.3, z - 0.3, x + 0.3, z + 0.3, 1.0); }
function chairObject() {
  const g = new Gfx.Geo();
  chairParts((t, a, b, c, d, e) => t === 'box' ? g.box(a[0], a[1], a[2], a[3], a[4], a[5], b) : g.cyl(a[0], a[1], a[2], b, c, d, e, 10), 0, 0, 0);
  const o = new THREE.Group(); o.add(new THREE.Mesh(g.build(), Gfx.propMat)); return o;
}
// pictures drawn in code; flatMat shows one as it is (no light, no fog: the city far away, a printed sign)
function canvasPic(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function flatMat(tex, power = 1, lit = false, cut = false) {
  tex.colorSpace = THREE.NoColorSpace;
  const m = new THREE.ShaderMaterial({ side: cut ? THREE.BackSide : THREE.FrontSide, uniforms: Object.assign({ uMap: { value: tex }, uPower: { value: power }, uLit: { value: lit ? 1 : 0 } }, lit ? { uLM: Gfx.U.uLM, uLMScale: Gfx.U.uLMScale } : {}),
    vertexShader: 'varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uMap; uniform float uPower; uniform float uLit; ${lit ? 'uniform sampler2D uLM; uniform float uLMScale;' : ''} varying vec2 vUv; varying vec3 vW;
void main() { float k = uPower; ${lit ? 'k *= 0.15 + texture2D(uLM, vW.xz * uLMScale).r * 1.6;' : ''} vec4 t = texture2D(uMap, vUv${cut ? ' * vec2(3.0, 1.0)' : ''}); ${cut ? 'if (t.a < 0.5) discard;' : ''} gl_FragColor = vec4(t.rgb * k, 1.0); }` });
  m.userData.ownMat = true; m.map = tex; return m;
}

function makeSet(name) {
  const S = SETS[name], B = setBuilder(SET_DEFS[name], S.W, S.H, S.C);
  S.build(B);
  return B.finish();
}
