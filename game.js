import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/GLTFLoader.js';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';

const LEVELS = [
  { name: 'Soporte L',   file: 'assets/soporte.glb',   holes: [[-22,-13],[22,-13],[-22,13],[22,13]], z: 2,
    color: 0x8095ab, metalness: 0.78, roughness: 0.34, tex: 'brushed' },
  { name: 'Brida',       file: 'assets/brida.glb',     holes: [[-12,0],[12,0],[0,-12],[0,12]],      z: 2,
    color: 0xaab7c4, metalness: 0.84, roughness: 0.28, tex: 'machined' },
  { name: 'Engranaje',   file: 'assets/engranaje.glb', holes: [[0,0]],                               z: 2,
    color: 0x5f86b8, metalness: 0.88, roughness: 0.26, tex: 'machined' },
];
const SCREW_STYLE = { color: 0xdce3ec, metalness: 0.95, roughness: 0.18, tex: 'machined' };
const NUT_STYLE   = { color: 0xd6aa4f, metalness: 0.90, roughness: 0.28, tex: 'brushed' };

const el = id => document.getElementById(id);
const setMsg = (t, cls='') => { el('msg').textContent = t; el('msg').className = 'msg ' + cls; };
const tone = (freq, dur=0.12, type='sine') => {
  try {
    const ctx = tone.ctx || (tone.ctx = new (window.AudioContext||window.webkitAudioContext)());
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.09, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + dur);
  } catch {}
};

// ── Texturas procedurales (canvas, sin archivos externos) ──────────────────
function brushedTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0,0,512,512);
  for (let i = 0; i < 2600; i++) {
    const y = Math.random()*512, v = 90 + Math.random()*90;
    x.strokeStyle = `rgba(${v},${v},${v},${0.08 + Math.random()*0.18})`;
    x.lineWidth = 0.5 + Math.random()*1.2;
    x.beginPath(); x.moveTo(0,y); x.lineTo(512,y + (Math.random()-0.5)*2); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3,3);
  return t;
}
function machinedTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#808080'; x.fillRect(0,0,512,512);
  for (let r = 2; r < 380; r += 2.2) {
    const v = 110 + Math.sin(r*0.7)*25 + Math.random()*35;
    x.strokeStyle = `rgba(${v},${v},${v},0.22)`;
    x.lineWidth = 1;
    x.beginPath(); x.arc(256,256,r,0,Math.PI*2); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2,2);
  return t;
}
function benchTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#1b232d'; x.fillRect(0,0,512,512);
  for (let i = 0; i < 4000; i++) {
    const v = 22 + Math.random()*22;
    x.fillStyle = `rgba(${v},${v+6},${v+12},0.25)`;
    x.fillRect(Math.random()*512, Math.random()*512, 2, 2);
  }
  x.strokeStyle = 'rgba(120,145,170,0.10)'; x.lineWidth = 1;
  for (let p = 0; p <= 512; p += 32) {
    x.beginPath(); x.moveTo(p,0); x.lineTo(p,512); x.stroke();
    x.beginPath(); x.moveTo(0,p); x.lineTo(512,p); x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4,4);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const BRUSHED = brushedTexture(), MACHINED = machinedTexture();

function styleModel(root, st) {
  const tex = st.tex === 'machined' ? MACHINED : BRUSHED;
  root.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const m = o.material.clone();
    m.color.setHex(st.color);
    m.metalness = st.metalness;
    m.roughness = st.roughness;
    m.bumpMap = tex;
    m.bumpScale = 0.30;
    m.roughnessMap = tex;
    m.envMapIntensity = 1.15;
    o.material = m;
  });
}

// ── Renderer / escena / iluminación de estudio ──────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
el('app').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1117);
scene.fog = new THREE.FogExp2(0x0d1117, 0.0028);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(38, innerWidth/innerHeight, 0.1, 1000);
camera.up.set(0,0,1);
camera.position.set(85, -95, 78);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0,0,8);
controls.enableDamping = true; controls.dampingFactor = 0.07;
controls.minDistance = 45; controls.maxDistance = 220;
controls.update();

scene.add(new THREE.AmbientLight(0xffffff, 0.22));
scene.add(new THREE.HemisphereLight(0xddeeff, 0x1a2028, 0.40));

const key = new THREE.DirectionalLight(0xfff3e0, 3.3);
key.position.set(70, -90, 130);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.left = -80; key.shadow.camera.right = 80;
key.shadow.camera.top = 80; key.shadow.camera.bottom = -80;
key.shadow.camera.near = 10; key.shadow.camera.far = 320;
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.12; key.shadow.radius = 3;
scene.add(key);

const rim = new THREE.DirectionalLight(0x7fbaff, 1.35);
rim.position.set(-75, 65, 70);
scene.add(rim);

const glow = new THREE.PointLight(0x1db954, 30, 110, 2);
glow.position.set(0, 0, 38);
scene.add(glow);

// Mesa de trabajo con textura y sombras
const bench = new THREE.Mesh(
  new THREE.PlaneGeometry(320, 320),
  new THREE.MeshStandardMaterial({ map: benchTexture(), roughness: 0.88, metalness: 0.08 })
);
bench.rotation.x = -Math.PI / 2;
bench.position.z = -2.45;
bench.receiveShadow = true;
scene.add(bench);

const grid = new THREE.GridHelper(160, 16, 0x355064, 0x22313e);
grid.rotation.x = -Math.PI / 2;
grid.position.z = -2.4;
grid.material.transparent = true; grid.material.opacity = 0.35;
scene.add(grid);

// Sombra de contacto bajo la pieza
const contact = new THREE.Mesh(
  new THREE.CircleGeometry(46, 48),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false })
);
contact.rotation.x = -Math.PI / 2;
contact.position.z = -2.38;
scene.add(contact);

// ── Cargar modelos Sculta (.glb) ───────────────────────────────────────────
const loader = new GLTFLoader();
const loadGLB = (path) => new Promise((res, rej) => loader.load(path, g => res(g.scene), undefined, rej));
const [models, screwModel, nutModel] = await Promise.all([
  Promise.all(LEVELS.map(l => loadGLB(l.file))),
  loadGLB('assets/tornillo.glb'),
  loadGLB('assets/tuerca.glb'),
]);
// glTF 2.0 exporta en metros; el juego trabaja en mm (×1000) y Z-up.
for (const m of [...models, screwModel, nutModel]) {
  m.rotation.x = -Math.PI / 2;
  m.scale.setScalar(1000);
}
models.forEach((m, i) => styleModel(m, LEVELS[i]));
styleModel(screwModel, SCREW_STYLE);
styleModel(nutModel, NUT_STYLE);

let level = 0, score = 0, lives = 8, filled = [], anims = [], ringList = [];
let ghost, baseGroup, guide, targetRing, cursor = new THREE.Vector2(0,0), playing = false;

function hud() {
  const L = LEVELS[level];
  el('lvl').textContent = `${level+1} / ${LEVELS.length}`;
  el('piece').textContent = L.name;
  el('holes').textContent = `${filled.length} / ${L.holes.length}`;
  el('score').textContent = score;
  el('lives').textContent = '●'.repeat(lives) + '○'.repeat(8 - lives);
}

function clearScene() {
  if (baseGroup) scene.remove(baseGroup);
  if (ghost) scene.remove(ghost);
  if (guide) scene.remove(guide);
  for (const r of ringList) scene.remove(r);
  anims = []; ringList = []; filled = [];
}

function loadLevel(i) {
  clearScene();
  level = i;
  const L = LEVELS[i];
  baseGroup = new THREE.Group();
  baseGroup.add(models[i].clone(true));
  scene.add(baseGroup);

  for (const [hx, hy] of L.holes) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.8, 0.42, 10, 32),
      new THREE.MeshStandardMaterial({ color: 0x1db954, emissive: 0x0d8a38, emissiveIntensity: 0.9,
        metalness: 0.3, roughness: 0.3 })
    );
    ring.rotation.x = -Math.PI/2;
    ring.position.set(hx, hy, L.z + 0.3);
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1.8, 24),
      new THREE.MeshBasicMaterial({ color: 0x07150c, transparent: true, opacity: 0.85 })
    );
    disc.rotation.x = -Math.PI/2;
    disc.position.set(hx, hy, L.z + 0.28);
    g.add(ring, disc);
    g.userData = { ring, disc, hx, hy, done: false };
    scene.add(g);
    ringList.push(g);
  }

  ghost = screwModel.clone(true);
  ghost.traverse(o => { if (o.isMesh) o.material = o.material.clone(); });
  ghost.position.set(cursor.x, cursor.y, 34);
  scene.add(ghost);

  guide = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 32, 8),
    new THREE.MeshBasicMaterial({ color: 0x1db954, transparent: true, opacity: 0.6 })
  );
  guide.rotation.x = Math.PI/2;
  scene.add(guide);

  hud();
  setMsg(`${L.name}: acerca el tornillo a un agujero verde y haz clic`);
}

function nearestHole(x, y) {
  let best = -1, dist = Infinity;
  LEVELS[level].holes.forEach(([hx,hy], idx) => {
    if (filled.includes(idx)) return;
    const d = Math.hypot(x-hx, y-hy);
    if (d < dist) { dist = d; best = idx; }
  });
  return { idx: best, dist };
}

function sparks(x, y, z, color=0xffd166) {
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 6, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true })
    );
    s.position.set(x,y,z);
    scene.add(s);
    const a = Math.random()*Math.PI*2, sp = 12 + Math.random()*18;
    anims.push({ obj:s, t:0, dur:0.55, vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, vz:12+Math.random()*22, spark:true });
  }
  const pulse = new THREE.Mesh(
    new THREE.TorusGeometry(2.4, 0.35, 8, 28),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9 })
  );
  pulse.rotation.x = -Math.PI/2;
  pulse.position.set(x,y,z+0.4);
  scene.add(pulse);
  anims.push({ obj:pulse, t:0, dur:0.5, pulse:true });
}

function screwAt() {
  if (!playing || !ghost) return;
  const L = LEVELS[level];
  const { idx, dist } = nearestHole(cursor.x, cursor.y);

  if (idx >= 0 && dist < 7.5) {
    const [hx, hy] = L.holes[idx];
    filled.push(idx);
    const pts = 100 + Math.round(Math.max(0, 1 - dist/7.5) * 50);
    score += pts;
    ringList[idx].userData.done = true;
    ringList[idx].userData.ring.material.color.setHex(0xffd166);
    ringList[idx].userData.ring.material.emissive.setHex(0x8a6410);
    ringList[idx].userData.disc.visible = false;
    tone(880, 0.14, 'triangle');
    setTimeout(() => tone(1320, 0.1, 'triangle'), 90);
    setMsg(`✓ M3 atornillado (±${dist.toFixed(1)} mm) · +${pts} pts`, 'ok');
    sparks(hx, hy, L.z + 1);

    const screw = screwModel.clone(true);
    screw.position.set(hx, hy, 34);
    scene.add(screw);
    anims.push({ obj: screw, t:0, dur:0.45, from:34, to:L.z - 1, x:hx, y:hy, spin:true });

    const nut = nutModel.clone(true);
    nut.position.set(hx, hy, -3.4);
    scene.add(nut);

    hud();
    if (filled.length === L.holes.length) {
      playing = false;
      setTimeout(() => {
        tone(660, 0.2); setTimeout(() => tone(990, 0.3), 160);
        if (level + 1 < LEVELS.length) loadLevel(level + 1);
        else finish(true);
        playing = true;
      }, 1100);
    }
  } else if (idx >= 0 && dist < 11) {
    // «Casi»: no cuesta intento y dice hacia dónde corregir
    const [hx, hy] = L.holes[idx];
    tone(440, 0.09, 'sine');
    setMsg(`¡Casi! a ${dist.toFixed(1)} mm · muévete ${(hx-cursor.x).toFixed(0)} en X, ${(hy-cursor.y).toFixed(0)} en Y`, 'ok');
  } else {
    lives--;
    tone(170, 0.22, 'sawtooth');
    setMsg('✗ Fuera de agujero · ¡ajusta la posición!', 'err');
    const bad = screwModel.clone(true);
    bad.position.set(cursor.x, cursor.y, 32);
    bad.rotation.z = 0.5;
    scene.add(bad);
    anims.push({ obj:bad, t:0, dur:0.6, from:32, to:-18, x:cursor.x, y:cursor.y, spin:false, bad:true });
    hud();
    if (lives <= 0) finish(false);
  }
}

function finish(win) {
  playing = false;
  el('overlay').classList.remove('hidden');
  el('overlay').querySelector('h2').textContent = win ? '¡TALLER COMPLETADO!' : 'SE ACABARON LOS INTENTOS';
  el('overlay').querySelector('p').innerHTML = win
    ? `Atornillaste todas las piezas con <b>${score} puntos</b>.<br/>Modelos 3D texturizados generados con Sculta 0.6.0.`
    : `Puntuación: <b>${score} puntos</b>.<br/>Prueba otra vez con más precisión.`;
  el('start').textContent = 'Jugar otra vez';
}

const ray = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0,0,1), -34);
const pointer = new THREE.Vector2(), hit = new THREE.Vector3();
function onPointer(e) {
  pointer.x = (e.clientX/innerWidth)*2 - 1;
  pointer.y = -(e.clientY/innerHeight)*2 + 1;
  ray.setFromCamera(pointer, camera);
  if (ray.ray.intersectPlane(plane, hit)) {
    cursor.x = THREE.MathUtils.clamp(hit.x, -42, 42);
    cursor.y = THREE.MathUtils.clamp(hit.y, -34, 34);
  }
}
renderer.domElement.addEventListener('pointermove', onPointer);
renderer.domElement.addEventListener('pointerdown', e => { if (e.button === 0) { onPointer(e); screwAt(); } });
addEventListener('keydown', e => {
  if (e.code === 'Space') { e.preventDefault(); screwAt(); }
  const s = 1.2;
  if (e.key === 'ArrowLeft' || e.key === 'a') cursor.x -= s;
  if (e.key === 'ArrowRight' || e.key === 'd') cursor.x += s;
  if (e.key === 'ArrowDown' || e.key === 's') cursor.y -= s;
  if (e.key === 'ArrowUp' || e.key === 'w') cursor.y += s;
});
addEventListener('resize', () => {
  camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
el('start').onclick = () => { el('overlay').classList.add('hidden'); score=0; lives=8; playing=true; loadLevel(0); };
el('restart').onclick = () => { el('overlay').classList.add('hidden'); score=0; lives=8; playing=true; loadLevel(0); };

if (location.search.includes('autostart')) {
  el('overlay').classList.add('hidden');
  score = 0; lives = 5; playing = true;
}
// Solo lectura: permite a pruebas automatizadas proyectar agujeros a pantalla.
window.__m3 = { camera, LEVELS, nearestHole, hud, get level() { return level; }, get filled() { return filled; } };

loadLevel(0);

const clock = new THREE.Clock();
function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  controls.update();

  if (ghost && playing) {
    const { idx, dist } = nearestHole(cursor.x, cursor.y);
    const ok = idx >= 0 && dist < 7.5;
    // Imán: el tornillo se alinea solo con el agujero cercano
    let gx = cursor.x, gy = cursor.y;
    if (ok) {
      const [hx, hy] = LEVELS[level].holes[idx];
      gx += (hx - gx) * 0.55;
      gy += (hy - gy) * 0.55;
    }
    ghost.position.set(gx, gy, 34 + Math.sin(performance.now()*0.004)*0.8);
    ghost.rotation.z = performance.now() * 0.001;
    ghost.traverse(o => {
      if (o.isMesh && o.material?.emissive) {
        o.material.emissive.setHex(ok ? 0x1db954 : 0x223040);
        o.material.emissiveIntensity = ok ? 0.6 : 0.12;
      }
    });
    guide.visible = ok;
    if (idx >= 0 && !ok && dist < 11) setMsg(`Casi… ${dist.toFixed(1)} mm, acércate un poco más`);
    if (ok) {
      const [hx,hy] = LEVELS[level].holes[idx];
      guide.position.set((cursor.x+hx)/2, (cursor.y+hy)/2, 18);
      guide.material.color.setHex(0x1db954);
      ringList[idx].userData.ring.scale.setScalar(1.15 + Math.sin(performance.now()*0.01)*0.1);
    }
    ringList.forEach((g, i) => {
      if (i !== idx || !g.userData.done) g.userData.ring.scale.setScalar(1);
    });
  }

  for (let i = anims.length - 1; i >= 0; i--) {
    const a = anims[i];
    a.t += dt;
    const k = Math.min(a.t / a.dur, 1);
    const ease = 1 - Math.pow(1 - k, 3);
    if (a.spark) {
      a.obj.position.x += a.vx * dt;
      a.obj.position.y += a.vy * dt;
      a.obj.position.z += (a.vz - 90*a.t) * dt;
      a.obj.material.opacity = 1 - k;
      a.obj.scale.setScalar(1 - k*0.7);
    } else if (a.pulse) {
      a.obj.scale.setScalar(1 + k*2.5);
      a.obj.material.opacity = 0.9 * (1 - k);
    } else {
      a.obj.position.set(a.x, a.y, a.from + (a.to - a.from) * ease);
      if (a.spin) a.obj.rotation.z = k * Math.PI * 10;
      if (a.bad) { a.obj.rotation.x = k * 1.5; a.obj.scale.setScalar(1 - k); }
    }
    if (k >= 1) {
      if (a.spark || a.pulse || a.bad) scene.remove(a.obj);
      anims.splice(i, 1);
    }
  }
  renderer.render(scene, camera);
}
tick();