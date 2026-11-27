/* 3D: granulat → spienianie → formowanie → gotowa kształtka (scroll) + 3D kształtka na pierwszym ekranie.
   Three.js z CDN (importmap w index.html). */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const seg = (v, a, b) => clamp((v - a) / (b - a));
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeIn = t => t * t;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const isNarrow = () => innerWidth < 900;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- деталь: вкладка-ложемент (дно + рамка з гніздами) ---------- */
const PART = { w: 6, d: 3.4, base: .38, h: 1.3, r: .35 };
const POCKETS = [ // x, z (центр), w, d, r — у системі деталі (центр 0,0)
  { x: -1.35, z: 0, w: 2.2, d: 2.0, r: .25 },
  { x: 1.45, z: -.55, w: 1.8, d: .95, r: .2 },
  { x: 1.45, z: .82, w: 1.8, d: .62, r: .18 }
];
function rrShape(s, x, y, w, h, r) {
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
}
function inRR(px, pz, x, z, w, d, r) { // точка в заокругленому прямокутнику з центром x,z
  const dx = Math.max(Math.abs(px - x) - (w / 2 - r), 0), dz = Math.max(Math.abs(pz - z) - (d / 2 - r), 0);
  return dx * dx + dz * dz <= r * r;
}
const inOuter = (x, z) => inRR(x, z, 0, 0, PART.w, PART.d, PART.r);
const inPocket = (x, z) => POCKETS.some(p => inRR(x, z, p.x, p.z, p.w, p.d, p.r));

function beadTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#9aa6ae'; g.fillRect(0, 0, 1024, 1024);
  const s = 1024 / 12; seed = 5;
  const dots = [];
  for (let row = -1; row < 15; row++) for (let col = -1; col < 14; col++) {
    dots.push([col * s + (row % 2 ? s / 2 : 0) + (rnd() - .5) * s * .2, row * s * .866 + (rnd() - .5) * s * .2, s * (.55 + rnd() * .08)]);
  }
  for (const [x, y, r] of dots) for (const ox of [-1024, 0, 1024]) for (const oy of [-1024, 0, 1024]) {
    const X = x + ox, Y = y + oy; if (X < -r || X > 1024 + r || Y < -r || Y > 1024 + r) continue;
    const gr = g.createRadialGradient(X - r * .2, Y - r * .25, r * .1, X, Y, r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(.75, '#e9eef1'); gr.addColorStop(1, '#a9b4bb');
    g.fillStyle = gr; g.beginPath(); g.arc(X, Y, r, 0, 6.283); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(.55, .55); t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makePart(tex) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, bumpMap: tex, bumpScale: 2.2, roughness: .78, metalness: 0 });
  const g = new THREE.Group();
  const outer = new THREE.Shape(); rrShape(outer, -PART.w / 2, -PART.d / 2, PART.w, PART.d, PART.r);
  const base = new THREE.ExtrudeGeometry(outer, { depth: PART.base, bevelEnabled: true, bevelThickness: .04, bevelSize: .04, bevelSegments: 3, curveSegments: 10 });
  const frame = new THREE.Shape(); rrShape(frame, -PART.w / 2, -PART.d / 2, PART.w, PART.d, PART.r);
  POCKETS.forEach(p => { const h = new THREE.Path(); rrShape(h, p.x - p.w / 2, -p.z - p.d / 2, p.w, p.d, p.r); frame.holes.push(h); }); // shape y = -z
  const fr = new THREE.ExtrudeGeometry(frame, { depth: PART.h - PART.base, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 3, curveSegments: 10 });
  [base, fr].forEach((geo, i) => {
    geo.rotateX(-Math.PI / 2); // shape XY → XZ, extrude → +Y
    const m = new THREE.Mesh(geo, mat);
    if (i === 1) m.position.y = PART.base;
    g.add(m);
  });
  g.userData.mat = mat;
  return g;
}

function envFor(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  return pm.fromScene(new RoomEnvironment(), .04).texture;
}

/* ================= STORY ================= */
function initStory() {
  const sec = document.getElementById('process');
  const cv = document.getElementById('beadCanvas');
  if (!sec || !cv) return;
  const steps = [...document.querySelectorAll('#storySteps li')];
  const bar = document.getElementById('storyBar');
  const done = document.getElementById('storyDone');
  const tag = document.getElementById('storyTag');

  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, isNarrow() ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.environment = envFor(renderer);
  const cam = new THREE.PerspectiveCamera(32, 1, .1, 100);

  scene.add(new THREE.HemisphereLight(0xcfe9ff, 0x0b2a3d, .6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(5, 9, 6); scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fd3f7, 1.4); rim.position.set(-6, 3, -6); scene.add(rim);

  const tex = beadTexture();
  const world = new THREE.Group(); scene.add(world);
  const cy = -PART.h / 2; // деталь по центру по висоті
  world.position.y = cy;

  // м'яка тінь під деталлю
  const shC = document.createElement('canvas'); shC.width = shC.height = 128;
  const sg = shC.getContext('2d'); const rg = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(0,0,0,.55)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = rg; sg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(PART.w * 1.6, PART.d * 2.1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shC), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -.9; world.add(shadow);

  // готова деталь
  const pivot = new THREE.Group(); world.add(pivot);
  const part = makePart(tex); part.position.y = 0; pivot.add(part);
  const pmat = part.userData.mat; pmat.transparent = true; pmat.opacity = 0;

  // гранули
  const step = isNarrow() ? .2 : .16, r1 = step * .64;
  const pts = [];
  seed = 9;
  for (let y = step * .5; y < PART.h; y += step * .82)
    for (let x = -PART.w / 2 + step * .5; x < PART.w / 2; x += step)
      for (let z = -PART.d / 2 + step * .5; z < PART.d / 2; z += step) {
        const jx = x + (rnd() - .5) * step * .25, jz = z + (rnd() - .5) * step * .25, jy = y + (rnd() - .5) * step * .2;
        if (!inOuter(jx, jz)) continue;
        if (jy > PART.base && inPocket(jx, jz)) continue;
        pts.push({ x: jx, y: jy, z: jz, k: .8 + rnd() * .4, ph: rnd() * 6.28, sx: (rnd() - .5) * .25, sz: (rnd() - .5) * .25, d: 0 });
      }
  // знизу вгору
  pts.forEach(p => p.order = p.y + rnd() * .35);
  [...pts].sort((a, b) => a.order - b.order).forEach((p, i, a) => p.d = i / a.length);
  const beadMat = new THREE.MeshStandardMaterial({ color: 0xdfe8ee, roughness: .45, metalness: 0, transparent: true, opacity: 1, envMapIntensity: .8 });
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), beadMat, pts.length);
  beads.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  world.add(beads);

  // форма: дві півформи зі сталі (напівпрозорі, щоб бачити всередині)
  const MW = PART.w + 1.3, MD = PART.d + 1.3, split = PART.h * .62, MB = .7, MT = .6;
  const moldMat = new THREE.MeshStandardMaterial({ color: 0x8b9ca8, metalness: .85, roughness: .32, transparent: true, opacity: .32, depthWrite: false, emissive: 0xed6923, emissiveIntensity: 0 });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0xbfe6f7, transparent: true, opacity: .75 });
  function half(h) {
    const g = new THREE.Group();
    const geo = new THREE.BoxGeometry(MW, h, MD);
    g.add(new THREE.Mesh(geo, moldMat));
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat));
    return g;
  }
  const botH = split + MB, topH = PART.h - split + MT;
  const moldBot = half(botH); moldBot.position.y = split - botH / 2; world.add(moldBot);
  const moldTop = half(topH); moldTop.position.y = split + topH / 2; world.add(moldTop);

  // лійка + труба
  const hopper = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x9fb0bb, metalness: .9, roughness: .3 });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(1.1, .16, 1.2, 32, 1, true), metal); cone.position.y = PART.h + MT + 1.7; hopper.add(cone);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, 1.15, 20, 1, true), metal); pipe.position.y = PART.h + MT + .55; hopper.add(pipe);
  metal.side = THREE.DoubleSide; metal.transparent = true;
  // гранулят у лійці
  const heap = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xe6eef3, roughness: .5, transparent: true }), 140);
  { const m = new THREE.Matrix4(); seed = 4; for (let i = 0; i < 140; i++) { const t = rnd(), a = rnd() * 6.28, rr = rnd() * (1 - t * .7) * .95; m.compose(new THREE.Vector3(Math.cos(a) * rr, PART.h + MT + 2.15 - t * .5, Math.sin(a) * rr), new THREE.Quaternion(), new THREE.Vector3(.05, .05, .05)); heap.setMatrixAt(i, m); } }
  hopper.add(heap);
  world.add(hopper);

  // пара
  const stC = document.createElement('canvas'); stC.width = stC.height = 64;
  const s2 = stC.getContext('2d'); const sr = s2.createRadialGradient(32, 32, 0, 32, 32, 32); sr.addColorStop(0, 'rgba(255,255,255,1)'); sr.addColorStop(1, 'rgba(255,255,255,0)'); s2.fillStyle = sr; s2.fillRect(0, 0, 64, 64);
  const steamN = 70, steamGeo = new THREE.BufferGeometry(), steamPos = new Float32Array(steamN * 3), steamSeed = [];
  for (let i = 0; i < steamN; i++) steamSeed.push({ a: rnd() * 6.28, o: rnd(), s: .5 + rnd() * .8 });
  steamGeo.setAttribute('position', new THREE.BufferAttribute(steamPos, 3));
  const steamMat = new THREE.PointsMaterial({ size: 1.1, map: new THREE.CanvasTexture(stC), transparent: true, depthWrite: false, opacity: 0, sizeAttenuation: true });
  const steam = new THREE.Points(steamGeo, steamMat); world.add(steam);

  /* ---------- layout ---------- */
  let W = 0, H = 0;
  function resize() {
    const r = cv.getBoundingClientRect(); W = r.width; H = r.height;
    if (!W || !H) return;
    renderer.setSize(W, H, false);
    cam.aspect = W / H;
    const vf = THREE.MathUtils.degToRad(cam.fov) / 2;
    const hw = MW * .62, hh = 3.4;
    cam.userData.dist = Math.max(hh / Math.tan(vf), hw / (Math.tan(vf) * cam.aspect)) + 1.5;
    cam.updateProjectionMatrix();
  }

  /* ---------- frame ---------- */
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
  let p = 0, target = 0, lastP = -1;
  function frame(t) {
    const fill = seg(p, .02, .30), expand = seg(p, .32, .55), fuse = seg(p, .55, .68), open = seg(p, .68, .84), spin = seg(p, .74, 1);
    const heat = Math.sin(Math.PI * seg(p, .30, .70));
    // камера по колу
    const ang = -.75 + p * 1.1 + (open > 0 ? 0 : 0), elev = .62 - p * .28;
    const dist = cam.userData.dist * (1 + easeOut(open) * .04);
    cam.position.set(Math.sin(ang) * Math.cos(elev) * dist, Math.sin(elev) * dist, Math.cos(ang) * Math.cos(elev) * dist);
    cam.lookAt(0, .6 - easeOut(open) * .5, 0);

    // лійка
    const hop = 1 - seg(p, .28, .36);
    hopper.visible = hop > 0.01; metal.opacity = hop; heap.material.opacity = hop;
    heap.scale.setScalar(1); heap.position.y = -fill * .35;

    // форма
    const o = easeIn(open);
    moldTop.position.y = split + topH / 2 + o * 4.5;
    moldBot.position.y = split - botH / 2 - o * 4.5;
    const ma = 1 - seg(open, .35, 1);
    moldMat.opacity = .32 * ma; edgeMat.opacity = .75 * ma;
    moldMat.emissiveIntensity = heat * .55;
    moldTop.visible = moldBot.visible = ma > 0.01;

    // пара
    steamMat.opacity = heat * .55;
    for (let i = 0; i < steamN; i++) {
      const s = steamSeed[i], life = (t * .3 * s.s + s.o) % 1;
      const rr = Math.max(MW, MD) * .55 + life * .8;
      steamPos[i * 3] = Math.cos(s.a) * rr * (MW / Math.max(MW, MD));
      steamPos[i * 3 + 1] = PART.h * .3 + life * 2.6;
      steamPos[i * 3 + 2] = Math.sin(s.a) * rr * (MD / Math.max(MW, MD));
    }
    steamGeo.attributes.position.needsUpdate = true;

    // гранули
    const r0 = r1 * .32, er = ease(expand), wob = expand > 0 && expand < 1;
    const top = PART.h + MT + 1.1;
    beadMat.opacity = 1 - seg(fuse, .3, 1);
    beads.visible = beadMat.opacity > .01;
    beadMat.color.setRGB(.86 + er * .12, .9 + er * .08, .93 + er * .06);
    if (beads.visible && (p !== lastP || wob)) {
      for (let i = 0; i < pts.length; i++) {
        const b = pts[i];
        const l = seg(fill, b.d * .8, b.d * .8 + .2);
        let x = b.x, y = b.y, z = b.z, sc = r0 * b.k + (r1 * (.94 + b.k * .06) - r0 * b.k) * er;
        if (l <= 0) { sc = 0; }
        else if (l < 1) {
          const entry = PART.h + .05;
          if (l < .4) { x = b.sx; z = b.sz; y = top + (entry - top) * easeIn(l / .4); }
          else { const k = (l - .4) / .6; x = b.sx + (b.x - b.sx) * easeOut(k); z = b.sz + (b.z - b.sz) * easeOut(k); y = entry + (b.y - entry) * easeIn(k); }
        }
        if (wob) { x += Math.sin(t * 3 + b.ph) * r1 * .06; y += Math.cos(t * 2.6 + b.ph) * r1 * .06; }
        M.compose(V.set(x, y, z), Q, S.setScalar(sc)); beads.setMatrixAt(i, M);
      }
      beads.instanceMatrix.needsUpdate = true;
    }

    // деталь
    pmat.opacity = seg(fuse, 0, .7);
    part.visible = pmat.opacity > .01;
    pmat.transparent = pmat.opacity < 1; pmat.depthWrite = !pmat.transparent;
    const lift = easeOut(open);
    pivot.position.y = lift * .5;
    pivot.rotation.y = ease(spin) * Math.PI * 1.25 + (spin > 0 ? Math.sin(t * .6) * .05 : 0);
    pivot.rotation.x = lift * .22;
    shadow.material.opacity = .25 + lift * .5;

    renderer.render(scene, cam);
    lastP = p;

    // UI
    const idx = p < .31 ? 0 : p < .55 ? 1 : p < .72 ? 2 : 3;
    steps.forEach((li, i) => { li.classList.toggle('on', i === idx); li.classList.toggle('past', i < idx); });
    if (bar) bar.style.width = (p * 100).toFixed(1) + '%';
    if (done) done.classList.toggle('on', p > .93);
    if (tag) tag.classList.toggle('on', p > .82);
  }

  const progress = () => { const r = sec.getBoundingClientRect(); return clamp(-r.top / (sec.offsetHeight - innerHeight)); };
  let raf = 0, visible = false, last = performance.now();
  function loop(now) {
    raf = 0;
    if (!visible) return;
    const dt = Math.min(64, now - last); last = now;
    p += (target - p) * Math.min(1, dt / 110);
    if (Math.abs(target - p) < .0004) p = target;
    frame(now / 1000);
    const live = p !== target || (p > .3 && p < .7) || (p > .74);
    if (live) raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  addEventListener('scroll', () => { target = progress(); kick(); }, { passive: true });
  addEventListener('resize', () => { resize(); lastP = -1; kick(); });
  new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) { target = progress(); kick(); } }, { rootMargin: '100px' }).observe(sec);
  resize(); target = p = progress(); frame(0);
  window.__story = { set: v => { target = p = v; lastP = -1; frame(performance.now() / 1000); } }; // для скриншотів
}

/* ================= HERO ================= */
function initHero() {
  const cv = document.getElementById('hero3d');
  if (!cv) return;
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene(); scene.environment = envFor(renderer);
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 100);
  scene.add(new THREE.HemisphereLight(0xd8efff, 0x06304a, .7));
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(4, 8, 6); scene.add(key);
  const rimL = new THREE.DirectionalLight(0xed6923, 1.1); rimL.position.set(-6, 1, -4); scene.add(rimL);

  const part = makePart(beadTexture());
  const pivot = new THREE.Group(); scene.add(pivot);
  part.position.y = -PART.h / 2; pivot.add(part);

  // гранули, що літають навколо
  const N = isNarrow() ? 26 : 46;
  const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshStandardMaterial({ color: 0xf1f6f9, roughness: .4 }), N);
  const F = []; seed = 21;
  for (let i = 0; i < N; i++) F.push({ a: rnd() * 6.28, r: 3.6 + rnd() * 2.8, y: (rnd() - .5) * 4.5, s: .06 + rnd() * .16, v: .08 + rnd() * .18, ph: rnd() * 6 });
  scene.add(fl);

  let W = 0, H = 0, mx = 0, my = 0, tx = 0, ty = 0, vis = true;
  function resize() {
    const r = cv.getBoundingClientRect(); W = r.width; H = r.height; if (!W || !H) return;
    renderer.setSize(W, H, false); cam.aspect = W / H;
    const vf = THREE.MathUtils.degToRad(cam.fov) / 2;
    cam.position.set(0, 3.2, Math.max(3.2 / Math.tan(vf), 4.6 / (Math.tan(vf) * cam.aspect)) + 2);
    cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();
  addEventListener('pointermove', e => { tx = (e.clientX / innerWidth - .5); ty = (e.clientY / innerHeight - .5); }, { passive: true });
  new IntersectionObserver(e => { vis = e[0].isIntersecting; if (vis) requestAnimationFrame(tick); }).observe(cv);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3();
  function tick(now) {
    if (!vis) return;
    const t = now / 1000;
    mx += (tx - mx) * .05; my += (ty - my) * .05;
    pivot.rotation.y = (reduced ? .6 : t * .28) + mx * .6;
    pivot.rotation.x = .18 + my * .25 + Math.sin(t * .7) * .04;
    pivot.position.y = Math.sin(t * .9) * .12;
    for (let i = 0; i < N; i++) {
      const f = F[i], a = f.a + (reduced ? 0 : t * f.v * .3);
      M.compose(V.set(Math.cos(a) * f.r, f.y + Math.sin(t * f.v * 3 + f.ph) * .3, Math.sin(a) * f.r * .7 - 1), Q, S.setScalar(f.s)); fl.setMatrixAt(i, M);
    }
    fl.instanceMatrix.needsUpdate = true;
    renderer.render(scene, cam);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

try { initHero(); } catch (e) { console.warn('hero3d', e); }
try { initStory(); } catch (e) { console.warn('story3d', e); }
