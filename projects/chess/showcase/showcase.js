// Chess showcase: scroll-driven exploded view of the board, the base and the self-moving pawn.
// The pieces are the 8-bit set from the board's own web app. Without WebGL, with reduced motion
// or without JavaScript, each step shows its still instead.
const root = document.querySelector('.cb-explode');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const query = new URLSearchParams(location.search);
const force = query.get('motion') === 'on', centred = query.has('still');

// '#' body, 'o' outline, '.' empty: sprites from the Chess repo's webapp/src/js/pixel.js
const SPRITES = {
  P: ['....oooo....', '...o####o...', '...o####o...', '...o####o...', '....o##o....', '...o####o...', '....o##o....', '....o##o....', '...o####o...', '..o######o..', '.o########o.', '.oooooooooo.'],
  R: ['.oo.oooo.oo.', '.o#o####o#o.', '.o########o.', '..o######o..', '...o####o...', '...o####o...', '...o####o...', '...o####o...', '..o######o..', '.o########o.', '.oooooooooo.'],
  N: ['.....oo.....', '....o##oo...', '...o#####o..', '..o##o####o.', '.o########o.', 'o#####o###o.', '.oooo.o###o.', '.....o####o.', '....o####o..', '...o#####o..', '..o#######o.', '.o########o.', '.oooooooooo.'],
  B: ['.....oo.....', '....o##o....', '...o####o...', '...o##o#o...', '...o#o##o...', '...o####o...', '....o##o....', '...o####o...', '....o##o....', '...o####o...', '..o######o..', '.o########o.', '.oooooooooo.'],
  Q: ['.....oo.....', '..o.o##o.o..', '.o#oo##oo#o.', '.o########o.', '..o######o..', '..oooooooo..', '...o####o...', '....o##o....', '....o##o....', '...o####o...', '..o######o..', '.o########o.', '.oooooooooo.'],
  K: ['....oooo....', '...oo##oo...', '..o######o..', '...oo##oo...', '....o##o....', '..oo####oo..', '.o########o.', '.o########o.', '..o######o..', '...o####o...', '...o####o...', '..o######o..', '.o########o.', '.oooooooooo.'],
};
// Morphy's Opera Game, Paris 1858.
const GAME = 'e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 c3b5 c6b5 c4b5 b8d7 e1c1 a8d8 d1d7 d8d7 h1d1 e7e6 b5d7 f6d7 b3b8 d7b8 d1d8'.split(' ');
const LED = { from: '#00dcff', move: '#14e646', take: '#ff6e00', check: '#ff2020' };
const file = (s) => s.charCodeAt(0) - 97, rank = (s) => +s[1] - 1;
const START = [...'RNBQKBNR'].flatMap((t, i) => { const f = 'abcdefgh'[i]; return [[t, 1, f + 1], ['P', 1, f + 2], ['P', 0, f + 7], [t, 0, f + 8]]; });

// One game shared by the hero board and the 3D board: each listener gets every position change.
const game = {
  ply: 0, pieces: START.map(([type, white, sq]) => ({ type, white, sq, alive: true })), lit: [], listeners: [],
  reset() { this.ply = 0; this.lit = []; this.pieces.forEach((p, i) => { p.sq = START[i][2]; p.alive = true; }); this.tell(); },
  step() {
    if (this.ply >= GAME.length) return this.reset();
    const m = GAME[this.ply++], a = m.slice(0, 2), b = m.slice(2), at = (s) => this.pieces.find((p) => p.alive && p.sq === s);
    const hit = at(b), p = at(a); if (hit) hit.alive = false; p.sq = b;
    if (m === 'e1c1') at('a1').sq = 'd1';
    this.lit = [[a, LED.from], [b, hit ? LED.take : LED.move]];
    if (this.ply === GAME.length) this.lit = [['d8', LED.move], ['e8', LED.check]];
    this.tell(m);
  },
  tell(m) { for (const f of this.listeners) f(m); },
};

hero();
if (root && (!reduce || force)) start().catch((err) => { console.warn('3D view unavailable:', err); root.classList.remove('cb-live'); });

function hero() {
  const board = document.querySelector('.cb-play'); if (!board) return;
  const els = game.pieces.map((p) => board.querySelector(`[data-sq="${p.sq}"]`)), say = document.querySelector('.cb-say b');
  const leds = [...board.querySelectorAll('.cb-led')], names = { P: 'Pawn', N: 'Knight', B: 'Bishop', R: 'Rook', Q: 'Queen', K: 'King' };
  const put = (el, s) => { el.style.setProperty('--x', file(s)); el.style.setProperty('--y', 7 - rank(s)); };
  game.listeners.push((m) => {
    game.pieces.forEach((p, i) => { put(els[i], p.sq); els[i].classList.toggle('is-out', !p.alive); });
    leds.forEach((l, i) => { const s = game.lit[i]; l.hidden = !s; if (s) { put(l, s[0]); l.style.setProperty('--c', s[1]); } });
    if (!m) { say.textContent = 'New game. White to move.'; return; }
    const p = game.pieces.find((q) => q.alive && q.sq === m.slice(2));
    say.textContent = game.ply === GAME.length ? 'Rook to d8. Checkmate.' : m === 'e1c1' ? 'White castles queenside.' : `${names[p.type]} ${game.lit[1][1] === LED.take ? 'takes' : 'to'} ${m.slice(2)}.`;
  });
  if (reduce && !force) return;
  let timer, on = { hero: false, stage: false };
  const tick = () => { clearTimeout(timer); if ((on.hero || on.stage) && !document.hidden) timer = setTimeout(() => { game.step(); tick(); }, game.ply === GAME.length ? 4200 : game.ply ? 1150 : 1700); };
  new IntersectionObserver(([e]) => { on.hero = e.isIntersecting; tick(); }).observe(board);
  game.watch = (v) => { if (v !== on.stage) { on.stage = v; tick(); } };
  document.addEventListener('visibilitychange', tick);
  const pause = document.querySelector('.cb-pause');
  pause.hidden = false;
  pause.addEventListener('click', () => { const stop = pause.getAttribute('aria-pressed') !== 'true'; pause.setAttribute('aria-pressed', stop); pause.textContent = stop ? 'Play' : 'Pause';
    if (stop) { clearTimeout(timer); on = new Proxy(on, { get: () => false }); } else { on = { hero: true, stage: false }; tick(); } });
}

async function start() {
  const probe = document.createElement('canvas');
  if (!(probe.getContext('webgl2'))) return;
  const vendor = '../../musical-flyback/showcase/vendor/';
  const [THREE, { GLTFLoader }, { MeshoptDecoder }, { RoomEnvironment }] = await Promise.all([
    import(vendor + 'three.module.min.js'), import(vendor + 'GLTFLoader.js'), import(vendor + 'meshopt_decoder.module.js'), import(vendor + 'RoomEnvironment.js'),
  ]);
  const stage = root.querySelector('.cb-stage'), steps = [...root.querySelectorAll('.cb-step')], dots = [...root.querySelectorAll('.cb-rail a')], bar = root.querySelector('.cb-load i');
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-260, 620, 330); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.6;
  Object.assign(key.shadow.camera, { left: -340, right: 340, top: 340, bottom: -340, near: 100, far: 1400 });
  const rim = new THREE.DirectionalLight(0xffffff, 1.2); rim.position.set(400, 160, -520);
  const head = new THREE.DirectionalLight(0xffffff, 0.5);
  scene.add(key, rim, head, head.target);
  const camera = new THREE.PerspectiveCamera(26, 1, 10, 9000);

  const at = (p) => new URL(p, import.meta.url).href, small = innerWidth < 700;
  const TILES = { A1: [-224, 0], E1: [0, 0], A5: [-224, -224], E5: [0, -224] };     // west edge x, north edge z
  const loader = new THREE.TextureLoader();
  const layerMap = (name) => loader.loadAsync(at(`./${name}.webp`)).then((t) => { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = small ? 4 : 8; return t; });
  const texNames = [...Object.keys(TILES).map((k) => 't' + k), 'pD', 'pC'].flatMap((k) => [`${k}-top`, `${k}-bot`]);
  const [gltf, menGltf, ...maps] = await Promise.all([
    new Promise((ok, fail) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(at('./chess.glb?v=7670d7dc'), ok, (e) => { if (bar && e.total) bar.style.width = `${(e.loaded / e.total) * 100}%`; }, fail)),
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(at('./men.glb?v=7f069c8c')),
    ...texNames.map(layerMap),
  ]);
  const tex = Object.fromEntries(texNames.map((n, i) => [n, maps[i]]));

  // A board face drawn from its layer plots: R silkscreen, G copper, B solder mask opening.
  // full: all of it; silk, mask, cu: that layer alone, see-through elsewhere.
  const BODY = {
    full: 'float bare = l.b * (1.0 - l.r); vec3 c = mix(vec3(0.002), vec3(0.009), l.g); c = mix(c, vec3(0.5), bare * l.g); c = mix(c, vec3(0.008), bare * (1.0 - l.g)); c = mix(c, vec3(0.62), l.r); float cu = l.g * xray; c = mix(c, vec3(0.006), xray); c = mix(c, vec3(0.86, 0.36, 0.15), cu); diffuseColor.rgb = c; lMetal = max(bare * l.g, cu); lRough = mix(mix(0.62, 0.85, l.r), 0.34, cu); float band = exp(-pow((fract((vLay.x * 0.35 + vLay.y) - trail) - 0.5) * 16.0, 2.0)); lGlow = l.g * (vec3(1.0, 0.42, 0.1) * band * flow + spotCol * smoothstep(0.076, 0.07, distance(vLay, spot)) * step(0.055, distance(vLay, spot)));',
    silk: 'diffuseColor.rgb = vec3(0.92); diffuseColor.a *= l.r; lRough = 0.8;',
    mask: 'diffuseColor.rgb = vec3(0.012); diffuseColor.a *= 0.82 * (1.0 - l.b); lRough = 0.5;',
    cu: 'diffuseColor.rgb = vec3(0.86, 0.36, 0.15); diffuseColor.a *= l.g; lMetal = 1.0; lRough = 0.34;',
  };
  // The controller tile's playing side can fade its mask and silkscreen away to show the copper (xray), run light along the traces (flow) and light one coil (spot).
  const xray = { xray: { value: 0 }, trail: { value: 0 }, flow: { value: 0 }, spot: { value: new THREE.Vector2() }, spotCol: { value: new THREE.Color(0) } }, plain = { xray: { value: 0 }, trail: { value: 0 }, flow: { value: 0 }, spot: { value: new THREE.Vector2(9, 9) }, spotCol: { value: new THREE.Color(0) } };
  const faceMat = (map, kind, extra = plain) => {
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, transparent: kind !== 'full', alphaTest: kind === 'silk' || kind === 'cu' ? 0.35 : 0, envMapIntensity: kind === 'cu' ? 1 : 0.22 });
    m.onBeforeCompile = (s) => {
      s.uniforms.layers = { value: map }; if (kind === 'full') Object.assign(s.uniforms, extra);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLay = uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLay; uniform sampler2D layers; uniform float xray, trail, flow; uniform vec2 spot; uniform vec3 spotCol;')
        .replace('#include <map_fragment>', `vec3 l = texture2D(layers, vLay).rgb; float lMetal = 0.0, lRough = 0.5; vec3 lGlow = vec3(0.0); ${BODY[kind]}`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lGlow;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = lRough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = lMetal;');
    };
    m.customProgramCacheKey = () => 'cb-' + kind;
    return m;
  };

  const M = (o) => new THREE.MeshStandardMaterial(o);
  // The pawn's two round boards, green as ordered. On the coil board, charge lights the outer coil and tag the inner one.
  const coils = { charge: { value: 0 }, tagged: { value: 0 } }, dark = { charge: { value: 0 }, tagged: { value: 0 } };
  const roundMat = (map, lit) => { const m = M({ side: THREE.DoubleSide, envMapIntensity: 0.5 });
    m.onBeforeCompile = (s) => { s.uniforms.layers = { value: map }; Object.assign(s.uniforms, lit);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLay = uv;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLay; uniform sampler2D layers; uniform float charge, tagged;')
        .replace('#include <map_fragment>', `vec3 l = texture2D(layers, vLay).rgb; float bare = l.b * (1.0 - l.r); vec3 c = mix(vec3(0.004, 0.045, 0.02), vec3(0.012, 0.14, 0.055), l.g); c = mix(c, vec3(0.6), bare * l.g); c = mix(c, vec3(0.8), l.r); diffuseColor.rgb = c;
          float outer = step(11.5, distance(vLay, vec2(0.5)) * 32.0); vec3 lGlow = l.g * (1.0 - l.b) * mix(vec3(0.0, 0.72, 1.0) * tagged, vec3(1.0, 0.36, 0.02) * charge, outer) * 1.5;`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += lGlow;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.42, 0.3, bare * l.g);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.85 * bare * l.g;'); };
    m.customProgramCacheKey = () => 'cb-round'; return m; };
  // The supercapacitor's sleeve, printed like the real part, with its usable charge as a glow (level 0 to 1).
  const gauge = { level: { value: 1 }, on: { value: 0 } }, CAP = [15.1, 37.4];
  const capMat = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#12349a'; g.fillRect(0, 0, 1024, 512); g.fillStyle = '#e9edf5';
    for (const x of [0, 512]) { g.fillRect(x + 6, 0, 74, 512); g.fillStyle = '#12349a'; for (let y = 40; y < 512; y += 110) g.fillRect(x + 24, y, 38, 12); g.fillStyle = '#e9edf5'; g.save(); g.translate(x + 300, 256); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.font = '700 128px "Roboto Mono", monospace'; g.fillText('5 F', 0, 0); g.font = '500 62px "Roboto Mono", monospace'; g.fillText('2.7 V', 0, 82); g.restore(); }
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; map.wrapS = THREE.RepeatWrapping;
    const m = M({ map, roughness: 0.3 }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, gauge);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = uv.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp; uniform float level, on;')
        .replace('#include <emissivemap_fragment>', 'float full = step(vUp, level), bar = step(0.05, fract(vUp * 4.0 + 0.025)); totalEmissiveRadiance += vec3(0.0, 0.3, 0.05) * full * bar * on; diffuseColor.rgb *= mix(1.0, mix(0.35, 1.0, full), on); diffuseColor.r *= 1.0 - 0.5 * on * full;'); };
    m.customProgramCacheKey = () => 'cb-cap'; return m; };
  const bend = { value: 0 }, mark = { value: 0 }, magMat = M({ color: 0xd6dae0, roughness: 0.22, metalness: 1, emissive: 0x00dcff, emissiveIntensity: 0 });
  const look = {
    // The four hooks on the centre post bend out of the link PCB's way (bend, in mm at their tips).
    print: () => { const m = M({ color: 0x1b1c20, roughness: 0.62, metalness: 0.05 }); m.onBeforeCompile = (s) => { s.uniforms.bend = bend; s.uniforms.mark = mark;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float bend; varying float vHook;').replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 h = abs(position.xz); vHook = step(15.2, h.x) * step(h.x, 19.0) * step(0.9, h.y) * step(h.y, 6.1) * step(28.05, position.y);
        float up = clamp((position.y - 28.0) / 20.0, 0.0, 1.2); transformed.x += sign(position.x) * vHook * bend * up * up;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float mark; varying float vHook;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.08, 0.72, 0.28), mark * step(0.99, vHook));'); };
      m.customProgramCacheKey = () => 'cb-print'; return m; },
    magnet: () => magMat,
    ring: () => M({ color: 0xcfe6ee, roughness: 0.25, transparent: true, opacity: 0.85, emissive: 0x00dcff, emissiveIntensity: 0.12 }),
    guide: () => M({ color: 0xff6e00, roughness: 0.5 }),
    mask: () => M({ color: 0x15171b, roughness: 0.4 }),
    fr4: () => M({ color: 0x3d3a2c, roughness: 0.8, side: THREE.DoubleSide }),
    shell: () => M({ color: 0xf1f1ee, roughness: 0.5 }), chassis: () => M({ color: 0x8fb4cc, roughness: 0.55 }), hub: () => M({ color: 0xffa000, roughness: 0.5 }),
    tyre: () => M({ color: 0x17181b, roughness: 0.85 }), steel: () => M({ color: 0xc3c7cd, roughness: 0.28, metalness: 1 }), 
    felt: () => M({ color: 0x9b1c26, roughness: 1 }), cap: capMat, ledred: () => M({ color: 0xff2020, roughness: 0.25, emissive: 0xff1010, emissiveIntensity: 0.35 }),
    clear: () => M({ color: 0xd9ecf5, roughness: 0.15, transparent: true, opacity: 0.75 }), chip: () => M({ color: 0x4a4d54, roughness: 0.45, metalness: 0.3 }),
  };
  const model = new THREE.Group(); scene.add(model);
  const groups = {}, group = (n) => groups[n] ?? (groups[n] = model.add(new THREE.Group()).children.at(-1));
  const rings = [];
  const put = (g, mesh, order = 0) => { const m = mesh.material; m.userData.base = m.opacity; m.userData.clear = m.transparent; mesh.renderOrder = order; group(g).add(mesh); return mesh; };
  // Some KiCad parts are built from solids that share faces (the ESP32's can and antenna, the reader chips' leads); lifting one of each pair by hundredths of a mm stops them flickering.
  const LIFT = { c_cbcbcb: 0.05, c_2d2d2d: 0.1, c_cacaca: 0.05, c_cbcbd0: 0.05, c_edede7: 0.05 }, nv = new THREE.Vector3();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const [g, m] = (o.name || o.parent.name).split('__');
    const geo = m === 'cap' ? o.geometry.toNonIndexed() : o.geometry.clone(); for (const n of ['position', 'normal']) { const a = geo.attributes[n]; if (!a) continue; const f = new Float32Array(a.count * 3); const v = new THREE.Vector3();
      for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (n === 'position') { v.applyMatrix4(o.matrixWorld); if (LIFT[m]) v.addScaledVector(nv.fromBufferAttribute(geo.attributes.normal, i), LIFT[m]); } v.toArray(f, i * 3); } geo.setAttribute(n, new THREE.BufferAttribute(f, 3)); }
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    const face = m === 'face' && g.match(/^t(..)_(top|bot)$/);
    if (face) {
      const [x0, z0] = TILES[face[1]], p = geo.attributes.position, uv = new Float32Array(p.count * 2), map = tex[`t${face[1]}-${face[2]}`];
      for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) - x0) / 224; uv[i * 2 + 1] = (p.getZ(i) - z0) / 224; }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const mesh = put('t' + face[1], new THREE.Mesh(geo, faceMat(map, 'full', face[1] === 'A1' && face[2] === 'top' ? xray : plain))); mesh.receiveShadow = true; mesh.userData.whole = face[1] === 'A1'; if (mesh.userData.whole && face[2] === 'top') xray.mat = mesh.material;
      if (face[1] === 'A1') { const s = face[2] === 'top' ? 1 : -1;
        for (const [i, kind] of ['cu', 'mask', 'silk'].entries()) { const l = put(`l${face[2]}_${kind}`, new THREE.Mesh(geo, faceMat(map, kind)), i + 2); l.position.y = s * 0.03 * (i + 1); } }
      return;
    }
    const round = g.match(/^p([DC])_(top|bot)$/);
    if (round || m === 'cap') { const p = geo.attributes.position, uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); uv[i * 2] = round ? x / 32 + 0.5 : 0.5 - Math.atan2(z, x) / Math.PI / 2; uv[i * 2 + 1] = round ? z / 32 + 0.5 : (y - CAP[0]) / (CAP[1] - CAP[0]); }
      if (!round) for (let i = 0; i < p.count; i += 3) { const t = [i, i + 1, i + 2]; if (Math.max(...t.map((v) => uv[v * 2])) - Math.min(...t.map((v) => uv[v * 2])) > 0.5) for (const v of t) if (uv[v * 2] < 0.5) uv[v * 2] += 1; }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    if (round) { put(round[1] === 'D' ? 'p_main_pcb' : 'p_coil_pcb', new THREE.Mesh(geo, roundMat(tex[`p${round[1]}-${round[2]}`], round[1] === 'C' ? coils : dark))).castShadow = true; return; }
    const src = o.material, hsl = src.color.getHSL({});
    const mat = look[m]?.() ?? M({ color: src.color, roughness: 0.45, metalness: hsl.s < 0.12 && hsl.l > 0.4 || hsl.s > 0.3 && hsl.h > 0.06 && hsl.h < 0.16 ? 0.85 : 0.1 });
    if (m === 'ring') rings.push(mat);
    const mesh = put(/^t.._/.test(g) ? ({ tA1_parts: 'A1parts', tA1_spk: 'A1spk', tA1_esp: 'A1esp' }[g] ?? g.slice(0, 3)) : g, new THREE.Mesh(geo, mat));
    if (g.startsWith('p_')) mesh.castShadow = true;
    if (m === 'print') mesh.receiveShadow = mesh.castShadow = true;
    if (m === 'magnet' || m === 'ring') mesh.castShadow = true;
  });

  // The LEDs: light through the dashed slits on each square's octagon rims (18 and 21 mm from its centre).
  const glowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { gain: { value: 1 } },
    vertexShader: 'attribute vec3 glow; varying vec3 vG; varying vec2 vP; void main() { vG = glow; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vG; varying vec2 vP; uniform float gain;
      void main() { vec2 a = abs(vP); float d = max(max(a.x, a.y), (a.x + a.y) * 0.70711); bool diag = (a.x + a.y) * 0.70711 > max(a.x, a.y);
        float t = diag ? (a.x - a.y) * 0.70711 : (a.x > a.y ? a.y : 99.0);
        float dash = smoothstep(0.12, -0.12, abs(mod(t, 3.25) - 1.625) - 1.0) * step(abs(t), 6.6);
        float slit = smoothstep(0.42, 0.18, abs(d - 18.0)) * dash + (diag ? smoothstep(0.42, 0.18, abs(d - 21.0)) * dash * step(abs(t), 3.3) : 0.0);
        float halo = exp(-abs(d - 19.0) * 0.36) * 0.55 + 0.05;
        float edge = smoothstep(25.0, 22.5, max(a.x, a.y));
        float on = min(1.0, max(vG.r, max(vG.g, vG.b)));
        gl_FragColor = vec4((vG * (slit * 1.6 + halo) + vec3(slit * 0.55) * on) * gain * edge, on * min(1.0, halo * 1.7 + slit) * edge); }` });
  const quad = new THREE.PlaneGeometry(50, 50).rotateX(-Math.PI / 2), glow = {}, tmp = new THREE.Color(), mat4 = new THREE.Matrix4();
  const X = (f) => (f - 3.5) * 50, Z = (r) => (3.5 - r) * 50, tileOf = (f, r) => (f < 4 ? 'A' : 'E') + (r < 4 ? 1 : 5);
  for (const k of Object.keys(TILES)) { const g = quad.clone(), im = new THREE.InstancedMesh(g, glowMat, 16); im.geometry.setAttribute('glow', new THREE.InstancedBufferAttribute(new Float32Array(48), 3)); im.frustumCulled = false; im.renderOrder = 6; im.userData.n = 0; glow[k] = im; group('g' + k).add(im); }
  const cells = []; for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) { const im = glow[tileOf(f, r)], i = im.userData.n++; im.setMatrixAt(i, mat4.makeTranslation(X(f), 53.75, Z(r))); cells.push({ f, r, a: im.geometry.attributes.glow, i, c: new THREE.Color(0), to: new THREE.Color(0) }); }

  // The physical pieces: round, all on the robot pawn's 31 mm base (tools/chess-showcase/men.py). The knight stands side on, so its outline reads from the front.
  menGltf.scene.updateMatrixWorld(true);
  const manGeo = (type, white) => { const pos = [], nor = [], col = [], idx = [], v = new THREE.Vector3();
    for (const part of ['body', 'ring']) menGltf.scene.getObjectByName(`${type}_${part}`).traverse((o) => { if (!o.isMesh) return; const { position: p, normal: n } = o.geometry.attributes, at0 = pos.length / 3, nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), c = part === 'body' && white ? [0.88, 0.88, 0.86] : part === 'body' ? [0.02, 0.02, 0.023] : [0.012, 0.012, 0.013];
      for (let i = 0; i < p.count; i++) { pos.push(...v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); nor.push(...v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize()); col.push(...c); }
      for (const i of o.geometry.index.array) idx.push(at0 + i); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    return type === 'N' || type === 'B' ? g.rotateY(0.4) : g; };
  const geos = {}, manMat = M({ vertexColors: true, roughness: 0.42 });
  const men = game.pieces.map((p) => { const m = new THREE.Mesh(geos[p.type + p.white] ??= manGeo(p.type, p.white), manMat); m.castShadow = m.receiveShadow = true; if (!p.white) m.rotation.y = Math.PI;
    m.position.set(X(file(p.sq)), 53.7, Z(rank(p.sq))); group('men').add(m); return { p, m, from: m.position.clone(), t: 1, out: 0 }; });
  manMat.userData.base = 1;
  // A tagged piece over c3 for the reader step, and the rings that stand for the reader's field and the speaker's sound.
  const tagged = new THREE.Mesh(manGeo('N', 1), M({ vertexColors: true, roughness: 0.42 })), coin = new THREE.Mesh(new THREE.TorusGeometry(10, 0.7, 8, 40).rotateX(Math.PI / 2), M({ color: 0xffb060, roughness: 0.3, metalness: 1 }));
  tagged.position.set(X(2), 53.6, Z(2)); tagged.rotation.y = -0.45; coin.position.set(X(2), 52.4, Z(2)); put('tag', tagged); put('tag', coin);
  const waves = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.018, 6, 72), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); m.renderOrder = 7; m.visible = false; return scene.add(m) && m; });
  let pulse = 0;
  const sync = (m) => { const moved = []; for (const q of men) { const to = [X(file(q.p.sq)), Z(rank(q.p.sq))]; if (!q.to || q.to[0] !== to[0] || q.to[1] !== to[1]) { q.from.copy(q.m.position); q.to = to; q.t = m && !centred ? 0 : 1; moved.push(q); } }
    for (const q of moved) q.hop = q.p.type === 'N' || (q.p.type === 'R' && moved.length > 1) ? 92 : 26;      // over the others: knights, and the rook when castling
    for (const c of cells) c.to.set(0); for (const [s, col] of game.lit) cells[rank(s) * 8 + file(s)].to.set(col); pulse = 1; };
  game.listeners.push(sync); sync();

  // The robot pawn: exploded offsets are the ones used by the repo's own render script.
  const PAWN = { p_Shell: [0, 84], p_supercap: [0, 40], p_main_pcb: [0, 24], p_chips: [0, 24], p_line_led: [0, 17], p_line_sensor: [0, 17], p_motor_r: [3, 11], p_motor_l: [-3, 11], p_Hub_r: [9, 11], p_Hub_l: [-9, 11], p_tyre_r: [16, 11], p_tyre_l: [-16, 11], p_Chassis: [0, 0], p_coil_wires: [0, -3], p_ferrite: [0, -9], p_coil_pcb: [0, -15], p_felt: [0, -21], p_Bumper: [0, -27], p_screw: [0, -36] };
  const Q4 = ['SW', 'SE', 'NW', 'NE'], of = (kind) => Q4.map((q) => `${kind}_${q}`), BASE = of('base'), RING = of('ring'), T4 = ['tA1', 'tE1', 'tA5', 'tE5'], G4 = ['gA1', 'gE1', 'gA5', 'gE5'], LINK = ['link', 'guide'], PAWNS = Object.keys(PAWN);
  const LAY = { lbot_silk: 96, lbot_mask: 58, lbot_cu: 20, ltop_cu: -56, ltop_mask: -94, ltop_silk: -132 }, UP = 60, OPEN = 134;      // the open tile, flipped: parts on top
  const DIR = { SW: [-1, 1], SE: [1, 1], NW: [-1, -1], NE: [1, -1], A1: [-1, 1], E1: [1, 1], A5: [-1, -1], E5: [1, -1] };
  const spread = (names, d, y, e = d) => Object.fromEntries(names.map((n) => { const [a, b] = DIR[n.slice(-2)]; return [n, [a * d, y, b * e]]; }));
  const tiles = (d, y) => spread(T4, d, y), all = (names, at) => Object.fromEntries(names.map((n) => [n, at]));
  // Groups that ride on another: they take its moves and fades, and their own offset only says how far they stand from it.
  const PARTS = ['A1parts', 'A1spk', 'A1esp'], RIDE = { tag: 'tA1', ...all([...Object.keys(LAY), ...PARTS], 'tA1'), ...Object.fromEntries(G4.map((g) => [g, 't' + g.slice(1)])), ...Object.fromEntries(['ring', 'magx', 'magy', 'magc', 'magp'].flatMap((k) => Q4.map((q) => [`${k}_${q}`, `base_${q}`]))) };
  const SKY = [0, 330, 0], HERE = [0, UP, 0], A1 = { tA1: HERE };
  const GONE = { ...spread(BASE, 60, -620), link: [0, -620, 0], guide: [0, -620, 0] };                        // base out of the picture, below
  const AWAY = { ...spread(['tE5'], 520, UP), tE1: [760, UP, 260], tA5: [-260, UP, -760] };     // the other tiles, off to the sides
  const OFF = ['men', ...BASE, ...LINK, 'tE1', 'tA5', 'tE5', ...PAWNS], NOTILES = ['men', ...T4, ...PAWNS], LIFTED = tiles(170, 330), GAP = 34;
  // move: group offsets in mm; hide: groups faded out; flip: tiles turned over; hinge: controller tile tipped up about the board's centre, in degrees; t: camera target; fit: [width, height] in mm to frame; dim: room lights down.
  // when: the part of the scroll to this step in which a group moves or fades, so parts leave before others arrive.
  // scan, flow, sound, click, snap, rings, join, lift: how strongly that step's own animation plays.
  // Close-ups of the robot pawn: everything else fades, and the pawn's own parts stay where the exploded step left them.
  const FLOOR = [...BASE, ...LINK, ...T4], SUNK = { men: SKY, ...all(FLOOR, [0, -330, 0]) }, only = (...n) => ['men', ...FLOOR, ...PAWNS.filter((q) => !n.includes(q))];
  const STATES = [
    { az: -30, el: 33, t: [0, 46, 0], fit: [690, 460], play: 1, hide: [...PAWNS] },
    { az: -16, el: 56, t: [0, 50, 0], fit: [560, 500], dim: 1, wave: 1, move: { men: SKY }, hide: ['men', ...PAWNS] },
    { az: 24, el: 32, t: [0, 74, 0], fit: [760, 560], move: { ...tiles(42, 110), men: SKY }, hide: ['men', ...PAWNS] },
    { az: -18, el: 40, t: [-112, 62 + UP, 118], fit: [215, 190], xray: 1, scan: 1, tag: 1, head: 0.3, move: { ...GONE, ...AWAY, ...A1, tag: [0, UP + 26, 0], men: SKY }, hide: OFF, when: { base: [0, 0.75], link: [0, 0.75], guide: [0, 0.75], tE: [0.1, 0.75], tA5: [0.1, 0.75], tag: [0.6, 1] } },
    { az: 16, el: 54, t: [-102, 54 + UP, 158], fit: [118, 96], xray: 1, flow: 1, head: 0.5, move: { ...GONE, ...AWAY, ...A1, tag: [0, UP + 90, 0], men: SKY }, hide: OFF },
    { az: 34, el: 25, t: [-112, 46 + UP, 112], fit: [350, 400], flip: 1, lay: 1, head: 0.8, move: { ...GONE, ...AWAY, ...A1, men: SKY, ...all(PARTS, [0, UP + OPEN, 0]), ...Object.fromEntries(Object.entries(LAY).map(([n, y]) => [n, [0, UP + y, 0]])) }, hide: OFF, when: { flip: [0, 0.5], l: [0.45, 1], A1: [0.45, 1] } },
    { az: 44, el: 36, t: [-18, 66 + UP, 184], fit: [92, 78], flip: 1, sound: 1, head: 0.8, move: { ...GONE, ...AWAY, ...A1, A1spk: [0, UP + 12, 0], men: SKY }, hide: OFF, when: { l: [0, 0.5], A1: [0, 0.5] } },
    { az: 26, el: 42, t: [-16, 59 + UP, 100], fit: [66, 52], flip: 1, head: 0.35, move: { ...GONE, ...AWAY, ...A1, A1esp: [0, UP + 9, 0], men: SKY }, hide: OFF },
    { az: -98, el: 10, t: [-6, 61, 10], fit: [84, 64], hinge: 34, click: 1, head: 1.1, shade: 1, move: { ...LIFTED, tA1: [0, 0, 0], men: SKY }, hide: ['men', 'tE1', 'tA5', 'tE5', ...PAWNS], when: { flip: [0, 0.4], base: [0.15, 0.7], link: [0.15, 0.7], guide: [0.15, 0.7], tA1: [0.3, 0.8], hinge: [0.45, 1] } },
    { az: -60, el: 37, t: [0, 56, 0], fit: [68, 54], snap: 1, head: 1.1, shade: 1, move: { ...LIFTED, link: [0, 22, 0], guide: [0, 38, 0], men: SKY }, hide: NOTILES, when: { tA1: [0, 0.6], link: [0.4, 1], guide: [0.4, 1] } },
    { az: -26, el: 33, t: [-92, 54, 96], fit: [190, 140], rings: 1, head: 1, shade: 1, move: { ...LIFTED, ...all(RING, [0, 15, 0]), men: SKY }, hide: NOTILES },
    { az: 24, el: 36, t: [0, 40, 0], fit: [560, 400], join: 1, head: 1.2, shade: 1, move: { ...LIFTED, ...spread(BASE, GAP, 0), ...spread(of('magx'), GAP * 0.35, 0, GAP), ...spread(of('magy'), GAP, 0, GAP * 0.35), link: [0, 58, 0], guide: [0, 78, 0], men: SKY }, hide: NOTILES },
    { az: 135, el: 24, t: [196, 62, -196], fit: [180, 150], lift: 1, head: 1, shade: 1, move: { men: SKY }, hide: ['men', ...PAWNS], when: { base: [0, 0.5], link: [0, 0.6], guide: [0, 0.6], t: [0.35, 0.95] } },
    { az: 292, el: 12, t: [-243, 32, 110], fit: [190, 120], hush: 1, head: 1.1, shade: 1, move: { men: SKY }, hide: ['men', ...PAWNS] },
    { az: 326, el: 27, t: [25, 72, 72], fit: [190, 135], drive: 1, move: { men: SKY }, hide: ['men'], when: { p_: [0.55, 1] } },
    { az: 388, el: 14, t: [25, 112, 75], fit: [90, 205], pawn: 1, move: SUNK, hide: ['men', ...FLOOR] },
    { az: 372, el: 50, t: [25, 100, 75], fit: [44, 36], pawn: 1, room: 1.25, head: 0.7, move: SUNK, hide: only('p_main_pcb', 'p_chips') },
    { az: 338, el: 56, t: [25, 54, 75], fit: [44, 38], pawn: 1, coil: 1, room: 1.15, head: 0.35, move: SUNK, hide: only('p_coil_pcb') },
    { az: 392, el: 24, t: [25, 109, 75], fit: [40, 36], pawn: 1, cap: 1, up: 0.07, upShort: 0.03, room: 1.15, head: 0.6, move: SUNK, hide: only('p_supercap', 'p_main_pcb', 'p_chips') },
    { az: 322, el: 20, t: [25, 78, 75], fit: [150, 90], drive: 1, ghost: 1, up: 0.13, upShort: 0.135, room: 1.05, head: 0.3, move: { men: SKY }, hide: ['men'] },
    { az: 330, el: 33, t: [0, 46, 0], fit: [690, 460], play: 1, hide: [...PAWNS], when: { p_: [0, 0.4], men: [0.3, 1] } },
  ];
  // Tiles turn about their own centre line.
  // Names on the close-ups: group, point in the pawn's own mm, text, and the leader's angle and length on screen.
  const TAGS = {
    16: [['p_main_pcb', [0, 14.6, -4.7], 'Processor', -88, 2.3], ['p_main_pcb', [0, 14.1, -12.1], 'NFC tag chip', -14, 1.1], ['p_main_pcb', [-5.1, 14.4, -10.9], 'Gyro', -140, 0.7], ['p_main_pcb', [-6.2, 14.3, 1.6], '4 motor drivers', 168, 1.3], ['p_main_pcb', [12.2, 14.8, -1.9], '5 V supply', 8, 0.6], ['p_main_pcb', [2.2, 14.7, 5], 'Charging rectifier', 58, 2.1]],
    17: [['p_coil_pcb', [10.4, 1.9, 10.4], 'Charging coil, 6 turns', 60, 0.6, '#ff8a1f'], ['p_coil_pcb', [-9.1, 1.9, -2], 'Tag coil, 8 turns', -140, 1.5, '#00dcff']],
    18: [['p_supercap', [3, 37.2, 0], '5 F supercapacitor', -35, 0.8, '#14e646'], ['p_main_pcb', [12, 13.7, 4], 'Drive board', 25, 0.7]],
  };
  const tagBox = stage.appendChild(document.createElement('div')); tagBox.className = 'cb-tags'; tagBox.setAttribute('aria-hidden', 'true');
  const tags = Object.entries(TAGS).flatMap(([i, l]) => l.map(([g, at, text, turn, len, c]) => { const el = tagBox.appendChild(document.createElement('p')), line = el.appendChild(document.createElement('i')), name = el.appendChild(document.createElement('span')); name.textContent = text; if (c) el.style.setProperty('--c', c);
    return { i: +i, g: groups[g], at: new THREE.Vector3(...at), el, line, name, len, cos: Math.cos(turn * Math.PI / 180), sin: Math.sin(turn * Math.PI / 180) }; }));
  const meter = root.querySelector('.cb-gauge'), say = root.querySelector('[data-cb-say]');
  const HUB = Object.fromEntries(['tA1', 'gA1', ...PARTS, ...Object.keys(LAY), 'tE1', 'tA5', 'tE5', 'gE1', 'gA5', 'gE5'].map((n) => [n, [DIR[(RIDE[n] ?? n).slice(1)][0] * 112, 52.8]]));
  // A lifted tile hinges on the link guide at the board's centre.
  const PIVOT = new THREE.Vector3(0, 53, 0), TIP = { tA1: new THREE.Vector3(-1, 0, -1).normalize(), tE5: new THREE.Vector3(1, 0, 1).normalize() }, tip = new THREE.Quaternion();
  const names = Object.keys(groups), zero = [0, 0, 0];
  const lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * k * (k * (6 * k - 15) + 10), num = (A, B, p, k) => lerp(A[p] ?? 0, B[p] ?? 0, k);
  const cur = { flip: 0, az: -30, el: 33, t: new THREE.Vector3(0, 46, 0), hinge: 0, lift: 0, w: 640, h: 440 }, ta = new THREE.Vector3(), tb = new THREE.Vector3(), pawnZ = { v: 125 };
  let drag = 0, progress = 0, active = -1, visible = false, wide = false, W = 1, H = 1, onScreen = true;

  const resize = () => { W = stage.clientWidth; H = stage.clientHeight; wide = W >= 900 && !centred; renderer.setSize(W, H, false); camera.aspect = W / H;
    if (wide) camera.setViewOffset(W, H, -W * 0.15, -H * 0.04, W, H); else if (!centred) camera.setViewOffset(W, H, 0, H * 0.05, W, H); camera.updateProjectionMatrix(); };
  new ResizeObserver(resize).observe(stage); resize();
  const measure = () => { const a = steps[0].getBoundingClientRect(), b = steps.at(-1).getBoundingClientRect(), y0 = a.top + a.height / 2, y1 = b.top + b.height / 2; progress = Math.min(1, Math.max(0, (innerHeight / 2 - y0) / (y1 - y0))) * (steps.length - 1); };
  addEventListener('scroll', measure, { passive: true }); addEventListener('resize', measure); measure();
  new IntersectionObserver(([e]) => { const was = visible; visible = e.isIntersecting; if (visible && !was) requestAnimationFrame(frame); if (!visible) game.watch?.(false); }).observe(root);
  stage.addEventListener('pointerdown', (e) => { if (e.target.closest('a, button')) return; stage.setPointerCapture(e.pointerId); stage.dataset.drag = e.clientX; });
  stage.addEventListener('pointermove', (e) => { if (stage.dataset.drag === undefined) return; drag += (e.clientX - stage.dataset.drag) * 0.35; stage.dataset.drag = e.clientX; });
  for (const ev of ['pointerup', 'pointercancel']) stage.addEventListener(ev, () => delete stage.dataset.drag);

  let last = performance.now(), snap = true;
  function frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    const i = Math.min(STATES.length - 2, Math.floor(progress)), k = ease(progress - i), A = STATES[i], B = STATES[i + 1], windows = Object.entries(B.when ?? {}), f = snap ? 1 : 1 - Math.exp(-dt * 7); snap = false;
    const lay = num(A, B, 'lay', k), dim = num(A, B, 'dim', k), wave = num(A, B, 'wave', k), play = num(A, B, 'play', k), drive = num(A, B, 'drive', k), boom = num(A, B, 'pawn', k);
    const at = (n) => { const w = windows.find(([key]) => n.startsWith(key))?.[1]; return w ? ease(Math.min(1, Math.max(0, (progress - i - w[0]) / (w[1] - w[0])))) : k; };
    const [scan, flow, sound, click, snapIn, ringUp, join, lift, hush, coil, cap, ghost] = ['scan', 'flow', 'sound', 'click', 'snap', 'rings', 'join', 'lift', 'hush', 'coil', 'cap', 'ghost'].map((p) => num(A, B, p, k));
    // Each step's own loop: 0 apart, 1 home. A still holds the pose that shows most.
    const loop = (period, down, hold, up, pose) => { if (centred) return pose; const c = (now / 1000) % period; return c < down ? ease(c / down) : c < down + hold ? 1 : c < down + hold + up ? 1 - ease((c - down - hold) / up) : 0; };
    const tClick = loop(5, 1.5, 1.4, 1.5, 0), tLink = loop(6.4, 1.6, 3, 1.2, 0.35), tGuide = centred ? 0.1 : ease(Math.min(1, Math.max(0, ((now / 1000) % 6.4 - 1.5) / 0.9))) * (tLink || 0), tJoin = loop(5.4, 1.7, 1.2, 1.7, 0), tLift = loop(5, 1.5, 1.2, 1.5, 0.8);
    cur.hinge = lerp(cur.hinge, lerp(A.hinge ?? 0, B.hinge ?? 0, at('hinge')) * (1 - tClick * click), f); cur.lift = lerp(cur.lift, 13 * lift * tLift, f);
    cur.flip = lerp(cur.flip, lerp(A.flip ?? 0, B.flip ?? 0, at('flip')), f);
    const turn = cur.flip * Math.PI, cos = Math.cos(turn), sin = Math.sin(turn);
    for (const n of names) {
      const g = groups[n], off = g.userData.off ??= new THREE.Vector3(), kn = at(n), own = RIDE[n] ?? n, ko = at(own), ks = n in LAY || PARTS.includes(n) || n === 'tag' ? kn : ko;
      const a0 = A.move?.[own] ?? zero, b0 = B.move?.[own] ?? zero, a = A.move?.[n] ?? a0, b = B.move?.[n] ?? b0;
      ta.fromArray(a0).lerp(tb.fromArray(b0), ko); for (const c of [0, 1, 2]) ta.setComponent(c, ta.getComponent(c) + lerp(a[c] - a0[c], b[c] - b0[c], ks));
      if (n === 'link') ta.y -= 22 * snapIn * tLink; if (n === 'guide') ta.y -= snapIn * (22 * tLink + 16 * tGuide);
      if (own.startsWith('base_')) { ta.x *= 1 - join * tJoin; ta.z *= 1 - join * tJoin; }
      off.lerp(ta, f); g.position.copy(off); g.quaternion.identity();
      if (HUB[n]) { const [x, y] = HUB[n]; g.rotation.z = turn; g.position.x += x - (x * cos - y * sin); g.position.y += y - (x * sin + y * cos); }
      const tilt = own === 'tA1' ? cur.hinge : own === 'tE5' ? cur.lift : 0;
      if (tilt > 0.01 && n !== 'tag') { tip.setFromAxisAngle(TIP[own], THREE.MathUtils.degToRad(tilt)); g.position.sub(PIVOT).applyQuaternion(tip).add(PIVOT); g.quaternion.premultiply(tip); }
      const seen = (S) => !(S.hide?.includes(n) || S.hide?.includes(own) || n === 'tag' && !S.tag), was = seen(A), will = seen(B), op = was === will ? +was : will ? ease(Math.min(1, kn / 0.4)) : 1 - ease(Math.max(0, kn - 0.6) / 0.4); g.userData.op = op;     // fades happen at the far end of the move
      g.visible = op > 0.02;
      if (n[0] === 'g' && n.length === 3) { g.visible = play + wave + drive > 0.01; continue; }
      for (const m of g.children) { const mat = m.material, see = n === 'p_Shell' ? 1 - 0.84 * ghost : 1, clear = mat.userData.clear || op * see < 0.99; if (mat === magMat) continue; mat.depthWrite = see > 0.99; mat.opacity = (mat.userData.base ?? 1) * op * see * (n.endsWith('_mask') ? 1.2 - 0.2 * lay : 1); if (mat.transparent !== clear) { mat.transparent = clear; mat.needsUpdate = true; } }
    }
    // The controller tile splits into its layers.
    const apart = Math.abs(groups.ltop_silk.userData.off.y - groups.tA1.userData.off.y) > 0.6;
    for (const n of Object.keys(LAY)) groups[n].visible &&= apart;
    for (const m of groups.tA1.children) if (m.userData.whole) m.visible = !apart;
    // Robot pawn: rolls from e2 to e4, waits, rolls back; at the exploded step it comes apart.
    const cyc = centred ? 2.4 : (now / 1000) % 9, roll = cyc < 3 ? ease(cyc / 3) : cyc < 4.5 ? 1 : cyc < 7.5 ? 1 - ease((cyc - 4.5) / 3) : 0;
    pawnZ.v = lerp(pawnZ.v, lerp(75, 125 - 100 * roll, drive), f);
    for (const n of PAWNS) { const [dx, dy] = PAWN[n], g = groups[n], y = n === 'p_supercap' ? lerp(dy, PAWN.p_main_pcb[1], cap) : dy; g.position.set(25 + dx * boom, 53.6 + y * boom * 0.86, pawnZ.v); g.position.y += boom * 12 + (1 - g.userData.op) * (boom > 0.5 && dy < 24 ? -40 : 60); }
    // Usable charge: a 100 mm move takes a quarter of it, then the square's coil puts it back.
    const leg = cyc % 4.5, rest = Math.max(0, (leg - 3) / 1.5), topUp = ghost > 0.5 && leg > 3;
    gauge.on.value = Math.max(cap, ghost); gauge.level.value = ghost > 0.5 ? (leg < 3 ? 1 - 0.25 * ease(leg / 3) : 0.75 + 0.25 * rest) : centred ? 0.76 : 0.02 + loop(7, 4, 2, 0.8, 1);
    const beatC = centred ? 0.5 : 0.5 + 0.5 * Math.sin(now / 900); coils.charge.value = coil * (centred ? 1 : ease(beatC)); coils.tagged.value = coil * (centred ? 1 : ease(1 - beatC));
    if (meter && ghost > 0.5) { meter.style.setProperty('--level', gauge.level.value.toFixed(3)); const t = topUp ? 'Topping up: about 45 s, sped up here' : 'Driving 100 mm: one block'; if (say && say.textContent !== t) say.textContent = t; }
    // Pieces hop to their squares; taken ones shrink away.
    for (const q of men) { if (q.t < 1) q.t = Math.min(1, q.t + dt / 0.55); const e = ease(q.t); q.out = lerp(q.out, q.p.alive ? 0 : 1, centred ? 1 : 1 - Math.exp(-dt * 9));
      q.m.position.set(lerp(q.from.x, q.to[0], e), 53.7 + Math.sin(e * Math.PI) * (q.t < 1 ? q.hop : 0), lerp(q.from.z, q.to[1], e)); q.m.scale.setScalar(Math.max(0.001, 1 - q.out)); q.m.visible = q.out < 0.97; }
    // LEDs.
    pulse *= Math.exp(-dt * 1.2);
    const s = now / 1000, dz = (125 - pawnZ.v) / 100;
    for (const c of cells) {
      tmp.copy(c.to).multiplyScalar(play * (0.75 + pulse * 0.5));
      if (wave > 0.01) { const d = Math.hypot(c.f - 3.5, c.r - 3.5), v = Math.max(0, Math.sin(d * 0.95 - s * 1.9)); c.w ??= new THREE.Color(); c.w.setHSL((d * 0.06 + s * 0.05) % 1, 1, 0.5); tmp.r += c.w.r * v * wave; tmp.g += c.w.g * v * wave; tmp.b += c.w.b * v * wave; }
      if (drive > 0.01 && c.f === 4) { if (c.r === 1) { tmp.g += 0.72 * drive * (1 - dz); tmp.b += drive * (1 - dz); } if (c.r === 3) { tmp.g += 0.8 * drive * (0.35 + 0.65 * dz); } }
      c.c.lerp(tmp, snap ? 1 : 1 - Math.exp(-dt * 10)); c.a.setXYZ(c.i, c.c.r, c.c.g, c.c.b);
    }
    for (const g of Object.values(glow)) g.geometry.attributes.glow.needsUpdate = true;
    glowMat.uniforms.gain.value = 0.95 + dim * 2;
    for (const m of rings) { m.emissive.setHSL((s * 0.05 + 0.5) % 1, 1, 0.5); m.emissiveIntensity = 0.1 + 0.6 * ringUp; }
    scene.environmentIntensity = lerp(0.5, 0.05, dim); key.intensity = lerp(2, 0.1, dim) * (1 - 0.7 * num(A, B, 'xray', k)); rim.intensity = lerp(1.1, 0.1, dim) * (1 - 0.8 * drive); head.intensity = lerp(0.4, 0.04, dim) + num(A, B, 'head', k);
    key.castShadow = !small && groups.men.visible || drive > 0.05 && boom < 0.5 || !small && num(A, B, 'shade', k) > 0.5;

    // Readers scan square by square and stop on the piece they find; light runs along the traces; the speaker, the hooks and the magnets.
    const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 13, 14, 15], beat = centred ? 99 : (s % 7.4) / 0.28, found = beat >= order.length, sq = found ? 10 : order[Math.floor(beat)], hue = found ? LED.move : LED.from;
    xray.xray.value = num(A, B, 'xray', k); xray.flow.value = flow * 1.5; xray.trail.value = centred ? 0.42 : s * 0.16; xray.spot.value.set((sq % 4 * 50 + 49) / 224, (175 - Math.floor(sq / 4) * 50) / 224); xray.spotCol.value.set(hue).multiplyScalar(scan * 1.6); xray.mat.envMapIntensity = 0.22 + 0.6 * xray.xray.value;
    const field = coil * coils.charge.value + (topUp ? ghost : 0), w = Math.max(scan, sound, hush, field), kind = scan === w ? 0 : sound === w ? 1 : hush === w ? 2 : 3;
    for (const [j, m] of waves.entries()) { m.visible = w > 0.02; if (!m.visible) continue; const c = ((centred ? 0.5 : s * [0.9, 0.7, 0.55, 0.8][kind]) + j / 4) % 1;
      if (kind === 0) { m.position.set(X(sq % 4), 54 + UP + c * (found ? 24 : 16), Z(Math.floor(sq / 4))); m.rotation.set(Math.PI / 2, 0, 0); m.scale.setScalar(15.5 - c * 4); }
      if (kind === 1) { m.position.set(-17.5, 74 + UP + c * 26, 186); m.rotation.set(Math.PI / 2, 0, 0); m.scale.setScalar(6 + c * 16); }
      if (kind === 2) { m.position.set(-246 - c * 46, 38, 110); m.rotation.set(0, Math.PI / 2, 0); m.scale.setScalar(8 + c * 30); }
      if (kind === 3) { m.position.set(25, coil > ghost ? 38 + c * 15 : 54 + c * 14, pawnZ.v); m.rotation.set(Math.PI / 2, 0, 0); m.scale.setScalar(coil > ghost ? 14.4 : 17.5); }
      m.material.color.set(kind === 3 ? '#ff8a1f' : kind ? '#ffc828' : hue); m.material.opacity = w * 0.9 * Math.sin(c * Math.PI); }
    mark.value = snapIn; const gapUp = groups.link.userData.off.y; bend.value = snapIn * 0.75 * Math.max(0, 1 - Math.abs(gapUp - 1.6) / 1.6);
    magMat.emissiveIntensity = 0.5 * Math.max(click * tClick, join * tJoin, 0);

    const cf = centred ? 1 : f;
    cur.az = lerp(cur.az, lerp(A.az, B.az, k), cf); cur.el = lerp(cur.el, lerp(A.el, B.el, k), cf);
    cur.t.lerp(ta.fromArray(A.t).lerp(tb.fromArray(B.t), k), cf); cur.w = lerp(cur.w, lerp(A.fit[0], B.fit[0], k), cf); cur.h = lerp(cur.h, lerp(A.fit[1], B.fit[1], k), cf);
    if (stage.dataset.drag === undefined) drag *= Math.exp(-dt * 0.6);
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), span = wide ? 0.6 : 0.94, tall = wide ? 0.78 : centred ? 0.9 : 0.4;
    if (!wide && !centred) camera.setViewOffset(W, H, 0, H * (0.05 + num(A, B, H < 768 ? 'upShort' : 'up', k)), W, H);
    const room = wide || centred ? 1 : lerp(A.room ?? 1, B.room ?? 1, k) * (H < 768 ? 1 + 0.4 * Math.max(boom, ghost) : 1), dist = room * Math.max(cur.h / tall / 2 / tan, cur.w / span / 2 / (tan * camera.aspect)), az = THREE.MathUtils.degToRad(cur.az + drag + (centred ? 0 : Math.sin(now / 3800) * 4)), el = THREE.MathUtils.degToRad(cur.el);
    camera.position.set(cur.t.x + dist * Math.cos(el) * Math.sin(az), cur.t.y + dist * Math.sin(el), cur.t.z + dist * Math.cos(el) * Math.cos(az)); camera.lookAt(cur.t);
    head.position.copy(camera.position); head.target.position.copy(cur.t);
    renderer.render(scene, camera);
    game.watch?.(visible && play > 0.3);
    for (const t of tags) { const on = Math.max(0, 1 - Math.max(0, Math.abs(progress - t.i) - 0.12) * 6); t.el.style.opacity = on; if (!on) continue;
      ta.copy(t.at).add(t.g.position).project(camera); const px = (ta.x + 1) / 2 * W, py = (1 - ta.y) / 2 * H, len = t.len * Math.min(W, H) * (small ? 0.09 : 0.1);
      t.el.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`; const w = t.name.offsetWidth, left = t.cos < 0 ? t.cos * len - w : t.cos * len, x = Math.max(6 - px, Math.min(W - (wide ? 46 : 8) - w - px, left)), y = t.sin * len, end = t.cos < 0 ? x + w : x;
      t.line.style.width = `${Math.hypot(end, y)}px`; t.line.style.transform = `rotate(${Math.atan2(y, end)}rad)`; t.name.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translateY(-50%)`; }

    const idx = Math.round(progress);
    if (idx !== active) { active = idx; steps.forEach((el2, j) => el2.classList.toggle('is-active', j === idx)); dots.forEach((d, j) => (j === idx ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current'))); }
    if (visible) requestAnimationFrame(frame);
  }
  // In-page links to the exploded view land with the step's card and model centred.
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('a[href="#take-it-apart"], a[href^="#cb-step-"]'); if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const step = a.hash === '#take-it-apart' ? steps[0] : document.querySelector(a.hash); if (!step) return;
    e.preventDefault(); if (location.hash !== a.hash) history.pushState(null, '', a.hash); step.scrollIntoView({ block: innerWidth < 900 ? 'end' : 'center' }); if (!a.closest('.cb-rail')) { const dot = dots[steps.indexOf(step)]; (dot?.offsetParent ? dot : step).focus({ preventScroll: true }); }
  });
  steps.forEach((el) => { el.tabIndex = -1; }); root.classList.add('cb-live'); root.dataset.ready = '1'; measure();
  window.__cb = { renderer, game, snap: () => { snap = true; }, info: () => ({ progress, tris: renderer.info.render.triangles, calls: renderer.info.render.calls }) };
  requestAnimationFrame(frame);
}

// Render tabs, the tile flip and one-time reveals: small page behaviours, no WebGL needed.
for (const tabs of document.querySelectorAll('[data-cb-tabs]')) {
  const buttons = [...tabs.querySelectorAll('button')], panels = [...document.querySelectorAll(`[data-cb-panel="${tabs.dataset.cbTabs}"]`)];
  const show = (name) => { buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.show === name)); panels.forEach((p) => { p.hidden = p.dataset.name !== name; }); };
  buttons.forEach((b) => b.addEventListener('click', () => show(b.dataset.show)));
  tabs.hidden = false; show(buttons[0].dataset.show);
}
const flip = document.querySelector('.cb-flip');
if (flip) { const grid = document.querySelector('.cb-tiles'), links = [...grid.querySelectorAll('.cb-tile a')]; flip.hidden = false;
  const set = (under) => { grid.classList.toggle('is-under', under); flip.setAttribute('aria-pressed', under); flip.textContent = under ? 'Show playing side' : 'Flip all four'; links.forEach((a) => { a.inert = a.classList.contains('cb-under') !== under; }); };
  grid.classList.add('is-flippable'); set(false); flip.addEventListener('click', () => set(!grid.classList.contains('is-under'))); }
if ('IntersectionObserver' in window && !reduce) {
  const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('cb-in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.cb-reveal').forEach((el) => io.observe(el)); document.documentElement.classList.add('cb-anim');
}
