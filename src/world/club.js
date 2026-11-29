// The nightclub interior, built far from the street (at x = 300) and switched on when you step inside.
// A glowing dance floor, DJ stage with an LED screen, a bar, a VIP lounge, moving coloured lights and beams.
import * as THREE from 'three';
import { Batch, mulberry32 } from './prims.js';

export const CLUB = { cx: 300, cz: 0, hw: 22, hd: 17 };
const NEON = ['#ff3ea5', '#2de2ff', '#8e5cff', '#ffd23e'];

export function buildClub(scene, col) {
  const { cx, cz, hw, hd } = CLUB;
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const bt = new Batch();
  const glow = (c, i = 1.5) => ({ emissive: c, emissiveIntensity: i });

  // ---- shell: floor, walls (with a doorway on the south side), ceiling
  bt.box('#08080f', hw * 2 + 2, 0.4, hd * 2 + 2, cx, -0.2, cz);
  bt.box('#0c0c16', hw * 2 + 2, 8, 1, cx, 4, cz - hd - 0.5);      // north
  bt.box('#0c0c16', 1, 8, hd * 2 + 2, cx - hw - 0.5, 4, cz);       // west
  bt.box('#0c0c16', 1, 8, hd * 2 + 2, cx + hw + 0.5, 4, cz);       // east
  bt.box('#0c0c16', hw - 3.2, 8, 1, cx - (hw + 3.2) / 2, 4, cz + hd + 0.5); // south, left of door
  bt.box('#0c0c16', hw - 3.2, 8, 1, cx + (hw + 3.2) / 2, 4, cz + hd + 0.5); // south, right of door
  bt.box('#0c0c16', 6.4, 2.5, 1, cx, 6.75, cz + hd + 0.5);        // above the door
  bt.box('#05050b', hw * 2 + 2, 0.5, hd * 2 + 2, cx, 8.2, cz);     // ceiling
  // neon strips along the walls and around the door
  for (let i = 0; i < 4; i++) {
    const c = NEON[i % 4];
    bt.box('#000', hw * 2, 0.18, 0.18, cx, 6.8 - i * 0.5, cz - hd + 0.1, 0, glow(c));
    bt.box('#000', 0.18, 0.18, hd * 2, cx - hw + 0.1, 6.8 - i * 0.5, cz, 0, glow(c));
    bt.box('#000', 0.18, 0.18, hd * 2, cx + hw - 0.1, 6.8 - i * 0.5, cz, 0, glow(c));
  }
  bt.box('#000', 0.2, 6, 0.2, cx - 3.2, 3, cz + hd - 0.1, 0, glow('#ff3ea5'));
  bt.box('#000', 0.2, 6, 0.2, cx + 3.2, 3, cz + hd - 0.1, 0, glow('#ff3ea5'));

  // ---- stage, DJ booth, speakers
  bt.box('#16161f', 18, 1.2, 5.5, cx, 0.6, cz - hd + 2.9);
  bt.box('#22222e', 6, 1.2, 1.7, cx, 1.8, cz - hd + 4.6);
  for (const dx of [-1.6, 1.6]) { bt.cyl('#111', 0.7, 0.12, cx + dx, 2.45, cz - hd + 4.6, undefined, 18); bt.cyl('#2de2ff', 0.55, 0.14, cx + dx, 2.47, cz - hd + 4.6, glow('#2de2ff', 0.8), 18); }
  for (const sx of [-1, 1]) {
    bt.box('#0d0d14', 2.4, 5, 2.4, cx + sx * 11.5, 2.5, cz - hd + 2);
    bt.cyl('#1a1a26', 0.8, 0.2, cx + sx * 11.5, 1.6, cz - hd + 3.3, undefined, 16);
    bt.cyl('#1a1a26', 0.55, 0.2, cx + sx * 11.5, 3.6, cz - hd + 3.3, undefined, 16);
  }
  col.box(cx, cz - hd + 2.9, 18, 5.5);
  // stage edge strip and two dance poles for the live performers (they are clothed and stylised)
  bt.box('#000', 18, 0.1, 0.12, cx, 1.2, cz - hd + 5.7, 0, glow('#ff3ea5', 1.6));
  for (const sx of [-1, 1]) {
    bt.cyl('#d9dde8', 0.07, 5, cx + sx * 6.5, 3.7, cz - hd + 2.4, undefined, 10);
    bt.cyl('#2de2ff', 0.2, 0.1, cx + sx * 6.5, 1.25, cz - hd + 2.4, glow('#2de2ff', 1.3), 14);
  }

  // ---- bar along the west wall
  bt.box('#1b1320', 1.6, 1.2, 15, cx - hw + 3, 0.6, cz + 1);
  bt.box('#ff3ea5', 1.7, 0.08, 15.1, cx - hw + 3, 1.25, cz + 1, 0, glow('#ff3ea5', 0.9));
  bt.box('#2b1d33', 0.8, 4, 15, cx - hw + 0.9, 2.2, cz + 1);
  const rr = mulberry32(31);
  for (let i = 0; i < 18; i++) bt.box('#000', 0.28, 0.7, 0.28, cx - hw + 1.4, 1.9 + (i % 3) * 0.9, cz - 6 + (i / 3 | 0) * 2.3 + rr() * 0.3, 0, glow(NEON[i % 4], 1.1));
  for (let z = -5; z <= 7; z += 2.6) bt.cyl('#2b2b38', 0.3, 0.9, cx - hw + 5.1, 0.45, cz + z, undefined, 10);
  col.box(cx - hw + 3, cz + 1, 1.8, 15);

  // ---- VIP lounge on the east side
  for (let k = 0; k < 3; k++) {
    const z = cz - 3 + k * 5.5;
    bt.box('#3a1b52', 2.4, 0.8, 4, cx + hw - 3, 0.4, z);
    bt.box('#4b2468', 0.6, 1.8, 4, cx + hw - 1.6, 1.1, z);
    bt.box('#000', 2.5, 0.06, 4.1, cx + hw - 3, 0.05, z, 0, glow('#8e5cff', 1));
    bt.box('#1a1a24', 1.4, 0.7, 1.4, cx + hw - 6.4, 0.35, z);
    col.box(cx + hw - 3, z, 2.6, 4.2);
    col.circle(cx + hw - 6.4, z, 0.9);
  }

  // ---- pillars with neon rings
  for (const [px, pz] of [[-12, 9], [12, 9], [-12, -6], [12, -6]]) {
    bt.cyl('#10101a', 0.7, 8, cx + px, 4, cz + pz, undefined, 14);
    bt.cyl('#000', 0.78, 0.2, cx + px, 1.2, cz + pz, glow('#2de2ff', 1.4), 14);
    bt.cyl('#000', 0.78, 0.2, cx + px, 6.4, cz + pz, glow('#ff3ea5', 1.4), 14);
    col.circle(cx + px, cz + pz, 0.9);
  }
  // ---- more exotic: go-go cages, lounge podiums, an aerial hoop, an aquarium wall, a chandelier, neon palms
  for (const sx of [-1, 1]) { // glowing go-go platforms with cage bars, either side of the floor
    const px = cx + sx * 12.5, pz = cz + 2;
    bt.box('#12121c', 3.2, 1.6, 3.2, px, 0.8, pz);
    bt.box('#000', 3.3, 0.1, 3.3, px, 1.6, pz, 0, glow(sx < 0 ? '#2de2ff' : '#ff3ea5', 1.6));
    for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + 0.4; bt.cyl('#d9dde8', 0.05, 3.2, px + Math.cos(a) * 1.4, 3.2, pz + Math.sin(a) * 1.4, undefined, 8); }
    bt.cyl('#000', 1.5, 0.08, px, 4.8, pz, glow(sx < 0 ? '#2de2ff' : '#ff3ea5', 1.4), 20);
    col.box(px, pz, 3.4, 3.4);
  }
  for (const z of [-3, 2.5]) { // little podiums beside the VIP sofas for the lounge dancers
    bt.cyl('#1c1228', 0.9, 0.7, cx + hw - 6.4, 0.35, cz + z + 0.0, undefined, 20);
    bt.cyl('#000', 0.95, 0.06, cx + hw - 6.4, 0.73, cz + z, glow('#8e5cff', 1.5), 20);
  }
  // aerial hoop above the stage
  bt.cyl('#000', 1.15, 0.1, cx, 5.5, cz - hd + 3.6, glow('#ffd23e', 1.6), 24);
  bt.cyl('#bbb', 0.03, 3, cx - 0.8, 7, cz - hd + 3.6, undefined, 6);
  bt.cyl('#bbb', 0.03, 3, cx + 0.8, 7, cz - hd + 3.6, undefined, 6);
  // aquarium wall on the north-west corner
  bt.box('#0a2a4a', 0.4, 3.2, 8, cx - hw + 0.5, 2.6, cz - hd + 9, 0, glow('#2de2ff', 0.7));
  bt.box('#021426', 0.2, 3.0, 7.8, cx - hw + 0.8, 2.6, cz - hd + 9);
  col.box(cx - hw + 0.8, cz - hd + 9, 1.2, 8);
  // chandelier of glowing crystals over the lounge
  bt.cyl('#bbb', 0.04, 2, cx + hw - 5, 7.2, cz + 3, undefined, 6);
  for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; bt.box('#000', 0.16, 0.5, 0.16, cx + hw - 5 + Math.cos(a) * 0.9, 5.9 - (k % 2) * 0.35, cz + 3 + Math.sin(a) * 0.9, 0, glow(NEON[k % 4], 1.8)); }
  // neon palm trees on the back corners
  for (const sx of [-1, 1]) {
    const px = cx + sx * 19, pz = cz - hd + 7.5;
    bt.cyl('#3a2a18', 0.22, 4.6, px, 2.3, pz, undefined, 8);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; bt.box('#000', 0.14, 0.14, 1.9, px + Math.cos(a) * 0.9, 4.7, pz + Math.sin(a) * 0.9, -a + Math.PI / 2, glow(k % 2 ? '#35ff9b' : '#ff3ea5', 1.5)); }
  }
  bt.build(group);

  // ---- the performers' lounges beside the stage: roped off until you have earned the points
  const ropes = new THREE.Group();
  const signTex = (text) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#1a0f2a'; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#ffd23e'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 116);
    g.fillStyle = '#ffd23e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 38px Georgia, serif';
    g.fillText(text[0], 256, 48); g.font = 'italic 600 28px Georgia, serif'; g.fillStyle = '#fff'; g.fillText(text[1], 256, 92);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const signs = [];
  for (const sx of [-1, 1]) {
    const x0 = cx + sx * 12, x1 = cx + sx * 19, zf = cz - 7;
    for (const x of [x0, (x0 + x1) / 2, x1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.1, 8), new THREE.MeshLambertMaterial({ color: '#d4af37' }));
      post.position.set(x, 0.55, zf); ropes.add(post);
    }
    for (let k = 0; k < 2; k++) {
      const rope = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0) / 2, 0.07, 0.07), new THREE.MeshLambertMaterial({ color: '#c2185b' }));
      rope.position.set((x0 + x1) / 2 + (k ? 1 : -1) * Math.abs(x1 - x0) / 4, 0.9, zf); ropes.add(rope);
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.1), new THREE.MeshBasicMaterial({ map: signTex(["PERFORMERS' LOUNGE", 'unlocks with points']) }));
    sign.position.set((x0 + x1) / 2, 2.5, zf - 0.2); group.add(sign); signs.push(sign);
  }
  group.add(ropes);
  const setLoungeOpen = (open) => {
    ropes.visible = !open;
    for (const s of signs) { s.material.map = signTex(open ? ["PERFORMERS' LOUNGE", 'say hello'] : ["PERFORMERS' LOUNGE", 'unlocks with points']); s.material.needsUpdate = true; }
  };

  // ---- laser fan from the DJ booth, and fish in the aquarium
  const lasers = [];
  for (let i = 0; i < 7; i++) {
    const pivot = new THREE.Group();
    pivot.position.set(cx, 3.2, cz - hd + 4.6);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 26, 6), new THREE.MeshBasicMaterial({ color: i % 2 ? '#35ff9b' : '#ff2e63', transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.rotation.x = Math.PI / 2; beam.position.z = 13;
    pivot.add(beam); group.add(pivot);
    lasers.push({ pivot, ph: i * 0.9 });
  }
  const fish = [];
  for (let i = 0; i < 9; i++) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.14), new THREE.MeshBasicMaterial({ color: ['#ffb347', '#ff6f91', '#7ae7ff', '#f9f871'][i % 4] }));
    group.add(f); fish.push({ f, ph: i * 1.7, y: 1.5 + (i % 4) * 0.55, z: -hd + 5.5 + (i % 7) * 0.9 });
  }

  // ---- the dance floor: a grid of tiles whose colours chase each other
  const tiles = [];
  for (let gx = 0; gx < 6; gx++) for (let gz = 0; gz < 6; gz++) {
    const m = new THREE.MeshLambertMaterial({ color: '#06060a', emissive: '#ff3ea5', emissiveIntensity: 0.9 });
    const t = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 2.9), m);
    t.position.set(cx - 7.5 + gx * 3, 0.06, cz - 6 + gz * 3);
    group.add(t);
    tiles.push({ m, gx, gz });
  }

  // ---- LED screen behind the DJ
  const sc = document.createElement('canvas');
  sc.width = 160; sc.height = 60;
  const sctx = sc.getContext('2d');
  const stex = new THREE.CanvasTexture(sc);
  stex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshBasicMaterial({ map: stex }));
  screen.position.set(cx, 5.2, cz - hd + 0.55);
  group.add(screen);

  // ---- disco ball
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 1), new THREE.MeshLambertMaterial({ color: '#dfe6ff', emissive: '#6a74a8', emissiveIntensity: 0.6, flatShading: true }));
  ball.position.set(cx, 6.6, cz - 1);
  group.add(ball);
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), new THREE.MeshBasicMaterial({ color: '#888' }));
  wire.position.set(cx, 7.5, cz - 1);
  group.add(wire);

  // ---- coloured lights that roam the room
  const lights = NEON.slice(0, 3).map((c) => {
    const l = new THREE.PointLight(c, 160, 34, 2);
    l.position.set(cx, 5.5, cz);
    group.add(l);
    return l;
  });
  group.add(new THREE.HemisphereLight(0x6a5acd, 0x1a0f2e, 0.45));

  // ---- visible light beams from the ceiling
  const beams = [];
  for (let i = 0; i < 6; i++) {
    const pivot = new THREE.Group();
    pivot.position.set(cx - 10 + i * 4, 8, cz - 2 + (i % 2) * 4);
    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 1.6, 9, 14, 1, true),
      new THREE.MeshBasicMaterial({ color: NEON[i % 4], transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    cone.position.y = -4.5;
    pivot.add(cone);
    group.add(pivot);
    beams.push({ pivot, ph: i * 1.1 });
  }

  const anchors = {
    floor: [[-4, -2], [4, -2], [0, 2], [-5, 4], [5, 4], [0, -5], [-2, 6], [3, 7]].map(([x, z]) => new THREE.Vector3(cx + x, 0, cz + z)),
    bar: [-6, -2, 2, 6].map((z) => new THREE.Vector3(cx - hw + 5.8, 0, cz + z)),
    lounge: [-3, 2.5, 8].map((z) => new THREE.Vector3(cx + hw - 6, 0, cz + z)),
    performers: [[-15.5, -9.4], [-13.5, -8.4], [-17, -8.2], [15.5, -9.4], [13.5, -8.4], [17, -8.2]].map(([x, z]) => new THREE.Vector3(cx + x, 0, cz + z)),
  };

  let frame = 0;
  function update(t) {
    tiles.forEach(({ m, gx, gz }) => m.emissive.setHSL((((gx + gz) * 0.08 + t * 0.15) % 1 + 1) % 1, 1, 0.5));
    lights.forEach((l, i) => { l.position.set(cx + Math.sin(t * 0.8 + i * 2.1) * 12, 5.5, cz + Math.cos(t * 0.6 + i * 1.7) * 8); });
    beams.forEach(({ pivot, ph }, i) => { pivot.rotation.x = Math.sin(t * 0.9 + ph) * 0.7; pivot.rotation.z = Math.cos(t * 0.7 + ph * 1.3) * 0.7; });
    ball.rotation.y = t * 0.6;
    lasers.forEach(({ pivot, ph }) => { pivot.rotation.y = Math.sin(t * 0.7 + ph) * 1.1; pivot.rotation.x = -0.35 + Math.sin(t * 1.1 + ph * 1.3) * 0.25; });
    fish.forEach(({ f, ph, y, z }) => { f.position.set(cx - hw + 0.95 + Math.sin(t * 0.3 + ph) * 0.0, y + Math.sin(t * 1.2 + ph) * 0.15, cz + z + Math.sin(t * 0.5 + ph) * 1.2); f.rotation.y = Math.cos(t * 0.5 + ph) > 0 ? 0 : Math.PI; });
    if (++frame % 3 === 0) { // LED screen: bouncing equaliser bars
      sctx.fillStyle = '#0a0518'; sctx.fillRect(0, 0, 160, 60);
      for (let i = 0; i < 20; i++) {
        const h = 8 + (Math.sin(t * 6 + i * 0.9) * 0.5 + 0.5) * 36;
        sctx.fillStyle = NEON[i % 4];
        sctx.fillRect(4 + i * 7.6, 56 - h, 5.4, h);
      }
      sctx.fillStyle = '#fff'; sctx.font = 'bold 15px sans-serif'; sctx.textAlign = 'center';
      sctx.fillText('LE CLUB', 80, 16);
      stex.needsUpdate = true;
    }
  }

  return {
    group,
    bounds: { xMin: cx - hw + 0.8, xMax: cx + hw - 0.8, zMin: cz - hd + 6.2, zMax: cz + hd - 0.8 },
    spawn: new THREE.Vector3(cx, 0, cz + hd - 3),
    exitPos: new THREE.Vector3(cx, 0, cz + hd - 1),
    djPos: new THREE.Vector3(cx, 1.2, cz - hd + 4.9),
    // where the performers dance on stage (y = stage height)
    // go-go cages, lounge podiums, an aerial hoop (y is the standing height)
    setLoungeOpen,
    gogoSpots: [-1, 1].map((sx) => new THREE.Vector3(cx + sx * 12.5, 1.6, cz + 2)),
    podiumSpots: [-3, 2.5].map((z) => new THREE.Vector3(cx + hw - 6.4, 0.75, cz + z)),
    aerialSpot: new THREE.Vector3(cx, 3.2, cz - hd + 3.6),
    stageSpots: [[-6.5, 2.9], [6.5, 2.9], [-3.2, 1.6], [3.2, 1.6]].map(([x, z]) => new THREE.Vector3(cx + x, 1.2, cz - hd + z)),
    anchors,
    walkRects: [
      { x1: cx - 10, x2: cx + 10, z1: cz - 8, z2: cz + 12, w: 5 },
      { x1: cx - hw + 5, x2: cx - hw + 7.5, z1: cz - 6, z2: cz + 8, w: 1 },
      { x1: cx + hw - 7, x2: cx + hw - 5, z1: cz - 4, z2: cz + 10, w: 1 },
    ],
    update,
  };
}
