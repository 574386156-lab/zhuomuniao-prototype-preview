(() => {
  'use strict';

  for (const method of ['pushState', 'replaceState']) {
    const native = history[method].bind(history);
    history[method] = (state, title, url) => {
      if (typeof url === 'string' && url.startsWith('#')) url = location.href.split('#')[0] + url;
      return native(state, title, url);
    };
  }

  const originalMedications = pages.medications;

  function frameUrl() {
    const serviceKeys = singleService ? [singleService] : Object.keys(services);
    const list = serviceKeys.map(key => ({id: key, name: services[key].name, joinedAt: services[key].joined}));
    const url = new URL('./medication-patient.html', location.href);
    const query = new URLSearchParams({
      from: 'patient-miniapp',
      embed: 'v2',
      pid: 'patient-demo-1',
      patient: (typeof basicProfile !== 'undefined' && basicProfile?.values?.name) || '',
      services: JSON.stringify(list)
    });
    if (singleService) query.set('service', singleService);
    url.search = query.toString();
    return url.href;
  }

  function enhancedMedications(...args) {
    const original = originalMedications.apply(this, args);
    return {
      ...original,
      body: `<div class="v2-med-page" data-tab="daily">
        <div class="v2-med-tabs" role="tablist" aria-label="用药导航">
          <button type="button" role="tab" data-v2-med-tab="daily" aria-current="page">今日用药</button>
          <button type="button" role="tab" data-v2-med-tab="plan">用药计划</button>
        </div>
        <div class="v2-med-daily-pane">
          <iframe class="v2-med-daily-frame" title="今日用药" src="${esc(frameUrl())}"></iframe>
        </div>
        <div class="v2-med-plan-pane">${v2StockFloorHtml()}${original.body}</div>
      </div>`,
      after() {
        original.after?.();
        const page = document.querySelector('#screen .v2-med-page');
        if (!page) return;
        const screenEl = document.querySelector('#screen');
        const footerEl = document.querySelector('#page-footer');
        const setTab = tab => {
          window.__v2MedTab = tab;
          page.dataset.tab = tab;
          page.querySelectorAll('[data-v2-med-tab]').forEach(btn => {
            if (btn.dataset.v2MedTab === tab) btn.setAttribute('aria-current', 'page');
            else btn.removeAttribute('aria-current');
          });
          if (tab === 'daily') {
            screenEl.classList.add('v2-med-daily');
            footerEl.hidden = true;
          } else {
            screenEl.classList.remove('v2-med-daily');
            footerEl.hidden = false;
          }
          screenEl.scrollTop = 0;
        };
        page.querySelectorAll('[data-v2-med-tab]').forEach(btn => {
          btn.addEventListener('click', () => setTab(btn.dataset.v2MedTab));
        });
        setTab(window.__v2MedTab || 'daily');
        bindV2StockDrag();
        mountV2DailyStockFloor(page.querySelector('.v2-med-daily-frame'));
      }
    };
  }

  pages.medications = enhancedMedications;
  pages.meds = enhancedMedications;

  const v2DosageForms = [
    ['片剂', '片'],
    ['胶囊剂', '粒'],
    ['颗粒剂', '袋'],
    ['丸剂', '颗'],
    ['口服液', '支'],
    ['溶液剂', '毫升'],
    ['注射剂', '支'],
    ['软膏剂', '克'],
    ['滴眼剂', '滴'],
    ['喷雾剂', '揿'],
    ['贴剂', '贴'],
    ['栓剂', '枚']
  ];
  const v2DosageUnit = value => (v2DosageForms.find(([label]) => label === value) || v2DosageForms[0])[1];
  const v2DosageFormFor = name => {
    const rules = [
      ['胶囊', '胶囊剂'],
      ['颗粒', '颗粒剂'],
      ['丸', '丸剂'],
      ['口服液', '口服液'],
      ['溶液', '溶液剂'],
      ['注射', '注射剂'],
      ['软膏', '软膏剂'],
      ['滴眼', '滴眼剂'],
      ['喷雾', '喷雾剂'],
      ['贴', '贴剂'],
      ['栓', '栓剂'],
      ['片', '片剂']
    ];
    return (rules.find(([keyword]) => (name || '').includes(keyword)) || ['', '片剂'])[1];
  };
  const prepareV2Dosage = item => {
    if (!v2DosageForms.some(([label]) => label === item.dosageForm)) {
      item.dosageForm = v2DosageFormFor(item.name);
    }
    if (item.dose == null || item.dose === '') item.dose = '1';
    item.unit = v2DosageUnit(item.dosageForm);
    return item;
  };
  Object.values(medicineLists).flat().forEach(prepareV2Dosage);
  Object.entries(medicineLists).forEach(([key, list]) => list.forEach(item => {
    if (!item.receiptId) { item.receiptId = 'demo-receipt'; item.receiptAt = 0; }
    if (key === 'weight' && item.id === 0) { item.stockDays = 2; item.stockRemaining = 2; }
    if (key === 'lung' && item.id === 2) { item.stockDays = 3; item.stockRemaining = 6; }
  }));
  const originalSaveDrugs = saveDrugs;
  saveDrugs = function (key, items) {
    const receiptId = 'receipt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6);
    const receiptAt = Date.now();
    items.forEach(item => { item.receiptId = receiptId; item.receiptAt = receiptAt; });
    return originalSaveDrugs(key, items);
  };
  activeReminder = function (item) {
    return item.enabled && (!item.end || item.end >= demoDay);
  };

  medicationCard = function (key, item, ended = false) {
    prepareV2Dosage(item);
    const target = `edit-medication/${key}/${item.id}`;
    const [, name, strength] = item.name.match(/^(.*?)\s+(\d+(?:\.\d+)?\s*(?:mg|μg|mcg|g|mL|IU))$/i) || [null, item.name, ''];
    return `<button type="button" class="surface panel medication-card ${ended ? 'med-disabled' : ''}" data-route="${target}">
      <span class="spread medication-card-title">
        <span class="inline wrap medication-card-name">
          <span><strong>${esc(name)}</strong>${strength ? ` <small>${esc(strength)}</small>` : ''}</span>
          ${singleService ? '' : badge(services[key].name, 'medication-service-tag')}
        </span>
        <span class="service-link">修改 ›</span>
      </span>
      <span class="inline wrap medication-card-tags">${badge('每次 ' + item.dose + ' ' + item.unit, 'muted')}${badge(item.frequency, 'muted')}${badge(item.meal, 'muted')}${badge('提醒 ' + item.times.join(' / '), ended ? 'muted' : '')}</span>
      <span class="spread divider-line"><span class="caption">${item.end ? '提醒日期 ' + item.start + ' 至 ' + item.end : '提醒日期 ' + item.start + ' 起 · 长期'}</span>${ended ? badge(item.enabled ? '提醒已结束' : '提醒已停止', 'muted') : ''}</span>
    </button>`;
  };

  function v2StockFloorHtml() {
    const keys = singleService ? [singleService] : Object.keys(services);
    const low = keys.flatMap(key => (medicineLists[key] || []).map(item => ({key, item})))
      .filter(({item}) => activeReminder(item) && !item.stockIgnored &&
        typeof item.stockDays === 'number' && item.stockDays <= 3);
    if (!low.length) return '';
    const cards = low.map(({key, item}) => {
      prepareV2Dosage(item);
      const detail = `replenish/${key}/${item.id}`;
      return `<article class="v2-stock-card">
        <button type="button" class="v2-stock-main" data-route="${esc(detail)}">
          <span class="v2-stock-thumb">${icon('medicine-icon', {className: 'v2-stock-glyph'})}</span>
          <span class="v2-stock-copy"><strong>${esc(item.name)}</strong><small>约剩 ${item.stockDays} 天 · 余量 ${esc(String(item.stockRemaining))} ${esc(item.unit)}</small></span>
        </button>
        <div class="v2-stock-actions">
          <button type="button" class="v2-stock-btn" data-route="${esc(detail)}">续方复购</button>
          <button type="button" class="v2-stock-ignore" data-action="v2-ignore-stock" data-value="${esc(key)}:${item.id}">已处理</button>
        </div>
      </article>`;
    }).join('');
    return `<section class="v2-stock-floor"><header><h3>待办</h3><span>${low.length} 种药即将用完</span></header>
      <div class="v2-stock-track">${cards}</div></section>`;
  }

  function bindV2StockDrag(root = document) {
    const view = root.defaultView || window;
    root.querySelectorAll('.v2-stock-track').forEach(track => {
      if (track.dataset.v2Drag === '1') return;
      track.dataset.v2Drag = '1';
      let drag = null;
      const move = event => {
        if (!drag) return;
        const dx = event.clientX - drag.startX;
        if (Math.abs(dx) > 4) drag.moved = true;
        if (!drag.moved) return;
        event.preventDefault();
        track.classList.add('is-dragging');
        track.scrollLeft = drag.startLeft - dx;
      };
      const end = () => {
        if (!drag) return;
        const moved = drag.moved;
        drag = null;
        track.classList.remove('is-dragging');
        view.removeEventListener('pointermove', move);
        view.removeEventListener('pointerup', end);
        view.removeEventListener('pointercancel', end);
        if (moved) {
          track.dataset.v2JustDragged = '1';
          setTimeout(() => { delete track.dataset.v2JustDragged; }, 0);
        }
      };
      track.addEventListener('pointerdown', event => {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        drag = {startX: event.clientX, startLeft: track.scrollLeft, moved: false};
        track.classList.add('is-dragging');
        view.addEventListener('pointermove', move);
        view.addEventListener('pointerup', end);
        view.addEventListener('pointercancel', end);
      });
      track.addEventListener('click', event => {
        if (!track.dataset.v2JustDragged) return;
        event.preventDefault();
        event.stopPropagation();
      }, true);
    });
  }

  function mountV2DailyStockFloor(iframe) {
    if (!iframe) return;
    const notifyPendingDoseSheet = () => {
      if (!window.__v2PendingDoseSheet) return;
      const pending = window.__v2PendingDoseSheet;
      window.__v2PendingDoseSheet = null;
      const payload = typeof pending === 'string' ? {time: pending, channel: ''} : pending;
      try { iframe.contentWindow?.postMessage({type: 'v2-open-dose-sheet', time: payload.time, channel: payload.channel || ''}, '*'); } catch {}
    };
    const install = () => {
      let doc;
      try { doc = iframe.contentDocument; } catch { return; }
      if (!doc || !doc.body) return;
      if (!doc.getElementById('v2-daily-floor-styles')) {
        const link = doc.createElement('link');
        link.id = 'v2-daily-floor-styles';
        link.rel = 'stylesheet';
        link.href = new URL('./patient-miniapp-v2-patch.css', location.href).href;
        doc.head.appendChild(link);
      }
      const inject = () => {
        const home = doc.querySelector('.mv-home');
        if (!home) return;
        if (home.querySelector('.v2-daily-embedded-floor')) return;
        const floorHtml = v2StockFloorHtml();
        if (!floorHtml) return;
        home.querySelectorAll('.mv-stock-alert').forEach(node => node.remove());
        const wrap = doc.createElement('div');
        wrap.className = 'v2-daily-embedded-floor';
        const pillSvg = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="5.5" transform="rotate(-45 12 12)" fill="#e8f8f3" stroke="#2bb49a" stroke-width="1.6"/><path d="M8.1 8.1 15.9 15.9" transform="rotate(-45 12 12)" stroke="#2bb49a" stroke-width="1.6"/></svg>';
        wrap.innerHTML = floorHtml.replace(/<img[^>]*v2-stock-glyph[^>]*>/g, pillSvg);
        wrap.querySelectorAll('.v2-stock-thumb img').forEach(img => {
          const holder = doc.createElement('span');
          holder.innerHTML = pillSvg;
          img.replaceWith(...holder.childNodes);
        });
        const calendar = home.querySelector('.mv-calendar');
        if (calendar) home.insertBefore(wrap, calendar);
        else home.appendChild(wrap);
        wrap.querySelectorAll('.v2-stock-btn[data-route]').forEach(btn => {
          btn.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            if (btn.dataset.route) go(btn.dataset.route);
          });
        });
        wrap.querySelectorAll('.v2-stock-ignore[data-action="v2-ignore-stock"]').forEach(btn => {
          btn.addEventListener('click', event => {
            event.preventDefault();
            event.stopPropagation();
            const [key, rawId] = String(btn.dataset.value || '').split(':');
            const item = (medicineLists[key] || []).find(row => String(row.id) === String(rawId));
            if (item) item.stockIgnored = true;
            flash('已标记为已处理');
            render(true);
          });
        });
        bindV2StockDrag(doc);
        if (window.__v2PendingFocusTime) {
          const targetSlot = home.querySelector(`.mv-dose[data-time="${window.__v2PendingFocusTime}"]`);
          if (targetSlot) {
            window.__v2PendingFocusTime = null;
            requestAnimationFrame(() => {
              targetSlot.scrollIntoView({block: 'center', behavior: 'smooth'});
              targetSlot.classList.add('is-reminded');
              setTimeout(() => targetSlot.classList.remove('is-reminded'), 2600);
            });
          }
        }
      };
      const run = () => {
        inject();
        const root = doc.getElementById('med-content') || doc.body;
        if (root && !root.dataset.v2FloorObserved) {
          root.dataset.v2FloorObserved = '1';
          const observer = new MutationObserver(() => inject());
          observer.observe(root, {childList: true, subtree: true});
        }
        setTimeout(notifyPendingDoseSheet, 120);
      };
      if (doc.readyState === 'complete') run();
      else iframe.addEventListener('load', run, {once: true});
    };
    if (iframe.dataset.v2FloorBound === '1') return;
    iframe.dataset.v2FloorBound = '1';
    iframe.addEventListener('load', install);
    if (iframe.contentDocument?.readyState === 'complete') install();
  }

  function dosageFormField(item) {
    return `<button type="button" class="field v2-picker-row" data-action="v2-open-dosage">
      <span>剂型</span><div class="v2-picker-value"><span data-v2-dosage-value>${esc(item.dosageForm)}</span><span class="v2-picker-chevron" aria-hidden="true"></span></div>
    </button>
    <select name="dosageForm" hidden>${v2DosageForms.map(([label]) =>
      `<option value="${esc(label)}" ${label === item.dosageForm ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>`;
  }
  function frequencyPickerField(item) {
    return `<button type="button" class="field v2-picker-row" data-action="v2-open-frequency">
      <span>频次</span><div class="v2-picker-value"><span data-v2-frequency-value>${esc(item.frequency)}</span><span class="v2-picker-chevron" aria-hidden="true"></span></div>
    </button>
    <select name="frequency" hidden>${frequencies.map(value =>
      `<option value="${esc(value)}" ${value === item.frequency ? 'selected' : ''}>${esc(value)}</option>`).join('')}</select>`;
  }
  function doseField(item) {
    return `<label class="field v2-dose-field"><span>单次用量</span><div class="v2-dose-control">
      <input name="dose" type="number" inputmode="decimal" min="0.01" step="any" required placeholder="请输入" value="${esc(String(item.dose ?? ''))}">
      <span class="v2-dose-unit" data-v2-dose-unit>${esc(v2DosageUnit(item.dosageForm))}</span>
    </div></label>`;
  }

  function v2AddDays(date, days) {
    const ms = Date.parse(date + 'T12:00:00Z') + days * 86400000;
    return Number.isFinite(ms) ? new Date(ms).toISOString().slice(0, 10) : date;
  }
  function v2MedicinePicker(name, value, label, {min = '', separator = '/', hidden = false} = {}) {
    const placeholder = '年 / 月 / 日';
    return `<span class="medicine-picker medicine-picker--date" data-separator="${separator}" data-placeholder="${placeholder}"${hidden ? ' hidden' : ''}>
      <span class="medicine-picker-value${value ? '' : ' is-placeholder'}" aria-hidden="true">${value ? esc(value.replaceAll('-', separator)) : placeholder}</span>
      <span class="medicine-picker-icon" aria-hidden="true"></span>
      <input aria-label="${esc(label)}" type="date" name="${esc(name)}" value="${esc(value)}" ${min ? `min="${esc(min)}"` : ''} required>
    </span>`;
  }

  const originalEditMedication = pages['edit-medication'];
  const originalEditDrug = submitters['edit-drug'];
  pages['edit-medication'] = (key, id) => {
    const item = medFrom(key, id);
    if (!item) return originalEditMedication(key, id);
    prepareV2Dosage(item);
    const longTerm = item.longTerm === true || !item.end;
    const endValue = item.end || v2AddDays(item.start, 13);
    return {
      title: '修改用药',
      back: medicationListRoute,
      body: `<form class="stack" id="edit-drug" data-submit="edit-drug">
        ${panel(`<div class="spread"><span>所属服务</span>${badge(services[key].name)}</div>`, 'medicine-service')}
        ${panel(`<label class="field"><span>药品</span><input name="name" required maxlength="80" value="${esc(item.name)}"></label>` +
          dosageFormField(item) + doseField(item) + frequencyPickerField(item) +
          `<fieldset class="edit-meal"><legend>餐前 / 餐后</legend><div class="choice-line">${relationOptions.map(value =>
            `<label>${esc(value === '与进餐无关' ? '不限' : value)}<input type="radio" name="meal" value="${value}" ${value === item.meal ? ' checked' : ''}></label>`).join('')}</div></fieldset>`,
          'compact-drug')}
        ${panel(`<label class="switch-label"><span><strong>开启服药提醒</strong><br><small class="caption">关闭提醒不等于停药</small></span>
          <input type="checkbox" name="enabled" role="switch" ${item.enabled ? 'checked' : ''}></label>
          <div class="edit-reminder-heading"><h3>提醒时间</h3></div>
          <div class="reminder-rows" data-times="time">${reminderFields(item.times, 'time')}</div>
          <fieldset class="edit-date-range v2-date-range${longTerm ? ' is-longterm' : ''}">
            <legend>提醒日期</legend>
            <label class="switch-label v2-longterm-row">
              <span><strong>长期提醒</strong><br><small class="caption">开启后不设置结束日期</small></span>
              <input type="checkbox" name="longTerm" role="switch" ${longTerm ? 'checked' : ''}>
            </label>
            <div class="range-fields">
              ${v2MedicinePicker('start', item.start, '开始日期', {separator: '-'})}
              <span data-v2-range-sep ${longTerm ? 'hidden' : ''}>至</span>
              ${v2MedicinePicker('end', endValue, '结束日期', {separator: '-', min: item.start, hidden: longTerm})}
            </div>
            <p class="v2-longterm-note" ${longTerm ? '' : 'hidden'}>长期提醒不设置结束日期，将持续按上方提醒时间服药。</p>
          </fieldset>`, 'medicine-reminder-panel')}
        ${act('删除该条用药', 'confirm-delete-drug', 'btn medicine-delete')}
      </form>`,
      footer: submitButton('保存', 'edit-drug', 'btn'),
      after() {
        const form = document.querySelector('#edit-drug');
        const toggle = form?.elements?.longTerm;
        if (!form || !toggle) return;
        const fieldset = form.querySelector('.v2-date-range');
        const endInput = form.elements.end;
        const endPicker = endInput?.closest('.medicine-picker');
        const sep = form.querySelector('[data-v2-range-sep]');
        const note = form.querySelector('.v2-longterm-note');
        const sync = () => {
          const on = toggle.checked;
          fieldset?.classList.toggle('is-longterm', on);
          if (endPicker) endPicker.hidden = on;
          if (sep) sep.hidden = on;
          if (note) note.hidden = !on;
        };
        toggle.addEventListener('change', () => {
          if (endInput && fieldset) {
            if (toggle.checked) fieldset.dataset.v2LastEnd = endInput.value;
            else if (!endInput.value && fieldset.dataset.v2LastEnd) {
              endInput.value = fieldset.dataset.v2LastEnd;
              const visible = endPicker?.querySelector('.medicine-picker-value');
              if (visible) {
                visible.textContent = endInput.value;
                visible.classList.toggle('is-placeholder', !endInput.value);
              }
            }
          }
          sync();
        });
        sync();
      }
    };
  };
  submitters['edit-drug'] = (data, form) => {
    const [key, id] = route.args;
    const item = medFrom(key, id);
    const name = String(data.get('name') || '').trim();
    if (!item) return originalEditDrug(data, form);
    if (!name) {
      form.elements.name.value = '';
      form.elements.name.reportValidity();
      return;
    }
    const dosageForm = v2DosageForms.some(([label]) => label === data.get('dosageForm'))
      ? data.get('dosageForm')
      : v2DosageFormFor(name);
    const dose = String(data.get('dose') ?? '').trim();
    if (!dose || !Number.isFinite(Number(dose)) || Number(dose) <= 0) {
      if (form.elements.dose) form.elements.dose.reportValidity();
      return;
    }
    const longTerm = Boolean(form.elements.longTerm?.checked);
    const start = String(data.get('start') || item.start);
    const end = longTerm ? '' : String(data.get('end') || '');
    if (!longTerm && (!end || end < start)) {
      if (form.elements.end) {
        if (!end) form.elements.end.value = '';
        form.elements.end.reportValidity();
      }
      return;
    }
    Object.assign(item, {
      name,
      frequency: data.get('frequency'),
      meal: data.get('meal'),
      times: data.getAll('time'),
      enabled: data.has('enabled'),
      start,
      end,
      longTerm,
      dosageForm,
      dose,
      unit: v2DosageUnit(dosageForm)
    });
    go(medicationListRoute, true);
    flash('用药已更新');
  };

  pages['replenish'] = (key, rawId) => {
    const draftEntry = v2PlanDraft?.entries?.find(entry => entry.key === key && String(entry.item.id) === String(rawId));
    const item = (medicineLists[key] || []).find(row => String(row.id) === String(rawId)) || draftEntry?.item;
    if (!item) return pages.medications();
    prepareV2Dosage(item);
    const [, name, strength] = item.name.match(/^(.*?)\s+(\d+(?:\.\d+)?\s*(?:mg|μg|mcg|g|mL|IU))$/i) || [null, item.name, ''];
    const detailRow = (label, value) => `<div class="v2-detail-row"><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`;
    return {
      title: '药品详情',
      back: medicationListRoute,
      body: `<div class="stack v2-drug-detail">
        ${panel(`<div class="v2-drug-hero">
          <span class="v2-drug-thumb">${icon('medicine-icon', {className: 'v2-drug-glyph'})}</span>
          <div class="v2-drug-copy">
            <h2>${esc(item.name)}</h2>
            <div class="v2-drug-badges">${singleService ? '' : badge(services[key].name)}${badge('即将用完', 'warm')}</div>
          </div>
        </div>`, 'v2-drug-hero-panel')}
        ${panel(`<h3 class="v2-detail-heading">用药信息</h3>
          <dl class="v2-detail-list">
            ${detailRow('剂型', item.dosageForm)}
            ${detailRow('单次用量', String(item.dose) + ' ' + item.unit)}
            ${detailRow('用药频次', item.frequency)}
            ${detailRow('服药要求', item.meal)}
            ${detailRow('提醒时间', item.times.join(' / '))}
            ${detailRow('提醒日期', item.end ? item.start + ' 至 ' + item.end : item.start + ' 起 · 长期提醒')}
          </dl>`, 'v2-detail-panel')}
        ${panel(`<div class="v2-stock-detail-head"><h3>余量提醒</h3>${badge('即将用完', 'warm')}</div>
          <div class="v2-stock-detail-stats">
            <div><small>当前余量</small><strong>${esc(String(item.stockRemaining))}<span>${esc(item.unit)}</span></strong></div>
            <div><small>预计可用</small><strong>${item.stockDays}<span>天</span></strong></div>
          </div>
          <p class="v2-stock-detail-note">${esc(strength ? name + ' ' + strength : name)}余量不足，建议及时续方复购，避免用药中断。</p>`,
          'v2-detail-panel v2-stock-detail-panel')}
      </div>`,
      footer: `<button type="button" class="btn" data-action="v2-replenish-confirm" data-value="${esc(key)}:${item.id}">续方复购</button>`
    };
  };
  document.addEventListener('change', event => {
    const select = event.target;
    if (!(select instanceof HTMLSelectElement) || select.name !== 'dosageForm' || !select.form) return;
    const unit = select.form.querySelector('[data-v2-dose-unit]');
    if (unit) unit.textContent = v2DosageUnit(select.value);
  });

  let v2PickerKind = '';
  let v2PickerDraft = '';
  let v2PickerForm = null;
  let v2PickerIndex = null;
  function v2PickerSelect(form, kind) {
    const name = kind === 'dosage' ? 'dosageForm' : kind === 'meal' ? 'meal' : 'frequency';
    return form?.querySelector(v2PickerIndex === null ? `select[name="${name}"]` : `select[name="drug${v2PickerIndex}_${name}"]`);
  }
  function v2PickerValueNode(form, kind) {
    if (v2PickerIndex === null) return form?.querySelector(kind === 'dosage' ? '[data-v2-dosage-value]' : kind === 'meal' ? 'select[name="meal"]' : '[data-v2-frequency-value]');
    const attr = kind === 'dosage' ? 'dosage' : kind === 'meal' ? 'meal' : 'frequency';
    return form?.querySelector(`[data-v2-draft-${attr}-value="${v2PickerIndex}"]`);
  }
  function openV2PickerSheet(kind, scopeForm = null, index = null) {
    const form = scopeForm || document.querySelector('#edit-drug');
    if (!form) return;
    v2PickerKind = kind;
    v2PickerForm = form;
    v2PickerIndex = index;
    if (kind === 'dosage') {
      const select = v2PickerSelect(form, 'dosage');
      v2PickerDraft = select?.value || v2DosageForms[0][0];
      const cards = v2DosageForms.map(([label, unit]) => {
        const selected = label === v2PickerDraft;
        return `<button type="button" class="v2-option-card${selected ? ' is-selected' : ''}" role="radio" aria-checked="${selected}" data-action="v2-pick-option" data-value="${esc(label)}">
          <span class="v2-option-copy"><strong>${esc(label)}</strong><small>单次用量 · ${esc(unit)}</small></span>
          <span class="v2-option-check" aria-hidden="true"></span>
        </button>`;
      }).join('');
      openSheet('选择剂型', `<p class="v2-picker-hint">选择剂型后，单次用量单位会自动更新</p>
        <div class="v2-option-grid" role="radiogroup" aria-label="选择剂型">${cards}</div>
        <button type="button" class="btn v2-picker-confirm" data-action="v2-confirm-picker">确定</button>`,
        'full-sheet v2-picker-sheet');
    } else if (kind === 'frequency') {
      const select = v2PickerSelect(form, 'frequency');
      v2PickerDraft = select?.value || frequencies[0];
      const cards = frequencies.map(frequency => {
        const selected = frequency === v2PickerDraft;
        return `<button type="button" class="v2-option-card${selected ? ' is-selected' : ''}" role="radio" aria-checked="${selected}" data-action="v2-pick-option" data-value="${esc(frequency)}">
          <span class="v2-option-copy"><strong>${esc(frequency)}</strong><small>常用提醒 ${esc(reminderTimes(frequency).join(' / '))}</small></span>
          <span class="v2-option-check" aria-hidden="true"></span>
        </button>`;
      }).join('');
      openSheet('选择频次', `<p class="v2-picker-hint">切换频次后，提醒时间会自动更新</p>
        <div class="v2-option-grid v2-option-grid--single" role="radiogroup" aria-label="选择频次">${cards}</div>
        <button type="button" class="btn v2-picker-confirm" data-action="v2-confirm-picker">确定</button>`,
        'full-sheet v2-picker-sheet');
    } else {
      const select = v2PickerSelect(form, 'meal');
      v2PickerDraft = select?.value || relationOptions[0];
      const cards = relationOptions.map(value => {
        const selected = value === v2PickerDraft;
        const label = value === '与进餐无关' ? '与进餐无关（不限）' : value;
        return `<button type="button" class="v2-option-card${selected ? ' is-selected' : ''}" role="radio" aria-checked="${selected}" data-action="v2-pick-option" data-value="${esc(value)}">
          <span class="v2-option-copy"><strong>${esc(label)}</strong><small>${esc(value === '餐前' ? '饭前服用' : value === '餐后' ? '饭后服用' : '不受进餐时间限制')}</small></span>
          <span class="v2-option-check" aria-hidden="true"></span>
        </button>`;
      }).join('');
      openSheet('选择服用与餐关系', `<p class="v2-picker-hint">请选择该药品与进餐时间的关系</p>
        <div class="v2-option-grid v2-option-grid--single" role="radiogroup" aria-label="选择服用与餐关系">${cards}</div>
        <button type="button" class="btn v2-picker-confirm" data-action="v2-confirm-picker">确定</button>`,
        'full-sheet v2-picker-sheet');
    }
    sheet.querySelector('.v2-option-card.is-selected')?.focus({preventScroll: true});
  }
  actions['v2-open-dosage'] = () => openV2PickerSheet('dosage');
  actions['v2-open-frequency'] = () => openV2PickerSheet('frequency');
  actions['v2-pick-option'] = value => {
    v2PickerDraft = value;
    sheet.querySelectorAll('.v2-option-card').forEach(btn => {
      const selected = btn.dataset.value === value;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-checked', String(selected));
    });
  };
  actions['v2-confirm-picker'] = () => {
    const form = v2PickerForm || document.querySelector('#edit-drug');
    if (!form || !v2PickerDraft) { sheet.close(); return; }
    if (v2PickerKind === 'dosage') {
      const select = v2PickerSelect(form, 'dosage');
      if (select && select.value !== v2PickerDraft) {
        select.value = v2PickerDraft;
        select.dispatchEvent(new Event('change', {bubbles: true}));
      }
      const label = v2PickerValueNode(form, 'dosage');
      if (label) label.textContent = v2PickerDraft;
      const unit = v2PickerIndex === null
        ? form.querySelector('[data-v2-dose-unit]')
        : form.querySelector(`[data-v2-draft-unit="${v2PickerIndex}"]`);
      if (unit) unit.textContent = v2DosageUnit(v2PickerDraft);
    } else {
      const select = v2PickerSelect(form, v2PickerKind);
      if (select && select.value !== v2PickerDraft) {
        select.value = v2PickerDraft;
        select.dispatchEvent(new Event('change', {bubbles: true}));
      }
      const label = v2PickerValueNode(form, v2PickerKind);
      if (label) label.textContent = v2PickerDraft;
    }
    sheet.close();
  };

  actions['v2-ignore-stock'] = value => {
    const [key, rawId] = String(value || '').split(':');
    const item = (medicineLists[key] || []).find(row => String(row.id) === rawId);
    if (!item) return;
    item.stockIgnored = true;
    flash('已标记为已处理');
    render(true);
  };
  actions['v2-replenish-confirm'] = value => {
    const [key, rawId] = String(value || '').split(':');
    const draftEntry = v2PlanDraft?.entries?.find(entry => entry.key === key && String(entry.item.id) === String(rawId));
    const item = (medicineLists[key] || []).find(row => String(row.id) === rawId) || draftEntry?.item;
    if (item) {
      const daily = Math.max(1, Number(item.dose) || 1) * Math.max(1, reminderTimes(item.frequency).length);
      item.stockDays = 14;
      item.stockRemaining = Math.round(((Number(item.stockRemaining) || 0) + 14 * daily) * 10) / 10;
      item.stockIgnored = false;
    }
    go(medicationListRoute, true);
    flash('已完成续方复购');
  };

  const originalRender = render;
  render = function (keepScroll = false) {
    document.querySelector('#screen')?.classList.remove('v2-med-daily');
    const footerEl = document.querySelector('#page-footer');
    if (footerEl) footerEl.hidden = false;
    originalRender(keepScroll);
  };

  let v2PlanDraft = null;

  function selectPlanReceiptEntries(includeConfirmed = false) {
    const keys = singleService ? [singleService] : Object.keys(services);
    const entries = keys.flatMap(key => (medicineLists[key] || []).map(item => ({key, item})))
      .filter(({item}) => includeConfirmed || !item.planConfirmed);
    if (!entries.length) return null;
    const receipts = new Map();
    entries.forEach(entry => {
      const id = entry.item.receiptId || 'demo-receipt';
      const receipt = receipts.get(id) || {id, at: entry.item.receiptAt || 0, entries: []};
      receipt.at = Math.max(receipt.at, entry.item.receiptAt || 0);
      receipt.entries.push(entry);
      receipts.set(id, receipt);
    });
    const receiptList = Array.from(receipts.values()).sort((first, second) => second.at - first.at);
    const latestActive = receiptList.find(receipt =>
      receipt.entries.some(({item}) => item.enabled && activeReminder(item)));
    const latestEnabled = receiptList.find(receipt =>
      receipt.entries.some(({item}) => item.enabled));
    const selectedReceipt = latestActive || latestEnabled || receiptList[0];
    const activeEntries = selectedReceipt.entries.filter(({item}) => item.enabled && activeReminder(item));
    const chosen = activeEntries.length ? activeEntries
      : selectedReceipt.entries.filter(({item}) => item.enabled);
    return {id: selectedReceipt.id, entries: chosen.length ? chosen : selectedReceipt.entries};
  }

  function ensurePlanDraft() {
    if (v2PlanDraft) return v2PlanDraft;
    const selected = selectPlanReceiptEntries(false);
    if (!selected) return null;
    const draftEntries = selected.entries.map(({key, item}) => {
      prepareV2Dosage(item);
      return {key, item: {...item, times: Array.isArray(item.times) ? item.times.slice() : []}};
    });
    selected.entries.forEach(({key, item}) => {
      medicineLists[key] = (medicineLists[key] || []).filter(row => row.id !== item.id);
      syncMedicationCount(key);
    });
    v2PlanDraft = {id: selected.id, entries: draftEntries};
    return v2PlanDraft;
  }

  function planPayloadFromEntries(entries, receiptId) {
    const items = entries.map(({item}) => {
      prepareV2Dosage(item);
      return {
        name: item.name,
        displayName: String(item.name).replace(/\s+\d+(?:\.\d+)?\s*(?:mg|μg|mcg|g|mL|IU)$/i, '').trim() || item.name,
        frequency: item.frequency,
        dose: String(item.dose),
        unit: item.unit,
        meal: item.meal,
        times: item.times.join(' / '),
        slots: Array.isArray(item.times) ? item.times.slice() : [],
        start: item.start,
        end: item.end || ''
      };
    });
    if (!items.length) return null;
    const uniqueSlots = Array.from(new Set(items.flatMap(item => item.slots))).sort();
    return {
      ...items[0],
      receiptId,
      count: items.length,
      items,
      slotCount: uniqueSlots.length,
      slotTimes: uniqueSlots
    };
  }

  function planMessagePayload() {
    const draft = ensurePlanDraft();
    if (!draft || !draft.entries.length) return null;
    return planPayloadFromEntries(draft.entries, draft.id);
  }

  function draftDosageField(item, index) {
    const prefix = `drug${index}_`;
    return `<button type="button" class="field v2-picker-row" data-v2-draft-picker="dosage" data-index="${index}">
      <span>剂型</span><div class="v2-picker-value"><span data-v2-draft-dosage-value="${index}">${esc(item.dosageForm)}</span><span class="v2-picker-chevron" aria-hidden="true"></span></div>
    </button>
    <select name="${prefix}dosageForm" hidden>${v2DosageForms.map(([label]) =>
      `<option value="${esc(label)}" ${label === item.dosageForm ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>`;
  }

  function draftDoseField(item, index) {
    return `<label class="field v2-dose-field"><span>单次用量</span><div class="v2-dose-control">
      <input name="drug${index}_dose" type="number" inputmode="decimal" min="0.01" step="any" required placeholder="请输入" value="${esc(String(item.dose ?? ''))}">
      <span class="v2-dose-unit" data-v2-draft-unit="${index}">${esc(v2DosageUnit(item.dosageForm))}</span>
    </div></label>`;
  }

  function draftFrequencyField(item, index) {
    const prefix = `drug${index}_`;
    return `<button type="button" class="field v2-picker-row" data-v2-draft-picker="frequency" data-index="${index}">
      <span>频次</span><div class="v2-picker-value"><span data-v2-draft-frequency-value="${index}">${esc(item.frequency)}</span><span class="v2-picker-chevron" aria-hidden="true"></span></div>
    </button>
    <select name="${prefix}frequency" hidden>${frequencies.map(value =>
      `<option value="${esc(value)}" ${value === item.frequency ? 'selected' : ''}>${esc(value)}</option>`).join('')}</select>`;
  }

  function draftMealField(item, index) {
    const prefix = `drug${index}_`;
    return `<button type="button" class="field v2-picker-row" data-v2-draft-picker="meal" data-index="${index}">
      <span>服用与餐关系</span><div class="v2-picker-value"><span data-v2-draft-meal-value="${index}">${esc(item.meal)}</span><span class="v2-picker-chevron" aria-hidden="true"></span></div>
    </button>
    <select name="${prefix}meal" hidden>${relationOptions.map(value =>
      `<option value="${esc(value)}" ${value === item.meal ? 'selected' : ''}>${esc(value)}</option>`).join('')}</select>`;
  }

  function syncV2DraftPicker(input) {
    const picker = input.closest('.medicine-picker');
    if (!picker) return;
    const visible = picker.querySelector('.medicine-picker-value');
    if (visible) {
      visible.textContent = input.value ? input.value.replaceAll('-', picker.dataset.separator) : picker.dataset.placeholder;
      visible.classList.toggle('is-placeholder', !input.value);
    }
    if (input.name.endsWith('_start')) {
      const end = input.form?.elements[input.name.replace(/_start$/, '_end')];
      if (end) end.min = input.value;
    }
  }

  function bindV2NewPlanForm() {
    const form = document.querySelector('#new-plan-form');
    if (!form || form.dataset.v2Bound === '1') return;
    form.dataset.v2Bound = '1';
    form.querySelectorAll('[data-v2-draft-picker]').forEach(btn => {
      btn.addEventListener('click', () => openV2PickerSheet(btn.dataset.v2DraftPicker, form, Number(btn.dataset.index)));
    });
    form.querySelectorAll('select[name$="_frequency"]').forEach(select => {
      select.addEventListener('change', () => {
        const prefix = select.name.replace(/frequency$/, '');
        const index = Number(prefix.match(/^drug(\d+)_/)?.[1] || 0);
        const times = reminderTimes(select.value);
        const meal = form.elements[prefix + 'meal']?.value || '餐后';
        const timeRows = form.querySelector(`[data-times="${prefix}time"]`);
        if (timeRows) timeRows.innerHTML = reminderFields(times, prefix + 'time', meal);
        const entry = v2PlanDraft?.entries[index];
        if (entry) { entry.item.frequency = select.value; entry.item.times = times; }
      });
    });
    form.querySelectorAll('select[name$="_meal"]').forEach(select => {
      select.addEventListener('change', () => {
        const card = select.closest('.drug-card');
        card?.querySelectorAll('.reminder-meal').forEach(label => { label.textContent = select.value; });
        const index = Number(select.name.match(/^drug(\d+)_/)?.[1] || 0);
        const entry = v2PlanDraft?.entries[index];
        if (entry) entry.item.meal = select.value;
      });
    });
    form.querySelectorAll('.medicine-picker input').forEach(input => {
      input.addEventListener('change', () => syncV2DraftPicker(input));
    });
  }

  const v2SceneCodeByService = { weight: 'S-TZ', lung: 'S-FA', postpartum: 'S-AK' };
  function v2SceneCodeForService(key, serviceName = '') {
    if (v2SceneCodeByService[key]) return v2SceneCodeByService[key];
    if (serviceName.includes('糖脂')) return 'S-TZ';
    if (serviceName.includes('肺癌')) return 'S-FA';
    if (serviceName.includes('产后') || serviceName.includes('爱康')) return 'S-AK';
    return '';
  }
  pages['new-medication-plan'] = key => {
    if (!v2PlanDraft || !v2PlanDraft.entries.length) return pages.medications();
    const cards = v2PlanDraft.entries.map(({key: itemKey, item}, index) => {
      prepareV2Dosage(item);
      const prefix = `drug${index}_`;
      const sceneCode = v2SceneCodeForService(itemKey, services[itemKey]?.name || '');
      const endValue = item.end || v2AddDays(item.start || demoDay, 13);
      return panel(`<div class="spread"><div class="inline"><h2>药品 ${index + 1}</h2>${sceneCode ? badge('场景码 ' + sceneCode) : (singleService ? '' : badge(services[itemKey]?.name || ''))}</div></div>
        <label class="field"><span>药品名称</span><input name="${prefix}name" required maxlength="80" placeholder="请输入药品名称" value="${esc(item.name)}"></label>
        ${draftDosageField(item, index)}
        ${draftDoseField(item, index)}
        ${draftFrequencyField(item, index)}
        ${draftMealField(item, index)}
        <label class="field">提醒开始日期${medicinePicker(prefix + 'start', item.start, '提醒开始日期')}</label>
        <label class="field">提醒结束日期${medicinePicker(prefix + 'end', endValue, '提醒结束日期', {min: item.start})}</label>
        <section class="medicine-draft-reminders"><h3>提醒时间</h3>
          <div data-times="${prefix}time">${reminderFields(item.times?.length ? item.times : reminderTimes(item.frequency), prefix + 'time', item.meal)}</div>
        </section>`, 'drug-card');
    }).join('');
    return {
      title: '新建用药计划',
      back: medicationListRoute,
      body: `<form class="stack" id="new-plan-form" data-submit="new-plan-form">
        ${cards}
      </form>`,
      footer: submitButton('确认提交用药计划', 'new-plan-form', 'btn'),
      after() { bindV2NewPlanForm(); }
    };
  };

  submitters['new-plan-form'] = (data, form) => {
    if (!v2PlanDraft || !v2PlanDraft.entries.length) {
      go(medicationListRoute, true);
      return;
    }
    const entries = v2PlanDraft.entries;
    const parsed = [];
    for (let index = 0; index < entries.length; index += 1) {
      const prefix = `drug${index}_`;
      const fallback = entries[index].item;
      const name = String(data.get(prefix + 'name') || '').trim();
      if (!name) {
        const input = form.elements[prefix + 'name'];
        if (input) { input.value = ''; input.reportValidity(); }
        flash('请填写药品名称');
        return;
      }
      const dose = String(data.get(prefix + 'dose') || '').trim();
      if (!dose || !Number.isFinite(Number(dose)) || Number(dose) <= 0) {
        form.elements[prefix + 'dose']?.reportValidity();
        return;
      }
      const start = String(data.get(prefix + 'start') || fallback.start || '');
      const end = String(data.get(prefix + 'end') || fallback.end || '');
      if (!start) {
        form.elements[prefix + 'start']?.reportValidity();
        return;
      }
      if (!end || end < start) {
        form.elements[prefix + 'end']?.reportValidity();
        return;
      }
      const doseForm = v2DosageForms.some(([label]) => label === data.get(prefix + 'dosageForm'))
        ? data.get(prefix + 'dosageForm')
        : v2DosageFormFor(name);
      parsed.push({
        key: entries[index].key,
        item: {
          name,
          frequency: data.get(prefix + 'frequency') || frequencies[0],
          meal: data.get(prefix + 'meal') || '餐后',
          times: data.getAll(prefix + 'time'),
          enabled: true,
          start,
          end,
          dosageForm: doseForm,
          dose,
          unit: v2DosageUnit(doseForm)
        }
      });
    }
    const receiptId = v2PlanDraft.id;
    const receiptAt = Date.now();
    parsed.forEach(({key, item}) => {
      if (!medicineLists[key]) return;
      medicineLists[key].push({...item, id: nextMedicine++, receiptId, receiptAt, planConfirmed: true});
      syncMedicationCount(key);
    });
    v2PlanDraft = null;
    window.__v2MedTab = 'plan';
    go(medicationListRoute, true);
    flash('用药计划已提交');
  };

  function bindMiniProgramClose() {
    if (window.__v2MiniCloseBound) return;
    window.__v2MiniCloseBound = true;
    document.addEventListener('click', event => {
      const closeButton = event.target.closest?.('.mini-program span:last-child');
      if (!closeButton) return;
      event.preventDefault();
      event.stopPropagation();
      const target = location.protocol === 'file:' ? '*' : location.origin;
      window.parent.postMessage({type: 'patient-miniapp:v2-close', plan: planMessagePayload()}, target);
    }, true);
  }
  bindMiniProgramClose();
  window.addEventListener('message', event => {
    if (event.data?.type === 'patient-miniapp:v2-open-checkin') {
      window.__v2MedTab = 'daily';
      window.__v2PendingDoseSheet = {
        time: event.data.time || '18:30',
        channel: event.data.channel || 'S-RX'
      };
      if (pages.medications) go(medicationListRoute);
      return;
    }
    if (event.data?.type === 'patient-miniapp:v2-open-replenish') {
      const keys = singleService ? [singleService] : Object.keys(services);
      let targetKey = '';
      let targetItem = null;
      for (const key of keys) {
        const low = (medicineLists[key] || []).find(item => item.enabled && !item.stockIgnored && typeof item.stockDays === 'number' && item.stockDays <= 3);
        if (low) { targetKey = key; targetItem = low; break; }
      }
      if (!targetItem && v2PlanDraft?.entries?.length) {
        const entry = v2PlanDraft.entries.find(({item}) => item.enabled && !item.stockIgnored && typeof item.stockDays === 'number' && item.stockDays <= 3);
        if (entry) { targetKey = entry.key; targetItem = entry.item; }
      }
      if (targetItem) { go(`replenish/${targetKey}/${targetItem.id}`); return; }
      window.__v2MedTab = 'plan';
      if (pages.medications) go(medicationListRoute);
      return;
    }
    if (event.data?.type !== 'patient-miniapp:v2-open-plan') return;
    window.__v2MedTab = 'plan';
    if (v2PlanDraft && v2PlanDraft.entries.length) {
      const key = v2PlanDraft.entries[0].key || singleService || Object.keys(services)[0];
      go('new-medication-plan/' + encodeURIComponent(key));
      return;
    }
    if (pages.medications) go(medicationListRoute);
  });

  if (location.hash === '#medications' || location.hash.startsWith('#meds/')) render(true);
})();
