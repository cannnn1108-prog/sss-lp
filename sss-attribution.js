/* SSS entry measurement v1. Existing Umami only. No identity or payment data. */
(function () {
  'use strict';
  // Analytics blocking must never interfere with the existing registration link.
  function track(name, data) {
    if (!window.umami || typeof window.umami.track !== 'function') return;
    try {
      var pending = window.umami.track(name, data);
      if (pending && typeof pending.catch === 'function') pending.catch(function () {});
      return pending;
    } catch (_) { /* Registration remains available even if analytics is unavailable. */ }
  }
  // The installed tracker initializes its visit cache asynchronously. Wait for the
  // automatic pageview to finish so readiness and clicks use that same visit.
  var readyPromise = null;
  function markReady(attempt) {
    if (readyPromise) return readyPromise;
    var tracker = window.umami;
    if (tracker && tracker.getSession && tracker.getSession().cache) {
      readyPromise = Promise.resolve(track('sss_tracking_ready', { version: '1' }));
      return readyPromise;
    }
    if (attempt < 20) {
      return new Promise(function (resolve) {
        setTimeout(function () { resolve(markReady(attempt + 1)); }, 250);
      });
    }
    return Promise.resolve(false);
  }
  var ready = markReady(0);
  function clicked(link) {
    ready.then(function (result) {
      if (result === false) return;
      track('sss_join_cta', { position: link.getAttribute('data-sss-position'), version: '1' });
    });
  }
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a[data-sss-position]');
    if (!link) return;
    clicked(link);
  });
  document.addEventListener('auxclick', function (event) {
    if (event.button !== 1) return;
    var link = event.target.closest && event.target.closest('a[data-sss-position]');
    if (link) clicked(link);
  });
})();

/* SSS referral v1 (L-20261218-13). Keeps the FIRST referral code for 90 days and sends
   the registration buttons through sss-partner /join, which records it and redirects to the
   same UnivaPay page. Without a valid code nothing changes. */
(function () {
  'use strict';
  var KEY = 'sss_ref', DAYS90 = 90 * 864e5, RE = /^[A-HJ-KMNP-Z2-9]{8}$/;
  function load() {
    try {
      var r = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (r && RE.test(r.c) && typeof r.t === 'number' && Date.now() - r.t <= DAYS90) return r;
    } catch (_) {}
    return null;
  }
  try {
    var c = (new URLSearchParams(location.search).get('ref') || '').toUpperCase();
    if (RE.test(c) && !load()) localStorage.setItem(KEY, JSON.stringify({ c: c, t: Date.now() }));
  } catch (_) {}
  function rewrite(a) {
    var r = load();
    if (!r || !a || !a.href || a.href.indexOf('https://univa.cc/') !== 0) return;
    a.href = 'https://sss-partner.pages.dev/join?ref=' + r.c + '&t=' + r.t;
  }
  function all() { if (load()) document.querySelectorAll('a[href^="https://univa.cc/"]').forEach(rewrite); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', all); else all();
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="https://univa.cc/"]');
    if (a) rewrite(a);
  }, true);
})();
