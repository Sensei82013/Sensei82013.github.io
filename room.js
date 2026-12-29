// Home page: a living-room corner where every object is a page. Hovering one shows its title and
// description in the left column, clicking opens it. Without WebGL or JavaScript the same links
// stay on the page as a plain list of cards.
const main = document.querySelector('.room');
const stage = main?.querySelector('.room-canvas');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const vendor = './projects/musical-flyback/showcase/vendor/';

const links = new Map([...main.querySelectorAll('[data-item]')].map((a) => [a.dataset.item, a]));
const card = {
  root: main.querySelector('.room-card'), kind: main.querySelector('.room-card-kind'),
  title: main.querySelector('.room-card-title'), text: main.querySelector('.room-card-text'),
  open: main.querySelector('.room-card-open'),
};
const more = main.querySelector('.room-more');

if (stage) start().catch((err) => { console.warn('3D room unavailable:', err); main.classList.remove('room-live'); });

async function start() {
  const [THREE, { RoomEnvironment }] = await Promise.all([
    import(`${vendor}three.module.min.js`), import(`${vendor}RoomEnvironment.js`),
  ]);
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);

  scene.add(new THREE.HemisphereLight('#fff6e8', '#b9a48c', 0.9));
  const sun = new THREE.DirectionalLight('#fff1dc', 2.4);
  sun.position.set(6.5, 7.5, 5);
  sun.target.position.set(2.2, 0.8, 1.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 });
  scene.add(sun, sun.target);

  // ---- helpers
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...o });
  const shade = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };
  const box = (w, h, d, m, x = 0, y = 0, z = 0) => { const b = shade(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)); b.position.set(x, y, z); return b; };
  const cyl = (rt, rb, h, m, x = 0, y = 0, z = 0, seg = 28) => { const c = shade(new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m)); c.position.set(x, y, z); return c; };
  const group = (x, y, z, ...kids) => { const g = new THREE.Group(); g.position.set(x, y, z); g.add(...kids); return g; };
  const canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  };
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const loader = new THREE.TextureLoader();
  const photo = (src, w, h) => {
    const m = new THREE.MeshBasicMaterial({ color: '#d9d4cc', toneMapped: false });
    loader.load(src, (t) => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const a = t.image.width / t.image.height, f = w / h; // cover-crop to the frame
      if (a > f) { t.repeat.x = f / a; t.offset.x = (1 - t.repeat.x) / 2; } else { t.repeat.y = a / f; t.offset.y = (1 - t.repeat.y) / 2; }
      m.map = t; m.color.set('#fff'); m.needsUpdate = true; dirty = true;
    });
    return m;
  };

  // ---- the room shell
  const W = 5, D = 3.4, H = 3.1, T = 0.14;
  const wood = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#c69c6d'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `hsl(${28 + rnd() * 6} ${38 + rnd() * 10}% ${56 + rnd() * 9}%)`; g.fillRect(0, i * 64, w, 63);
      for (let k = 0; k < 14; k++) { g.fillStyle = `rgb(90 55 25 / ${0.04 + rnd() * 0.06})`; g.fillRect(0, i * 64 + rnd() * 60, w, 1 + rnd() * 2); }
      g.fillStyle = 'rgb(70 40 20 / .35)'; g.fillRect(((i * 197) % 512), i * 64, 2, 63);
    }
  });
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(2.5, 2.5);
  const wallMat = mat('#efe9df', { roughness: 0.95 }), edge = mat('#d8cfc2', { roughness: 0.9 });
  const room = new THREE.Group();
  room.add(
    box(W + T, T, D + T, [edge, edge, mat('#fff', { map: wood, roughness: 0.6 }), edge, edge, edge], (W - T) / 2, -T / 2, (D - T) / 2),
    box(W + T, H, T, wallMat, (W - T) / 2, H / 2, -T / 2),
    box(T, H, D, wallMat, -T / 2, H / 2, D / 2),
    box(W, 0.09, 0.025, mat('#fbf8f3'), W / 2, 0.045, 0.0125), box(0.025, 0.09, D, mat('#fbf8f3'), 0.0125, 0.045, D / 2),
  );
  const rug = shade(new THREE.Mesh(new THREE.CircleGeometry(1.1, 48), mat('#7d8f86', { roughness: 1 })), false);
  rug.rotation.x = -Math.PI / 2; rug.position.set(2.7, 0.006, 1.95);
  const rugIn = rug.clone(); rugIn.material = mat('#e7dfd1', { roughness: 1 }); rugIn.scale.setScalar(0.82); rugIn.position.y = 0.009;
  room.add(rug, rugIn);

  // furniture: sideboard and two wall shelves
  const oak = mat('#b98954', { roughness: 0.55 }), dark = mat('#3b3a3d', { roughness: 0.5 });
  const sb = group(2.45, 0, 0.32, box(2.9, 0.56, 0.6, oak, 0, 0.47, 0), box(2.96, 0.04, 0.64, mat('#a97a48', { roughness: 0.5 }), 0, 0.77, 0));
  for (const x of [-1.3, 1.3]) for (const z of [-0.22, 0.22]) sb.add(cyl(0.025, 0.02, 0.19, dark, x, 0.095, z, 10));
  for (const x of [-0.97, 0, 0.97]) sb.add(box(0.93, 0.48, 0.012, mat('#c4935c', { roughness: 0.5 }), x, 0.47, 0.305), cyl(0.014, 0.014, 0.02, dark, x + 0.36, 0.5, 0.32, 10).rotateX(Math.PI / 2));
  room.add(sb);
  const shelf = (x, y, w) => room.add(box(w, 0.045, 0.34, oak, x, y, 0.17), box(0.03, 0.14, 0.24, dark, x - w / 2 + 0.2, y - 0.09, 0.13), box(0.03, 0.14, 0.24, dark, x + w / 2 - 0.2, y - 0.09, 0.13));
  shelf(2.35, 1.5, 2.0); shelf(3.0, 2.2, 2.0);

  // dressing: plant, floor lamp, shelf bits
  const leaf = mat('#4f7f58', { roughness: 0.8 });
  const plant = group(0.36, 0, 2.95, cyl(0.2, 0.15, 0.36, mat('#d9d2c6'), 0, 0.18, 0));
  for (let i = 0; i < 9; i++) {
    const l = shade(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), leaf)); const a = i * 2.4, r = 0.1 + (i % 3) * 0.07;
    l.scale.set(0.55, 1.5, 0.22); l.position.set(Math.cos(a) * r, 0.62 + (i % 4) * 0.13, Math.sin(a) * r); l.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5); plant.add(l);
  }
  room.add(plant);
  const lamp = group(0.32, 0, 0.32, cyl(0.17, 0.19, 0.03, dark, 0, 0.015, 0), cyl(0.012, 0.012, 1.4, dark, 0, 0.72, 0, 8),
    cyl(0.13, 0.22, 0.3, mat('#f6e7c6', { emissive: '#ffd58a', emissiveIntensity: 0.9, side: THREE.DoubleSide }), 0, 1.5, 0));
  const lampGlow = new THREE.PointLight('#ffd9a0', 2.2, 4, 2); lampGlow.position.set(0, 1.45, 0); lamp.add(lampGlow);
  room.add(lamp);
  const small = group(3.75, 2.2225, 0.17, cyl(0.07, 0.05, 0.13, mat('#d9d2c6'), 0, 0.065, 0));
  for (let i = 0; i < 5; i++) { const l = shade(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), leaf)); l.scale.set(0.5, 1.6, 0.3); l.position.set(Math.cos(i * 1.3) * 0.04, 0.2, Math.sin(i * 1.3) * 0.04); l.rotation.z = Math.cos(i * 1.3) * 0.5; l.rotation.x = Math.sin(i * 1.3) * 0.5; small.add(l); }
  room.add(small);
  scene.add(room);

  // ---- the things you can open
  const items = [];
  const add = (id, g, tick, tight = false) => {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    // measure in the group's own space, so its rotation and scale are not applied to the hit box twice
    const p = g.position.clone(), q = g.quaternion.clone(), sc = g.scale.clone();
    g.position.set(0, 0, 0); g.quaternion.identity(); g.scale.setScalar(1); g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(g);
    g.position.copy(p); g.quaternion.copy(q); g.scale.copy(sc); g.updateMatrixWorld(true);
    b.getSize(hit.scale).addScalar(0.04); b.getCenter(hit.position); g.add(hit);
    const it = { id, g, hit, tick, tight, base: g.position.clone(), s: g.scale.x, k: 0, phase: items.length * 1.7 };
    hit.userData.item = it; items.push(it); scene.add(g); return it;
  };

  // Tesla coil: standing on the floor, throwing sparks
  const copper = mat('#c7773a', { metalness: 0.75, roughness: 0.35 }), alu = mat('#d5d8dc', { metalness: 0.95, roughness: 0.22 });
  const tesla = group(4.3, 0, 0.62, box(0.62, 0.1, 0.62, dark, 0, 0.05, 0), box(0.5, 0.26, 0.5, mat('#55575c', { roughness: 0.6 }), 0, 0.23, 0),
    cyl(0.085, 0.085, 1.0, copper, 0, 0.9, 0), cyl(0.09, 0.09, 0.04, mat('#eee'), 0, 0.39, 0), cyl(0.09, 0.09, 0.04, mat('#eee'), 0, 1.41, 0));
  for (let i = 0; i < 5; i++) { const r = shade(new THREE.Mesh(new THREE.TorusGeometry(0.15 + i * 0.03, 0.011, 8, 40), copper)); r.rotation.x = Math.PI / 2; r.position.y = 0.4 + i * 0.022; tesla.add(r); }
  const toroid = shade(new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.075, 18, 48), alu)); toroid.rotation.x = Math.PI / 2; toroid.position.y = 1.5; tesla.add(toroid);
  const sparkMat = new THREE.LineBasicMaterial({ color: '#e9e4ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = [0, 1, 2, 3].map(() => { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 3), 3)), sparkMat.clone()); l.frustumCulled = false; tesla.add(l); return l; });
  const teslaGlow = new THREE.PointLight('#b9a6ff', 0, 3, 2); teslaGlow.position.set(0, 1.55, 0.1); tesla.add(teslaGlow);
  const bolt = (l, reach) => {
    const p = l.geometry.attributes.position, a = Math.random() * Math.PI * 2, up = 0.1 + Math.random() * 0.75;
    let x = Math.cos(a) * 0.27, y = 1.5, z = Math.sin(a) * 0.27;
    for (let i = 0; i < 14; i++) {
      p.setXYZ(i, x, y, z); const s = reach / 14;
      x += Math.cos(a) * s + (Math.random() - 0.5) * 0.09; z += Math.sin(a) * s + (Math.random() - 0.5) * 0.09; y += up * s + (Math.random() - 0.5) * 0.09;
    }
    p.needsUpdate = true;
  };
  let nextBolt = 0;
  add('tesla-coil', tesla, (t, it) => {
    if (t < nextBolt) return; nextBolt = t + 0.05 + Math.random() * 0.07;
    const lively = 0.55 + it.k * 0.45;
    sparks.forEach((l) => { const on = Math.random() < lively; l.material.opacity = on ? 0.6 + Math.random() * 0.4 : 0; if (on) bolt(l, 0.35 + Math.random() * 0.45 + it.k * 0.25); });
    teslaGlow.intensity = 0.6 + Math.random() * 1.6 + it.k * 1.5;
  }, true);

  // Chess: four PCB tiles in a wooden base, one pawn that keeps moving by itself
  const boardTex = canvasTex(256, 256, (g) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#1d1f22' : '#ece6d8'; g.fillRect(x * 32, y * 32, 32, 32); } g.strokeStyle = '#c9a23a'; g.lineWidth = 2; g.strokeRect(127, 0, 2, 256); g.strokeRect(0, 127, 256, 2); });
  boardTex.magFilter = THREE.NearestFilter;
  const sq = 0.066, chess = group(1.45, 0.79, 0.32, box(0.62, 0.05, 0.62, mat('#7a5230', { roughness: 0.6 }), 0, 0.025, 0), box(0.528, 0.012, 0.528, [dark, dark, mat('#fff', { map: boardTex, roughness: 0.4 }), dark, dark, dark], 0, 0.056, 0));
  const man = (white, tall) => { const m = mat(white ? '#f4efe4' : '#26272b', { roughness: 0.4 }); const h = tall ? 0.085 : 0.055; const p = group(0, 0, 0, cyl(0.011, 0.021, h, m, 0, h / 2, 0, 14)); const top = shade(new THREE.Mesh(new THREE.SphereGeometry(tall ? 0.017 : 0.014, 12, 8), m)); top.position.y = h + 0.006; p.add(top); return p; };
  const at = (f, r) => [(f - 3.5) * sq, 0.062, (3.5 - r) * sq];
  let mover;
  for (let f = 0; f < 8; f++) for (const [r, white, tall] of [[0, 1, 1], [1, 1, 0], [6, 0, 0], [7, 0, 1]]) { const p = man(white, tall); p.position.set(...at(f, r)); chess.add(p); if (f === 4 && r === 1) mover = p; }
  const led = new THREE.Mesh(new THREE.PlaneGeometry(sq, sq), new THREE.MeshBasicMaterial({ color: '#14e646', transparent: true, opacity: 0, toneMapped: false })); led.rotation.x = -Math.PI / 2; led.position.set(...at(4, 3)); led.position.y = 0.0635; chess.add(led);
  chess.rotation.y = 0.18;
  add('chess', chess, (t) => {
    const c = (t % 7) / 7, go = Math.min(1, Math.max(0, (c - 0.15) / 0.12)), back = Math.min(1, Math.max(0, (c - 0.8) / 0.12)), u = go - back, e = u * u * (3 - 2 * u);
    const a = at(4, 1), b = at(4, 3); mover.position.set(a[0], a[1] + Math.sin(e * Math.PI) * 0.035, a[2] + (b[2] - a[2]) * e);
    led.material.opacity = c > 0.05 && c < 0.8 ? 0.55 + Math.sin(t * 6) * 0.25 : 0;
  });

  // Musical Flyback: a PCB tower with a plasma arc that flickers to a beat
  const pcb = mat('#1f4fb5', { roughness: 0.45, metalness: 0.1 }), brass = mat('#d6b25e', { metalness: 0.9, roughness: 0.3 });
  const fly = group(2.45, 0.79, 0.3, box(0.34, 0.012, 0.3, pcb, 0, 0.03, 0), box(0.34, 0.012, 0.3, pcb, 0, 0.13, 0), box(0.34, 0.012, 0.3, pcb, 0, 0.23, 0),
    cyl(0.05, 0.05, 0.17, mat('#2b2b2e', { roughness: 0.4 }), -0.07, 0.325, 0), box(0.07, 0.06, 0.07, mat('#111'), 0.09, 0.27, 0.07), cyl(0.022, 0.022, 0.05, mat('#27408b'), 0.1, 0.26, -0.08, 12));
  for (const x of [-0.15, 0.15]) for (const z of [-0.13, 0.13]) fly.add(cyl(0.008, 0.008, 0.24, brass, x, 0.13, z, 8));
  for (const s of [-1, 1]) fly.add(cyl(0.006, 0.006, 0.3, brass, s * 0.11 + 0.02, 0.39, 0, 8).rotateZ(s * 0.28));
  const arcMat = new THREE.LineBasicMaterial({ color: '#d7b8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const arcs = [0, 1].map(() => { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 3), 3)), arcMat); l.frustumCulled = false; fly.add(l); return l; });
  const arcGlow = new THREE.PointLight('#a66bff', 1, 1.6, 2); arcGlow.position.set(0.02, 0.56, 0.05); fly.add(arcGlow);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: '#b98cff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); halo.position.set(0.02, 0.56, 0); fly.add(halo);
  const noteTex = (ch) => canvasTex(64, 64, (g) => { g.font = '52px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#7c4dff'; g.fillText(ch, 32, 34); });
  const notes = ['\u266A', '\u266B', '\u266A'].map((ch, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex(ch), transparent: true, depthWrite: false })); s.scale.setScalar(0.09); s.userData.o = i / 3; fly.add(s); return s; });
  let nextArc = 0;
  fly.scale.setScalar(1.2);
  add('musical-flyback', fly, (t, it) => {
    const beat = 0.5 + 0.5 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
    if (t >= nextArc) {
      nextArc = t + 0.045;
      arcs.forEach((l) => { const p = l.geometry.attributes.position; for (let i = 0; i < 10; i++) { const u = i / 9, bow = Math.sin(u * Math.PI); p.setXYZ(i, -0.062 + 0.164 * u + (Math.random() - 0.5) * 0.012 * bow, 0.535 + bow * (0.05 + beat * 0.03) + (Math.random() - 0.5) * 0.014 * bow, (Math.random() - 0.5) * 0.02 * bow); } p.needsUpdate = true; });
    }
    arcGlow.intensity = 0.7 + beat * 1.3 + it.k; halo.scale.setScalar(0.8 + beat * 0.7);
    notes.forEach((s) => { const u = (t * 0.22 + s.userData.o) % 1; s.position.set(0.02 + Math.sin(u * 9 + s.userData.o * 9) * 0.07 + u * 0.1, 0.62 + u * 0.42, 0.02); s.material.opacity = Math.sin(u * Math.PI) * (0.55 + it.k * 0.45); });
  });

  // Reflow oven: a toaster oven with a glowing window and its controller board
  const steel = mat('#c9ccd0', { metalness: 0.85, roughness: 0.35 });
  const glow = mat('#3a1a08', { emissive: '#ff7a1a', emissiveIntensity: 1.2, roughness: 0.3 });
  const oven = group(3.35, 0.79, 0.31, box(0.6, 0.34, 0.42, steel, 0, 0.19, 0), box(0.4, 0.22, 0.012, glow, -0.075, 0.19, 0.212), box(0.42, 0.24, 0.008, mat('#17181a', { transparent: true, opacity: 0.35, roughness: 0.1 }), -0.075, 0.19, 0.22),
    cyl(0.01, 0.01, 0.36, dark, -0.075, 0.325, 0.235, 8).rotateZ(Math.PI / 2), box(0.13, 0.3, 0.012, mat('#2a2b2e'), 0.215, 0.19, 0.212));
  for (const y of [0.27, 0.19, 0.11]) oven.add(cyl(0.022, 0.022, 0.02, mat('#e8e8e8', { metalness: 0.6, roughness: 0.3 }), 0.215, y, 0.225, 16).rotateX(Math.PI / 2));
  for (const x of [-0.25, 0.25]) for (const z of [-0.16, 0.16]) oven.add(cyl(0.02, 0.02, 0.02, dark, x, 0.01, z, 10));
  const ovenLight = new THREE.PointLight('#ff8a2a', 0.8, 1.2, 2); ovenLight.position.set(-0.07, 0.19, 0.36); oven.add(ovenLight);
  oven.rotation.y = -0.12;
  oven.scale.setScalar(1.2);
  add('reflow-oven', oven, (t, it) => { const h = 0.5 + 0.5 * Math.sin(t * 0.9); glow.emissiveIntensity = 0.5 + h * 1.5 + it.k; ovenLight.intensity = 0.3 + h * 0.9 + it.k * 0.6; });

  // Filament extruder: barrel, hopper and a spool that keeps winding
  const red = mat('#d8342c', { roughness: 0.5 });
  const spoolOf = (color) => { const g = new THREE.Group(); g.add(cyl(0.1, 0.1, 0.012, dark, 0, 0, -0.04).rotateX(Math.PI / 2), cyl(0.1, 0.1, 0.012, dark, 0, 0, 0.04).rotateX(Math.PI / 2), cyl(0.075, 0.075, 0.07, mat(color, { roughness: 0.55 }), 0, 0, 0).rotateX(Math.PI / 2)); for (let i = 0; i < 3; i++) g.add(box(0.03, 0.03, 0.094, mat('#777'), Math.cos(i * 2.1) * 0.05, Math.sin(i * 2.1) * 0.05, 0)); return g; };
  const exSpool = spoolOf('#d8342c'); exSpool.position.set(0.27, 0.13, 0);
  const ext = group(1.7, 1.5225, 0.17, box(0.34, 0.02, 0.2, mat('#2f3033'), -0.08, 0.01, 0), cyl(0.028, 0.028, 0.26, steel, -0.06, 0.09, 0, 16).rotateZ(Math.PI / 2), cyl(0.036, 0.036, 0.06, mat('#e0a73a', { metalness: 0.7, roughness: 0.35 }), 0.04, 0.09, 0, 16).rotateZ(Math.PI / 2),
    cyl(0.06, 0.022, 0.09, red, -0.14, 0.165, 0, 4), box(0.07, 0.09, 0.09, mat('#3a3b3f'), -0.215, 0.075, 0), cyl(0.004, 0.004, 0.2, red, 0.17, 0.13, 0, 6).rotateZ(Math.PI / 2 - 0.35), exSpool,
    box(0.012, 0.14, 0.012, dark, 0.27, 0.07, -0.055), box(0.012, 0.14, 0.012, dark, 0.27, 0.07, 0.055));
  ext.scale.setScalar(1.2);
  add('filament-extruder', ext, (t, it) => { exSpool.rotation.z = -t * (0.8 + it.k * 3); });

  // PET bottle recycler: a bottle being pulled into filament
  const teal = '#1fa59a';
  const bottle = group(-0.17, 0.02, 0, cyl(0.05, 0.05, 0.17, mat('#bfe9e4', { transparent: true, opacity: 0.55, roughness: 0.08 }), 0, 0.085, 0, 20), cyl(0.018, 0.05, 0.05, mat('#bfe9e4', { transparent: true, opacity: 0.55, roughness: 0.08 }), 0, 0.195, 0, 20), cyl(0.02, 0.02, 0.022, mat(teal), 0, 0.23, 0, 14));
  const petSpool = spoolOf(teal); petSpool.scale.setScalar(0.85); petSpool.position.set(0.2, 0.115, 0);
  const pet = group(2.52, 1.5225, 0.17, box(0.56, 0.02, 0.2, mat('#2f3033'), 0, 0.01, 0), bottle, box(0.08, 0.07, 0.08, steel, 0.02, 0.055, 0), cyl(0.004, 0.004, 0.14, mat(teal), 0.1, 0.1, 0, 6).rotateZ(Math.PI / 2 - 0.2), petSpool,
    box(0.012, 0.12, 0.012, dark, 0.2, 0.06, -0.05), box(0.012, 0.12, 0.012, dark, 0.2, 0.06, 0.05));
  pet.scale.setScalar(1.2);
  add('pet-bottle-recycler', pet, (t, it) => { petSpool.rotation.z = -t * (0.7 + it.k * 3); bottle.rotation.y = t * 0.6; });

  // The book that holds the quieter projects, in a row of plain ones
  const spine = canvasTex(64, 256, (g) => { g.fillStyle = '#ffd966'; g.fillRect(0, 0, 64, 256); g.fillStyle = '#1c1c1c'; g.fillRect(8, 14, 48, 3); g.fillRect(8, 239, 48, 3); g.save(); g.translate(32, 128); g.rotate(Math.PI / 2); g.font = '700 26px Montserrat, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MORE PROJECTS', 0, 2); g.restore(); });
  const yellow = mat('#ffd966', { roughness: 0.6 });
  const tome = box(0.075, 0.32, 0.22, [yellow, yellow, mat('#f5f0e6'), yellow, mat('#fff', { map: spine, roughness: 0.6 }), yellow], 0, 0.16, 0);
  const book = group(3.03, 1.5225, 0.17, tome);
  [['#3f5d7a', 0.045, 0.27, -0.125], ['#8a4b3c', 0.04, 0.24, -0.078], ['#d9d2c6', 0.035, 0.26, 0.062], ['#44624d', 0.05, 0.25, 0.11]].forEach(([c, w, h, x]) => room.add(box(w, h, 0.19, mat(c, { roughness: 0.7 }), 3.03 + x, 1.5225 + h / 2, 0.165)));
  const leaning = box(0.04, 0.25, 0.19, mat('#c98a3c', { roughness: 0.7 }), 3.205, 1.642, 0.165); leaning.rotation.z = -0.22; room.add(leaning);
  add('more', book, (t, it) => { const nudge = Math.max(0, Math.sin(t * 0.8)) ** 8; tome.position.z = nudge * 0.035 + it.k * 0.07; tome.rotation.x = it.k * 0.08; });

  // Frames: the portrait opens About, the trio on the left wall opens Photography
  const frame = (w, h, src, color = '#2a2a2c') => group(0, 0, 0, box(w + 0.07, h + 0.07, 0.03, mat(color, { roughness: 0.5 }), 0, 0, 0.015), box(w + 0.01, h + 0.01, 0.004, mat('#faf8f4'), 0, 0, 0.031), (() => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.05, h - 0.05), photo(src, w - 0.05, h - 0.05)); p.position.z = 0.035; return p; })());
  const about = frame(0.62, 0.62, './about/repo/about-01.webp', '#b98954'); about.position.set(0.85, 2.1, 0);
  add('about', about, (t, it) => { about.rotation.z = Math.sin(t * 0.7 + 1) * 0.012 * (1 + it.k * 2); });
  const photos = new THREE.Group(); photos.rotation.y = Math.PI / 2;
  const hung = [[0.95, 0.68, './assets/photo-yosemite-pt1.webp', -1.5, 2.0], [0.5, 0.66, './assets/photo-birds.webp', -2.42, 2.12], [0.6, 0.44, './assets/photo-marine-reserve.webp', -2.4, 1.42], [0.55, 0.4, './assets/photo-hawks-canyon.webp', -1.35, 1.3]].map(([w, h, src, x, y]) => { const f = frame(w, h, src); f.position.set(x, y, 0); photos.add(f); return f; });
  add('photography', photos, (t, it) => hung.forEach((f, i) => { f.rotation.z = Math.sin(t * 0.6 + i * 2) * 0.01 * (1 + it.k * 2); }), true);
  // a camera on the top shelf belongs to Photography too
  const cam = group(2.55, 2.2225, 0.17, box(0.2, 0.12, 0.09, mat('#232326', { roughness: 0.45 }), 0, 0.06, 0), box(0.07, 0.035, 0.07, mat('#232326'), -0.01, 0.135, 0), cyl(0.045, 0.05, 0.1, mat('#18181a', { roughness: 0.35 }), 0.01, 0.06, 0.09, 20).rotateX(Math.PI / 2), cyl(0.036, 0.036, 0.004, mat('#4a6a8f', { metalness: 0.9, roughness: 0.08 }), 0.01, 0.06, 0.142, 20).rotateX(Math.PI / 2), cyl(0.012, 0.012, 0.012, mat('#c33'), -0.07, 0.126, 0.01, 10));
  cam.rotation.y = 0.35;
  cam.scale.setScalar(1.25);
  const camItem = add('photography', cam, (t, it) => { cam.rotation.y = 0.35 + Math.sin(t * 0.5) * 0.12 + it.k * 0.2; });
  camItem.twin = items.find((i) => i.id === 'photography'); camItem.twin.twin = camItem;

  // ---- camera, sizing
  const target = new THREE.Vector3(2.45, 1.1, 1.05), dir = new THREE.Vector3(1, 0.52, 1.25).normalize();
  let dist = 12, dirty = true;
  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const v = THREE.MathUtils.degToRad(camera.fov) / 2, hfov = Math.atan(Math.tan(v) * camera.aspect);
    const tall = camera.aspect < 1.15; // phones: frame the sideboard wall, let the left wall run off
    target.set(tall ? 2.75 : 2.5, tall ? 1.2 : 1.1, tall ? 0.8 : 1.05);
    dist = Math.max(2.3 / Math.sin(v), (tall ? 2.6 : 3.2) / Math.sin(hfov));
    camera.updateProjectionMatrix(); dirty = true;
  };
  new ResizeObserver(size).observe(stage); size();

  // ---- hover, focus and clicks
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), look = { x: 0, y: 0, tx: 0, ty: 0 };
  const hits = items.map((i) => i.hit), groups = items.map((i) => i.g);
  items.forEach((i) => { i.g.userData.owner = i; });
  let current = null, pinned = null;
  const text = (a, sel) => a.querySelector(sel)?.textContent.trim() || '';
  const show = (id) => {
    if (id === current) return; current = id; dirty = true;
    links.forEach((a, k) => a.classList.toggle('is-active', k === id));
    main.classList.toggle('room-has-card', !!id);
    if (!id) return;
    const a = links.get(id);
    card.kind.textContent = a.dataset.kind; card.title.textContent = text(a, '.room-name'); card.text.textContent = text(a, '.room-desc');
    card.open.hidden = id === 'more'; if (id !== 'more') { card.open.href = a.href; card.open.querySelector('span').textContent = a.dataset.cta || 'Open'; }
  };
  const go = (id) => { if (id === 'more') { more.open = true; more.querySelector('a')?.focus({ preventScroll: true }); more.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' }); } else location.href = links.get(id).href; };
  const pick = (e) => {
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    look.tx = ptr.x; look.ty = ptr.y;
    ray.setFromCamera(ptr, camera);
    // the model itself wins; its padded box only catches near misses (for a mouse, not around tall or spread-out things)
    for (const h of ray.intersectObjects(groups, true)) {
      if (!h.object.isMesh || h.object.userData.item) continue;
      let o = h.object; while (o && !o.userData.owner) o = o.parent;
      if (o) return o.userData.owner.id;
    }
    const loose = e.pointerType === 'mouse' ? hits.filter((h) => !h.userData.item.tight) : hits;
    return ray.intersectObjects(loose, false)[0]?.object.userData.item.id || null;
  };
  let over = null, dwell = 0;
  stage.addEventListener('pointermove', (e) => {
    const id = pick(e); if (e.pointerType !== 'mouse' || id === over) return;
    over = id; stage.style.cursor = id ? 'pointer' : ''; clearTimeout(dwell);
    // the card keeps the last thing hovered, and a quick pass over something else on the way to its button does not replace it
    if (id) dwell = setTimeout(() => show(id), current ? 160 : 0);
  });
  stage.addEventListener('pointerleave', () => { look.tx = look.ty = 0; over = null; clearTimeout(dwell); });
  stage.addEventListener('click', (e) => {
    const id = pick(e), touch = e.pointerType && e.pointerType !== 'mouse';
    if (!id) { pinned = null; show(null); return; }
    if (touch && pinned !== id && id !== 'more') { pinned = id; show(id); return; } // first tap shows the card, second opens
    pinned = id; show(id); go(id);
  });
  links.forEach((a, id) => {
    // not on touch: the card opening above the list would move the link out from under the finger
    a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(id); });
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) show(id); });
  });
  more.addEventListener('toggle', () => { if (more.open) { pinned = 'more'; show('more'); } else if (pinned === 'more') { pinned = null; show(null); } });

  // ---- loop
  const clock = new THREE.Clock(); let visible = true, raf = 0;
  const frame_ = () => {
    raf = 0;
    const t = reduce ? 2.4 : clock.getElapsedTime(), dt = Math.min(clock.getDelta(), 0.05);
    look.x += (look.tx - look.x) * Math.min(1, dt * 4 + (reduce ? 1 : 0)); look.y += (look.ty - look.y) * Math.min(1, dt * 4 + (reduce ? 1 : 0));
    const d = dir.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, -look.x * 0.09 + (reduce ? 0 : Math.sin(t * 0.25) * 0.02)); d.y += look.y * 0.04;
    camera.position.copy(target).addScaledVector(d.normalize(), dist); camera.lookAt(target);
    for (const it of items) {
      const on = it.id === current ? 1 : 0;
      it.k += (on - it.k) * (reduce ? 1 : Math.min(1, dt * 9));
      const wall = it.id === 'about' || (it.id === 'photography' && it !== camItem);
      it.g.position.copy(it.base);
      if (wall) it.g.position.addScaledVector(it.id === 'about' ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0), it.k * 0.05);
      else { it.g.position.y += it.k * 0.035 + (reduce || it.id === 'more' ? 0 : (Math.sin(t * 1.3 + it.phase) * 0.5 + 0.5) * 0.012); it.g.scale.setScalar(it.s * (1 + it.k * 0.07)); }
      it.tick?.(t, it);
    }
    renderer.render(scene, camera); dirty = false;
    if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(frame_);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame_); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(stage);
  document.addEventListener('visibilitychange', kick);
  if (reduce) { const poll = () => { if (dirty) kick(); requestAnimationFrame(poll); }; poll(); }
  main.classList.add('room-live', 'room-ready'); main.dataset.items = items.length;
  // screen position of each object, for tests
  window.__room = () => items.map((it) => { const p = it.hit.getWorldPosition(new THREE.Vector3()).project(camera), r = renderer.domElement.getBoundingClientRect(); return [it.id, r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; });
  kick();
}
