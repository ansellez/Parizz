// Renders small PNG portraits of avatars (item buttons, chat headers, save slots)
// using one shared offscreen WebGL renderer, queued a few per frame so the UI never stalls.
import * as THREE from 'three';
import { Avatar } from './builder.js';

let R, scene, cam, ready = false;
const cache = new Map();
const queue = [];
let pumping = false;

function init() {
  if (ready) return;
  ready = true;
  R = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  R.setPixelRatio(1);
  R.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8a8c8, 1.35));
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(2, 4, 5);
  scene.add(sun);
  cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
}

// focus -> [centre y as fraction of height or fixed, view height]
const FOCUS = {
  face: (m) => ({ y: m.headY - 0.01, h: 0.66 }),
  head: (m) => ({ y: m.headY + 0.05, h: 1.0 }),
  upper: (m) => ({ y: m.headY - 0.3, h: 1.6 }),
  lower: (m) => ({ y: m.legLen * 0.6, h: 1.25 }),
  feet: () => ({ y: 0.18, h: 0.75 }),
  full: (m) => ({ y: m.height / 2, h: m.height + 0.3 }),
};

/** Synchronously render one portrait and return a PNG data URL. */
export function renderPortrait(data, { focus = 'head', expr = 'neutral', px = 112, turn = 0 } = {}) {
  init();
  R.setSize(px, px, false);
  R.domElement.width = R.domElement.height = px;
  const av = new Avatar(data);
  av.idleBounce = false;
  av.blink = false;
  if (expr !== 'neutral') { av.expr = expr; av.redrawFace(); }
  av.group.rotation.y = turn;
  scene.add(av.group);
  const f = FOCUS[focus](av.metrics);
  const dist = f.h / (2 * Math.tan(THREE.MathUtils.degToRad(15)));
  cam.position.set(0, f.y + 0.05, dist);
  cam.lookAt(0, f.y, 0);
  R.render(scene, cam);
  const url = R.domElement.toDataURL('image/png');
  scene.remove(av.group);
  av.dispose();
  return url;
}

/** Queue a thumbnail for an <img>. `key` dedupes work; `make` returns a data URL. */
export function requestThumb(img, key, make) {
  if (cache.has(key)) { img.src = cache.get(key); return; }
  queue.push({ img, key, make });
  if (!pumping) { pumping = true; requestAnimationFrame(pump); }
}

function pump() {
  let n = 0;
  while (queue.length && n < 4) {
    const { img, key, make } = queue.shift();
    if (!img.isConnected && !cache.has(key)) { continue; }
    try {
      if (!cache.has(key)) cache.set(key, make());
      img.src = cache.get(key);
    } catch (e) { console.warn('thumb failed', key, e); }
    n++;
  }
  if (queue.length) requestAnimationFrame(pump);
  else pumping = false;
}

export function clearThumbCache() { cache.clear(); }
