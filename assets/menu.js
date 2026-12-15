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
