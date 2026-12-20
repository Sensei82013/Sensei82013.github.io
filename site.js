(() => {
  // Text presentation avoids the platform-dependent blue emoji arrow.
  const bannerArrow = document.querySelector('.connect-bar a span');
  if (bannerArrow) bannerArrow.textContent = '\u27a1\ufe0e';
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
  const toggle = document.querySelector('.menu-toggle');
  const nav = document.querySelector('#main-nav');
  const projects = document.querySelector('.project-menu');
  const search = document.querySelector('.site-search');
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
  // Parts 2 and 3 retain the original album's "Yosemitie" spelling.
  const searchText = (value) => {
    const label = value.toLowerCase();
    return `${label} ${label.replaceAll('yosemitie', 'yosemite')}`;
  };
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
  document.querySelector('.search-toggle').addEventListener('click', () => {
    closeNavigation();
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
