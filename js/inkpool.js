/* Quillshire: the one ink pool. Every mode (lobby, Arcade, Arena, story) leaves the same pool when a creature or player is blotted out:
   a wobbly-edged black puddle with a few stray drops, whose rim wavers; while it's soaked, the rim ripples hard and strings of ink lift
   off it and spiral up into the soaker. Each game keeps its own rules for who soaks what and what the ink is worth. */
window.QSInkPool = function (o) {
  const { scene, inkMat } = o, T = o.T, gY = o.gY || (() => 0), R = (a, b) => a + Math.random() * (b - a);
  const yOff = o.yOff ?? .07, order = o.order ?? 2;
  const pudMat = new THREE.MeshBasicMaterial({ color: 0x141210, transparent: true, opacity: .92, depthWrite: false });
  const sips = [], streakG = new THREE.CylinderGeometry(1, 1, 1, 5), UP = new THREE.Vector3(0, 1, 0), DIR = new THREE.Vector3();
  let n = 0;
  // a new pool of radius r (world units) at x,z
  function make(x, z, r) {
    const N = 26, g = new THREE.CircleGeometry(1, N), base = [];g.rotateX(-Math.PI / 2);
    for (let k = 0; k < N; k++) base.push(R(.78, 1.16));
    const y = gY(x, z) + yOff + (n++ % 8) * .004;
    const m = new THREE.Mesh(g, pudMat.clone()); m.position.set(x, y, z); m.renderOrder = order; scene.add(m);
    const drops = [];
    for (let k = 0; k < 4; k++) {
      const a = R(0, 6.28), d = R(1.2, 1.7), dx = x + Math.cos(a) * d * r, dz = z + Math.sin(a) * d * r;
      const dm = new THREE.Mesh(new THREE.CircleGeometry(R(.06, .13), 10), m.material); dm.position.set(dx, gY(dx, dz) + yOff, dz); dm.rotation.x = -Math.PI / 2; dm.renderOrder = order; scene.add(dm); drops.push(dm);
    }
    const p = { m, drops, base, ph: R(0, 6), born: T(), t0: T(), x, z, r, gy: gY(x, z) };
    shape(p, false, r);
    return p;
  }
  // the rim wavers; while soaked it ripples hard. rad is the pool's current radius; it grows in over a quarter second.
  function shape(p, soak, rad) {
    const pos = p.m.geometry.attributes.position, N = p.base.length, t = T(), grow = Math.min(1, (t - p.born) / .25), k0 = rad * (.4 + .6 * grow);
    for (let i = 1; i <= N; i++) {
      const a = (i - 1) / N * 6.283, w = 1 + Math.sin(a * 3 + t * (soak ? 7 : 1.2) + p.ph) * (soak ? .08 : .025) + Math.sin(a * 5 - t * (soak ? 9 : .8)) * (soak ? .05 : .015);
      const k = p.base[i - 1] * w * k0, vx = Math.cos(a) * k, vz = -Math.sin(a) * k; pos.setXYZ(i, vx, gY(p.x + vx, p.z + vz) - p.gy, vz);
    }
    pos.setXYZ(N + 1, pos.getX(1), pos.getY(1), pos.getZ(1)); pos.needsUpdate = true;
  }
  // how much is left, 0..1: the stray drops shrink with it
  function fade(p, life, opacity = 1) { p.drops.forEach(d => d.scale.setScalar(Math.max(0, life))); p.m.material.opacity = .92 * opacity; }
  function remove(p) { scene.remove(p.m); p.m.geometry.dispose(); p.drops.forEach(d => scene.remove(d)); }
  // strings of ink lift off the rim and swarm into the soaker; call while soaking
  function sip(p, rad, dt) {
    if (sips.length >= 140) return;
    for (let k = 0; k < 4; k++) if (Math.random() < dt * 30) {
      const a = R(0, 6.28), rr = rad * R(.75, 1.4), x = p.x + Math.cos(a) * rr, z = p.z + Math.sin(a) * rr, y = gY(x, z) + .12;
      const m = new THREE.Mesh(streakG, inkMat); m.position.set(x, y, z); m.scale.set(.02, .05, .02); scene.add(m);
      sips.push({ m, x, y, z, t0: T(), sw: (Math.random() < .5 ? -1 : 1) * R(2.5, 5.5) });
    }
  }
  // move the strings; to() gives where they fly to ({x,y,z}, the soaker's chest)
  function tick(dt, to, onArrive) {
    const t = T(), h = to();
    for (let i = sips.length - 1; i >= 0; i--) {
      const q = sips[i], dx = h.x - q.x, dy = h.y - q.y, dz = h.z - q.z, d = Math.hypot(dx, dy, dz) || 1, age = t - q.t0;
      if (d < .22 || age > 1.2) { scene.remove(q.m); sips.splice(i, 1); if (onArrive) onArrive(); continue }
      const sp = 1.6 + age * 24, mv = Math.min(d, sp * dt) / d, hz = Math.hypot(dx, dz) || 1, sw = q.sw * Math.min(1, d / 2.5) * dt, ox = q.x, oy = q.y, oz = q.z;
      q.x += dx * mv - dz / hz * sw; q.y += dy * mv + Math.min(.6, d * .2) * dt * 2; q.z += dz * mv + dx / hz * sw;
      const vx = q.x - ox, vy = q.y - oy, vz = q.z - oz, vl = Math.hypot(vx, vy, vz) || 1e-4, Ln = Math.max(.08, vl * 2.8), k = Math.min(1, age * 4), w = .022 + .032 * k;
      q.m.position.set(q.x - vx / vl * Ln / 2, q.y - vy / vl * Ln / 2, q.z - vz / vl * Ln / 2); q.m.quaternion.setFromUnitVectors(UP, DIR.set(vx / vl, vy / vl, vz / vl)); q.m.scale.set(w, Ln, w);
    }
  }
  return { make, shape, fade, remove, sip, tick, sips };
};
