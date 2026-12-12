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
  // Parts 2 and 3 retain the original album's "Yosemitie" spelling.
  const searchText = (value) => {
    const label = value.toLowerCase();
    return `${label} ${label.replaceAll('yosemitie', 'yosemite')}`;
  };
  const closeNavigation = () => {
    nav.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', 'Open navigation');
  };
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  });
  document.addEventListener('click', (event) => {
    if (!projects.contains(event.target)) projects.open = false;
    if (!event.target.closest('.site-header')) closeNavigation();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    projects.open = false;
    if (nav.classList.contains('is-open')) { closeNavigation(); toggle.focus(); }
  });
  window.matchMedia('(max-width: 650px)').addEventListener('change', closeNavigation);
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
