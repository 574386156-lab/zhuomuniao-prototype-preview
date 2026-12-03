(function () {
  'use strict';
  var transferKey = 'doctor-hub.return-entry';
  function prepare(target, {source = location.href, backInHistory = true} = {}) {
    try {
      var id = Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-');
      sessionStorage.setItem(transferKey, JSON.stringify({id: id, source: source, backInHistory: backInHistory}));
      target.searchParams.set('hubEntry', id);
    } catch (_) { /* Referrer navigation still works when storage is unavailable. */ }
    return target.href;
  }
  window.DoctorHubNavigation = {prepare: prepare};
  var params = new URLSearchParams(location.search);
  var pickerBack = document.getElementById('back-patients');
  if ((!pickerBack && params.get('from') !== 'doctor-hub') || window.top !== window || params.get('embedded') === '1') return;
  var assistant = params.get('hubView') === 'assistant';
  var hub = new URL(assistant ? 'doctor-hub-assistant.html' : 'doctor-hub.html', location.href);
  var referrer = document.referrer ? new URL(document.referrer) : null;
  var fromHub = !!referrer && referrer.origin === hub.origin && referrer.pathname === hub.pathname;
  var entries = ['patient-profile.html', 'ai-summary.html', 'patient-followups.html', 'quick-replies.html'];
  var fromWrapper = referrer && entries.some(function (entry) {
    return new URL(entry, hub).pathname === referrer.pathname && referrer.origin === hub.origin;
  });
  // The small entry pages replace themselves with the shared platform renderer.
  if (entries.some(function (entry) { return new URL(entry, hub).pathname === location.pathname; })) {
    window.carryDoctorHubReturn = function (target) {
      if (assistant) target.searchParams.set('hubView', 'assistant');
      if (fromHub) target.searchParams.set('hubHistory', '1');
      if (params.has('hubEntry')) target.searchParams.set('hubEntry', params.get('hubEntry'));
    };
    return;
  }
  // file: pages have no referrer. A one-use token identifies the originating tab's hub entry.
  var entryId = params.get('hubEntry');
  var originEntry = history.state && history.state.doctorHubReturn;
  if (entryId && (!originEntry || originEntry.id !== entryId)) {
    try {
      var pending = JSON.parse(sessionStorage.getItem(transferKey));
      if (pending && pending.id === entryId) {
        history.replaceState(Object.assign({}, history.state, {doctorHubReturn: pending}), '');
        originEntry = pending;
        sessionStorage.removeItem(transferKey);
      }
    } catch (_) { /* Fall back to the verified referrer or scoped hub link. */ }
  }
  var source = null;
  if (entryId && originEntry && originEntry.id === entryId) {
    try {
      var previous = new URL(originEntry.source);
      if (previous.origin === hub.origin && previous.pathname === hub.pathname) source = previous;
    } catch (_) { /* Invalid stored entries cannot be return destinations. */ }
  }
  if (fromHub) source = referrer;
  var canGoBack = history.length > 1 && (fromHub || source && originEntry.backInHistory !== false ||
    fromWrapper && params.get('hubHistory') === '1');
  function back(event) {
    if (!canGoBack || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    history.back();
  }
  hub.searchParams.set('host', 'web');
  ['doctorId', 'projectId', 'scene'].forEach(function (key) {
    if (params.has(key)) hub.searchParams.set(key, params.get(key));
  });
  if (pickerBack) {
    pickerBack.href = source ? source.href : hub.href;
    pickerBack.addEventListener('click', back);
    window.DoctorHubNavigation.pickerReturn = {source: pickerBack.href, backInHistory: !!canGoBack};
    return;
  }
  var platformPath = new URL('卓睦鸟患管平台-交互原型.html', hub).pathname;
  if (location.pathname === platformPath && /[#&?]hubProfile=1(?:&|$)/.test(location.hash)) {
    document.addEventListener('click', function (event) {
      if (event.target.closest('.ops-hub-profile-page header > a')) back(event);
    });
    return;
  }
  if (location.pathname === platformPath && !['patient-profile', 'ai-summary', 'patient-followups', 'patient-handoff', 'quick-replies'].includes(params.get('standalone'))) return;

  function mount() {
    if (document.getElementById('doctor-hub-return')) return;
    params.getAll('pid').forEach(function (id) { hub.searchParams.append('pid',id); });
    var nav = document.createElement('nav');
    nav.id = 'doctor-hub-return';
    nav.setAttribute('aria-label', '工作台导航');
    var link = document.createElement('a');
    link.href = source ? source.href : hub.href;
    link.textContent = assistant ? '‹ 返回功能助手' : '‹ 返回医生工作台';
    link.addEventListener('click', back);
    nav.appendChild(link);
    document.documentElement.classList.add('has-doctor-hub-return');
    var stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = new URL('shared/doctor-hub-return.css', hub).href;
    document.head.appendChild(stylesheet);
    document.body.prepend(nav);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, {once:true});
  else mount();
})();
