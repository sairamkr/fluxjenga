/* Flux — Jenga: the piece itself (three.js, as a module) */
import * as THREE from 'three';
{
const D2R = Math.PI / 180, PI = Math.PI;
const coarse = matchMedia('(pointer:coarse)').matches;
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;

/* tune freely */
const COL = 1;                 /* the column on show: column 1, the tallest */
const HAZE = '#3a3a3a', WATER = '#1c262b';
const MIRROR = '#ece8e3';   /* the reflection is as solid as the thing itself: the other side, not a ghost */
const BG_LINE = 0.3;           /* the sculpture's other columns, behind, as wireframes */
const PITCH = 6 * D2R;         /* looking very slightly down, so the water reads as a surface */
const OUT = 0.72;              /* an arm is out once drawn this × its length */
const RESIST = 0.45, STICK = 0.07;
const SINK_G = 0.7;            /* the pulled arm falls at this (m/s²): slowly, then on through and out of the picture */
const FALL_G = 0.4;            /* the rest of the column falls more slowly still, dissolving as it goes */
const FADE = 2.4;              /* seconds an arm takes to dissolve into its words */
const FLIP = 3.4;              /* seconds the image takes to turn over */

/* Babur: the words the column comes apart into */
const PASSAGES = [
  `Do you not know that there lies a journey of some months between us and the land of our birth and our familiar city? If our side is defeated, (God preserve us from that day! God forbid it!) where are we? where is our birthplace? where our city? We have to do with strangers and foreigners. It is in every way best for each man to set resolutely before himself the two alternatives: if we win, we are avengers of the cause of God; if we lose, we die martyrs. In either fate is our salvation; each is a step and upward stage in greatness.

(Babur’s exile)`,
];
/* Humayun: the reflection's answer */
const PASSAGES_BELOW = [
  `For five years we had been shut out and cut off from this pleasure, so now when we were freed from the moil and pain of separation, we were lifted up by our happiness in meeting this Lord of beneficence again. Merely to look at him eased the sorrow-stricken heart and purged the blur-eyed vision. Again and again we joyfully made the prostration of thanks. There were many festive gatherings, and people sat from evening to dawn, and players and singers made continuous music. Many amusing games, full of fun, were played. Amongst them was this: Twelve players had each twenty cards and twenty shahrukhis. Whoever lost, lost those twenty shahrukhis, which would make five misqals. Each player gave the winner his twenty shahrukhis to add to his own.

(Humayun’s return)`,
];


/* ---------- renderer, scene ---------- */
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 2 : 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
stage.prepend(renderer.domElement);
const scene = new THREE.Scene();
const content = new THREE.Group(), structure = new THREE.Group(), mirror = new THREE.Group();
mirror.scale.y = -1;                     /* everything above the water, again below it, upside down */
content.add(structure); scene.add(content); content.add(mirror);

/* sky and water: a backdrop that always faces you, haze above the waterline and dark water below it */
const sky = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.ShaderMaterial({
  uniforms: {sky: {value: new THREE.Color(HAZE)}, water: {value: new THREE.Color(WATER)}},
  vertexShader: 'varying float wy; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); wy = w.y; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: 'uniform vec3 sky; uniform vec3 water; varying float wy; void main(){ gl_FragColor = vec4(mix(water, sky, smoothstep(-0.015, 0.015, wy)), 1.0);\n#include <colorspace_fragment>\n}',
  depthWrite: false, depthTest: false   /* drawn first, behind everything, through the point you look at so its waterline is the real one */
}));
sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
const view = {floor: -20, ceil: 20, az: -0.5, vel: 0, aspect: 1.5, top: 7, reach: 2.2, cx: 0, cz: 0, tall: false};
function layout() {
  /* a phone held upright gets the whole screen: the hourglass above, the words below */
  const phone = TPX.upright() && innerWidth < 700;
  const m = TPX.upright() ? 56 : Math.round(innerHeight * 0.03);
  const r = phone ? {w: innerWidth, h: innerHeight, x: 0, y: 0, phone} : TPX.fit({top: m, bottom: m, side: innerWidth > 820 ? 170 : 8});
  stage.classList.toggle('phone', phone);
  stage.style.width = r.w + 'px'; stage.style.height = r.h + 'px';
  TPX.rail(r);
  renderer.setSize(r.w, r.h);
  view.aspect = r.w / r.h; view.tall = view.aspect < 1;
  stage.classList.toggle('tall', view.tall);
}
layout();
addEventListener('resize', layout);

/* ---------- helpers ---------- */
const rnd = (a, b) => a + Math.random() * (b - a);
const smooth = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
const X = new THREE.Vector3(1, 0, 0), UP = new THREE.Vector3(0, 1, 0);
const slotP = new THREE.Vector3(), slotQ = new THREE.Quaternion(), slotS = new THREE.Vector3(), slotO = new THREE.Vector3();
const cNow = new THREE.Vector3(), qNow = new THREE.Quaternion(), qTmp = new THREE.Quaternion();
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vC = new THREE.Vector3(), vD = new THREE.Vector3();
const invContent = new THREE.Matrix4(), mTmp = new THREE.Matrix4();
function place(a, center, q) { a.mesh.quaternion.copy(q); a.mesh.position.copy(a.lc).applyQuaternion(q).negate().add(center); }
function centerOf(a, out) { return out.copy(a.lc).applyQuaternion(a.mesh.quaternion).add(a.mesh.position); }
function slotPose(a) {   /* where the arm belongs now: its own place at first, then whichever place it has poured into */
  const t = a.target || a.home;   /* a place: a slot, and the centre of the arm that first stood there */
  mTmp.multiplyMatrices(invContent, t.slot.matrixWorld).decompose(slotO, slotQ, slotS);
  return slotP.copy(t.lc).applyQuaternion(slotQ).add(slotO);
}
function lowest(a) {   /* the lowest corner of an arm as it now stands */
  let m = Infinity;
  for (const c of a.corners) m = Math.min(m, vC.copy(c).applyQuaternion(a.mesh.quaternion).add(centerOf(a, vD)).y);
  return m;
}

/* ---------- state ---------- */
const arms = [];
let side = 'c', places = [];   /* which side of the water the column stands on now: 'c' above, 'm' below; it swaps with every pull */
let support = null, removed = null, state = 'loading', tStart = 0, tHit = 0, tFlip = 0, roll = 0, rollFrom = 0, rollTo = 0;
let grab = null, hover = null, tension = 0, textK = 0, allLanded = false;
const ripples = [];

/* ---------- texts ---------- */
const pullText = document.getElementById('pulltext'), fallText = document.getElementById('falltext'), hint = document.getElementById('hint');
const fly = document.getElementById('fly'), rebuildBtn = document.getElementById('rebuild');
const pick1 = arr => arr[Math.floor(Math.random() * arr.length)];
let words = [], landed = 0;
function wordPanel(el, text) {   /* the passage laid out, every word in place but not yet there */
  const out = [];
  el.replaceChildren(...text.trim().split(/\n\s*\n/).map(par => {
    const p = document.createElement('p');
    if (/^\(.*\)$/.test(par.trim())) p.className = 'by';
    par.trim().split(/\s+/).forEach((w, i) => { const s = document.createElement('span'); s.className = 'w'; s.textContent = (i ? ' ' : '') + w; p.append(s); out.push(s); });
    return p;
  }));
  el.scrollTop = 0;
  return out;
}
function popWhole(el, text) {
  (el === pullText ? fallText : pullText).classList.remove('on');
  el.replaceChildren(...text.trim().split(/\n\s*\n/).map(t => { const p = document.createElement('p'); p.textContent = t.trim(); if (/^\(.*\)$/.test(t.trim())) p.className = 'by'; return p; }));
  el.classList.add('on'); fit(el);
}
/* the largest size at which the whole passage fits its space: no scrolling */
function fit(el) {
  let fs = view.tall ? 19 : 24;
  el.style.fontSize = fs + 'px';
  const room = () => [...el.children].reduce((h, c) => h + c.offsetHeight, 0) * 1.08;
  while (room() > el.clientHeight && fs > 11) { fs -= 0.5; el.style.fontSize = fs + 'px'; }
}
addEventListener('resize', () => { for (const el of [pullText, fallText]) if (el.classList.contains('on')) fit(el); });
/* a word leaves an arm and flies to its place in the passage */
function sendWord(i, from) {
  const target = words[i]; if (!target) return;
  const land = () => {
    target.classList.add('on'); landed++;
    if (target.offsetTop + target.offsetHeight > pullText.scrollTop + pullText.clientHeight) pullText.scrollTop = target.offsetTop + target.offsetHeight - pullText.clientHeight + 10;
    if (landed >= words.length) wordsDone();
  };
  if (reduced) { land(); return; }
  const sr = stage.getBoundingClientRect(), tr = target.getBoundingClientRect();
  const s = document.createElement('span'); s.textContent = target.textContent.trim();
  const x0 = from.x - 20, y0 = from.y - 12, x1 = tr.left - sr.left + (target.textContent.startsWith(' ') ? 4 : 0), y1 = tr.top - sr.top;
  s.style.transform = `translate(${x0}px,${y0}px) scale(.8)`; s.style.opacity = '0';
  fly.append(s);
  const anim = s.animate([
    {transform: `translate(${x0}px,${y0}px) scale(.8)`, opacity: 0},
    {transform: `translate(${(x0 + x1) / 2 + rnd(-40, 40)}px,${Math.min(y0, y1) - rnd(20, 70)}px) scale(1)`, opacity: 1, offset: 0.45},
    {transform: `translate(${x1}px,${y1}px) scale(1)`, opacity: 1}
  ], {duration: rnd(1300, 1900), easing: 'cubic-bezier(.3,.1,.3,1)'});
  anim.onfinish = () => { s.remove(); land(); };
}
/* ---------- input: pull an arm along its length; drag elsewhere to walk ---------- */
const cv = renderer.domElement;
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(e) {
  if (state !== 'standing') return null;
  const r = cv.getBoundingClientRect();
  ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(arms.filter(a => a.mode === 'home' && a !== support && a.side === side).map(a => a.mesh), false)[0];
  return hit ? arms.find(a => a.mesh === hit.object) : null;
}
function toScreen(v, out, group = content) {   /* a point in the space of the arm's side of the water, on screen */
  const p = vD.copy(v).applyMatrix4(group.matrixWorld).project(camera);
  return out.set((p.x + 1) / 2 * cv.clientWidth, (1 - p.y) / 2 * cv.clientHeight);
}
function setHover(a) {
  if (hover === a) return;
  if (hover) hover.mat.color.setScalar(1);
  hover = a;
  if (hover) hover.mat.color.setScalar(1.3);
  cv.classList.toggle('over', !!a);
}
let walk = null;
cv.addEventListener('pointerdown', e => {
  cv.setPointerCapture(e.pointerId);
  const a = pick(e);
  if (a) {
    slotPose(a);
    const axis = new THREE.Vector3().copy(X).applyQuaternion(slotQ);
    const s0 = toScreen(slotP, new THREE.Vector2(), a.mesh.parent), s1 = toScreen(vA.copy(slotP).add(axis), new THREE.Vector2(), a.mesh.parent), sv = s1.sub(s0);
    if (sv.lengthSq() < 400) sv.set(0, -80);
    grab = {a, sv, id: e.pointerId, x0: e.clientX, y0: e.clientY};
    a.mode = 'pull'; a.pull = a.pullT = 0; a.slip = false;
    setHover(null); cv.classList.add('pulling'); hint.classList.add('off');
    return;
  }
  if (state !== 'flipping') { walk = {id: e.pointerId, x: e.clientX, t: e.timeStamp}; view.vel = 0; }
});
cv.addEventListener('pointermove', e => {
  if (grab && e.pointerId === grab.id) {
    const d = ((e.clientX - grab.x0) * grab.sv.x + (e.clientY - grab.y0) * grab.sv.y) / grab.sv.lengthSq();
    grab.a.pullT = Math.max(-grab.a.L, Math.min(grab.a.L, d * RESIST));
    return;
  }
  if (walk && e.pointerId === walk.id) {
    const dt = Math.max(8, e.timeStamp - walk.t) / 1000, d = -(e.clientX - walk.x) * 0.0055;
    view.az += d; view.vel = view.vel * 0.5 + (d / dt) * 0.5;
    walk.x = e.clientX; walk.t = e.timeStamp;
    return;
  }
  if (e.pointerType === 'mouse') setHover(pick(e));
});
const release = e => {
  if (grab && e.pointerId === grab.id) { if (grab.a.mode === 'pull') grab.a.mode = 'spring'; grab = null; cv.classList.remove('pulling'); }
  if (walk && e.pointerId === walk.id) walk = null;
};
cv.addEventListener('pointerup', release);
cv.addEventListener('pointercancel', release);
cv.addEventListener('pointerleave', () => { if (!grab) setHover(null); });

/* ---------- it comes out: the arm drifts down to the water; the column comes apart into words ---------- */
function startBody(a, v, w, g) {
  a.p = centerOf(a, new THREE.Vector3()); a.q = a.mesh.quaternion.clone();
  a.v = v; a.w = w; a.g = g;
}
function takeOut(a, now) {
  grab = null; cv.classList.remove('pulling');
  hint.classList.add('off');
  removed = a; state = 'pouring'; tStart = now;
  slotPose(a);
  const axis = vB.copy(X).applyQuaternion(slotQ);
  /* it falls into the water and keeps going down, into the dark (for an arm of the lower column, already under it, 'down' is away from the surface) */
  startBody(a, axis.clone().multiplyScalar(0.35 * (Math.sign(a.pull) || 1)), new THREE.Vector3(rnd(-0.15, 0.15), rnd(-0.1, 0.1), rnd(-0.15, 0.15)), SINK_G);   /* in its own side's space: toward the water and on through — so from below it falls upward */
  a.mode = 'sink'; a.tOut = now; a.rippled = false;
  /* a pull from the column above brings Babur; from the one below, Humayun's answer */
  popWhole(pullText, pick1(a.side === 'c' ? PASSAGES : PASSAGES_BELOW));
  /* and the rest of the column pours through the water, to stand again on the other side without it */
  const rest = arms.filter(b => b !== a && b.mode === 'home' && b.side === a.side).sort((p, q) => Math.abs(p.homeY - a.homeY) - Math.abs(q.homeY - a.homeY));
  rest.forEach((b, i) => { b.fallAt = now + 0.6 + i * 0.22 + rnd(0, 0.12); b.mode = 'wait'; });
  /* on the other side they close up: in the order they stood, into the lowest places, nearest the water */
  [...rest].sort((p, q) => p.homeY - q.homeY).forEach((b, i) => { b.next = places[i]; });
}
/* nothing left to pull: the sunken arms come back up and the column stands where it began */
function restore() {
  state = 'restore'; tStart = performance.now() / 1000;
  pullText.classList.remove('on'); fallText.classList.remove('on');
  const now = tStart;
  arms.filter(a => a !== support && a.mode === 'home' && a.side === 'm').sort((p, q) => p.homeY - q.homeY)
    .forEach((a, i) => { a.fallAt = now + 0.4 + i * 0.16; a.mode = 'wait'; a.next = a.home; });   /* back to their own places */
  arms.filter(a => a.mode === 'sunk').sort((p, q) => p.homeY - q.homeY).forEach((a, i) => {
    if (a.mesh.parent === mirror) crossOver(a);
    a.target = null; a.homeY = a.homeY0;
    slotPose(a);
    a.c0 = new THREE.Vector3(slotP.x, 0.05, slotP.z); a.q0 = slotQ.clone();
    a.mat.color.setScalar(1); a.t0 = now + 1 + i * 0.12; a.dur = 1.8; a.mode = 'rise';
    a.target = null; a.homeY = a.homeY0;
  });
}
rebuildBtn.addEventListener('click', () => {
  if (state !== 'reflected') return;
  state = 'rebuild'; tFlip = performance.now() / 1000; rollFrom = rollTo = roll;
  rebuildBtn.hidden = true; fallText.classList.remove('on');
  const now = tFlip;
  /* it pours back up, the arms nearest the water first */
  [...arms].filter(a => a !== support).sort((p, q) => p.homeY - q.homeY).forEach((a, i) => { a.fallAt = now + 0.5 + i * 0.16 + rnd(0, 0.1); a.mode = 'wait'; });
});

/* through the waterline: the arm becomes its own reflection, and the reflection becomes the arm */
function crossOver(a) {
  const down = a.mesh.parent !== mirror;
  (down ? mirror : content).add(a.mesh); (down ? content : mirror).add(a.ghost);
  a.side = down ? 'm' : 'c';
}

/* ---------- loading ---------- */
let texDone = 0;
const showStage = () => stage.classList.add('ready');
setTimeout(showStage, 6000);
const tl = new THREE.TextureLoader();
const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
function atlasUV(mesh, rects) {
  const g = mesh.geometry = mesh.geometry.clone();
  g.computeBoundingBox();
  const {min, max} = g.boundingBox, P = g.attributes.position, N = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < P.count; i++) {
    const n = [N.getX(i), N.getY(i), N.getZ(i)], ax = n.map(Math.abs).reduce((b, v, k, a) => v > a[b] ? k : b, 0), sg = n[ax] > 0;
    const sx = (P.getX(i) - min.x) / (max.x - min.x), sy = (max.y - P.getY(i)) / (max.y - min.y), sz = (P.getZ(i) - min.z) / (max.z - min.z);
    const [f, s, t] = ax === 2 ? (sg ? ['A', sx, sy] : ['B', 1 - sx, sy])
                    : ax === 0 ? (sg ? ['E', 1 - sz, sy] : ['P', sz, sy])
                    : ['T', sx, sz];
    const r = rects[f];
    uv.setXY(i, r[0] + s * (r[2] - r[0]), r[1] + t * (r[3] - r[1]));
  }
  uv.needsUpdate = true;
}
const ATLAS = fetch('data/atlas.json').then(r => r.ok ? r.json() : null).catch(() => null);
const colTex = {};
function loadTex(a) {
  const done = () => { if (++texDone >= arms.length) showStage(); };
  ATLAS.then(A => {
    const rects = A && A.arms[a.key];
    if (!rects) { done(); return; }
    atlasUV(a.mesh, rects); a.ghost.geometry = a.mesh.geometry;
    colTex[rects.col] ||= new Promise(res => tl.load(`data/${A.columns[rects.col].web || A.columns[rects.col].file}`, res, undefined, () => res(null)));
    colTex[rects.col].then(t => {
      if (t) {
        t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso;
        for (const m of [a.mat, a.mmat]) { m.map = t; m.needsUpdate = true; }
      }
      done();
    });
  });
}
function setAlpha(a, k) {   /* dissolving: the arm and its reflection go together */
  if (a.alpha === k) return;
  a.alpha = k;
  const see = k < 1;
  a.mat.opacity = k; a.mat.alphaTest = 0.5 * k;
  if (a.mat.transparent !== see) { a.mat.transparent = see; a.mat.depthWrite = !see; a.mat.needsUpdate = true; }
  a.mmat.opacity = k; a.mmat.alphaTest = 0.5 * k;
  if (a.mmat.transparent !== see) { a.mmat.transparent = see; a.mmat.depthWrite = !see; a.mmat.needsUpdate = true; }
  a.mesh.visible = k > 0.01;
}

function onModel(gltf) {
  structure.add(gltf.scene);
  scene.updateMatrixWorld(true);
  const found = [], pivots = [];
  gltf.scene.traverse(o => {
    if (/_Pivot$/.test(o.name)) pivots.push(o);
    if (!o.isMesh) return;
    if (/_Rod$/.test(o.name)) { o.visible = false; return; }
    const m = /^LP_(P(\d)_Box-\d+)$/.exec(o.name);
    if (m) found.push({mesh: o, key: m[1], col: +m[2]});
  });
  const piv = pivots.find(o => new RegExp(`(Pillar-|P)${COL}_Pivot$`).test(o.name)), cen = new THREE.Vector3();
  if (piv) piv.getWorldPosition(cen);
  gltf.scene.position.set(-cen.x, 0, -cen.z);
  scene.updateMatrixWorld(true);
  invContent.copy(content.matrixWorld).invert();
  /* the other columns: wireframes, behind, and again in the water */
  for (const f of found) {
    if (f.col === COL) continue;
    f.mesh.material = new THREE.MeshBasicMaterial({visible: false});
    const eg = new THREE.EdgesGeometry(f.mesh.geometry, 25);
    f.mesh.add(new THREE.LineSegments(eg, new THREE.LineBasicMaterial({color: '#ece8e3', transparent: true, opacity: BG_LINE, toneMapped: false})));
    const e2 = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({color: MIRROR, transparent: true, opacity: BG_LINE, toneMapped: false}));
    e2.matrixAutoUpdate = false; e2.matrix.multiplyMatrices(invContent, f.mesh.matrixWorld); mirror.add(e2);
  }
  /* the column's arms, each with its reflection */
  for (const f of found) {
    if (f.col !== COL) continue;
    const mesh = f.mesh, g = mesh.geometry;
    g.computeBoundingBox();
    const bb = g.boundingBox, lc = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
    const slot = new THREE.Object3D();
    slot.position.copy(mesh.position); slot.quaternion.copy(mesh.quaternion); slot.scale.copy(mesh.scale);
    mesh.parent.add(slot); mesh.parent.remove(mesh); content.add(mesh);
    const mat = new THREE.MeshBasicMaterial({color: '#ffffff', side: THREE.DoubleSide, toneMapped: false, alphaTest: 0.5});
    const mmat = new THREE.MeshBasicMaterial({color: '#ffffff', side: THREE.DoubleSide, toneMapped: false, alphaTest: 0.5});
    mesh.material = mat;
    const ghost = new THREE.Mesh(g, mmat); ghost.visible = false; mirror.add(ghost);   /* kept for the crossing, never shown: no faded copy */
    const corners = [];
    for (const x of [bb.min.x, bb.max.x]) for (const y of [bb.min.y, bb.max.y]) for (const z of [bb.min.z, bb.max.z]) corners.push(new THREE.Vector3(x, y, z).sub(lc));
    arms.push({mesh, ghost, mat, mmat, slot, key: f.key, side: 'c', lc, bb, L: sz.x, corners, mode: 'home', alpha: 1, pull: 0, ph: rnd(0, 2 * PI), homeY: 0});
  }
  scene.updateMatrixWorld(true);
  const fp = new THREE.Box3();
  for (const a of arms) {
    a.home = {slot: a.slot, lc: a.lc.clone(), y: 0};
    a.homeY = a.home.y = slotPose(a).y; place(a, slotP, slotQ);
    for (const c of a.corners) fp.expandByPoint(vA.copy(c).applyQuaternion(slotQ).add(slotP));
  }
  view.top = fp.max.y; view.cx = (fp.min.x + fp.max.x) / 2; view.cz = (fp.min.z + fp.max.z) / 2;
  view.reach = Math.max(fp.max.x - fp.min.x, fp.max.z - fp.min.z) / 2;
  /* the top arm is the one tied up: a cable from its pivot end, up out of the picture (and down, in the water) */
  /* the column's places, lowest first: a column that has lost arms closes up into the lowest of them, with no gaps */
  places = arms.map(a => a.home).sort((p, q) => p.y - q.y);
  for (const a of arms) a.homeY0 = a.homeY;
  arms.forEach(loadTex);
  state = 'standing';
}
fetch('data/structure.glb.json').then(r => r.ok ? r.json() : Promise.reject(new Error(r.status)))
  .then(j => import('three/addons/loaders/GLTFLoader.js').then(({GLTFLoader}) => {
    const bin = Uint8Array.from(atob(j.glb), ch => ch.charCodeAt(0));
    new GLTFLoader().parse(bin.buffer, '', onModel, err => console.error('Flux: model could not be read', err));
  }))
  .catch(err => console.error('Flux: model could not be loaded', err));

/* ---------- ripples on the water ---------- */
const ringGeo = new THREE.BufferGeometry().setFromPoints(Array.from({length: 97}, (_, i) => new THREE.Vector3(Math.cos(i / 96 * 2 * PI), 0, Math.sin(i / 96 * 2 * PI))));
function ripple(at, now, n = 3) {
  for (let i = 0; i < n; i++) {
    const r = new THREE.Line(ringGeo, new THREE.LineBasicMaterial({color: '#ece8e3', transparent: true, opacity: 0, toneMapped: false}));
    r.position.set(at.x, 0.004, at.z); content.add(r);
    ripples.push({r, t0: now + i * 0.45});
  }
}

/* ---------- loop ---------- */
const clock = new THREE.Clock();
let lastT = 0;
renderer.setAnimationLoop(() => {
  const now = performance.now() / 1000, t = clock.getElapsedTime(), dt = Math.min(0.05, t - lastT); lastT = t;

  /* the picture turning over, and back */
  if (state === 'pouring' && !arms.some(a => a.mode === 'wait' || a.mode === 'pour')) {   /* round again, from the other side */
    side = side === 'c' ? 'm' : 'c'; removed = null; state = 'standing';
    if (!arms.some(a => a !== support && a.side === side && a.mode === 'home')) restore();
  }
  if (state === 'restore' && now - tStart > 1 && !arms.some(a => a.mode === 'wait' || a.mode === 'pour' || a.mode === 'rise')) { side = 'c'; state = 'standing'; hint.classList.remove('off'); }
  if (state === 'flipping' || state === 'rebuild') {
    const k = Math.min(1, (now - tFlip) / FLIP);
    roll = rollFrom + (rollTo - rollFrom) * ease(k);
    if (k >= 1 && state === 'flipping') { state = 'reflected'; popWhole(fallText, pick1(PASSAGES_BELOW)); rebuildBtn.hidden = false; }
  }

  /* camera: the waterline across the middle, the column above and its reflection below, moved aside for the text */
  if (!walk) { view.az += view.vel * dt; view.vel *= Math.exp(-3 * dt); }
  /* wide: the waterline across the middle. tall: the whole hourglass, column and other side, in the top 58%, words below */
  const asp = view.aspect, hh = view.tall ? Math.max(view.top * 1.06 / 0.58, view.reach * 1.5 / asp) : Math.max(view.top * 1.1, view.reach * 2.4 / asp);
  const on = pullText.classList.contains('on') || fallText.classList.contains('on');
  textK += ((on ? 1 : 0) - textK) * Math.min(1, dt * 2.5);
  const ca = Math.cos(view.az), sa = Math.sin(view.az), D = 80;
  const look = vA.set(view.cx, 0, view.cz);
  const right = vB.set(ca, 0, -sa);   /* the screen's right, upright */
  /* text sits right (or below): the picture shifts the other way, whichever way up it is */
  const cr = Math.cos(roll);
  if (view.tall) look.y -= hh * 0.42; else look.addScaledVector(right, hh * asp * (fallText.classList.contains('on') ? 0.46 : 0.4) * textK * cr);
  camera.left = -hh * asp; camera.right = hh * asp; camera.top = hh; camera.bottom = -hh;
  view.floor = look.y - hh / Math.cos(PITCH); view.ceil = look.y + hh / Math.cos(PITCH);   /* the lowest and highest heights still in the picture, near enough */
  camera.updateProjectionMatrix();
  camera.position.set(look.x + sa * Math.cos(PITCH) * D, look.y + Math.sin(PITCH) * D, look.z + ca * Math.cos(PITCH) * D);
  camera.up.copy(UP).multiplyScalar(Math.cos(roll)).addScaledVector(right, Math.sin(roll));
  camera.lookAt(look);
  camera.updateMatrixWorld();
  sky.position.copy(look);
  sky.quaternion.copy(camera.quaternion);
  content.updateMatrixWorld(true);
  invContent.copy(content.matrixWorld).invert();

  /* how hard it trembles while you pull */
  const pulled = grab ? grab.a : arms.find(a => a.mode === 'spring');
  const tT = pulled ? Math.pow(Math.min(1, Math.abs(pulled.pull) / (pulled.L * OUT)), 1.5) * 0.95 + (pulled.slip ? 0.15 : 0) : 0;
  tension += (tT - tension) * Math.min(1, dt * 6);
  if (reduced) tension = Math.min(tension, 0.2);

  let rising = 0, pouring = 0;
  for (const a of arms) {
    if (a.mode === 'home' || a.mode === 'wait') {
      slotPose(a); cNow.copy(slotP); qNow.copy(slotQ);
      if (tension > 0.01 && pulled && a !== support) {
        const amp = tension * (a.homeY > pulled.homeY ? 1 : 0.3);
        cNow.add(vC.set(Math.sin(now * 13 + a.ph), Math.sin(now * 17 + a.ph * 2) * 0.3, Math.cos(now * 11 + a.ph)).multiplyScalar(0.026 * amp));
        qNow.premultiply(qTmp.setFromAxisAngle(vD.set(Math.sin(a.ph), 0, Math.cos(a.ph)), Math.sin(now * 9 + a.ph) * 0.045 * amp));
      }
      place(a, cNow, qNow);
      if (a.mode === 'wait' && now >= a.fallAt) {   /* it lets go and falls, slowly, toward the water */
        const p0 = centerOf(a, new THREE.Vector3()), q0 = a.mesh.quaternion.clone();
        const out = vC.set(p0.x - view.cx, 0, p0.z - view.cz); if (out.lengthSq() < 1e-4) out.set(rnd(-1, 1), 0, rnd(-1, 1));
        out.normalize().multiplyScalar(rnd(0.1, 0.45));
        const qw = new THREE.Quaternion().setFromAxisAngle(vD.set(rnd(-1, 1), rnd(-0.4, 0.4), rnd(-1, 1)).normalize(), rnd(0.15, 0.45)).multiply(q0);
        a.pour = {p0, q0, pw: new THREE.Vector3(p0.x + out.x, 0.04, p0.z + out.z), qw, t0: now, d1: 1 + Math.sqrt(Math.max(0.1, p0.y)) * 0.95, d2: rnd(1.5, 2.1), swapped: false};
        a.mode = 'pour';
      }
    } else if (a.mode === 'pull' || a.mode === 'spring') {
      if (a.mode === 'spring') { a.pull *= Math.exp(-7 * dt); if (Math.abs(a.pull) < 0.002) { a.pull = 0; a.mode = 'home'; } }
      else {
        const lag = a.pullT - a.pull;
        if (Math.abs(lag) > STICK) a.slip = true;
        if (a.slip) { a.pull += lag * Math.min(1, dt * 16); if (Math.abs(a.pullT - a.pull) < 0.008) a.slip = false; }
        if (Math.abs(a.pull) >= a.L * OUT) { takeOut(a, now); continue; }
      }
      slotPose(a);
      const g = a.mode === 'pull' ? (a.slip ? 0.006 : 0.0025) * (0.4 + tension) : 0;
      cNow.copy(slotP).addScaledVector(vC.copy(X).applyQuaternion(slotQ), a.pull).add(vD.set(Math.sin(now * 53), Math.sin(now * 61 + 1), Math.sin(now * 47 + 2)).multiplyScalar(g));
      place(a, cNow, slotQ);
    } else if (a.mode === 'sink' || a.mode === 'fall') {
      /* slow fall: a little gravity, a little drift and tumble */
      a.v.y -= a.g * dt; a.v.multiplyScalar(1 - 0.15 * dt);
      a.p.addScaledVector(a.v, dt);
      const wl = a.w.length(); if (wl > 1e-6) { qTmp.setFromAxisAngle(vC.copy(a.w).divideScalar(wl), wl * dt); a.q.premultiply(qTmp); }
      place(a, a.p, a.q);
      const low = lowest(a);
      if (a.mode === 'fall') {
        const k = (now - a.t0) / FADE;
        setAlpha(a, Math.max(0, 1 - k));
        if (low < 0) { a.p.y -= low; a.v.set(0, 0, 0); a.w.multiplyScalar(0.9); }
        if (k >= 1) a.mode = 'gone';
      } else {
        if (!a.rippled && low <= 0) { a.rippled = true; ripple(a.p, now, 3); a.v.multiplyScalar(0.45); a.w.multiplyScalar(0.6); }   /* it breaks the surface, slows */
        /* and on down, right through, until it falls out of the bottom of the picture */
        const worldY = a.side === 'm' ? -a.p.y : a.p.y;
        if (a.side === 'm' ? worldY > view.ceil + 2.5 : worldY < view.floor - 2.5) { setAlpha(a, 0); a.mode = 'sunk'; }   /* out of the picture: the bottom, or from below, the top */
      }
    } else if (a.mode === 'float') {
      /* afloat: settling level, bobbing */
      a.w.multiplyScalar(Math.exp(-1.5 * dt)); a.v.multiplyScalar(Math.exp(-1.2 * dt)); a.v.y = 0;
      a.p.addScaledVector(a.v, dt);
      const wl = a.w.length(); if (wl > 1e-6) { qTmp.setFromAxisAngle(vC.copy(a.w).divideScalar(wl), wl * dt); a.q.premultiply(qTmp); }
      place(a, a.p, a.q);
      a.p.y += -lowest(a) + Math.sin((now - a.fT) * 1.3) * 0.012 - 0.06;
      place(a, a.p, a.q);
    } else if (a.mode === 'pour') {
      /* down to the waterline, gathering speed; through it; then up into its place on the other side, slowing */
      const P = a.pour, k1 = Math.min(1, (now - P.t0) / P.d1);
      if (!P.swapped) {
        const s = k1 * k1;
        cNow.lerpVectors(P.p0, P.pw, s); qNow.copy(P.q0).slerp(P.qw, smooth(0, 1, k1));
        place(a, cNow, qNow);
        if (k1 >= 1) { P.swapped = true; P.t1 = now; crossOver(a); ripple(vC.copy(P.pw), now, 1); if (a.next) { a.target = a.next; a.homeY = a.next.y; a.next = null; } }
      } else {
        const k2 = Math.min(1, (now - P.t1) / P.d2), s = 1 - (1 - k2) * (1 - k2);
        slotPose(a);
        cNow.lerpVectors(P.pw, slotP, s); cNow.y += Math.sin(k2 * PI) * 0.25; qNow.copy(P.qw).slerp(slotQ, smooth(0, 0.85, k2));
        place(a, cNow, qNow);
        if (k2 >= 1) { a.mode = 'home'; a.pour = null; }
      }
      pouring++;
    } else if (a.mode === 'rise') {
      const k = Math.min(1, Math.max(0, (now - a.t0) / a.dur)), s = k * k * (3 - 2 * k);
      slotPose(a);
      cNow.lerpVectors(a.c0, slotP, s); qNow.copy(a.q0).slerp(slotQ, s);
      place(a, cNow, qNow);
      setAlpha(a, a === removed ? 1 : Math.min(1, k * 1.6));
      if (k >= 1) { a.mode = 'home'; a.pull = 0; }
      rising++;
    }
    a.ghost.position.copy(a.mesh.position); a.ghost.quaternion.copy(a.mesh.quaternion);
  }
  if (state === 'rebuild' && !rising && !pouring && !arms.some(a => a.mode === 'wait') && now - tFlip > FLIP) {
    state = 'standing'; removed = null; roll = roll % (2 * PI);
    hint.classList.remove('off');
  }

  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i], age = now - r.t0;
    if (age < 0) continue;
    r.r.scale.setScalar(0.3 + age * 1.4);
    r.r.material.opacity = 0.55 * Math.max(0, 1 - age / 3);
    if (age > 3) { content.remove(r.r); r.r.material.dispose(); ripples.splice(i, 1); }
  }

  renderer.render(scene, camera);
});
}
