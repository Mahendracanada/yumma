// Shows the landing page as soon as the HTML arrives on a first visit, before the app script loads.
(function () {
  var seen = false;
  try { seen = sessionStorage.getItem('yumma-tour') === 'seen'; } catch (e) {}
  if (seen || window.YummaNative || /[?&]explore\b/.test(location.search)) return;
  document.documentElement.classList.add('story-first');
})();
