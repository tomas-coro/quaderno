'use strict';
(() => {
  const storageKey = 'quaderno-theme';
  const splashKey = 'quaderno-splash';
  const choices = ['system', 'light', 'dark'];
  const root = document.documentElement;
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const colors = {light:'#f3ecdf', dark:'#0c121f'};

  function stored() {
    try {
      const value = localStorage.getItem(storageKey);
      return choices.includes(value) ? value : 'system';
    } catch {
      return 'system';
    }
  }

  function apply(choice = stored()) {
    const resolved = choice === 'system' ? (dark.matches ? 'dark' : 'light') : choice;
    root.dataset.theme = resolved;
    root.style.colorScheme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', colors[resolved]);
  }

  function set(choice) {
    if (!choices.includes(choice)) throw new Error('Tema non valido: ' + choice);
    try {
      localStorage.setItem(storageKey, choice);
    } catch {
      throw new Error('Impossibile salvare la scelta del tema su questo dispositivo.');
    }
    apply(choice);
  }

  apply();
  dark.addEventListener('change', () => {
    if (stored() === 'system') apply('system');
  });
  window.quadernoTheme = {get: stored, set};

  let seen = false;
  try {
    seen = sessionStorage.getItem(splashKey) === '1';
    sessionStorage.setItem(splashKey, '1');
  } catch {
    seen = true;
  }
  if (seen || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const end = () => root.classList.remove('has-splash');
  root.classList.add('has-splash');
  setTimeout(end, 2400);
  document.addEventListener('DOMContentLoaded', () => {
    const splash = document.getElementById('splash');
    if (!splash) return end();
    splash.addEventListener('animationend', event => {
      if (event.target === splash) end();
    });
    splash.addEventListener('pointerdown', end);
  });
})();
