/* Wrong Floor: the Tenant's body, made and posed in code.
   Too tall, starved: a ribcage you can count, knobs of spine down its back, arms that hang past its knees with long
   two-jointed fingers, and a long skull with a pale face stretched over the front of it like a mask: no eyes, only
   holes with something glinting far back in them, and a lipless mouth of needles whose jaw drops much further than a
   jaw should. Every bone is a group
   (joints rotate about their tops, limbs hang along -y, the body faces +z); each group's pieces are merged into one
   mesh with vertex colours (skin, bone, teeth, gums) for Gfx.tenantMat.
   Three postures blend into each other: a hunched stalk (walking), standing up tall (staring at you, peeking),
   and a low four-limbed gallop (chasing). Body.pose(T, dt) reads T.state, T.v, T.phase and a few T fields. */
'use strict';
const Body = (() => {
  const COL = { skin: [0.026, 0.023, 0.021], dark: [0.004, 0.003, 0.003], bone: [0.095, 0.085, 0.07], tooth: [0.55, 0.5, 0.36], gum: [0.1, 0.012, 0.01], nail: [0.11, 0.095, 0.075],
    face: [0.21, 0.195, 0.17], hollow: [0.115, 0.104, 0.088] };
  const merge = gs => THREE.BufferGeometryUtils.mergeGeometries(gs.map(g => (g.index ? g.toNonIndexed() : g)), false);
  function paint(g, rgb) { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = rgb[0]; a[i * 3 + 1] = rgb[1]; a[i * 3 + 2] = rgb[2]; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g; }
  // lumpy, wasted skin: push the surface in and out a little along its normals
  function lump(g, amt, seed) {
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (vnoise(x * 21 + seed, y * 17 + z * 19, seed) - 0.5) * 2 * amt; p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k); }
    g.computeVertexNormals(); return g;
  }
  // a limb: a lathe from its joint (y = 0) down to -len, tapering r0 -> r1, with an optional knob at the far end
  function limb(len, r0, r1, knob = 0, seg = 9) {
    const pts = [];
    pts.push(new THREE.Vector2(0.0005, -len - r1 * 0.9));
    for (let i = 10; i >= 0; i--) {
      const t = i / 10, y = -t * len;
      let r = lerp(r0, r1, t) * (1 - 0.18 * Math.sin(t * Math.PI));          // thinner in the middle: all bone
      if (knob) r += knob * Math.exp(-Math.pow((t - 0.96) / 0.06, 2));       // the knuckle of the next joint
      r += r0 * 0.25 * Math.exp(-Math.pow(t / 0.08, 2));                     // and of this one
      pts.push(new THREE.Vector2(r, y));
    }
    pts.push(new THREE.Vector2(0.0005, r0 * 0.8));
    return new THREE.LatheGeometry(pts, seg);
  }
  const at = (g, x, y, z) => g.translate(x, y, z);
  const ell = (rx, ry, rz, ws = 10, hs = 8) => new THREE.SphereGeometry(1, ws, hs).scale(rx, ry, rz);
  const joint = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
  const meshOn = (grp, geos, mat) => { const m = new THREE.Mesh(merge(geos), mat || Gfx.tenantMat); m.frustumCulled = false; grp.add(m); return m; };

  function make() {
    const root = new THREE.Group(), B = {}, seed = Math.random() * 100;
    B.hips = joint(root, 0, 1.15, 0);
    meshOn(B.hips, [paint(lump(ell(0.12, 0.075, 0.075), 0.012, seed), COL.skin), paint(at(ell(0.05, 0.03, 0.03), 0.09, 0.02, -0.02), COL.bone), paint(at(ell(0.05, 0.03, 0.03), -0.09, 0.02, -0.02), COL.bone)]);
    // spine: a waist like a wrist, then the ribs
    B.spine1 = joint(B.hips, 0, 0.04, 0);
    const vert = (y, r) => paint(at(ell(r, r * 0.8, r), 0, y, -0.06), COL.bone);
    meshOn(B.spine1, [paint(lump(at(limb(0.3, 0.06, 0.07), 0, 0.3, 0).scale(1.1, 1, 0.75), 0.008, seed + 1), COL.skin), vert(0.06, 0.018), vert(0.14, 0.018), vert(0.22, 0.019)]);
    B.spine2 = joint(B.spine1, 0, 0.3, 0);
    const chestSkin = paint(lump(at(ell(0.115, 0.19, 0.075), 0, 0.16, 0.0), 0.01, seed + 2), COL.skin);
    const ribs = [];
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) {
      const y = 0.29 - i * 0.04, w = 0.125 + Math.sin((i / 6) * Math.PI) * 0.02 - i * 0.004;
      const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.015 * s, y + 0.01, -0.07), new THREE.Vector3(w * s, y - 0.01, -0.035), new THREE.Vector3((w + 0.01) * s, y - 0.035, 0.02), new THREE.Vector3(0.06 * s, y - 0.06, 0.075), new THREE.Vector3(0.012 * s, y - 0.065, 0.085)]);
      ribs.push(paint(new THREE.TubeGeometry(curve, 10, 0.0085 - i * 0.0005, 4, false), COL.bone));
    }
    meshOn(B.spine2, [chestSkin, ...ribs, vert(0.04, 0.02), vert(0.12, 0.02), vert(0.2, 0.021), vert(0.28, 0.021), paint(at(ell(0.02, 0.09, 0.012), 0, 0.2, 0.08), COL.bone)]);
    B.chest = joint(B.spine2, 0, 0.32, 0);
    meshOn(B.chest, [paint(lump(at(ell(0.16, 0.06, 0.07), 0, 0.02, -0.005), 0.01, seed + 3), COL.skin), paint(at(ell(0.06, 0.012, 0.012), 0.08, 0.05, 0.03), COL.bone), paint(at(ell(0.06, 0.012, 0.012), -0.08, 0.05, 0.03), COL.bone), vert(0.04, 0.022)]);
    // a long neck, then the skull
    B.neck1 = joint(B.chest, 0, 0.06, 0.0);
    meshOn(B.neck1, [paint(lump(at(limb(0.17, 0.034, 0.03), 0, 0.17, 0), 0.006, seed + 4), COL.skin), paint(at(ell(0.013, 0.013, 0.013), 0, 0.06, -0.03), COL.bone), paint(at(ell(0.013, 0.013, 0.013), 0, 0.13, -0.03), COL.bone)]);
    B.neck2 = joint(B.neck1, 0, 0.17, 0);
    meshOn(B.neck2, [paint(lump(at(limb(0.14, 0.03, 0.028), 0, 0.14, 0), 0.006, seed + 5), COL.skin)]);
    B.head = joint(B.neck2, 0, 0.14, 0.01);
    // needles along an arc that follows the front of the face
    const teethRow = (y, z0, up, n, half, len, r = 0.0034) => {
      const out = [];
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1) - 0.5, a = t * half * 2, x = Math.sin(a) * 0.062, z = z0 - (1 - Math.cos(a)) * 0.07;
        const g = new THREE.ConeGeometry(r * (1 - Math.abs(t) * 0.4), len * (1 - Math.abs(t) * 0.55) * (0.8 + 0.4 * hash2(i, seed)), 4); if (!up) g.rotateX(Math.PI);
        g.rotateZ((hash2(seed, i) - 0.5) * 0.25);
        out.push(paint(at(g, x, y + (up ? len / 2 : -len / 2) * 0.9, z), COL.tooth));
      }
      return out;
    };
    // the dark back of a long skull, and the pale face over the front of it
    const cranium = paint(lump(at(ell(0.086, 0.14, 0.125, 16, 12), 0, 0.16, -0.025), 0.006, seed + 6), COL.skin);
    const face = paint(lump(at(ell(0.074, 0.13, 0.062, 18, 14), 0, 0.135, 0.052), 0.0035, seed + 9), COL.face);
    const brow = paint(at(ell(0.07, 0.018, 0.03), 0, 0.19, 0.088), COL.face);
    const cheekbones = [-1, 1].map(k => paint(at(ell(0.026, 0.012, 0.022), k * 0.054, 0.118, 0.088), COL.face));
    const hollows = [-1, 1].map(k => paint(at(ell(0.017, 0.022, 0.012), k * 0.056, 0.098, 0.09), COL.hollow));    // sunken cheeks
    const sockets = [-1, 1].map(k => paint(at(ell(0.025, 0.032, 0.02).rotateZ(k * 0.42), k * 0.034, 0.15, 0.1), COL.dark));   // no eyes
    const slits = [-1, 1].map(k => paint(at(ell(0.0035, 0.014, 0.006), k * 0.008, 0.112, 0.118), COL.dark));    // no nose
    const upperGum = paint(at(ell(0.058, 0.008, 0.05), 0, 0.072, 0.075), COL.gum);
    meshOn(B.head, [cranium, face, brow, ...cheekbones, ...hollows, ...sockets, ...slits, upperGum, ...teethRow(0.071, 0.116, false, 17, 0.95, 0.042)]);
    // something far back in the holes catches your light
    for (const k of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 6, 4), Gfx.eyeMat); e.position.set(k * 0.032, 0.146, 0.118); B.head.add(e); }
    // the jaw hangs from a hinge under the ears and can open very wide: pale chin, a second row of needles
    B.jaw = joint(B.head, 0, 0.072, -0.01);
    const jawBone = paint(lump(at(ell(0.06, 0.024, 0.068, 14, 8), 0, -0.024, 0.07), 0.003, seed + 7), COL.face);
    const chin = paint(at(ell(0.03, 0.03, 0.03), 0, -0.04, 0.112), COL.face);
    meshOn(B.jaw, [jawBone, chin, ...teethRow(-0.008, 0.124, true, 15, 0.9, 0.038), paint(at(ell(0.052, 0.01, 0.055), 0, -0.004, 0.07), COL.gum)]);
    B.mouth = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 8).scale(0.95, 0.5, 0.8), Gfx.mouthMat); B.mouth.position.set(0, 0.05, 0.068); B.head.add(B.mouth);
    // arms, down past the knees; four long fingers
    for (const s of [-1, 1]) {
      const J = {};
      J.sh = joint(B.chest, 0.17 * s, 0.035, -0.005);
      meshOn(J.sh, [paint(lump(limb(0.6, 0.045, 0.03, 0.012), 0.006, seed + 8 + s), COL.skin), paint(at(ell(0.035, 0.03, 0.035), 0, 0, 0), COL.skin)]);
      J.el = joint(J.sh, 0, -0.6, 0);
      meshOn(J.el, [paint(lump(limb(0.58, 0.032, 0.022, 0.008), 0.005, seed + 10 + s), COL.skin)]);
      J.hand = joint(J.el, 0, -0.58, 0);
      const palm = paint(lump(at(ell(0.03, 0.05, 0.012), 0, -0.045, 0), 0.003, seed + 12), COL.skin);
      meshOn(J.hand, [palm]);
      J.fingers = [];
      for (let f = 0; f < 4; f++) {
        const fx = (f - 1.5) * 0.016, a = joint(J.hand, fx, -0.085, 0); a.rotation.z = (f - 1.5) * 0.1 * s;
        meshOn(a, [paint(limb(0.11 + (f === 1 || f === 2 ? 0.02 : 0), 0.0075, 0.006, 0.003, 6), COL.skin)]);
        const b = joint(a, 0, -(0.11 + (f === 1 || f === 2 ? 0.02 : 0)), 0);
        meshOn(b, [paint(limb(0.1, 0.006, 0.003, 0, 6), COL.skin), paint(at(new THREE.ConeGeometry(0.004, 0.025, 4).rotateX(Math.PI), 0, -0.11, 0.001), COL.nail)]);
        J.fingers.push([a, b]);
      }
      J.hip = joint(B.hips, 0.09 * s, -0.03, 0);
      meshOn(J.hip, [paint(lump(limb(0.62, 0.06, 0.038, 0.016), 0.007, seed + 14 + s), COL.skin)]);
      J.knee = joint(J.hip, 0, -0.62, 0);
      meshOn(J.knee, [paint(lump(limb(0.6, 0.04, 0.026, 0.01), 0.005, seed + 16 + s), COL.skin)]);
      J.ankle = joint(J.knee, 0, -0.6, 0);
      const foot = paint(lump(at(ell(0.03, 0.022, 0.12), 0, -0.012, 0.07), 0.004, seed + 18), COL.skin);
      const toes = [0, 1, 2].map(t => paint(at(new THREE.CapsuleGeometry(0.008, 0.06, 2, 5).rotateX(Math.PI / 2), (t - 1) * 0.018, -0.02, 0.2), COL.skin));
      meshOn(J.ankle, [foot, ...toes]);
      B[s < 0 ? 'L' : 'R'] = J;
    }
    root.userData.B = B;
    return root;
  }

  // ---- posing ----
  function pose(T, dt) {
    const B = T.model.userData.B;
    const screaming = T.state === 'chase' && T.spotT > 0, chase = (T.state === 'chase' && !screaming) || T.state === 'caught';
    const tall = T.state === 'stare' || T.state === 'peek' || screaming;
    T.quad = (T.quad || 0) + ((chase ? 1 : 0) - (T.quad || 0)) * Math.min(1, dt * 4.5);
    T.tallK = (T.tallK || 0) + ((tall ? 1 : 0) - (T.tallK || 0)) * Math.min(1, dt * 2.5);
    const q = T.quad, s = T.tallK * (1 - q), w = Math.max(0, 1 - q - s);
    const mix = (a, b, c) => a * w + b * s + c * q;
    const sp = T.v || 0;
    T.phase += dt * (sp > 0.05 ? sp * (q > 0.5 ? 2.15 : 2.5) : 0);
    T.age = T.age || 0;
    const ph = T.phase, A = clamp(sp / 1.4, 0, 1) * 0.42 * (1 - q), G = clamp(sp / 3, 0, 1) * q;
    // head snaps to new angles; when it stares it tilts right over
    T.headT = (T.headT || 0) - dt;
    if (T.headT <= 0) { T.headTilt = (Math.random() - 0.5) * (chase ? 0.4 : 1.0) + (tall ? (Math.random() < 0.5 ? -1 : 1) * 0.55 : 0); T.headT = 0.35 + Math.random() * (chase ? 0.6 : tall ? 1.6 : 2.4); }
    T.tilt = (T.tilt || 0) + ((T.headTilt || 0) - (T.tilt || 0)) * Math.min(1, dt * 26);
    const bob = Math.abs(Math.sin(ph)) * (0.03 * w + 0.07 * q);
    B.hips.position.y = mix(1.1, 1.2, 0.78) + bob;
    B.hips.rotation.y = Math.sin(ph) * 0.12 * w;
    B.hips.rotation.x = mix(0, 0, 0.12 + Math.sin(ph * 2) * 0.06);
    B.spine1.rotation.x = mix(0.3, 0.04, 0.85) + Math.sin(ph * 2) * 0.03 * w;
    B.spine2.rotation.x = mix(0.22, 0.0, 0.55) + Math.sin(ph * 2 + 1) * 0.06 * q;
    B.chest.rotation.x = mix(0.12, -0.05, 0.22);
    B.chest.rotation.y = -Math.sin(ph) * 0.16 * w;
    B.neck1.rotation.x = mix(-0.42, 0.1, -1.05) + (T.state === 'stare' ? -0.05 : 0);
    B.neck2.rotation.x = mix(-0.18, 0.06, -0.45);
    B.head.rotation.x = mix(-0.08, 0.0, -0.22);
    B.head.rotation.z = T.tilt;
    B.head.rotation.y = (T.look || 0) * (1 - q);
    // the jaw: hangs a little; drops when it screams, gapes when it runs, unhinges when it has you
    const scream = T.spotT > 0 ? 1 : 0;
    T.jawK = (T.jawK || 0) + ((T.jawOpen != null ? T.jawOpen : Math.max(scream * 1.1, q * 0.55, 0.06 + s * 0.12)) - (T.jawK || 0)) * Math.min(1, dt * 14);
    B.jaw.rotation.x = T.jawK;
    B.mouth.scale.y = 0.2 + T.jawK * 1.3;
    // torso lean in the world, so arms can hang straight down while walking
    const lean = B.spine1.rotation.x + B.spine2.rotation.x + B.chest.rotation.x;
    for (const side of [-1, 1]) {
      const J = B[side < 0 ? 'L' : 'R'], p = ph + (side < 0 ? 0 : Math.PI), pf = ph * 1.0 + (side < 0 ? 0 : 0.5), pb = ph + Math.PI + (side < 0 ? 0 : 0.5);
      // legs
      J.hip.rotation.x = mix(-Math.sin(p) * A, 0.02, -0.25 - Math.sin(pb) * 0.7 * G);
      J.knee.rotation.x = mix(Math.max(0, Math.sin(p - 1.3)) * A * 1.6 + 0.08, 0.03, 0.55 + Math.max(0, Math.sin(pb - 1.1)) * 0.9 * G);
      J.ankle.rotation.x = mix(-Math.max(0, Math.sin(p - 1.3)) * A * 0.5, 0, -0.35);
      J.hip.rotation.z = mix(0, 0.04, 0.12) * side;
      // arms: hang (walking), dangle very still (tall), reach and claw at the floor (galloping)
      const hang = -lean * 0.85;
      J.sh.rotation.x = mix(hang + Math.sin(p + Math.PI) * A * 0.4 + Math.sin(T.age * 0.8 + side) * 0.04, hang * 0.9 + Math.sin(T.age * 0.5 + side) * 0.02, -1.15 - Math.sin(pf) * 0.75 * G);
      J.sh.rotation.z = mix(0.06, 0.03, 0.22) * side;
      J.el.rotation.x = mix(-0.12 - Math.max(0, Math.sin(p)) * A * 0.5, -0.05, -0.25 - Math.max(0, Math.sin(pf + 1)) * 0.8 * G);
      J.hand.rotation.x = mix(0.05, 0.0, 0.6);
      J.fingers.forEach(([a, b], i) => {
        const tw = Math.max(0, Math.sin(T.age * (2.6 + i * 0.7) + side * 2 + i)) * (0.3 + s * 0.5);
        a.rotation.x = -0.15 - tw * 0.6 - q * 0.4; b.rotation.x = -0.25 - tw * 0.8 - q * 0.5;
      });
    }
  }
  return { make, pose };
})();
