(function () {
  'use strict';
  const params = new URLSearchParams(location.search);
  const embedded = params.get('host') === 'wecom-preview' && params.get('embedded') === '1' && window.parent !== window;
  const scoped = params.has('pid');
  const roster = [
    {id:'patient-demo-1', name:'王德华', scene:'慢病随访'},
    {id:'patient-demo-2', name:'孙大伟', scene:'用药提醒'},
    {id:'patient-demo-3', name:'刘德华', scene:''},
    {id:'patient-demo-4', name:'陈建军', scene:'慢病随访'}
  ];
  const $ = id => document.getElementById(id);
  const kb = window.DoctorFunctionKnowledge;
  const paths = {
    folder:'M3 6h6l2 3h10v10H3z', summary:'M6 3h9l3 3v15H6z M9 10h6m-6 4h6m-6 3h4',
    handoff:'M3 7h16m-4-4 4 4-4 4 M21 17H5m4-4-4 4 4 4',
    todo:'M4 4h16v16H4z M7 9l1 1 2-3m2 2h5m-10 6 1 1 2-3m2 2h5',
    chat:'M3 4h18v13H9l-6 4z M7 9h10m-10 4h6', tag:'M3 4h9l9 9-8 8-10-10z M8 8h.01',
    checklist:'M9 5H6a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3 M9 3h6v3H9z M9 13l2 2 4-4',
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
  if (patient) {
    const context = $('patient-context');
    context.hidden = false;
    context.append(el('span', 'context-name', patient.name));
    if (patient.scene) context.append(el('span', 'context-scene', patient.scene));
  }
  const available = patient?.detailHref
    ? kb.entries.filter(entry => ['profile','todos','personal-tags'].includes(entry.id))
    : kb.entries;
  const destinations = {
    profile:'patient-profile.html', summary:'ai-summary.html',
    handoff:'卓睦鸟患管平台-交互原型.html', todos:'my-todos.html', 'quick-replies':'quick-replies.html', 'personal-tags':'personal-tags.html'
  };
  function pickPatient(entry) {
    let picker = $('picker');
    if (!picker) {
      picker = el('dialog');
      picker.id = 'picker';
      picker.setAttribute('aria-labelledby', 'picker-title');
      const heading = el('header');
      const title = el('h2');
      title.id = 'picker-title';
      const close = el('button', '', '×');
      close.setAttribute('aria-label', '关闭');
      close.onclick = () => picker.close();
      heading.append(title, close);
      const choices = el('div');
      choices.id = 'patients';
      picker.append(heading, choices);
      document.body.append(picker);
    }
    $('picker-title').textContent = '选择患者 · ' + entry.name;
    $('patients').replaceChildren(...roster.map(row => {
      const button = el('button', 'patient-choice', row.name);
      button.append(el('span', 'chevron', '›'));
      button.onclick = () => { picker.close(); openFeature(entry, row); };
      return button;
    }));
    picker.showModal();
  }
  function openFeature(entry, selected) {
    if (!available.includes(entry)) return;
    if (!selected && !['todos','personal-tags'].includes(entry.id)) {
      pickPatient(entry);
      return;
    }
    if (embedded) {
      window.parent.postMessage({type:'doctor-hub-open',feature:entry.id,pid:selected?.id || ''},location.protocol === 'file:' ? '*' : location.origin);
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
    if (assistantPage) url.searchParams.set('hubView', 'assistant');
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
    location.assign(window.DoctorHubNavigation.prepare(url));
  }
  function action(entry, compact, selected = patient) {
    const button = el('button', compact ? 'result-link' : 'feature');
    button.type = 'button';
    button.dataset.feature = entry.id;
    const glyph = icon(entry.icon, !compact);
    if (compact) {
      const mark = el('span', 'result-icon');
      mark.append(glyph);
      button.append(mark, el('span', 'result-name', entry.name), icon('chevron'));
    } else {
      const mark = el('span','ico');
      mark.append(glyph);
      const copy = el('span','feature-copy');
      copy.append(el('strong','',entry.name),el('small','',entry.caption));
      const arrow = el('span','chevron','›');
      arrow.setAttribute('aria-hidden','true');
      button.append(mark,copy,arrow);
    }
    button.onclick = () => openFeature(entry,selected);
    return button;
  }
  if (!assistantPage) {
    const groups = [...new Set(available.map(entry => entry.group))];
    const search = $('feature-search');
    let active = '';
    function showFeatures() {
      const query = search.value.trim().toLowerCase().replace(/\s+/g, '');
      const matches = available.filter(entry => (!active || entry.group === active) &&
        [entry.name, entry.caption, entry.description, entry.group, ...entry.terms].some(value =>
          value.toLowerCase().replace(/\s+/g, '').includes(query)));
      $('groups').replaceChildren(...matches.map(entry => action(entry, false)));
      $('directory-empty').hidden = matches.length > 0;
    }
    for (const group of ['', ...groups]) {
      const button = el('button', '', group || '全部功能');
      button.type = 'button';
      button.setAttribute('aria-pressed', String(group === active));
      button.onclick = () => {
        active = group;
        for (const tab of $('categories').children) tab.setAttribute('aria-pressed', String(tab === button));
        showFeatures();
      };
      $('categories').append(button);
    }
    search.addEventListener('input', showFeatures);
    showFeatures();
    return;
  }
  const field = $('question');
  const log = $('conversation');
  const welcome = $('intro');
  const conversationKey = 'doctor-hub.chat.' + location.search;
  let turns = [];
  let lastMatches = [];
  let lastSelected = null;
  function renderTurn(text) {
    const turn = el('div','turn');
    const reply = el('article','answer');
    reply.setAttribute('aria-label', 'AI 助手回复');
    const mark = el('span', 'answer-mark', '✦');
    mark.setAttribute('aria-hidden', 'true');
    const body = el('div', 'answer-body');
    const copy = el('p', 'answer-copy');
    const actions = el('div', 'answer-actions');
    body.append(copy);
    reply.append(mark, body);
    turn.append(el('p','question',text),reply);
    const named = roster.filter(row => text.includes(row.name));
    let selected = patient || (named.length === 1 ? named[0] : null);
    const conflicting = patient && named.some(row => row.name !== patient.name);
    const followup = /^(怎么用|怎么操作|在哪里|在哪|怎么进入|打开它|如何使用)[？?。！!]*$/.test(text);
    let matches = conflicting ? [] : kb.find(text,available);
    if (!matches.length && !conflicting && followup) {
      matches = lastMatches;
      selected = selected || lastSelected;
    }
    if (conflicting) copy.textContent = '当前入口只显示' + patient.name + '的数据。请从目标患者的会话进入。';
    else if (matches.length) {
      copy.textContent = matches.length === 1 ? matches[0].answer : '这件事可以从以下功能办理，请选择要打开的入口。';
      for (const entry of matches) actions.append(action(entry,true,selected));
    } else {
      copy.textContent = '还没找到对应的功能。你可以换个说法，或到功能目录查找。';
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
    lastMatches = matches;
    lastSelected = selected;
    welcome.classList.add('in-history');
    log.append(turn);
    log.scrollTop = log.scrollHeight;
  }
  // Retain turns for this patient when leaving and revisiting the assistant.
  try {
    const saved = JSON.parse(sessionStorage.getItem(conversationKey)) ?? history.state?.doctorHubTurns;
    if (Array.isArray(saved)) {
      turns = saved.filter(text => typeof text === 'string' && text.length <= field.maxLength).slice(-30);
      for (const text of turns) renderTurn(text);
    }
  } catch {}
  function ask(raw) {
    const text = raw.trim();
    if (!text) return;
    renderTurn(text);
    turns = [...turns, text].slice(-30);
    try {
      sessionStorage.setItem(conversationKey, JSON.stringify(turns));
    } catch {}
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

  let edgeStart = null;
  document.addEventListener('touchstart', event => {
    const touch = event.touches[0];
    edgeStart = event.touches.length === 1 && touch.clientX <= 20 &&
      !event.target.closest('input, textarea, dialog') ? touch : null;
  }, { passive: true });
  document.addEventListener('touchcancel', () => { edgeStart = null; }, { passive: true });
  document.addEventListener('touchend', event => {
    const start = edgeStart;
    edgeStart = null;
    if (!start || event.touches.length) return;
    const end = event.changedTouches[0];
    if (!end || end.identifier !== start.identifier) return;
    const dx = end.clientX - start.clientX;
    const dy = Math.abs(end.clientY - start.clientY);
    if (dx >= 64 && dy < 32 && dx >= dy * 1.8) pageLink.click();
  }, { passive: true });

  field.addEventListener('input',() => { $('send').disabled = !field.value.trim(); });
  field.addEventListener('keydown',event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
      event.preventDefault();
      ask(field.value);
    }
  });
  $('ask').addEventListener('submit',event => { event.preventDefault(); ask(field.value); });
})();
