(() => {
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
