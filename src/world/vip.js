// The VIP lounge: a small, quiet room away from the dance floor. You only go there if the other person
// has said yes. It is a place to actually hear each other, built far from the club (at x = 360).
import * as THREE from 'three';
import { Batch } from './prims.js';

export const VIP = { cx: 360, cz: 0, hw: 8, hd: 6 };

export function buildVip(scene, col) {
  const { cx, cz, hw, hd } = VIP;
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const bt = new Batch();
  const glow = (c, i = 1.3) => ({ emissive: c, emissiveIntensity: i });

  // shell: deep red carpet, dark walls, ceiling
  bt.box('#2a0f2e', hw * 2 + 2, 0.4, hd * 2 + 2, cx, -0.2, cz);
  bt.box('#160a1c', hw * 2 + 2, 5.5, 1, cx, 2.75, cz - hd - 0.5);
  bt.box('#160a1c', 1, 5.5, hd * 2 + 2, cx - hw - 0.5, 2.75, cz);
  bt.box('#160a1c', 1, 5.5, hd * 2 + 2, cx + hw + 0.5, 2.75, cz);
  bt.box('#160a1c', hw * 2 + 2, 5.5, 1, cx, 2.75, cz + hd + 0.5);
  bt.box('#0d0612', hw * 2 + 2, 0.5, hd * 2 + 2, cx, 5.7, cz);
  // curtains and glowing frames
  for (let i = -3; i <= 3; i++) bt.box(i % 2 ? '#7a1f55' : '#5e1744', 1.9, 4.6, 0.3, cx + i * 2.2, 2.4, cz - hd + 0.2);
  for (const dx of [-5, 5]) bt.box('#000', 2.2, 1.6, 0.1, cx + dx, 3.2, cz + hd - 0.1, 0, glow('#ff6fa8', 0.8));
  // string lights along the ceiling
  for (let i = -7; i <= 7; i++) bt.box('#000', 0.18, 0.18, 0.18, cx + i * 1.05, 5.3 - Math.abs(Math.sin(i)) * 0.25, cz - 2 + (i % 2) * 3, 0, glow(i % 2 ? '#ffd9a0' : '#ff9ec5', 1.6));
  // a big curved sofa and a low table
  bt.box('#4b1d52', 9, 0.7, 2.2, cx, 0.35, cz - hd + 2.2);
  bt.box('#5d2666', 9, 1.8, 0.6, cx, 1.1, cz - hd + 1.2);
  bt.box('#4b1d52', 2.2, 0.7, 5, cx - hw + 2.2, 0.35, cz - 0.4);
  bt.box('#5d2666', 0.6, 1.5, 5, cx - hw + 1.2, 0.9, cz - 0.4);
  bt.box('#1a1a24', 3.2, 0.5, 1.6, cx, 0.25, cz - hd + 4.6);
  bt.box('#000', 3.3, 0.05, 1.7, cx, 0.52, cz - hd + 4.6, 0, glow('#8e5cff', 0.9));
  bt.cyl('#bfc7d5', 0.4, 0.55, cx + 0.8, 0.8, cz - hd + 4.6, undefined, 12);
  for (const dx of [-0.2, 0.2]) bt.cyl('#2a8f5b', 0.08, 0.5, cx + 0.8 + dx, 1.2, cz - hd + 4.6, undefined, 8);
  for (const dx of [-1, 0.2]) bt.cyl('#e8eef8', 0.09, 0.22, cx + dx, 0.62, cz - hd + 4.4, undefined, 8);
  // a soft rug
  bt.box('#3b1a45', 7, 0.05, 4.5, cx, 0.03, cz + 0.8);
  col.box(cx, cz - hd + 2.2, 9.2, 2.4);
  col.box(cx - hw + 2.2, cz - 0.4, 2.4, 5.2);
  col.box(cx, cz - hd + 4.6, 3.4, 1.8);
  bt.build(group);

  const lights = [new THREE.PointLight('#ff6fa8', 70, 24, 2), new THREE.PointLight('#ffb36b', 45, 22, 2)];
  lights[0].position.set(cx - 2, 3.6, cz - 1);
  lights[1].position.set(cx + 3, 3.4, cz + 2);
  lights.forEach((l) => group.add(l));
  group.add(new THREE.HemisphereLight(0x8a5cc0, 0x2a0f2e, 0.5));

  return {
    group,
    bounds: { xMin: cx - hw + 0.8, xMax: cx + hw - 0.8, zMin: cz - hd + 4.2, zMax: cz + hd - 0.8 },
    playerPos: new THREE.Vector3(cx - 1.6, 0, cz + 1.4),
    guestPos: new THREE.Vector3(cx + 1.6, 0, cz + 1.4),
    update(t) {
      lights[0].intensity = 70 + Math.sin(t * 1.3) * 8;
      lights[1].intensity = 45 + Math.sin(t * 0.9 + 1) * 6;
    },
  };
}
