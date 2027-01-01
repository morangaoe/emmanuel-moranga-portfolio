// Runs before the page paints, so a saved dark theme never flashes light.
try {
  if (localStorage.getItem('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
} catch (e) {}
