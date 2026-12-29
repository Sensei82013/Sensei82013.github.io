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
  renderer.toneMappingExposure = 0.98;
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.45;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);

  scene.add(new THREE.HemisphereLight('#ffe9cf', '#6b4f38', 0.6));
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
  const text = (a, sel) => a.querySelector(sel)?.textContent.trim() || '';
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
  const W = 5.45, D = 3.4, H = 3.1, T = 0.14;
  const planks = (base, n, dark) => canvasTex(512, 512, (g, w, h) => {
    const step = w / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = `hsl(${base[0] + rnd() * 5} ${base[1] + rnd() * 8}% ${base[2] + rnd() * 7}%)`; g.fillRect(i * step, 0, step - 1, h);
      for (let k = 0; k < 16; k++) { g.fillStyle = `rgb(40 22 8 / ${0.05 + rnd() * 0.08})`; g.fillRect(i * step + rnd() * step, 0, 1 + rnd() * 2, h); }
      for (let k = 0; k < 2; k++) if (rnd() < 0.5) { const x = i * step + step * (0.3 + rnd() * 0.4), y = rnd() * h; g.fillStyle = `rgb(50 28 12 / ${dark})`; g.beginPath(); g.ellipse(x, y, 4 + rnd() * 4, 7 + rnd() * 6, 0, 0, 7); g.fill(); }
      g.fillStyle = 'rgb(30 16 6 / .5)'; g.fillRect(i * step + step - 1, 0, 1.5, h);
    }
  });
  const wood = planks([24, 40, 30], 8, 0.35), spruce = planks([29, 40, 38], 6, 0.45);
  spruce.wrapS = spruce.wrapT = THREE.RepeatWrapping; spruce.repeat.set(2.2, 1);
  wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(2.5, 2.5);
  const wallMat = mat('#fff', { map: spruce, roughness: 0.8 }), edge = mat('#5a3d27', { roughness: 0.9 });
  const room = new THREE.Group();
  room.add(
    box(W + T, T, D + T, [edge, edge, mat('#fff', { map: wood, roughness: 0.6 }), edge, edge, edge], (W - T) / 2, -T / 2, (D - T) / 2),
    box(W + T, H, T, wallMat, (W - T) / 2, H / 2, -T / 2),
    box(T, H, D, wallMat, -T / 2, H / 2, D / 2),
    box(W, 0.09, 0.025, mat('#4a321f'), W / 2, 0.045, 0.0125), box(0.025, 0.09, D, mat('#4a321f'), 0.0125, 0.045, D / 2),
  );
  const rug = shade(new THREE.Mesh(new THREE.CircleGeometry(1.1, 48), mat('#3f5a52', { roughness: 1 })), false);
  rug.rotation.x = -Math.PI / 2; rug.position.set(2.7, 0.006, 1.95);
  const rugIn = rug.clone(); rugIn.material = mat('#d8ccb6', { roughness: 1 }); rugIn.scale.setScalar(0.82); rugIn.position.y = 0.009;
  room.add(rug, rugIn);

  // furniture: sideboard and two wall shelves
  const oak = mat('#4e3524', { roughness: 0.5 }), dark = mat('#3b3a3d', { roughness: 0.5 });
  const sb = group(2.45, 0, 0.32, box(2.9, 0.56, 0.6, oak, 0, 0.47, 0), box(2.96, 0.04, 0.64, mat('#432c1d', { roughness: 0.45 }), 0, 0.77, 0));
  for (const x of [-1.3, 1.3]) for (const z of [-0.22, 0.22]) sb.add(cyl(0.025, 0.02, 0.19, dark, x, 0.095, z, 10));
  for (const x of [-0.97, 0, 0.97]) sb.add(box(0.93, 0.48, 0.012, mat('#5a3e2a', { roughness: 0.5 }), x, 0.47, 0.305), cyl(0.014, 0.014, 0.02, dark, x + 0.36, 0.5, 0.32, 10).rotateX(Math.PI / 2));
  room.add(sb);
  const shelf = (x, y, w) => room.add(box(w, 0.045, 0.34, oak, x, y, 0.17), box(0.03, 0.14, 0.24, dark, x - w / 2 + 0.2, y - 0.09, 0.13), box(0.03, 0.14, 0.24, dark, x + w / 2 - 0.2, y - 0.09, 0.13));
  shelf(2.35, 1.5, 2.0); shelf(3.0, 2.2, 2.0);

  // dressing: plants and shelf bits
  const leaf = mat('#4f7f58', { roughness: 0.8 });
  const terracotta = mat('#b5623c', { roughness: 0.85 }), soil = mat('#2e211a', { roughness: 1 });
  // a terracotta pot: tapered body, thick rim, soil just below it, on a saucer
  const pot = (r, h) => [cyl(r, r * 0.68, h, terracotta, 0, h / 2 + r * 0.08, 0, 28), cyl(r * 1.09, r * 1.09, h * 0.2, terracotta, 0, h * 0.9 + r * 0.08, 0, 28),
    cyl(r * 0.95, r * 0.95, 0.012, soil, 0, h + r * 0.08, 0, 24), cyl(r * 0.95, r * 0.82, r * 0.1, terracotta, 0, r * 0.05, 0, 28)];
  const plant = group(0.36, 0, 2.95, ...pot(0.2, 0.34));
  for (let i = 0; i < 13; i++) {
    const l = shade(new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 8), leaf)); const a = i * 2.4, r = 0.08 + (i % 3) * 0.07;
    l.scale.set(0.55, 1.5, 0.22); l.position.set(Math.cos(a) * r, 0.56 + (i % 5) * 0.12, Math.sin(a) * r); plant.add(cyl(0.008, 0.01, 0.3 + (i % 5) * 0.12, leaf, Math.cos(a) * r * 0.6, 0.36 + (0.3 + (i % 5) * 0.12) / 2, Math.sin(a) * r * 0.6, 6)); l.rotation.set(Math.sin(a) * 0.5, a, Math.cos(a) * 0.5); plant.add(l);
  }
  room.add(plant);
  const warm = new THREE.PointLight('#ffd9a0', 1.6, 5, 2); warm.position.set(1.1, 2.2, 1.1); room.add(warm);
  const small = group(3.75, 2.2225, 0.17, ...pot(0.07, 0.11));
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

  // Tesla coil, after its CAD render: hexagonal wooden cabinet with the batteries and capacitors in it,
  // flat spiral primary, red secondary, and a big toroid around a spoked wheel
  const copper = mat('#c7773a', { metalness: 0.75, roughness: 0.35 }), alu = mat('#d9dbde', { metalness: 0.95, roughness: 0.2 });
  const walnut = mat('#3f2a20', { roughness: 0.6 }), black = mat('#1b1b1d', { roughness: 0.5 });
  const hex = (r, h, y, m) => cyl(r, r, h, m, 0, y, 0, 6);
  const tesla = group(4.72, 0, 0.9, hex(0.36, 0.035, 0.075, walnut), hex(0.36, 0.03, 0.3, walnut), hex(0.36, 0.035, 0.52, walnut),
    box(0.17, 0.15, 0.24, black, -0.1, 0.168, 0.05), box(0.17, 0.15, 0.24, black, 0.1, 0.168, 0.05),
    cyl(0.075, 0.075, 0.92, mat('#b5392f', { roughness: 0.55 }), 0, 1.02, 0), cyl(0.085, 0.085, 0.03, black, 0, 0.56, 0), cyl(0.05, 0.05, 0.05, black, 0, 1.5, 0));
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + Math.PI / 6, x = Math.cos(a) * 0.33, z = Math.sin(a) * 0.33;
    tesla.add(box(0.045, 0.45, 0.045, walnut, x, 0.3, z).rotateY(-a), cyl(0.012, 0.012, 0.09, black, x * 0.95, 0.58, z * 0.95, 8));
    if (i > 2) tesla.add(box(0.33, 0.42, 0.012, walnut, Math.cos(a + Math.PI / 6) * 0.3, 0.3, Math.sin(a + Math.PI / 6) * 0.3).rotateY(-a - Math.PI / 6 + Math.PI / 2)); // closed at the back, open towards the room
    if (i < 4) tesla.add(cyl(0.028, 0.028, 0.1, mat('#2d6fd0', { roughness: 0.35 }), -0.13 + i * 0.085, 0.365, 0.12, 14));
    if (i < 4) tesla.add(cyl(0.022, 0.022, 0.03, black, (i % 2 ? 1 : -1) * 0.22, 0.03, (i < 2 ? 1 : -1) * 0.2, 10).rotateZ(Math.PI / 2));
  }
  for (let i = 0; i < 7; i++) { const r = shade(new THREE.Mesh(new THREE.TorusGeometry(0.11 + i * 0.026, 0.008, 6, 40), copper)); r.rotation.x = Math.PI / 2; r.position.y = 0.6; tesla.add(r); }
  const strike = shade(new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.007, 6, 40, 5.6), black)); strike.rotation.x = Math.PI / 2; strike.position.y = 0.63; tesla.add(strike);
  const toroid = shade(new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.115, 20, 56), alu)); toroid.rotation.x = Math.PI / 2; toroid.position.y = 1.56; tesla.add(toroid);
  const rim = shade(new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.008, 6, 40), mat('#9a9da2', { metalness: 0.9, roughness: 0.3 }))); rim.rotation.x = Math.PI / 2; rim.position.y = 1.56; tesla.add(rim, cyl(0.03, 0.03, 0.05, black, 0, 1.56, 0, 12));
  for (let i = 0; i < 16; i++) tesla.add(cyl(0.0025, 0.0025, 0.2, alu, Math.cos(i * Math.PI / 8) * 0.115, 1.56, Math.sin(i * Math.PI / 8) * 0.115, 4).rotateY(-i * Math.PI / 8).rotateZ(Math.PI / 2));
  const sparkMat = new THREE.LineBasicMaterial({ color: '#e9e4ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = [0, 1, 2, 3].map(() => { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(14 * 3), 3)), sparkMat.clone()); l.frustumCulled = false; tesla.add(l); return l; });
  const teslaGlow = new THREE.PointLight('#b9a6ff', 0, 3, 2); teslaGlow.position.set(0.3, 1.6, 0.3); tesla.add(teslaGlow);
  const bolt = (l, reach) => {
    const p = l.geometry.attributes.position, a = Math.random() * Math.PI * 2, up = 0.1 + Math.random() * 0.75;
    let x = Math.cos(a) * 0.44, y = 1.56, z = Math.sin(a) * 0.44;
    for (let i = 0; i < 14; i++) {
      p.setXYZ(i, x, y, z); const s = reach / 14;
      x += Math.cos(a) * s + (Math.random() - 0.5) * 0.09; z += Math.sin(a) * s + (Math.random() - 0.5) * 0.09; y += up * s + (Math.random() - 0.5) * 0.09;
    }
    p.needsUpdate = true;
  };
  let nextBolt = 0;
  tesla.scale.setScalar(1.5); // Tobi, 2026-12-29: 1.5x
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

  // Musical Flyback: the standing tower from its own page's exploded view, in the corner. A plain stand-in holds
  // its place (and its click target) until the model has loaded, and stays if it cannot.
  const TOWER = 1.6; // height in the room
  const standIn = group(0, 0, 0, box(0.3, 0.06, 0.3, mat('#4a5368', { roughness: 0.6 }), 0, 0.03, 0), box(0.2, TOWER - 0.2, 0.2, mat('#23314f', { roughness: 0.5 }), 0, TOWER / 2 - 0.07, 0), box(0.26, 0.04, 0.26, mat('#4a5368', { roughness: 0.6 }), 0, TOWER - 0.15, 0));
  const fly = group(0.42, 0, 0.42, standIn);
  const spark = new THREE.Vector3(0, TOWER - 0.06, 0);
  const arcMat = new THREE.LineBasicMaterial({ color: '#d7b8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const arcs = [0, 1].map(() => { const l = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(10 * 3), 3)), arcMat); l.frustumCulled = false; fly.add(l); return l; });
  const arcGlow = new THREE.PointLight('#a66bff', 1, 2.4, 2); fly.add(arcGlow);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 8), new THREE.MeshBasicMaterial({ color: '#b98cff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); fly.add(halo);
  const noteTex = (ch) => canvasTex(64, 64, (g) => { g.font = '52px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#b79cff'; g.fillText(ch, 32, 34); });
  const notes = ['\u266A', '\u266B', '\u266A'].map((ch, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex(ch), transparent: true, depthWrite: false })); s.scale.setScalar(0.11); s.userData.o = i / 3; fly.add(s); return s; });
  let nextArc = 0;
  const flyItem = add('musical-flyback', fly, (t, it) => {
    const beat = 0.5 + 0.5 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
    if (t >= nextArc) {
      nextArc = t + 0.045;
      arcs.forEach((l) => { const p = l.geometry.attributes.position; for (let i = 0; i < 10; i++) { const u = i / 9, bow = Math.sin(u * Math.PI); p.setXYZ(i, spark.x - 0.035 + 0.07 * u + (Math.random() - 0.5) * 0.012 * bow, spark.y + bow * (0.02 + beat * 0.03) + (Math.random() - 0.5) * 0.014 * bow, spark.z + (Math.random() - 0.5) * 0.02 * bow); } p.needsUpdate = true; });
    }
    arcGlow.position.copy(spark); halo.position.copy(spark);
    arcGlow.intensity = 0.9 + beat * 1.6 + it.k; halo.scale.setScalar(0.8 + beat * 0.7);
    notes.forEach((s) => { const u = (t * 0.22 + s.userData.o) % 1; s.position.set(spark.x + 0.1 + Math.sin(u * 9 + s.userData.o * 9) * 0.07 + u * 0.1, spark.y + 0.08 + u * 0.42, spark.z + 0.1); s.material.opacity = Math.sin(u * Math.PI) * (0.55 + it.k * 0.45); });
  });
  Promise.all([import(`${vendor}GLTFLoader.js`), import(`${vendor}meshopt_decoder.module.js`)]).then(([{ GLTFLoader }, { MeshoptDecoder }]) =>
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${vendor}../tower.glb`)).then((gltf) => {
    // materials by the names written into the GLB, as on the project page
    const look = { print: ['#4a5368', 0.62, 0.1], heatsink: ['#b4bac6', 0.32, 0.95], fan: ['#1c1f27', 0.45, 0], ferrite: ['#2b2c31', 0.6, 0], bobbin: ['#e9e2cf', 0.55, 0], copper: ['#cf7a3c', 0.32, 1], hvwire: ['#c21f2b', 0.45, 0],
      electrode: ['#9aa0aa', 0.35, 1], tungsten: ['#8b8f98', 0.3, 1], cap: ['#2c63c9', 0.4, 0], fr4: ['#8d7c45', 0.7, 0], mask: ['#02125e', 0.45, 0], silk: ['#f4f6fb', 0.8, 0], gold: ['#e0b04a', 0.28, 1] };
    const tower = new THREE.Group(), rods = new THREE.Box3();
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const [g, m] = (o.name || o.parent.name).split('__'), l = look[m];
      const mt = m === 'glass' || m === 'acrylic' ? mat('#cfe0ff', { roughness: 0.1, transparent: true, opacity: 0.25, depthWrite: false })
        : l ? mat(l[0], { roughness: l[1], metalness: l[2], side: g.startsWith('pcb_') ? THREE.DoubleSide : THREE.FrontSide, flatShading: g.startsWith('pcb_') })
          : mat(o.material.color, { roughness: 0.5 });
      const mesh = new THREE.Mesh(o.geometry, mt); mesh.applyMatrix4(o.matrixWorld); mesh.castShadow = !mt.transparent; tower.add(mesh);
      mesh.raycast = () => {}; // picked by the item's box: the board meshes are too dense to raycast on every pointer move
      if (g === 'rods') rods.expandByObject(mesh);
    });
    const b = new THREE.Box3().setFromObject(tower), k = TOWER / (b.max.y - b.min.y);
    tower.scale.setScalar(k); tower.position.set(-(b.min.x + b.max.x) / 2 * k, -b.min.y * k, -(b.min.z + b.max.z) / 2 * k);
    if (!rods.isEmpty()) rods.getCenter(spark).multiplyScalar(k).add(tower.position);
    fly.remove(standIn); fly.add(tower); dirty = true;
    // refit the click box to the tower (fly is unrotated; its hover scale cancels out in local space)
    const fit = b.clone().applyMatrix4(tower.updateMatrix() || tower.matrix);
    fit.getSize(flyItem.hit.scale).addScalar(0.04); fit.getCenter(flyItem.hit.position);
  }).catch(() => {});

  // Reflow oven, after the photo: foil-lined toaster oven with a board on the rack, and the red touchscreen controller beside it
  const steel = mat('#c9ccd0', { metalness: 0.85, roughness: 0.35 }), foil = mat('#e4e6e8', { metalness: 1, roughness: 0.28 });
  const glow = mat('#8d8f92', { emissive: '#ff7a1a', emissiveIntensity: 0.6, roughness: 0.4, metalness: 0.6 });
  const screen = canvasTex(128, 160, (g) => {
    g.fillStyle = '#0d2a55'; g.fillRect(0, 0, 128, 160); g.fillStyle = '#2f7de0'; g.fillRect(0, 0, 128, 22); g.fillStyle = '#e9f1ff'; g.fillRect(8, 30, 112, 70);
    g.strokeStyle = '#d0342c'; g.lineWidth = 3; g.beginPath(); g.moveTo(12, 92); g.lineTo(40, 66); g.lineTo(66, 62); g.lineTo(88, 38); g.lineTo(112, 88); g.stroke();
    g.fillStyle = '#2f7de0'; for (let i = 0; i < 3; i++) g.fillRect(8 + i * 39, 106, 34, 16); g.fillStyle = '#d0342c'; g.fillRect(8, 128, 112, 24);
    g.fillStyle = '#fff'; g.font = '700 17px Arial'; g.textAlign = 'center'; g.fillText('STOP', 64, 146);
  });
  const oven = group(2.85, 0.79, 0.31, box(0.6, 0.34, 0.42, steel, -0.07, 0.19, 0), box(0.66, 0.012, 0.5, foil, -0.07, 0.006, 0.02),
    box(0.44, 0.22, 0.012, glow, -0.1, 0.2, 0.212), box(0.42, 0.006, 0.01, steel, -0.1, 0.15, 0.22), box(0.13, 0.035, 0.01, mat('#1f8a45', { roughness: 0.4 }), -0.1, 0.171, 0.222),
    box(0.46, 0.03, 0.03, foil, -0.1, 0.33, 0.215), box(0.46, 0.04, 0.03, foil, -0.1, 0.06, 0.215),
    box(0.1, 0.2, 0.05, mat('#c2281f', { roughness: 0.45 }), 0.31, 0.12, 0.2), (() => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.11), new THREE.MeshBasicMaterial({ map: screen, toneMapped: false })); p.position.set(0.31, 0.14, 0.2265); return p; })());
  for (const x of [-0.25, 0.25]) for (const z of [-0.16, 0.16]) oven.add(cyl(0.02, 0.02, 0.02, dark, x, 0.01, z, 10));
  const ovenLight = new THREE.PointLight('#ff8a2a', 0.8, 1.2, 2); ovenLight.position.set(-0.1, 0.19, 0.36); oven.add(ovenLight);
  oven.rotation.y = -0.12;
  oven.scale.setScalar(1.2);
  oven.scale.setScalar(0.75); // Tobi, 2026-12-29: 0.75x
  add('reflow-oven', oven, (t, it) => { const h = 0.5 + 0.5 * Math.sin(t * 0.9); glow.emissiveIntensity = 0.25 + h * 0.9 + it.k * 0.6; ovenLight.intensity = 0.3 + h * 0.9 + it.k * 0.6; });

  // Filament extruder, after its CAD render: an upright on aluminium extrusion with the stepper on top,
  // black hopper, yellow guard around the barrel, and a spool winding beside it
  const rail = mat('#c5c8cc', { metalness: 0.8, roughness: 0.35 }), printed = mat('#1c1c1e', { roughness: 0.55 });
  const spoolOf = (color, r = 0.1) => { const g = new THREE.Group(), side = mat('#5d5e62', { roughness: 0.5 }); g.add(cyl(r, r, 0.01, side, 0, 0, -0.035).rotateX(Math.PI / 2), cyl(r, r, 0.01, side, 0, 0, 0.035).rotateX(Math.PI / 2), cyl(r * 0.72, r * 0.72, 0.06, mat(color, { roughness: 0.55 }), 0, 0, 0).rotateX(Math.PI / 2), cyl(r * 0.2, r * 0.2, 0.09, printed, 0, 0, 0, 10).rotateX(Math.PI / 2)); for (let i = 0; i < 5; i++) g.add(box(r * 0.5, 0.012, 0.082, side, Math.cos(i * 1.257) * r * 0.5, Math.sin(i * 1.257) * r * 0.5, 0).rotateZ(i * 1.257)); return g; };
  const exSpool = spoolOf('#77787c'); exSpool.position.set(0.2, 0.12, 0.02);
  const guard = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.13, 14, 5, true), new THREE.MeshBasicMaterial({ color: '#e8b923', wireframe: true }));
  guard.position.set(-0.1, 0.25, 0.03);
  const ext = group(1.7, 1.5225, 0.17, box(0.46, 0.028, 0.028, rail, 0.04, 0.014, -0.05), box(0.028, 0.028, 0.2, rail, -0.1, 0.014, 0.03), box(0.028, 0.028, 0.2, rail, 0.2, 0.014, 0.03),
    box(0.03, 0.42, 0.03, rail, -0.1, 0.24, -0.05), box(0.06, 0.2, 0.012, printed, -0.1, 0.27, -0.03),
    cyl(0.022, 0.022, 0.15, mat('#b08a2e', { metalness: 0.7, roughness: 0.4 }), -0.1, 0.25, 0.03, 14), guard,
    cyl(0.085, 0.03, 0.075, printed, -0.1, 0.36, 0.03, 20), box(0.07, 0.02, 0.09, printed, -0.1, 0.405, 0.01),
    cyl(0.03, 0.03, 0.05, rail, -0.1, 0.44, 0.03, 16), box(0.055, 0.03, 0.055, printed, -0.1, 0.48, 0.03), cyl(0.027, 0.027, 0.012, rail, -0.1, 0.5, 0.03, 16),
    box(0.035, 0.11, 0.05, printed, -0.145, 0.2, -0.05), box(0.08, 0.05, 0.07, printed, -0.19, 0.045, 0.06).rotateY(0.4), box(0.05, 0.05, 0.05, printed, -0.1, 0.15, 0.03),
    box(0.07, 0.04, 0.06, printed, 0.05, 0.048, 0.03), cyl(0.012, 0.012, 0.03, rail, 0.05, 0.08, 0.03, 10).rotateX(Math.PI / 2),
    box(0.014, 0.12, 0.014, rail, 0.2, 0.06, -0.03), box(0.014, 0.12, 0.014, rail, 0.2, 0.06, 0.07), box(0.13, 0.09, 0.008, mat('#9a9c9f', { roughness: 0.5 }), 0.1, 0.075, -0.035), exSpool,
    cyl(0.003, 0.003, 0.13, mat('#d8342c'), -0.03, 0.105, 0.03, 6).rotateZ(Math.PI / 2 - 0.25));
  ext.scale.setScalar(1.2);
  add('filament-extruder', ext, (t, it) => { exSpool.rotation.z = -t * (0.8 + it.k * 3); });

  // PET bottle recycler, after its CAD render: black frame on two extrusions, the gear drive on top,
  // the rod a bottle rides on, the blue LCD and the RAMPS board in front
  const petCol = mat('#bfe9e4', { transparent: true, opacity: 0.5, roughness: 0.08 });
  const bottle = group(0.02, 0.105, 0, cyl(0.04, 0.04, 0.14, petCol, 0, 0, 0, 18), cyl(0.014, 0.04, 0.04, petCol, 0, 0.09, 0, 18), cyl(0.016, 0.016, 0.018, mat('#1fa59a'), 0, 0.118, 0, 12));
  bottle.rotation.z = -Math.PI / 2;
  const lcd = group(-0.19, 0.045, 0.13, box(0.13, 0.06, 0.02, printed, 0, 0, 0), box(0.1, 0.034, 0.004, mat('#1c3fd6', { emissive: '#2a55ff', emissiveIntensity: 0.9 }), 0, 0.002, 0.011)); lcd.rotation.x = -0.6;
  const pet = group(2.52, 1.5225, 0.17, box(0.5, 0.024, 0.024, printed, 0, 0.012, -0.07), box(0.5, 0.024, 0.024, printed, 0, 0.012, 0.07), box(0.5, 0.024, 0.024, printed, 0, 0.2, -0.02),
    box(0.024, 0.024, 0.2, printed, -0.22, 0.012, 0), box(0.024, 0.024, 0.2, printed, 0.22, 0.012, 0),
    cyl(0.006, 0.006, 0.6, rail, 0.02, 0.105, 0, 8).rotateZ(Math.PI / 2), bottle,
    box(0.11, 0.06, 0.055, mat('#8d8f93', { roughness: 0.5 }), -0.06, 0.245, -0.02), cyl(0.035, 0.035, 0.03, mat('#77797d', { roughness: 0.5 }), 0.0, 0.245, 0.02, 16).rotateX(Math.PI / 2), cyl(0.022, 0.022, 0.05, printed, -0.13, 0.245, -0.02, 12).rotateZ(Math.PI / 2),
    lcd, box(0.1, 0.008, 0.075, mat('#c2281f', { roughness: 0.4 }), 0.0, 0.03, 0.125), box(0.07, 0.012, 0.05, mat('#2456c9', { roughness: 0.4 }), 0.0, 0.042, 0.125), box(0.02, 0.016, 0.03, mat('#2fa84f'), 0.045, 0.046, 0.125));
  for (const x of [-0.17, 0.17]) { const up = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.022, 3), printed)); up.rotation.set(Math.PI / 2, 0, 0); up.rotation.order = 'YXZ'; up.rotation.y = Math.PI / 2; up.scale.set(1, 1, 1.25); up.position.set(x, 0.11, -0.005); pet.add(up); }
  pet.scale.setScalar(1.2);
  add('pet-bottle-recycler', pet, (t, it) => { bottle.rotation.x = t * (0.9 + it.k * 3); });

  // The book that holds the quieter projects, in a row of plain ones
  const spine = canvasTex(64, 256, (g) => { g.fillStyle = '#ffd966'; g.fillRect(0, 0, 64, 256); g.fillStyle = '#1c1c1c'; g.fillRect(8, 14, 48, 3); g.fillRect(8, 239, 48, 3); g.save(); g.translate(32, 128); g.rotate(Math.PI / 2); g.font = '700 26px Montserrat, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('MORE PROJECTS', 0, 2); g.restore(); });
  const yellow = mat('#ffd966', { roughness: 0.6 });
  const tome = box(0.075, 0.32, 0.22, [yellow, yellow, mat('#f5f0e6'), yellow, mat('#fff', { map: spine, roughness: 0.6 }), yellow], 0, 0.16, 0);
  const book = group(3.03, 1.5225, 0.17, tome);
  [['#3f5d7a', 0.045, 0.27, -0.125], ['#8a4b3c', 0.04, 0.24, -0.078], ['#d9d2c6', 0.035, 0.26, 0.062], ['#44624d', 0.05, 0.25, 0.11]].forEach(([c, w, h, x]) => (x > 0 ? book : room).add(x > 0 ? box(w, h, 0.19, mat(c, { roughness: 0.7 }), x, h / 2, -0.005) : box(w, h, 0.19, mat(c, { roughness: 0.7 }), 3.03 + x, 1.5225 + h / 2, 0.165))); // the ones in front of the yellow book open it too
  const leaning = box(0.04, 0.25, 0.19, mat('#c98a3c', { roughness: 0.7 }), 0.175, 0.1195, -0.005); leaning.rotation.z = -0.22; book.add(leaning);
  add('more', book, (t, it) => { const nudge = Math.max(0, Math.sin(t * 0.8)) ** 8; tome.position.z = nudge * 0.035 + it.k * 0.07; tome.rotation.x = it.k * 0.08; });

  // Frames: the portrait opens About, the trio on the left wall opens Photography
  const frame = (w, h, src, color = '#2a2a2c') => group(0, 0, 0, box(w + 0.07, h + 0.07, 0.03, mat(color, { roughness: 0.5 }), 0, 0, 0.015), box(w + 0.01, h + 0.01, 0.004, mat('#faf8f4'), 0, 0, 0.031), (() => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.05, h - 0.05), photo(src, w - 0.05, h - 0.05)); p.position.z = 0.035; return p; })());
  const about = frame(0.62, 0.62, './about/repo/about-01.webp', '#b98954'); about.position.set(0.85, 2.1, 0);
  add('about', about, (t, it) => { about.rotation.z = Math.sin(t * 0.7 + 1) * 0.012 * (1 + it.k * 2); });
  const photos = new THREE.Group(); photos.rotation.y = Math.PI / 2;
  const hung = [[0.95, 0.68, './assets/photo-yosemite-pt1.webp', -1.5, 2.0], [0.5, 0.66, './assets/photo-birds.webp', -2.42, 2.12], [0.6, 0.44, './assets/photo-marine-reserve.webp', -2.4, 1.42], [0.55, 0.4, './assets/photo-hawks-canyon.webp', -1.35, 1.3]].map(([w, h, src, x, y]) => { const f = frame(w, h, src); f.position.set(x, y, 0); photos.add(f); return f; });
  add('photography', photos, (t, it) => hung.forEach((f, i) => { f.rotation.z = Math.sin(t * 0.6 + i * 2) * 0.01 * (1 + it.k * 2); }), 'always');
  // the degree, under the portrait
  const diploma = canvasTex(512, 384, (g) => {
    g.fillStyle = '#f6efdc'; g.fillRect(0, 0, 512, 384); g.strokeStyle = '#b8912f'; g.lineWidth = 6; g.strokeRect(16, 16, 480, 352); g.lineWidth = 1.5; g.strokeRect(26, 26, 460, 332);
    g.fillStyle = '#1c1c1c'; g.textAlign = 'center'; g.font = '700 40px Georgia, serif'; g.fillText('PURDUE UNIVERSITY', 256, 96);
    g.font = 'italic 20px Georgia, serif'; g.fillText('College of Engineering', 256, 130);
    g.font = 'italic 34px Georgia, serif'; g.fillText('Tobi Spitz', 256, 196); g.font = '700 25px Georgia, serif'; g.fillText('Electrical Engineering', 256, 244);
    g.fillStyle = '#cfb991'; g.beginPath(); g.arc(256, 306, 30, 0, 7); g.fill(); g.strokeStyle = '#8e6f3e'; g.lineWidth = 3; g.beginPath(); g.arc(256, 306, 22, 0, 7); g.stroke();
  });
  const degree = group(0.85, 1.4, 0, box(0.56, 0.44, 0.03, mat('#1c1c1c', { roughness: 0.4 }), 0, 0, 0.015), (() => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.375), new THREE.MeshBasicMaterial({ map: diploma, toneMapped: false })); p.position.z = 0.032; return p; })());
  room.add(degree);

  // Climate Action Plan: front-page news, propped against the left wall
  const head = text(links.get('cap'), '.room-name').toUpperCase();
  const paper = canvasTex(512, 704, (g) => {
    g.fillStyle = '#ece6d6'; g.fillRect(0, 0, 512, 704); g.fillStyle = '#161616'; g.textAlign = 'center';
    g.font = '700 46px Georgia, serif'; g.fillText('The Campus Times', 256, 62); g.fillRect(24, 78, 464, 4); g.fillRect(24, 86, 464, 1.5);
    g.font = '900 64px Georgia, serif'; head.split(' ').reduce((rows, w) => { const last = rows[rows.length - 1]; if (last && g.measureText(last + ' ' + w).width < 460) rows[rows.length - 1] = last + ' ' + w; else rows.push(w); return rows; }, []).forEach((row, i) => g.fillText(row, 256, 160 + i * 66));
    g.fillStyle = '#2e9e4f'; g.fillRect(24, 372, 220, 150); g.fillStyle = '#6fdc8c'; g.beginPath(); g.arc(134, 447, 48, 0, 7); g.fill();
    g.fillStyle = '#55524b'; for (let c = 0; c < 2; c++) for (let i = 0; i < (c ? 24 : 12); i++) g.fillRect(c ? 264 : 24, (c ? 376 : 540) + i * 13, (c ? 224 : 220) - (i % 5 === 4 ? 60 : 0), 5);
  });
  const sheet = mat('#ece6d6', { roughness: 0.9 });
  const news = group(0.1, 0, 1.75, box(0.52, 0.72, 0.012, [sheet, sheet, sheet, sheet, mat('#fff', { map: paper, roughness: 0.9 }), sheet], 0, 0.36, 0));
  news.rotation.y = Math.PI / 2;
  news.children[0].rotation.x = -0.2; news.children[0].position.z = 0.06;
  add('cap', news, (t, it) => { news.children[0].rotation.x = -0.2 - it.k * 0.06 + Math.sin(t * 0.9) * 0.008; });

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
    target.set(W / 2, tall ? 1.2 : 1.1, tall ? 0.8 : 1.05);
    dist = Math.max(2.3 / Math.sin(v), (tall ? 3.55 : 3.45) / Math.sin(hfov));
    camera.updateProjectionMatrix(); dirty = true;
  };
  new ResizeObserver(size).observe(stage); size();

  // ---- hover, focus and clicks
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), look = { x: 0, y: 0, tx: 0, ty: 0 };
  const hits = items.map((i) => i.hit), groups = items.map((i) => i.g);
  items.forEach((i) => { i.g.userData.owner = i; });
  let current = null, pinned = null;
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
    // whatever is in front wins: a model selects its item, and furniture or decoration in front of one blocks it.
    // An item's padded box only catches near misses, in front of whatever the ray reaches first.
    let reach = Infinity;
    for (const h of ray.intersectObjects(scene.children, true)) {
      if (!h.object.isMesh || !h.object.visible || h.object.userData.item) continue;
      let o = h.object; while (o && !o.userData.owner) o = o.parent;
      if (o) return o.userData.owner.id;
      reach = h.distance; break;
    }
    // a tight item's box is too roomy for a mouse (the coil) or covers bare wall between its parts (the photos, 'always')
    const loose = hits.filter((h) => { const t = h.userData.item.tight; return !t || (t !== 'always' && e.pointerType !== 'mouse'); });
    const near = ray.intersectObjects(loose, false)[0];
    return near && near.distance < reach ? near.object.userData.item.id : null;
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
