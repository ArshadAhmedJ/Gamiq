// Blocks fade in as they come on screen. Without this script, or with reduced motion, everything is simply visible.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.classList.add('js');
  const seen = new IntersectionObserver((list) => list.forEach((e) => e.isIntersecting && (e.target.classList.add('in'), seen.unobserve(e.target))), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('[data-in]').forEach((el) => seen.observe(el));
}

// A side column stays put once its lower edge reaches the bottom of the screen.
const pins = [...document.querySelectorAll('[data-pin], .book aside')];
const pin = () => pins.forEach((el) => { el.style.top = `${Math.min(0, innerHeight - el.offsetHeight)}px`; });
addEventListener('resize', pin); addEventListener('load', pin); pin();

for (const b of document.querySelectorAll('[data-move]')) b.addEventListener('click', () => {
  const track = document.querySelector('.track');
  track.scrollBy({ left: b.dataset.move * track.firstElementChild.offsetWidth, behavior: 'smooth' });
});
