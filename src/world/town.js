// The open-world Paris street scene: walk around, people roam, approach someone and press E to talk.
// The streets themselves are built in paris.js; this file handles the player, the crowd, the camera and lighting.
import * as THREE from 'three';
import { Avatar } from '../avatar/builder.js';
import { mulberry32 } from './prims.js';
import { buildParis, BOUNDS, WARDROBE_POS } from './paris.js';
import { randomExtra, clubwearLook, djLook, performerLook } from '../avatar/npc.js';
import { buildClub } from './club.js';
import { buildVip } from './vip.js';
import { HOOP } from './paris.js';
import { getSettings, onSettings } from '../game/settings.js';
import { shuffle } from '../game/rng.js';
import { ARCHETYPES } from '../game/convos/index.js';
import { MOOD_POSE, CLUB_MOOD_POSE } from '../game/approach.js';

export { WARDROBE_POS };
const WARDROBE_R = 3.4;
const WEATHER_LOOK = {
  sunny: { grey: 0, light: 1, fogN: 90, fogF: 380 },
  cloudy: { grey: 0.3, light: 0.8, fogN: 80, fogF: 340 },
  rain: { grey: 0.55, light: 0.6, fogN: 45, fogF: 220 },
  fog: { grey: 0.7, light: 0.65, fogN: 8, fogF: 75 },
  snow: { grey: 0.45, light: 0.85, fogN: 35, fogF: 200 },
};
const TALK_R = 3.2;
const EXTRA_COUNT = 12;
const CULL_DIST = 65;

const TAU = Math.PI * 2;
const POSE_EMOTE = { open: '🙂', touch: '😳', crossed: '😒', turned: '🙄', phone: '📱', dance: '🎶', smirk: '😏', back: '😬', neutral: '' };
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

const EXTRA_LINES = [
  "Excuse me, where's the nearest Métro?", 'I was sure the bakery was on this street.', "Beautiful day, isn't it?",
  'Is this seat taken?', 'I could live on croissants.', 'Everyone in Paris is dressed better than me.',
  "I'm late again...", 'Is that the Eiffel Tower, or just a very tall crane?', 'One more coffee. Then I will be productive.',
];

// Sky, fog and light from morning (0) to dusk (1).
// A lost scrunchie in the far-west corner of the far riverbank, tucked behind a bench and a tree (built in paris.js). It only
// shows at dusk (the last stretch of the day). It does not glow until you pick it up.
const KEEPSAKE_POS = new THREE.Vector3(-90.3, 0, 135);
const KEEPSAKE_R = 1.7;
const SCRUNCHIE_R = 0.17, SCRUNCHIE_TUBE = 0.065;                          // the scrunchie itself: a small ring (outer radius about 0.23)
const KEEPSAKE_DUSK = 0.8;
const CAM_NEAR = 0.1;
const TEAR_EYE = { x: -0.12, y: -0.075, z: 0.306 };                       // the same spot on his face as in the flashback's last scene (ui/flashback.js)
const smooth = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

const TOD = [
  { sky: '#a9d8ff', fog: '#cfe6f5', sun: '#fff3d6', sunI: 1.9, hemiI: 1.25, pos: [30, 60, 25] },
  { sky: '#9fd0f5', fog: '#d6e9f5', sun: '#ffffff', sunI: 2.1, hemiI: 1.3, pos: [5, 80, 10] },
  { sky: '#f5c58f', fog: '#f3d6b4', sun: '#ffb870', sunI: 1.7, hemiI: 1.05, pos: [-45, 35, 25] },
  { sky: '#c991b5', fog: '#d9b3c6', sun: '#ff9a7a', sunI: 1.2, hemiI: 0.9, pos: [-60, 18, 20] },
];

export class Town {
  /** @param {HTMLElement} container @param {HTMLElement} labelsEl @param {object} playerData */
  constructor(container, labelsEl, playerData) {
    this.container = container;
    this.labelsEl = labelsEl;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#a9d8ff');
    this.scene.fog = new THREE.Fog('#cfe6f5', 90, 380);
    this.camera = new THREE.PerspectiveCamera(55, 1, CAM_NEAR, 700);

    this.hemi = new THREE.HemisphereLight(0xffffff, 0xb9ab98, 1.25);
    this.sun = new THREE.DirectionalLight(0xfff3d6, 1.9);
    this.sun.position.set(30, 60, 25);
    this.scene.add(this.hemi, this.sun);
    this.tod = 0; this.todTarget = 0;
    this.weather = 'sunny'; this.precip = null;
    this.performersOpen = false; this.performerThreshold = 300;
    this.ball = null; this.ballState = 'held'; this.hasBall = false; this.baskets = 0; this.onBasket = () => {};

    this.colliders = [];
    const col = { box: (x, z, w, d) => this.addBox(x, z, w, d), circle: (x, z, r) => this.addCircle(x, z, r) };
    const paris = buildParis(this.scene, col);
    this.anchors = paris.anchors;
    this.walkRects = paris.walkRects;
    this.waypoints = this.makeWaypoints();
    this.clubSign = paris.clubSign;
    this.club = buildClub(this.scene, col);
    this.vip = buildVip(this.scene, col);
    this.clubWaypoints = this.makeWaypoints(this.club.walkRects, this.club.bounds, 90);
    this.zone = 'street'; // street | club
    this.clubOpen = false;

    // state
    this.mode = 'orbit'; // play | chat | orbit | paused
    this.keys = new Set();
    this.yaw = 0; this.pitch = 0.42; this.dist = 8.5;
    this.camPos = new THREE.Vector3(0, 6, 40);
    this.camLook = new THREE.Vector3(0, 1.5, 20);
    this.orbitT = 0;
    this.nearby = null;
    this.npcs = [];
    this.cine = null;
    this.setupClubExtras();
    this.buildKeepsake();
    this.onNearby = () => {};
    this.onInteract = () => {};
    this.chatId = null;
    this.view = localStorage.getItem('rizz.view') === 'first' ? 'first' : 'third';
    this.fpPitch = 0;
    this.mouseFree = false;
    this.onView = () => {};
    this.camera.fov = this.view === 'first' ? 72 : 55;
    this.camera.updateProjectionMatrix();
    this.settings = getSettings();
    onSettings((s) => { this.settings = s; });

    this.player = this.makeEntity(playerData, 'player');
    this.player.pos.set(2, 0, 4);
    this.player.yaw = Math.PI;
    this.player.tag = this.makeTag('tag me', this.escape(playerData.name));

    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.last = performance.now();
    this.running = true;
    requestAnimationFrame((t) => this.loop(t));
  }

  // ------------------------------------------------------------------ colliders
  addBox(x, z, w, d) { this.colliders.push({ t: 'b', x, z, hx: w / 2, hz: d / 2 }); }
  addCircle(x, z, r) { this.colliders.push({ t: 'c', x, z, r }); }

  zoneBounds() { return this.zone === 'club' ? this.club.bounds : this.zone === 'vip' ? this.vip.bounds : BOUNDS; }

  resolve(pos, radius, bounds = this.zoneBounds()) {
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.colliders) {
        if (c.t === 'c') {
          const dx = pos.x - c.x, dz = pos.z - c.z;
          if (Math.abs(dx) > c.r + radius || Math.abs(dz) > c.r + radius) continue;
          const d = Math.hypot(dx, dz), min = c.r + radius;
          if (d < min) {
            if (d > 1e-4) { pos.x = c.x + (dx / d) * min; pos.z = c.z + (dz / d) * min; } else pos.x += min;
          }
        } else {
          if (Math.abs(pos.x - c.x) > c.hx + radius || Math.abs(pos.z - c.z) > c.hz + radius) continue;
          const nx = Math.max(c.x - c.hx, Math.min(pos.x, c.x + c.hx));
          const nz = Math.max(c.z - c.hz, Math.min(pos.z, c.z + c.hz));
          const dx = pos.x - nx, dz = pos.z - nz;
          const d = Math.hypot(dx, dz);
          if (d < radius) {
            if (d > 1e-4) { pos.x = nx + (dx / d) * radius; pos.z = nz + (dz / d) * radius; }
            else { // inside the box: leave through the nearest face
              const l = pos.x - (c.x - c.hx), r = c.x + c.hx - pos.x, t = pos.z - (c.z - c.hz), b = c.z + c.hz - pos.z;
              const m = Math.min(l, r, t, b);
              if (m === l) pos.x = c.x - c.hx - radius; else if (m === r) pos.x = c.x + c.hx + radius;
              else if (m === t) pos.z = c.z - c.hz - radius; else pos.z = c.z + c.hz + radius;
            }
          }
        }
      }
    }
    pos.x = Math.max(bounds.xMin, Math.min(bounds.xMax, pos.x));
    pos.z = Math.max(bounds.zMin, Math.min(bounds.zMax, pos.z));
  }

  blocked(x, z, margin, bounds) {
    const p = new THREE.Vector3(x, 0, z), q = p.clone();
    this.resolve(q, margin, bounds);
    return p.distanceTo(q) > 0.01;
  }

  makeWaypoints(rects = this.walkRects, bounds = BOUNDS, count = 260) {
    const r = mulberry32(7);
    const total = rects.reduce((s, w) => s + w.w, 0);
    const pts = [];
    let guard = 0;
    while (pts.length < count && guard++ < 6000) {
      let t = r() * total, rect = rects[0];
      for (const w of rects) { if ((t -= w.w) <= 0) { rect = w; break; } }
      const x = rect.x1 + r() * (rect.x2 - rect.x1), z = rect.z1 + r() * (rect.z2 - rect.z1);
      if (x < bounds.xMin + 1 || x > bounds.xMax - 1 || z < bounds.zMin + 1 || z > bounds.zMax - 1) continue;
      if (!this.blocked(x, z, 1.0, bounds)) pts.push(new THREE.Vector3(x, 0, z));
    }
    return pts;
  }

  // ------------------------------------------------------------------ the keepsake (a hidden easter egg)
  buildKeepsake() {
    const g = new THREE.Group();
    // a pink scrunchie lying on the pavement (the far bank's pavement is 0.16 high, so it rests on top of that, not inside it).
    // A little self-colour keeps it readable at dusk; there is no halo or sparkle until it is picked up.
    const ring = new THREE.Mesh(new THREE.TorusGeometry(SCRUNCHIE_R, SCRUNCHIE_TUBE, 8, 18), new THREE.MeshLambertMaterial({ color: '#ff80b3', emissive: '#ff5c9d', emissiveIntensity: 0.35 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.16 + SCRUNCHIE_TUBE;
    // the glow is a unit sphere that the pickup scales to wrap around the scrunchie (see updateKeepsake)
    const glint = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff1c4', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    glint.position.y = ring.position.y; glint.visible = false;
    g.add(ring, glint);
    g.position.copy(KEEPSAKE_POS);
    g.visible = false;
    this.scene.add(g);
    this.keepsake = { group: g, ring, glint, found: false, lift: null, drop: null };
    this.keepsakePos = KEEPSAKE_POS.clone();
  }

  /** You pick it up: it floats up and spins, and its glint swells into a glow. (Runs inside updateKeepsake.) */
  liftKeepsake() { const k = this.keepsake; k.found = true; k.lift = performance.now(); k.drop = null; }

  /** The memory is over: it drops back where it was, with a little bounce, and can be found again. */
  putBackKeepsake() { const k = this.keepsake; k.found = false; k.lift = null; k.drop = performance.now(); }

  updateKeepsake() {
    const k = this.keepsake, now = performance.now();
    if (k.lift != null) { // floating up toward the camera
      const u = Math.min(1, (now - k.lift) / 1500);
      k.group.visible = this.zone === 'street';
      k.glint.visible = true;                                         // the glow only appears now that it is in your hand
      k.group.position.set(KEEPSAKE_POS.x, u * u * 1.45, KEEPSAKE_POS.z);
      k.group.rotation.y = u * 9;
      k.ring.scale.setScalar(1 + u * 0.5);
      k.glint.position.y = k.ring.position.y;
      k.glint.scale.setScalar((SCRUNCHIE_R + SCRUNCHIE_TUBE) * k.ring.scale.x * (1.6 + 0.6 * u)); // always wider than the scrunchie, and swelling
      k.glint.material.opacity = 0.4 + 0.3 * u;
      return;
    }
    k.group.visible = this.zone === 'street' && !k.found && this.tod >= KEEPSAKE_DUSK;
    k.glint.visible = false;                                          // lying on the ground it is just a scrunchie: no glow, no sparkle
    k.group.rotation.y = 0; k.ring.scale.setScalar(1); k.glint.scale.setScalar(1);
    let y = 0;
    if (k.drop != null) {
      const u = Math.min(1, (now - k.drop) / 900);
      y = u < 0.7 ? 1.3 * Math.pow(1 - u / 0.7, 2) : 0.12 * Math.sin(((u - 0.7) / 0.3) * Math.PI);
      if (u >= 1) k.drop = null;
    }
    k.group.position.set(KEEPSAKE_POS.x, y, KEEPSAKE_POS.z);
  }

  /** The tear from the memory carries on here, on the player's real face: it starts mid-cheek, runs down and drips off. */
  startTear() {
    this.clearTear();
    const head = this.player.avatar.head;
    const mat = new THREE.MeshBasicMaterial({ color: '#e4f3ff', transparent: true, opacity: 0.95 });
    const tear = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), mat);
    const trailMat = new THREE.MeshBasicMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.5 });
    const trail = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), trailMat);
    head.add(tear, trail);
    this.tearFx = { tear, trail, mat, trailMat, start: performance.now() };
  }
  clearTear() {
    const f = this.tearFx;
    if (!f) return;
    f.tear.removeFromParent(); f.trail.removeFromParent();
    f.tear.geometry.dispose(); f.trail.geometry.dispose(); f.mat.dispose(); f.trailMat.dispose();
    this.tearFx = null;
  }
  /**
   * Where the tear is, `t` seconds after startTear(), in the head's own space. It starts exactly where the flashback's tear
   * ended (the bottom of his cheek, same size), hangs there and swells for a moment, then lets go and falls off his chin.
   */
  tearPose(t) {
    const fall = smooth(0, 1, (t - 1.6) / 1.1);
    return { x: TEAR_EYE.x - 0.004, y: TEAR_EYE.y - 0.2 - fall * fall * 0.35, z: TEAR_EYE.z + 0.002 + fall * 0.08, swell: 1 + 0.25 * smooth(0.4, 1.6, t), fall };
  }
  updateTear() {
    const f = this.tearFx;
    if (!f) return;
    const t = (performance.now() - f.start) / 1000, p = this.tearPose(t);
    f.tear.position.set(p.x, p.y, p.z);
    f.tear.scale.set(0.018, 0.034 * p.swell, 0.0126);
    f.mat.opacity = 0.95 * (1 - p.fall);
    f.trail.scale.set(0.005, 0.2, 0.002);                           // the wet streak it leaves stays on his cheek
    f.trail.position.set(TEAR_EYE.x - 0.002, TEAR_EYE.y - 0.1, TEAR_EYE.z + 0.0005);
    f.trailMat.opacity = 0.5 * (1 - p.fall * 0.8);
    if (t > 2.9) this.clearTear();
  }

  /**
   * The way out of the flashback. The memory's last shot dives into a tear, so this starts from the very same picture (the
   * camera right against the tear on his real face, filling the screen) and runs it backwards: out across his face while the
   * tear drips off his chin, a moment on him, then a slow swing around him to the usual view. After the close-up the camera
   * travels on a circle around him, so it never cuts through him. Call startTear() first. Returns how long it lasts, in ms.
   * `skipped`: the flashback was skipped, so there was no dive to match: start at the close-up on his face.
   */
  tearPullback({ skipped = false } = {}) {
    const P = this.player, cam = this.camera, head = P.avatar.head, V = (x, y, z) => new THREE.Vector3(x, y, z);
    P.group.updateMatrixWorld(true);
    const tp = this.tearPose(0), T = head.localToWorld(V(tp.x, tp.y, tp.z));          // the tear, in the world
    const o = head.localToWorld(V(0, 0, 0)), F = head.localToWorld(V(0, 0, 1)).sub(o).setY(0).normalize(); // the way his face points
    const H = V(o.x, o.y - 0.01, o.z);
    const DEND = 1.25, A0 = 0.45, A1 = 2.4, B0 = 3.2, B1 = 6.4;                         // pull out of the tear A0-A1, hold on his face A1-B0, swing round B0-B1 (seconds)
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const endPos = V(P.pos.x + Math.sin(this.yaw) * cp * this.dist, Math.max(0.6, P.pos.y + 1.4 + sp * this.dist), P.pos.z + Math.cos(this.yaw) * cp * this.dist);
    const endLook = V(P.pos.x, 1.4, P.pos.z);
    const Q0 = T.clone().addScaledVector(F, DEND);                                      // where the close-up ends and the swing begins
    const ph0 = Math.atan2(Q0.x - P.pos.x, Q0.z - P.pos.z), r0 = Math.hypot(Q0.x - P.pos.x, Q0.z - P.pos.z);
    const ph1 = Math.atan2(endPos.x - P.pos.x, endPos.z - P.pos.z), r1 = Math.hypot(endPos.x - P.pos.x, endPos.z - P.pos.z);
    const dph = Math.atan2(Math.sin(ph1 - ph0), Math.cos(ph1 - ph0));                  // the short way round
    const tau0 = skipped ? A1 : 0;
    const pose = (t) => {
      const a = smooth(A0, A1, t), b = smooth(B0, B1, t);
      const near = 0.004 + (CAM_NEAR - 0.004) * smooth(1.2, 2.6, t);                    // very close at first, so the tear can fill the picture
      const fov = 9 + 21 * a + 25 * b;
      if (b <= 0) return { pos: T.clone().addScaledVector(F, 0.035 * Math.pow(DEND / 0.035, a)), look: T.clone().lerp(H, a), fov, near };
      const ph = ph0 + dph * b, r = r0 + (r1 - r0) * b;
      return { pos: V(P.pos.x + Math.sin(ph) * r, Q0.y + (endPos.y - Q0.y) * b, P.pos.z + Math.cos(ph) * r), look: H.clone().lerp(endLook, b), fov, near };
    };
    const p0 = pose(tau0), dur = B1 - tau0;
    this.startCinematic(
      [{ t: 0, pos: p0.pos.toArray(), look: p0.look.toArray(), fov: p0.fov }, { t: dur, pos: p0.pos.toArray(), look: p0.look.toArray(), fov: p0.fov }],
      {
        onTick: (t) => {                                                                 // our own path replaces the straight line between the two keys
          const p = pose(t + tau0);
          cam.position.copy(p.pos); cam.fov = p.fov; cam.near = p.near; cam.updateProjectionMatrix(); cam.lookAt(p.look);
          this.camPos.copy(cam.position);
        },
      },
    );
    return dur * 1000;
  }

  /** Where a point in the world is on the screen, in pixels. */
  screenPos(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x * 0.5 + 0.5) * this.container.clientWidth, y: (-p.y * 0.5 + 0.5) * this.container.clientHeight };
  }

  /** Glide the scripted camera from wherever it is now to a new pose (pos and look are [x, y, z]). */
  glideCamera(pos, look, fov, dur) {
    const c = this.camera, f = new THREE.Vector3();
    c.getWorldDirection(f);
    const here = c.position.clone().addScaledVector(f, 6);
    this.startCinematic([{ t: 0, pos: c.position.toArray(), look: here.toArray(), fov: c.fov }, { t: dur, pos, look, fov }]);
  }

  /** Push the camera in on a point, looking at it from the side the camera is already on. */
  pushIn(point, dist, dur, fov = 38) {
    const c = this.camera;
    const dir = new THREE.Vector3(c.position.x - point.x, 0, c.position.z - point.z).normalize();
    this.glideCamera([point.x + dir.x * dist, point.y + 0.1, point.z + dir.z * dist], [point.x, point.y, point.z], fov, dur);
  }

  // ------------------------------------------------------------------ time of day
  setTimeOfDay(t, instant = false) {
    this.todTarget = Math.max(0, Math.min(1, t));
    if (instant) { this.tod = this.todTarget; this.applyTimeOfDay(); }
  }

  applyTimeOfDay() {
    if (this.zone !== 'street') return; // the club and the VIP room have their own lights
    const f = this.tod * (TOD.length - 1), i = Math.min(TOD.length - 2, Math.floor(f)), k = f - i;
    const a = TOD[i], b = TOD[i + 1];
    const mix = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), k);
    this.scene.background.copy(mix(a.sky, b.sky));
    this.scene.fog.color.copy(mix(a.fog, b.fog));
    this.sun.color.copy(mix(a.sun, b.sun));
    this.sun.intensity = a.sunI + (b.sunI - a.sunI) * k;
    this.hemi.intensity = a.hemiI + (b.hemiI - a.hemiI) * k;
    this.sun.position.set(a.pos[0] + (b.pos[0] - a.pos[0]) * k, a.pos[1] + (b.pos[1] - a.pos[1]) * k, a.pos[2] + (b.pos[2] - a.pos[2]) * k);
    // weather: greyer sky, dimmer light, closer fog
    const L = WEATHER_LOOK[this.weather] || WEATHER_LOOK.sunny;
    const grey = new THREE.Color(this.weather === 'snow' ? '#dfe6ee' : this.weather === 'fog' ? '#c9ced4' : '#8f98a3');
    this.scene.background.lerp(grey, L.grey); this.scene.fog.color.lerp(grey, L.grey);
    this.sun.intensity *= L.light; this.hemi.intensity *= 0.55 + 0.45 * L.light;
    this.scene.fog.near = L.fogN; this.scene.fog.far = L.fogF;
  }

  // ------------------------------------------------------------------ weather
  /** sunny | cloudy | rain | fog | snow. Draws falling rain or snow around the player and changes the light. */
  setWeather(w) {
    this.weather = w;
    if (this.precip) { this.scene.remove(this.precip.mesh); this.precip.mesh.geometry.dispose(); this.precip = null; }
    if (w === 'rain' || w === 'snow') {
      const rain = w === 'rain', n = rain ? 3200 : 1100, H = 24, S = 26;
      const pos = new Float32Array(n * (rain ? 6 : 3)), off = new Float32Array(n * 3), vel = new Float32Array(n);
      for (let i = 0; i < n; i++) { off[i * 3] = (Math.random() - 0.5) * S * 2; off[i * 3 + 1] = Math.random() * H; off[i * 3 + 2] = (Math.random() - 0.5) * S * 2; vel[i] = rain ? 16 + Math.random() * 6 : 1.6 + Math.random() * 1.4; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mesh = rain
        ? new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#c9d8ee', transparent: true, opacity: 0.8 }))
        : new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.16, transparent: true, opacity: 0.9 }));
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.precip = { mesh, pos, off, vel, rain, n, H, S };
    }
    this.applyTimeOfDay();
  }

  updatePrecip(dt) {
    const p = this.precip;
    if (!p) return;
    p.mesh.visible = this.zone === 'street';
    if (!p.mesh.visible) return;
    const cx = this.camera.position.x, cz = this.camera.position.z, t = performance.now() / 1000;
    for (let i = 0; i < p.n; i++) {
      let y = p.off[i * 3 + 1] - p.vel[i] * dt;
      if (y < 0) y += p.H;
      p.off[i * 3 + 1] = y;
      const x = cx + ((p.off[i * 3] + p.S) % (p.S * 2) + p.S * 2) % (p.S * 2) - p.S + (p.rain ? 0 : Math.sin(t + i) * 0.4);
      const z = cz + ((p.off[i * 3 + 2] + p.S) % (p.S * 2) + p.S * 2) % (p.S * 2) - p.S;
      if (p.rain) { const j = i * 6; p.pos[j] = x; p.pos[j + 1] = y; p.pos[j + 2] = z; p.pos[j + 3] = x - 0.08; p.pos[j + 4] = y + 0.95; p.pos[j + 5] = z; }
      else { const j = i * 3; p.pos[j] = x; p.pos[j + 1] = y; p.pos[j + 2] = z; }
    }
    p.mesh.geometry.attributes.position.needsUpdate = true;
  }

  // ------------------------------------------------------------------ entities
  makeEntity(data, kind) {
    const avatar = new Avatar(data);
    const group = new THREE.Group();
    group.add(avatar.group);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.55, 14), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.06;
    group.add(shadow);
    this.scene.add(group);
    return { kind, zone: 'street', avatar, group, pos: new THREE.Vector3(), yaw: 0, moving: false, speed: 0 };
  }

  makeTag(cls, html) {
    const el = document.createElement('div');
    el.className = cls;
    el.innerHTML = html;
    this.labelsEl.appendChild(el);
    return el;
  }

  escape(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  setPlayerData(data) {
    this.player.avatar.rebuild(data);
    this.hasBall = (data.accessories || []).includes('accessory_basketball');
    this.stopBall();
    this.player.tag.innerHTML = this.escape(data.name);
  }

  /** Fill the streets for a new day. entries: [{ person, data, anchorKind, mood, friend, status }] */
  setCrowd(entries, dayNum) {
    this.clearZone('street');
    const r = mulberry32(dayNum * 131 + 17);
    const used = {};
    for (const en of entries) this.spawnPerson(en, r, used, 'street');
    for (let i = 0; i < EXTRA_COUNT; i++) {
      const e = this.makeEntity(randomExtra(r), 'extra');
      e.pos.copy(this.waypoints[Math.floor(r() * this.waypoints.length)]);
      e.roam = 45; e.speed = 1.2 + r() * 0.7; e.talkIn = 4 + r() * 12; e.home = null;
      this.initWander(e);
      this.npcs.push(e);
    }
  }

  /** Fill the club for the night (anchorKind is floor, bar or lounge). */
  setClubCrowd(entries, dayNum) {
    this.clearZone('club', ['person', 'friend']);
    const r = mulberry32(dayNum * 977 + 3);
    const used = {};
    for (const en of entries) this.spawnPerson(en, r, used, 'club');
  }

  clearZone(zone, kinds = null) {
    this.npcs = this.npcs.filter((n) => {
      const hit = n.zone === zone && n.kind !== 'clubextra' && (!kinds || kinds.includes(n.kind));
      if (hit) this.removeNpc(n);
      return !hit;
    });
  }

  spawnPerson(en, r, used, zone) {
    const club = zone === 'club';
    const bounds = club ? this.club.bounds : BOUNDS;
    const e = this.makeEntity(en.data, 'person');
    e.zone = zone;
    e.id = en.person.id; e.person = en.person; e.status = en.status;
    e.mood = en.mood || 'open';           // open / busy / closed: readable from their pose before you approach
    e.restPoses = (club ? CLUB_MOOD_POSE : MOOD_POSE)[e.mood];
    const kind = en.anchorKind;
    const anchors = club ? this.club.anchors : this.anchors;
    const list = anchors[kind] && anchors[kind].length ? anchors[kind] : club ? anchors.floor : this.anchors.plaza;
    used[kind] = (used[kind] ?? Math.floor(r() * list.length)) + 1;
    e.home = list[used[kind] % list.length].clone();
    e.roam = club ? (en.person.venue === 'stage' ? 1.6 : 3.5) : kind === 'quay' ? 14 : 7;
    if (en.person.venue === 'stage') e.danceStyle = ['salsa', 'wave', 'strut', 'spin', 'groove', 'pole'][(en.person.seed >>> 3) % 6];
    e.wps = club ? this.clubWaypoints : null;
    e.speed = 1.2 + r() * 0.5;
    e.pos.copy(e.home).add(new THREE.Vector3((r() - 0.5) * 3, 0, (r() - 0.5) * 3));
    this.resolve(e.pos, 0.5, bounds);
    if (!club && en.person.archetype === 'runner') { e.roam = 70; e.speed = 3.2; e.pos.copy(this.waypoints[Math.floor(r() * this.waypoints.length)]); }
    if (!club && e.mood !== 'open' && en.person.archetype !== 'runner') e.roam = Math.min(e.roam, 4);
    e.tagEl = this.makeTag(en.person.venue === 'stage' ? 'tag match perf' : 'tag match', '');
    if (en.person.venue === 'stage') e.autoEmote = '🎭';
    this.updateTag(e);
    this.initWander(e);
    this.npcs.push(e);
    if (en.friend) { // she's with someone: a friend who stays beside her
      const f = this.makeEntity(en.friend.data, 'friend');
      f.zone = zone;
      f.leader = e; e.friend = f; e.friendRole = en.friend.role;
      f.pos.copy(e.pos).add(new THREE.Vector3(1.3, 0, 0.3));
      this.npcs.push(f);
    }
  }

  /** The DJ and the dancers who are always on the floor. */
  setupClubExtras() {
    const r = mulberry32(555);
    const dj = this.makeEntity(djLook(), 'clubextra');
    dj.zone = 'club'; dj.pos.copy(this.club.djPos); dj.yaw = 0;
    dj.avatar.setDance(true, 4);
    this.npcs.push(dj);
    for (let i = 0; i < 10; i++) {
      const d = this.makeEntity(clubwearLook(1000 + i * 37), 'clubextra');
      d.zone = 'club';
      d.pos.set(this.club.anchors.floor[0].x - 5 + r() * 14, 0, this.club.anchors.floor[0].z - 4 + r() * 13);
      d.yaw = r() * Math.PI * 2;
      d.styles = shuffle(['groove', 'salsa', 'wave', 'spin'], r); d.styleOff = r() * 20; d.danceRate = 5.5 + r() * 2.5;
      d.avatar.setDance(true, d.danceRate, d.styles[0]);
      this.npcs.push(d);
    }
    // go-go dancers in cages, lounge dancers on podiums, and an aerial hoop performer (all fully clothed and stylised)
    [...this.club.gogoSpots, ...this.club.podiumSpots, this.club.aerialSpot].forEach((spot, i) => {
      const p = this.makeEntity(performerLook(9100 + i * 61), 'clubextra');
      p.zone = 'club';
      p.pos.copy(spot);
      p.yaw = i < 2 ? (i === 0 ? -Math.PI / 2 : Math.PI / 2) : i < 4 ? -Math.PI / 2 : 0;
      const gStyles = i < 2 ? ['salsa', 'groove', 'wave'] : i < 4 ? ['strut', 'wave', 'salsa'] : ['aerial', 'spin', 'aerial'];
      p.styles = gStyles; p.styleOff = i * 3; p.danceRate = 3.4 + i * 0.4;
      p.avatar.setDance(true, p.danceRate, gStyles[0]);
      this.npcs.push(p);
    });
    // live performers on the stage: costumes are fully clothed, the choreography is playful, nothing explicit
    this.club.stageSpots.forEach((spot, i) => {
      const p = this.makeEntity(performerLook(7000 + i * 53), 'clubextra');
      p.zone = 'club';
      p.pos.copy(spot);
      p.yaw = 0;
      p.styles = i < 2 ? ['pole', 'wave', 'pole', 'groove'] : ['strut', 'wave', 'groove', 'salsa']; p.styleOff = i * 2; p.danceRate = 4.2 + i * 0.5;
      p.avatar.setDance(true, p.danceRate, p.styles[0]);
      this.npcs.push(p);
    });
  }

  setClubSilhouettes(on) {
    for (const e of this.npcs) if (e.zone === 'club') e.avatar.setSilhouette(on);
  }

  // ------------------------------------------------------------------ zones (street / club)
  setClubOpen(open) {
    this.clubOpen = open;
    const sg = this.clubSign;
    if (sg) { sg.mesh.material.map = open ? sg.open : sg.closed; sg.mesh.material.needsUpdate = true; }
  }

  enterZone(zone) {
    this.zone = zone;
    const P = this.player;
    if (zone === 'club') { P.pos.copy(this.club.spawn); P.yaw = Math.PI; this.yaw = 0; }
    else { const d = this.anchors.clubDoor; P.pos.set(d.x - 1.8, 0, d.z); P.yaw = -Math.PI / 2; this.yaw = Math.PI / 2; }
    this.applyZoneLook();
    this.snapCamera();
  }

  /** Lighting and visibility for the current zone. */
  applyZoneLook() {
    const zone = this.zone;
    this.club.group.visible = zone === 'club';
    this.vip.group.visible = zone === 'vip';
    if (zone === 'club') {
      this.scene.background.set('#07040f'); this.scene.fog.color.set('#07040f'); this.scene.fog.near = 25; this.scene.fog.far = 90;
      this.hemi.intensity = 0.05; this.sun.intensity = 0;
    } else if (zone === 'vip') {
      this.scene.background.set('#0a0510'); this.scene.fog.color.set('#0a0510'); this.scene.fog.near = 14; this.scene.fog.far = 40;
      this.hemi.intensity = 0.05; this.sun.intensity = 0;
    } else { this.scene.fog.near = 90; this.scene.fog.far = 380; this.applyTimeOfDay(); }
  }

  snapCamera() {
    const P = this.player;
    this.nearby = null;
    const cp = Math.cos(this.pitch);
    this.camPos.set(P.pos.x + Math.sin(this.yaw) * cp * this.dist, 1.4 + Math.sin(this.pitch) * this.dist, P.pos.z + Math.cos(this.yaw) * cp * this.dist);
    this.camLook.set(P.pos.x, 1.4, P.pos.z);
  }

  // ------------------------------------------------------------------ basketball (the Basketball accessory)
  ensureBall() {
    if (this.ball) return;
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#e8772e'; g.fillRect(0, 0, 64, 64);
    g.strokeStyle = '#2b1b12'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 32); g.lineTo(64, 32); g.moveTo(32, 0); g.lineTo(32, 64); g.moveTo(10, 0); g.quadraticCurveTo(32, 32, 10, 64); g.moveTo(54, 0); g.quadraticCurveTo(32, 32, 54, 64); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshLambertMaterial({ map: t }));
    this.ball.visible = false;
    this.scene.add(this.ball);
    this.ballVel = new THREE.Vector3();
  }

  stopBall() {
    this.ballState = 'held';
    if (this.ball) this.ball.visible = false;
    this.player?.avatar.setHeldBall(true);
  }

  /** B: start or stop dribbling. */
  toggleDribble() {
    if (!this.hasBall || this.mode !== 'play' || this.zone !== 'street') return;
    this.ensureBall();
    if (this.ballState === 'dribble') return this.stopBall();
    this.ballState = 'dribble';
    this.player.avatar.setHeldBall(false);
    this.ball.visible = true;
  }

  /** F: shoot. Near the hoop and facing it, the throw is aimed at it (with some luck); otherwise it is just a throw. */
  shootBall() {
    if (!this.hasBall || this.mode !== 'play' || this.zone !== 'street' || this.ballState === 'flying') return;
    this.ensureBall();
    const P = this.player;
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    const start = new THREE.Vector3(P.pos.x + fx * 0.4, 1.9, P.pos.z + fz * 0.4);
    this.ball.position.copy(start); this.ball.visible = true;
    this.player.avatar.setHeldBall(false);
    const dx = HOOP.x - start.x, dz = HOOP.z - start.z, dist = Math.hypot(dx, dz);
    const facing = Math.cos(Math.atan2(dx, dz) - P.yaw) > 0.85; // within about 30 degrees
    const gG = 9.8;
    if (dist < 16 && facing) {
      const T = Math.max(0.8, Math.min(1.5, dist / 6));
      const miss = (Math.random() - 0.5) * (0.4 + dist * 0.07);
      this.ballVel.set((dx + miss) / T, (HOOP.y + 0.05 - start.y + 0.5 * gG * T * T) / T, (dz + miss * 0.6) / T);
    } else this.ballVel.set(fx * 8, 7, fz * 8);
    this.ballState = 'flying'; this.ballRest = 0; this.ballScored = false;
  }

  updateBall(dt) {
    if (!this.ball || this.ballState === 'held') return;
    const P = this.player, b = this.ball;
    if (this.zone !== 'street') return this.stopBall();
    if (this.ballState === 'dribble') {
      const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), t = performance.now() / 1000;
      b.position.set(P.pos.x + fx * 0.5 + fz * 0.3, 0.16 + Math.abs(Math.sin(t * 8)) * 0.7, P.pos.z + fz * 0.5 - fx * 0.3);
      b.rotation.x += dt * 8;
      return;
    }
    const v = this.ballVel, prevY = b.position.y;
    v.y -= 9.8 * dt;
    b.position.addScaledVector(v, dt);
    b.rotation.x += dt * 6;
    if (!this.ballScored && prevY > HOOP.y && b.position.y <= HOOP.y && v.y < 0 && Math.hypot(b.position.x - HOOP.x, b.position.z - HOOP.z) < HOOP.r * 0.8) {
      this.ballScored = true; this.baskets++; v.x *= 0.1; v.z *= 0.1;
      this.onBasket(this.baskets);
    }
    if (b.position.y < 0.16) {
      b.position.y = 0.16; v.y = -v.y * 0.6; v.x *= 0.8; v.z *= 0.8;
      if (Math.abs(v.y) < 1.2) { v.y = 0; this.ballRest += dt; }
    }
    if (this.ballRest > 0 || (Math.hypot(v.x, v.z) < 0.4 && b.position.y <= 0.17)) this.ballRest += dt;
    const d = Math.hypot(b.position.x - P.pos.x, b.position.z - P.pos.z);
    if ((this.ballRest > 1.2 && d < 2.2) || this.ballRest > 4 || d > 60) this.stopBall(); // pick it up again
  }

  // ------------------------------------------------------------------ tutorial guide
  /** A glowing beam and a label that follow one person (the tutorial points at them). */
  setGuide(entity, label) {
    this.clearGuide();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 30, 18, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.scene.add(beam);
    this.guide = { entity, beam, tagEl: this.makeTag('tag match', this.escape(label)) };
  }

  clearGuide() {
    const g = this.guide;
    if (!g) return;
    this.scene.remove(g.beam); g.beam.geometry.dispose(); g.tagEl.remove();
    this.guide = null;
  }

  // ------------------------------------------------------------------ dates in the world
  /** Hide (or show again) a person who is out on the street, e.g. while they are on a date with you. */
  hidePerson(id, hidden) {
    const e = this.npcs.find((n) => n.id === id && n.kind === 'person');
    if (e) { e.zone = hidden ? 'hidden' : 'street'; if (e.tagEl && hidden) e.tagEl.style.display = 'none'; }
  }

  /** Your date: appears beside you and walks with you until you reach the venue. */
  spawnDateGuest(look, near) {
    this.removeDateGuest();
    const e = this.makeEntity(look, 'dateguest');
    e.id = 'date-guest'; e.zone = 'street'; e.following = true; e.leader = this.player;
    e.pos.set(near.x + 1.2, 0, near.z + 0.4);
    this.npcs.push(e);
    this.dateGuest = e;
    return e;
  }

  removeDateGuest() {
    if (!this.dateGuest) return;
    this.npcs = this.npcs.filter((n) => n !== this.dateGuest);
    this.removeNpc(this.dateGuest);
    this.dateGuest = null;
  }

  /** A glowing beam and a label over the place you are heading to. Pressing E there starts the date. */
  setDateTarget(pos, label) {
    this.clearDateTarget();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 40, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ff8fc8', transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(pos.x, 20, pos.z);
    this.scene.add(beam);
    const tagEl = this.makeTag('tag match', this.escape(label));
    this.dateTarget = { pos: pos.clone(), beam, tagEl };
  }

  clearDateTarget() {
    const t = this.dateTarget;
    if (!t) return;
    this.scene.remove(t.beam); t.beam.geometry.dispose(); t.tagEl.remove();
    this.dateTarget = null;
  }

  // ------------------------------------------------------------------ the hidden ending
  /** Ansel Lim: appears high in the sky with a beam of light. Returns controls for the ending scene. */
  spawnAnsel(look, at) {
    const e = this.makeEntity(look, 'ansel');
    e.zone = 'street';
    e.pos.set(at.x, 70, at.z);
    e.yaw = Math.PI;
    this.npcs.push(e);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.5, 120, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    beam.position.set(at.x, 60, at.z);
    const light = new THREE.PointLight('#fff0c0', 0, 45, 2);
    light.position.set(at.x, 5, at.z);
    this.scene.add(beam, light);
    return {
      e, beam, light,
      glow: (k) => { beam.material.opacity = 0.16 * k; light.intensity = 260 * k; },
      remove: () => { this.npcs = this.npcs.filter((n) => n !== e); this.removeNpc(e); this.scene.remove(beam, light); beam.geometry.dispose(); },
    };
  }

  /** A big cartoon kitchen-style knife in an entity's hand (for the hidden ending). */
  attachKnife(e) {
    const g = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.04, 0.62), new THREE.MeshLambertMaterial({ color: '#e8eef5', emissive: '#9fb4c8', emissiveIntensity: 0.5 }));
    blade.position.z = 0.38;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), new THREE.MeshLambertMaterial({ color: '#e8eef5', emissive: '#9fb4c8', emissiveIntensity: 0.5 }));
    tip.rotation.x = Math.PI / 2; tip.position.z = 0.76;
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.24), new THREE.MeshLambertMaterial({ color: '#4a2d1a' }));
    handle.position.z = 0.0;
    g.add(blade, tip, handle);
    g.position.set(0.3, 1.0, 0.25); // in his hand, held out in front of him
    e.avatar.group.add(g);
    return g;
  }

  /** A small golden ring over the player's head (the Halo charm moment). */
  setHalo(on) {
    if (on && !this.halo) {
      this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.045, 10, 28), new THREE.MeshBasicMaterial({ color: '#ffe28a' }));
      this.halo.rotation.x = Math.PI / 2;
      this.scene.add(this.halo);
    }
    if (this.halo) this.halo.visible = !!on;
  }

  /** Take one person to the quiet VIP room (only after she said yes). Call inside a blackout. */
  enterVip(id) {
    const e = this.npcs.find((n) => n.id === id);
    if (!e) return false;
    this.vipGuest = e;
    e.zone = 'vip';
    e.pos.copy(this.vip.guestPos);
    e.state = 'wait'; e.wait = 99; e.moving = false; e.autoEmote = '';
    e.avatar.setDance(false); e.avatar.setPose('neutral');
    this.zone = 'vip';
    this.player.pos.copy(this.vip.playerPos);
    this.player.yaw = Math.PI / 2; this.yaw = 0;
    this.applyZoneLook();
    this.snapCamera();
    return true;
  }

  /** Back to the club, with her beside you near the lounge. Call inside a blackout. */
  leaveVip() {
    const e = this.vipGuest;
    this.vipGuest = null;
    this.zone = 'club';
    const P = this.player;
    const spot = this.club.anchors.lounge[0];
    if (e) {
      e.zone = 'club';
      e.pos.set(spot.x - 2.6, 0, spot.z + 1.2);
      this.resolve(e.pos, 0.5, this.club.bounds);
      e.home = e.pos.clone();
      e.state = 'wait'; e.wait = 4; e.moving = false;
    }
    P.pos.set(spot.x - 3.6, 0, spot.z + 1.2);
    this.resolve(P.pos, 0.45, this.club.bounds);
    P.yaw = Math.PI / 2; this.yaw = Math.PI / 2;
    this.applyZoneLook();
    this.snapCamera();
  }

  /** Scripted camera. keys: [{ t, pos: [x,y,z], look: [x,y,z], fov }]; ends after the last key's t. */
  startCinematic(keys, { onTick, onDone } = {}) {
    this.cine = { t: 0, keys, dur: keys[keys.length - 1].t, onTick, onDone, done: false };
    this.setMode('cinematic');
  }
  stopCinematic() {
    this.cine = null;
    if (this.camera.near !== CAM_NEAR) { this.camera.near = CAM_NEAR; this.camera.updateProjectionMatrix(); } // a shot may have moved it in close
  }

  /** Lock or unlock the club's stage performers (they only talk to you once you have the points). */
  setPerformersUnlocked(open, threshold = this.performerThreshold) {
    this.performersOpen = open; this.performerThreshold = threshold;
    this.club.setLoungeOpen(open);
    for (const n of this.npcs) if (n.kind === 'person' && n.person?.venue === 'stage' && n.tagEl) this.updateTag(n);
  }

  updateTag(e) {
    if (e.person.venue === 'stage' && !this.performersOpen) { e.tagEl.innerHTML = `${this.escape(e.person.name)} 🔒<small>🎭 Performer · unlocks at ${this.performerThreshold} pts</small>`; return; }
    const s = e.status || {};
    const icons = (s.number ? ' 📱' : '') + (s.meetup ? ' 💌' : '') + (!s.number && s.met ? ' ♥' : '');
    const grp = e.friend ? ' 👯' : '';
    e.tagEl.innerHTML = `${this.escape(e.person.name)}${e.person.venue === 'stage' ? ' 🎭' : ''}${icons}${grp}<small>⭐ ${s.ratingText ?? '?'} · ${ARCHETYPES[e.person.archetype].tagline}</small>`;
  }

  /** Refresh a person's badges (after a chat or text). */
  setStatus(id, status) {
    const e = this.npcs.find((n) => n.id === id);
    if (e) { e.status = status; this.updateTag(e); }
  }

  removeNpc(e) {
    this.scene.remove(e.group);
    e.avatar.dispose();
    e.tagEl?.remove();
    e.emoteEl?.remove();
    e.bubble?.remove();
  }

  /** A floating emoji over their head: their mood from a distance, or their body language in a chat. */
  setEmote(id, emoji) {
    const e = this.npcs.find((n) => n.id === id);
    if (e) e.emote = emoji;
  }

  initWander(e) { e.state = 'wait'; e.wait = Math.random() * 3; e.target = null; }

  pickTarget(e) {
    const wps = e.wps || this.waypoints;
    const near = e.home ? wps.filter((w) => w.distanceTo(e.home) < e.roam) : wps.filter((w) => w.distanceTo(e.pos) < e.roam);
    const list = near.length ? near : wps;
    return list[Math.floor(Math.random() * list.length)];
  }

  // ------------------------------------------------------------------ modes
  releaseMouse() { if (document.pointerLockElement) { this.releasing = true; document.exitPointerLock(); } }

  lockMouse() {
    if (this.mode !== 'play' || this.mouseFree) return;
    const cv = this.renderer.domElement;
    if (document.pointerLockElement === cv) return;
    try { cv.requestPointerLock?.()?.catch?.(() => {}); } catch { /* look still works by moving the mouse */ }
  }

  setMode(mode) {
    this.mode = mode;
    if (mode !== 'play') this.releaseMouse();
    if (mode === 'play') { this.mouseFree = false; this.lockMouse(); } // the camera follows the mouse by default; middle-click for a cursor
    this.keys.clear();
    this.nearby = null;
    if (mode !== 'chat' && this.chatId) this.exitChat();
    if (mode === 'orbit') this.setNearby(null);
  }

  enterChat(id) {
    const e = this.npcs.find((n) => n.id === id);
    if (!e) return null;
    this.chatId = id;
    this.mode = 'chat';
    this.releaseMouse();
    e.state = 'talking'; e.moving = false; e.avatar.setDance(false);
    const dir = new THREE.Vector3().subVectors(this.player.pos, e.pos).setY(0);
    if (dir.lengthSq() < 0.01) dir.set(0, 0, 1);
    dir.normalize();
    this.player.pos.copy(e.pos).addScaledVector(dir, 1.9);
    this.resolve(this.player.pos, 0.45);
    const mid = new THREE.Vector3().addVectors(e.pos, this.player.pos).multiplyScalar(0.5);
    const side = new THREE.Vector3(-dir.z, 0, dir.x);
    if (side.z < 0) side.negate();
    // Put the camera on whichever side (and distance) isn't inside a building or a tree.
    let camPos = null;
    search: for (const dist of [3.3, 2.8, 2.3, 1.9]) {
      for (const sgn of [1, -1]) {
        const p = mid.clone().addScaledVector(side, sgn * dist);
        if (!this.blocked(p.x, p.z, 0.8)) { camPos = p; if (sgn < 0) side.negate(); break search; }
      }
    }
    camPos = (camPos || mid.clone().addScaledVector(side, 3.3)).setY(1.6);
    // Face each other, but turned ~40° toward the camera so expressions are visible.
    const turn = (d) => Math.atan2(d.x * Math.cos(0.7) + side.x * Math.sin(0.7), d.z * Math.cos(0.7) + side.z * Math.sin(0.7));
    this.player.yaw = turn(dir.clone().negate());
    e.yaw = turn(dir);
    this.chatCam = { pos: camPos, look: mid.clone().setY(1.0), mid };
    this.setNearby(null);
    return { player: this.player.avatar, match: e.avatar, friend: e.friend?.avatar ?? null };
  }

  exitChat() {
    const e = this.npcs.find((n) => n.id === this.chatId);
    if (e) { e.state = 'wait'; e.wait = 4; e.emote = null; e.avatar.setPose('neutral'); e.avatar.setExpression('neutral'); }
    this.chatId = null;
    this.chatCam = null;
    if (this.mode === 'chat') this.mode = 'play';
    this.yaw = this.player.yaw + Math.PI; // camera behind the player again
  }

  // ------------------------------------------------------------------ view
  setView(v) {
    this.view = v;
    this.lockMouse();
    try { localStorage.setItem('rizz.view', v); } catch { /* ignore */ }
    this.onView(v);
  }
  toggleView() { this.setView(this.view === 'first' ? 'third' : 'first'); }

  // ------------------------------------------------------------------ input
  bindInput() {
    const typing = () => /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');
    window.addEventListener('keydown', (e) => {
      if (typing()) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (this.mode === 'play' && (k === 'e' || k === 'enter') && this.nearby) this.onInteract(this.nearby);
      if (this.mode === 'play' && k === 'v') this.toggleView();
      if (this.mode === 'play' && k === 'b') this.toggleDribble();
      if (this.mode === 'play' && k === 'f') this.shootBall();
      if (this.mode === 'play' && k === 't') this.onPhoneKey?.();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && this.mode === 'play') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    const cv = this.renderer.domElement;
    let drag = null;
    const locked = () => document.pointerLockElement === cv;
    document.addEventListener('pointerlockchange', () => {
      const now = locked();
      // Lock lost without us asking (the player pressed Esc): leave the mouse free until they click the view again.
      if (!now && this.wasLocked && !this.releasing && this.mode === 'play') this.mouseFree = true;
      this.wasLocked = now;
      this.releasing = false;
    });
    cv.addEventListener('pointerdown', (e) => {
      if (e.button === 1) return;
      drag = { x: e.clientX, y: e.clientY };
      cv.setPointerCapture(e.pointerId);
      if (this.mode === 'play' && !locked() && !this.mouseFree) this.lockMouse();
    });
    cv.addEventListener('pointermove', (e) => {
      if (this.mode !== 'play') return;
      let dx, dy;
      if (locked()) { dx = e.movementX; dy = e.movementY; }
      else if (drag) { dx = e.clientX - drag.x; dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; }
      // First person without a lock (lock blocked or not supported): plain mouse movement still turns the camera.
      else if (!this.mouseFree && e.pointerType === 'mouse') { dx = e.movementX || 0; dy = e.movementY || 0; }
      else return;
      const sx = this.settings.sensitivity;
      const sy = sx * (this.settings.invertY ? -1 : 1);
      this.yaw -= dx * 0.005 * sx;
      if (this.view === 'first') this.fpPitch = Math.max(-1.2, Math.min(1.2, this.fpPitch - dy * 0.004 * sy));
      else this.pitch = Math.max(0.12, Math.min(1.2, this.pitch + dy * 0.004 * sy));
    });
    // Middle mouse button: show or hide the cursor (to click the buttons). The camera follows the mouse otherwise.
    window.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
    window.addEventListener('auxclick', (e) => { if (e.button === 1) e.preventDefault(); });
    window.addEventListener('pointerdown', (e) => {
      if (e.button !== 1 || this.mode !== 'play') return;
      e.preventDefault();
      this.mouseFree = !this.mouseFree;
      if (this.mouseFree) this.releaseMouse(); else this.lockMouse();
    });
    const up = () => { drag = null; };
    cv.addEventListener('pointerup', up);
    cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', (e) => { if (this.mode === 'play' && this.view === 'third') this.dist = Math.max(4, Math.min(14, this.dist + e.deltaY * 0.01)); }, { passive: true });
  }

  resize() {
    const w = this.container.clientWidth || innerWidth, h = this.container.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  setNearby(info) {
    const a = this.nearby, same = (!a && !info) || (a && info && a.type === info.type && a.id === info.id);
    if (same) return;
    this.nearby = info;
    this.onNearby(info);
  }

  // ------------------------------------------------------------------ loop
  loop(now) {
    if (!this.running) return;
    const raw = (now - this.last) / 1000;
    const dt = Math.min(0.05, raw);
    this.rawDt = Math.min(1, raw); // real elapsed time, for the street clock (frame time is capped, so a slow frame rate must not slow the day)
    this.last = now;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    const P = this.player;
    // time of day eases toward its target
    if (Math.abs(this.tod - this.todTarget) > 0.0005) { this.tod += (this.todTarget - this.tod) * Math.min(1, dt * 1.5); this.applyTimeOfDay(); }

    // --- player movement
    let moving = false;
    if (this.mode === 'play') {
      const k = this.keys;
      const ix = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0);
      const iy = (k.has('w') || k.has('arrowup') ? 1 : 0) - (k.has('s') || k.has('arrowdown') ? 1 : 0);
      if (ix || iy) {
        const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        const v = fwd.multiplyScalar(iy).add(right.multiplyScalar(ix)).normalize();
        const sp = k.has('shift') ? 9 : 5;
        P.pos.addScaledVector(v, sp * dt);
        this.resolve(P.pos, 0.45);
        const want = Math.atan2(v.x, v.z);
        P.yaw += angDiff(P.yaw, want) * Math.min(1, dt * 14);
        moving = true; P.speed = sp / 5;
      }
    }
    P.moving = moving;
    if (this.halo?.visible) this.halo.position.set(P.pos.x, P.avatar.metrics.height + 0.35 + Math.sin(performance.now() / 400) * 0.03, P.pos.z);
    P.group.position.copy(P.pos);
    P.group.visible = (this.mode !== 'cinematic' || !!this.cineShowPlayer) && !(this.view === 'first' && (this.mode === 'play' || this.mode === 'paused')); // you can't see your own head
    document.body.classList.toggle('fp-look', this.mode === 'play' && !this.mouseFree); // no cursor while the mouse steers the camera
    P.avatar.group.rotation.y = P.yaw + (P.avatar.yawOff || 0);
    P.avatar.update(dt, { moving, speed: P.speed || 1 });

    this.updatePrecip(dt);
    this.updateBall(dt);
    this.updateKeepsake();
    this.updateTear();
    if (this.zone === 'club') this.club.update(performance.now() / 1000);
    if (this.zone === 'vip') this.vip.update(performance.now() / 1000);
    if (this.mode === 'play' || this.mode === 'chat') this.onTick?.(this.rawDt ?? dt); // the day clock runs in real seconds, even while you talk

    // --- crowd
    for (const e of this.npcs) this.updateNpc(e, dt);

    // --- nearby detection
    if (this.mode === 'play') {
      let best = null, bd = TALK_R;
      for (const e of this.npcs) {
        if (e.kind !== 'person' || e.zone !== this.zone) continue;
        const d = Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
        if (d < bd) { bd = d; best = { type: e.person?.venue === 'stage' && !this.performersOpen ? 'locked' : 'person', id: e.id }; }
      }
      if (this.zone === 'street') {
        const dw = Math.hypot(WARDROBE_POS.x - P.pos.x, WARDROBE_POS.z - P.pos.z);
        if (dw < WARDROBE_R && dw < bd) { best = { type: 'wardrobe', id: 'wardrobe' }; bd = dw; }
        if (this.dateTarget) {
          const dd = Math.hypot(this.dateTarget.pos.x - P.pos.x, this.dateTarget.pos.z - P.pos.z);
          if (dd < 3.6) { best = { type: 'datespot', id: 'datespot' }; bd = dd; }
        }
        if (this.keepsake.group.visible) {
          const dk = Math.hypot(KEEPSAKE_POS.x - P.pos.x, KEEPSAKE_POS.z - P.pos.z);
          if (dk < KEEPSAKE_R && dk < bd) { best = { type: 'keepsake', id: 'keepsake' }; bd = dk; }
        }
        const door = this.anchors.clubDoor;
        const dc = door ? Math.hypot(door.x - P.pos.x, door.z - P.pos.z) : 99;
        if (dc < 3.4 && dc < bd) best = { type: 'clubdoor', id: 'clubdoor' };
      } else if (this.zone === 'club') {
        const de = Math.hypot(this.club.exitPos.x - P.pos.x, this.club.exitPos.z - P.pos.z);
        if (de < 3 && de < bd) best = { type: 'clubexit', id: 'clubexit' };
      }
      this.setNearby(best);
    }

    this.updateCamera(dt);
    this.updateLabels();
  }

  updateNpc(e, dt) {
    if (e.zone !== this.zone) { e.group.visible = false; return; }
    if (e.kind === 'ansel') { e.group.visible = e.zone === this.zone; e.group.position.copy(e.pos); e.avatar.group.rotation.y = e.yaw + (e.avatar.yawOff || 0); e.avatar.update(dt, { moving: false }); return; }
    if (e.kind === 'clubextra') { // the DJ and dancers always dance
      if (e.styles) { // a new routine every so often (the stage dancers move together)
        const idx = Math.floor((performance.now() / 1000 + (e.styleOff || 0)) / 11) % e.styles.length;
        if (idx !== e.styleIdx) { e.styleIdx = idx; e.avatar.setDance(true, e.danceRate || 5, e.styles[idx]); }
      }
      e.group.visible = true; e.group.position.copy(e.pos); e.avatar.group.rotation.y = e.yaw + (e.avatar.yawOff || 0);
      e.avatar.update(dt, { moving: false });
      return;
    }
    const dx0 = e.pos.x - this.player.pos.x, dz0 = e.pos.z - this.player.pos.z;
    const near = dx0 * dx0 + dz0 * dz0 < CULL_DIST * CULL_DIST;
    e.group.visible = near;
    e.group.position.copy(e.pos);
    e.avatar.group.rotation.y = e.yaw + (e.avatar.yawOff || 0);
    if (e.kind === 'friend' || (e.kind === 'dateguest' && e.following)) { // a friend (or your date) walks and stands beside the leader
      const L = e.leader;
      e.pos.lerp(L.pos.clone().add(new THREE.Vector3(Math.cos(L.yaw) * 1.3, 0, -Math.sin(L.yaw) * 1.3)), Math.min(1, dt * 6));
      this.resolve(e.pos, 0.5);
      e.yaw = L.yaw; e.moving = L.moving; e.speed = L.speed || 1.4;
      e.group.visible = e.kind === 'friend' ? L.group.visible : true;
      if (e.group.visible) e.avatar.update(dt, { moving: e.moving, speed: e.speed / 1.8 });
      return;
    }
    if (e.state === 'talking') { e.avatar.update(dt, { moving: false }); return; }
    if (e.state === 'wait') {
      e.wait -= dt; e.moving = false;
      if (e.restPoses) { // hold a pose while standing: this is how you read their mood from a distance
        e.poseT = (e.poseT || 0) - dt;
        if (e.poseT <= 0) { e.poseT = 3 + Math.random() * 3; this.applyRest(e, e.restPoses[Math.floor(Math.random() * e.restPoses.length)]); }
      }
      if (e.wait <= 0) { e.target = this.pickTarget(e); e.state = 'walk'; e.autoEmote = ''; if (e.restPoses) { e.avatar.setDance(false); e.avatar.setPose('neutral'); } }
    } else if (e.state === 'walk') {
      const dx = e.target.x - e.pos.x, dz = e.target.z - e.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.5) { e.state = 'wait'; e.wait = (e.person?.archetype === 'runner' ? 0.3 : e.mood && e.mood !== 'open' ? 9 : 2) + Math.random() * 5; e.moving = false; e.poseT = 0; }
      else {
        const step = Math.min(d, e.speed * dt);
        const bx = e.pos.x, bz = e.pos.z;
        e.pos.x += (dx / d) * step; e.pos.z += (dz / d) * step;
        this.resolve(e.pos, 0.5);
        e.stuck = Math.hypot(e.pos.x - bx, e.pos.z - bz) < step * 0.3 ? (e.stuck || 0) + dt : 0;
        if (e.stuck > 1.2) { e.state = 'wait'; e.wait = 0.2; e.stuck = 0; }
        e.yaw += angDiff(e.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 8);
        e.moving = true;
      }
    }
    if (e.kind === 'extra') {
      e.talkIn -= dt;
      if (e.talkIn <= 0) {
        e.talkIn = 9 + Math.random() * 16;
        if (this.mode === 'play' && near && Math.hypot(dx0, dz0) < 14) this.say(e, EXTRA_LINES[Math.floor(Math.random() * EXTRA_LINES.length)]);
      }
      if (e.bubble && performance.now() > e.bubbleUntil) { e.bubble.remove(); e.bubble = null; }
    }
    if (near) e.avatar.update(dt, { moving: e.moving, speed: e.speed / 1.8 });
  }

  applyRest(e, pose) {
    e.autoEmote = e.person?.venue === 'stage' ? '🎭' : POSE_EMOTE[pose] ?? '';
    if (pose === 'dance') { e.avatar.setDance(true, 6 + Math.random() * 2, e.danceStyle || 'groove'); e.avatar.setPose('neutral'); }
    else { e.avatar.setDance(false); e.avatar.setPose(pose); }
  }

  say(e, text) {
    e.bubble?.remove();
    e.bubble = this.makeTag('tag bubble', this.escape(text));
    e.bubbleUntil = performance.now() + 4200;
  }

  updateCamera(dt) {
    const cam = this.camera, P = this.player;
    if (this.mode === 'cinematic' && this.cine) {
      const c = this.cine;
      c.t += dt;
      const t = Math.min(c.t, c.dur);
      let i = 0;
      while (i < c.keys.length - 2 && t > c.keys[i + 1].t) i++;
      const a = c.keys[i], b = c.keys[i + 1];
      let u = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
      u = u * u * (3 - 2 * u);
      const mix = (p, q) => p + (q - p) * u;
      cam.position.set(mix(a.pos[0], b.pos[0]), mix(a.pos[1], b.pos[1]), mix(a.pos[2], b.pos[2]));
      cam.fov = mix(a.fov ?? 60, b.fov ?? 60); cam.updateProjectionMatrix();
      cam.lookAt(mix(a.look[0], b.look[0]), mix(a.look[1], b.look[1]), mix(a.look[2], b.look[2]));
      this.camPos.copy(cam.position);
      c.onTick?.(t);
      if (c.t >= c.dur && !c.done) { c.done = true; c.onDone?.(); }
      return;
    }
    const fovWant = this.view === 'first' && this.mode !== 'chat' && this.mode !== 'orbit' ? 72 : 55;
    if (Math.abs(cam.fov - fovWant) > 0.05) { cam.fov += (fovWant - cam.fov) * Math.min(1, dt * 10); cam.updateProjectionMatrix(); }
    // In a chat the dialogue panel covers the lower half of the screen, so shift the picture up.
    const offWant = this.mode === 'chat' ? 0.2 : 0;
    this.vOff = (this.vOff || 0) + (offWant - (this.vOff || 0)) * Math.min(1, dt * 6);
    const cw = this.container.clientWidth, ch = this.container.clientHeight;
    if (this.vOff > 0.002) cam.setViewOffset(cw, ch, 0, ch * this.vOff, cw, ch);
    else if (cam.view) cam.clearViewOffset();
    let wantPos, wantLook, k;
    if (this.mode === 'chat' && this.chatCam) {
      wantPos = this.chatCam.pos; wantLook = this.chatCam.look; k = 1 - Math.pow(0.002, dt);
    } else if (this.mode === 'orbit') {
      this.orbitT += dt * 0.1;
      const c = new THREE.Vector3(0, 1.6, 6);
      wantPos = new THREE.Vector3(c.x + Math.sin(this.orbitT) * 26, 9, c.z + Math.cos(this.orbitT) * 26);
      wantLook = c; k = 1 - Math.pow(0.01, dt);
    } else if (this.view === 'first') {
      // Eye-level camera at the avatar's head, with a small walking bob.
      const bob = P.moving ? Math.abs(Math.sin(P.avatar.phase)) * 0.04 : 0;
      const cp = Math.cos(this.fpPitch);
      const dir = new THREE.Vector3(-Math.sin(this.yaw) * cp, Math.sin(this.fpPitch), -Math.cos(this.yaw) * cp);
      this.camPos.set(P.pos.x - Math.sin(this.yaw) * 0.12, P.avatar.metrics.headY + 0.04 + bob, P.pos.z - Math.cos(this.yaw) * 0.12);
      this.camLook.copy(this.camPos).add(dir);
      cam.position.copy(this.camPos);
      cam.lookAt(this.camLook);
      return;
    } else {
      const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
      wantPos = new THREE.Vector3(P.pos.x + Math.sin(this.yaw) * cp * this.dist, P.pos.y + 1.4 + sp * this.dist, P.pos.z + Math.cos(this.yaw) * cp * this.dist);
      wantPos.y = Math.max(0.6, wantPos.y);
      wantLook = new THREE.Vector3(P.pos.x, 1.4, P.pos.z);
      k = 1 - Math.pow(0.0005, dt);
    }
    this.camPos.lerp(wantPos, k);
    this.camLook.lerp(wantLook, k);
    cam.position.copy(this.camPos);
    cam.lookAt(this.camLook);
  }

  updateLabels() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    const v = new THREE.Vector3();
    const place = (el, pos, y, maxDist) => {
      if (!el) return;
      v.set(pos.x, y, pos.z);
      const d = v.distanceTo(this.camera.position);
      v.project(this.camera);
      const vis = v.z < 1 && v.z > -1 && d < maxDist && this.mode !== 'paused';
      el.style.display = vis ? '' : 'none';
      if (vis) el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -100%)`;
    };
    const showTags = this.mode === 'play' || this.mode === 'chat';
    const showMine = showTags && !(this.view === 'first' && this.mode === 'play');
    place(showMine ? this.player.tag : null, this.player.pos, this.player.avatar.metrics.height + 0.45, 18);
    if (!showMine) this.player.tag.style.display = 'none';
    if (this.guide) { const g = this.guide; g.beam.position.set(g.entity.pos.x, 15, g.entity.pos.z); g.beam.material.opacity = 0.22 + Math.sin(performance.now() / 280) * 0.08; place(g.tagEl, g.entity.pos, 3.3, 200); }
    if (this.dateTarget) { place(this.dateTarget.tagEl, this.dateTarget.pos, 4.2, 400); this.dateTarget.beam.material.opacity = 0.2 + Math.sin(performance.now() / 300) * 0.08; }
    for (const e of this.npcs) {
      if (e.zone !== this.zone) { if (e.tagEl) e.tagEl.style.display = 'none'; if (e.emoteEl) e.emoteEl.style.display = 'none'; if (e.bubble) e.bubble.style.display = 'none'; continue; }
      if (e.tagEl) {
        place(showTags ? e.tagEl : null, e.pos, e.avatar.metrics.height + 0.45, 32);
        if (!showTags) e.tagEl.style.display = 'none';
      }
      if (e.kind === 'person') { // floating emote: their mood from a distance, or their tell during a chat
        const em = e.emote ?? e.autoEmote ?? '';
        if (em && showTags) {
          if (!e.emoteEl) e.emoteEl = this.makeTag('emote', '');
          if (e.emoteEl.dataset.e !== em) { e.emoteEl.textContent = em; e.emoteEl.dataset.e = em; }
          place(e.emoteEl, e.pos, e.avatar.metrics.height + (this.mode === 'chat' ? 1.0 : 1.1), e.emote ? 40 : 16);
        } else if (e.emoteEl) e.emoteEl.style.display = 'none';
      }
      if (e.bubble) place(e.bubble, e.pos, e.avatar.metrics.height + 0.95, 16);
    }
  }
}
