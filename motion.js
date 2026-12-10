(() => {
  const main = document.querySelector('main');
  if (!main || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  if (!('PageSwapEvent' in window && 'PageRevealEvent' in window)) {
    main.classList.add('page-entering');
  }

  const showImage = (image) => {
    if (image.naturalWidth > 0) image.classList.add('image-loaded');
  };
  main.addEventListener('load', ({ target }) => {
    if (target instanceof HTMLImageElement) showImage(target);
  }, true);
  for (const image of main.querySelectorAll('img')) {
    if (image.complete) showImage(image);
  }

  if (!('IntersectionObserver' in window)) return;

  const observer = new IntersectionObserver((entries) => {
    let index = 0;
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      target.style.setProperty('--reveal-delay', `${Math.min(index++, 3) * 35}ms`);
      target.classList.add('is-revealing');
      observer.unobserve(target);
    }
  }, { rootMargin: '0px 0px -24px' });

  const viewportBottom = document.documentElement.clientHeight;
  const sections = main.querySelectorAll(
    '.home-section, .project-list li, .collection-list li, .gallery > a, .content-block'
  );
  for (const section of sections) {
    if (section.getBoundingClientRect().top >= viewportBottom) observer.observe(section);
  }

  for (const details of main.querySelectorAll('details.coil-dropdown')) {
    const content = details.querySelector(':scope > .dropdown-content');
    if (!content) continue;
    details.addEventListener('toggle', () => {
      if (details.open && !content.classList.contains('is-revealing')) {
        observer.observe(content);
      } else {
        observer.unobserve(content);
      }
    });
  }
})();
