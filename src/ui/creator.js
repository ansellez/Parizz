// The avatar creator ("Wardrobe"): 3D preview, category tabs, colour pickers, randomise, undo, 3 slots.
import * as THREE from 'three';
import { Avatar } from '../avatar/builder.js';
import { byCat, byId, PALETTES } from '../avatar/items.js';
import { isUnlocked, unlockHint } from '../avatar/unlocks.js';
import {
  cloneAvatar, defaultAvatar, setPick, toggleAccessory, toggleExtra, accessoryColor, randomLook, mergeLook,
  sanitize, loadSlots, saveSlot, saveAvatar, NAME_MAX, SLOT_COUNT,
} from '../avatar/state.js';
import { renderPortrait, requestThumb } from '../avatar/thumbs.js';
import { toast } from './toast.js';

const TABS = [
  { id: 'body', label: '🧍 Body' },
  { id: 'face', label: '😊 Face' },
  { id: 'hair', label: '💇 Hair' },
  { id: 'outfit', label: '👕 Outfit' },
  { id: 'acc', label: '🧋 Accessories' },
];

const FOCUS = { skin: 'head', eyes: 'face', brows: 'face', mouth: 'face', extra: 'face', glasses: 'face', hair: 'head', top: 'upper', bottom: 'lower', shoes: 'feet' };
const SLOT_FOCUS = { head: 'head', earring: 'head', neck: 'upper', badge: 'upper', bag: 'full', hand: 'full', aura: 'full' };
const COLOR_KEY = { hair: 'hair', top: 'top', bottom: 'bottom', shoes: 'shoes', glasses: 'glasses' };

/**
 * @param {{avatar:object, firstTime?:boolean, onDone:(avatar:object)=>void, onCancel?:()=>void}} opts
 */
export function openCreator({ avatar, firstTime = false, onDone, onCancel }) {
  let cur = cloneAvatar(avatar);
  const history = [];
  let lastKey = '', lastT = 0;
  let tab = 'body';
  let selectors = [];

  // ------------------------------------------------------------ DOM shell
  const root = document.createElement('div');
  root.className = 'creator';
  root.innerHTML = `
    <div class="cr-left">
      <div class="stage card">
        <div class="drag">↔ drag to rotate</div>
        <div class="emotes">
          <button class="btn white" data-e="neutral" title="Neutral">😐</button>
          <button class="btn white" data-e="happy" title="W RIZZ">😄</button>
          <button class="btn white" data-e="cringe" title="ICK">😬</button>
          <button class="btn white" data-e="shocked" title="Random event">😲</button>
        </div>
      </div>
      <div class="identity card">
        <label>Name <input type="text" maxlength="${NAME_MAX}" id="cr-name" /></label>
        <label>Pronouns <div class="seg" id="cr-pron"></div></label>
        <label>Match with <div class="seg" id="cr-look"></div></label>
        <div class="tagline">Looks don't give rizz. Vibes do. ✨</div>
      </div>
    </div>
    <div class="cr-right">
      <div class="tabs"></div>
      <div class="cr-body"></div>
      <div class="cr-foot">
        <div class="slots"></div>
        <div class="foot-row">
          <button class="btn pink" id="cr-rand">Randomise 🎲</button>
          <button class="btn white" id="cr-undo">↩ Undo</button>
          <span class="grow"></span>
          ${firstTime ? '' : '<button class="btn white" id="cr-cancel">Cancel</button>'}
          <button class="btn mint big" id="cr-done">${firstTime ? 'Enter town →' : 'Save ✓'}</button>
        </div>
      </div>
    </div>`;
  document.getElementById('ui').appendChild(root);
  const $ = (s) => root.querySelector(s);

  // ------------------------------------------------------------ 3D preview
  const stage = $('.stage');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  stage.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcdbfe8, 1.3));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(3, 6, 6);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.2, 0.12, 32), new THREE.MeshLambertMaterial({ color: '#ffb8da' }));
  floor.position.y = -0.06;
  scene.add(floor);
  const av = new Avatar(cur);
  scene.add(av.group);
  av.group.rotation.y = -0.35;

  function fit() {
    const w = stage.clientWidth || 400, h = stage.clientHeight || 500;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const need = (av.metrics.height + 0.6) / (2 * Math.tan(THREE.MathUtils.degToRad(16)));
    const needW = 2.6 / (2 * Math.tan(THREE.MathUtils.degToRad(16)) * camera.aspect);
    camera.position.set(0, av.metrics.height * 0.52 + 0.25, Math.max(need, needW));
    camera.lookAt(0, av.metrics.height * 0.47, 0);
  }
  const ro = new ResizeObserver(fit);
  ro.observe(stage);

  let dragging = false, lastX = 0, spin = 0;
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', (e) => { dragging = true; lastX = e.clientX; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', (e) => { if (dragging) { spin = (e.clientX - lastX) * 0.012; av.group.rotation.y += spin; lastX = e.clientX; } });
  const endDrag = () => { dragging = false; };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);

  let raf = 0, prev = performance.now(), alive = true;
  function loop(now) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    if (!dragging) { av.group.rotation.y += spin; spin *= 0.92; }
    av.update(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);

  root.querySelectorAll('[data-e]').forEach((b) => b.addEventListener('click', () => av.setExpression(b.dataset.e, 2.2)));

  // ------------------------------------------------------------ state helpers
  function commit(key) {
    const now = performance.now();
    if (key && key === lastKey && now - lastT < 800) { lastT = now; return; }
    history.push(cloneAvatar(cur));
    if (history.length > 60) history.shift();
    lastKey = key || ''; lastT = now;
    $('#cr-undo').disabled = false;
  }
  function mutate(fn, key) {
    commit(key);
    fn(cur);
    afterChange();
  }
  function afterChange() {
    av.rebuild(cur);
    fit();
    syncPanel();
  }
  function replaceWith(next) {
    cur = next;
    $('#cr-name').value = cur.name;
    buildSegs();
    afterChange();
    refreshThumbs();
  }

  // ------------------------------------------------------------ identity column
  const nameInput = $('#cr-name');
  nameInput.value = cur.name;
  nameInput.addEventListener('input', () => { commit('name'); cur.name = nameInput.value.slice(0, NAME_MAX); });
  nameInput.addEventListener('blur', () => { if (!cur.name.trim()) { cur.name = 'Alex'; nameInput.value = 'Alex'; } });

  function seg(el, options, get, set) {
    el.innerHTML = '';
    for (const [val, label] of options) {
      const b = document.createElement('button');
      b.textContent = label;
      b.className = get() === val ? 'sel' : '';
      b.addEventListener('click', () => { commit('seg'); set(val); seg(el, options, get, set); });
      el.appendChild(b);
    }
  }
  function buildSegs() {
    seg($('#cr-pron'), [['he', 'he'], ['she', 'she'], ['they', 'they']], () => cur.pronoun, (v) => (cur.pronoun = v));
    seg($('#cr-look'), [['men', 'Men'], ['women', 'Women'], ['anyone', 'Anyone']], () => cur.lookingFor, (v) => (cur.lookingFor = v));
  }
  buildSegs();

  // ------------------------------------------------------------ item thumbnails
  function thumbFor(it) {
    const catKey = COLOR_KEY[it.category];
    const color = it.category === 'accessory' ? accessoryColor(cur, it) : catKey ? cur.colors[catKey] : '';
    const key = `${it.id}|${cur.colors.skin}|${color}`;
    const make = () => {
      const a = defaultAvatar();
      a.colors.skin = cur.colors.skin;
      a.colors.hair = cur.colors.hair;
      if (it.category === 'accessory') { a.accessories = [it.id]; a.colors['acc_' + it.id] = color; }
      else if (it.category === 'extra') a.extras = [it.id];
      else { setPick(a, it); if (catKey) a.colors[catKey] = color; if (it.category === 'skin') a.colors.skin = it.hex; }
      if (it.category === 'hair' && it.style === 'bald') a.colors.hair = '#000000';
      const focus = it.category === 'accessory' ? SLOT_FOCUS[it.slot] : FOCUS[it.category];
      return renderPortrait(a, { focus, px: 128, turn: ['hair', 'accessory'].includes(it.category) ? 0.45 : 0 });
    };
    return { key, make };
  }
  function refreshThumbs() {
    root.querySelectorAll('img[data-item]').forEach((img) => {
      const { key, make } = thumbFor(byId[img.dataset.item]);
      requestThumb(img, key, make);
    });
  }

  // ------------------------------------------------------------ panel builders
  const body = $('.cr-body');
  const tabsEl = $('.tabs');
  for (const t of TABS) {
    const b = document.createElement('button');
    b.textContent = t.label;
    b.dataset.tab = t.id;
    b.addEventListener('click', () => { tab = t.id; renderPanel(); });
    tabsEl.appendChild(b);
  }

  function section(title) {
    const s = document.createElement('div');
    s.className = 'sec';
    if (title) s.innerHTML = `<h3>${title}</h3>`;
    body.appendChild(s);
    return s;
  }

  function colorRow(parent, key, palette, label = 'Colour') {
    const row = document.createElement('div');
    row.className = 'colors';
    row.innerHTML = `<span class="label">${label}</span>`;
    const sws = [];
    for (const hex of palette) {
      const b = document.createElement('button');
      b.className = 'sw'; b.style.background = hex; b.title = hex;
      b.addEventListener('click', () => { mutate((a) => (a.colors[key] = hex), 'c-' + key + hex); refreshThumbs(); });
      row.appendChild(b); sws.push([b, hex]);
    }
    const inp = document.createElement('input');
    inp.type = 'color'; inp.title = 'Custom colour';
    inp.addEventListener('input', () => mutate((a) => (a.colors[key] = inp.value), 'pick-' + key));
    inp.addEventListener('change', refreshThumbs);
    row.appendChild(inp);
    parent.appendChild(row);
    selectors.push(() => {
      const c = (cur.colors[key] || '').toLowerCase();
      sws.forEach(([b, hex]) => b.classList.toggle('sel', hex.toLowerCase() === c));
      if (/^#[0-9a-f]{6}$/i.test(c)) inp.value = c;
    });
  }

  function itemButton(it, { selected, onClick }) {
    const b = document.createElement('button');
    const locked = !isUnlocked(it);
    b.className = 'item' + (locked ? ' locked' : '');
    b.title = locked ? `🔒 ${unlockHint(it)}` : it.desc ? `${it.name}: ${it.desc}` : it.name;
    b.innerHTML = `<img data-item="${it.id}" alt="" width="70" height="70"><span class="t">${it.name}</span>${it.desc ? `<span class="d">${it.desc}</span>` : ''}`;
    b.addEventListener('click', () => (locked ? toast(`🔒 ${it.name}: ${unlockHint(it)}`) : onClick()));
    selectors.push(() => b.classList.toggle('sel', !!selected()));
    return b;
  }

  function grid(parent, cat, { none = false, multi = false } = {}) {
    const g = document.createElement('div');
    g.className = 'grid';
    if (none) {
      const b = document.createElement('button');
      b.className = 'item none'; b.innerHTML = '🚫<span class="t">None</span>';
      b.addEventListener('click', () => mutate((a) => (a.pick[cat] = null)));
      selectors.push(() => b.classList.toggle('sel', !cur.pick[cat]));
      g.appendChild(b);
    }
    for (const it of byCat(cat)) {
      let selected, onClick;
      if (cat === 'extra') { selected = () => cur.extras.includes(it.id); onClick = () => mutate((a) => toggleExtra(a, it)); }
      else if (cat === 'accessory') { selected = () => cur.accessories.includes(it.id); onClick = () => mutate((a) => toggleAccessory(a, it)); }
      else { selected = () => cur.pick[cat] === it.id; onClick = () => mutate((a) => setPick(a, it)); }
      g.appendChild(itemButton(it, { selected, onClick }));
    }
    parent.appendChild(g);
  }

  function segItems(parent, cat) {
    const row = document.createElement('div');
    row.className = 'seg';
    for (const it of byCat(cat)) {
      const b = document.createElement('button');
      b.textContent = it.name;
      b.addEventListener('click', () => mutate((a) => setPick(a, it)));
      selectors.push(() => b.classList.toggle('sel', cur.pick[cat] === it.id));
      row.appendChild(b);
    }
    parent.appendChild(row);
  }

  function renderPanel() {
    selectors = [];
    body.innerHTML = '';
    tabsEl.querySelectorAll('button').forEach((b) => b.classList.toggle('sel', b.dataset.tab === tab));
    if (tab === 'body') {
      const s = section('Skin tone');
      const sk = document.createElement('div');
      sk.className = 'skins';
      for (const it of byCat('skin')) {
        const b = document.createElement('button');
        b.className = 'sw'; b.style.background = it.hex; b.title = it.name;
        b.addEventListener('click', () => mutate((a) => setPick(a, it)));
        selectors.push(() => b.classList.toggle('sel', cur.colors.skin.toLowerCase() === it.hex.toLowerCase()));
        sk.appendChild(b);
      }
      const inp = document.createElement('input');
      inp.type = 'color'; inp.title = 'Custom skin colour';
      inp.style.cssText = 'width:44px;height:38px;border:3px solid var(--ink);border-radius:10px;padding:0;background:#fff';
      inp.addEventListener('input', () => mutate((a) => (a.colors.skin = inp.value), 'skin-pick'));
      inp.addEventListener('change', refreshThumbs);
      sk.appendChild(inp);
      selectors.push(() => { inp.value = cur.colors.skin; });
      s.appendChild(sk);
      segItems(section('Height'), 'height');
      segItems(section('Build'), 'build');
    } else if (tab === 'face') {
      grid(section('Eyes'), 'eyes');
      grid(section('Eyebrows'), 'brows');
      grid(section('Mouth'), 'mouth');
      grid(section('Extras (pick any)'), 'extra');
      const g = section('Glasses');
      grid(g, 'glasses', { none: true });
      colorRow(g, 'glasses', PALETTES.clothes, 'Frame');
    } else if (tab === 'hair') {
      const s = section('Hair style');
      grid(s, 'hair');
      colorRow(s, 'hair', PALETTES.hair, 'Hair colour');
    } else if (tab === 'outfit') {
      for (const [cat, title] of [['top', 'Tops'], ['bottom', 'Bottoms'], ['shoes', 'Shoes']]) {
        const s = section(title);
        grid(s, cat);
        colorRow(s, cat, PALETTES.clothes);
      }
    } else if (tab === 'acc') {
      const s = section('Accessories (one per spot)');
      grid(s, 'accessory');
      const accColors = section('Accessory colours');
      accColors.id = 'acc-colors';
      selectors.push(renderAccColors);
    }
    refreshThumbs();
    syncPanel();
  }

  // Per-accessory colour pickers only for what's equipped. Rebuilt only when the set changes.
  let accSig = '';
  function renderAccColors() {
    const holder = body.querySelector('#acc-colors');
    if (!holder) return;
    const sig = cur.accessories.join(',');
    if (sig === accSig && holder.childElementCount > 1) return;
    accSig = sig;
    holder.innerHTML = '<h3>Accessory colours</h3>';
    if (!cur.accessories.length) {
      holder.insertAdjacentHTML('beforeend', '<div style="font-weight:700;opacity:.6">Equip something above to recolour it.</div>');
      return;
    }
    for (const id of cur.accessories) colorRow(holder, 'acc_' + id, PALETTES.clothes, byId[id].name);
    // colorRow registered selectors; sync them now.
    syncPanel(true);
  }

  function syncPanel(skipAcc) {
    for (const fn of selectors) { if (skipAcc && fn === renderAccColors) continue; fn(); }
  }

  // ------------------------------------------------------------ footer: randomise / undo / slots
  $('#cr-rand').addEventListener('click', () => {
    commit('rand');
    replaceWith(mergeLook(cur, randomLook()));
    toast('🎲 Fresh look!', 1200);
  });
  $('#cr-undo').disabled = true;
  $('#cr-undo').addEventListener('click', () => {
    const prev = history.pop();
    if (!prev) return;
    lastKey = '';
    $('#cr-undo').disabled = history.length === 0;
    replaceWith(prev);
  });

  const slotsEl = $('.slots');
  let slots = loadSlots();
  function renderSlots() {
    slotsEl.innerHTML = '';
    slots.forEach((s, i) => {
      const d = document.createElement('div');
      d.className = 'slot';
      d.innerHTML = `<img alt="" ${s ? `src="${renderPortrait(s, { focus: 'full', px: 96 })}"` : ''}><div class="col"><button class="save">Save ${i + 1}</button><button class="load" ${s ? '' : 'disabled'}>Load</button></div>`;
      d.querySelector('.save').addEventListener('click', () => { slots = saveSlot(i, cur); renderSlots(); toast(`💾 Saved look to slot ${i + 1}`, 1400); });
      d.querySelector('.load').addEventListener('click', () => { commit('load'); replaceWith(mergeLook(cur, sanitize(s))); });
      slotsEl.appendChild(d);
    });
  }
  renderSlots();

  // ------------------------------------------------------------ finish
  function close() {
    alive = false;
    cancelAnimationFrame(raf);
    ro.disconnect();
    av.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    root.remove();
    window.removeEventListener('keydown', onKey);
  }
  function onKey(e) { if (e.key === 'Escape' && !firstTime) { close(); onCancel?.(); } }
  window.addEventListener('keydown', onKey);

  $('#cr-done').addEventListener('click', () => {
    cur.name = (cur.name || '').trim() || 'Alex';
    saveAvatar(cur);
    close();
    onDone(cur);
  });
  $('#cr-cancel')?.addEventListener('click', () => { close(); onCancel?.(); });

  fit();
  renderPanel();
  return { close };
}
