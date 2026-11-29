// Builds a blocky 3D character from avatar data (player AND match personalities use this).
// +Z is the front of the character. Feet sit at y = 0.
import * as THREE from 'three';
import { item, byId } from './items.js';
import { box, cyl, gemGeo, mat, shade } from '../world/prims.js';
import { drawFace, EXPRESSIONS } from './face.js';

const HEAD = 0.6, LEG = 0.55, TORSO = 0.65;
const HC = HEAD / 2; // half head
const FACE_PX = 256;

// Body-language poses. Arms are [x (forward), z (inward/outward)] rotations at the shoulder; head is [pitch, yaw];
// lean tilts the body (+ forward), step shifts it back/forward, yaw turns the whole body away.
export const POSES = {
  neutral: { aL: [0, 0.05], aR: [0, -0.05], head: [0, 0], lean: 0, step: 0, yaw: 0 },
  open: { aL: [0, 0.55], aR: [0, -0.55], head: [-0.05, 0.15], lean: 0.2, step: 0.25, yaw: 0 },     // relaxed, leaning in
  crossed: { aL: [-1.2, 0.95], aR: [-1.25, -0.95], head: [0.1, 0], lean: -0.14, step: -0.12, yaw: 0 },
  turned: { aL: [0, 0.05], aR: [0, -0.05], head: [0, 0.7], lean: -0.05, step: 0, yaw: 1.2 },   // body angled away
  phone: { aL: [0, 0.05], aR: [-1.45, -0.2], head: [0.65, 0], lean: 0.08, step: 0, yaw: 0.4 }, // checking a phone
  touch: { aL: [0, 0.05], aR: [-2.5, -0.4], head: [0, 0.18], lean: 0.05, step: 0.05, yaw: 0 },  // hand to hair or neck
  smirk: { aL: [0, 0.05], aR: [0, -0.05], head: [0, -0.15], lean: 0.04, step: 0, yaw: 0 },
  back: { aL: [0, 0.3], aR: [0, -0.3], head: [0, 0], lean: -0.3, step: -0.6, yaw: 0 },          // steps back
  down: { aL: [0, 0.1], aR: [0, -0.1], head: [0.62, 0], lean: 0.12, step: 0, yaw: 0 },            // head hung low (the flashback easter egg)
};

export class Avatar {
  constructor(data) {
    this.group = new THREE.Group();
    this.expr = 'neutral';
    this.exprTimer = 0;
    this.blink = false;
    this.blinkTimer = 2 + Math.random() * 3;
    this.phase = Math.random() * 10;
    this.t = Math.random() * 10;
    this.idleBounce = true;
    this.faceTex = null;
    this.pose = 'neutral';
    this.yawOff = 0;
    this.dancing = false;
    this.danceRate = 7;
    this.rebuild(data);
  }

  dispose() {
    this.faceTex?.dispose();
  }

  rebuild(data) {
    this.data = data;
    this.dispose();
    this.group.clear();
    this.sparkles = [];
    const P = data.pick, C = data.colors;
    const I = (id) => (id ? item(id) : null);
    const col = (key, it) => C[key] || it?.color || '#888888';

    const hs = I(P.height)?.scale ?? 1;
    const bs = I(P.build)?.scale ?? 1;
    const skin = C.skin;
    const top = I(P.top), bottom = I(P.bottom), shoes = I(P.shoes);
    const topC = col('top', top), botC = col('bottom', bottom), shoeC = col('shoes', shoes);
    const topStyle = top.style, botStyle = bottom.style;

    const legLen = LEG * hs, torLen = TORSO * hs;
    const tw = 0.6 * bs, td = 0.34 * (1 + (bs - 1) * 0.7);
    const aw = 0.2 * (1 + (bs - 1) * 0.6), armLen = torLen * 0.92;
    const headY = legLen + torLen + HC;
    this.metrics = { headY, height: headY + HC, legLen, torLen };

    const body = new THREE.Group();
    this.body = body;
    this.group.add(body);

    // ---- Torso (stacked colour bands) ----
    const torso = new THREE.Group();
    torso.position.y = legLen + torLen / 2;
    body.add(torso);
    this.torso = torso;
    const waistH = torLen * 0.22;
    const bands = topStyle === 'crop'
      ? [[torLen * 0.5, topC], [torLen * 0.28, skin], [waistH, botC]]
      : [[torLen - waistH, topC], [waistH, botC]];
    let y = torLen / 2;
    for (const [h, c] of bands) { box(torso, tw, h, td, c, 0, y - h / 2, 0); y -= h; }
    topDetails(torso, topStyle, topC, tw, td, torLen);

    // ---- Arms ----
    const sleeve = { tee: 0.42, polo: 0.42, crop: 0.4, jersey: 0, hoodie: 0.88, buttonup: 0.88, blazer: 0.88 }[topStyle] ?? 0.4;
    this.arms = [];
    for (const side of [-1, 1]) { // -1 = left (screen right when facing camera), 1 = right
      const arm = new THREE.Group();
      arm.position.set(side * (tw / 2 + aw / 2), legLen + torLen - 0.04, 0);
      arm.rotation.z = -side * 0.05;
      limb(arm, aw, aw * 1.05, armLen, sleeve, topC, skin);
      body.add(arm);
      this.arms.push(arm);
    }
    this.armL = this.arms[0]; // x = -
    this.armR = this.arms[1]; // x = +
    this.armLen = armLen;

    // ---- Legs ----
    const cover = { shorts: 0.45, jeans: 1, cargo: 1, skirt: 0, pleated: 1 }[botStyle] ?? 1;
    const lw = tw / 2 - 0.015 + (botStyle === 'pleated' ? 0.02 : 0), ld = td * 0.85;
    this.legs = [];
    for (const side of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(side * (tw / 4), legLen, 0);
      limb(leg, lw, ld, legLen, cover, botC, skin);
      if (botStyle === 'cargo') box(leg, 0.05, 0.16, 0.14, shade(botC, -0.15), side * (lw / 2 + 0.02), -legLen * 0.35, 0);
      addShoe(leg, shoes.style, shoeC, lw, ld, legLen, skin);
      body.add(leg);
      this.legs.push(leg);
    }
    if (botStyle === 'skirt') { // flared skirt over the hips
      box(body, tw + 0.14, legLen * 0.36, td + 0.14, botC, 0, legLen - legLen * 0.14, 0);
      box(body, tw + 0.2, 0.05, td + 0.2, shade(botC, -0.15), 0, legLen - legLen * 0.32, 0);
    }
    if (botStyle === 'pleated') box(torso, tw + 0.02, 0.05, td + 0.02, shade(botC, -0.3), 0, -torLen / 2 + waistH, 0); // belt

    // ---- Head ----
    const head = new THREE.Group();
    head.position.y = headY;
    body.add(head);
    this.head = head;
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = this.faceCanvas.height = FACE_PX;
    this.faceCtx = this.faceCanvas.getContext('2d');
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    const skinMat = mat(skin);
    const faceMat = new THREE.MeshLambertMaterial({ map: this.faceTex });
    const headMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat]);
    headMesh.scale.set(HEAD, HEAD, HEAD);
    head.add(headMesh);
    box(head, 0.07, 0.14, 0.1, skin, -(HC + 0.03), 0, 0); // ears
    box(head, 0.07, 0.14, 0.1, skin, HC + 0.03, 0, 0);
    box(head, 0.07, 0.09, 0.07, shade(skin, -0.08), 0, -0.04, HC + 0.03); // nose

    const hairItem = I(P.hair);
    const hairC = col('hair', hairItem);
    addHair(head, hairItem?.style || 'bald', hairC);
    this.browColor = hairItem?.style === 'bald' ? '#3a2a20' : shade(hairC, -0.1);

    const glasses = I(P.glasses);
    if (glasses) addGlasses(head, glasses.style, col('glasses', glasses));

    // ---- Accessories ----
    this.holding = false;
    for (const id of data.accessories) {
      const it = byId[id];
      if (it) this.addAccessory(it, C['acc_' + id] || it.color, { head, torso, tw, td, torLen, armLen, aw });
    }

    this.armBaseR = this.holding ? -0.95 : 0;
    this.armR.rotation.x = this.armBaseR;
    this.phone = box(this.armR, 0.11, 0.2, 0.03, '#1d1d22', 0, -armLen + 0.04, 0.09);
    this.setPose(this.pose || 'neutral');
    this.redrawFace();
    this.update(0); // lay out sparkles etc. so a freshly built avatar (thumbnails) looks right
  }

  addAccessory(it, color, d) {
    const { head, torso, tw, td, torLen, armLen, aw } = d;
    switch (it.style) {
      case 'cap':
        box(head, 0.66, 0.18, 0.66, color, 0, 0.36, 0);
        box(head, 0.5, 0.04, 0.3, shade(color, -0.12), 0, 0.29, 0.42);
        break;
      case 'bucket':
        box(head, 0.66, 0.2, 0.66, color, 0, 0.38, 0);
        box(head, 0.98, 0.04, 0.98, shade(color, -0.08), 0, 0.29, 0);
        break;
      case 'beanie':
        box(head, 0.66, 0.24, 0.66, color, 0, 0.38, 0);
        box(head, 0.7, 0.09, 0.7, shade(color, -0.15), 0, 0.28, 0);
        box(head, 0.13, 0.13, 0.13, shade(color, 0.3), 0, 0.56, 0);
        break;
      case 'headphones':
        box(head, 0.7, 0.05, 0.08, color, 0, 0.36, 0);
        for (const s of [-1, 1]) {
          box(head, 0.05, 0.2, 0.08, color, s * 0.35, 0.26, 0);
          box(head, 0.13, 0.28, 0.26, color, s * 0.39, 0.06, 0);
          box(head, 0.04, 0.22, 0.2, shade(color, 0.35), s * 0.33, 0.06, 0);
        }
        break;
      case 'earrings':
        for (const s of [-1, 1]) {
          box(head, 0.05, 0.05, 0.05, color, s * (HC + 0.06), -0.11, 0);
          box(head, 0.045, 0.1, 0.045, color, s * (HC + 0.06), -0.19, 0);
        }
        break;
      case 'chain': {
        const y = torLen / 2 - 0.1;
        box(torso, tw * 0.5, 0.025, 0.025, color, 0, y, td / 2 + 0.02);
        for (const s of [-1, 1]) {
          const link = box(torso, 0.035, 0.2, 0.025, color, s * tw * 0.2, y - 0.07, td / 2 + 0.02);
          link.rotation.z = s * -0.55;
        }
        box(torso, 0.09, 0.09, 0.03, color, 0, y - 0.17, td / 2 + 0.03);
        box(torso, tw * 0.5, 0.025, 0.025, color, 0, y + 0.02, -td / 2 - 0.01);
        break;
      }
      case 'tote': {
        box(this.armL, 0.32, 0.36, 0.12, color, -(aw / 2 + 0.08), -armLen * 0.78, 0);
        box(this.armL, 0.05, 0.22, 0.04, shade(color, -0.25), -(aw / 2 + 0.01), -armLen * 0.58, 0);
        box(this.armL, 0.34, 0.05, 0.14, shade(color, -0.12), -(aw / 2 + 0.08), -armLen * 0.78 + 0.16, 0);
        break;
      }
      case 'backpack':
        box(torso, tw * 0.82, torLen * 0.82, 0.22, color, 0, -0.02, -(td / 2 + 0.12));
        box(torso, tw * 0.6, torLen * 0.32, 0.08, shade(color, -0.15), 0, -torLen * 0.18, -(td / 2 + 0.27));
        for (const s of [-1, 1]) box(torso, 0.07, torLen * 0.85, 0.025, shade(color, -0.3), s * tw * 0.28, 0, td / 2 + 0.015);
        break;
      case 'boba':
      case 'kopi':
      case 'kopiking':
        this.holding = true; // arm is raised in rebuild(); the cup is added below
        break;
      case 'sparkle':
        for (let i = 0; i < 16; i++) {
          const s = new THREE.Mesh(gemGeo, mat(i % 3 ? color : '#ffffff', { emissive: color, emissiveIntensity: 0.9 }));
          s.userData = { a: (i / 16) * Math.PI * 2, r: 0.55 + (i % 4) * 0.12, y: 0.2 + ((i * 37) % 17) / 17 * 1.7, sp: 0.6 + (i % 5) * 0.15, ph: i };
          this.group.add(s);
          this.sparkles.push(s);
        }
        break;
      case 'yapper': {
        const c = document.createElement('canvas');
        c.width = 160; c.height = 90;
        const g = c.getContext('2d');
        g.fillStyle = color; g.fillRect(0, 0, 160, 90);
        g.fillStyle = '#fff6d6'; g.fillRect(6, 6, 148, 78);
        g.fillStyle = '#2b2024'; g.textAlign = 'center';
        g.font = 'bold 20px sans-serif'; g.fillText('CERTIFIED', 80, 34);
        g.font = 'bold 30px sans-serif'; g.fillText('YAPPER', 80, 68);
        const tex = new THREE.CanvasTexture(c);
        tex.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.15), new THREE.MeshBasicMaterial({ map: tex }));
        m.position.set(tw * 0.2, torLen * 0.12, td / 2 + 0.02);
        torso.add(m);
        break;
      }
      default:
    }
    if (it.slot === 'hand') this.addHandItem(it, color, armLen);
  }

  /** Show or hide the ball in your hand (hidden while it is bouncing or in the air). */
  setHeldBall(v) { if (this.heldBall) this.heldBall.visible = v; }

  addHandItem(it, color, armLen) {
    this.heldBall = null;
    const hand = new THREE.Group();
    hand.position.set(0, -armLen + 0.02, 0.09);
    this.armR.add(hand);
    if (it.style === 'basketball') {
      const ball = new THREE.Group();
      ball.position.set(0.02, 0.1, 0.07);
      ball.add(new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), mat(color)));
      for (const r of [0, Math.PI / 2]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.131, 0.007, 6, 24), mat('#2b1b12')); ring.rotation.y = r; ball.add(ring); }
      const eq = new THREE.Mesh(new THREE.TorusGeometry(0.131, 0.007, 6, 24), mat('#2b1b12')); eq.rotation.x = Math.PI / 2; ball.add(eq);
      hand.add(ball);
      this.heldBall = ball;
    } else if (it.style === 'boba') {
      cyl(hand, 0.075, 0.22, color, 0, 0.1, 0, { transparent: true, opacity: 0.85 });
      cyl(hand, 0.08, 0.03, '#ffffff', 0, 0.22, 0);
      box(hand, 0.025, 0.22, 0.025, '#ff4d6d', 0.02, 0.33, 0);
      for (let i = 0; i < 5; i++) box(hand, 0.035, 0.035, 0.035, '#2b1b12', -0.03 + (i % 3) * 0.03, 0.0 + (i > 2 ? 0.035 : 0), (i % 2) * 0.03 - 0.015);
    } else {
      const gold = it.style === 'kopiking';
      cyl(hand, 0.1, 0.02, shade(color, -0.1), 0, -0.005, 0); // saucer
      cyl(hand, 0.065, 0.12, color, 0, 0.065, 0);
      cyl(hand, 0.055, 0.01, '#5a3a22', 0, 0.12, 0); // kopi
      box(hand, 0.03, 0.07, 0.025, color, 0.085, 0.07, 0); // handle
      if (gold) {
        for (let i = -1; i <= 1; i++) box(hand, 0.035, 0.05 + (i === 0 ? 0.04 : 0), 0.035, '#ffd54a', i * 0.045, 0.18 + (i === 0 ? 0.02 : 0), 0);
        box(hand, 0.15, 0.03, 0.04, '#ffd54a', 0, 0.152, 0);
      }
    }
  }

  // ---- Expressions ----
  setExpression(name, hold = 1.8) {
    if (!EXPRESSIONS.includes(name)) name = 'neutral';
    this.expr = name;
    this.exprTimer = name === 'neutral' ? 0 : hold;
    this.redrawFace();
  }

  redrawFace() {
    const d = this.data;
    drawFace(this.faceCtx, {
      size: FACE_PX,
      skin: d.colors.skin,
      eyes: item(d.pick.eyes)?.style || 'dot',
      brows: item(d.pick.brows)?.style || 'straight',
      mouth: item(d.pick.mouth)?.style || 'smile',
      extras: d.extras,
      browColor: this.browColor,
      expr: this.expr,
      blink: this.blink && this.expr === 'neutral',
    });
    this.faceTex.needsUpdate = true;
  }

  /** Dance to the beat (used in the club). Pass false to stop. */
  setDance(on, rate = 7, style = 'groove') { this.dancing = on; this.danceRate = rate; this.danceStyle = style; if (on) this.phase = Math.random() * 6; else if (this.head) this.head.rotation.z = 0; }

  /** Render as a flat dark silhouette (for dramatic reveals) and back again. */
  setSilhouette(on) {
    if (!Avatar._sil) Avatar._sil = new THREE.MeshBasicMaterial({ color: '#0a0716' });
    this.group.traverse((o) => {
      if (!o.isMesh) return;
      if (on) { if (!o.userData._m) { o.userData._m = o.material; o.material = Avatar._sil; } }
      else if (o.userData._m) { o.material = o.userData._m; delete o.userData._m; }
    });
  }

  setPose(name) {
    this.pose = POSES[name] ? name : 'neutral';
    if (this.phone) this.phone.visible = this.pose === 'phone';
  }

  // ---- Animation ----
  update(dt, { moving = false, speed = 1 } = {}) {
    this.t += dt;
    if (this.exprTimer > 0 && Number.isFinite(this.exprTimer)) {
      this.exprTimer -= dt;
      if (this.exprTimer <= 0) this.setExpression('neutral');
    }
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blink = !this.blink;
      this.blinkTimer = this.blink ? 0.12 : 2 + Math.random() * 3.5;
      if (this.expr === 'neutral') this.redrawFace();
    }

    if (this.dancing) { // each style is a different routine: groove, wave, spin, pole, salsa, aerial, strut
      const b = this.t * this.danceRate + this.phase;
      const k2 = Math.min(1, dt * 12);
      const S = Math.sin, style = this.danceStyle || 'groove';
      const arms = (lx, lz, rx, rz) => { this.armL.rotation.x = lx; this.armL.rotation.z = lz; this.armR.rotation.x = this.holding ? this.armBaseR : rx; this.armR.rotation.z = rz; };
      this.body.rotation.x += (0.05 - this.body.rotation.x) * k2;
      if (style === 'wave') { // a body wave: arms ripple overhead, the torso rolls
        this.body.position.y = Math.abs(S(b / 2)) * 0.09;
        this.body.rotation.x = S(b) * 0.22; this.body.rotation.z = S(b / 2) * 0.12;
        arms(-2.4 + S(b) * 0.7, 0.35 + S(b - 0.8) * 0.25, -2.4 + S(b - 1.6) * 0.7, -0.35 - S(b - 2.4) * 0.25);
        this.legs[0].rotation.x = S(b / 2) * 0.25; this.legs[1].rotation.x = -S(b / 2) * 0.25;
        this.head.rotation.y = S(b / 2) * 0.35; this.yawOff = S(b / 4) * 0.5;
      } else if (style === 'spin') { // a twirl with the arms up like a ballerina
        this.body.position.y = Math.abs(S(b)) * 0.06;
        this.body.rotation.z = S(b) * 0.05;
        arms(-2.6, 0.15, -2.6, -0.15);
        this.legs[0].rotation.x = S(b) * 0.3; this.legs[1].rotation.x = -S(b) * 0.3;
        this.head.rotation.y = 0; this.yawOff = (this.t * this.danceRate * 0.45 + this.phase) % (Math.PI * 2);
      } else if (style === 'pole') { // swinging around a pole: one hand high, a big lean and a kick
        this.body.position.y = 0.04 + Math.abs(S(b / 2)) * 0.1;
        this.body.rotation.z = S(b / 2) * 0.32; this.body.rotation.x = 0.1 + S(b / 4) * 0.15;
        arms(-2.9, 0.25, -0.5 + S(b) * 0.4, -0.6);
        this.legs[0].rotation.x = S(b / 2) * 0.9; this.legs[1].rotation.x = 0.2 - S(b / 2) * 0.3;
        this.head.rotation.y = S(b / 4) * 0.4; this.yawOff = S(b / 4) * 1.1;
      } else if (style === 'salsa') { // quick footwork and swivelling hips
        this.body.position.y = Math.abs(S(b * 2)) * 0.05;
        this.body.rotation.z = S(b * 2) * 0.2;
        arms(-0.8 + S(b) * 0.5, 0.9, -0.8 + S(b + Math.PI) * 0.5, -0.9);
        this.legs[0].rotation.x = S(b * 2) * 0.55; this.legs[1].rotation.x = -S(b * 2) * 0.55;
        this.head.rotation.y = S(b) * 0.4; this.yawOff = S(b / 2) * 0.6;
      } else if (style === 'aerial') { // arms in a V, a slow floating sway
        this.body.position.y = 0.05 + S(b / 3) * 0.05;
        this.body.rotation.z = S(b / 3) * 0.2; this.body.rotation.x = -0.1;
        arms(-2.9 + S(b / 3) * 0.2, 0.7, -2.9 - S(b / 3) * 0.2, -0.7);
        this.legs[0].rotation.x = -0.5 + S(b / 3) * 0.3; this.legs[1].rotation.x = 0.4 - S(b / 3) * 0.3;
        this.head.rotation.y = S(b / 6) * 0.3; this.yawOff = S(b / 6) * 0.4;
      } else if (style === 'strut') { // a catwalk strut: hand on hip, head tilts, hips swing
        this.body.position.y = Math.abs(S(b / 2)) * 0.07;
        this.body.rotation.z = S(b / 2) * 0.12;
        arms(-0.3 + S(b / 2) * 0.35, 0.15, -0.2, -1.1);
        this.legs[0].rotation.x = S(b / 2) * 0.5; this.legs[1].rotation.x = -S(b / 2) * 0.5;
        this.head.rotation.y = S(b / 4) * 0.5; this.head.rotation.z = S(b / 4) * 0.15; this.yawOff = S(b / 4) * 0.7;
      } else { // groove: arms up, hips swaying, bouncing on the beat
        const bounce = Math.abs(S(b));
        this.body.position.y = bounce * 0.12;
        this.body.rotation.z = S(b / 2) * 0.1;
        arms(-1.7 + S(b) * 0.6, 0.5 + S(b / 2) * 0.3, -1.7 + S(b + Math.PI) * 0.6, -0.5 - S(b / 2) * 0.3);
        this.legs[0].rotation.x = S(b) * 0.4; this.legs[1].rotation.x = -S(b) * 0.4;
        this.head.rotation.y = S(b / 2) * 0.3; this.yawOff = S(b / 4) * 0.35;
      }
      this.updateSparkles(dt);
      return;
    }
    this.body.rotation.z *= 0.8;
    const baseR = this.armBaseR || 0;
    const pz = POSES[moving ? 'neutral' : this.pose] || POSES.neutral;
    const k = Math.min(1, dt * 7);
    this.head.rotation.x += (pz.head[0] - this.head.rotation.x) * k;
    this.head.rotation.y += (pz.head[1] - this.head.rotation.y) * k;
    this.body.rotation.x += (pz.lean - this.body.rotation.x) * k;
    this.body.position.z += (pz.step - this.body.position.z) * k;
    this.yawOff += (pz.yaw - this.yawOff) * k;
    if (moving) {
      this.phase += dt * 9 * speed;
      const s = Math.sin(this.phase);
      this.legs[0].rotation.x = s * 0.7;
      this.legs[1].rotation.x = -s * 0.7;
      this.armL.rotation.x = -s * 0.6;
      this.armR.rotation.x = baseR + (this.holding ? s * 0.08 : s * 0.6);
      this.armL.rotation.z += (0.05 - this.armL.rotation.z) * k * 1.5;
      this.armR.rotation.z += (-0.05 - this.armR.rotation.z) * k * 1.5;
      this.body.position.y = Math.abs(s) * 0.05;
      this.body.scale.y = 1;
    } else {
      for (const l of this.legs) l.rotation.x *= 0.8;
      const posed = this.pose !== 'neutral';
      const tL = posed ? pz.aL : [0, 0.05], tR = posed ? pz.aR : [baseR, -0.05];
      this.armL.rotation.x += (tL[0] - this.armL.rotation.x) * k * 1.5;
      this.armL.rotation.z += (tL[1] - this.armL.rotation.z) * k * 1.5;
      this.armR.rotation.x += (tR[0] - this.armR.rotation.x) * k * 1.5;
      this.armR.rotation.z += (tR[1] - this.armR.rotation.z) * k * 1.5;
      if (this.idleBounce) {
        const b = Math.abs(Math.sin(this.t * 3.2));
        this.body.position.y = b * 0.07;
        this.body.scale.y = 1 + (1 - b) * 0.012 - 0.006;
      } else { this.body.position.y = 0; this.body.scale.y = 1; }
    }

    this.updateSparkles(dt);
  }

  updateSparkles(dt) {
    for (const s of this.sparkles) {
      const u = s.userData;
      u.a += dt * u.sp;
      s.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(this.t * 2 + u.ph) * 0.08, Math.sin(u.a) * u.r);
      const k = 0.03 + 0.03 * (0.5 + 0.5 * Math.sin(this.t * 5 + u.ph));
      s.scale.set(k, k * 1.4, k);
      s.rotation.y += dt * 2;
    }
  }
}

// ---------------------------------------------------------------- pieces

function limb(g, w, d, len, cover, coverColor, skin) {
  const ch = len * cover;
  if (cover > 0) box(g, w + 0.02, ch, d + 0.02, coverColor, 0, -ch / 2, 0);
  if (cover < 1) box(g, w, len - ch, d, skin, 0, -ch - (len - ch) / 2, 0);
}

function addShoe(leg, style, c, lw, ld, legLen, skin) {
  const base = -legLen;
  switch (style) {
    case 'slides':
      box(leg, lw + 0.02, 0.04, ld + 0.14, c, 0, base + 0.02, 0.06);
      box(leg, lw + 0.03, 0.04, 0.1, c, 0, base + 0.07, 0.1);
      break;
    case 'boots':
      box(leg, lw + 0.04, 0.3, ld + 0.05, c, 0, base + 0.15, 0.01);
      box(leg, lw + 0.04, 0.12, 0.1, shade(c, -0.15), 0, base + 0.06, ld / 2 + 0.05);
      box(leg, lw + 0.05, 0.03, ld + 0.18, shade(c, -0.4), 0, base + 0.015, 0.05);
      break;
    case 'loafers':
      box(leg, lw + 0.03, 0.11, ld + 0.14, c, 0, base + 0.055, 0.06);
      box(leg, 0.06, 0.025, 0.04, '#d9b24c', 0, base + 0.115, 0.14);
      break;
    default: // sneakers
      box(leg, lw + 0.03, 0.13, ld + 0.14, c, 0, base + 0.08, 0.06);
      box(leg, lw + 0.04, 0.045, ld + 0.15, '#f2f2f2', 0, base + 0.022, 0.06);
  }
}

function topDetails(torso, style, c, tw, td, torLen) {
  const top = torLen / 2;
  const z = td / 2 + 0.012;
  switch (style) {
    case 'hoodie':
      box(torso, tw * 0.72, 0.2, 0.2, shade(c, -0.08), 0, top + 0.03, -td / 2 - 0.06);
      box(torso, tw * 0.62, 0.16, 0.02, shade(c, -0.12), 0, -0.1, z);
      for (const s of [-1, 1]) box(torso, 0.02, 0.18, 0.02, '#f4f4f4', s * 0.07, top - 0.12, z);
      break;
    case 'polo':
      box(torso, tw * 0.55, 0.06, td + 0.03, shade(c, 0.18), 0, top - 0.02, 0);
      box(torso, 0.05, 0.2, 0.02, shade(c, -0.2), 0, top - 0.13, z);
      box(torso, 0.04, 0.04, 0.02, '#f4f4f4', 0, top - 0.1, z + 0.005);
      box(torso, 0.04, 0.04, 0.02, '#f4f4f4', 0, top - 0.18, z + 0.005);
      break;
    case 'buttonup':
      box(torso, tw * 0.6, 0.07, td + 0.03, shade(c, -0.06), 0, top - 0.02, 0);
      box(torso, 0.05, torLen * 0.75, 0.02, shade(c, -0.12), 0, -0.04, z);
      for (let i = 0; i < 3; i++) box(torso, 0.035, 0.035, 0.02, '#9aa0a6', 0, top - 0.14 - i * 0.14, z + 0.01);
      break;
    case 'blazer': {
      box(torso, tw * 0.26, torLen * 0.74, 0.02, '#f4f4f4', 0, -0.03, z);
      for (const s of [-1, 1]) {
        const lapel = box(torso, 0.1, torLen * 0.55, 0.03, shade(c, -0.25), s * tw * 0.2, top - torLen * 0.3, z + 0.01);
        lapel.rotation.z = s * 0.28;
      }
      box(torso, 0.05, 0.05, 0.03, '#d4af37', 0, -0.12, z + 0.02);
      break;
    }
    case 'jersey':
      box(torso, tw + 0.02, 0.07, td + 0.02, '#ffffff', 0, 0.06, 0);
      box(torso, tw + 0.02, 0.04, td + 0.02, '#ffffff', 0, -0.03, 0);
      box(torso, 0.16, 0.2, 0.02, '#ffffff', 0, 0.0, -td / 2 - 0.012);
      break;
    default:
  }
}

function addHair(head, style, c) {
  const hb = (w, h, d, x, y, z, col = c) => box(head, w, h, d, col, x, y, z);
  const shell = (topH, backH, sideH, fringeH = 0) => {
    hb(0.64, topH, 0.64, 0, HC + topH / 2 - 0.02, 0);
    hb(0.64, backH, 0.08, 0, HC - backH / 2, -HC - 0.02);
    for (const s of [-1, 1]) hb(0.07, sideH, 0.5, s * (HC + 0.02), HC - sideH / 2, -0.04);
    if (fringeH) hb(0.62, fringeH, 0.07, 0, HC - fringeH / 2, HC + 0.02);
  };
  switch (style) {
    case 'bald': break;
    case 'buzz':
      hb(0.62, 0.06, 0.62, 0, HC + 0.01, 0);
      hb(0.62, 0.2, 0.04, 0, HC - 0.1, -HC - 0.01);
      for (const s of [-1, 1]) hb(0.04, 0.16, 0.5, s * (HC + 0.005), HC - 0.08, -0.04);
      break;
    case 'twoblock':
      shell(0.16, 0.26, 0.2);
      hb(0.3, 0.15, 0.08, -0.15, 0.24, HC + 0.02);
      hb(0.3, 0.1, 0.08, 0.15, 0.26, HC + 0.02);
      break;
    case 'sidepart':
      shell(0.15, 0.3, 0.22);
      hb(0.4, 0.13, 0.08, -0.1, 0.24, HC + 0.02);
      hb(0.1, 0.2, 0.56, -0.33, 0.2, 0);
      hb(0.02, 0.14, 0.64, 0.12, HC + 0.12, 0, shade(c, -0.35)); // part line
      break;
    case 'curtain':
      shell(0.15, 0.36, 0.3);
      for (const s of [-1, 1]) hb(0.22, 0.28, 0.08, s * 0.2, 0.16, HC + 0.02);
      break;
    case 'bob':
      shell(0.15, 0.2, 0.2, 0.12);
      hb(0.7, 0.55, 0.12, 0, 0.03, -HC + 0.02);
      for (const s of [-1, 1]) hb(0.09, 0.5, 0.58, s * (HC + 0.03), 0.04, -0.02);
      break;
    case 'long':
      shell(0.15, 0.2, 0.2, 0.1);
      hb(0.7, 0.9, 0.1, 0, -0.17, -HC - 0.02);
      for (const s of [-1, 1]) hb(0.09, 0.78, 0.32, s * (HC + 0.03), -0.1, -0.1);
      break;
    case 'ponytail':
      shell(0.15, 0.3, 0.2, 0.08);
      hb(0.17, 0.05, 0.17, 0, 0.17, -0.38, '#e55a7c');
      hb(0.14, 0.5, 0.14, 0, -0.1, -0.4);
      hb(0.12, 0.1, 0.12, 0, -0.38, -0.4);
      break;
    case 'buns':
      shell(0.12, 0.28, 0.2, 0.08);
      for (const s of [-1, 1]) hb(0.24, 0.24, 0.24, s * 0.2, 0.46, -0.02);
      break;
    case 'curly': {
      hb(0.62, 0.1, 0.62, 0, HC + 0.04, 0);
      const spots = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        spots.push([Math.sin(a) * 0.3, HC + 0.12 + (i % 2) * 0.04, Math.cos(a) * 0.3]);
        if (Math.cos(a) < 0.3) spots.push([Math.sin(a) * 0.32, 0.1 - (i % 3) * 0.05, Math.cos(a) * 0.3]);
      }
      for (const [x, y, z] of spots) hb(0.2, 0.2, 0.2, x, y, z);
      hb(0.2, 0.2, 0.2, 0, HC + 0.2, 0.1); hb(0.2, 0.2, 0.2, 0.15, HC + 0.18, -0.12); hb(0.2, 0.2, 0.2, -0.15, HC + 0.18, -0.12);
      break;
    }
    case 'braids':
      shell(0.15, 0.3, 0.22, 0.08);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 7; i++) hb(0.12, 0.12, 0.12, s * (0.23 + (i % 2) * 0.025), 0.08 - i * 0.11, -0.27);
        hb(0.14, 0.05, 0.14, s * 0.23, 0.08 - 7 * 0.11, -0.27, '#f2c14e');
      }
      break;
    case 'mullet':
      shell(0.14, 0.18, 0.3, 0.08);
      hb(0.52, 0.55, 0.1, 0, -0.05, -HC - 0.02);
      for (const s of [-1, 1]) hb(0.08, 0.32, 0.4, s * (HC + 0.03), 0.1, -0.1);
      break;
    default:
  }
}

function addGlasses(head, style, c) {
  const z = HC + 0.025, y = 0.02, ex = 0.14;
  const lensClear = { transparent: true, opacity: 0.4 };
  const dark = style === 'sunglasses' || style === 'main';
  const lensColor = style === 'main' ? '#7a3cff' : dark ? '#101010' : '#bfe3ff';
  const lensOpts = dark ? { transparent: true, opacity: 0.92 } : lensClear;
  for (const s of [-1, 1]) {
    if (style === 'round') {
      cyl(head, 0.115, 0.03, c, s * ex, y, z, undefined, true);
      cyl(head, 0.09, 0.04, lensColor, s * ex, y, z + 0.005, lensOpts, true);
    } else if (style === 'square') {
      box(head, 0.23, 0.19, 0.03, c, s * ex, y, z);
      box(head, 0.18, 0.14, 0.04, lensColor, s * ex, y, z + 0.005, lensOpts);
    } else {
      box(head, 0.26, 0.17, 0.03, c, s * ex, y + 0.01, z);
      box(head, 0.22, 0.13, 0.04, lensColor, s * ex, y + 0.01, z + 0.005, lensOpts);
    }
    box(head, 0.03, 0.03, 0.3, c, s * (HC + 0.005), y + 0.03, 0.02); // temple arms
  }
  box(head, 0.08, 0.03, 0.03, c, 0, y + 0.03, z);
}
