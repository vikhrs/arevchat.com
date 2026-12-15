const stage = document.querySelector('.chat-stage');
const canTrack = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');

if (stage) {
  function resetTilt() {
    stage.classList.remove('is-tracking');
    stage.style.removeProperty('--pitch');
    stage.style.removeProperty('--yaw');
  }

  stage.addEventListener('pointermove', (event) => {
    if (!canTrack.matches || event.pointerType !== 'mouse') return;

    const bounds = stage.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width - 0.5;
    const y = (event.clientY - bounds.top) / bounds.height - 0.5;

    stage.classList.add('is-tracking');
    stage.style.setProperty('--pitch', `${5 - y * 18}deg`);
    stage.style.setProperty('--yaw', `${-14 + x * 25}deg`);
  });

  stage.addEventListener('pointerleave', resetTilt);
  stage.addEventListener('pointercancel', resetTilt);
  canTrack.addEventListener('change', resetTilt);
}
