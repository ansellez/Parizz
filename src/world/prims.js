// Tiny shared helpers for building everything out of boxes and cylinders.
import * as THREE from 'three';

export const boxGeo = new THREE.BoxGeometry(1, 1, 1);
export const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 18);
export const gemGeo = new THREE.OctahedronGeometry(1, 0);

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, ...opts });
    matCache.set(key, m);
  }
  return m;
}

export function box(parent, w, h, d, color, x = 0, y = 0, z = 0, opts) {
  const m = new THREE.Mesh(boxGeo, mat(color, opts));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// Cylinder with its axis along Z when `alongZ` (used for lenses), otherwise along Y.
export function cyl(parent, r, h, color, x = 0, y = 0, z = 0, opts, alongZ = false) {
  const m = new THREE.Mesh(cylGeo, mat(color, opts));
  m.scale.set(r, h, r);
  m.position.set(x, y, z);
  if (alongZ) m.rotation.x = Math.PI / 2;
  parent.add(m);
  return m;
}

const _c = new THREE.Color();
/** Lighten (amt > 0) or darken (amt < 0) a hex colour. */
export function shade(hex, amt) {
  _c.set(hex);
  if (amt >= 0) _c.lerp(new THREE.Color('#ffffff'), amt);
  else _c.lerp(new THREE.Color('#000000'), -amt);
  return '#' + _c.getHexString();
}

/** Small seeded PRNG so towns and matches can be deterministic. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Static batching: collect lots of boxes/cylinders by material, then merge each
// material into one mesh. Keeps the big Paris map to a few hundred draw calls.
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export class Batch {
  constructor() { this.groups = new Map(); }

  _g(color, opts) {
    const key = color + JSON.stringify(opts || {});
    let g = this.groups.get(key);
    if (!g) { g = { color, opts, geos: [] }; this.groups.set(key, g); }
    return g;
  }

  box(color, w, h, d, x, y, z, ry = 0, opts) {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (ry) geo.rotateY(ry);
    geo.translate(x, y, z);
    this._g(color, opts).geos.push(geo);
  }

  cyl(color, r, h, x, y, z, opts, seg = 10) {
    const geo = new THREE.CylinderGeometry(r, r, h, seg);
    geo.translate(x, y, z);
    this._g(color, opts).geos.push(geo);
  }

  build(parent) {
    for (const g of this.groups.values()) {
      const merged = mergeGeometries(g.geos, false);
      parent.add(new THREE.Mesh(merged, mat(g.color, g.opts)));
      g.geos.forEach((geo) => geo.dispose());
    }
    this.groups.clear();
  }
}
