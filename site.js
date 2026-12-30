(() => {
  // Text presentation avoids the platform-dependent blue emoji arrow.
  const bannerArrow = document.querySelector('.connect-bar a span');
  if (bannerArrow?.textContent === '➡') bannerArrow.textContent = '\u27a1\ufe0e';
  // Older project and gallery pages share the same footer without duplicating
  // their markup changes in every folder.
  const assetRoot = new URL('assets/', document.currentScript.src);
  for (const link of document.querySelectorAll('.footer-links a')) {
    if (link.querySelector('img')) continue;
    const label = link.textContent.trim();
    const icon = label === 'LinkedIn' ? 'linkedin' : label === 'GitHub' ? 'github' : 'link';
    const image = document.createElement('img');
    image.src = new URL(`projects-${icon}.png`, assetRoot).href;
    image.width = 56;
    image.height = 56;
    image.alt = '';
    image.loading = 'lazy';
    image.decoding = 'async';
    link.setAttribute('aria-label', label);
    link.replaceChildren(image);
  }
})();

// The room has its own project index instead of the shared header.
(() => {
  const toggle = document.querySelector('.menu-toggle');
  if (!toggle) return;
  const nav = document.querySelector('#main-nav');
  const projects = document.querySelector('.project-menu');
  const mobileNavigation = window.matchMedia('(max-width: 650px)');
  const backdrop = document.createElement('button');
  backdrop.className = 'nav-backdrop';
  backdrop.hidden = true;
  backdrop.tabIndex = -1;
  backdrop.setAttribute('aria-label', 'Close navigation');
  document.body.append(backdrop);
  const menuPath = toggle.querySelector('path');
  const menuIcon = menuPath.getAttribute('d');
  const toggleParent = toggle.parentNode;
  const toggleNextSibling = toggle.nextSibling;
  const closeNavigation = () => {
    if (!nav.classList.contains('is-open')) return;
    nav.classList.remove('is-open');
    document.body.classList.remove('nav-open');
    backdrop.hidden = true;
    nav.removeAttribute('role');
    nav.removeAttribute('aria-modal');
    menuPath.setAttribute('d', menuIcon);
    toggleParent.insertBefore(toggle, toggleNextSibling);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open navigation');
    if (mobileNavigation.matches) toggle.focus();
  };
  toggle.addEventListener('click', () => {
    if (nav.classList.contains('is-open')) { closeNavigation(); return; }
    nav.classList.add('is-open');
    document.body.classList.add('nav-open');
    backdrop.hidden = false;
    nav.setAttribute('role', 'dialog');
    nav.setAttribute('aria-modal', 'true');
    nav.prepend(toggle);
    menuPath.setAttribute('d', 'M6 6l12 12M6 18 18 6');
    toggle.setAttribute('aria-expanded', 'true');
    toggle.setAttribute('aria-label', 'Close navigation');
    toggle.focus();
  });
  backdrop.addEventListener('click', () => { closeNavigation(); toggle.focus(); });
  const projectGroup = projects.closest('.nav-projects');
  projects.querySelector('summary').addEventListener('click', (event) => {
    // A mouse click confirms the hover-open menu instead of closing it.
    // Keyboard activation and touch-only desktops retain native toggling.
    if (event.pointerType === 'mouse' && !mobileNavigation.matches && projectGroup.matches(':hover')) {
      event.preventDefault();
      projects.open = true;
    }
  });
  projectGroup.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'mouse' && !mobileNavigation.matches) projects.open = true;
  });
  projectGroup.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'mouse' && !mobileNavigation.matches && !projectGroup.contains(document.activeElement)) projects.open = false;
  });
  projectGroup.addEventListener('focusout', (event) => {
    if (!mobileNavigation.matches && !projectGroup.contains(event.relatedTarget) && !projectGroup.matches(':hover')) projects.open = false;
  });
  document.addEventListener('click', (event) => {
    if (!projects.contains(event.target)) projects.open = false;
    if (!event.target.closest('.site-header')) closeNavigation();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab' && nav.classList.contains('is-open')) {
      const controls = [toggle, ...nav.querySelectorAll('a, summary')].filter((element) => element.getClientRects().length);
      const first = controls[0];
      const last = controls.at(-1);
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    if (event.key !== 'Escape') return;
    projects.open = false;
    if (nav.classList.contains('is-open')) { closeNavigation(); toggle.focus(); }
  });
  mobileNavigation.addEventListener('change', closeNavigation);
  document.querySelector('.search-toggle').addEventListener('click', closeNavigation);
})();

(() => {
  const search = document.querySelector('.site-search');
  // Parts 2 and 3 retain the original album's "Yosemitie" spelling.
  // The Pitch Strings book links to a repo named Pinch Strings.
  const searchText = (value) => {
    const label = value.toLowerCase();
    return `${label} ${label.replaceAll('yosemitie', 'yosemite').replaceAll('pitch strings', 'pinch strings')}`;
  };
  document.querySelector('.search-toggle').addEventListener('click', () => {
    search.showModal();
    search.querySelector('input').focus();
  });
  search.querySelector('input').addEventListener('input', (event) => {
    const query = event.target.value.trim().toLowerCase();
    let count = 0;
    for (const item of search.querySelectorAll('.search-results li')) {
      item.hidden = !searchText(item.textContent).includes(query);
      if (!item.hidden) count++;
    }
    search.querySelector('.search-empty').hidden = count > 0;
  });
  // Full-size images open in an on-page viewer instead of replacing the page.
  // Esc, the close button, a click outside the image or the back gesture
  // returns to the page; without JavaScript the links still open the file.
  const imageFile = /\.(webp|png|jpe?g|gif|avif)$/i;
  const viewer = document.createElement('dialog');
  viewer.className = 'lightbox';
  viewer.setAttribute('aria-label', 'Full-size image');
  viewer.innerHTML = '<button class="lightbox-close" type="button" aria-label="Close image"><svg viewBox="0 0 24 24" width="28" height="28" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button><img class="lightbox-image" alt="" decoding="async">';
  document.body.append(viewer);
  const viewerImage = viewer.querySelector('img');
  const closeViewer = () => { if (viewer.open) viewer.close(); };
  viewer.querySelector('.lightbox-close').addEventListener('click', closeViewer);
  viewer.addEventListener('click', (event) => { if (event.target !== viewerImage) closeViewer(); });
  viewer.addEventListener('close', () => {
    viewerImage.removeAttribute('src');
    if (history.state && history.state.lightbox) history.back();
  });
  window.addEventListener('popstate', () => { if (viewer.open) viewer.close(); });
  document.querySelector('main')?.addEventListener('click', (event) => {
    const link = event.target.closest('a[href]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const url = new URL(link.href, location.href);
    if (url.origin !== location.origin || !imageFile.test(url.pathname)) return;
    event.preventDefault();
    const thumbnail = link.querySelector('img');
    viewerImage.alt = (thumbnail && thumbnail.alt) || link.getAttribute('aria-label') || '';
    viewerImage.src = url.href;
    viewer.showModal();
    viewer.querySelector('.lightbox-close').focus();
    history.pushState({ lightbox: true }, '');
  });
})();

// PCB-routing cursor trail: the pointer's path is snapped to a grid and drawn
// as 45/90 degree traces that swap layers at a via, then fade. Each project
// page routes in its own colour; `ink` pages route in whichever of black or
// white contrasts with the surface under the pointer.
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  // [top layer, bottom layer] for light surfaces, then for dark surfaces.
  const themes = {
    'musical-flyback': [['#7c4dff', '#5b2fd6'], ['#b79bff', '#8257ff']],
    'tesla-coil': [['#e0262d', '#a3151b'], ['#ff5a5f', '#e0262d']],
    'filament-extruder': [['#e0262d', '#a3151b'], ['#ff5a5f', '#e0262d']],
    'pet-bottle-recycler': [['#00857c', '#00635d'], ['#4fd1c5', '#1fa59a']],
    'reflow-oven': [['#f07a1a', '#c2540a'], ['#ffa24d', '#f07a1a']],
    per: [['#b8912f', '#8e6f3e'], ['#e3c877', '#cfb991']],
    cap: [['#2e9e4f', '#1d7a39'], ['#6fdc8c', '#2e9e4f']],
    chess: 'ink',
  };
  const ink = [['#000', '#555'], ['#fff', '#aaa']];
  const slug = location.pathname.match(/\/projects\/([^/]+)/)?.[1];
  const theme = themes[slug] || [['#d99a00', '#b07c00'], ['#ffd966', '#f1cb60']];
  const palette = theme === 'ink' ? ink : theme;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:70';
  document.body.append(canvas);
  const context = canvas.getContext('2d');
  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * ratio;
    canvas.height = window.innerHeight * ratio;
    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  const GRID = 24, HOLD = 70, FADE = 900, CHAMFER = 9, VIA_EVERY = 240, MAX_SEGMENTS = 40, MAX_VIAS = 7;
  let segments = [], vias = [], last = null, layer = 0, routed = 0, scrollBoost = 0, dark = false, running = false;
  const snap = (value) => Math.round(value / GRID) * GRID;

  // True when the first opaque background behind the pointer is dark.
  const overDark = (x, y) => {
    for (let node = document.elementFromPoint(x, y); node; node = node.parentElement) {
      const [r, g, b, a = 1] = getComputedStyle(node).backgroundColor.match(/[\d.]+/g)?.map(Number) || [];
      if (a > 0.5) return 0.299 * r + 0.587 * g + 0.114 * b < 128;
    }
    return false;
  };
  const addSegment = (x1, y1, x2, y2, born) => {
    const dx = x2 - x1, dy = y2 - y1, length = Math.hypot(dx, dy);
    if (length < 0.5) return;
    segments.push({ x1, y1, x2, y2, born, dark, layer, ux: dx / length, uy: dy / length, length });
    routed += length;
    if (routed >= VIA_EVERY) {
      routed = 0;
      vias.push({ x: x2, y: y2, born, dark });
      layer = 1 - layer;
    }
  };
  const routeTo = (x, y, now) => {
    const dx = x - last.x, dy = y - last.y, length = Math.hypot(dx, dy);
    if (length < 0.5) return;
    const ux = dx / length, uy = dy / length, previous = segments.at(-1);
    // A right-angle turn gets a short chamfer, like a mitred trace corner,
    // unless a via was just dropped on that corner or the trace restarted.
    if (previous && previous.x2 === last.x && previous.y2 === last.y && routed > 0 && Math.abs(previous.ux * ux + previous.uy * uy) < 0.25) {
      const cut = Math.min(CHAMFER, previous.length * 0.45, length * 0.45);
      previous.x2 -= previous.ux * cut;
      previous.y2 -= previous.uy * cut;
      previous.length -= cut;
      const cx = last.x + ux * cut, cy = last.y + uy * cut;
      addSegment(previous.x2, previous.y2, cx, cy, now);
      addSegment(cx, cy, x, y, now);
    } else addSegment(last.x, last.y, x, y, now);
    last = { x, y };
  };
  const strength = (born, now) => {
    const age = (now - born) * (1 + scrollBoost);
    return age < HOLD ? 1 : 1 - (age - HOLD) / FADE;
  };
  const line = (segment, alpha, width) => {
    context.globalAlpha = alpha;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(segment.x1, segment.y1);
    context.lineTo(segment.x2, segment.y2);
    context.stroke();
  };
  const draw = () => {
    const now = performance.now();
    scrollBoost = Math.max(0, scrollBoost - 0.2);
    context.clearRect(0, 0, window.innerWidth, window.innerHeight);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    segments = segments.filter((segment) => {
      const alpha = strength(segment.born, now);
      if (alpha <= 0) return false;
      context.strokeStyle = palette[+segment.dark][segment.layer];
      line(segment, alpha * 0.1, 5.5);
      line(segment, alpha * 0.5, 2);
      return true;
    });
    vias = vias.filter((via) => {
      const alpha = strength(via.born, now);
      if (alpha <= 0) return false;
      context.globalAlpha = alpha * 0.7;
      context.fillStyle = via.dark ? '#08080b' : '#fff';
      context.strokeStyle = palette[+via.dark][0];
      context.lineWidth = 1.6;
      context.beginPath();
      context.arc(via.x, via.y, 4.2, 0, Math.PI * 2);
      context.fill();
      context.stroke();
      return true;
    });
    context.globalAlpha = 1;
    running = segments.length > 0 || vias.length > 0;
    if (running) requestAnimationFrame(draw);
  };
  document.addEventListener('mousemove', (event) => {
    // A held button is a drag (rotating a 3D view, selecting text): no trace.
    if (event.buttons) { last = null; return; }
    const x = snap(event.clientX), y = snap(event.clientY);
    if (!last) { last = { x, y }; return; }
    if (x === last.x && y === last.y) return;
    const now = performance.now();
    dark = overDark(event.clientX, event.clientY);
    // Route the diagonal part first, then the remaining straight run.
    const dx = x - last.x, dy = y - last.y, diagonal = Math.min(Math.abs(dx), Math.abs(dy));
    if (diagonal > 0) routeTo(last.x + Math.sign(dx) * diagonal, last.y + Math.sign(dy) * diagonal, now);
    routeTo(x, y, now);
    segments = segments.slice(-MAX_SEGMENTS);
    vias = vias.slice(-MAX_VIAS);
    if (!running) { running = true; requestAnimationFrame(draw); }
  }, { passive: true });
  // Pointer moves inside an embed or outside the window are not reported, so
  // the next trace starts fresh instead of jumping across the gap.
  document.addEventListener('mouseover', (event) => { if (event.target.tagName === 'IFRAME') last = null; }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { last = null; }, { passive: true });
  window.addEventListener('scroll', () => { scrollBoost = 9; }, { passive: true });
})();
