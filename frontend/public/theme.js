// Runs before the page paints, so a dark-mode visitor never sees a white flash.
(function () {
  try {
    var t = localStorage.getItem('theme') || 'system';
    var dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
    if (dark) document.documentElement.classList.add('dark');
    // The intro (src/components/Intro.jsx) plays on the first page of a visit; hold the page behind it from the start.
    // Only the public website has the intro. The portal, the admissions inbox and the sign-in pages never play it,
    // so locking them here would leave the page unable to scroll.
    var app = /^\/(admin|portal|login|register|forgot-password|reset-password|join)(\/|$)/.test(location.pathname);
    if (!app && !sessionStorage.getItem('introSeen') && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('intro-on');
  } catch (e) {}
})();
