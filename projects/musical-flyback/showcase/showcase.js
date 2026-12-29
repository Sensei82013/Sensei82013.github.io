// Musical Flyback showcase: scroll-driven exploded view of the tower and the RevB.2 board.
// Without WebGL, with reduced motion or without JavaScript, each step shows its still instead.
const root = document.querySelector('.mf-explode');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const query = new URLSearchParams(location.search);
const force = query.get('motion') === 'on', centred = query.has('still');

if (root && (!reduce || force)) start().catch((err) => { console.warn('3D view unavailable:', err); root.classList.remove('mf-live'); });

async function start() {
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return;
  const [THREE, { GLTFLoader }, { MeshoptDecoder }, { RoomEnvironment }] = await Promise.all([
    import('./vendor/three.module.min.js'), import('./vendor/GLTFLoader.js'),
    import('./vendor/meshopt_decoder.module.js'), import('./vendor/RoomEnvironment.js'),
  ]);
  const stage = root.querySelector('.mf-stage');
  const steps = [...root.querySelectorAll('.mf-step')];
  const dots = [...root.querySelectorAll('.mf-rail a')];
  const bar = root.querySelector('.mf-load i');

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.9;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(300, 500, 400); scene.add(key);
  const rim = new THREE.DirectionalLight(0x6f8fff, 1.3); rim.position.set(-400, 200, -500); scene.add(rim);
  const camera = new THREE.PerspectiveCamera(28, 1, 5, 12000);

  const gltf = await new Promise((ok, fail) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .load(new URL('./tower.glb', import.meta.url).href, ok, (e) => { if (bar && e.total) bar.style.width = `${(e.loaded / e.total) * 100}%`; }, fail));

  // Materials by the names written into the GLB; component colours come from the parts' own STEP models.
  const M = (o) => new THREE.MeshStandardMaterial(o);
  const look = {
    print: () => M({ color: 0x4a5368, roughness: 0.62, metalness: 0.1 }),
    heatsink: () => M({ color: 0xb4bac6, roughness: 0.32, metalness: 0.95 }),
    fan: () => M({ color: 0x1c1f27, roughness: 0.45 }),
    ferrite: () => M({ color: 0x2b2c31, roughness: 0.6 }),
    bobbin: () => M({ color: 0xe9e2cf, roughness: 0.55 }),
    copper: () => M({ color: 0xcf7a3c, roughness: 0.32, metalness: 1 }),
    hvwire: () => M({ color: 0xc21f2b, roughness: 0.45 }),
    glass: () => M({ color: 0xa9cdff, roughness: 0.08, transparent: true, opacity: 0.24, emissive: 0xff3a05, emissiveIntensity: 0, depthWrite: false }),
    electrode: () => M({ color: 0x9aa0aa, roughness: 0.35, metalness: 1 }),
    acrylic: () => M({ color: 0xdfe9ff, roughness: 0.1, transparent: true, opacity: 0.22, depthWrite: false }),
    tungsten: () => M({ color: 0x8b8f98, roughness: 0.3, metalness: 1 }),
    cap: () => M({ color: 0x2c63c9, roughness: 0.4 }),
    fr4: () => M({ color: 0x8d7c45, roughness: 0.7 }),
    mask: () => M({ color: 0x02125e, roughness: 0.45, envMapIntensity: 0.35, transparent: true, opacity: 0.95, side: THREE.DoubleSide }),
    silk: () => M({ color: 0xf4f6fb, roughness: 0.8, side: THREE.DoubleSide }),
    gold: () => M({ color: 0xe0b04a, roughness: 0.28, metalness: 1, side: THREE.DoubleSide }),
  };
  const model = new THREE.Group(); model.scale.setScalar(1000); scene.add(model);
  const groups = {};
  const glass = [], neon = new THREE.Color(0xff4a0c);
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const [g, m] = (o.name || o.parent.name).split('__');
    const src = o.material;
    const mat = look[m === 'copper' && g.startsWith('pcb') ? 'copper' : m]?.() ?? M({ color: src.color, roughness: 0.5, metalness: src.color.getHSL({}).s < 0.12 && src.color.getHSL({}).l > 0.4 ? 0.85 : 0.1 });
    if (g.startsWith('pcb_cu')) mat.side = THREE.DoubleSide;
    // The board layers' stored normals are averaged across edges, which shades the flat faces as dents.
    if (g.startsWith('pcb_')) mat.flatShading = true;
    mat.userData.base = mat.opacity; mat.userData.seeThrough = mat.transparent;
    const mesh = new THREE.Mesh(o.geometry, mat); mesh.applyMatrix4(o.matrixWorld);
    (groups[g] ??= new THREE.Group()).add(mesh);
    if (m === 'glass') glass.push(mat);
  });
  for (const g of Object.values(groups)) model.add(g);

  // The arc: a jittering polyline between the tungsten rod tips, with a glow sprite and a light.
  const arcGeo = new THREE.BufferGeometry(); const N = 26;
  arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const arcMat = new THREE.LineBasicMaterial({ color: 0xd6c2ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const arcs = [0, 1, 2].map(() => new THREE.Line(arcGeo.clone(), arcMat));
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(190,150,255,.7)'); g.addColorStop(1, 'rgba(90,60,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  const arcLight = new THREE.PointLight(0xa98bff, 0, 900, 1.6);
  const arc = new THREE.Group(); arc.add(...arcs, glow, arcLight); arc.position.set(0, 1084.2, 0); arc.scale.setScalar(1); scene.add(arc);
  glow.scale.set(70, 70, 1);
  const jitter = (line, amp) => { const p = line.geometry.attributes.position;
    for (let i = 0; i < N; i++) { const t = i / (N - 1), k = Math.sin(t * Math.PI) * amp;
      p.setXYZ(i, -10 + 20 * t, (Math.random() - 0.3) * k, (Math.random() - 0.5) * k); }
    p.needsUpdate = true; };

  // Scroll states. y: group lift in mm, hide: groups faded out, t: camera target, fit: [width, height] in mm to frame.
  const UP = ['pedestal', 'caps', 'tubes', 'spine', 'spider_a', 'spider_b', 'crown', 'arcpost_a', 'arcpost_b', 'rods'];
  const MID = ['bay', 'flyback', 'cage'];
  const all = (names, v) => Object.fromEntries(names.map((n) => [n, v]));
  const STATES = [
    { az: -24, el: 8, t: [0, 520, 0], fit: [330, 1270], lit: 1 },
    { az: 18, el: 16, t: [0, 1070, 0], fit: [190, 150], lit: 1 },
    { az: -32, el: 10, t: [0, 790, 0], fit: [420, 1900], y: { tubes: 250, spine: 120, spider_a: 190, spider_b: 215, crown: 430, arcpost_a: 490, arcpost_b: 490, rods: 520 } },
    { az: 30, el: 18, t: [0, 190, 0], fit: [330, 420], y: { ...all(UP, 420), pedestal: 150, caps: 150, cage: 70, flyback: 28 }, hide: UP.slice(2) },
    { az: -34, el: 20, t: [0, 14, 0], fit: [330, 370], y: { ...all(UP, 700), cage: 330, flyback: 190, bay: 82, parts: 22, pcb_mask_top: 22, pcb_cu_top: 22, pcb_core: 22, pcb_cu_bot: 22, pcb_mask_bot: 22, fets: 22, fan: -34, foot: -70 }, hide: UP },
    { az: 28, el: 24, t: [0, 6, 0], fit: [180, 190], y: { ...all([...UP, ...MID], 900), parts: 46, pcb_mask_top: 26, pcb_cu_top: 13, pcb_cu_bot: -13, pcb_mask_bot: -26, fets: -42, heatsink: -66, fan: -160, foot: -260 }, hide: [...UP, ...MID, 'fan', 'foot'] },
    { az: 0, el: 88, t: [0, 8, 0], fit: [112, 112], y: all([...UP, ...MID], 900), hide: [...UP, ...MID, 'fan', 'foot', 'heatsink'] },
    { az: -24, el: 8, t: [0, 520, 0], fit: [330, 1270], lit: 1 },
  ];
  const names = Object.keys(groups);
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = (k) => k * k * k * (k * (6 * k - 15) + 10);
  const cur = { az: -24, el: 8, t: new THREE.Vector3(0, 520, 0), w: 330, h: 1270, lit: 1 };
  let drag = 0, dragV = 0, progress = 0, active = -1, visible = false, wide = false, W = 1, H = 1;

  const resize = () => { W = stage.clientWidth; H = stage.clientHeight; wide = W >= 900 && !centred;
    renderer.setSize(W, H, false); camera.aspect = W / H;
    if (wide) camera.setViewOffset(W, H, -W * 0.15, -H * 0.05, W, H); else if (!centred) camera.setViewOffset(W, H, 0, H * 0.06, W, H);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera); }; // Resizing clears the canvas after this frame's draw; redraw so it does not blink.
  new ResizeObserver(resize).observe(stage); resize();

  const measure = () => { const first = steps[0].getBoundingClientRect(), last = steps.at(-1).getBoundingClientRect();
    const mid = innerHeight / 2, a = first.top + first.height / 2, b = last.top + last.height / 2;
    progress = Math.min(1, Math.max(0, (mid - a) / (b - a))) * (steps.length - 1); };
  addEventListener('scroll', measure, { passive: true }); addEventListener('resize', measure); measure();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) requestAnimationFrame(frame); }).observe(root);

  stage.addEventListener('pointerdown', (e) => { if (e.target.closest('a, button')) return; stage.setPointerCapture(e.pointerId); stage.dataset.drag = e.clientX; });
  stage.addEventListener('pointermove', (e) => { if (stage.dataset.drag === undefined) return; drag += (e.clientX - stage.dataset.drag) * 0.35; stage.dataset.drag = e.clientX; });
  for (const ev of ['pointerup', 'pointercancel']) stage.addEventListener(ev, () => delete stage.dataset.drag);

  let last = performance.now(), ticking = false;
  function frame(now) {
    if (ticking && now === undefined) return;
    ticking = true;
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const i = Math.min(STATES.length - 2, Math.floor(progress)), k = ease(progress - i), A = STATES[i], B = STATES[i + 1];
    const f = 1 - Math.exp(-dt * 7);
    for (const n of names) {
      const g = groups[n];
      g.position.y = lerp(g.position.y, lerp(A.y?.[n] ?? 0, B.y?.[n] ?? 0, k) / 1000, f);
      const op = lerp(A.hide?.includes(n) ? 0 : 1, B.hide?.includes(n) ? 0 : 1, k);
      g.visible = op > 0.02;
      for (const m of g.children) { const mat = m.material; mat.opacity = mat.userData.base * op; mat.transparent = mat.userData.seeThrough || op < 0.99; }
    }
    cur.az = lerp(cur.az, lerp(A.az, B.az, k), f); cur.el = lerp(cur.el, lerp(A.el, B.el, k), f);
    cur.t.lerp(new THREE.Vector3().fromArray(A.t).lerp(new THREE.Vector3().fromArray(B.t), k), f);
    cur.w = lerp(cur.w, lerp(A.fit[0], B.fit[0], k), f); cur.h = lerp(cur.h, lerp(A.fit[1], B.fit[1], k), f);
    cur.lit = lerp(cur.lit, lerp(A.lit ?? 0, B.lit ?? 0, k), f);
    if (stage.dataset.drag === undefined) drag *= Math.exp(-dt * 0.6);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const span = wide ? 0.56 : 0.9, tall = wide ? 0.74 : centred ? 0.86 : 0.42;
    const dist = Math.max(cur.h / tall / 2 / tan, cur.w / span / 2 / (tan * camera.aspect));
    const az = THREE.MathUtils.degToRad(cur.az + drag + Math.sin(now / 3800) * 5), el = THREE.MathUtils.degToRad(cur.el);
    camera.position.set(cur.t.x + dist * Math.cos(el) * Math.sin(az), cur.t.y + dist * Math.sin(el), cur.t.z + dist * Math.cos(el) * Math.cos(az));
    camera.lookAt(cur.t);
    // Keep the depth range tight around the model: the board's layers sit 0.02 mm apart and flicker otherwise.
    camera.near = Math.max(5, dist * 0.1); camera.far = dist + 3000; camera.updateProjectionMatrix();
    // Lit tubes and the arc.
    const flick = 0.82 + Math.random() * 0.18;
    for (const m of glass) { m.emissiveIntensity = cur.lit * 1.1 * flick; m.color.setHex(0xa9cdff).lerp(neon, cur.lit); m.opacity = Math.min(1, m.opacity + cur.lit * 0.6); }
    arc.visible = cur.lit > 0.03 && groups.rods.visible; arc.position.y = 1084.2 + groups.rods.position.y * 1000;
    if (arc.visible) { arcs.forEach((l, j) => jitter(l, 3 + j * 2.5)); arcMat.opacity = cur.lit * flick; glow.material.opacity = cur.lit * 0.9 * flick; arcLight.intensity = cur.lit * 9000 * flick; }
    renderer.render(scene, camera);

    const idx = Math.round(progress);
    if (idx !== active) { active = idx; steps.forEach((s, j) => s.classList.toggle('is-active', j === idx)); dots.forEach((d, j) => d.toggleAttribute('aria-current', j === idx)); }
    ticking = false;
    if (visible) requestAnimationFrame(frame);
  }
  // In-page links to the exploded view land with the step's card and model centred.
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href="#take-it-apart"], a[href^="#mf-step-"]'); if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const step = a.hash === '#take-it-apart' ? steps[0] : document.querySelector(a.hash); if (!step) return;
    e.preventDefault(); step.scrollIntoView({ block: innerWidth < 900 ? 'end' : 'center' }); if (!a.closest('.mf-rail')) dots[steps.indexOf(step)]?.focus({ preventScroll: true }); history.replaceState(null, '', a.hash);
  });
  root.classList.add('mf-live');
  root.dataset.ready = '1';
  window.__mf = { set: (p) => { progress = p; }, renderer };
  requestAnimationFrame(frame);
}

// Render filters and count-up numbers: small page behaviours, no WebGL needed.
for (const tabs of document.querySelectorAll('[data-mf-tabs]')) {
  const buttons = [...tabs.querySelectorAll('button')], panels = [...document.querySelectorAll(`[data-mf-panel="${tabs.dataset.mfTabs}"]`)];
  const show = (name) => { buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.show === name));
    panels.forEach((p) => { p.hidden = p.dataset.name !== name; }); };
  buttons.forEach((b) => b.addEventListener('click', () => show(b.dataset.show)));
  show(buttons[0].dataset.show);
}
if ('IntersectionObserver' in window && !reduce) {
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('mf-in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.mf-reveal').forEach((el) => io.observe(el));
  document.documentElement.classList.add('mf-anim');
}
