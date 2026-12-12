/* Manual, progressively enhanced carousels. No timers or external dependencies. */
for (const carousel of document.querySelectorAll('.coil-carousel')) {
  const slides = [...carousel.querySelectorAll('.coil-slide')];
  const dots = [...carousel.querySelectorAll('.coil-dots button')];
  const status = carousel.querySelector('.coil-slide-status');
  let current = 0;

  const show = (next) => {
    current = (next + slides.length) % slides.length;
    slides.forEach((slide, index) => { slide.hidden = index !== current; });
    dots.forEach((dot, index) => {
      dot.setAttribute('aria-pressed', String(index === current));
    });
    status.textContent = `Image ${current + 1} of ${slides.length}`;
  };

  carousel.querySelector('.coil-previous').addEventListener('click', () => show(current - 1));
  carousel.querySelector('.coil-next').addEventListener('click', () => show(current + 1));
  dots.forEach((dot, index) => dot.addEventListener('click', () => show(index)));
  carousel.addEventListener('keydown', (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') show(0);
    else if (event.key === 'End') show(slides.length - 1);
    else show(current + (event.key === 'ArrowRight' ? 1 : -1));
  });

  let start = null;
  carousel.addEventListener('touchstart', (event) => {
    start = event.touches.length === 1
      ? { x: event.touches[0].clientX, y: event.touches[0].clientY }
      : null;
  }, { passive: true });
  carousel.addEventListener('touchcancel', () => { start = null; });
  carousel.addEventListener('touchend', (event) => {
    if (!start) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
      show(current + (dx < 0 ? 1 : -1));
    }
    start = null;
  }, { passive: true });

  show(0);
  carousel.classList.add('is-enhanced');
}
