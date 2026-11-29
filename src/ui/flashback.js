// Easter egg: a live 3D flashback. A girl he used to like: walking to class, working out at the gym, looking at the moon,
// dinner, one long look into her eyes, then the rejection and a single tear. Nothing is a picture: the two avatars are
// really there, walking and doing each thing in small 3D scenes, drawn with plain lighting (no filters, no text).
// The song is optional: drop your own copy at public/the-one-that-got-away.mp3 and it plays. Without it, a quiet
// synthesized piano plays instead.
import './flashback.css';
import * as THREE from 'three';
import { Avatar } from '../avatar/builder.js';
import { defaultAvatar, setPick } from '../avatar/state.js';
import { byId } from '../avatar/items.js';
import { box, cyl } from '../world/prims.js';
import { getSettings } from '../game/settings.js';
import { startSadPiano, stopSadPiano } from '../audio.js';

export const SONG_FILE = 'the-one-that-got-away.mp3';
// Which part of the song to use (found by measuring its loudness). The soft bridge starts around 2:00, the big final chorus
// lands at 2:43 (163.1s) and the song fades out from 3:40 to 3:47. Starting 9.5s before the chorus makes it hit just as the
// second scene (the gym) cuts in, and the 14s tear scene then ends as the song fades away.
const SONG_START = 153.6;

let active = null;
export const flashbackActive = () => !!active;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const sm = (a, b, x) => { const k = clamp01((x - a) / (b - a)); return k * k * (3 - 2 * k); }; // smoothstep
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------------------------------------------------------------- the two of them
/** Her: long auburn hair, soft pink hoodie, a little blush. Never named. */
function herLook() {
  const a = defaultAvatar();
  setPick(a, byId.skin_light); setPick(a, byId.hair_long); a.colors.hair = '#7a4a2a';
  setPick(a, byId.eyes_lashes); setPick(a, byId.brows_arched); setPick(a, byId.mouth_smile);
  setPick(a, byId.top_hoodie); a.colors.top = '#f6c1d9';
  setPick(a, byId.bottom_jeans); a.colors.bottom = '#3b5b92';
  setPick(a, byId.shoes_sneakers);
  a.extras = ['extra_blush']; a.accessories = ['accessory_earrings'];
  a.pronoun = 'she'; a.name = 'Her';
  return a;
}
const HELD = ['accessory_kopi', 'accessory_boba', 'accessory_kopiking', 'accessory_basketball'];
/** A copy of avatar data with a different outfit for one scene. */
function outfit(d, { pick = {}, add = [], colors = {} } = {}) {
  const c = JSON.parse(JSON.stringify(d));
  c.pick = { ...c.pick, ...pick };
  c.accessories = [...(c.accessories || []).filter((x) => !HELD.includes(x) && !add.includes(x)), ...add];
  c.colors = { ...c.colors, ...colors };
  return c;
}

/** An avatar standing in a scene. Scenes pose the limbs after tick() to add what the built-in walking and idling lack. */
class Actor {
  constructor(root, data, x = 0, z = 0, yaw = 0) {
    this.a = new Avatar(data);
    this.a.group.userData.avatar = this.a;
    this.pos = new THREE.Vector3(x, 0, z);
    this.yaw = yaw;
    this.sitH = null;
    this.next = 0;
    root.add(this.a.group);
    this.tick(0);
  }
  tick(dt, moving = false, speed = 1) {
    const a = this.a;
    a.update(dt, { moving, speed });
    let lift = 0;
    if (this.sitH != null) { // sitting: thighs flat, hips on the seat
      for (const l of a.legs) l.rotation.x = -1.52;
      a.body.position.y = 0; a.body.scale.y = 1;
      lift = this.sitH + 0.14 - a.metrics.legLen;
    }
    a.group.position.set(this.pos.x, this.pos.y + lift, this.pos.z);
    a.group.rotation.y = this.yaw + (a.yawOff || 0);
  }
  /** Mouth flaps while talking: a quick happy face now and then. */
  talk(t, on = true) {
    if (!on || t < this.next) return;
    this.a.setExpression('happy', 0.2);
    this.next = t + rnd(0.28, 0.65);
  }
  get head() { return this.a.head; }
}

// ---------------------------------------------------------------- scenery helpers
function lights(root, { sky = 0xffffff, ground = 0x888888, hemi = 1.2, sun = 0xffffff, sunI = 1.5, sunPos = [10, 20, 10] } = {}) {
  root.add(new THREE.HemisphereLight(sky, ground, hemi));
  const d = new THREE.DirectionalLight(sun, sunI);
  d.position.set(...sunPos);
  root.add(d);
}
function tree(root, x, z, crown = '#5f8f4a', s = 1) {
  cyl(root, 0.22 * s, 2.2 * s, '#6b4a2b', x, 1.1 * s, z);
  box(root, 2.3 * s, 1.8 * s, 2.3 * s, crown, x, 2.9 * s, z);
  box(root, 1.5 * s, 1.2 * s, 1.5 * s, crown, x, 4.2 * s, z);
}
function lamp(root, x, z) {
  cyl(root, 0.07, 3.4, '#2b2b30', x, 1.7, z);
  box(root, 0.4, 0.22, 0.4, '#ffe9a8', x, 3.5, z, { emissive: '#ffd77a', emissiveIntensity: 0.6 });
}
function glowBox(root, w, h, d, color, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color }));
  m.position.set(x, y, z);
  root.add(m);
  return m;
}
function makeRain(root, { n = 1200, size = [12, 9, 12], speed = 13, color = '#b9cbe6', opacity = 0.5 } = {}) {
  const pos = new Float32Array(n * 6), off = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { off[i * 3] = (Math.random() - 0.5) * size[0]; off[i * 3 + 1] = Math.random() * size[1]; off[i * 3 + 2] = (Math.random() - 0.5) * size[2]; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mesh = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
  mesh.frustumCulled = false;
  root.add(mesh);
  return {
    update(dt, c) {
      for (let i = 0; i < n; i++) {
        let y = off[i * 3 + 1] - speed * dt;
        if (y < 0) y += size[1];
        off[i * 3 + 1] = y;
        const x = c.x + off[i * 3], z = c.z + off[i * 3 + 2];
        pos.set([x, y, z, x - 0.03, y + 0.45, z], i * 6);
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}
function makePetals(root, { n = 260, size = [10, 7, 10] } = {}) {
  const pos = new Float32Array(n * 3), seed = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { seed[i * 3] = (Math.random() - 0.5) * size[0]; seed[i * 3 + 1] = Math.random() * size[1]; seed[i * 3 + 2] = (Math.random() - 0.5) * size[2]; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mesh = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffb6cf', size: 0.09 }));
  mesh.frustumCulled = false;
  root.add(mesh);
  return {
    update(t, dt, c) {
      for (let i = 0; i < n; i++) {
        let y = seed[i * 3 + 1] - dt * (0.45 + (i % 5) * 0.08);
        if (y < 0) y += size[1];
        seed[i * 3 + 1] = y;
        pos[i * 3] = c.x + seed[i * 3] + Math.sin(t * 0.8 + i) * 0.5;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = c.z + seed[i * 3 + 2] + Math.cos(t * 0.6 + i * 1.3) * 0.5;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- the scenes
// Each scene builds itself into `c.root` and returns { dur, update(t, dt) }. The avatars face +Z; yaw turns them toward +X.

/** 1. Walking to class, side by side, along a campus path that just keeps going. */
function walkScene(c, D) {
  const { root, scene, camera } = c;
  scene.background = new THREE.Color('#a9d8ff'); scene.fog = new THREE.Fog('#cfe6f5', 25, 95);
  lights(root, { hemi: 1.25, ground: 0xb9ab98, sun: 0xfff3d6, sunI: 1.9, sunPos: [20, 40, 15] });
  box(root, 400, 0.2, 140, '#a9bf94', 0, -0.12, 0);
  box(root, 160, 0.06, 4.2, '#cfc9bb', 30, 0.03, 0);
  for (const z of [-2.2, 2.2]) box(root, 160, 0.12, 0.25, '#b8b2a2', 30, 0.06, z);
  for (let x = -10; x < 70; x += 6.5) {
    tree(root, x + rnd(-1, 1), -5.5 + rnd(-1, 1), x % 13 < 6 ? '#5f8f4a' : '#d8a03c');
    tree(root, x + 3 + rnd(-1, 1), 6.2 + rnd(-1, 1), '#6a9a52', 0.9);
    if (x % 13 < 6) lamp(root, x + 2, -2.9);
  }
  for (let i = 0; i < 16; i++) tree(root, -14 + i * 6.5 + rnd(-1.5, 1.5), -20 + rnd(-4, 3), ['#6a9a52', '#5f8f4a', '#d8a03c'][i % 3], rnd(1.1, 1.6)); // a far line of trees

  const bp = (d, col) => outfit(d, { add: ['accessory_backpack'], colors: { acc_accessory_backpack: col } });
  const me = new Actor(root, bp(D.me, '#4a6fa5'), 24, 0.55, Math.PI / 2);
  const her = new Actor(root, bp(D.her, '#c97ba0'), 24, -0.55, Math.PI / 2);
  let x = 24;
  return {
    dur: 9500,
    update(t, dt) {
      x += 2.4 * dt;
      for (const p of [me, her]) { p.pos.x = x; p.tick(dt, true, 0.55); }
      const glance = clamp01((Math.sin(t * 1.1) - 0.05) * 1.8); // he keeps looking over at her
      me.head.rotation.y = 0.75 * glance;
      her.head.rotation.y = -0.45 * clamp01(Math.sin(t * 0.8 + 1.5) * 1.5);
      her.talk(t, Math.sin(t * 0.7) > -0.2);
      camera.fov = 50; camera.updateProjectionMatrix();
      camera.position.set(x + 4.6 - t * 0.05, 1.5, 3.6);
      camera.lookAt(x + 0.2, 1.15, 0);
    },
  };
}

/** 2. The gym: she curls dumbbells and he keeps losing count watching her. */
function gymScene(c, D) {
  const { root, scene, camera } = c;
  scene.background = new THREE.Color('#2a2735'); scene.fog = null;
  lights(root, { sky: 0xffffff, ground: 0x887799, hemi: 1.05, sun: 0xfff0e0, sunI: 1.2, sunPos: [3, 8, 8] });
  box(root, 26, 0.2, 18, '#5a5668', 0, -0.1, 0);
  box(root, 26, 7, 0.3, '#7a6f9c', 0, 3.5, -7);
  box(root, 0.3, 7, 18, '#7a6f9c', -13, 3.5, 0);
  box(root, 0.3, 7, 18, '#7a6f9c', 13, 3.5, 0);
  box(root, 26, 0.3, 18, '#5a546e', 0, 7, 0);
  box(root, 14, 3.6, 0.12, '#a9c3e0', 0, 2.5, -6.8);           // the mirror wall
  box(root, 14.4, 0.12, 0.2, '#2b2b30', 0, 4.35, -6.75); box(root, 14.4, 0.12, 0.2, '#2b2b30', 0, 0.72, -6.75);
  for (let i = 0; i < 4; i++) glowBox(root, 1.6, 0.1, 0.5, '#fff7e0', -6 + i * 4, 6.8, 0); // ceiling lights
  // dumbbell rack on the left
  box(root, 3.2, 0.1, 0.6, '#2b2b30', -8, 0.9, -5); box(root, 3.2, 0.1, 0.6, '#2b2b30', -8, 1.5, -5); box(root, 0.1, 1.7, 0.6, '#2b2b30', -9.5, 0.85, -5); box(root, 0.1, 1.7, 0.6, '#2b2b30', -6.5, 0.85, -5);
  for (let i = 0; i < 7; i++) for (const y of [1.0, 1.6]) { box(root, 0.3, 0.05, 0.05, '#bfc3cc', -9.1 + i * 0.4, y + 0.1, -5); box(root, 0.07, 0.18, 0.18, '#2f3140', -9.25 + i * 0.4, y + 0.1, -5); box(root, 0.07, 0.18, 0.18, '#2f3140', -8.95 + i * 0.4, y + 0.1, -5); }
  // a bench, a treadmill and a stack of plates on the right
  box(root, 0.6, 0.15, 1.8, '#1d1d22', 7, 0.45, -3); box(root, 0.1, 0.4, 0.1, '#2b2b30', 7, 0.2, -3.7); box(root, 0.1, 0.4, 0.1, '#2b2b30', 7, 0.2, -2.3);
  box(root, 1.1, 0.35, 2.4, '#26262c', 10, 0.2, -3); box(root, 0.1, 1.5, 0.1, '#2b2b30', 9.5, 1.1, -4.1); box(root, 0.1, 1.5, 0.1, '#2b2b30', 10.5, 1.1, -4.1); box(root, 1.1, 0.4, 0.2, '#1d3b5c', 10, 1.9, -4.1);
  for (let i = 0; i < 4; i++) cyl(root, 0.4, 0.1, i % 2 ? '#2f3140' : '#444a5c', -3, 0.08 + i * 0.12, -5.2);

  const gear = (d) => outfit(d, { pick: { top: 'top_tee', bottom: 'bottom_shorts' } });
  const me = new Actor(root, gear(D.me), -1.0, 0, 0.5);
  const her = new Actor(root, gear(D.her), 1.0, 0, -0.5);
  for (const p of [me, her]) { // a dumbbell in each hand
    p.a.idleBounce = false;
    for (const arm of [p.a.armL, p.a.armR]) {
      const g = new THREE.Group();
      g.position.set(0, -p.a.armLen + 0.02, 0.02);
      box(g, 0.36, 0.05, 0.05, '#bfc3cc'); box(g, 0.07, 0.2, 0.2, '#2f3140', -0.16, 0, 0); box(g, 0.07, 0.2, 0.2, '#2f3140', 0.16, 0, 0);
      arm.add(g);
    }
  }
  return {
    dur: 8500,
    update(t, dt) {
      const glance = clamp01(Math.sin(t * 0.9 + 0.5) * 2);
      her.tick(dt); me.tick(dt);
      // she keeps a steady rhythm; he loses his whenever he looks over
      const herQ = (Math.sin(t * 2.6) + 1) / 2;
      her.a.armL.rotation.x = -herQ * 1.9; her.a.armR.rotation.x = -(1 - herQ) * 1.9;
      her.a.armL.rotation.z = 0.12; her.a.armR.rotation.z = -0.12;
      const amp = 1 - 0.85 * glance;
      const meQ = (Math.sin(t * 2.3 + 1) + 1) / 2;
      me.a.armL.rotation.x = -meQ * 1.9 * amp; me.a.armR.rotation.x = -(1 - meQ) * 1.9 * amp;
      me.a.armL.rotation.z = 0.12; me.a.armR.rotation.z = -0.12;
      me.head.rotation.y = 0.55 * glance;
      if (glance > 0.8 && me.a.expr === 'neutral') me.a.setExpression('shy', 0.4);
      her.head.rotation.y = -0.12 * Math.sin(t * 0.7);
      camera.fov = 48; camera.updateProjectionMatrix();
      camera.position.set(Math.sin(t * 0.12) * 1.2, 1.45 - t * 0.01, 5.4 - t * 0.12);
      camera.lookAt(0, 1.2, 0);
    },
  };
}

/** 3. The moon: the two of them standing at the railing on a rooftop, from behind, watching the moon over the city. */
function moonScene(c, D) {
  const { root, scene, camera } = c;
  scene.background = new THREE.Color('#0a0f2c'); scene.fog = new THREE.Fog('#10183a', 60, 330);
  lights(root, { sky: 0x8aa0d8, ground: 0x242a44, hemi: 1.05, sun: 0xaecbff, sunI: 1.25, sunPos: [6, 14, -12] });
  // the rooftop: tiled floor, a low parapet wall with a railing on top, a water tank and a rooftop door behind us
  box(root, 16, 0.4, 14, '#4a4f5c', 0, -0.2, -3);
  for (let i = -3; i <= 3; i++) box(root, 0.04, 0.02, 14, '#3a3f4b', i * 2, 0.005, -3);
  box(root, 16, 0.5, 0.35, '#6d7280', 0, 0.25, 0.9);                   // the parapet wall along the edge
  box(root, 0.35, 0.5, 8, '#6d7280', -8, 0.25, -3); box(root, 0.35, 0.5, 8, '#6d7280', 8, 0.25, -3);
  box(root, 16, 0.05, 0.08, '#c9ced8', 0, 1.1, 0.9);                   // the top rail
  box(root, 16, 0.04, 0.05, '#aab0bd', 0, 0.8, 0.9);                   // a middle rail
  for (let x = -7.8; x <= 7.8; x += 0.8) box(root, 0.05, 0.6, 0.05, '#aab0bd', x, 0.8, 0.9);
  cyl(root, 1.5, 2.6, '#5a4a40', -6, 1.3, -8); box(root, 3.4, 0.3, 3.4, '#3a2f2a', -6, 2.7, -8);   // water tank
  box(root, 2.2, 2.8, 1.6, '#3f4452', 5.5, 1.4, -9); box(root, 0.9, 2, 0.1, '#222733', 5.5, 1, -8.15); // the door out to the roof
  box(root, 0.5, 0.3, 0.5, '#fff0c0', 5.5, 3.1, -8, { emissive: '#ffd77a', emissiveIntensity: 1 });
  // the city far below, lit windows and streets
  box(root, 400, 0.4, 400, '#10141f', 0, -70, 120);
  for (let i = 0; i < 90; i++) {
    const w = rnd(5, 12), d = rnd(5, 12), top = rnd(-30, -5), x = rnd(-120, 120), z = rnd(30, 170);
    box(root, w, top + 70, d, '#1b2340', x, (top - 70) / 2, z);
    for (let k = 0; k < 9; k++) if (Math.random() < 0.75) glowBox(root, 0.7, 0.8, 0.1, '#ffd98a', x + rnd(-w / 2.5, w / 2.5), rnd(top - 22, top - 1), z - d / 2 - 0.1);
  }
  for (let x = -120; x <= 120; x += 22) for (let z = 30; z < 180; z += 3) glowBox(root, 0.5, 0.2, 0.5, '#ffcf80', x + rnd(-0.5, 0.5), -69.5, z); // streetlights
  for (let i = 0; i < 16; i++) { // a few tall towers in the distance, rising up toward the horizon
    const x = -150 + i * 20 + rnd(-6, 6), h = rnd(40, 100), z = rnd(200, 260);
    box(root, rnd(8, 14), h, 10, '#161c34', x, h / 2 - 70, z);
    for (let k = 0; k < 6; k++) if (Math.random() < 0.7) glowBox(root, 0.8, 0.9, 0.1, '#ffd98a', x + rnd(-3, 3), rnd(-65, h - 74), z - 5.2);
  }
  const moon = new THREE.Mesh(new THREE.SphereGeometry(7, 28, 20), new THREE.MeshBasicMaterial({ color: '#fffbe2', fog: false }));
  moon.position.set(-6, 24, 110); root.add(moon);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(12, 24, 16), new THREE.MeshBasicMaterial({ color: '#b9cfff', transparent: true, opacity: 0.16, depthWrite: false, fog: false }));
  glow.position.copy(moon.position); root.add(glow);
  const n = 900, sp = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const th = Math.random() * Math.PI * 2, y = 0.08 + Math.random() * 0.92, r = Math.sqrt(1 - y * y); sp.set([Math.cos(th) * r * 220, y * 220, Math.sin(th) * r * 220], i * 3); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  root.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#ffffff', size: 1.6, sizeAttenuation: false, fog: false })));
  const shoot = glowBox(root, 3, 0.08, 0.08, '#ffffff', 0, 0, 0); shoot.visible = false; shoot.material.fog = false;

  const me = new Actor(root, outfit(D.me), -0.42, 0, 0);
  const her = new Actor(root, outfit(D.her), 0.45, 0, 0);
  return {
    dur: 9500,
    update(t, dt) {
      her.pos.x = 0.45 - 0.1 * sm(4.5, 7.5, t);                    // she drifts a little closer to him
      me.tick(dt); her.tick(dt);
      const lean = 0.14 + Math.sin(t * 0.7) * 0.01;                // leaning on the railing with their forearms
      for (const p of [me, her]) { p.a.body.rotation.x = lean; p.a.armL.rotation.x = -1.25; p.a.armR.rotation.x = -1.25; p.a.armL.rotation.z = 0.08; p.a.armR.rotation.z = -0.08; }
      const up = -0.4 * sm(0.5, 2.2, t);                           // heads tip back to look at the moon
      me.head.rotation.x = up + Math.sin(t * 0.6) * 0.03;
      her.head.rotation.x = up - 0.03 + Math.sin(t * 0.5 + 1) * 0.03;
      me.head.rotation.y = 0.12 * sm(3.5, 5, t);                   // he glances at her
      her.head.rotation.z = -0.2 * sm(4.5, 7, t);                  // she rests her head toward his shoulder
      const s = t - 5.5;                                           // a shooting star
      shoot.visible = s > 0 && s < 1.1;
      if (shoot.visible) { shoot.position.set(40 - s * 70, 80 - s * 24, 150); shoot.rotation.z = 0.35; }
      camera.fov = 50; camera.updateProjectionMatrix();
      camera.position.set(0.15 + Math.sin(t * 0.15) * 0.35, 2.1, -5.4 + t * 0.12);
      camera.lookAt(0, 2.2 + 5 * sm(0.5, 8.5, t), 40);
    },
  };
}

/** 4. Dinner: a table by a big window on the night city, the two of them eating and laughing. */
function dinnerScene(c, D) {
  const { root, scene, camera } = c;
  scene.background = new THREE.Color('#150d12'); scene.fog = null;
  lights(root, { sky: 0xffe6cc, ground: 0x6a4a3a, hemi: 1.05, sun: 0xffe0b8, sunI: 1.0, sunPos: [1, 6, 7] });
  box(root, 14, 0.2, 12, '#6a4630', 0, -0.1, 0);
  box(root, 14, 5, 0.3, '#4a2c34', 0, 2.5, -4);
  box(root, 0.3, 5, 12, '#4a2c34', -7, 2.5, 0); box(root, 0.3, 5, 12, '#4a2c34', 7, 2.5, 0);
  box(root, 14, 0.3, 12, '#3a2229', 0, 5, 0);
  // a big window on the night city
  box(root, 6.4, 3.2, 0.1, '#0c1330', 0, 2.6, -3.8);
  for (let i = 0; i < 40; i++) glowBox(root, 0.1, 0.12, 0.05, '#ffd98a', rnd(-3, 3), rnd(1.1, 3.9), -3.72);
  box(root, 6.6, 0.15, 0.2, '#2b1a1f', 0, 4.25, -3.75); box(root, 6.6, 0.15, 0.2, '#2b1a1f', 0, 0.95, -3.75); box(root, 0.15, 3.3, 0.2, '#2b1a1f', -3.3, 2.6, -3.75); box(root, 0.15, 3.3, 0.2, '#2b1a1f', 3.3, 2.6, -3.75); box(root, 0.1, 3.3, 0.2, '#2b1a1f', 0, 2.6, -3.75);
  // the table
  box(root, 1.2, 0.07, 1.15, '#f1e6d6', 0, 0.78, 0);
  for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) box(root, 0.07, 0.74, 0.07, '#2b1a1f', x, 0.37, z);
  for (const s of [-1, 1]) {
    box(root, 0.3, 0.02, 0.3, '#ffffff', s * 0.34, 0.83, 0); box(root, 0.09, 0.14, 0.09, '#d8e6f2', s * 0.42, 0.9, 0.34);
    box(root, 0.55, 0.06, 0.5, '#7a4a3a', s * 1.2, 0.4, 0); box(root, 0.06, 0.6, 0.5, '#7a4a3a', s * 1.46, 0.72, 0);      // chairs
  }
  box(root, 0.12, 0.3, 0.12, '#3b6b4a', 0, 0.97, -0.4); box(root, 0.2, 0.12, 0.2, '#e86a8a', 0, 1.18, -0.4); // a flower in a vase

  const me = new Actor(root, outfit(D.me, { pick: { top: 'top_buttonup' } }), -1.1, 0, Math.PI / 2);
  const her = new Actor(root, outfit(D.her), 1.1, 0, -Math.PI / 2);
  for (const p of [me, her]) { p.sitH = 0.42; p.a.idleBounce = false; }
  return {
    dur: 9000,
    update(t, dt) {
      me.tick(dt); her.tick(dt);
      // she talks with her hands; he eats and laughs
      her.talk(t, Math.sin(t * 0.6) > -0.5);
      her.a.armL.rotation.x = -1.25 + Math.sin(t * 2.8) * 0.45; her.a.armL.rotation.z = 0.1 + Math.sin(t * 2.1) * 0.15;
      her.a.armR.rotation.x = -1.2; her.a.armR.rotation.z = -0.1;
      her.head.rotation.y = Math.sin(t * 0.9) * 0.15;
      const ph = (t * 0.5) % 1, bite = sm(0.2, 0.5, ph) * (1 - sm(0.55, 0.85, ph)); // his fork goes up and comes down
      me.a.armR.rotation.x = -1.2 - bite * 0.85; me.a.armR.rotation.z = -0.12;
      me.a.armL.rotation.x = -1.15; me.a.armL.rotation.z = 0.1;
      me.head.rotation.x = -0.05 * bite;
      if (Math.sin(t * 0.8 + 2) > 0.7 && me.a.expr === 'neutral') me.a.setExpression('happy', 0.6); // he laughs at her stories
      camera.fov = 46; camera.updateProjectionMatrix();
      camera.position.set(0.2 - t * 0.02, 1.4, 4.3 - t * 0.14);
      camera.lookAt(0, 1.05, 0);
    },
  };
}

// ---------------------------------------------------------------- the park behind the long look
/** A passer-by, built from the same item system as the two of them. */
function strangerLook({ skin = 'skin_light', hair = 'hair_bob', hairCol = '#3a2a22', top = 'top_tee', topCol = '#6aa0d8', bottom = 'bottom_jeans', botCol = '#3b5b92', height = 'height_regular' } = {}) {
  const a = defaultAvatar();
  for (const id of [skin, hair, top, bottom, 'shoes_sneakers', height]) setPick(a, byId[id]);
  a.colors.hair = hairCol; a.colors.top = topCol; a.colors.bottom = botCol;
  return a;
}
function bench(root, x, z) {
  box(root, 1.7, 0.09, 0.5, '#8a5a3c', x, 0.5, z); box(root, 1.7, 0.5, 0.07, '#8a5a3c', x, 0.82, z - 0.22);
  box(root, 0.08, 0.5, 0.45, '#3a3a40', x - 0.75, 0.25, z); box(root, 0.08, 0.5, 0.45, '#3a3a40', x + 0.75, 0.25, z);
}
function dog(root, fur = '#a8743c') {
  const g = new THREE.Group(), legs = [];
  box(g, 0.26, 0.26, 0.56, fur, 0, 0.36, 0); box(g, 0.22, 0.22, 0.22, fur, 0, 0.5, 0.34); box(g, 0.14, 0.1, 0.12, '#3a2a22', 0, 0.46, 0.48);
  box(g, 0.05, 0.14, 0.08, '#6b4a2b', -0.1, 0.62, 0.3); box(g, 0.05, 0.14, 0.08, '#6b4a2b', 0.1, 0.62, 0.3);
  const tail = box(g, 0.05, 0.05, 0.22, fur, 0, 0.5, -0.36);
  for (const [x, z] of [[-0.09, 0.2], [0.09, 0.2], [-0.09, -0.2], [0.09, -0.2]]) { const l = new THREE.Group(); l.position.set(x, 0.26, z); box(l, 0.07, 0.26, 0.07, fur, 0, -0.13, 0); g.add(l); legs.push(l); }
  root.add(g);
  return { g, step(t) { legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 9 + (i % 2) * Math.PI + (i > 1 ? 1.2 : 0)) * 0.5; }); tail.rotation.y = Math.sin(t * 12) * 0.5; } };
}

/**
 * Everything behind the two of them, so neither shot ever looks out over an empty field: a low sun, hot-air balloons, clouds and
 * birds; hazy hills and a city skyline; a crowd of trees; a pond with ducks, a fountain and a gazebo; bunting along a cross
 * path; a balloon seller, picnickers, friends on a bench, a dog walker, a jogger and a kite. Returns { update(t, dt) }.
 */
function parkBackdrop(root) {
  const live = [];                                                         // everything that moves: (t, dt) => void
  const ring = (a, R) => [Math.cos(a) * R, -Math.sin(a) * R];             // a point on a ring round the back half of the park (z < 0)
  const arc = (i, n, pad = 0.05) => pad + (i / (n - 1)) * (Math.PI - 2 * pad);
  const PINKS = ['#f7a8c4', '#f4b6cf', '#efa0bd'], GREENS = ['#7fa86a', '#6f9a5a', '#8ab474'], GOLDS = ['#e0a84c', '#d8a03c'];

  // --- the sky: a low sun, clouds drifting, hot-air balloons, a few birds
  const sunPos = [112, 15, -30];
  const sun = new THREE.Mesh(new THREE.SphereGeometry(8, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff3cf', fog: false }));
  const halo = new THREE.Mesh(new THREE.SphereGeometry(17, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: 0.22, depthWrite: false, fog: false }));
  sun.position.set(...sunPos); halo.position.set(...sunPos); root.add(sun, halo);
  const cloudGeo = new THREE.BoxGeometry(1, 1, 1), cloudMat = new THREE.MeshBasicMaterial({ color: '#fff3ea', fog: false }); // unlit, so they stay soft and pale
  for (let i = 0; i < 18; i++) {
    const [x, z] = ring(arc(i, 18, 0.06), rnd(92, 118)), g = new THREE.Group(), v = rnd(0.25, 0.6);
    g.position.set(x, rnd(22, 36), z);
    for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(cloudGeo, cloudMat); m.scale.set(rnd(8, 18), rnd(1.6, 3), rnd(4, 8)); m.position.set(rnd(-7, 7), rnd(-0.8, 0.8), rnd(-2, 2)); g.add(m); }
    root.add(g);
    live.push((t, dt) => { g.position.x += v * dt; });
  }
  const hotAir = (x, y, z, s, col) => {
    const g = new THREE.Group(), seed = rnd(0, 6);
    g.position.set(x, y, z); g.scale.setScalar(s);
    const body = new THREE.Mesh(new THREE.SphereGeometry(5, 18, 14), new THREE.MeshLambertMaterial({ color: col })); body.scale.y = 1.15; body.position.y = 7; g.add(body);
    for (let k = 0; k < 4; k++) { const st = new THREE.Mesh(new THREE.SphereGeometry(5.05, 18, 14, k * Math.PI / 2, Math.PI / 4), new THREE.MeshLambertMaterial({ color: '#fff0c8' })); st.scale.y = 1.15; st.position.y = 7; g.add(st); }
    box(g, 1.4, 1, 1.4, '#8a5a3c', 0, 0.6, 0);
    for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) box(g, 0.05, 3.4, 0.05, '#5a4636', dx, 2.6, dz);
    root.add(g);
    live.push((t) => { g.position.y = y + Math.sin(t * 0.35 + seed) * 0.9; g.rotation.y = t * 0.05 + seed; });
  };
  hotAir(78, 12, -70, 1.2, '#ee8fa2'); hotAir(-62, 10, -80, 1.2, '#8ec4e8'); hotAir(30, 16, -96, 0.9, '#f7d27a');
  for (let i = 0; i < 9; i++) {
    const b = new THREE.Group(), dir = i % 3 === 0 ? -1 : 1, y0 = rnd(8, 13), z0 = rnd(-45, -22), ph = rnd(0, 6), sp = rnd(2.2, 3.2), x0 = rnd(-60, 60);
    const wl = new THREE.Group(), wr = new THREE.Group();
    box(b, 0.34, 0.12, 0.16, '#4a3a3a');
    wl.position.x = -0.15; wr.position.x = 0.15; box(wl, 0.5, 0.03, 0.18, '#4a3a3a', -0.25, 0, 0); box(wr, 0.5, 0.03, 0.18, '#4a3a3a', 0.25, 0, 0);
    b.add(wl, wr); b.rotation.y = dir * Math.PI / 2; root.add(b);
    live.push((t) => {
      b.position.set(((x0 + dir * sp * t + 70) % 140 + 140) % 140 - 70, y0 + Math.sin(t * 0.8 + ph) * 0.6, z0);
      const f = Math.sin(t * 9 + ph) * 0.7; wl.rotation.z = f; wr.rotation.z = -f;
    });
  }

  // --- the far distance: stepped hills, then a hazy city skyline all along the back half of the horizon
  for (let i = 0; i < 16; i++) {
    const [x, z] = ring(arc(i, 16), rnd(76, 92)), r = rnd(14, 26), col = ['#c9a98a', '#d4b697', '#bf9f87'][i % 3];
    cyl(root, r, rnd(8, 14), col, x, 0, z); cyl(root, r * 0.55, rnd(6, 11), col, x + rnd(-3, 3), 3, z + rnd(-3, 3));
  }
  for (let i = 0; i < 46; i++) {
    const a = arc(i, 46, 0.04), [x, z] = ring(a, rnd(98, 108)), h = rnd(10, 38);
    box(root, rnd(6, 13), h, rnd(6, 11), ['#b7868f', '#c4939a', '#a97b86'][i % 3], x, h / 2 - 2, z).rotation.y = Math.atan2(-Math.cos(a), Math.sin(a));
  }

  // --- ground: lawn patches, the curbs along the long path, a cross path with lamps and bunting
  for (let i = 0; i < 16; i++) box(root, rnd(6, 14), 0.02, rnd(5, 12), i % 2 ? '#a8c88f' : '#8fb77a', rnd(-40, 40), -0.005, rnd(-45, -8));
  for (const x of [-1.75, 1.75]) box(root, 0.2, 0.1, 100, '#c8bca0', x, 0.05, 0);
  box(root, 140, 0.05, 3.2, '#d9cbb0', 0, 0.025, -11.5);
  const lampXs = [-36, -24, -12, 0, 12, 24, 36], FLAGS = ['#f2a1b8', '#f7d27a', '#9ccf9a', '#8ec4e8', '#f4f0e6'];
  for (const x of lampXs) lamp(root, x, -9.6);
  for (let k = 0; k < lampXs.length - 1; k++) {
    const x0 = lampXs[k], pts = [];
    for (let i = 0; i <= 16; i++) { const s = i / 16; pts.push(new THREE.Vector3(x0 + s * 12, 3.4 - 0.7 * Math.sin(Math.PI * s), -9.6)); }
    root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#8a7a6a' })));
    for (let i = 1; i < 16; i++) box(root, 0.3, 0.34, 0.02, FLAGS[(i + k) % FLAGS.length], pts[i].x, pts[i].y - 0.2, -9.6);
  }

  // --- landmarks: pond with ducks and lily pads, fountain, gazebo
  const P = [18, -19];
  cyl(root, 5.7, 0.16, '#b9a98a', P[0], 0.06, P[1]); cyl(root, 5.3, 0.12, '#8fc7da', P[0], 0.01, P[1]);
  for (let i = 0; i < 9; i++) { const a = rnd(0, 6.28), r = rnd(0.5, 4.2); cyl(root, rnd(0.25, 0.4), 0.02, '#5f9a54', P[0] + Math.cos(a) * r, 0.075, P[1] + Math.sin(a) * r); if (i % 3 === 0) box(root, 0.12, 0.08, 0.12, '#ffc2d6', P[0] + Math.cos(a) * r, 0.12, P[1] + Math.sin(a) * r); }
  for (let i = 0; i < 3; i++) {
    const d = new THREE.Group(), w = 0.22 + i * 0.05, ph = i * 2.1, rx = 3.4 - i * 0.4, rz = 2.8 - i * 0.3;
    box(d, 0.22, 0.16, 0.34, '#f6f1e6', 0, 0.16, 0); box(d, 0.14, 0.14, 0.14, '#2e7d4f', 0, 0.3, 0.16); box(d, 0.08, 0.04, 0.1, '#f2a03c', 0, 0.28, 0.26); root.add(d);
    live.push((t) => { const a = t * w + ph, nx = P[0] + Math.cos(a) * rx, nz = P[1] + Math.sin(a) * rz; d.rotation.y = Math.atan2(nx - d.position.x, nz - d.position.z) || d.rotation.y; d.position.set(nx, 0.07, nz); });
  }
  const F = [-16, -18];
  cyl(root, 2.4, 0.5, '#cfc7bd', F[0], 0.25, F[1]); cyl(root, 2.1, 0.06, '#9ed3e6', F[0], 0.5, F[1]);
  cyl(root, 0.28, 1.9, '#cfc7bd', F[0], 0.95, F[1]); cyl(root, 1.0, 0.16, '#cfc7bd', F[0], 1.85, F[1]); cyl(root, 0.85, 0.05, '#9ed3e6', F[0], 1.95, F[1]);
  const N = 90, sp = new Float32Array(N * 3), sd = Array.from({ length: N }, () => [rnd(0, 1), rnd(0, Math.PI * 2)]);
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const spray = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#e6f6ff', size: 0.1 })); spray.frustumCulled = false; root.add(spray);
  live.push((t) => {
    for (let i = 0; i < N; i++) {
      const s = (sd[i][0] + t * 0.5) % 1, r = 1.5 * s;
      sp[i * 3] = F[0] + Math.cos(sd[i][1]) * r; sp[i * 3 + 1] = 2.0 + 5.6 * s * (1 - s) - 1.5 * s; sp[i * 3 + 2] = F[1] + Math.sin(sd[i][1]) * r;
    }
    sg.attributes.position.needsUpdate = true;
  });
  const G = [29, -17];
  cyl(root, 2.7, 0.2, '#d9cbb0', G[0], 0.1, G[1]);
  for (const [dx, dz] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) box(root, 0.22, 2.8, 0.22, '#f3ead8', G[0] + dx, 1.6, G[1] + dz);
  box(root, 5.2, 0.25, 5.2, '#c97b84', G[0], 3.1, G[1]); box(root, 3.8, 0.25, 3.8, '#c97b84', G[0], 3.35, G[1]); box(root, 2.2, 0.3, 2.2, '#b96a74', G[0], 3.6, G[1]); box(root, 0.3, 0.5, 0.3, '#f3ead8', G[0], 4.0, G[1]);

  // --- trees: a crowd of them, thick enough that there is always something behind the pair
  const C = [23, -5], B = [7, -8.4];                                        // the balloon cart (off to her right) and a bench of friends (over his shoulder)
  const clear = [[-7, -6, 5.5], [P[0], P[1], 8.5], [F[0], F[1], 5], [G[0], G[1], 4.5], [C[0], C[1], 3.5], [-13, -6.5, 4], [B[0], B[1], 3.5], [-24, -7, 3.5], [-8, -4.3, 2.2]];
  const crowd = (x0, x1, z0, z1, dx, dz, grow) => {
    for (let gx = x0; gx <= x1; gx += dx) for (let gz = z0; gz <= z1; gz += dz) {
      const x = gx + rnd(-0.3, 0.3) * dx, z = gz + rnd(-0.3, 0.3) * dz;
      if (Math.abs(x) < 3.2 || Math.abs(z + 11.5) < 2.8 || clear.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue;
      const k = Math.random(), col = k < 0.4 ? PINKS[(Math.random() * 3) | 0] : k < 0.75 ? GREENS[(Math.random() * 3) | 0] : k < 0.92 ? GOLDS[(Math.random() * 2) | 0] : '#e57f94';
      tree(root, x, z, col, rnd(0.9, 1.5) * (1 + (-z - 10) * grow));
    }
  };
  crowd(-44, 44, -42, -14, 5.2, 5.6, 0.012);
  crowd(-70, 70, -64, -46, 8, 8, 0.02);
  crowd(-44, 44, -9.5, -8.5, 6, 6, 0);                                     // a thin row nearer the path

  // --- people and props near the pair
  const strangers = [];
  const person = (look, x, z, yaw, { sit = null } = {}) => { const p = new Actor(root, strangerLook(look), x, z, yaw); if (sit != null) { p.sitH = sit; p.a.idleBounce = false; } strangers.push(p); return p; };
  bench(root, -8, -4.3); bench(root, B[0], B[1]);
  const reader = person({ hair: 'hair_long', hairCol: '#2b1d17', top: 'top_hoodie', topCol: '#7ac2a0', bottom: 'bottom_jeans' }, -8, -4.35, 0, { sit: 0.53 });
  const friendA = person({ hair: 'hair_twoblock', hairCol: '#1f1a17', top: 'top_polo', topCol: '#e07a5f', skin: 'skin_tan' }, B[0] - 0.4, B[1] - 0.05, 0, { sit: 0.53 });
  const friendB = person({ hair: 'hair_buns', hairCol: '#5a3a28', top: 'top_crop', topCol: '#f2cc8f', skin: 'skin_brown' }, B[0] + 0.4, B[1] - 0.05, 0, { sit: 0.53 });
  // a picnic on a blanket
  box(root, 2.8, 0.03, 2.2, '#e8a0a8', -13, 0.02, -6.5); box(root, 2.8, 0.035, 0.5, '#f4e6d4', -13, 0.022, -6.5); box(root, 0.5, 0.3, 0.4, '#b0804a', -13, 0.18, -6.2);
  const picA = person({ hair: 'hair_curly', hairCol: '#2b1d17', top: 'top_tee', topCol: '#4a6fa5', skin: 'skin_umber' }, -14, -6.5, Math.PI / 2, { sit: 0.05 });
  const picB = person({ hair: 'hair_ponytail', hairCol: '#c9772b', top: 'top_hoodie', topCol: '#b08fd8', bottom: 'bottom_shorts', skin: 'skin_fair' }, -12, -6.5, -Math.PI / 2, { sit: 0.05 });
  // a balloon seller
  box(root, 1.5, 0.8, 0.8, '#f5e6c8', C[0], 0.8, C[1]); box(root, 1.7, 0.08, 1.0, '#e7798f', C[0], 1.25, C[1]);
  for (const dx of [-0.65, 0.65]) { const w = cyl(root, 0.3, 0.08, '#3a3a40', C[0] + dx, 0.3, C[1] + 0.4); w.rotation.z = Math.PI / 2; }
  person({ hair: 'hair_sidepart', hairCol: '#3a2a22', top: 'top_buttonup', topCol: '#f5f5f5', bottom: 'bottom_pleated', botCol: '#2d3436' }, C[0] + 0.2, C[1] - 0.9, 0);
  const BAL = ['#ee6a80', '#f7d27a', '#6ab8e8', '#9ccf9a', '#c9a3f2', '#ff9f6a'], balGeo = new THREE.SphereGeometry(0.3, 12, 10), balloons = [];
  for (let k = 0; k < 14; k++) {
    const bx = C[0] + rnd(-1.3, 1.3), bz = C[1] + rnd(-0.7, 0.7), by = rnd(2.6, 4.6), g = new THREE.Group();
    const m = new THREE.Mesh(balGeo, new THREE.MeshLambertMaterial({ color: BAL[k % BAL.length] })); m.scale.y = 1.2; m.position.y = by;
    g.add(m); box(g, 0.012, by - 1.3, 0.012, '#eeeeee', 0, 1.3 + (by - 1.3) / 2, 0);
    g.position.set(bx, 0, bz); root.add(g); balloons.push([g, rnd(0, 6)]);
  }
  live.push((t) => { for (const [g, ph] of balloons) { g.position.y = Math.sin(t * 1.1 + ph) * 0.1; g.rotation.z = Math.sin(t * 0.8 + ph) * 0.03; } });
  // a kite, flown by two kids on the far lawn
  const kidA = person({ hair: 'hair_bob', hairCol: '#1f1a17', top: 'top_tee', topCol: '#ffd166', height: 'height_short', skin: 'skin_sand' }, -22, -7, -2.58);
  const kidB = person({ hair: 'hair_curly', hairCol: '#2b1d17', top: 'top_hoodie', topCol: '#ef476f', height: 'height_short', skin: 'skin_caramel' }, -23.3, -7.4, -2.58);
  const kite = new THREE.Group(), K = new THREE.Vector3(-30, 12.5, -20);
  box(kite, 1.5, 1.9, 0.04, '#f2a1b8', 0, 0, 0).rotation.z = 0.5; box(kite, 0.7, 0.9, 0.05, '#ffe27a', 0, 0.1, 0.01).rotation.z = 0.5;
  for (let i = 0; i < 6; i++) box(kite, 0.2, 0.1, 0.03, FLAGS[i % FLAGS.length], Math.sin(i * 1.3) * 0.25, -1.2 - i * 0.35, 0);
  root.add(kite);
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-22.2, 1.7, -7.5), K.clone()]);
  root.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 })));
  live.push((t) => {
    kite.position.set(K.x + Math.sin(t * 0.7) * 1.2, K.y + Math.sin(t * 0.9) * 0.6, K.z); kite.rotation.z = Math.sin(t * 0.7) * 0.15; kite.lookAt(kite.position.x, kite.position.y, kite.position.z + 5);
    lineGeo.attributes.position.setXYZ(1, kite.position.x, kite.position.y - 0.8, kite.position.z); lineGeo.attributes.position.needsUpdate = true;
  });
  // walkers on the cross path: a dog walker, a jogger, and a few tiny strollers far off
  const walker = person({ hair: 'hair_sidepart', hairCol: '#5a3a28', top: 'top_blazer', topCol: '#3b5b92', bottom: 'bottom_jeans' }, -24, -10.4, Math.PI / 2);
  const pup = dog(root);
  const jogger = person({ hair: 'hair_ponytail', hairCol: '#2b1d17', top: 'top_tee', topCol: '#ff5d8f', bottom: 'bottom_shorts', skin: 'skin_honey' }, 32, -12.5, -Math.PI / 2);
  const far = [[-18, 1.0], [6, -0.9], [26, -1.1], [-34, 0.9]].map(([x, v], i) => [person({ hair: ['hair_bob', 'hair_buzz', 'hair_long', 'hair_curly'][i], hairCol: '#3a2a22', top: 'top_tee', topCol: FLAGS[i], skin: ['skin_light', 'skin_tan', 'skin_brown', 'skin_honey'][i] }, x, -27, v > 0 ? Math.PI / 2 : -Math.PI / 2), v]);

  // --- meadow flowers scattered beside the long path
  for (let i = 0; i < 80; i++) {
    const x = rnd(-9, 9), z = rnd(-8, 0.5);
    if (Math.abs(x) < 2.3) continue;
    cyl(root, 0.012, 0.22, '#5f8f4a', x, 0.11, z); box(root, 0.09, 0.07, 0.09, ['#fff3f0', '#f7b6cd', '#ffe27a', '#f29ab5', '#c9b6f2'][i % 5], x, 0.24, z);
  }

  return {
    update(t, dt) {
      for (const f of live) f(t, dt);
      for (const p of strangers) p.tick(dt);
      // the two on the bench chat, the picnickers laugh, the reader nods along
      friendA.talk(t, Math.sin(t * 0.8) > 0); friendB.talk(t + 1, Math.sin(t * 0.8) < 0.3);
      friendA.head.rotation.y = 0.35 + Math.sin(t * 0.7) * 0.1; friendB.head.rotation.y = -0.35 + Math.sin(t * 0.9) * 0.1;
      picA.talk(t, Math.sin(t * 0.6) > -0.2); picB.talk(t + 2, Math.sin(t * 0.6) < 0.4);
      reader.head.rotation.x = 0.25 + Math.sin(t * 0.5) * 0.05;
      for (const k of [kidA, kidB]) { k.a.armR.rotation.x = -2.5; k.head.rotation.x = -0.6; }
      // the dog walker, her jogger friend, the strollers
      walker.pos.x = -24 + 1.2 * t; walker.tick(dt, true, 0.3);
      pup.g.position.set(walker.pos.x + 1.5, 0, -10.4 + Math.sin(t * 0.6) * 0.3); pup.g.rotation.y = Math.PI / 2; pup.step(t);
      jogger.pos.x = 32 - 3.0 * t; jogger.tick(dt, true, 0.7);
      for (const [p, v] of far) { p.pos.x += v * dt; p.tick(dt, true, 0.25); }
    },
  };
}

/** 5. The long look: golden hour under a blossom tree, her talking and him just looking into her eyes. */
function eyesScene(c, D) {
  const { root, scene, camera } = c;
  scene.background = new THREE.Color('#f7c9a0'); scene.fog = new THREE.Fog('#f7d4b4', 16, 130);
  lights(root, { sky: 0xffe2c4, ground: 0xb08a6a, hemi: 1.15, sun: 0xffc48a, sunI: 1.9, sunPos: [-9, 5, 10] });
  box(root, 400, 0.2, 300, '#9bbf86', 0, -0.12, -60);
  box(root, 3.2, 0.05, 100, '#d6c7a8', 0, 0.02, 0);
  // the blossom tree, and the whole park behind it
  cyl(root, 0.45, 4, '#6b4a2b', -7, 2, -6);
  for (const [dx, dy, dz, s] of [[0, 5.2, 0, 4.6], [-2.2, 4.4, 0.8, 3], [2.0, 4.6, -0.6, 3.2], [0.4, 6.4, 0.4, 3]]) box(root, s, s * 0.62, s, dz > 0 ? '#f7a8c4' : '#f4b6cf', -7 + dx, dy, -6 + dz);
  const park = parkBackdrop(root);
  const petals = makePetals(root, { n: 380, size: [14, 8, 14] });

  const me = new Actor(root, outfit(D.me), -0.7, 0, Math.PI / 2);
  const her = new Actor(root, outfit(D.her), 0.7, 0, -Math.PI / 2);
  return {
    dur: 10000,
    update(t, dt) {
      park.update(t, dt);
      me.tick(dt); her.tick(dt);
      her.talk(t, Math.sin(t * 0.5 + 0.4) > -0.55);
      // she gestures as she tells her story
      her.a.armL.rotation.x = -0.5 + Math.sin(t * 2.3) * 0.5; her.a.armL.rotation.z = 0.2 + Math.sin(t * 1.7) * 0.2;
      her.a.armR.rotation.x = -0.15 + Math.sin(t * 1.4 + 1) * 0.15;
      her.head.rotation.z = Math.sin(t * 0.7) * 0.07; her.head.rotation.y = Math.sin(t * 0.9) * 0.08;
      // he doesn't move: just looks into her eyes, a little dazed, head tilting slowly
      me.head.rotation.z = Math.sin(t * 0.45) * 0.05 + 0.06 * sm(2, 6, t);
      me.head.rotation.x = -0.03;
      me.a.armL.rotation.x = me.a.armR.rotation.x = 0.04;
      petals.update(t, dt, { x: 0, z: 0 });
      // two over-the-shoulder shots: first her face as she talks, then his face as he just looks at her
      camera.fov = 36; camera.updateProjectionMatrix();
      if (t < 5.2) {
        const k = t / 5.2;
        camera.position.set(-3.3 + 0.4 * k, 1.65, 2.2 - 0.2 * k);
        camera.lookAt(0.55, 1.5, 0);
      } else {
        const k = (t - 5.2) / 4.8;
        camera.position.set(2.5 - 0.3 * k, 1.62, 2.7 - 0.2 * k);
        camera.lookAt(-0.75, 1.5, 0);
      }
    },
  };
}

/** 6. The rejection, in the rain: she says it, shakes her head, and walks away. */
function rejectScene(c, D) {
  const { root, scene, camera } = c;
  scene.background = new THREE.Color('#161a24'); scene.fog = new THREE.Fog('#1a1f2b', 6, 38);
  lights(root, { sky: 0x8896b8, ground: 0x303848, hemi: 0.9, sun: 0xaabcdd, sunI: 0.7, sunPos: [-3, 7, 6] });
  box(root, 200, 0.2, 100, '#1d2129', 0, -0.12, 0);
  box(root, 200, 0.14, 4, '#2c313c', 0, 0.05, 3.6);                 // sidewalk
  for (let i = 0; i < 14; i++) { // dark buildings, a few windows lit
    const x = -40 + i * 7.5, h = rnd(8, 16);
    box(root, 7, h, 8, ['#222733', '#262c3a', '#1e2330'][i % 3], x, h / 2, -9);
    for (let k = 0; k < 5; k++) if (Math.random() < 0.45) glowBox(root, 0.9, 1.1, 0.1, '#ffcf80', x + rnd(-2.5, 2.5), rnd(2, h - 1), -4.95);
  }
  cyl(root, 0.1, 4.2, '#2b2b30', 3.2, 2.1, -1.6); box(root, 0.5, 0.25, 0.5, '#fff0c0', 3.2, 4.3, -1.6, { emissive: '#ffd77a', emissiveIntensity: 1 });
  const lampLight = new THREE.PointLight(0xffd9a0, 22, 16, 2); lampLight.position.set(3.2, 4.1, -1.2); root.add(lampLight);
  const rain = makeRain(root, { size: [16, 10, 16], speed: 15 });

  const me = new Actor(root, outfit(D.me), -1.0, 0, Math.PI / 2);
  const her = new Actor(root, outfit(D.her), 1.0, 0, -Math.PI / 2);
  let hx = 1.0;
  return {
    dur: 11000,
    update(t, dt) {
      const turn = sm(4.6, 5.4, t), leaving = t > 5.2;
      her.yaw = -Math.PI / 2 + Math.PI * turn;                       // she turns her back and goes
      if (leaving) hx += 1.7 * sm(5.2, 6.2, t) * dt;
      her.pos.x = hx;
      her.tick(dt, leaving, 0.4);
      me.tick(dt, false);
      // she says it, shakes her head, hands out apologetically
      if (t < 4.4) {
        her.talk(t, true);
        her.a.armL.rotation.x = -0.7 + Math.sin(t * 3) * 0.2; her.a.armR.rotation.x = -0.7 + Math.sin(t * 3 + 1) * 0.2;
        her.head.rotation.y = Math.sin(t * 5) * 0.28 * sm(2.0, 2.6, t);
      }
      // he starts hopeful, then it lands
      const sad = sm(2.6, 4.0, t);
      if (t > 2.8 && me.a.expr !== 'sad') me.a.setExpression('sad', 999);
      me.head.rotation.x = 0.55 * sad;
      me.a.body.rotation.x = 0.1 * sad;
      me.a.armL.rotation.x = 0.08; me.a.armR.rotation.x = 0.08;
      me.a.armL.rotation.z = 0.12 * sad; me.a.armR.rotation.z = -0.12 * sad;
      rain.update(dt, { x: camera.position.x + 1, z: 0 });
      camera.fov = 46; camera.updateProjectionMatrix();
      const follow = sm(5.5, 9.5, t);                               // the camera settles on him as she disappears
      camera.position.set(-0.2 - 0.8 * follow, 1.45, 4.6 - 0.8 * follow);
      const mid = Math.min(hx, 9) * 0.5;
      camera.lookAt(0.4 + (mid - 0.4) * (1 - follow) - 1.4 * follow, 1.3, 0);
    },
  };
}

/** 7. The tear: close on his face in the rain. */
function tearScene(c, D) {
  const { root, scene, camera } = c;
  scene.background = new THREE.Color('#0d1018'); scene.fog = new THREE.Fog('#0d1018', 3, 18);
  lights(root, { sky: 0x8896b8, ground: 0x202633, hemi: 0.7, sun: 0xcbd8ff, sunI: 1.1, sunPos: [-2.5, 3, 5] });
  box(root, 60, 0.2, 60, '#14171f', 0, -0.12, 0);
  for (let i = 0; i < 6; i++) glowBox(root, 0.5, 0.6, 0.1, '#ffcf80', rnd(-8, 8), rnd(0.8, 4), -9);
  const rain = makeRain(root, { n: 700, size: [8, 7, 8], speed: 11, opacity: 0.4 });
  const me = new Actor(root, outfit(D.me), 0, 0, 0);
  me.a.idleBounce = false;
  me.a.setExpression('sad', 999);
  // the tear: wells up at the lower lid of his left eye and runs down his cheek. Then the camera dives into it.
  const head = me.head, EYE = new THREE.Vector3(-0.12, -0.075, 0.306);
  const tearMat = new THREE.MeshBasicMaterial({ color: '#bfe2ff', transparent: true, opacity: 0.95 });
  const tear = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), tearMat); tear.visible = false; head.add(tear);
  const trail = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.5 })); trail.visible = false; head.add(trail);
  const headY = me.a.metrics.headY;
  const tw = new THREE.Vector3(), base = new THREE.Vector3(), end = new THREE.Vector3(), look = new THREE.Vector3();
  const blue = new THREE.Color('#bfe2ff'), glow = new THREE.Color('#e4f3ff');
  const ZOOM_AT = 5.2, ZOOM_LEN = 2.5;
  camera.near = 0.004;                                              // the camera ends a few centimetres from the tear: any further out and it would be cut away, leaving a hole
  return {
    dur: 7700,                                                      // it ends on a picture filled entirely by the tear; the real world picks up from that exact picture (Town.tearPullback)
    update(t, dt) {
      me.tick(dt);
      me.a.armL.rotation.x = me.a.armR.rotation.x = 0.06;
      const lift = sm(0.2, 2.6, t);                                 // he slowly lifts his face
      me.head.rotation.x = 0.4 * (1 - lift) - 0.04;
      me.head.rotation.z = Math.sin(t * 0.5) * 0.02;
      me.a.body.position.y = Math.sin(t * 5.5) * 0.004 * sm(3, 5, t);   // a faint tremble
      if (me.a.expr !== 'sad') me.a.setExpression('sad', 999);
      const w = sm(2.2, 3.8, t);                                    // welling up
      const run = clamp01((t - 3.8) / 3.6);                         // running down
      tear.visible = t > 2.2;
      const e = run * run;                                          // gathers speed as it runs
      tear.position.set(EYE.x - 0.004 * e, EYE.y - e * 0.2, EYE.z + 0.002);
      const s = 0.009 + 0.009 * w;
      tear.scale.set(s, s * (1.2 + 0.7 * run), s * 0.7);
      trail.visible = run > 0;
      if (trail.visible) {
        const len = Math.max(0.001, e * 0.2);
        trail.scale.set(0.005, len, 0.002);
        trail.position.set(EYE.x - 0.002 * e, EYE.y - len / 2, EYE.z + 0.0005);
      }
      rain.update(dt, { x: 0, z: 1.5 });
      // the dive: the camera slowly leaves the face and falls toward the tear, faster and faster, until it fills the whole picture
      const zoom = clamp01((t - ZOOM_AT) / ZOOM_LEN), z2 = Math.pow(zoom, 2.2);
      head.updateWorldMatrix(true, false);
      tw.copy(tear.position); head.localToWorld(tw);
      base.set(0.02 * Math.sin(t * 0.7), headY + 0.01, 1.95 - 0.3 * sm(0, 10, t));
      end.set(tw.x, tw.y, tw.z + 0.035);
      camera.position.lerpVectors(base, end, z2);
      look.set(0, headY - 0.01, 0).lerp(tw, Math.min(1, zoom * 1.8));
      camera.lookAt(look);
      camera.fov = 32 - 23 * z2; camera.updateProjectionMatrix();
      tearMat.color.lerpColors(blue, glow, z2);
    },
  };
}

const SCENES = [
  { id: 'walk', make: walkScene }, { id: 'gym', make: gymScene }, { id: 'moon', make: moonScene }, { id: 'dinner', make: dinnerScene },
  { id: 'eyes', make: eyesScene }, { id: 'reject', make: rejectScene }, { id: 'tear', make: tearScene },
];

// ---------------------------------------------------------------- music
let primed = null; // { au, ready }: the song, already started silently by primeSong()

/**
 * Start the song silently, right now. Call this straight from the key press or click that picks up the scrunchie:
 * browsers only let a page start sound in direct response to the player, and the song itself only fades in a couple
 * of seconds later (after the heartbeat and the camera push-in), which strict browsers no longer count as the player's.
 * Once it is playing (at volume 0) it can be turned up at any time. `ready` resolves to false if the song can't play.
 */
export function primeSong() {
  if (primed) return primed;
  if (!getSettings().sound) return null;
  const au = new Audio(`${import.meta.env.BASE_URL}${SONG_FILE}`);
  au.preload = 'auto';
  au.volume = 0;
  const ready = new Promise((res) => {
    let settled = false;
    const ok = () => { if (!settled) { settled = true; res(true); } };
    const fail = (why) => {
      if (settled) return;
      settled = true;
      au.pause();
      console.warn(`[flashback] playing the piano instead of the song: ${why}`);
      res(false);
    };
    au.addEventListener('error', () => fail(`couldn't load ${au.src} (media error ${au.error?.code}). Is the file in public/?`), { once: true });
    setTimeout(() => fail('the song took too long to load'), 5000);
    au.play().then(ok, (e) => fail(`the browser blocked it (${e.name}: ${e.message})`));
  });
  primed = { au, ready };
  return primed;
}

/** Fade in the song (started silently by primeSong), or the stand-in piano if it can't play. Returns a stop function. */
async function startMusic() {
  if (!getSettings().sound) return () => {};
  const p = primed || primeSong(); // primed already when the pickup came from a key press or click
  primed = null;                   // the next pickup starts a fresh copy
  if (p && await p.ready) {
    const au = p.au;
    au.currentTime = SONG_START;
    let rising = true; // fade in over the first couple of seconds
    const t0 = performance.now();
    const up = () => { if (!rising) return; const k = Math.min(1, (performance.now() - t0) / 2000); au.volume = 0.85 * k; if (k < 1) requestAnimationFrame(up); };
    up();
    return (fade = 1.2) => {
      rising = false;
      const t1 = performance.now(), v0 = au.volume;
      const step = () => { const k = Math.min(1, (performance.now() - t1) / (fade * 1000)); au.volume = v0 * (1 - k); if (k < 1) requestAnimationFrame(step); else au.pause(); };
      step();
    };
  }
  startSadPiano();
  return (fade) => stopSadPiano(fade);
}

// ---------------------------------------------------------------- the player
const IRIS_EASE = 'cubic-bezier(.65,0,.25,1)';

/**
 * Play the flashback. `player` is the avatar data. `origin` is the screen point (px) the memory opens from; it opens as a
 * circle growing out of that point. It ends by diving into the tear until the picture is filled with it, then melting into
 * the real world. `onOutro` runs just before that melt (so the world underneath can get ready). Resolves when it is over.
 * Esc skips (a quick iris close).
 * `from` starts at a scene id (for testing).
 */
export function playFlashback({ player, onDone, onOutro = null, from = null, origin = null } = {}) {
  if (active) return active.done;
  const D = { me: outfit(player || defaultAvatar()), her: herLook() };

  const root = document.createElement('div');
  root.className = 'fb';
  root.innerHTML = '<canvas class="fb-canvas"></canvas><div class="fb-fade"></div><div class="fb-esc">esc to skip</div>';
  const ring = document.createElement('div');
  ring.className = 'fb-ring';
  document.getElementById('ui').append(root, ring);
  const canvas = root.querySelector('canvas'), fade = root.querySelector('.fb-fade');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 600);
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  resize();
  window.addEventListener('resize', resize);

  // --- the iris: the picture is a circle, and a thin glowing ring marks its edge
  const center = () => ({ x: innerWidth / 2, y: innerHeight / 2 });
  const reach = (p) => Math.hypot(Math.max(p.x, innerWidth - p.x), Math.max(p.y, innerHeight - p.y)) + 30;
  const iris = (p, r, ms) => {
    root.style.transition = ms ? `clip-path ${ms}ms ${IRIS_EASE}` : 'none';
    root.style.clipPath = `circle(${r}px at ${p.x}px ${p.y}px)`;
    ring.style.left = p.x + 'px'; ring.style.top = p.y + 'px';
    ring.style.transition = ms ? `width ${ms}ms ${IRIS_EASE}, height ${ms}ms ${IRIS_EASE}, opacity .4s` : 'opacity .4s';
    ring.style.width = ring.style.height = 2 * r + 'px';
  };
  const openMs = 1150;
  const openIris = () => {
    const o = origin || center();
    void root.offsetWidth;
    ring.style.opacity = 1;
    iris(o, reach(o), openMs);
    setTimeout(() => { if (closing) return; ring.style.opacity = 0; root.style.transition = 'none'; root.style.clipPath = 'none'; }, openMs + 100);
  };
  let closing = false;
  const closeIris = (p, ms, skipped = false) => {
    closing = true;
    const R = reach(p);
    iris(p, R, 0);
    void root.offsetWidth;
    ring.style.opacity = 1;
    iris(p, 0, ms);
    setTimeout(() => { ring.style.opacity = 0; }, Math.max(0, ms - 120));
    onOutro?.({ skipped });
  };
  iris(origin || center(), 0, 0);
  ring.style.opacity = 0;

  let ended = false, stopMusic = () => {}, wake = null, cur = null, scene = null, last = performance.now(), clock = 0, finishing = null;
  const wait = (ms) => new Promise((r) => { wake = r; setTimeout(r, ms); });
  const loop = (now) => {
    if (ended) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (cur) { clock += dt; cur.update(clock, dt); renderer.render(scene, camera); }
    requestAnimationFrame(loop);
  };

  const finishUp = (skipped = false) => (finishing ||= (async () => {
    const wasClosing = closing;
    ended = true;
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', resize);
    wake?.();
    if (!wasClosing) closeIris(center(), 750, true);                // skipped: a quick iris close on the middle
    stopMusic(skipped ? 1.2 : 4);                                   // otherwise the song's own ending carries on over the street
    await sleep(wasClosing ? 120 : 800);
    renderer.dispose();
    renderer.forceContextLoss?.();
    ring.remove();
    root.remove();
    active = null;
    onDone?.();
  })());
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finishUp(true); } };
  window.addEventListener('keydown', onKey, true);

  let resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  active = { done, stop: () => finishUp(true) };

  (async () => {
    requestAnimationFrame(loop);
    const first = Math.max(0, SCENES.findIndex((s) => s.id === from));
    for (let i = first; i < SCENES.length && !ended; i++) {
      scene = new THREE.Scene();
      const group = new THREE.Group();
      scene.add(group);
      cur = SCENES[i].make({ root: group, scene, camera }, D);
      cur.update(0, 0);
      renderer.render(scene, camera);
      if (i === first) {                                            // the memory opens as a circle, with the song swelling in
        stopMusic = (await startMusic()) || stopMusic;
        if (ended) { stopMusic(0.3); break; }
        openIris();
      } else fade.classList.remove('on');                           // later scenes fade in from black
      clock = 0; last = performance.now();
      if (i === SCENES.length - 1) {                                // the last scene dives into the tear; the picture then melts into the real world
        await wait(cur.dur);
        if (ended) break;
        closing = true;
        onOutro?.({ skipped: false });                              // underneath, the real world is already showing the same picture: the tear, filling the screen
        root.style.transition = 'opacity .8s ease';
        root.style.opacity = '0';
        await wait(850);
      } else {
        await wait(cur.dur - 800);
        fade.classList.add('on');
        await wait(800);
      }
      group.traverse((o) => { o.userData.avatar?.dispose(); });
    }
    await finishUp();
    resolveDone();
  })();
  return done;
}
