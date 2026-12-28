/* Wrong Floor: the people with you when you play together (net.js). Office workers who stayed too late: a shirt,
   dark trousers, their phone held up in front of them with its light on (it lights the rooms for you too, gfx.js).
   They walk, run and crouch; when the Tenant takes one they go down and are gone. Their name floats over them. */
'use strict';
const People = (() => {
  const LOOKS = [
    { shirt: [0.6, 0.62, 0.66], legs: [0.05, 0.06, 0.09], hair: [0.05, 0.035, 0.025], skin: [0.44, 0.3, 0.23] },
    { shirt: [0.25, 0.35, 0.55], legs: [0.13, 0.13, 0.14], hair: [0.17, 0.1, 0.05], skin: [0.31, 0.2, 0.14] },
    { shirt: [0.5, 0.16, 0.14], legs: [0.09, 0.08, 0.07], hair: [0.02, 0.02, 0.02], skin: [0.19, 0.12, 0.085] },
    { shirt: [0.2, 0.36, 0.26], legs: [0.2, 0.17, 0.12], hair: [0.4, 0.28, 0.12], skin: [0.46, 0.34, 0.27] },
  ];
  const SHOE = [0.03, 0.025, 0.02], PHONE = [0.02, 0.02, 0.025];
  // a joint: a group at (x, y, z) in its parent, with boxes hanging off it
  function joint(parent, x, y, z, boxes) {
    const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j);
    if (boxes && boxes.length) { const g = new Gfx.Geo(); for (const b of boxes) g.box(...b); j.add(new THREE.Mesh(g.build(), Gfx.propMat)); }
    return j;
  }
  function nameTag(name) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    x.font = '40px VT323, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 6; x.strokeStyle = 'rgba(0,0,0,.85)'; x.strokeText(name, 128, 34); x.fillStyle = '#f0e2b8'; x.fillText(name, 128, 34);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false }));
    s.scale.set(0.9, 0.225, 1); s.position.y = 2.02; s.renderOrder = 5;
    return s;
  }
  function make(name, seat) {
    const C = LOOKS[seat % LOOKS.length], root = new THREE.Group(), B = {};
    B.hips = joint(root, 0, 0.95, 0, [[-0.17, -0.1, -0.1, 0.17, 0.08, 0.1, C.legs]]);
    B.spine = joint(B.hips, 0, 0.06, 0, [[-0.19, 0, -0.11, 0.19, 0.5, 0.11, C.shirt], [-0.07, 0.36, 0.105, 0.07, 0.5, 0.115, C.shirt.map(v => v * 0.82)]]);
    B.neck = joint(B.spine, 0, 0.5, 0, [[-0.05, 0, -0.05, 0.05, 0.08, 0.05, C.skin]]);
    B.head = joint(B.neck, 0, 0.08, 0.01, [[-0.095, 0, -0.11, 0.095, 0.24, 0.1, C.skin], [-0.1, 0.17, -0.12, 0.1, 0.27, 0.09, C.hair], [-0.1, 0.06, -0.12, 0.1, 0.2, -0.07, C.hair],
      [-0.06, 0.13, 0.1, -0.025, 0.15, 0.105, [0.02, 0.02, 0.02]], [0.025, 0.13, 0.1, 0.06, 0.15, 0.105, [0.02, 0.02, 0.02]]]);
    for (const [s, k] of [['L', -1], ['R', 1]]) {
      const sh = joint(B.spine, k * 0.235, 0.46, 0, [[-0.055, -0.3, -0.055, 0.055, 0.04, 0.055, C.shirt]]);
      const el = joint(sh, 0, -0.3, 0, [[-0.045, -0.27, -0.045, 0.045, 0, 0.045, C.shirt]]);
      const hand = joint(el, 0, -0.27, 0, [[-0.035, -0.09, -0.04, 0.035, 0, 0.04, C.skin]]);
      const hip = joint(B.hips, k * 0.1, -0.04, 0, [[-0.07, -0.45, -0.075, 0.07, 0.02, 0.075, C.legs]]);
      const knee = joint(hip, 0, -0.45, 0, [[-0.06, -0.44, -0.065, 0.06, 0, 0.065, C.legs]]);
      const foot = joint(knee, 0, -0.44, 0, [[-0.06, -0.06, -0.08, 0.06, 0.01, 0.17, SHOE]]);
      B[s] = { sh, el, hand, hip, knee, foot };
    }
    // the phone in the right hand, screen towards them; the light on its back, towards where they look
    B.phone = joint(B.R.hand, 0, -0.08, 0.03, [[-0.035, -0.075, -0.005, 0.035, 0.075, 0.005, PHONE]]);
    const glow = Gfx.glowMat(0xdde8ff, 0); glow.userData.ownMat = true;
    B.screen = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.12), glow); B.screen.position.set(0, 0, -0.006); B.screen.rotation.y = Math.PI; B.phone.add(B.screen);
    const led = Gfx.glowMat(0xffffff, 0); led.userData.ownMat = true;
    B.led = new THREE.Mesh(new THREE.CircleGeometry(0.012, 10), led); B.led.position.set(0.02, 0.05, 0.007); B.phone.add(B.led);
    const label = nameTag(name); root.add(label);
    root.userData.B = B;
    return { root, B, label, glow, led, name, seat, walk: 0, down: 0, gone: false, stepAcc: 0 };
  }
  // o: { speed (m/s), crouch 0..1, flash, pitch, sprint, down (seconds since taken, 0 if not) }
  function pose(av, dt, o) {
    const B = av.B, sp = clamp(o.speed / 2.4, 0, 1.6);
    av.walk += o.speed * dt * (o.sprint ? 2.6 : 3.1);
    const sw = Math.sin(av.walk), amp = (o.sprint ? 0.75 : 0.5) * Math.min(1, sp), cr = o.crouch || 0;
    B.hips.position.y = lerp(0.95, 0.58, cr) + Math.abs(Math.cos(av.walk)) * 0.03 * sp;
    B.spine.rotation.x = lerp(0.05, 0.42, cr) + (o.sprint ? 0.16 : 0.04 * sp);
    B.spine.rotation.z = (o.lean || 0) * 0.55;   // peeking (+: to their right)
    B.head.rotation.x = clamp(-o.pitch, -0.6, 0.6) - B.spine.rotation.x * 0.8;
    for (const [s, k] of [['L', 1], ['R', -1]]) {
      const J = B[s], ph = sw * k;
      J.hip.rotation.x = -ph * amp - cr * 1.25; J.knee.rotation.x = Math.max(0, -Math.cos(av.walk + (k > 0 ? 0 : Math.PI)) * amp * 1.1) + cr * 1.9;
      J.foot.rotation.x = -cr * 0.65;
      J.sh.rotation.x = ph * amp * 0.8; J.sh.rotation.z = -k * 0.08; J.el.rotation.x = -0.25 - 0.3 * sp;
    }
    // the phone held up in front, pointing where they look
    if (o.flash || o.holdPhone) { const R = B.R; R.sh.rotation.x = -1.05 - clamp(o.pitch, -0.6, 0.7) * 0.8 - B.spine.rotation.x; R.sh.rotation.z = 0.25; R.el.rotation.x = -0.45; R.hand.rotation.x = 0.35; }
    av.led.uniforms.uPower.value = o.flash ? 6 : 0; av.glow.uniforms.uPower.value = o.flash ? 0.9 : 0.15;
    // taken: they go down backwards, and soon there's nothing there
    if (o.down > 0) {
      const k = smooth(0, 0.7, o.down);
      av.root.rotation.x = -k * 1.45;
      av.label.visible = false;
      av.root.visible = o.down < 3.2 || (o.down < 4 && Math.random() < 0.5);
    } else { av.root.rotation.x = 0; av.label.visible = true; av.root.visible = true; }
  }
  // where their phone is (in their hand), and its light points where they look
  function phoneRay(av, yaw, pitch) {
    av.root.updateMatrixWorld(true);
    const p = new THREE.Vector3(); av.B.phone.getWorldPosition(p);
    return { pos: p, dir: new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)) };
  }
  return { make, pose, phoneRay, LOOKS };
})();
