// Only a one-time entrance. Navigation and content work without JavaScript.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('has-motion');
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('entered')));
}
