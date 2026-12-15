for (const eventType of ['copy', 'cut', 'dragstart', 'contextmenu']) {
  document.addEventListener(eventType, (event) => {
    event.preventDefault();
  }, { capture: true });
}
