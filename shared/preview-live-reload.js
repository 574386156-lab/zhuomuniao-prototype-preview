// Local-preview convenience only: poll the served files and reload when they change.
// Static previews have no hot module reloading, so an open tab keeps executing the old scripts.
(function () {
  'use strict';
  if (typeof fetch !== 'function') return;
  if (navigator.webdriver) return;
  if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return;
  const files = [location.pathname, 'doctor-hub.js', 'doctor-hub.css', 'shared/doctor-function-knowledge.js'];
  const seen = {};
  function digest(text) {
    let hash = 5381;
    for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) >>> 0;
    return hash + ':' + text.length;
  }
  function poll() {
    files.forEach(file => {
      fetch(file, { cache: 'no-store' })
        .then(response => response.ok ? response.text() : '')
        .then(text => {
          if (!text) return;
          const current = digest(text);
          if (seen[file] === undefined) seen[file] = current;
          else if (seen[file] !== current) location.reload();
        })
        .catch(() => {});
    });
  }
  poll();
  setInterval(poll, 3000);
})();
