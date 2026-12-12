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
    const wasOpen = nav.classList.contains('is-open');
    nav.classList.remove('is-open');
    document.body.classList.remove('nav-open');
    backdrop.hidden = true;
    nav.removeAttribute('role');
    nav.removeAttribute('aria-modal');
    menuPath.setAttribute('d', menuIcon);
    toggleParent.insertBefore(toggle, toggleNextSibling);
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open navigation');
    if (wasOpen && mobileNavigation.matches) toggle.focus();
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
})();
