const canvas = document.querySelector('#galaxy');
const context = canvas.getContext('2d');
const mobileMenu = document.querySelector('.mobile-menu');
if (mobileMenu) {
  for (const link of mobileMenu.querySelectorAll('a')) {
    link.addEventListener('click', () => { mobileMenu.open = false; });
  }
  mobileMenu.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && mobileMenu.open) {
      mobileMenu.open = false;
      mobileMenu.querySelector('summary').focus();
    }
  });
}
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (context) {
  const tau = Math.PI * 2;
  const starColors = ['#d4caff', '#a8bbff', '#ffd4ed', '#ffffff'];
  const distant = Array.from({ length: 205 }, () => ({
    x: Math.random(),
    y: Math.random(),
    opacity: 0.18 + Math.random() * 0.62,
    size: 0.5 + Math.random() * 1.1,
  }));
  const stars = Array.from({ length: 950 }, (_, index) => {
    const radius = Math.pow(Math.random(), 1.7);
    return {
      radius,
      angle: index % 4 * tau / 4 + radius * 5.2 + (Math.random() - 0.5) * 0.8,
      x: Math.random(),
      y: Math.random(),
      opacity: 0.18 + Math.random() * 0.6,
      size: 0.45 + Math.random() * 1.4,
      color: starColors[index % starColors.length],
    };
  });

  let width = 0;
  let height = 0;
  let frame = 0;

  function draw() {
    frame = 0;
    const progress = reducedMotion.matches ? 1 : Math.min(1, window.scrollY / (height * 0.75));
    const assembly = 0.27 + progress * 0.73;
    const compact = width < 720;
    const centerX = width * 0.58;
    const centerY = height * 0.5;
    const radius = Math.min(width * (compact ? 0.68 : 0.43), height * 0.77);
    const tilt = -0.31 + progress * 0.16;

    context.clearRect(0, 0, width, height);
    context.fillStyle = '#e5e0ff';
    for (const star of distant) {
      context.globalAlpha = star.opacity;
      context.fillRect(star.x * width, star.y * height, star.size, star.size);
    }
    context.globalAlpha = 1;

    const halo = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, radius);
    halo.addColorStop(0, `rgba(201, 168, 255, ${0.17 + progress * 0.21})`);
    halo.addColorStop(0.3, `rgba(123, 80, 203, ${0.09 + progress * 0.05})`);
    halo.addColorStop(1, 'transparent');
    context.fillStyle = halo;
    context.fillRect(0, 0, width, height);

    const cosine = Math.cos(tilt);
    const sine = Math.sin(tilt);
    for (const star of stars) {
      const angle = star.angle + progress * 0.76;
      const x = Math.cos(angle) * star.radius * radius;
      const y = Math.sin(angle) * star.radius * radius * 0.49;
      const spiralX = centerX + x * cosine - y * sine;
      const spiralY = centerY + x * sine + y * cosine;
      context.globalAlpha = star.opacity * (0.28 + progress * 0.37);
      context.fillStyle = star.color;
      context.fillRect(
        star.x * width * (1 - assembly) + spiralX * assembly,
        star.y * height * (1 - assembly) + spiralY * assembly,
        star.size,
        star.size,
      );
    }
    context.globalAlpha = 1;
  }

  function scheduleDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(1, canvas.clientWidth);
    height = Math.max(1, canvas.clientHeight);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    scheduleDraw();
  }

  window.addEventListener('resize', resize);
  window.addEventListener('scroll', () => {
    if (!reducedMotion.matches) scheduleDraw();
  }, { passive: true });
  reducedMotion.addEventListener('change', scheduleDraw);
  resize();
}
