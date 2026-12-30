// Home page: a living-room corner where every object is a page. Hover or focus for a close-up
// and a description in the glass panel. The links and room still work without WebGL.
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

if (stage) start().catch((err) => { console.warn('3D room unavailable:', err); main.classList.remove('room-live'); });

async function start() {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true, alpha: true });
  if (!context) return;
  const [THREE, { RoomEnvironment }, { mergeGeometries }] = await Promise.all([
    import(`${vendor}three.module.min.js`), import(`${vendor}RoomEnvironment.js`), import(`${vendor}BufferGeometryUtils.js`),
  ]);
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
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

  const texture = (name, color = true) => {
    const t = loader.load('./assets/room/' + name + '.webp', () => { dirty = true; });
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const models = Promise.all([import(`${vendor}GLTFLoader.js`), import(`${vendor}meshopt_decoder.module.js`)])
    .then(([{ GLTFLoader }, { MeshoptDecoder }]) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder));
  const model = async (url) => (await models).loadAsync(url);
  // A whole-room view only needs silhouettes a few pixels wide. Load the original
  // showcase meshes on the first close-up; keep the light models for the overview.
  const detail = new Map();
  const levels = (id, file, original, build) => {
    let low, high, requested = false;
    const sync = () => {
      const selected = closeUp?.id === id;
      if (low) low.visible = !high || !selected;
      if (high) high.visible = selected || !low;
      if (selected && !requested) {
        requested = true;
        load(original, false);
      }
    };
    const load = (url, preview) => model(url).then(gltf => {
      const group = build(gltf);
      if (preview) low = group;
      else high = group;
      sync();
      dirty = true;
    }).catch(err => console.warn('Using room fallback for ' + url, err));
    detail.set(id, sync);
    load('./assets/room/' + file, true);
  };
  const mesh = (geo, m, x, y, z) => {
    const part = shade(new THREE.Mesh(geo, m)); part.position.set(x, y, z); return part;
  };
  const ring = (r, tube, m, y, arc = Math.PI * 2) =>
    mesh(new THREE.TorusGeometry(r, tube, 8, 56, arc), m, 0, y, 0).rotateX(Math.PI / 2);
  const cable = (points, radius, m, segments = 20) => {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
    return mesh(new THREE.TubeGeometry(path, segments, radius, 6), m, 0, 0, 0);
  };
  // Batch fixed parts by material. Add moving children after this step.
  const batch = (g) => {
    const byMaterial = new Map();
    for (const part of g.children) {
      if (!part.isMesh || Array.isArray(part.material) || !part.castShadow || !part.geometry.index) continue;
      if (!byMaterial.has(part.material)) byMaterial.set(part.material, []);
      byMaterial.get(part.material).push(part);
    }
    for (const [m, parts] of byMaterial) {
      if (parts.length < 2) continue;
      const geometries = parts.map(part => {
        part.updateMatrix();
        return part.geometry.clone().applyMatrix4(part.matrix);
      });
      g.remove(...parts);
      g.add(mesh(mergeGeometries(geometries), m, 0, 0, 0));
    }
    return g;
  };
  const grain = texture('walnut'), wrinkles = texture('foil', false);
  const timber = (color) => mat(color, { map: grain, roughness: 0.55 });
  const walnut = timber('#8e5733'), black = mat('#1b1c20', { roughness: 0.5 });
  const copper = mat('#d98b52', { metalness: 0.75, roughness: 0.32 });
  const alu = mat('#dedfe3', { metalness: 0.86, roughness: 0.3 });
  const brass = mat('#e4b955', { metalness: 0.78, roughness: 0.33 });
  const red = mat('#b4201d', { roughness: 0.42 });

  // ---- the room shell
  const W = 9, D = 8, H = 5, T = 0.14;
  const spruce = texture('spruce');
  spruce.wrapS = spruce.wrapT = THREE.RepeatWrapping; spruce.repeat.set(3, 1.5);
  const wallMat = mat('#ba855c', { map: spruce, roughness: 0.78 });
  const floor = mat('#966449', { map: spruce, roughness: 0.5 });
  const edge = timber('#81563e'), oak = timber('#8a5739'), door = timber('#a96a40');
  const dark = mat('#3b3a3d', { roughness: 0.5 });
  const room = new THREE.Group();
  room.add(
    box(W + T, T, D + T, [edge, edge, floor, edge, edge, edge], (W - T) / 2, -T / 2, (D - T) / 2),
    box(W + T, H, T, wallMat, (W - T) / 2, H / 2, -T / 2),
    box(T, H, D, wallMat, -T / 2, H / 2, D / 2),
    box(W + T, 0.061, T + 0.04, oak, (W - T) / 2, H, -T / 2),
    box(T + 0.04, 0.061, D, oak, -T / 2, H, D / 2),
    box(0.065, H, T + 0.036, edge, W, H / 2, -T / 2),
    box(T + 0.036, H, 0.065, edge, -T / 2, H / 2, D),
    box(0.075, H, 0.075, edge, 0, H / 2, 0),
    box(W, 0.096, 0.031, edge, W / 2, 0.048, 0.0155), box(0.031, 0.096, D, edge, 0.0155, 0.048, D / 2),
    box(W, 0.014, 0.04, door, W / 2, 0.098, 0.02), box(0.04, 0.014, D, door, 0.02, 0.098, D / 2),
    cyl(1.075, 1.075, 0.014, mat('#fff', { map: texture('rug'), roughness: 1 }), 2.66, 0.007, 1.944, 128),
  );

  // Sideboard with fluted sliding fronts, recessed drawers, turned legs and brass shoes.
  const sb = group(2.45, 0, 0.32, box(2.87, 0.539, 0.578, edge, 0, 0.48, 0),
    box(2.96, 0.045, 0.64, oak, 0, 0.7675, 0), box(2.91, 0.035, 0.61, oak, 0, 0.20, 0),
    box(2.90, 0.009, 0.617, brass, 0, 0.743, 0));
  for (const x of [-1.3, 1.3]) for (const z of [-0.22, 0.22]) {
    sb.add(cyl(0.044, 0.022, 0.19, walnut, x, 0.102, z, 16), cyl(0.027, 0.024, 0.045, brass, x, 0.0225, z, 16));
  }
  for (const side of [-1, 1]) {
    const x = side * 0.963;
    sb.add(box(0.941, 0.504, 0.021, oak, x, 0.479, 0.299),
      box(0.034, 0.519, 0.605, walnut, side * 1.424, 0.477, 0));
    for (let i = -10; i <= 10; i++) {
      sb.add(box(0.032, 0.454, 0.016, door, x + 0.042 * i, 0.479, 0.317));
    }
    sb.add(cyl(0.012, 0.012, 0.166, brass, x - side * 0.346, 0.48, 0.353));
    for (const y of [0.427, 0.533]) sb.add(cyl(0.009, 0.009, 0.03, brass, x - side * 0.346, y, 0.338).rotateX(Math.PI / 2));
  }
  for (const y of [0.306, 0.478, 0.65]) {
    sb.add(box(0.962, 0.156, 0.027, door, 0, y, 0.302),
      cyl(0.01, 0.01, 0.236, brass, 0, y, 0.343).rotateZ(Math.PI / 2));
    for (const x of [-0.08, 0.08]) sb.add(cyl(0.01, 0.01, 0.031, brass, x, y, 0.329).rotateX(Math.PI / 2));
  }
  room.add(batch(sb));
  const shelf = (x, y, w) => {
    room.add(box(w, 0.045, 0.38, oak, x, y, 0.19), box(w, 0.008, 0.009, brass, x, y - 0.011, 0.38));
    for (const dx of [0.18 - w / 2, w / 2 - 0.18]) {
      room.add(box(0.032, 0.192, 0.018, black, x + dx, y - 0.115, 0.012),
        box(0.032, 0.016, 0.314, black, x + dx, y - 0.03, 0.16),
        box(0.022, 0.016, 0.297, black, x + dx, y - 0.108, 0.148).rotateX(-0.53));
    }
  };
  shelf(2.35, 1.5, 2.0); shelf(2.96, 2.2, 2.0);
  batch(room);

  // Soft contact shadows for the feet and the hardware between the sun and the room fill.
  const shadeMap = canvasTex(128, 128, g => {
    const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, '#1d0f09cf'); fade.addColorStop(0.5, '#1d0f0980'); fade.addColorStop(1, '#1d0f0900');
    g.fillStyle = fade; g.fillRect(0, 0, 128, 128);
  });
  const contact = new THREE.MeshBasicMaterial({ map: shadeMap, transparent: true, depthWrite: false });
  const shadow = (x, y, z, w, d) => {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, d), contact);
    plane.rotation.x = -Math.PI / 2; plane.position.set(x, y + 0.002, z);
    plane.raycast = () => {}; room.add(plane);
  };
  shadow(2.47, 0, 0.43, 3.45, 0.86); shadow(4.72, 0, 0.9, 1.55, 1.38);
  shadow(0.42, 0, 0.42, 0.78, 0.78); shadow(0.36, 0, 2.95, 0.72, 0.72);
  shadow(1.45, 0.79, 0.32, 0.89, 0.64); shadow(2.81, 0.79, 0.32, 1.15, 0.64);
  shadow(1.78, 1.5225, 0.19, 0.82, 0.38); shadow(2.51, 1.5225, 0.19, 0.76, 0.38);

  const leaf = mat('#336442', { side: THREE.DoubleSide });
  const tip = mat('#719443', { side: THREE.DoubleSide });
  const vein = mat('#9ab461'), terracotta = mat('#b65831'), soil = mat('#2e211a');
  const plant = (x, y, z, scale) => {
    const pot = group(x, y, z,
      cyl(0.2, 0.132, 0.325, terracotta, 0, 0.187, 0),
      cyl(0.213, 0.211, 0.064, terracotta, 0, 0.33, 0),
      ring(0.208, 0.008, terracotta, 0.36), ring(0.187, 0.006, terracotta, 0.272),
      cyl(0.192, 0.192, 0.01, soil, 0, 0.364, 0),
      cyl(0.184, 0.166, 0.025, terracotta, 0, 0.0125, 0), ring(0.18, 0.009, terracotta, 0.028));
    for (let i = 0; i < 18; i++) {
      const angle = i * 2.4, dx = Math.cos(angle), dz = Math.sin(angle), reach = 0.33 + 0.13 * rnd() - 0.009 * i;
      const h = 0.44 + 0.025 * i, lift = 0.15 + 0.017 * i, width = 0.065 + rnd() * 0.055;
      const mid = t => {
        const r = 0.075 + (reach - 0.075) * t;
        return [r * dx, h + t * lift + 0.114 * Math.sin(Math.PI * t), r * dz];
      };
      const blade = new THREE.PlaneGeometry(1, 1, 6, 12);
      for (let j = 0; j <= 12; j++) {
        const t = j / 12, [px, py, pz] = mid(t), w = width * Math.sin(t * Math.PI) ** 0.7;
        for (let k = 0; k <= 6; k++) {
          const s = w * (k / 3 - 1);
          blade.attributes.position.setXYZ(j * 7 + k, px - dz * s, py + Math.abs(s) * 0.35 + s * Math.sin(angle + 2 * t), pz + dx * s);
        }
      }
      blade.computeVertexNormals();
      pot.add(mesh(blade, i % 3 === 0 ? tip : leaf, 0, 0, 0),
        cable([[0,0.36,0], mid(0), mid(0.3)], 0.005, leaf, 8),
        cable([0,0.25,0.5,0.75,1].map(mid), 0.002, vein, 12));
    }
    pot.scale.setScalar(scale); room.add(batch(pot));
  };
  plant(0.36, 0, 2.95, 0.86); plant(3.39, 2.2225, 0.17, 0.37);
  const warm = new THREE.PointLight('#ffe0ac', 2.2, 5, 2); warm.position.set(1.4, 2.48, 1.32); room.add(warm);
  scene.add(room);

  // ---- the things you can open
  const items = [];
  const add = (id, g, tick, padding = 0.04) => {
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    // measure in the group's own space, so its rotation and scale are not applied to the hit box twice
    const p = g.position.clone(), q = g.quaternion.clone(), sc = g.scale.clone();
    g.position.set(0, 0, 0); g.quaternion.identity(); g.scale.setScalar(1); g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(g);
    g.position.copy(p); g.quaternion.copy(q); g.scale.copy(sc); g.updateMatrixWorld(true);
    b.getSize(hit.scale).addScalar(padding); b.getCenter(hit.position); g.add(hit);
    const it = { id, g, hit, tick, padding, k: 0 };
    hit.userData.item = it; items.push(it); scene.add(g); return it;
  };

  // Tesla coil: the two cabinet bays face the viewer, as in the open-door build photo.
  const mahogany = timber('#573726');
  const hex = (r, h, y) => cyl(r, r, h, mahogany, 0, y, 0, 6);
  const tesla = group(4.72, 0, 0.9, hex(0.36, 0.045, 0.069), hex(0.345, 0.018, 0.092),
    hex(0.345, 0.016, 0.504), hex(0.36, 0.027, 0.525),
    box(0.384, 0.017, 0.32, oak, 0.074, 0.30, 0),
    box(0.115, 0.017, 0.32, oak, -0.209, 0.30, 0));
  const battery = mat('#333337'), capBlue = mat('#335899', { roughness: 0.34 });
  for (const s of [-1, 1]) {
    const x = s * 0.105;
    // Four fixed faces of the hexagon; each open leaf pivots at a front corner.
    const hinge = s * 0.276;
    tesla.add(box(0.019, 0.395, 0.32, mahogany, hinge, 0.30, 0),
      box(0.32, 0.395, 0.019, mahogany, hinge / 2, 0.30, -0.24).rotateY(s * Math.PI / 6),
      box(0.178, 0.145, 0.23, battery, x, 0.174, 0.084),
      box(0.132, 0.038, 0.005, black, x, 0.226, 0.20),
      box(0.158, 0.063, 0.009, dark, x, 0.17, 0.198),
      box(0.188, 0.024, 0.239, black, x, 0.252, 0.084),
      box(0.086, 0.014, 0.16, black, x, 0.271, 0.025),
      box(0.03, 0.395, 0.032, walnut, hinge - s * 0.006, 0.30, 0.15));
    const panel = group(hinge, 0.30, 0.176,
      box(0.312, 0.388, 0.018, walnut, s * 0.16, 0, -0.009),
      box(0.034, 0.072, 0.005, dark, s * 0.16, 0.075, 0),
      mesh(new THREE.TorusGeometry(0.032, 0.005, 8, 24), brass, s * 0.16, 0.054, -0.035));
    panel.rotation.y = -s * 0.32;
    for (const side of [-1, 1]) {
      panel.add(box(0.026, 0.388, 0.015, mahogany, s * (0.16 + side * 0.143), 0, -0.025),
        box(0.26, 0.028, 0.015, mahogany, s * 0.16, side * 0.18, -0.025),
        box(0.028, 0.046, 0.005, brass, s * 0.017, side * 0.136, 0.002),
        cyl(0.004, 0.004, 0.006, brass, s * 0.017, side * 0.136, 0.005).rotateX(Math.PI / 2),
        cyl(0.006, 0.006, 0.04, brass, s * 0.16, 0.075 + side * 0.015, -0.015).rotateX(Math.PI / 2));
      tesla.add(box(0.032, 0.023, 0.04, side > 0 ? red : alu, x + side * 0.06, 0.273, 0.11),
        cyl(0.012, 0.012, 0.012, alu, x + side * 0.06, 0.287, 0.11, 6),
        box(0.025, 0.046, 0.008, brass, hinge - s * 0.013, 0.30 + side * 0.136, 0.168),
        cyl(0.006, 0.006, 0.054, brass, hinge, 0.30 + side * 0.136, 0.176),
        box(0.018, 0.082, 0.012, battery, x + side * 0.061, 0.168, 0.20),
        box(0.032, 0.025, 0.015, alu, s * 0.186, 0.038, side * 0.17),
        cyl(0.027, 0.027, 0.024, black, s * 0.186, 0.027, side * 0.17, 18).rotateZ(Math.PI / 2));
    }
    tesla.add(batch(panel));
    const bank = x * 0.83 + 0.072;
    for (const [dx, y] of [[-0.042, 0.357], [0.042, 0.431]]) {
      const cx = bank + dx;
      tesla.add(box(0.03, y - 0.308, 0.16, black, cx, (y + 0.308) / 2, 0.04),
        cyl(0.043, 0.043, 0.166, black, cx, y, 0.04).rotateX(Math.PI / 2),
        cyl(0.041, 0.041, 0.005, capBlue, cx, y, 0.125).rotateX(Math.PI / 2),
        cyl(0.011, 0.011, 0.022, brass, cx, y, 0.138, 6).rotateX(Math.PI / 2));
      tesla.add(cable([[cx,y,0.15], [cx + 0.018,y + 0.01,0.17], [bank,0.469,0.14], [bank,0.5,-0.04]], 0.004, dx > 0 ? red : black));
    }
  }
  // Angle grinder on the left, driving a vertical phenolic spark-gap wheel through the shelf slot.
  const phenolic = mat('#923a1b', { roughness: 0.38 });
  tesla.add(cyl(0.041, 0.034, 0.196, black, -0.207, 0.389, -0.023).rotateX(Math.PI / 2),
    box(0.07, 0.045, 0.14, dark, -0.207, 0.331, 0.01),
    cyl(0.046, 0.04, 0.068, alu, -0.207, 0.389, 0.094, 8).rotateZ(Math.PI / 2),
    box(0.051, 0.045, 0.026, alu, -0.207, 0.389, 0.131),
    cyl(0.012, 0.012, 0.012, black, -0.207, 0.389, 0.145).rotateX(Math.PI / 2),
    cyl(0.028, 0.028, 0.018, alu, -0.165, 0.389, 0.094).rotateZ(Math.PI / 2),
    cyl(0.016, 0.016, 0.064, dark, -0.15, 0.389, 0.094).rotateZ(Math.PI / 2),
    cyl(0.094, 0.094, 0.012, phenolic, -0.135, 0.389, 0.094, 48).rotateZ(Math.PI / 2),
    cyl(0.013, 0.013, 0.013, alu, -0.122, 0.389, 0.094, 6).rotateZ(Math.PI / 2));
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    tesla.add(cyl(0.007, 0.007, 0.021, brass, -0.135, 0.389 + Math.sin(a) * 0.081, 0.094 + Math.cos(a) * 0.081, 6).rotateZ(Math.PI / 2));
  }
  for (const s of [-1, 1]) {
    for (const y of [0.374, 0.404]) {
      tesla.add(cyl(0.004, 0.004, 0.007, dark, -0.207 + s * 0.019, y, 0.145, 6).rotateX(Math.PI / 2));
    }
    tesla.add(box(0.012, 0.028, 0.017, copper, -0.135 + s * 0.032, 0.322, 0.142),
      cyl(0.006, 0.006, 0.022, brass, -0.135 + s * 0.025, 0.333, 0.142).rotateZ(Math.PI / 2));
  }

  // Fine enamel winding; a texture keeps the hundreds of turns from aliasing at room scale.
  const winding = canvasTex(32, 2048, (g) => {
    g.fillStyle = '#ad1520'; g.fillRect(0, 0, 32, 2048);
    for (let y = 0; y < 2048; y += 4) {
      g.fillStyle = '#e76241'; g.fillRect(0, y, 32, 1);
      g.fillStyle = '#841122'; g.fillRect(0, y + 2, 32, 1);
    }
  });
  const enamel = mat('#fff', { map: winding, metalness: 0.52, roughness: 0.26 });
  tesla.add(cyl(0.08, 0.08, 0.932, enamel, 0, 1.02, 0, 64),
    cyl(0.092, 0.092, 0.046, black, 0, 0.561, 0), cyl(0.086, 0.086, 0.055, black, 0, 1.493, 0),
    cyl(0.087, 0.087, 0.017, alu, 0, 1.493, 0), cyl(0.023, 0.023, 0.09, alu, 0, 1.54, 0));
  const turns = Array.from({ length: 241 }, (_, i) => {
    const a = i * Math.PI / 15, r = 0.105 + i * 0.00072;
    return [r * Math.cos(a), 0.64, r * Math.sin(a)];
  });
  tesla.add(cable(turns, 0.0065, copper, 384), ring(0.292, 0.005, copper, 0.684, 5.98));
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, x = Math.cos(a), z = Math.sin(a);
    tesla.add(box(0.213, 0.016, 0.016, black, x * 0.194, 0.627, z * 0.194).rotateY(-a),
      box(0.021, 0.111, 0.022, black, x * 0.198, 0.583, z * 0.198).rotateY(-a).rotateZ(-0.43),
      cyl(0.009, 0.009, 0.062, black, x * 0.292, 0.655, z * 0.292, 8),
      cyl(0.008, 0.008, 0.009, brass, x * 0.177, 0.543, z * 0.177, 6));
  }

  // Foil over a ribbed duct, laced to the hub with crossed bicycle spokes.
  const duct = new THREE.TorusGeometry(0.338, 0.103, 40, 384);
  const pos = duct.attributes.position, normal = duct.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getY(i), pos.getX(i));
    const ridge = 0.00029 * Math.cos(a * 96) + 0.00027 * Math.sin(a * 41 + pos.getZ(i) * 35);
    pos.setXYZ(i, pos.getX(i) + normal.getX(i) * ridge, pos.getY(i) + normal.getY(i) * ridge, pos.getZ(i) + normal.getZ(i) * ridge);
  }
  duct.computeVertexNormals();
  const foil = mat('#dfdfe6', { metalness: 0.94, roughness: 0.27, bumpMap: wrinkles, bumpScale: 0.013 });
  tesla.add(mesh(duct, foil, 0, 1.56, 0).rotateX(Math.PI / 2),
    ring(0.234, 0.009, alu, 1.56), cyl(0.038, 0.038, 0.034, black, 0, 1.556, 0));
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16, s = i % 2 ? 1 : -1, b = a + s * 1.1;
    tesla.add(cable([[0.034 * Math.cos(b), 1.56 + s * 0.012, 0.034 * Math.sin(b)],
      [0.233 * Math.cos(a), 1.56, 0.233 * Math.sin(a)]], 0.0017, alu, 1));
  }
  tesla.rotation.y = 0.32;
  tesla.scale.setScalar(1.5);
  const coilItem = add('tesla-coil', batch(tesla));

  // The face combines the four PCB plots; the six piece shapes come from the Chess showcase.
  const sq = 0.066;
  const board = mat('#fff', { map: texture('tiles'), roughness: 0.48 });
  const chess = group(1.45, 0.79, 0.34,
    box(0.62, 0.016, 0.62, black, 0, 0.008, 0),
    box(0.604, 0.04, 0.604, walnut, 0, 0.036, 0),
    box(0.62, 0.01, 0.62, black, 0, 0.061, 0),
    box(0.591, 0.004, 0.591, [black, black, board, black, black, black], 0, 0.068, 0));
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) {
    const d = s * (0.08 + i * 0.012);
    chess.add(box(0.006, 0.019, 0.003, black, d, 0.035, 0.302),
      box(0.003, 0.019, 0.006, black, 0.302, 0.035, d));
  }
  batch(chess);
  const at = (f, r) => [(f - 3.5) * sq, 0.07, (3.5 - r) * sq];
  const ivory = mat('#f4f0e6', { roughness: 0.42 });
  const mover = group(...at(4, 1), cyl(0.012, 0.021, 0.052, ivory, 0, 0.026, 0),
    mesh(new THREE.SphereGeometry(0.014, 16, 10), ivory, 0, 0.058, 0));
  const led = new THREE.Mesh(new THREE.PlaneGeometry(sq, sq), new THREE.MeshBasicMaterial({ color: '#14e646', transparent: true, opacity: 0, toneMapped: false }));
  led.rotation.x = -Math.PI / 2; led.position.set(...at(4, 3)); led.position.y += 0.001;
  chess.add(mover, led);
  levels('chess', 'men.glb', './projects/chess/showcase/men.glb', ({ scene: pieces }) => {
    pieces.updateMatrixWorld(true);
    const fixed = new THREE.Group(), pawn = new THREE.Group();
    for (const white of [true, false]) {
      for (const type of 'PRNBQK') {
        const files = [...(type === 'P' ? 'PPPPPPPP' : 'RNBQKBNR')];
        const rank = type === 'P' ? (white ? 1 : 6) : (white ? 0 : 7);
        const squares = files.flatMap((p, f) => p === type && !(f === 4 && rank === 1) ? [at(f, rank)] : []);
        for (const part of ['body', 'ring']) {
          const m = white && part === 'body' ? ivory : black;
          pieces.getObjectByName(type + '_' + part).traverse((o) => {
            if (!o.isMesh) return;
            const transform = new THREE.Matrix4().makeRotationY((white ? 0 : Math.PI) + (type === 'N' ? 0.4 : 0))
              .scale(new THREE.Vector3().setScalar(sq / 50)).multiply(o.matrixWorld);
            const set = shade(new THREE.InstancedMesh(o.geometry, m, squares.length));
            squares.forEach((xyz, i) => set.setMatrixAt(i, new THREE.Matrix4().makeTranslation(...xyz).multiply(transform)));
            set.raycast = () => {}; // use the board and its padded box
            fixed.add(set);
            if (white && type === 'P') {
              const piece = shade(new THREE.Mesh(o.geometry, m)); piece.applyMatrix4(transform);
              piece.raycast = () => {}; pawn.add(piece);
            }
          });
        }
      }
    }
    // Both sets of pieces share the animated pawn's transform.
    if (mover.children[0]?.isMesh) mover.clear();
    mover.add(pawn); chess.add(fixed);
    return { set visible(value) { pawn.visible = fixed.visible = value; } };
  });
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
  const halo = new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 8), new THREE.MeshBasicMaterial({ color: '#b98cff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); fly.add(halo);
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
    arcGlow.intensity = 0.27 + beat * 0.41 + it.k * 0.41; halo.scale.setScalar(0.8 + beat * 0.7);
    notes.forEach((s) => { const u = (t * 0.22 + s.userData.o) % 1; s.position.set(spark.x + 0.1 + Math.sin(u * 9 + s.userData.o * 9) * 0.07 + u * 0.1, spark.y + 0.08 + u * 0.42, spark.z + 0.1); s.material.opacity = Math.sin(u * Math.PI) * (0.55 + it.k * 0.45); });
  }, 0.24);
  levels('musical-flyback', 'tower.glb', `${vendor}../tower.glb`, (gltf) => {
    // materials by the names written into the GLB, as on the project page
    const look = { print: ['#4a5368', 0.62, 0.1], heatsink: ['#b4bac6', 0.32, 0.95], fan: ['#1c1f27', 0.45, 0], ferrite: ['#2b2c31', 0.6, 0], bobbin: ['#e9e2cf', 0.55, 0], copper: ['#cf7a3c', 0.32, 1], hvwire: ['#c21f2b', 0.45, 0],
      electrode: ['#9aa0aa', 0.35, 1], tungsten: ['#8b8f98', 0.3, 1], cap: ['#2c63c9', 0.4, 0], fr4: ['#8d7c45', 0.7, 0], mask: ['#02125e', 0.45, 0], silk: ['#f4f6fb', 0.8, 0], gold: ['#e0b04a', 0.28, 1] };
    const tower = new THREE.Group(), rods = new THREE.Box3();
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      // The compressed preview keeps the part name on the parent node.
      const [g, m] = (o.name.includes('__') ? o.name : o.parent.name).split('__'), l = look[m];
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
    fly.remove(standIn); fly.add(tower);
    // Refit the click box to the loaded tower.
    tower.updateMatrix();
    const fit = b.applyMatrix4(tower.matrix);
    fit.getSize(flyItem.hit.scale).addScalar(flyItem.padding); fit.getCenter(flyItem.hit.position);
    nextArc = 0;
    return tower;
  });

  // Foil-lined reflow oven, door down, with the actual temperature profile on its controller.
  const shell = mat('#252326', { metalness: 0.45, roughness: 0.4 });
  const lining = mat('#fff', { map: wrinkles, metalness: 0.74, roughness: 0.34, bumpMap: wrinkles, bumpScale: 0.045 });
  const glow = mat('#a7583e', { emissive: '#ff5912', roughness: 0.48, metalness: 0.6 });
  const oven = group(2.81, 0.79, 0.236,
    box(0.78, 0.033, 0.41, shell, 0, 0.054, 0), box(0.78, 0.039, 0.41, shell, 0, 0.396, 0),
    box(0.78, 0.32, 0.021, shell, 0, 0.224, -0.19), box(0.046, 0.32, 0.41, shell, -0.367, 0.224, 0),
    box(0.18, 0.32, 0.41, shell, 0.30, 0.224, 0), box(0.55, 0.305, 0.012, lining, -0.068, 0.223, -0.174),
    box(0.55, 0.016, 0.37, lining, -0.068, 0.079, 0.02),
    box(0.55, 0.011, 0.333, alu, -0.068, 0.169, 0.025),
    box(0.55, 0.018, 0.009, alu, -0.068, 0.174, 0.19));
  for (const s of [-1, 1]) {
    const x = -0.068 + 0.28 * s;
    oven.add(box(0.018, 0.313, 0.39, lining, x, 0.226, 0.018),
      box(0.019, 0.322, 0.016, alu, x, 0.226, 0.211),
      cyl(0.008, 0.008, 0.55, glow, -0.068, 0.336, s * 0.1, 12).rotateZ(Math.PI / 2));
    for (const z of [-0.149, 0.149]) oven.add(cyl(0.034, 0.03, 0.038, black, 0.33 * s, 0.019, z));
    for (let i = 0; i < 4; i++) oven.add(box(0.024, 0.008, 0.34, alu, x, 0.121 + i * 0.046, 0.022));
  }
  for (let i = 0; i < 14; i++) oven.add(box(0.003, 0.082, 0.009, black, 0.39, 0.30, 0.139 - i * 0.021));
  for (let i = 0; i < 33; i++) oven.add(box(0.005, 0.038, 0.135, alu, -0.31 + 0.015 * i, 0.359, 0.023));
  oven.add(box(0.57, 0.025, 0.312, shell, -0.068, 0.046, 0.367),
    box(0.56, 0.007, 0.302, lining, -0.068, 0.063, 0.367),
    box(0.53, 0.025, 0.026, black, -0.068, 0.025, 0.505),
    box(0.181, 0.006, 0.118, mat('#00815a'), -0.072, 0.178, 0.064),
    box(0.138, 0.223, 0.04, black, 0.301, 0.224, 0.225),
    box(0.045, 0.023, 0.011, red, 0.301, 0.089, 0.211),
    mesh(new THREE.PlaneGeometry(0.123, 0.177), new THREE.MeshBasicMaterial({ map: texture('reflow'), toneMapped: false }), 0.301, 0.223, 0.246));
  for (let i = 0; i < 6; i++) {
    oven.add(cyl(0.006, 0.006, 0.029, black, -0.132 + 0.023 * i, 0.195, 0.036),
      box(0.015, 0.005, 0.027, alu, -0.132 + 0.023 * i, 0.183, 0.093));
  }
  for (const [i, m] of [red, brass, black].entries()) {
    const x = 0.295 + i * 0.006;
    oven.add(cable([[x,0.332,0.23], [x - 0.006,0.354,0.225], [x,0.37,0.20]], 0.0026, m));
  }
  oven.add(cable([[0.15,0.374,0], [0.11,0.26,0.11], [0.025,0.187,0.077], [-0.066,0.187,0.073]], 0.0026, black));
  for (const side of [-1, 1]) {
    oven.add(box(0.012, 0.009, 0.33, alu, -0.068 + side * 0.258, 0.179, 0.025),
      cyl(0.014, 0.014, 0.059, black, -0.068 + side * 0.239, 0.056, 0.209).rotateZ(Math.PI / 2),
      box(0.005, 0.002, 0.29, lining, -0.068 + side * 0.097, 0.067, 0.367));
    for (const y of [0.121, 0.326]) {
      oven.add(cyl(0.004, 0.004, 0.004, brass, 0.301 + side * 0.059, y, 0.246, 6).rotateX(Math.PI / 2));
    }
  }
  for (let row = 0; row < 3; row++) for (let i = 0; i < 8; i++) {
    const x = -0.146 + 0.021 * i, z = 0.057 + 0.012 * row;
    oven.add(box(0.012, 0.004, 0.006, black, x, 0.183, z), box(0.016, 0.002, 0.004, brass, x, 0.182, z));
  }
  batch(oven);
  const ovenLight = new THREE.PointLight('#ff802e', 0.09, 0.68, 2);
  ovenLight.position.set(-0.086, 0.276, 0.124); oven.add(ovenLight);
  add('reflow-oven', oven, (t, it) => {
    const heat = 0.55 + 0.45 * Math.sin(t * 0.9) + it.k * 0.55;
    glow.emissiveIntensity = 0.8 + heat * 2;
    ovenLight.intensity = 0.045 + heat * 0.095;
  });

  // Filament extruder: T-slot frame, auger drive, wire cage, take-up reel and guide rollers.
  const guard = mat('#ffbf19', { roughness: 0.44, metalness: 0.36 });
  const ext = group(1.704, 1.5225, 0.19,
    box(0.455, 0.027, 0.027, alu, 0.006, 0.014, 0.107),
    box(0.397, 0.027, 0.027, alu, 0.035, 0.014, -0.104),
    box(0.03, 0.415, 0.03, alu, -0.164, 0.235, -0.032),
    box(0.006, 0.415, 0.031, dark, -0.164, 0.235, -0.032),
    box(0.031, 0.415, 0.006, dark, -0.164, 0.235, -0.032),
    box(0.456, 0.006, 0.028, dark, 0.006, 0.014, 0.107),
    box(0.043, 0.133, 0.036, black, -0.176, 0.263, -0.065),
    box(0.06, 0.047, 0.057, alu, 0.022, 0.052, 0.031),
    box(0.174, 0.091, 0.045, alu, 0.079, 0.073, -0.075));
  for (const x of [-0.164, 0.019, 0.187]) {
    ext.add(box(0.027, 0.027, 0.243, alu, x, 0.014, 0), box(0.006, 0.028, 0.244, dark, x, 0.014, 0));
  }
  const barrel = group(-0.125, 0, 0.012,
    cyl(0.019, 0.019, 0.209, brass, 0, 0.263, 0),
    cyl(0.029, 0.029, 0.018, alu, 0, 0.347, 0, 8),
    cyl(0.072, 0.028, 0.06, black, 0, 0.389, 0, 4).rotateY(0.785),
    box(0.084, 0.012, 0.096, black, 0, 0.419, -0.018),
    cyl(0.025, 0.025, 0.053, alu, 0, 0.45, 0),
    box(0.055, 0.043, 0.055, dark, 0, 0.497, 0),
    box(0.057, 0.01, 0.057, alu, 0, 0.52, 0),
    box(0.057, 0.009, 0.057, alu, 0, 0.476, 0),
    cyl(0.029, 0.009, 0.031, alu, 0, 0.186, 0, 6),
    box(0.052, 0.051, 0.031, black, 0, 0.126, -0.023),
    cyl(0.022, 0.022, 0.009, dark, 0, 0.125, -0.005).rotateX(Math.PI / 2));
  for (let i = 0; i < 22; i++) {
    const a = i * Math.PI / 11;
    barrel.add(cyl(0.0017, 0.0017, 0.135, guard, Math.sin(a) * 0.041, 0.269, Math.cos(a) * 0.041, 6));
  }
  for (const y of [0.203, 0.251, 0.333]) barrel.add(ring(0.041, 0.0025, guard, y));
  for (const s of [-1, 1]) {
    for (const z of [-0.02, 0.02]) barrel.add(cyl(0.004, 0.004, 0.101, alu, s * 0.02, 0.475, z, 6));
    ext.add(box(0.017, 0.107, 0.017, alu, 0.187, 0.081, 0.022 + s * 0.062),
      cyl(0.012, 0.012, 0.041, black, 0.022 + s * 0.014, 0.081, 0.052).rotateX(Math.PI / 2));
  }
  ext.add(cable([[-0.125,0.168,0.012], [-0.125,0.089,0.022], [-0.06,0.069,0.033], [0.022,0.094,0.044], [0.182,0.193,0.02]], 0.002, red));
  const filament = mat('#e1e2e5');
  const exSpool = group(0.187, 0.132, 0.022,
    cyl(0.073, 0.073, 0.069, filament, 0, 0, 0).rotateX(Math.PI / 2),
    cyl(0.022, 0.022, 0.101, black, 0, 0, 0).rotateX(Math.PI / 2),
    cyl(0.008, 0.008, 0.149, alu, 0, 0, 0).rotateX(Math.PI / 2));
  const flange = mat('#ccd0d8', { side: THREE.DoubleSide, transparent: true, opacity: 0.48 });
  for (const z of [-0.038, 0.038]) {
    exSpool.add(mesh(new THREE.RingGeometry(0.021, 0.096, 48), flange, 0, 0, z),
      mesh(new THREE.TorusGeometry(0.096, 0.003, 6, 48), dark, 0, 0, z));
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      exSpool.add(box(0.078, 0.003, 0.005, dark, Math.cos(a) * 0.058, Math.sin(a) * 0.058, z).rotateZ(a));
    }
  }
  // Barrel heater, fan grille, controller and drive hardware.
  for (let i = 0; i < 9; i++) barrel.add(ring(0.023, 0.004, copper, 0.229 + i * 0.009));
  for (const r of [0.007, 0.012, 0.017, 0.021]) {
    barrel.add(mesh(new THREE.TorusGeometry(r, 0.0008, 5, 24), alu, 0, 0.125, 0.001));
  }
  for (const s of [-1, 1]) {
    barrel.add(box(0.002, 0.068, 0.002, dark, 0, 0.125, 0.002).rotateZ(s * Math.PI / 4));
    for (const dy of [-0.021, 0.021]) {
      barrel.add(cyl(0.003, 0.003, 0.004, alu, s * 0.021, 0.125 + dy, -0.007, 6).rotateX(Math.PI / 2));
    }
    ext.add(cyl(0.009, 0.009, 0.006, alu, 0.022 + s * 0.014, 0.081, 0.074, 6).rotateX(Math.PI / 2),
      cyl(0.011, 0.011, 0.006, brass, 0.187, 0.132, 0.077 * s + 0.022, 6).rotateX(Math.PI / 2),
      cable([[0.022,0.052 + s * 0.009,0.096], [0.187,0.132 + s * 0.009,0.096]], 0.002, black, 1));
  }
  for (let i = 0; i < 8; i++) {
    ext.add(mesh(new THREE.TorusGeometry(0.071, 0.004, 5, 48), filament, 0.187, 0.132, -0.008 + 0.008 * i));
  }
  const display = canvasTex(256, 96, g => {
    g.fillStyle = '#174bca'; g.fillRect(0, 0, 256, 96);
    g.fillStyle = '#aeedff'; g.font = 'bold 34px monospace';
    g.fillText('Progress:0%', 12, 39); g.fillText('Temp: 24°C', 12, 79);
  });
  const controls = group(-0.115, 0.044, 0.092,
    box(0.128, 0.05, 0.047, black),
    box(0.079, 0.033, 0.006, dark, -0.016, 0, 0.025),
    mesh(new THREE.PlaneGeometry(0.069, 0.026), new THREE.MeshBasicMaterial({ map: display }), -0.016, 0, 0.029),
    cyl(0.013, 0.013, 0.015, dark, 0.043, 0, 0.031).rotateX(Math.PI / 2));
  controls.rotation.x = -0.58;
  ext.add(controls, cyl(0.009, 0.009, 0.04, dark, 0.022, 0.052, 0.085).rotateX(Math.PI / 2),
    cable([[-0.151,0.491,0.011], [-0.164,0.485,-0.055], [-0.152,0.268,-0.064], [-0.151,0.092,-0.047], [-0.148,0.042,0.078]], 0.003, black),
    cable([[-0.151,0.485,0.011], [-0.158,0.48,-0.055], [-0.146,0.268,-0.064], [-0.145,0.092,-0.047], [-0.142,0.042,0.078]], 0.002, red));
  batch(ext).add(batch(barrel), batch(exSpool));
  // Turn the LCD and take-up reel out toward the viewer, keeping both rails on the shelf.
  ext.rotation.y = 0.29;
  ext.scale.setScalar(1.03);
  add('filament-extruder', ext, (t, it) => { exSpool.rotation.z = -t * (0.8 + it.k * 3); });

  // Bottle Prep Assembly, with the PET preform centred on the chuck's axis.
  const petCol = mat('#9bdde6', { transparent: true, opacity: 0.48, roughness: 0.14, depthWrite: false });
  const profile = [[0, -87], [29, -87], [34, -84], [35, -78], [35, -71], [33, -69],
    [35, -66], [35, -51], [33, -47], [35, -42], [35, 17], [33, 21], [35, 25], [35, 37],
    [33, 47], [26, 54], [14, 65], [13, 69], [16, 70], [16, 73], [12, 74], [12, 83]];
  const bottle = group(-0.017, 0.0633, -0.0475,
    mesh(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r / 1000, y / 1000)), 32), petCol, 0, 0, 0),
    cyl(0.014, 0.014, 0.014, mat('#0c807c'), 0, 0.081, 0));
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * Math.PI / 5;
    bottle.add(mesh(new THREE.SphereGeometry(0.011, 10, 8), petCol, Math.cos(a) * 0.022, -0.083, Math.sin(a) * 0.022));
  }
  bottle.rotation.set(0, 0, -Math.PI / 2, 'ZYX');
  const rails = group(0, 0, 0, box(0.34, 0.035, 0.022, black, 0, 0.133, -0.101),
    box(0.25, 0.036, 0.04, black, 0, 0.018, 0),
    box(0.12, 0.05, 0.06, black, -0.178, 0.048, 0.109),
    box(0.078, 0.026, 0.005, mat('#3966bb'), -0.182, 0.051, 0.14));
  for (const x of [-0.133, 0.157]) rails.add(box(0.04, 0.04, 0.29, black, x, 0.02, 0),
    box(0.031, 0.11, 0.06, black, x, 0.095, -0.101));
  const pet = group(2.51, 1.5225, 0.19, rails, bottle);
  pet.scale.setScalar(1.2);
  add('pet-bottle-recycler', pet, (t, it) => { bottle.rotation.y = t * (0.9 + it.k * 3); });
  model('./assets/room/recycler.glb').then(({ scene: machine }) => {
    machine.traverse((o) => {
      if (!o.isMesh) return;
      const metal = o.parent.name === 'metal';
      o.material = mat('#fff', { vertexColors: true, roughness: metal ? 0.33 : 0.52, metalness: metal ? 0.78 : 0 });
      // Test the actual rails before the books behind them, not just the fallback box.
      shade(o);
    });
    pet.remove(rails); pet.add(machine); dirty = true;
  }).catch(err => console.warn('Using recycler fallback', err));

  // Both spines face the overview camera. Frame the pair together so switching
  // books doesn't move the other title out from under the pointer.
  const pages = mat('#e7d8bb');
  const bookCentre = new THREE.Vector3(3.05, 1.7025, 0.19);
  const book = (id, offset, color, ink) => {
    const spine = canvasTex(448, 1024, (g, w, h) => {
      g.fillStyle = color; g.fillRect(0, 0, w, h);
      g.fillStyle = ink;
      for (const y of [54, h - 80]) {
        g.fillRect(32, y, w - 64, 8); g.fillRect(32, y + 19, w - 64, 3);
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 72px Georgia, serif';
      const words = text(links.get(id), '.room-name').toUpperCase().split(' ');
      words.forEach((word, i) => g.fillText(word, w / 2, h / 2 + (i - (words.length - 1) / 2) * 88, w - 58));
      if (id === 'per') {
        for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) {
          if ((i + j) % 2) g.fillRect(134 + i * 30, 194 + j * 30, 30, 30);
        }
      } else {
        g.strokeStyle = ink; g.lineWidth = 9;
        for (const bend of [-1, 0, 1]) {
          g.beginPath(); g.moveTo(112, 242);
          g.quadraticCurveTo(224, 242 + bend * 124, 336, 242); g.stroke();
        }
        for (const x of [112, 336]) {
          g.beginPath(); g.arc(x, 242, 17, 0, Math.PI * 2); g.fill();
        }
      }
    });
    const cover = mat(color);
    const volume = group(0, 0, 0, box(0.15, 0.348, 0.186, pages),
      box(0.158, 0.36, 0.01, mat('#fff', { map: spine }), 0, 0, 0.095));
    for (const side of [-1, 1]) volume.add(box(0.004, 0.36, 0.2, cover, side * 0.077, 0, 0));
    const binding = group(0, 0, 0, batch(volume));
    binding.position.copy(bookCentre); binding.rotateY(0.46).translateX(offset);
    return add(id, binding, (t, it) => { volume.position.z = it.k * 0.065; }, 0.012);
  };
  const books = [book('per', -0.085, '#ffd366', '#271c14'), book('pitch-strings', 0.085, '#243c78', '#ccf4ff')];

  // Frames: the portrait opens About, the gallery on the left wall opens Photography
  // Recess the print and mat inside the four rails, rather than painting the frame on the print.
  const gilt = mat('#bd914b', { roughness: 0.34, metalness: 0.66 });
  const mount = mat('#f1e9d9');
  const frame = (w, h, print, color = '#292429') => {
    const trim = mat(color, { roughness: 0.42 });
    const f = group(0, 0, 0, box(w, h, 0.028, mount, 0, 0, 0.014));
    for (const s of [-1, 1]) {
      f.add(box(w + 0.064, 0.032, 0.055, trim, 0, s * (h / 2 + 0.016), 0.0275),
        box(0.032, h, 0.055, trim, s * (w / 2 + 0.016), 0, 0.0275),
        box(w, 0.006, 0.012, gilt, 0, s * (h / 2 - 0.003), 0.034),
        box(0.006, h, 0.012, gilt, s * (w / 2 - 0.003), 0, 0.034));
    }
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.064, h - 0.064),
      typeof print === 'string' ? photo(print, w - 0.064, h - 0.064) : new THREE.MeshBasicMaterial({ map: print, toneMapped: false }));
    face.position.z = 0.029; f.add(face);
    return batch(f);
  };
  const photos = new THREE.Group(); photos.rotation.y = Math.PI / 2;
  const hung = [
    [0.62, 1.05, 'photography/yosemitie-pt2/photo-yosemitie-pt2-01', 2.65, 2.25],
    [0.62, 1.05, 'assets/room/blackbird', 1.88, 2.25],
    [0.62, 0.38, 'photography/rock-tree/photo-rock-tree-22', 2.65, 1.39],
    [0.62, 0.38, 'photography/yosemitie-pt3/photo-yosemitie-pt3-09', 1.88, 1.39],
  ].map(([w, h, src, z, y]) => {
    const f = frame(w, h, './' + src + '.webp'); f.position.set(-z, y, 0); photos.add(f); return f;
  });
  add('photography', photos, (t, it) => hung.forEach((f, i) => { f.rotation.z = Math.sin(t * 0.6 + i * 2) * 0.01 * (1 + it.k * 2); }), 0);
  // The degree hangs beside the shelves.
  const diploma = canvasTex(1024, 768, (g) => {
    g.scale(2, 2);
    g.fillStyle = '#f6efdc'; g.fillRect(0, 0, 512, 384); g.strokeStyle = '#b8912f'; g.lineWidth = 6; g.strokeRect(16, 16, 480, 352); g.lineWidth = 1.5; g.strokeRect(26, 26, 460, 332);
    g.fillStyle = '#1c1c1c'; g.textAlign = 'center'; g.font = '700 40px Georgia, serif'; g.fillText('PURDUE UNIVERSITY', 256, 96);
    g.font = 'italic 20px Georgia, serif'; g.fillText('College of Engineering', 256, 130);
    g.font = 'italic 34px Georgia, serif'; g.fillText('Tobi Spitz', 256, 196); g.font = '700 25px Georgia, serif'; g.fillText('Electrical Engineering', 256, 244);
    g.fillStyle = '#cfb991'; g.beginPath(); g.arc(256, 306, 30, 0, 7); g.fill(); g.strokeStyle = '#8e6f3e'; g.lineWidth = 3; g.beginPath(); g.arc(256, 306, 22, 0, 7); g.stroke();
  });
  const degree = frame(0.56, 0.44, diploma);
  const portrait = frame(0.43, 0.43, links.get('about').querySelector('img').src, '#693e24');
  portrait.position.y = -0.58;
  add('about', group(0.85, 2.07, 0, degree, portrait));

  // A mounted front page, with the graphic from the Climate Action Plan coverage.
  const head = text(links.get('cap'), '.room-name').toUpperCase();
  const paper = canvasTex(1024, 1408, (g) => {
    g.scale(2, 2); g.fillStyle = '#f0eada'; g.fillRect(0, 0, 512, 704);
    g.fillStyle = '#191916'; g.textAlign = 'center';
    g.font = 'bold 50px Georgia, serif'; g.fillText('Purdue Exponent', 256, 60);
    g.fillRect(20, 73, 472, 5); g.fillRect(20, 105, 472, 2);
    g.font = 'bold 15px Georgia, serif'; g.fillText('CAMPUS   /   ENVIRONMENT                                TOP STORY', 256, 97);
    g.font = '900 82px Georgia, serif';
    const words = head.split(' ');
    g.fillText(words.shift(), 256, 190, 472); g.fillText(words.join(' '), 256, 264, 472);
    g.fillRect(20, 281, 472, 2);
    g.fillStyle = '#446d59'; g.fillRect(20, 300, 472, 248);
    g.fillStyle = '#363632'; g.font = 'italic bold 22px Georgia, serif'; g.fillText('Unpacking the Climate Action Plan', 256, 577);
    for (let c = 0; c < 3; c++) for (let i = 0; i < 13; i++) {
      g.fillRect(20 + c * 160, 592 + i * 7, 150 - (i % 7 === 5 ? 34 : 0) - rnd() * 8, 3);
    }
  });
  const cover = new Image();
  cover.onload = () => {
    paper.image.getContext('2d').drawImage(cover, 20, 300, 472, 248);
    paper.needsUpdate = true; dirty = true;
  };
  cover.src = './assets/cap-02.webp';
  const news = frame(0.78, 1.05, paper, '#52301e');
  news.position.set(0, 1.99, 1.03); news.rotation.y = Math.PI / 2;
  add('cap', news);

  // The camera shares the Photography link with the gallery.
  const glass = mat('#294466', { roughness: 0.09, metalness: 0.68 });
  const cam = group(2.46, 2.2225, 0.16,
    box(0.202, 0.112, 0.084, black, 0, 0.061, 0),
    box(0.203, 0.017, 0.085, alu, 0, 0.115, 0),
    box(0.202, 0.008, 0.085, dark, 0, 0.004, 0),
    box(0.048, 0.11, 0.061, dark, -0.08, 0.056, 0.035),
    box(0.068, 0.029, 0.069, black, 0.01, 0.132, 0),
    box(0.044, 0.008, 0.045, alu, 0.01, 0.15, -0.013),
    cyl(0.021, 0.021, 0.018, black, 0.073, 0.13, 0),
    cyl(0.018, 0.018, 0.015, black, -0.068, 0.128, -0.013),
    cyl(0.012, 0.012, 0.009, red, -0.077, 0.121, 0.043));
  for (const [r, z, depth, m] of [[0.055,0.047,0.012,alu], [0.051,0.1,0.104,black], [0.052,0.068,0.005,red],
    [0.054,0.12,0.029,dark], [0.042,0.153,0.006,dark], [0.036,0.156,0.006,glass]]) {
    cam.add(cyl(r, r, depth, m, 0.01, 0.062, z, 40).rotateX(Math.PI / 2));
  }
  for (let i = 0; i < 54; i++) {
    const a = i * Math.PI / 27;
    cam.add(box(0.003, 0.003, 0.026, black, 0.01 + 0.054 * Math.cos(a), 0.062 + 0.054 * Math.sin(a), 0.12).rotateZ(a));
  }
  batch(cam); cam.rotation.y = 0.35; cam.scale.setScalar(1.45);
  const camItem = add('photography', cam, (t, it) => { cam.rotation.y = 0.35 + Math.sin(t * 0.5) * 0.12 + it.k * 0.2; });

  // ---- camera, sizing
  const target = new THREE.Vector3(2.56, 1.24, 1.05), dir = new THREE.Vector3(1, 0.52, 1.25).normalize();
  let viewAspect;
  let dist = 12, dirty = true;
  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    // Render behind the glass, but center each shot in the unobstructed area.
    const inset = parseFloat(getComputedStyle(stage).paddingLeft);
    viewAspect = (w - inset) / h;
    renderer.setSize(w, h, false);
    camera.setViewOffset(w, h, -inset / 2, 0, w, h);
    const v = THREE.MathUtils.degToRad(camera.fov) / 2, hfov = Math.atan(Math.tan(v) * viewAspect);
    dist = Math.max(2.28 / Math.sin(v), 3.35 / Math.sin(hfov));
    dirty = true;
  };
  new ResizeObserver(size).observe(stage);

  // ---- hover, focus and clicks
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), look = { x: 0, y: 0, tx: 0, ty: 0 };
  // Unpadded objects (e.g. the gallery with gaps between frames) need a direct hit.
  const hits = items.filter(i => i.padding).map(i => i.hit);
  items.forEach((i) => { i.g.userData.owner = i; });
  let current = null, pinned = null;
  const show = (id) => {
    if (id === current) return; current = id; dirty = true;
    links.forEach((a, k) => a.classList.toggle('is-active', k === id));
    main.classList.toggle('room-has-card', !!id);
    if (!id) return;
    const a = links.get(id);
    card.kind.textContent = a.dataset.kind;
    card.title.textContent = a.dataset.title || text(a, '.room-name');
    card.text.textContent = text(a, '.room-desc');
    card.open.href = a.href;
    card.open.querySelector('span').textContent = a.dataset.cta || 'Open';
  };
  // Close-ups use the item's local centre. Direction, distance and minimum horizontal
  // framing vary by subject: look down on the board and straight at the wall prints.
  const shots = {
    'tesla-coil': [0.69, 0.23, 1, 6.8, 4.65],
    chess: [0.43, 1.06, 1, 1.92, 2.25],
    'musical-flyback': [0.38, 0.20, 1, 4.65, 1.8],
    'reflow-oven': [0.36, 0.32, 1, 1.97, 2.55],
    'filament-extruder': [0.36, 0.31, 1, 1.65, 1.55],
    'pet-bottle-recycler': [0.43, 0.52, 1, 1.39, 1.92],
    books: [0.62, 0.22, 1, 1.17, 1.25],
    photography: [1, 0.07, 0.12, 4.6, 4.1],
    camera: [0.61, 0.29, 1, 1.04, 1.12],
    about: [0.19, 0.06, 1, 2.96, 1.9],
    cap: [1, 0.04, 0.09, 3, 2.37],
  };
  const aim = target.clone(), destination = new THREE.Vector3(), eye = new THREE.Vector3();
  let closeUp = null;
  const zoom = (item, preview = true) => {
    if (item && preview) show(item.id);
    else if (item && current !== item.id) show(null);
    if (closeUp === item) return;
    closeUp = item; dirty = true;
    detail.forEach(sync => sync());
  };
  // Keep the intro available while moving from a frame or About to its link.
  const dismissIntro = (e) => {
    if (current !== 'about' || e?.pointerType === 'touch') return;
    if (card.root.contains(e?.relatedTarget) || card.open.matches(':focus-visible')) return;
    show(null);
  };
  main.querySelector('.room-side').addEventListener('pointerleave', dismissIntro);
  card.open.addEventListener('blur', dismissIntro);
  const moveCamera = (t, dt) => {
    if (closeUp) {
      const isBook = books.includes(closeUp);
      const [x, y, z, height, width] = isBook ? shots.books : closeUp === camItem ? shots.camera : shots[closeUp.id];
      if (isBook) destination.copy(bookCentre);
      else closeUp.hit.getWorldPosition(destination);
      eye.set(x, y, z).normalize().multiplyScalar(Math.max(height, width / viewAspect)).add(destination);
    } else {
      destination.copy(target);
      eye.copy(dir).applyAxisAngle(THREE.Object3D.DEFAULT_UP, reduce ? 0 : -look.x * 0.055 + Math.sin(t * 0.25) * 0.014);
      if (!reduce) eye.y += look.y * 0.023;
      eye.normalize().multiplyScalar(dist).add(target);
    }
    const ease = reduce || !camera.position.lengthSq() ? 1 : 1 - Math.exp(-dt * 9);
    aim.lerp(destination, ease);
    camera.position.lerp(eye, ease);
    camera.lookAt(aim);
  };
  // Some browsers still dispatch clicks as MouseEvents without a pointerType.
  const isMouse = e => !e.pointerType || e.pointerType === 'mouse';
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
      if (o) return o.userData.owner;
      reach = h.distance; break;
    }
    const near = ray.intersectObjects(hits, false)[0];
    if (near && near.distance < reach) return near.object.userData.item;
    // Retain a tower over empty space, never over a different visible project.
    return isMouse(e) && inTowerBounds(e, r) ? over : null;
  };
  let over = null, dwell = 0;
  const anchor = new THREE.Vector2();
  const atAnchor = e => over && closeUp === over && Math.hypot(e.clientX - anchor.x, e.clientY - anchor.y) < 14;
  // Keep a continuous target from the original hover point to the moving tower.
  // Project the box, not the thin rods or winding, and don't let the anchor drift.
  const projection = new THREE.Matrix4(), bounds = new THREE.Box3();
  const inTowerBounds = (e, r) => {
    if (closeUp !== over || (over !== flyItem && over !== coilItem)) return false;
    const margin = r.height * 0.07;
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(over.hit.matrixWorld);
    bounds.min.setScalar(-0.5); bounds.max.setScalar(0.5);
    bounds.applyMatrix4(projection);
    return e.clientX >= Math.min(anchor.x, r.left + (1 + bounds.min.x) * r.width / 2) - margin &&
      e.clientX <= Math.max(anchor.x, r.left + (1 + bounds.max.x) * r.width / 2) + margin &&
      e.clientY >= Math.min(anchor.y, r.top + (1 - bounds.max.y) * r.height / 2) - margin &&
      e.clientY <= Math.max(anchor.y, r.top + (1 - bounds.min.y) * r.height / 2) + margin;
  };
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || atAnchor(e)) return;
    const item = pick(e);
    if (item === over) {
      if (item && closeUp !== item) anchor.set(e.clientX, e.clientY);
      return;
    }
    anchor.set(e.clientX, e.clientY);
    over = item;
    stage.style.cursor = item ? 'pointer' : '';
    clearTimeout(dwell);
    // A short dwell avoids flying between projects on the way to the card's button.
    dwell = setTimeout(() => {
      zoom(item);
      if (!item) dismissIntro();
    }, item ? 200 : current === 'about' ? 300 : 140);
  });
  stage.addEventListener('pointerleave', (e) => {
    look.tx = look.ty = 0; over = null; clearTimeout(dwell);
    stage.style.cursor = ''; zoom(null);
    if (!main.contains(e.relatedTarget)) dismissIntro(e);
  });
  stage.addEventListener('click', (e) => {
    const touch = !isMouse(e);
    const item = !touch && atAnchor(e) ? over : pick(e);
    if (!item) { pinned = null; zoom(null); show(null); return; }
    show(item.id);
    if (touch && pinned !== item) { pinned = item; dirty = true; return; }
    location.href = links.get(item.id).href;
  });
  links.forEach((a, id) => {
    const item = items.find(it => it.id === id);
    const leave = (e) => {
      if (closeUp === item) zoom(null);
      if (id === 'about' && e.type === 'blur') dismissIntro(e);
    };
    // Keep tap navigation unchanged: first tap previews, second tap opens.
    a.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') zoom(item, id !== 'about'); });
    a.addEventListener('pointerleave', leave);
    a.addEventListener('focus', () => {
      if (!a.matches(':focus-visible')) return;
      clearTimeout(dwell);
      zoom(item);
    });
    a.addEventListener('blur', leave);
  });

  // ---- loop
  const clock = new THREE.Clock();
  let visible = true, raf = 0, lastShadow = 0;
  const frame_ = () => {
    raf = 0;
    if (context.isContextLost()) return;
    const dt = clock.getDelta(), t = reduce ? 2.4 : clock.elapsedTime;
    look.x += (look.tx - look.x) * Math.min(1, dt * 4 + (reduce ? 1 : 0)); look.y += (look.ty - look.y) * Math.min(1, dt * 4 + (reduce ? 1 : 0));
    for (const it of items) {
      const on = it === closeUp || (!closeUp && it === pinned) ? 1 : 0;
      it.k += (on - it.k) * (reduce ? 1 : Math.min(1, dt * 9));
      it.tick?.(t, it);
    }
    moveCamera(t, dt);
    // Camera moves need no new shadow pass. Refresh for asset swaps and moving parts.
    if (dirty || t - lastShadow > 0.14) {
      renderer.shadowMap.needsUpdate = true;
      lastShadow = t;
    }
    renderer.render(scene, camera); dirty = false;
    if (!main.classList.contains('room-live')) main.classList.add('room-live');
    if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(frame_);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(frame_); };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(stage);
  document.addEventListener('visibilitychange', kick);
  if (reduce) { const poll = () => { if (dirty && !context.isContextLost()) kick(); requestAnimationFrame(poll); }; poll(); }
  canvas.addEventListener('webglcontextlost', () => {
    main.classList.remove('room-live');
    dirty = false;
  });
  canvas.addEventListener('webglcontextrestored', () => { dirty = true; kick(); });
  main.dataset.items = items.length; size();
  // screen position of each object, for tests
  window.__room = () => items.map((it) => { const p = it.hit.getWorldPosition(new THREE.Vector3()).project(camera), r = renderer.domElement.getBoundingClientRect(); return [it.id, r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; });
  kick();
}
