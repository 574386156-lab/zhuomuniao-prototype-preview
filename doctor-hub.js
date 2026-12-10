(function () {
  'use strict';
  const params = new URLSearchParams(location.search);
  let noAiPreview = params.get('noai') === '1';
  try { noAiPreview = noAiPreview || localStorage.getItem('wecom.preview.version.v2') === 'no-ai'; } catch {}
  if (noAiPreview) {
    document.documentElement.classList.add('is-no-ai');
    const assistantEntry = document.getElementById('open-assistant');
    if (assistantEntry) {
      assistantEntry.hidden = true;
      assistantEntry.style.display = 'none';
    }
    const banner = document.getElementById('workbench-banner');
    if (banner) banner.hidden = false;
    if (document.body.dataset.page === 'assistant') {
      location.replace('./doctor-hub.html' + (location.search || ''));
    }
  }
  const embedded = params.get('host') === 'wecom-preview' && params.get('embedded') === '1' && window.parent !== window;
  const scoped = params.has('pid');
  const roster = [
    {id:'patient-demo-1', name:'王德华', scene:'慢病随访'},
    {id:'patient-demo-2', name:'孙大伟', scene:'用药提醒'},
    {id:'patient-demo-3', name:'刘德华', scene:'', groupOnly:true},
    {id:'patient-demo-4', name:'陈建军', scene:'慢病随访'}
  ];
  const $ = id => document.getElementById(id);
  const kb = window.DoctorFunctionKnowledge;
  const paths = {
    medication:'M5 19a5 5 0 0 1 0-7l7-7a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7 0z M8 9l7 7',
    folder:'M3 6h6l2 3h10v10H3z', summary:'M6 3h9l3 3v15H6z M9 10h6m-6 4h6m-6 3h4',
    handoff:'M3 7h16m-4-4 4 4-4 4 M21 17H5m4-4-4 4 4 4',
    todo:'M4 4h16v16H4z M7 9l1 1 2-3m2 2h5m-10 6 1 1 2-3m2 2h5',
    chat:'M3 4h18v13H9l-6 4z M7 9h10m-10 4h6', tag:'M3 4h9l9 9-8 8-10-10z M8 8h.01',
    checklist:'M9 5H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3 M9 3h6v3H9z M9 13l2 2 4-4',
    person:'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0z M5 21v-1a7 7 0 0 1 14 0v1z',
    chevron:'m9 6 6 6-6 6'
  };
  const filledPaths = {
    folder: 'M4 4.5h4.7c.6 0 1.1.2 1.5.6l1.6 1.7H20a2 2 0 0 1 2 2v8.7a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2Z',
    summary: 'M6 2.5h7.5l5.5 5.6V20a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 20V4a1.5 1.5 0 0 1 1.5-1.5Zm7.5 1.8v3.8h3.8l-3.8-3.8ZM8 11h8v1.5H8V11Zm0 3.3h8v1.5H8v-1.5Zm0 3.3h5.5v1.5H8v-1.5Z',
    handoff: 'M15.1 2.8 21 8l-5.9 5.2-1.6-1.8L16 9.2H3V6.8h13l-2.5-2.2 1.6-1.8ZM8.9 10.8 3 16l5.9 5.2 1.6-1.8L8 17.2h13v-2.4H8l2.5-2.2-1.6-1.8Z',
    todo: 'M9 4a3 3 0 0 1 6 0h2.5A2.5 2.5 0 0 1 20 6.5v13a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 19.5v-13A2.5 2.5 0 0 1 6.5 4H9Zm3-1.5a1.5 1.5 0 0 0 0 3 1.5 1.5 0 0 0 0-3ZM8 9.5a.8.8 0 0 0 0 1.6h8a.8.8 0 0 0 0-1.6H8Zm0 3.6a.8.8 0 0 0 0 1.6h8a.8.8 0 0 0 0-1.6H8Zm0 3.6a.8.8 0 0 0 0 1.6h5a.8.8 0 0 0 0-1.6H8Z',
    chat: 'M12 3.5c5.8 0 10.5 3.5 10.5 8s-4.7 8-10.5 8c-1.5 0-2.9-.2-4.2-.7l-4.1 2c-.5.2-.9-.2-.7-.7l1.4-3.1C2.5 15.6 1.5 13.6 1.5 11.5c0-4.5 4.7-8 10.5-8Zm-4.6 6.6a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm4.6 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Zm4.6 0a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Z',
    tag: 'M19.5 3h-7a2 2 0 0 0-1.4.6l-8 8a2 2 0 0 0 0 2.8l6.5 6.5a2 2 0 0 0 2.8 0l8-8a2 2 0 0 0 .6-1.4v-7A1.5 1.5 0 0 0 19.5 3Zm-3.4 3.3a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z'
  };
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function icon(key, filled = false) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS(ns,'path');
    const filledPath = filled ? filledPaths[key] : null;
    path.setAttribute('d', filledPath || paths[key]);
    if (filledPath) {
      path.setAttribute('fill', 'currentColor');
      path.setAttribute('fill-rule', 'evenodd');
      path.setAttribute('stroke', 'none');
    }
    svg.append(path);
    return svg;
  }
  function recordFor(pid) {
    if (!pid) return null;
    const canonical = roster.find(row => row.id === pid);
    if (canonical) return {...canonical, scene:params.get('scene') || canonical.scene};
    if (!/^(pa|op)-\d+$/.test(pid)) return null;
    try {
      const record = JSON.parse(sessionStorage.getItem('doctor-hub.patient.' + pid));
      if (!record || record.id !== pid || !record.name || !record.detailHref) return null;
      const url = new URL(record.detailHref, location.href);
      const platform = new URL('卓睦鸟患管平台-交互原型.html',location.href);
      const route = pid.startsWith('pa-') ? 'patient-archive-detail' : 'ops-patients';
      const detail = '#' + route + '?id=' + pid;
      if (url.origin !== platform.origin || url.pathname !== platform.pathname ||
          (url.hash !== detail && url.hash !== detail + '&hubProfile=1')) return null;
      platform.searchParams.set('pid',pid);
      platform.searchParams.set('from','doctor-hub');
      platform.hash = detail + '&hubProfile=1';
      return {...record, detailHref:platform.href};
    } catch { return null; }
  }
  const requestedIds = params.getAll('pid');
  const patient = scoped && requestedIds.every(id => id === requestedIds[0]) ? recordFor(requestedIds[0]) : null;
  if (embedded) document.body.classList.add('embedded');
  const assistantPage = document.body.dataset.page === 'assistant';
  const pickerPage = document.body.dataset.page === 'patients';
  const assistantOrigin = assistantPage || (pickerPage && params.get('hubView') === 'assistant');
  const swipeBack = window.MobileSwipeBack;
  function postToHost(message) {
    window.parent.postMessage(message, location.protocol === 'file:' ? '*' : location.origin);
  }
  const available = patient?.detailHref
    ? kb.entries.filter(entry => ['profile','todos','personal-tags','medication'].includes(entry.id))
    : kb.entries;
  const groups = [...new Set(available.map(entry => entry.group))];
  const destinations = {
    medication:'medication-doctor.html',
    profile:'patient-profile.html', summary:'ai-summary.html',
    handoff:'卓睦鸟患管平台-交互原型.html', todos:'my-todos.html', 'quick-replies':'quick-replies.html', 'personal-tags':'personal-tags.html'
  };
  const patientFeatures = new Set(['profile', 'summary', 'handoff', 'quick-replies']);
  function usesPatient(entry, patientTodos) {
    return patientFeatures.has(entry.id) || (entry.id === 'todos' && patientTodos);
  }

  function pickPatient(entry, preferred) {
    const preferredId = preferred?.id || '';
    if (embedded) {
      postToHost({type:'doctor-hub-pick', feature:entry.id, preferred:preferredId});
      return;
    }
    const url = new URL('doctor-hub-patients.html', location.href);
    url.searchParams.set('from', 'doctor-hub');
    url.searchParams.set('feature', entry.id);
    if (assistantPage) url.searchParams.set('hubView', 'assistant');
    if (preferredId) url.searchParams.set('preferred', preferredId);
    for (const key of ['doctorId', 'projectId']) {
      if (params.has(key)) url.searchParams.set(key, params.get(key));
    }
    location.assign(window.DoctorHubNavigation.prepare(url));
  }

  function showPatientPicker() {
    const back = $('back-patients');
    if (embedded) {
      if (location.hash === '#host-app-nav') $('patients-heading').hidden = true;
      back.addEventListener('click', event => {
        event.preventDefault();
        postToHost({type:'doctor-hub-back'});
      });
    }
    swipeBack?.install({back() { back.click(); return true; }});

    const entry = available.find(item => item.id === params.get('feature'));
    if (scoped || !entry || !usesPatient(entry, true)) {
      $('pick-panel').hidden = true;
      $('patient-picker-unavailable').hidden = false;
      return;
    }
    $('patient-picker-feature').append(icon(entry.icon), el('span', '', entry.name));
    const needsPrivateChat = embedded && ['handoff', 'quick-replies'].includes(entry.id);
    const choices = roster.filter(row => !needsPrivateChat || !row.groupOnly);
    const preferred = choices.findIndex(row => row.id === params.get('preferred'));
    if (preferred > 0) choices.unshift(...choices.splice(preferred, 1));

    const search = $('patient-search');
    const clear = $('clear-patient-search');
    const results = $('patients');
    const empty = $('patient-search-empty');
    function render() {
      const query = search.value.trim();
      const matches = choices.filter(row => window.TodoSearch.matches({patient:row.name, title:row.scene}, query));
      clear.hidden = !search.value;
      empty.hidden = matches.length !== 0;
      results.hidden = matches.length === 0;
      results.replaceChildren(...matches.map(row => {
        const item = el('li');
        const button = el('button', 'patient-choice');
        button.type = 'button';
        const avatar = el('span', 'patient-avatar', row.name[0]);
        avatar.setAttribute('aria-hidden', 'true');
        avatar.dataset.tone = String(roster.indexOf(row));
        const copy = el('span', 'patient-choice-copy');
        copy.append(el('strong', '', row.name));
        if (row.scene) copy.append(el('small', '', row.scene));
        button.append(avatar, copy, icon('chevron'));
        button.onclick = () => openFeature(entry, row);
        item.append(button);
        return item;
      }));
    }
    search.addEventListener('input', event => { if (!event.isComposing) render(); });
    search.addEventListener('compositionend', render);
    clear.addEventListener('click', () => {
      search.value = '';
      render();
      search.focus();
    });
    render();
  }
  function openFeature(entry, selected) {
    if (!available.includes(entry)) return;
    if (!usesPatient(entry, true)) selected = null;
    if (!selected && usesPatient(entry, false)) {
      pickPatient(entry);
      return;
    }
    if (embedded) {
      postToHost({type:'doctor-hub-open', feature:entry.id, pid:selected?.id || ''});
      return;
    }
    if (entry.id === 'profile' && selected?.detailHref) {
      const detail = new URL(selected.detailHref);
      if (assistantPage) detail.searchParams.set('hubView', 'assistant');
      location.assign(window.DoctorHubNavigation.prepare(detail));
      return;
    }
    const url = new URL(destinations[entry.id],location.href);
    url.searchParams.set('from','doctor-hub');
    if (assistantOrigin) url.searchParams.set('hubView', 'assistant');
    if (selected) {
      url.searchParams.set('pid',selected.id);
      // Destinations use pid as the identity. Names are presentation metadata only.
      url.searchParams.set('patient',selected.name);
      if (selected.scene) url.searchParams.set('scene',selected.scene);
    }
    for (const key of ['projectId','doctorId']) {
      const value = params.get(key) || selected?.[key];
      if (value) url.searchParams.set(key,value);
    }
    if (entry.id === 'handoff') {
      url.searchParams.set('standalone','patient-handoff');
      url.hash = 'aggregate-chat';
    }
    const navigation = window.DoctorHubNavigation;
    if (pickerPage) location.replace(navigation.prepare(url, navigation.pickerReturn));
    else location.assign(navigation.prepare(url));
  }
  if (pickerPage) {
    showPatientPicker();
    return;
  }

  const pageLink = $(assistantPage ? 'back-directory' : 'open-assistant');
  if (assistantPage && embedded && location.hash === '#host-app-nav') {
    document.body.classList.add('host-app-nav');
    pageLink.hidden = true;
  }
  let openingAssistant = false;
  pageLink.addEventListener('click', async event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (openingAssistant) return;
    if (!assistantPage && window.matchMedia('(prefers-reduced-motion: no-preference)').matches &&
        typeof pageLink.animate === 'function') {
      openingAssistant = true;
      const directory = document.querySelector('.directory');
      directory.classList.add('opening-assistant');
      const animations = Array.from(directory.querySelectorAll('.directory-surface > *, .directory-results > *'),
        panel => panel.animate(
          [{ transform: 'translateY(0)', opacity: 1 }, { transform: 'translateY(68px)', opacity: 0 }],
          { duration: 210, easing: 'cubic-bezier(.4, 0, .75, 1)', fill: 'forwards' }
        ));
      let timeout;
      await Promise.race([
        Promise.allSettled(animations.map(animation => animation.finished)),
        new Promise(resolve => { timeout = window.setTimeout(resolve, 280); })
      ]);
      window.clearTimeout(timeout);
    }
    if (embedded) {
      window.parent.postMessage({
        type: 'doctor-hub-view',
        view: assistantPage ? 'directory' : 'assistant'
      }, location.protocol === 'file:' ? '*' : location.origin);
    } else {
      location.replace(pageLink.href);
    }
  });
  if (scoped && !patient) {
    const main = $('hub');
    main.querySelector('.assistant, .directory').remove();
    pageLink.remove();
    main.append(el('p','empty','未找到当前患者，请从患者列表或会话重新进入。'));
    return;
  }
  const destination = new URL(pageLink.dataset.href, location.href);
  destination.search = location.search;
  pageLink.href = destination.href;
  if (swipeBack && (assistantPage || embedded)) {
    swipeBack.install({ back() {
      if (assistantPage) pageLink.click();
      else window.parent.postMessage({type:'doctor-hub-back'}, location.protocol === 'file:' ? '*' : location.origin);
      return true;
    } });
  }
  function action(entry, compact, preferred = null, patientTodos = false, label = '') {
    const button = el('button', compact ? 'result-link' : 'feature');
    const needsPatient = !patient && usesPatient(entry, patientTodos);
    button.type = 'button';
    button.dataset.feature = entry.id;
    const glyph = icon(entry.icon, !compact);
    if (compact) {
      const mark = el('span', 'result-icon');
      mark.append(glyph);
      button.append(mark, el('span', 'result-name', label || (needsPatient ? '选择患者 · ' + entry.name : entry.name)), icon('chevron'));
    } else {
      const mark = el('span','ico');
      mark.append(glyph);
      const copy = el('span','feature-copy');
      copy.append(el('strong','',entry.name),el('small','',entry.caption));
      const arrow = el('span','chevron','›');
      arrow.setAttribute('aria-hidden','true');
      button.append(mark,copy,arrow);
    }
    button.onclick = () => needsPatient ? pickPatient(entry, preferred) : openFeature(entry, patient);
    return button;
  }
  if (!assistantPage) {
    const search = $('feature-search');
    function featureGroup(group, entries, index) {
      const section = el('section', 'directory-group');
      const heading = el('h2', '', group);
      heading.id = 'directory-group-' + index;
      section.dataset.featureGroup = group;
      section.setAttribute('aria-labelledby', heading.id);
      const header = el('header', 'directory-group-header');
      header.append(heading);
      if (group === '患者服务') {
        const scope = el('p', 'directory-patient');
        scope.id = 'directory-patient';
        const label = el('span', 'directory-patient-copy');
        label.append('当前关联患者：');
        label.append(patient ? el('strong', '', patient.name) : '暂未选择');
        if (patient?.scene) label.append(el('span', 'directory-patient-scene', '（' + patient.scene + '）'));
        scope.append(icon('person'), label);
        header.append(scope);
      }
      const tiles = el('div', 'features');
      tiles.append(...entries.map(entry => action(entry, false)));
      section.append(header, tiles);
      return section;
    }

    function showFeatures() {
      const query = search.value.trim().toLowerCase().replace(/\s+/g, '');
      const matches = available.filter(entry =>
        [entry.name, entry.caption, entry.description, entry.group, ...entry.terms].some(value =>
          value.toLowerCase().replace(/\s+/g, '').includes(query)));
      const sections = [];
      for (const [index, group] of groups.entries()) {
        const entries = matches.filter(entry => entry.group === group);
        if (entries.length) sections.push(featureGroup(group, entries, index));
      }
      $('groups').replaceChildren(...sections);
      $('directory-empty').hidden = matches.length > 0;
    }
    search.addEventListener('input', showFeatures);
    showFeatures();
    return;
  }
  const field = $('question');
  const log = $('conversation');
  const welcome = $('intro');
  const todayMessages = $('today-messages');
  const historyMessages = $('history-messages');
  const historyLoading = $('history-loading');
  const historyEnd = $('history-end');
  const historyToast = $('history-toast');
  const scope = ['host', 'sidebarEnv', 'projectId', 'doctorId'].map(key => params.get(key) || '');
  const scopeKey = JSON.stringify(scope);
  const previousConversationPrefix = 'doctor-hub.chat.v2.';
  const conversationKey = 'doctor-hub.chat.v3.' + scopeKey;
  const timeZone = 'Asia/Shanghai';
  const dayFormat = new Intl.DateTimeFormat('en-GB', {timeZone, year:'numeric', month:'2-digit', day:'2-digit'});
  const clockFormat = new Intl.DateTimeFormat('zh-CN', {timeZone, hour:'2-digit', minute:'2-digit', hourCycle:'h23'});
  const weekdayFormat = new Intl.DateTimeFormat('zh-CN', {timeZone, weekday:'long'});
  const dayLength = 86400000;
  let store;
  try {
    store = localStorage;
    store.getItem(conversationKey);
  } catch {
    try { store = sessionStorage; } catch { store = undefined; }
  }
  let sessions = {};
  let memoryOnly = false;
  let activeDay, oldestDay, currentTurn, loadingHistory, toastTimer;

  function dayOf(time) {
    const [day, month, year] = dayFormat.formatToParts(time)
      .filter(part => part.type !== 'literal').map(part => part.value);
    return `${year}-${month}-${day}`;
  }

  function timestampLabel(timestamp) {
    const day = dayOf(timestamp);
    const clock = clockFormat.format(timestamp);
    if (day === activeDay) return clock;
    const [year, month, date] = day.split('-').map(Number);
    const dateLabel = `${month}月${date}日 ${clock}`;
    if (year !== Number(activeDay.slice(0, 4))) return `${year}年${dateLabel}`;
    const daysAgo = (Date.parse(activeDay) - Date.parse(day)) / dayLength;
    if (daysAgo === 1) return `昨天 ${clock}`;
    if (daysAgo >= 2 && daysAgo < 7) return `${weekdayFormat.format(timestamp)} ${clock}`;
    return dateLabel;
  }

  function parseSessions(raw) {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid chat history');
    return data;
  }

  function importPatientSessions() {
    const days = {};
    for (let index = 0; index < store.length; index++) {
      const key = store.key(index);
      if (!key?.startsWith(previousConversationPrefix)) continue;
      try {
        const previousScope = JSON.parse(key.slice(previousConversationPrefix.length));
        if (!Array.isArray(previousScope) || previousScope.length !== scope.length + 2 ||
            JSON.stringify(previousScope.slice(0, scope.length)) !== scopeKey) continue;
        for (const [day, records] of Object.entries(parseSessions(store.getItem(key)))) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Array.isArray(records)) continue;
          const turns = records.filter(record => typeof record?.text === 'string' && record.text.length <= field.maxLength)
            .map(({text, sentAt, repliedAt, answer}) => {
              // Keep recognized intents so old follow-ups still refer to the original feature.
              // Rebuild the answer without the previous patient's identity or response copy.
              const matches = Array.isArray(answer?.features)
                ? answer.features.map(id => kb.entries.find(entry => entry.id === id)).filter(Boolean)
                : [];
              return {text, sentAt, repliedAt, answer:matches.length ? matchedAnswer(matches, answer.patientTodos === true) : undefined};
            });
          if (turns.length) days[day] = (days[day] || []).concat(turns);
        }
      } catch { /* A corrupt older session does not prevent importing other conversations. */ }
    }
    for (const records of Object.values(days)) records.sort((a, b) => (a.sentAt || 0) - (b.sentAt || 0));
    if (Object.keys(days).length) {
      try { store.setItem(conversationKey, JSON.stringify(days)); } catch { memoryOnly = true; }
    }
    return days;
  }

  function readSessions() {
    if (!store || memoryOnly) return sessions;
    const raw = store.getItem(conversationKey);
    return raw ? parseSessions(raw) : importPatientSessions();
  }

  function saveSessions() {
    try {
      store?.setItem(conversationKey, JSON.stringify(sessions));
      memoryOnly = false;
    } catch { memoryOnly = true; }
  }

  function renderDay(records) {
    const context = {matches:[], patientTodos:false, lastTime:null};
    const nodes = (Array.isArray(records) ? records : [])
      .filter(record => typeof record?.text === 'string' && record.text.length <= field.maxLength)
      .map(record => renderTurn(record, context));
    return {context, nodes};
  }

  function appendMessage(turn, message, timestamp, context) {
    if (Number.isFinite(timestamp) && Math.abs(timestamp) <= 8640000000000000) {
      const previous = context.lastTime;
      if (previous === null || dayOf(previous) !== dayOf(timestamp) || timestamp - previous > 300000) {
        const time = el('time', 'message-time', timestampLabel(timestamp));
        time.dateTime = new Date(timestamp).toISOString();
        turn.append(time);
      }
      context.lastTime = timestamp;
    }
    turn.append(message);
  }
  function featureOverview() {
    const overview = el('div','answer-overview');
    for (const group of groups) {
      const list = el('ul');
      for (const entry of available.filter(item => item.group === group)) {
        const item = el('li');
        item.append(el('strong','',entry.name), ' · ' + entry.description);
        list.append(item);
      }
      overview.append(el('h3','',group), list);
    }
    return overview;
  }

  const patientEntryGuidance = '请从要查看的患者会话进入。';

  function matchedAnswer(matches, patientTodos) {
    const copy = matches.length === 1 ? matches[0].answer : '这件事可以从以下功能办理，请选择要打开的入口。';
    return {copy, features:matches.map(entry => entry.id), patientTodos};
  }

  function answerQuestion(text, context) {
    const followup = /^(怎么用|怎么操作|在哪里|在哪|怎么进入|打开它|如何使用)[？?。！!]*$/.test(text);
    let patientTodos = /(?:这位|当前|该|这个)患者|患者的(?:待办|随访)/.test(text);
    const guide = kb.findGuide?.(text);
    if (guide) {
      const parsed = kb.parseStructuredAnswer?.(guide.output, available);
      if (parsed) {
        const features = parsed.items.filter(item => item.feature).map(item => item.feature);
        return {copy:parsed.intro || '可以从以下入口查看：', guideItems:parsed.items, tip:parsed.tip, features, patientTodos};
      }
      return {copy:guide.output, features:[], patientTodos};
    }
    let matches = kb.find(text,available);
    if (!matches.length && followup) {
      matches = context.matches;
      patientTodos = context.patientTodos;
    }
    if (matches.length) return matchedAnswer(matches, patientTodos);
    if (available.length && kb.asksForOverview(text)) {
      const parsed = kb.parseStructuredAnswer?.(kb.overviewOutput(available), available);
      if (parsed) {
        const features = parsed.items.filter(item => item.feature).map(item => item.feature);
        return {copy:parsed.intro, guideItems:parsed.items, tip:parsed.tip, features, patientTodos};
      }
      return {copy:'目前可以使用这些功能。', features:[], overview:true, showDirectory:true};
    }
    return {copy:'还没找到对应的功能。你可以换个说法，或到功能目录查找。', features:[], showDirectory:true};
  }

  function replyCopy(answer, matches, patientTodos) {
    if (Array.isArray(answer.guideItems) && answer.guideItems.length) return answer.copy;
    if (answer.features.length && !matches.length) return '当前入口暂不支持该功能。';
    if (patient) return answer.copy;
    const patientMatches = matches.filter(entry => usesPatient(entry, patientTodos));
    if (!patientMatches.length) return answer.copy;
    const names = patientMatches.map(entry => entry.name).join('、');
    const hasOtherEntries = matches.length !== patientMatches.length;
    return `请先选择患者，再打开${names}。` + (hasOtherEntries ? '其他功能可直接打开。' : '');
  }

  function renderTurn({text, sentAt, repliedAt, answer: savedAnswer}, context) {
    let answer = Array.isArray(savedAnswer?.features) ? savedAnswer : answerQuestion(text, context);
    // Upgrade answers stored before guide answers existed, so历史记录里同一条问题也能看到新卡片
    if (answer === savedAnswer && !Array.isArray(savedAnswer.guideItems)) {
      const recomputed = answerQuestion(text, context);
      if (Array.isArray(recomputed.guideItems) && recomputed.guideItems.length) answer = recomputed;
    }
    const named = roster.filter(row => text.includes(row.name));
    const conflicting = patient && named.some(row => row.id !== patient.id);
    const preferred = named.length === 1 ? named[0] : null;
    const matches = conflicting ? [] : answer.features.map(id => available.find(entry => entry.id === id)).filter(Boolean);
    const patientTodos = !!preferred || answer.patientTodos === true;
    const turn = el('div','turn');
    const reply = el('article','answer');
    reply.setAttribute('aria-label', 'AI 助手回复');
    const mark = el('span', 'answer-mark', '✦');
    mark.setAttribute('aria-hidden', 'true');
    const body = el('div', 'answer-body');
    body.append(el('p', 'answer-copy', conflicting ? patientEntryGuidance : replyCopy(answer, matches, patientTodos)));
    reply.append(mark, body);
    const actions = el('div', 'answer-actions');
    if (!conflicting && Array.isArray(answer.guideItems) && answer.guideItems.length) {
      const guideList = el('div', 'answer-guide');
      for (const item of answer.guideItems) {
        const entry = available.find(candidate => candidate.id === item.feature);
        const card = el('section', 'answer-guide-item');
        const copy = el('p', 'answer-guide-copy');
        copy.append(el('strong', '', item.name || item.title || entry?.name || ''), '：' + item.description);
        card.append(copy);
        if (entry) card.append(action(entry, true, preferred, patientTodos, entry.name));
        guideList.append(card);
      }
      if (guideList.childElementCount) body.append(guideList);
    } else {
      for (const entry of matches) actions.append(action(entry,true,preferred,patientTodos));
    }
    if (answer.tip) body.append(el('p', 'answer-tip', answer.tip));
    if (!conflicting && answer.overview) body.append(featureOverview());
    if (!conflicting && answer.showDirectory) {
      const jump = el('a','jump','查看全部功能');
      jump.href = pageLink.href;
      jump.onclick = event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        pageLink.click();
      };
      jump.append(icon('chevron'));
      actions.append(jump);
    }
    if (actions.childElementCount) body.append(actions);
    context.matches = matches;
    context.patientTodos = patientTodos;
    appendMessage(turn, el('p','question',text), sentAt, context);
    appendMessage(turn, reply, repliedAt, context);
    return turn;
  }

  function showToday(day) {
    activeDay = oldestDay = day;
    loadingHistory = false;
    historyLoading.hidden = historyEnd.hidden = historyToast.hidden = true;
    historyMessages.replaceChildren();
    log.classList.remove('has-history');
    const {context, nodes} = renderDay(sessions[day]);
    currentTurn = context;
    todayMessages.replaceChildren(welcome, ...nodes);
    welcome.classList.toggle('in-history', nodes.length > 0);
    log.scrollTop = log.scrollHeight;
  }

  function refreshDay() {
    const day = dayOf(Date.now());
    const previousCount = sessions[day]?.length;
    try { sessions = readSessions(); } catch {}
    if (activeDay !== day || sessions[day]?.length !== previousCount) showToday(day);
  }

  function previousDay() {
    return Object.keys(sessions).sort().reverse().find(day =>
      /^\d{4}-\d{2}-\d{2}$/.test(day) && day < oldestDay && Array.isArray(sessions[day]) && sessions[day].length);
  }

  async function loadHistory() {
    refreshDay();
    if (loadingHistory || !previousDay()) return;
    const requestedDay = activeDay;
    loadingHistory = true;
    window.clearTimeout(toastTimer);
    historyToast.hidden = true;
    historyLoading.hidden = false;
    try {
      // Simulate the wait for a page of history in the local prototype.
      await new Promise(resolve => window.setTimeout(resolve, 240));
      if (requestedDay !== activeDay) return;
      if (!navigator.onLine) throw new Error('Offline');
      sessions = readSessions();
      const day = previousDay();
      if (!day) return;
      const anchor = historyMessages.firstElementChild || welcome;
      const top = anchor.getBoundingClientRect().top;
      const {nodes} = renderDay(sessions[day]);
      historyMessages.prepend(...nodes);
      oldestDay = day;
      log.classList.add('has-history');
      historyEnd.hidden = Boolean(previousDay());
      log.scrollTop += anchor.getBoundingClientRect().top - top;
    } catch {
      historyToast.textContent = '网络异常，请稍后重试';
      historyToast.hidden = false;
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => { historyToast.hidden = true; }, 2600);
    } finally {
      if (requestedDay === activeDay) {
        loadingHistory = false;
        historyLoading.hidden = true;
      }
    }
  }

  const initialDay = dayOf(Date.now());
  try {
    sessions = readSessions();
    if (Object.keys(sessions).length === 0) {
      const legacy = JSON.parse(sessionStorage.getItem('doctor-hub.chat.' + location.search)) ?? history.state?.doctorHubTurns;
      if (Array.isArray(legacy)) {
        // Earlier versions kept the questions but did not record their timestamps.
        const records = legacy.filter(text => typeof text === 'string' && text.length <= field.maxLength).map(text => ({text}));
        if (records.length) {
          sessions[initialDay] = records;
          saveSessions();
        }
      }
    }
  } catch {}
  showToday(initialDay);
  window.addEventListener('pageshow', refreshDay);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshDay(); });

  let historyIntentUntil = 0;
  function loadAtTop() {
    if (log.scrollTop > 1 || performance.now() >= historyIntentUntil) return;
    historyIntentUntil = 0;
    loadHistory();
  }
  log.addEventListener('wheel', event => {
    historyIntentUntil = !event.ctrlKey && -event.deltaY > Math.abs(event.deltaX) ? performance.now() + 200 : 0;
    loadAtTop();
  }, {passive:true});
  log.addEventListener('scroll', loadAtTop, {passive:true});
  log.addEventListener('keydown', event => {
    if (event.target === log && log.scrollTop <= 1 && ['PageUp', 'ArrowUp'].includes(event.key)) loadHistory();
  });
  let pullStart;
  log.addEventListener('touchstart', event => {
    pullStart = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  function checkPull(touch) {
    if (!pullStart || touch?.identifier !== pullStart.identifier) return;
    const distance = touch.clientY - pullStart.clientY;
    if (distance < 36 || distance <= Math.abs(touch.clientX - pullStart.clientX) * 1.4) return;
    pullStart = null;
    historyIntentUntil = performance.now() + 350;
    loadAtTop();
  }
  log.addEventListener('touchmove', event => {
    if (event.touches.length === 1) checkPull(event.touches[0]);
    else pullStart = null;
  }, {passive:true});
  log.addEventListener('touchend', event => {
    if (!event.touches.length) checkPull(event.changedTouches[0]);
    pullStart = null;
  }, {passive:true});
  log.addEventListener('touchcancel', () => { pullStart = null; });

  function ask(raw) {
    const text = raw.trim();
    if (!text) return;
    const sentAt = Date.now();
    const day = dayOf(sentAt);
    historyIntentUntil = 0;
    refreshDay();
    const record = {text, sentAt, repliedAt: sentAt, answer:answerQuestion(text, currentTurn)};
    const turn = renderTurn(record, currentTurn);
    welcome.classList.add('in-history');
    todayMessages.append(turn);
    log.scrollTop = log.scrollHeight;
    const records = sessions[day];
    sessions[day] = Array.isArray(records) ? [...records, record] : [record];
    saveSessions();
    field.value = '';
    $('send').disabled = true;
    field.focus();
  }
  const examples = [
    ['todos', 'checklist', '我有哪些随访待办？'],
    ['profile', 'folder', '上次上传的病历在哪里？'],
    ['handoff', 'handoff', '现在是谁在接待这位患者？']
  ];
  for (const [feature, glyph, question] of examples) {
    if (!available.some(entry => entry.id === feature)) continue;
    const button = el('button', 'assistant-example');
    button.type = 'button';
    button.dataset.example = feature;
    const mark = el('span', 'assistant-example-icon');
    mark.append(icon(glyph));
    button.append(mark, el('span', '', question), icon('chevron'));
    button.addEventListener('click', () => ask(question));
    $('assistant-examples').append(button);
  }

  field.addEventListener('input',() => { $('send').disabled = !field.value.trim(); });
  field.addEventListener('keydown',event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      ask(field.value);
    }
  });
  $('ask').addEventListener('submit',event => { event.preventDefault(); ask(field.value); });
})();
