// Builds the Paris streets: a grid of cream Haussmann blocks with mansard roofs and shopfronts, a plaza with a
// fountain, a park with a carousel, the Seine with bridges and bookstalls, and the Eiffel Tower on the skyline.
// North is -z. Everything static is merged into a few meshes (see Batch) so the big map stays fast.
import * as THREE from 'three';
import { Batch, mat, mulberry32, shade } from './prims.js';

export const BOUNDS = { xMin: -93, xMax: 93, zMin: -93, zMax: 137 };
export const WARDROBE_POS = new THREE.Vector3(4.2, 0, -22);
/** A street basketball hoop in the plaza (for the Basketball accessory): ring centre, height and size. */
export const HOOP = { x: 34.5, z: 35, y: 3.05, r: 0.55 };

const B = 32, H = 16;                         // block size, half block
const ST = [-88, -44, 0, 44, 88];             // street centre lines (x and z)
const BC = [-66, -22, 22, 66];                // block centres (x and z)
const STREET_HALF = 6;                        // streets are 12 wide: 3 sidewalk + 6 road + 3 sidewalk
const TAU = Math.PI * 2;

const FACES = { E: { nx: 1, nz: 0, ry: Math.PI / 2 }, W: { nx: -1, nz: 0, ry: -Math.PI / 2 }, S: { nx: 0, nz: 1, ry: 0 }, N: { nx: 0, nz: -1, ry: Math.PI } };

const SHOPS = {
  cafe: { name: 'CAFÉ', sub: 'Coffee & pastries', color: '#c0392b', terrace: true, w: 3 },
  bistro: { name: 'BISTRO', sub: 'Restaurant', color: '#2e7d5b', terrace: true, w: 2 },
  creperie: { name: 'CRÊPERIE', sub: 'Sweet & savoury crêpes', color: '#e0a030', terrace: true, w: 1 },
  bakery: { name: 'BOULANGERIE', sub: 'Bakery', color: '#d9922e', w: 2 },
  flowers: { name: 'FLEURISTE', sub: 'Flower shop', color: '#d86a9a', w: 1 },
  books: { name: 'LIBRAIRIE', sub: 'Bookshop', color: '#3b5b92', w: 1 },
  cheese: { name: 'FROMAGERIE', sub: 'Cheese shop', color: '#c9a03a', w: 1 },
  choc: { name: 'CHOCOLATIER', sub: 'Chocolate shop', color: '#6d4c41', w: 1 },
  pharmacy: { name: 'PHARMACIE', sub: 'Pharmacy', color: '#2ecc71', w: 1 },
  gallery: { name: 'GALERIE', sub: 'Art gallery', color: '#636e72', w: 1 },
  boutique: { name: 'MAISON MIROIR', sub: 'Boutique & fitting room', color: '#ff7eb6', w: 0 },
  club: { name: 'LE CLUB', sub: 'Nightclub', color: '#c2185b', w: 0 },
};
const SHOP_BAG = Object.entries(SHOPS).flatMap(([k, s]) => Array(s.w).fill(k));

// ------------------------------------------------------------------ canvas textures
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function toTex(c, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  return t;
}

function facadeTexture() {
  const c = canvas(128, 480), g = c.getContext('2d');
  g.fillStyle = '#f2e7d0'; g.fillRect(0, 0, 128, 480);
  g.fillStyle = '#e4d7b7'; g.fillRect(0, 0, 6, 480); g.fillRect(122, 0, 6, 480);
  g.fillStyle = '#d6c8a6'; g.fillRect(0, 0, 128, 26);
  g.fillStyle = '#c3b38f'; g.fillRect(0, 26, 128, 5);
  const win = (y, h, balcony) => {
    g.fillStyle = '#8a9a78'; g.fillRect(30, y + 4, 12, h - 14); g.fillRect(86, y + 4, 12, h - 14); // shutters
    g.fillStyle = '#d6c8a6'; g.fillRect(40, y, 48, 6); // lintel
    g.fillStyle = '#4f6b85'; g.fillRect(44, y + 6, 40, h - 16);
    g.fillStyle = '#7f9fb8'; g.fillRect(46, y + 8, 16, h - 22);
    g.strokeStyle = '#f7f1e0'; g.lineWidth = 2; g.strokeRect(44, y + 6, 40, h - 16);
    g.beginPath(); g.moveTo(64, y + 6); g.lineTo(64, y + h - 10); g.moveTo(44, y + h * 0.45); g.lineTo(84, y + h * 0.45); g.stroke();
    if (balcony) { // wrought-iron balcony
      g.fillStyle = '#2b2b30'; g.fillRect(24, y + h - 12, 80, 3); g.fillRect(24, y + h - 2, 80, 3);
      for (let x = 26; x < 104; x += 6) g.fillRect(x, y + h - 12, 2, 12);
    } else { g.fillStyle = '#d6c8a6'; g.fillRect(38, y + h - 10, 52, 4); }
  };
  win(36, 62, true); win(104, 62, false); win(172, 62, false); win(240, 76, true);
  g.fillStyle = '#d6c8a6'; g.fillRect(0, 326, 128, 12); // string course
  g.fillStyle = '#cdbf9f'; g.fillRect(0, 338, 128, 142);
  g.strokeStyle = '#b9aa88'; g.lineWidth = 2;
  for (let y = 356; y < 480; y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
  g.fillStyle = '#3a4150'; g.fillRect(18, 356, 92, 112);
  g.fillStyle = '#4d576a'; g.fillRect(22, 360, 40, 56);
  return toTex(c, true);
}

function cobbleTexture() {
  const c = canvas(128, 128), g = c.getContext('2d');
  const r = mulberry32(5);
  g.fillStyle = '#6f6f76'; g.fillRect(0, 0, 128, 128);
  const cols = ['#7e7e85', '#8f8f96', '#9a9aa1', '#86868d', '#74747b'];
  for (let row = 0; row < 8; row++) for (let x = -12; x < 140; x += 24) {
    g.fillStyle = cols[Math.floor(r() * cols.length)];
    g.fillRect(x + (row % 2) * 12 + 1, row * 16 + 1, 22, 14);
  }
  return toTex(c, true);
}

function signTexture(text, sub, bg, fg = '#fffaf0') {
  const w = 512, h = sub ? 150 : 100, c = canvas(w, h), g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(5, 5, w - 10, h - 10);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold ${text.length > 9 ? 56 : 68}px Georgia, serif`;
  g.fillText(text, w / 2, sub ? 52 : h / 2 + 3);
  if (sub) { g.font = 'italic 600 34px Georgia, serif'; g.fillText(sub, w / 2, 112); }
  return toTex(c);
}


// ---- more building designs: glass towers, red brick, art deco, pastel townhouses
function glassTexture() {
  const c = canvas(128, 480), g = c.getContext('2d');
  g.fillStyle = '#2f4f63'; g.fillRect(0, 0, 128, 480);
  for (let row = 0; row < 11; row++) for (let colm = 0; colm < 4; colm++) {
    const lit = ((row * 7 + colm * 3) % 5) === 0;
    g.fillStyle = lit ? '#ffe9a8' : row % 2 ? '#7fb6cf' : '#6aa3be';
    g.fillRect(6 + colm * 30, 8 + row * 29, 26, 24);
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(6 + colm * 30, 8 + row * 29, 26, 5);
  }
  g.fillStyle = '#1d2f3b'; g.fillRect(0, 340, 128, 140); // ground floor
  g.fillStyle = '#9fd0e4'; for (let k = 0; k < 3; k++) g.fillRect(6 + k * 40, 352, 34, 100);
  return toTex(c, true);
}
function brickTexture() {
  const c = canvas(128, 480), g = c.getContext('2d');
  const r = mulberry32(11);
  g.fillStyle = '#8f4a3a'; g.fillRect(0, 0, 128, 480);
  for (let y = 0; y < 480; y += 8) for (let x = -8; x < 128; x += 16) { g.fillStyle = ['#9c5442', '#86433a', '#a65e4a', '#7d3d33'][Math.floor(r() * 4)]; g.fillRect(x + (y % 16 ? 8 : 0), y, 15, 7); }
  for (let row = 0; row < 4; row++) for (const x of [18, 78]) {
    const y = 28 + row * 76;
    g.fillStyle = '#e9e1cf'; g.fillRect(x - 3, y - 3, 38, 60);
    g.fillStyle = '#3d4f63'; g.fillRect(x, y, 32, 54);
    g.fillStyle = '#6f93b0'; g.fillRect(x + 2, y + 2, 13, 50);
    g.fillStyle = '#e9e1cf'; g.fillRect(x + 15, y, 2, 54); g.fillRect(x, y + 26, 32, 2);
  }
  g.fillStyle = '#d9d0bc'; g.fillRect(0, 336, 128, 8);
  g.fillStyle = '#6e3a30'; g.fillRect(0, 344, 128, 136);
  g.fillStyle = '#2b3340'; g.fillRect(20, 356, 88, 112);
  return toTex(c, true);
}
function decoTexture() {
  const c = canvas(128, 480), g = c.getContext('2d');
  g.fillStyle = '#efe6d2'; g.fillRect(0, 0, 128, 480);
  for (const x of [0, 40, 80, 120]) { g.fillStyle = '#d9cdb0'; g.fillRect(x, 0, 8, 480); }
  for (let row = 0; row < 7; row++) {
    const y = 22 + row * 46;
    for (const x of [12, 52, 92]) { g.fillStyle = '#34495e'; g.fillRect(x, y, 22, 30); g.fillStyle = '#6d8fb0'; g.fillRect(x + 2, y + 2, 18, 12); }
    g.fillStyle = '#d4af37'; g.fillRect(0, y + 36, 128, 4);
  }
  g.fillStyle = '#d4af37'; g.fillRect(0, 336, 128, 6);
  g.fillStyle = '#c9bd9f'; g.fillRect(0, 342, 128, 138);
  g.fillStyle = '#2d3640'; g.fillRect(18, 356, 92, 112);
  return toTex(c, true);
}
function pastelTexture() {
  const c = canvas(128, 480), g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 480);
  for (let row = 0; row < 4; row++) for (const x of [14, 78]) {
    const y = 24 + row * 76;
    g.fillStyle = '#f6f2e8'; g.fillRect(x - 4, y - 4, 44, 62);
    g.fillStyle = '#4a6078'; g.fillRect(x, y, 36, 54);
    g.fillStyle = '#8fb3cf'; g.fillRect(x + 2, y + 2, 15, 50);
    g.fillStyle = '#e9d9c0'; g.fillRect(x + 17, y, 2, 54);
    g.fillStyle = '#4d8a54'; g.fillRect(x - 3, y + 54, 42, 6);
    for (let k = 0; k < 5; k++) { g.fillStyle = ['#ff6f91', '#ffd166', '#ffffff'][k % 3]; g.fillRect(x + k * 8, y + 51, 5, 5); }
  }
  g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 336, 128, 144);
  g.fillStyle = '#3a4150'; g.fillRect(18, 356, 92, 112);
  return toTex(c, true);
}

// ------------------------------------------------------------------ builder
export function buildParis(scene, col) {
  const bt = new Batch();
  const r = mulberry32(1912);
  let clubSignMesh = null;
  const anchors = { cafe: [], bakery: [], plaza: [], park: [], quay: [], bridge: [], metro: [], boutique: [] };
  const walkRects = [];
  const facade = facadeTexture();
  const cobble = cobbleTexture();

  // ---- ground
  bt.box('#cfc9bb', 700, 0.2, 700, 0, -0.12, 0);
  bt.box('#a9bf94', 700, 0.1, 700, 0, -0.3, 0);

  // ---- streets: cobbled planes, then raised sidewalks along each block face
  const plane = (w, d, x, z, y, repeatX, repeatZ) => {
    const t = cobble.clone(); t.needsUpdate = true; t.repeat.set(repeatX, repeatZ);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: t }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z);
    scene.add(m);
  };
  const LEN = 190;
  for (const s of ST) {
    plane(STREET_HALF * 2, LEN, s, 0, 0.02, 12 / 5, LEN / 5);                    // vertical street
    plane(LEN, STREET_HALF * 2, 0, s, 0.03, LEN / 5, 12 / 5);                    // horizontal street
  }
  const SWK = '#dcd6c6', CURB = '#b8b2a2';
  for (const s of ST) {
    for (const c of BC) {
      for (const side of [-1, 1]) {
        const off = side * (STREET_HALF - 1.5); // sidewalk centre
        bt.box(SWK, 3, 0.16, B, s + off, 0.08, c);   // along vertical street x=s, spanning block range at z=c
        bt.box(CURB, 0.25, 0.2, B, s + side * (STREET_HALF - 3), 0.1, c);
        bt.box(SWK, B, 0.16, 3, c, 0.08, s + off);   // along horizontal street z=s
        bt.box(CURB, B, 0.2, 0.25, c, 0.1, s + side * (STREET_HALF - 3));
      }
    }
  }
  // crosswalks on the main junctions
  for (const sx of [-44, 0, 44]) for (const sz of [-44, 0, 44]) {
    for (let k = -2; k <= 2; k++) {
      for (const side of [-1, 1]) {
        bt.box('#f4f1e8', 0.7, 0.03, 2.6, sx + k * 1.3, 0.06, sz + side * 8);
        bt.box('#f4f1e8', 2.6, 0.03, 0.7, sx + side * 8, 0.06, sz + k * 1.3);
      }
    }
  }

  const facadeMats = ['#ffffff', '#f3ecdd', '#fff3d6', '#eadfd0'].map((tint) => {
    const t = facade.clone(); t.needsUpdate = true; t.repeat.set(6, 1);
    return new THREE.MeshLambertMaterial({ color: tint, map: t });
  });
  // ---- blocks: six different designs so the city does not look like one repeated building
  const styled = (tex, tint) => { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(6, 1); return new THREE.MeshLambertMaterial({ color: tint, map: t }); };
  const glassTex = glassTexture(), brickTex = brickTexture(), decoTex = decoTexture(), pastelTex = pastelTexture();
  const STYLES = ['haussmann', 'modern', 'brick', 'deco', 'pastel', 'belle'];
  const PASTELS = ['#ffd6e0', '#d6f5e3', '#fff1b8', '#d4e4ff', '#ffe0c2', '#e6d9ff'];
  const roofMat = (c) => new THREE.MeshLambertMaterial({ color: c });
  const slab = (w, h, d, x, y, z, color, rz = 0, rx = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), roofMat(color));
    m.position.set(x, y, z); m.rotation.z = rz; m.rotation.x = rx; scene.add(m);
  };
  const dormer = (x, y, z) => { bt.box('#e8ddc4', 1.8, 1.8, 1.4, x, y, z); bt.box('#4a5766', 2.2, 0.5, 1.8, x, y + 1.1, z); bt.box('#3a4150', 0.9, 1, 0.1, x, y, z); };
  const mansard = (cx, cz, h, w, d) => {
    bt.box('#cfc3a8', w + 0.8, 0.6, d + 0.8, cx, h + 0.3, cz);
    bt.box('#5b6b7b', w - 2, 3, d - 2, cx, h + 2.1, cz);
    bt.box('#6c7d8e', w - 8, 2.2, d - 8, cx, h + 4.7, cz);
    for (let a = -w / 2 + 4; a <= w / 2 - 4; a += 6) {
      dormer(cx + a, h + 2.2, cz + d / 2 - 1.1); dormer(cx + a, h + 2.2, cz - d / 2 + 1.1);
      dormer(cx + w / 2 - 1.1, h + 2.2, cz + a); dormer(cx - w / 2 + 1.1, h + 2.2, cz + a);
    }
    for (let k = 0; k < 3; k++) bt.box('#a65e46', 1.1, 3.2, 1.1, cx + (r() - 0.5) * (w - 12), h + 7, cz + (r() - 0.5) * (d - 12));
  };
  const shell = (cx, cz, h, w, d, mat) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(cx, h / 2, cz); scene.add(m); return m; };
  const building = (cx, cz, style, n) => {
    const w = B, d = B;
    if (style === 'modern') {
      const h = 32 + (n % 3) * 3;
      shell(cx, cz, h, w, d, styled(glassTex, '#ffffff'));
      bt.box('#3b4a57', w + 0.6, 0.8, d + 0.6, cx, h + 0.4, cz);
      bt.box('#aab6c0', w - 6, 2.4, d - 6, cx, h + 2, cz);
      bt.box('#7d8b97', 7, 3, 7, cx + 6, h + 3.7, cz - 5);
      bt.cyl('#cfd6dc', 0.15, 9, cx - 8, h + 5.5, cz + 6, undefined, 6);
      bt.box('#ff3b3b', 0.4, 0.4, 0.4, cx - 8, h + 10.2, cz + 6, 0, { emissive: '#ff3b3b', emissiveIntensity: 1.5 });
      return;
    }
    if (style === 'brick') {
      const h = 18 + (n % 2) * 2;
      shell(cx, cz, h, w, d, styled(brickTex, '#ffffff'));
      bt.box('#d9d0bc', w + 0.6, 0.7, d + 0.6, cx, h + 0.35, cz);
      // two long gable roofs (a pitched roof along z)
      for (const sgn of [-1, 1]) slab(w * 0.62, 0.7, d + 1.2, cx + sgn * w * 0.2, h + 2.4, cz, '#5a3a30', -sgn * 0.5);
      bt.box('#7a4a3a', 1.4, 3.6, 1.4, cx + 6, h + 3, cz + 7); bt.box('#7a4a3a', 1.4, 3.6, 1.4, cx - 7, h + 3, cz - 6);
      return;
    }
    if (style === 'deco') {
      const h = 26 + (n % 2) * 2;
      shell(cx, cz, h, w, d, styled(decoTex, '#fff6dc'));
      for (let t = 0; t < 3; t++) { const s = 1 - t * 0.22; const m = shell(cx, cz, 4, w * s, d * s, styled(decoTex, '#fff6dc')); m.position.y = h + 2 + t * 4; }
      bt.cyl('#d4af37', 0.5, 8, cx, h + 17, cz, { emissive: '#ffcf5a', emissiveIntensity: 0.5 }, 8);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bt.box('#d4af37', 1.2, 4, 1.2, cx + sx * (w / 2 - 0.6), h + 2, cz + sz * (d / 2 - 0.6));
      return;
    }
    if (style === 'pastel') {
      const h = 14 + (n % 2) * 2, tint = PASTELS[n % PASTELS.length];
      shell(cx, cz, h, w, d, styled(pastelTex, tint));
      bt.box('#f6f2e8', w + 0.6, 0.6, d + 0.6, cx, h + 0.3, cz);
      for (let a = -w / 2 + 3; a <= w / 2 - 3; a += 8) { // little stepped gables
        for (const sz of [-1, 1]) { bt.box(shadeHex(tint), 5, 3, 0.8, cx + a, h + 2, cz + sz * (d / 2 - 0.4)); bt.box(shadeHex(tint), 3, 2, 0.8, cx + a, h + 4.5, cz + sz * (d / 2 - 0.4)); }
        for (const sx of [-1, 1]) { bt.box(shadeHex(tint), 0.8, 3, 5, cx + sx * (w / 2 - 0.4), h + 2, cz + a); bt.box(shadeHex(tint), 0.8, 2, 3, cx + sx * (w / 2 - 0.4), h + 4.5, cz + a); }
      }
      bt.box('#b8736a', 1.4, 2.6, 1.4, cx + 5, h + 2, cz - 4);
      return;
    }
    if (style === 'belle') { // Belle Epoque: mansard roof plus green copper corner turrets
      const h = 24 + (n % 2) * 2;
      shell(cx, cz, h, w, d, facadeMats[(n + 2) % 4]);
      mansard(cx, cz, h, w, d);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const tx = cx + sx * (w / 2 - 1.8), tz = cz + sz * (d / 2 - 1.8);
        bt.cyl('#e8ddc4', 1.7, 6, tx, h + 3, tz, undefined, 12);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.2, 12), roofMat('#4f9a86'));
        cone.position.set(tx, h + 8.1, tz); scene.add(cone);
      }
      return;
    }
    // haussmann: the classic cream block with a zinc mansard roof
    const h = 22 + (n % 3) * 2;
    shell(cx, cz, h, w, d, facadeMats[n % 4]);
    mansard(cx, cz, h, w, d);
  };
  const shadeHex = (c) => shade(c, -0.12);

  // storefronts
  const toWorld = (cx, cz, face, along, out) => {
    const f = FACES[face];
    return f.nx !== 0 ? [cx + f.nx * (H + out), cz + along] : [cx + along, cz + f.nz * (H + out)];
  };
  const fbox = (color, cx, cz, face, along, out, y, wAlong, h, wOut, opts) => {
    const [x, z] = toWorld(cx, cz, face, along, out + wOut / 2);
    const f = FACES[face];
    bt.box(color, f.nx !== 0 ? wOut : wAlong, h, f.nx !== 0 ? wAlong : wOut, x, y, z, 0, opts);
  };
  const shopSign = (cx, cz, face, along, y, text, sub, bg) => {
    const [x, z] = toWorld(cx, cz, face, along, 0.15);
    const w = 7.2, h = sub ? 1.5 : 1.0;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTexture(text, sub, bg) }));
    m.position.set(x, y, z); m.rotation.y = FACES[face].ry;
    scene.add(m);
    return m;
  };
  const shopfront = (cx, cz, face, along, type) => {
    const s = SHOPS[type];
    fbox('#2f3b4a', cx, cz, face, along, 0, 1.9, 9, 2.4, 0.2);          // window
    fbox('#7a4b2a', cx, cz, face, along + 4.6, 0, 1.4, 1.5, 2.6, 0.25);  // door
    for (let k = 0; k < 5; k++) fbox(k % 2 ? '#fffaf0' : s.color, cx, cz, face, along - 4 + k * 2 + 1, 0.1, 3.7, 2, 0.25, 2.2); // striped awning
    if (type === 'club') { // glowing neon trim around the entrance
      const neon = { emissive: '#ff3ea5', emissiveIntensity: 1.6 };
      fbox('#000', cx, cz, face, along, 0.22, 3.25, 9.6, 0.22, 0.12, neon);
      fbox('#000', cx, cz, face, along, 0.22, 0.4, 9.6, 0.22, 0.12, neon);
      for (const dz of [-4.8, 4.8]) fbox('#000', cx, cz, face, along + dz, 0.22, 1.8, 0.22, 3.1, 0.12, neon);
      fbox('#000', cx, cz, face, along, 0.22, 1.8, 0.2, 2.9, 0.12, { emissive: '#2de2ff', emissiveIntensity: 1.2 });
    }
    const signMesh = shopSign(cx, cz, face, along, 5.2, s.name, s.sub, shade(s.color, -0.25));
    const front = toWorld(cx, cz, face, along, 1.5);
    if (type === 'cafe') anchors.cafe.push(new THREE.Vector3(front[0], 0, front[1]));
    if (type === 'bakery') anchors.bakery.push(new THREE.Vector3(front[0], 0, front[1]));
    if (type === 'boutique') anchors.boutique.push(new THREE.Vector3(front[0], 0, front[1]));
    if (type === 'club') { clubSignMesh = signMesh; anchors.clubDoor = new THREE.Vector3(front[0], 0, front[1]); }
    if (s.terrace) {
      for (let n = 0; n < 3; n++) {
        const [tx, tz] = toWorld(cx, cz, face, along - 3.2 + n * 3.2, 1.5);
        bt.cyl('#3a3a40', 0.06, 0.75, tx, 0.4, tz);
        bt.cyl('#e9e2d0', 0.5, 0.06, tx, 0.8, tz, undefined, 12);
        col.circle(tx, tz, 0.6);
        for (const o of [0.55, 2.45]) {
          const [kx, kz] = toWorld(cx, cz, face, along - 3.2 + n * 3.2, o);
          bt.box('#8b5a2b', 0.42, 0.06, 0.42, kx, 0.46, kz); bt.box('#8b5a2b', 0.42, 0.45, 0.06, kx, 0.7, kz + (face === 'S' ? 0.2 : face === 'N' ? -0.2 : 0));
        }
      }
    } else if (type === 'flowers') {
      for (let n = 0; n < 4; n++) {
        const [fx, fz] = toWorld(cx, cz, face, along - 3 + n * 2, 1.0);
        bt.box('#8b5a2b', 1.3, 0.7, 0.8, fx, 0.35, fz);
        bt.box(['#e74c3c', '#f1c40f', '#ff7eb6', '#ffffff'][n], 1.1, 0.35, 0.6, fx, 0.85, fz);
      }
    }
  };

  const special = {
    '1,2,E': [['cafe', -7], ['bakery', 7]],      // block (-22, 22) facing the main boulevard
    '2,1,W': [['boutique', 0]],                  // Maison Miroir faces the boulevard too
    '0,2,E': [['cafe', -6], ['books', 7]],
    '3,1,W': [['club', 0]],                      // the nightclub entrance (opens once you've earned it)
    '1,3,N': [['cafe', 0]],
  };
  const faceList = ['E', 'W', 'S', 'N'];
  let blockNo = 0;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const cx = BC[i], cz = BC[j];
    if ((i === 1 && j === 1) || (i === 2 && j === 2)) continue; // park and plaza
    building(cx, cz, STYLES[(i * 2 + j * 3 + blockNo) % STYLES.length], blockNo++);
    col.box(cx, cz, B, B);
    for (const face of faceList) {
      const key = `${i},${j},${face}`;
      const list = special[key] || [[SHOP_BAG[Math.floor(r() * SHOP_BAG.length)], -8], [SHOP_BAG[Math.floor(r() * SHOP_BAG.length)], 8]].filter(() => r() < 0.85);
      for (const [type, along] of list) shopfront(cx, cz, face, along, type);
    }
  }
  // street basketball hoop at the corner of the plaza: pole, backboard, ring and net
  {
    const hx = HOOP.x + 1.2, hz = HOOP.z;
    bt.cyl('#444a52', 0.12, 3.6, hx + 0.4, 1.8, hz, undefined, 8);
    bt.box('#ffffff', 0.12, 1.1, 1.7, hx - 0.1, HOOP.y + 0.45, hz);
    bt.box('#ff5a36', 0.14, 0.45, 0.7, hx - 0.1, HOOP.y + 0.3, hz, 0, { emissive: '#ff5a36', emissiveIntensity: 0.2 });
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(HOOP.r, 0.04, 8, 24), new THREE.MeshLambertMaterial({ color: '#ff7a1a' }));
    ringM.rotation.x = Math.PI / 2; ringM.position.set(HOOP.x, HOOP.y, HOOP.z); scene.add(ringM);
    const net = new THREE.Mesh(new THREE.CylinderGeometry(HOOP.r, HOOP.r * 0.6, 0.5, 10, 1, true), new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.7 }));
    net.position.set(HOOP.x, HOOP.y - 0.28, HOOP.z); scene.add(net);
    col.circle(hx + 0.4, hz, 0.35);
  }
  // Maison Miroir: a standing mirror on the sidewalk (the Wardrobe)
  const W = WARDROBE_POS;
  bt.cyl('#ff7eb6', 2.1, 0.05, W.x - 0.8, 0.2, W.z, { transparent: true, opacity: 0.5 }, 24);
  bt.cyl('#ffd1e8', 1.5, 0.06, W.x - 0.8, 0.22, W.z, { transparent: true, opacity: 0.7 }, 24);
  bt.box('#f2c14e', 0.25, 3.1, 1.9, W.x + 0.9, 1.6, W.z);
  bt.box('#d6f1ff', 0.1, 2.7, 1.5, W.x + 0.75, 1.6, W.z, 0, { transparent: true, opacity: 0.9 });
  bt.box('#f2c14e', 0.5, 0.2, 2.2, W.x + 0.9, 0.1, W.z);
  col.circle(W.x + 0.9, W.z, 0.5);

  // ---- tall trees along the main avenues (plane trees: some already turning autumn gold)
  const treeSpot = (x, z) => {
    const h = 3 + r() * 1.2, gold = r() < 0.3;
    const leaf = gold ? ['#d9a441', '#c97b3a'][Math.floor(r() * 2)] : ['#6fae5b', '#5e9c4d', '#7bbc63'][Math.floor(r() * 3)];
    bt.box('#6d5846', 0.5, h, 0.5, x, h / 2, z);
    bt.box(leaf, 3.4, 2.2, 3.4, x, h + 0.9, z);
    bt.box(shade(leaf, 0.12), 2.5, 1.7, 2.5, x, h + 2.4, z);
    bt.box(shade(leaf, 0.22), 1.5, 1.2, 1.5, x, h + 3.5, z);
    bt.box('#8a8a92', 1.1, 0.05, 1.1, x, 0.2, z);
    col.circle(x, z, 0.5);
  };
  const lamp = (x, z) => {
    bt.cyl('#2f4a3c', 0.12, 4.6, x, 2.3, z, undefined, 6);
    bt.box('#2f4a3c', 0.5, 0.25, 0.5, x, 0.12, z);
    bt.box('#fff3b0', 0.45, 0.6, 0.45, x, 4.8, z, 0, { emissive: '#ffe9a0', emissiveIntensity: 0.4 });
    bt.box('#2f4a3c', 0.65, 0.15, 0.65, x, 5.2, z);
    col.circle(x, z, 0.3);
  };
  const inJunction = (v) => ST.some((s) => Math.abs(v - s) < 9);
  for (const s of [-44, 0, 44]) {
    for (let t = -84; t <= 84; t += 11) {
      if (inJunction(t)) continue;
      for (const side of [-1, 1]) { treeSpot(s + side * 3.1, t); treeSpot(t, s + side * 3.1); }
    }
  }
  for (const s of ST) for (let t = -80; t <= 80; t += 22) {
    if (inJunction(t)) continue;
    lamp(s + 3.1, t + 5); lamp(t + 5, s - 3.1);
  }

  // ---- plaza block (22, 22): fountain, flower market, benches
  {
    const cx = BC[2], cz = BC[2];
    bt.box('#e2dac8', B, 0.12, B, cx, 0.06, cz);
    for (let k = -3; k <= 3; k++) { bt.box('#cfc6b0', 0.3, 0.14, B, cx + k * 4.4, 0.07, cz); bt.box('#cfc6b0', B, 0.14, 0.3, cx, 0.07, cz + k * 4.4); }
    bt.cyl('#cfc9bb', 4.8, 0.8, cx, 0.4, cz, undefined, 28);
    bt.cyl('#6cc1e0', 4.3, 0.84, cx, 0.42, cz, undefined, 28);
    bt.cyl('#d8d2c2', 1.1, 2.6, cx, 1.6, cz, undefined, 14);
    bt.cyl('#d8d2c2', 2, 0.4, cx, 2.8, cz, undefined, 16);
    bt.cyl('#6cc1e0', 1.7, 0.45, cx, 2.85, cz, undefined, 16);
    bt.cyl('#d8d2c2', 0.5, 1.5, cx, 3.7, cz, undefined, 10);
    col.circle(cx, cz, 4.9);
    const stallCols = ['#e74c3c', '#2e7d5b', '#d9922e', '#3b5b92'];
    for (let k = 0; k < 4; k++) {
      const sx = cx - 10 + k * 6.6, sz = cz - 12.5;
      bt.box('#a9855c', 3.2, 0.9, 1.4, sx, 0.45, sz);
      bt.box(['#e74c3c', '#f1c40f', '#ff7eb6', '#ffffff'][k], 2.8, 0.4, 1.0, sx, 1.1, sz);
      for (let q = 0; q < 4; q++) bt.box(q % 2 ? '#fffaf0' : stallCols[k], 0.9, 0.2, 2.2, sx - 1.35 + q * 0.9, 2.7, sz + 0.2);
      bt.box('#555', 0.12, 2.7, 0.12, sx - 1.5, 1.35, sz - 0.5); bt.box('#555', 0.12, 2.7, 0.12, sx + 1.5, 1.35, sz - 0.5);
      col.box(sx, sz, 3.4, 1.6);
    }
    // crêpe cart
    bt.box('#f2c14e', 2, 1.1, 1.2, cx + 11, 0.65, cz + 10); bt.cyl('#c0392b', 1.6, 0.15, cx + 11, 2.5, cz + 10, undefined, 14); bt.cyl('#555', 0.06, 2, cx + 11, 1.5, cz + 10, undefined, 6);
    col.box(cx + 11, cz + 10, 2.2, 1.4);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU, bx = cx + Math.cos(a) * 9, bz = cz + Math.sin(a) * 9;
      bt.box('#8b5a2b', 1.9, 0.12, 0.6, bx, 0.5, bz, -a); bt.box('#3a3a40', 1.9, 0.5, 0.1, bx - Math.sin(a) * 0.3, 0.8, bz + Math.cos(a) * 0.3, -a);
      col.circle(bx, bz, 0.7);
    }
    for (const [dx, dz] of [[-13, -13], [13, -13], [-13, 13], [13, 13], [0, 14.5], [-14.5, 0]]) treeSpot(cx + dx, cz + dz);
    for (const [dx, dz] of [[-6, -6], [6, 6], [6, -6], [-6, 6]]) lamp(cx + dx * 1.4, cz + dz * 1.4);
    anchors.plaza.push(new THREE.Vector3(cx - 8, 0, cz + 4), new THREE.Vector3(cx + 8, 0, cz - 3), new THREE.Vector3(cx, 0, cz + 9), new THREE.Vector3(cx - 4, 0, cz - 8));
    walkRects.push({ x1: cx - 15, x2: cx + 15, z1: cz - 15, z2: cz + 15, w: 3 });
  }

  // ---- park block (-22, -22): pond, paths, carousel, statue
  {
    const cx = BC[1], cz = BC[1];
    bt.box('#8ecf7e', B, 0.14, B, cx, 0.07, cz);
    bt.box('#e3d6b8', 3, 0.16, B, cx, 0.09, cz); bt.box('#e3d6b8', B, 0.16, 3, cx, 0.09, cz);
    bt.cyl('#e3d6b8', 9, 0.16, cx, 0.09, cz, undefined, 28);
    bt.cyl('#8ecf7e', 7.2, 0.18, cx, 0.1, cz, undefined, 28);
    bt.cyl('#cfc9bb', 6.7, 0.5, cx, 0.25, cz, undefined, 28);
    bt.cyl('#69bddf', 6.1, 0.55, cx, 0.27, cz, undefined, 28);
    bt.cyl('#d8d2c2', 0.6, 1.6, cx, 1, cz, undefined, 10);
    col.circle(cx, cz, 6.8);
    // hedges with gaps for the paths
    for (const s of [-1, 1]) {
      for (const seg of [[-14.5, -4], [4, 14.5]]) {
        const mid = (seg[0] + seg[1]) / 2, len = seg[1] - seg[0];
        bt.box('#3f8a4a', len, 1, 1, cx + mid, 0.5, cz + s * 15.5); col.box(cx + mid, cz + s * 15.5, len, 1);
        bt.box('#3f8a4a', 1, 1, len, cx + s * 15.5, 0.5, cz + mid); col.box(cx + s * 15.5, cz + mid, 1, len);
      }
    }
    // flower beds
    [[-10, -10, '#ff7eb6'], [10, -10, '#f1c40f'], [-10, 10, '#e74c3c'], [10, 10, '#ffffff']].forEach(([dx, dz, c]) => {
      bt.box('#7a5a3a', 4.4, 0.4, 4.4, cx + dx, 0.25, cz + dz); bt.box(c, 4, 0.3, 4, cx + dx, 0.5, cz + dz); col.box(cx + dx, cz + dz, 4.4, 4.4);
    });
    // statue on a pedestal
    bt.box('#cfc9bb', 1.6, 1.4, 1.6, cx - 12, 0.7, cz + 12); bt.box('#b8a98a', 0.8, 1.8, 0.6, cx - 12, 2.2, cz + 12); bt.box('#b8a98a', 0.5, 0.5, 0.5, cx - 12, 3.3, cz + 12);
    col.circle(cx - 12, cz + 12, 1.2);
    // carousel
    const kx = cx + 10, kz = cz + 10;
    bt.cyl('#c0392b', 3.4, 0.4, kx, 0.35, kz, undefined, 20); bt.cyl('#f2c14e', 0.35, 3.6, kx, 2, kz, undefined, 8);
    bt.cyl('#fffaf0', 3.7, 0.4, kx, 3.8, kz, undefined, 20); bt.cyl('#3b5b92', 2.6, 0.5, kx, 4.2, kz, undefined, 20); bt.cyl('#c0392b', 1.4, 0.5, kx, 4.7, kz, undefined, 20);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      bt.box(['#fff', '#f2c14e', '#ff7eb6'][k % 3], 0.5, 0.7, 1.1, kx + Math.cos(a) * 2.3, 1.3, kz + Math.sin(a) * 2.3, -a);
      bt.cyl('#f2c14e', 0.05, 2.9, kx + Math.cos(a) * 2.3, 2.1, kz + Math.sin(a) * 2.3, undefined, 4);
    }
    col.circle(kx, kz, 3.8);
    for (let k = 0; k < 12; k++) {
      const a = r() * TAU, d = 9 + r() * 5;
      const tx = cx + Math.cos(a) * d, tz = cz + Math.sin(a) * d;
      if (Math.abs(tx - cx) < 3.5 || Math.abs(tz - cz) < 3.5) continue;
      if (Math.hypot(tx - kx, tz - kz) < 6) continue;
      treeSpot(tx, tz);
    }
    for (const [dx, dz] of [[5, 5], [-5, 5], [5, -5], [-5, -5]]) {
      const bx = cx + dx * 1.35, bz = cz + dz * 1.35;
      bt.box('#8b5a2b', 1.9, 0.12, 0.6, bx, 0.5, bz); col.circle(bx, bz, 0.7);
    }
    anchors.park.push(new THREE.Vector3(cx + 6, 0, cz + 1.5), new THREE.Vector3(cx - 6, 0, cz - 1.5), new THREE.Vector3(cx + 2, 0, cz - 11), new THREE.Vector3(cx - 10, 0, cz + 2));
    walkRects.push({ x1: cx - 15, x2: cx + 15, z1: cz - 15, z2: cz + 15, w: 3 });
  }

  // ---- Métro entrances
  for (const [mx, mz, rot] of [[4.6, -9, 0], [-47.6, 30, 0], [41.4, -30, 0], [-4.6, 52, 0]]) {
    bt.box('#2e7d5b', 2.4, 0.14, 3.2, mx, 0.2, mz);
    for (const s of [-1, 1]) { bt.box('#2e7d5b', 0.12, 1.1, 3.2, mx + s * 1.2, 0.75, mz); }
    bt.box('#2e7d5b', 2.4, 1.1, 0.12, mx, 0.75, mz + 1.6);
    bt.cyl('#2e7d5b', 0.07, 3.2, mx - 1.2, 1.6, mz - 1.6, undefined, 6); bt.cyl('#2e7d5b', 0.07, 3.2, mx + 1.2, 1.6, mz - 1.6, undefined, 6);
    bt.box('#2e7d5b', 2.6, 0.12, 0.12, mx, 3.2, mz - 1.6);
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshBasicMaterial({ map: signTexture('MÉTRO', '', '#2e7d5b') }));
    sm.position.set(mx, 2.9, mz - 1.62); sm.rotation.y = Math.PI; scene.add(sm);
    col.box(mx, mz, 2.6, 3.4);
    anchors.metro.push(new THREE.Vector3(mx, 0, mz + 3.2));
  }

  // ---- newsstands & advert columns
  for (const [x, z] of [[-4.8, 8], [4.8, -40], [-46.8, -10], [39.2, 48]]) {
    bt.cyl('#2f6d4a', 0.9, 3, x, 1.5, z, undefined, 14); bt.cyl('#2f6d4a', 1.05, 0.3, x, 3.1, z, undefined, 14); bt.cyl('#f2c14e', 0.92, 0.9, x, 1.6, z, undefined, 14);
    col.circle(x, z, 1.1);
  }

  // ---- the Seine: promenade, bookstalls, parapets, water, bridges, far bank
  const QZ0 = 94, QZ1 = 100, WZ0 = 100, WZ1 = 132, FZ1 = 137;
  bt.box('#d5cebd', B * 6, 0.16, QZ1 - QZ0, 0, 0.08, (QZ0 + QZ1) / 2);
  bt.box('#d5cebd', B * 6, 0.16, FZ1 - WZ1, 0, 0.08, (WZ1 + FZ1) / 2);
  // the river walls along both banks, with a gap wherever a bridge deck comes through (otherwise a wall runs across the bridge)
  const BRIDGES = [0, 44];
  const riverWall = (color, h, d, y, z) => {
    let spans = [[-95, 95]];
    for (const b of BRIDGES) spans = spans.flatMap(([a, c]) => (c <= b - STREET_HALF || a >= b + STREET_HALF) ? [[a, c]] : [[a, Math.min(c, b - STREET_HALF)], [Math.max(a, b + STREET_HALF), c]].filter(([p, q]) => q > p));
    for (const [a, c] of spans) bt.box(color, c - a, h, d, (a + c) / 2, y, z);
  };
  for (const bz of [WZ0 + 0.6, WZ1 - 0.6]) riverWall('#bdb5a2', 1.2, 1.2, 0.6, bz);
  riverWall('#9aa0a8', 1.4, 0.6, -0.5, WZ0 + 0.3); riverWall('#9aa0a8', 1.4, 0.6, -0.5, WZ1 - 0.3);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(190, WZ1 - WZ0), new THREE.MeshLambertMaterial({ color: '#4f9fc4' }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, -0.45, (WZ0 + WZ1) / 2); scene.add(water);
  for (let k = 0; k < 40; k++) bt.box('#8fcbe4', 2 + r() * 4, 0.02, 0.15, (r() - 0.5) * 180, -0.43, WZ0 + 2 + r() * 28);
  for (const bx of [-60, 20, 70]) { // boats
    const bz = WZ0 + 9 + r() * 14;
    bt.box('#3b5b92', 7, 0.9, 2.2, bx, -0.1, bz); bt.box('#f4f1e8', 4, 1, 1.8, bx - 0.5, 0.8, bz); bt.box('#c0392b', 4.4, 0.2, 2.1, bx - 0.5, 1.4, bz);
  }
  for (const bx of BRIDGES) {
    bt.box('#cfc7b4', STREET_HALF * 2, 0.5, WZ1 - WZ0 + 0.4, bx, -0.1, (WZ0 + WZ1) / 2);
    bt.box('#e0dac9', STREET_HALF * 2, 0.16, WZ1 - WZ0, bx, 0.08, (WZ0 + WZ1) / 2);
    for (const z of [WZ0 + 6, (WZ0 + WZ1) / 2, WZ1 - 6]) bt.box('#a9a393', STREET_HALF * 2 - 1, 2.6, 1.4, bx, -1.4, z);
    for (const s of [-1, 1]) {
      bt.box('#2b2b30', 0.15, 1.1, WZ1 - WZ0, bx + s * (STREET_HALF - 0.2), 0.7, (WZ0 + WZ1) / 2);
      for (let z = WZ0 + 2; z < WZ1; z += 8) lamp(bx + s * (STREET_HALF - 0.6), z);
    }
    anchors.bridge.push(new THREE.Vector3(bx, 0, (WZ0 + WZ1) / 2 - 6), new THREE.Vector3(bx, 0, (WZ0 + WZ1) / 2 + 6));
  }
  // water is solid except the bridge decks
  const edges = [-93, -6, 6, 38, 50, 93];
  for (let k = 0; k < edges.length; k += 2) col.box((edges[k] + edges[k + 1]) / 2, (WZ0 + WZ1) / 2, edges[k + 1] - edges[k], WZ1 - WZ0);
  // green bookstalls (bouquinistes) on the near promenade
  for (let x = -86; x <= 86; x += 5.4) {
    if (BRIDGES.some((b) => Math.abs(x - b) < 9)) continue;
    bt.box('#2e5a42', 3.4, 1.3, 1.2, x, 0.75, WZ0 - 0.9);
    bt.box('#264c37', 3.5, 0.15, 1.5, x, 1.45, WZ0 - 0.95);
    bt.box(['#c0392b', '#f1c40f', '#3b5b92', '#e8e1d0'][Math.floor(r() * 4)], 2.6, 0.3, 0.6, x, 1.3, WZ0 - 0.9);
    col.box(x, WZ0 - 0.9, 3.6, 1.3);
    if (Math.floor((x + 90) / 5.4) % 3 === 0) anchors.quay.push(new THREE.Vector3(x, 0, WZ0 - 2.6));
  }
  for (let x = -80; x <= 80; x += 16) { // benches + trees on the far bank
    if (BRIDGES.some((b) => Math.abs(x - b) < 10)) continue;
    bt.box('#8b5a2b', 1.9, 0.12, 0.6, x, 0.5, WZ1 + 2.5); col.circle(x, WZ1 + 2.5, 0.7);
    treeSpot(x + 8, WZ1 + 4);
  }
  // the far-west corner of the far bank: a solid bench with a tall back and a tree behind it. The lost scrunchie (the hidden
  // flashback, see KEEPSAKE_POS in town.js) lies in the gap behind the bench, out of sight from anyone walking along the bank.
  const NX = -89, NZ = 135;
  bt.box('#3a3a40', 0.5, 0.28, 1.7, NX, 0.3, NZ);                  // solid base under the seat (nothing to see through)
  bt.box('#8b5a2b', 0.6, 0.12, 1.9, NX, 0.5, NZ);                  // seat
  bt.box('#6f4722', 0.12, 0.7, 1.9, NX - 0.25, 0.9, NZ);           // tall back, on the side away from the path
  col.box(NX, NZ, 0.7, 1.9);
  treeSpot(-91.9, 136.3);
  walkRects.push({ x1: -93, x2: 93, z1: QZ0, z2: QZ1, w: 2 }, { x1: -93, x2: 93, z1: WZ1 + 0.2, z2: FZ1, w: 1 });
  for (const bx of BRIDGES) walkRects.push({ x1: bx - 5, x2: bx + 5, z1: WZ0, z2: WZ1, w: 1 });
  // far bank buildings (behind the far quay)
  for (let x = -80; x <= 80; x += B) building(x, FZ1 + 20, 24, B, 26, Math.abs(x / B));
  col.box(0, FZ1 + 20, 190, 26);

  // ---- streets as walk areas
  for (const s of ST) {
    walkRects.push({ x1: s - 6, x2: s + 6, z1: BOUNDS.zMin, z2: 94, w: 2 });
    walkRects.push({ x1: BOUNDS.xMin, x2: BOUNDS.xMax, z1: s - 6, z2: s + 6, w: 2 });
  }

  // ---- iron fence around the playable edge
  for (let t = -92; t <= 92; t += 4) {
    bt.box('#2b2b30', 0.15, 1.3, 0.15, -93.5, 0.65, t); bt.box('#2b2b30', 0.15, 1.3, 0.15, 93.5, 0.65, t); bt.box('#2b2b30', 0.15, 1.3, 0.15, t, 0.65, -93.5);
  }
  bt.box('#2b2b30', 0.1, 0.1, 187, -93.5, 1.1, 0); bt.box('#2b2b30', 0.1, 0.1, 187, 93.5, 1.1, 0); bt.box('#2b2b30', 187, 0.1, 0.1, 0, 1.1, -93.5);

  // ---- skyline: outer ring of blocks and the Eiffel Tower
  for (let k = -3; k <= 3; k++) {
    building(k * 38, -120, 30 + (Math.abs(k) % 2) * 6, 36, 22, Math.abs(k));
    building(-125, k * 38, 30, 22, 36, Math.abs(k) + 1);
    building(125, k * 38, 28, 22, 36, Math.abs(k) + 2);
  }
  eiffel(bt, -105, -190);

  bt.build(scene);
  const clubSign = clubSignMesh && { mesh: clubSignMesh, closed: signTexture('CLOSED', 'Come back with more rizz', '#2b2024'), open: signTexture('LE CLUB', 'Nightclub · Open now', '#c2185b') };
  if (clubSign) clubSign.mesh.material.map = clubSign.closed;
  return { anchors, walkRects, wardrobePos: WARDROBE_POS, clubSign };
}

function eiffel(bt, ex, ez) {
  const iron = '#7a6a58';
  for (let i = 0; i < 12; i++) { // four tapering legs
    const spread = 22 - i * 1.25, y = 2 + i * 3.2, s = 5 - i * 0.28;
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bt.box(iron, s, 3.3, s, ex + sx * spread, y, ez + sz * spread);
  }
  bt.box(iron, 50, 2, 50, ex, 22, ez);
  for (let i = 0; i < 16; i++) { const s = 17 - i * 0.9, w = 4 - i * 0.18; for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bt.box(iron, w, 3.4, w, ex + sx * s * 0.5, 26 + i * 3.4, ez + sz * s * 0.5); }
  bt.box(iron, 18, 2, 18, ex, 60, ez);
  bt.box(iron, 6, 36, 6, ex, 80, ez);
  bt.box(iron, 10, 2, 10, ex, 100, ez);
  bt.box(iron, 3, 24, 3, ex, 113, ez);
  bt.box('#c9b27a', 1, 14, 1, ex, 132, ez);
}
