(() => {
  'use strict';

  const api = window.Medication;
  const photos = window.MedicationCapture;
  const params = new URLSearchParams(location.search);
  const previewScene = api.previewScene;
  const pid = previewScene === 'empty' ? 'patient-medication-preview' :
    (previewScene ? 'patient-demo-1' : params.get('pid') || 'patient-demo-1');
  const content = document.getElementById('med-content');
  const dialog = document.getElementById('med-dialog');
  const frequencyDialog = document.getElementById('med-frequency-dialog');
  const frequencyForm = frequencyDialog.querySelector('form');
  const frequencyOptions = frequencyDialog.querySelector('.frequency-options');
  const confirmFrequency = frequencyForm.querySelector('[type="submit"]');
  const unitDialog = document.getElementById('med-unit-dialog');
  const unitOptions = unitDialog.querySelector('.unit-options');
  const customUnitForm = unitDialog.querySelector('form');
  const customUnitInput = customUnitForm.elements.customUnit;
  const notice = document.getElementById('med-notice');
  const reminder = document.getElementById('dose-notification');
  const tabs = document.querySelector('.med-tabs');
  const medHead = document.querySelector('.med-head');
  const addPlanFooter = document.getElementById('med-add-plan-footer');
  const miniapp = params.get('from') === 'patient-miniapp';
  const embedded = (miniapp || params.get('from') === 'patient-prototype') && window.parent !== window;
  const patientName = params.get('patient') || (pid === 'patient-demo-1' ? '王德华' : '');
  document.getElementById('patient-name').textContent = patientName;

  const selectedService = miniapp ? params.get('service') : '';
  let services = [];
  let defaultService;
  if (miniapp) {
    try {
      const options = JSON.parse(params.get('services') || '[]');
      if (Array.isArray(options)) services = options.filter(option => typeof option?.id === 'string' && typeof option.name === 'string');
    } catch {}
    if (!services.length && selectedService) services = [{id: selectedService, name: params.get('serviceName') || selectedService}];
    services.sort((a, b) => String(a.joinedAt || '').localeCompare(String(b.joinedAt || '')));
    defaultService = services[0]?.id;
    if (selectedService) services = services.filter(service => service.id === selectedService);
  }
  const serviceById = new Map(services.map(service => [service.id, service]));
  const legacyService = params.get('legacyService') || defaultService;
  const serviceOf = record => record?.serviceId || legacyService;
  const inScope = record => !miniapp || serviceById.has(serviceOf(record));

  const back = document.querySelector('.med-back');
  back.hidden = embedded;
  const home = new URL(back.href);
  home.searchParams.set('scene', 'my');
  home.searchParams.set('pid', pid);
  if (patientName) home.searchParams.set('patient', patientName);
  back.href = home.href;

  const twoDigits = number => String(number).padStart(2, '0');
  const dateKey = date => [date.getFullYear(), twoDigits(date.getMonth() + 1), twoDigits(date.getDate())].join('-');
  const today = () => dateKey(new Date());
  const simpleDate = date => Number(date.slice(5, 7)) + '月' + Number(date.slice(8)) + '日';
  const localTime = date => twoDigits(date.getHours()) + ':' + twoDigits(date.getMinutes());
  const weekday = new Intl.DateTimeFormat('zh-CN', {weekday: 'short'});
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
  const sourceName = source => ({prescription: '处方带入', instructions: '说明书带入', manual: '手动添加', ocr: '拍照录入'})[source] || '';
  const outcomeName = outcome => outcome === 'taken' ? '已服用' : '未服用';
  const shiftDate = (date, days) => {
    const result = new Date(date + 'T12:00:00');
    result.setDate(result.getDate() + days);
    return dateKey(result);
  };
  const courseDays = (start, end) => end ? Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1 : '';
  const originalMedImage = med => med.image || photos?.packageImage(med.drugId) || '';
  function medImage(med) {
    const original = originalMedImage(med);
    if (!original || original !== photos?.packageImage(med.drugId)) return original;
    return photos.packageImage(med.drugId, {neutral: true});
  }
  const defaultFirstTime = '08:00';
  const defaultDailyTimes = {
    QD: [defaultFirstTime],
    BID: [defaultFirstTime, '20:00'],
    TID: [defaultFirstTime, '20:00', '13:00'],
    QID: [defaultFirstTime, '20:00', '16:00', '12:00']
  };
  const doseUnits = ['片', '克', '毫克', '毫升', 'IU', '杯', '揿', '粒', '颗', '袋',
    '支', '瓶', '滴', '匙', '喷', '吸', '包', '微克'];

  let view = miniapp ? 'plans' : 'daily';
  let selectedDate = today();
  let lastClock = new Date();
  let builder;
  let editor;
  let dialogOrigin;
  let editBeforeDelete;
  let reminderSlot;
  let toastTimer;
  let showingModuleNavigation;
  let expansionDate;
  let lastCurrentTime;
  const expandedPeriods = new Set();
  let captureSequence = 0;

  function toast(message) {
    clearTimeout(toastTimer);
    notice.textContent = message;
    toastTimer = setTimeout(() => { notice.textContent = ''; }, 3500);
  }

  function icon(name) {
    return '<svg class="med-icon" aria-hidden="true"><use href="#med-icon-' + name + '"/></svg>';
  }

  function button(action, id, label, style = '', glyph = '') {
    return '<button type="button" class="med-btn ' + style + '" data-action="' + action +
      '" data-id="' + escapeHtml(id) + '">' + (glyph ? icon(glyph) : '') + escapeHtml(label) + '</button>';
  }

  function switchView(next) {
    view = next;
    if (next === 'daily') selectedDate = today();
    render();
    content.scrollTop = 0;
  }

  function thumbnail(med, id) {
    const image = medImage(med);
    if (!image) return '<span class="med-photo placeholder" aria-hidden="true">' + icon('pill') + '</span>';
    const thumb = '<img src="' + escapeHtml(image) + '" alt="">';
    return id === undefined ? '<span class="med-photo">' + thumb + '</span>' :
      '<button type="button" class="med-photo" data-action="image" data-id="' + escapeHtml(id) +
      '" aria-label="' + escapeHtml('查看' + med.name + '图片') + '">' + thumb + '</button>';
  }

  function unconfirmed(patient) {
    const drafts = patient.plans.filter(plan => plan.status === 'pending' && inScope(plan));
    const orders = patient.orders.filter(order => order.deliveryStatus === 'signed' && order.status === 'ordered' && inScope(order));
    return {drafts, orders, count: drafts.length + orders.length};
  }

  function renderSigned(receipts) {
    if (!receipts.count) return '';
    const catalog = new Map(api.catalog().map(drug => [drug.id, drug]));
    const items = receipts.drafts.concat(receipts.orders.map(order => {
      const drug = catalog.get(order.drugId);
      return {...drug, drugId: order.drugId, quantity: order.quantity,
        source: order.prescription ? 'prescription' : 'instructions'};
    }));
    return '<aside class="receipt-card"><div class="receipt-banner">' + icon('parcel') +
      '<div class="flex-copy"><h3>有 ' + receipts.count + ' 种药已签收</h3></div></div>' +
      '<div class="receipt-items">' + items.map(item => '<article class="receipt-item">' + thumbnail(item) +
        '<div class="flex-copy"><h3>' + escapeHtml(item.name) + '</h3><p>' +
        escapeHtml([item.quantity && item.unit ? item.quantity + ' ' + item.unit : '', sourceName(item.source)].filter(Boolean).join(' · ')) +
        '</p></div></article>').join('') + '</div>' +
      button('new-from-receipt', '', '从签收药品创建', 'strong receipt-cta') + '</aside>';
  }

  function readTreatments(patient) {
    const earlier = patient.plans.filter(plan => plan.status === 'active' && !plan.treatmentId);
    return earlier.length ? [{name: '已有用药计划', plans: earlier}, ...patient.treatments] : patient.treatments;
  }

  function openBuilder(kind, groupId) {
    const patient = api.get(pid);
    const group = groupId && readTreatments(patient).find(item => item.id === groupId);
    const receipts = unconfirmed(patient);
    const imported = kind === 'receipt' ? receipts.drafts.concat(receipts.orders.map(order => api.receive(pid, order.id))) : [];
    builder = {
      id: group?.id,
      title: group?.name || (imported.length ? '本次用药计划' : ''),
      returnView: view,
      items: imported.map(med => ({...med, planId: med.id, image: originalMedImage(med), serviceId: miniapp ? serviceOf(med) : med.serviceId})),
      serviceId: group ? serviceOf(group.plans[0]) : (miniapp ? services[0]?.id : undefined),
      files: []
    };
    switchView('setup');
    content.querySelector('.setup-heading h2').focus();
  }

  function beginMedicationPlan() {
    if (!miniapp) { openBuilder('manual'); return; }
    if (!services.length) return;
    if (services.length === 1) { openUpload(services[0].id); return; }
    openDialog('<form id="med-service-form"><header class="sheet-head"><h2 id="dialog-title" tabindex="-1">选择用药所属服务</h2>' +
      closeSheetButton('取消') + '</header><div class="med-service-options">' + services.slice().reverse().map((service, index) =>
      '<label><input type="radio" name="service" value="' + escapeHtml(service.id) + '"' + (index === 0 ? ' checked' : '') +
      '><span>' + escapeHtml(service.name) + '</span></label>').join('') + '</div>' + formActions('确定') + '</form>', 'med-service');
  }

  function openUpload(serviceId) {
    if (!serviceById.has(serviceId)) return;
    builder = {title: '', returnView: view, items: [], serviceId, files: []};
    switchView('upload');
  }

  function daySlots(date) {
    return api.day(pid, date).map(slot => ({...slot, items: slot.items.filter(inScope)})).filter(slot => slot.items.length);
  }

  function scheduleSummary(med, compact = false) {
    const frequency = api.frequencyFor(med);
    if (!frequency.count || !med.dose || !med.unit) return '<p class="unverified-medication">待核对用量和提醒时间</p>';
    const dose = '每次 ' + med.dose + ' ' + med.unit;
    const course = med.endDate ? courseDays(med.startDate, med.endDate) + ' 天' : '持续提醒';
    const summary = compact ? '<div class="med-regimen">' + [dose, frequency.label, med.meal].filter(Boolean)
      .map(value => '<span>' + escapeHtml(value) + '</span>').join(' · ') + '</div>'
      : '<p>' + escapeHtml([dose, frequency.label, course].join(' · ')) + '</p>';
    return summary + (frequency.intervalHours
      ? '<div class="plan-times">' + (miniapp ? intervalPreview(frequency, med.firstTime)
        : '<span>首个提醒</span><time>' + escapeHtml(med.firstTime) + '</time>') + '</div>'
      : '<div class="plan-times">' + med.times.map(time => '<time>' + escapeHtml(time) + '</time>').join('') + '</div>');
  }

  function builderService() {
    const service = serviceById.get(builder.serviceId);
    return service ? '<span class="med-service-tag">' + escapeHtml(service.name) + '</span>' : '';
  }

  function medicationSteps(step) {
    return '<ol class="med-steps" aria-label="添加用药步骤"><li' + (step === 1 ? ' aria-current="step"' : '') +
      '><span class="med-step-number" aria-hidden="true">' + (step === 2 ? icon('check') : '1') + '</span>上传处方</li><li' +
      (step === 2 ? ' aria-current="step"' : '') + '><span class="med-step-number" aria-hidden="true">2</span>确认药品</li></ol>';
  }

  function renderUpload() {
    return '<div class="setup-heading"><div class="heading-main">' + button('cancel-setup', '', '‹ 返回', 'text') +
      builderService() + '</div><h2>添加用药</h2></div>' + medicationSteps(1) +
      '<div class="med-upload-files">' + builder.files.map(({file, image}, index) => '<article>' +
        (image ? '<img src="' + escapeHtml(image) + '" alt="">' : icon('plan')) + '<span>' + escapeHtml(file.name) + '</span>' +
        '<button type="button" class="med-btn text" data-action="remove-upload" data-id="' + index +
        '" aria-label="移除 ' + escapeHtml(file.name) + '">' + icon('close') + '</button></article>').join('') +
      '</div><label class="med-upload-trigger file-action"><span class="med-upload-icon">' + icon('camera') + '</span><strong>' +
      (builder.files.length ? '继续添加材料' : '上传处方或药盒') + '</strong><small>JPG、PNG 或 PDF</small>' +
      '<input id="med-upload" type="file" accept="image/jpeg,image/png,application/pdf" multiple aria-label="上传处方或药盒"></label>' +
      '<div class="med-upload-meta">' + button('sample-upload', 'prescription', '试用示例处方', 'text') +
      (builder.files.length ? '<small>' + builder.files.length + ' 份材料</small>' : '') + '</div>' +
      '<div class="med-upload-actions"><p id="med-upload-status" role="status"></p>' +
      button('manual-upload', '', '手动添加用药信息', '') +
      '<button type="button" class="med-btn strong" data-action="recognize-upload"' + (builder.files.length ? '' : ' disabled') +
      '>识别处方并进入确认</button></div>';
  }

  function duplicateIndexes() {
    const nameKey = name => name.normalize('NFKC').trim().toLocaleLowerCase();
    const names = new Set(api.get(pid).plans.filter(plan => plan.status === 'active' && serviceOf(plan) === builder.serviceId)
      .map(plan => nameKey(plan.name)));
    const duplicates = new Set();
    builder.items.forEach((med, index) => {
      const name = nameKey(med.name);
      if (names.has(name)) duplicates.add(index);
      names.add(name);
    });
    return duplicates;
  }

  function renderSetup() {
    const editing = builder.id ? '向计划添加药品' : '新建用药计划';
    const backButton = button('cancel-setup', '', '‹ 返回', 'text');
    const duplicates = miniapp ? duplicateIndexes() : new Set();
    const items = builder.items.map((med, index) => '<article class="card setup-plan"><header>' +
      thumbnail(med, 'draft:' + index) + '<div class="flex-copy"><h3>' + escapeHtml(med.name) + '</h3><p>' +
      sourceName(med.source) + '</p></div>' + button('edit-draft', index, '编辑用法', 'text') + '</header>' +
      (duplicates.has(index) ? '<p class="unverified-medication">当前服务已有同名用药</p>' : '') + scheduleSummary(med) +
      '<div class="plan-item-foot"><span>' + simpleDate(med.startDate) + ' 开始' +
      (med.endDate ? ' · ' + simpleDate(med.endDate) + ' 结束' : '') + '</span>' +
      button('remove-draft', index, '移除', 'quiet') + '</div></article>').join('');
    return '<div class="setup-heading">' + (miniapp ? '<div class="heading-main">' + backButton + builderService() + '</div>' : backButton) +
      '<h2 tabindex="-1">' + (miniapp && builder.fromUpload ? '确认药品与提醒' : editing) +
      '</h2></div>' + (miniapp && builder.fromUpload ? medicationSteps(2) : '') + '<form id="receipt-form">' +
      '<label class="form-field plan-name">计划名称<input name="treatmentName" maxlength="40" value="' +
      escapeHtml(builder.title) + '" placeholder="例如：本周用药"></label>' +
      (builder.sourcePhoto ? '<div class="capture-review"><p>已带入处方信息，请逐项核对用法。</p>' +
        button('view-prescription', '', '查看处方', 'text') + '</div>' : '') +
      '<div class="section-title builder-tools"><h3>计划药品</h3>' + button('add-medication', '', '＋ 添加药品', 'text') + '</div>' +
      '<div class="group setup-items">' + items + '</div>' +
      '<div class="setup-actions"><p id="setup-error" role="alert"></p><button type="submit" class="med-btn strong"' +
      (!builder.items.length ? ' disabled' : '') + '>' + (builder.id ? '保存到计划' : '保存计划并开启提醒') + '</button></div></form>';
  }

  function renderPlans(treatments, signed) {
    const groups = treatments.map(group => '<section class="card treatment-card"><header class="treatment-head">' +
      '<div class="flex-copy"><h3>' + escapeHtml(group.name) + '</h3><p>' + group.plans.length + ' 种药</p></div>' +
      (group.id ? button('append-medication', group.id, '添加药品', 'text') : '') + '</header>' +
      group.plans.map(med => '<article class="treatment-med"><header>' + thumbnail(med, med.id) +
        '<div class="flex-copy"><h3>' + escapeHtml(med.name) + '</h3><p>' + sourceName(med.source) + '</p></div>' +
        (med.endDate && med.endDate < today() ? '<span class="status">已结束</span>' : button('edit-med', med.id, '编辑用法', 'text')) +
        '</header>' + scheduleSummary(med) + '<p>' + simpleDate(med.startDate) + ' 开始' +
        (med.endDate ? ' · ' + simpleDate(med.endDate) + ' 结束' : '') +
        (med.effectiveDate > today() && med.effectiveDate > med.startDate ? ' · ' + simpleDate(med.effectiveDate) + ' 起按新计划提醒' : '') +
        '</p></article>').join('') + '</section>').join('');
    return '<header class="page-head heading-main"><h2>用药计划</h2></header>' +
      (groups || renderSigned(signed) ||
        '<div class="empty"><span class="med-empty-icon">' + icon('pill') + '</span><h3>还没有用药计划</h3></div>');
  }

  function renderMiniappPlans(plans, signed) {
    const [active, finished] = [[], []];
    plans.filter(plan => plan.status === 'active' && inScope(plan)).forEach(plan => {
      (plan.remindersEnabled === false || (plan.endDate && plan.endDate < today()) ? finished : active).push(plan);
    });
    const card = med => '<article class="miniapp-med-card"><header>' + thumbnail(med, med.id) +
      '<div class="flex-copy"><h3>' + escapeHtml(med.name) + '</h3>' +
      (med.specification ? '<p>' + escapeHtml(med.specification) + '</p>' : '') +
      scheduleSummary(med, true) + '</div></header>' +
      '<footer><div class="med-plan-period">' + icon('today') + '<span>' + simpleDate(med.startDate) +
      (med.endDate ? ' – ' + simpleDate(med.endDate) : '起') + '</span>' +
      (services.length > 1 ? '<span>' + escapeHtml(serviceById.get(serviceOf(med))?.name) + '</span>' : '') +
      (med.remindersEnabled === false ? '<span class="med-plan-stopped">已停止提醒</span>' : '') + '</div>' +
      button('edit-med', med.id, '修改', 'text med-plan-edit', 'next') + '</footer></article>';
    const section = (heading, items, className = '') => items.length ? '<section class="miniapp-med-list ' + className + '"><h2>' +
      heading + '</h2>' + items.map(card).join('') + '</section>' : '';
    const empty = !active.length && !finished.length ? '<div class="empty' + (signed.count ? ' with-receipts' : '') +
      '"><span class="med-empty-icon">' + icon('pill') + '</span><h2>暂无用药记录</h2></div>' : '';
    return section('提醒进行中（' + active.length + '）', active) +
      section('提醒已结束或已停止', finished, 'finished') + renderSigned(signed) + empty +
      (services.length ? '<div class="miniapp-med-footer">' + button('new-plan', '', '＋ 添加用药', 'strong') + '</div>' : '');
  }

  const checkinCopy = {
    due: {label: '打卡', title: '记录用药'},
    overdue: {label: '补卡', title: '补卡'},
    upcoming: {label: '提前记录', title: '提前记录用药'}
  };

  function currentDoseTime(slots, clock = localTime(new Date())) {
    return slots.findLast(slot => slot.time <= clock)?.time;
  }

  function doseTiming(time, current, isToday) {
    if (!isToday) return 'overdue';
    if (!current || time > current) return 'upcoming';
    return time === current ? 'due' : 'overdue';
  }

  function pendingDoseLabel(count, timing) {
    return count + (timing === 'overdue' ? ' 项待补卡' : ' 项待记录');
  }

  function doseOutcome(outcome) {
    return '<span class="dose-outcome' + (outcome === 'taken' ? ' done' : '') + '">' +
      (outcome ? outcomeName(outcome) : '待记录') + '</span>';
  }

  function checkRow(item, time, timing, showPlan, mode = '') {
    const inReminder = mode === 'reminder';
    const summary = mode === 'summary';
    let controls;
    if (summary) {
      controls = doseOutcome(item.outcome);
    } else if (item.outcome) {
      controls = mode === 'today' ? button('check', item.planId, outcomeName(item.outcome), 'text dose-check-trigger is-recorded', 'edit') :
        doseOutcome(item.outcome) + (inReminder ? '' : button('check', item.planId, '修改', 'text'));
    } else if (inReminder) {
      controls = button('take', item.planId, '已服用', 'strong') + button('skip', item.planId, '未服用', 'quiet');
    } else {
      const isCurrent = timing === 'due';
      controls = button(isCurrent ? 'check-current' : 'check', item.planId, checkinCopy[timing].label, 'text dose-check-trigger',
        isCurrent ? 'check' : '');
    }
    return '<div class="dose-row" data-time="' + escapeHtml(time) + '">' + thumbnail(item, inReminder || summary ? undefined : item.planId) + '<div class="flex-copy"><h3>' +
      escapeHtml(item.name) + '</h3><p>' + escapeHtml(item.dose + ' ' + item.unit) + '</p>' +
      (showPlan && item.treatmentName ? '<p class="dose-plan-name">' + escapeHtml(item.treatmentName) + '</p>' : '') + '</div>' +
      '<div class="dose-actions">' + controls + '</div></div>';
  }

  function batchAction(slot, pending) {
    return pending > 1 && pending === slot.items.length ? '<footer class="dose-footer">' +
      button('take-group', slot.time, '本次全部已服用', 'tint', 'check') + '</footer>' : '';
  }

  function doseCard(slot, state, showPlan, isToday, currentTime, summary = false) {
    const time = escapeHtml(slot.time);
    const isCurrent = !summary && slot.time === currentTime;
    const canCollapse = summary || (isToday && currentTime && slot.time < currentTime);
    const collapsed = canCollapse && !expandedPeriods.has(slot.time);
    const hidden = collapsed ? ' hidden' : '';
    const pending = slot.items.filter(item => !item.checked).length;
    const canRecord = state === 'due' || state === 'overdue';
    const status = !pending ? '已记录' : canRecord ? pendingDoseLabel(pending, state) : '稍后';
    const showBell = canRecord && isToday && !summary ? '<button type="button" class="med-btn text period-reminder" data-action="open-reminder" data-id="' +
      time + '" aria-label="查看' + time + '用药提醒" title="查看用药提醒"' + hidden + '>' + icon('bell') + '</button>' : '';
    const mode = summary ? 'summary' : isToday ? 'today' : '';
    const rows = slot.items.map(item => checkRow(item, slot.time, state, showPlan, mode)).join('');
    const title = '<strong>' + time + '</strong>';
    const detailsId = 'dose-details-' + time;
    const header = canCollapse
      ? '<header class="period-title period-collapsible"><button type="button" class="period-toggle" data-action="toggle-period" data-id="' +
        time + '" aria-expanded="' + !collapsed + '" aria-controls="' + detailsId + '"' + (summary ? ' aria-current="time"' : '') + '>' + title +
        '<span class="period-meta"><span>' + status + '</span>' + icon('next') + '</span></button>' + showBell + '</header>'
      : '<header class="period-title">' + (isCurrent ? '<div class="current-period"><span>本次用药</span>' + title + '</div>' : title) +
        '<div class="period-meta"><span>' + status + '</span>' + showBell + '</div></header>';
    const details = (isToday ? '<div class="dose-items">' + rows + '</div>' : rows) + (canRecord && !summary ? batchAction(slot, pending) : '');
    const cardId = (summary ? 'timeline-slot-' : 'slot-') + time;
    return '<article class="card dose-card' + (canRecord ? ' is-due' : '') + (isCurrent ? ' dose-current' : '') +
      (summary ? ' timeline-current' : '') + (collapsed ? ' is-collapsed' : '') + '" id="' + cardId + '" data-time="' + time + '" data-state="' + state + '">' + header +
      (canCollapse ? '<div id="' + detailsId + '"' + hidden + '>' + details + '</div>' : details) + '</article>';
  }

  function renderDaily(slots, signed) {
    const isToday = selectedDate === today();
    const current = isToday ? currentDoseTime(slots) : undefined;
    if (isToday && expansionDate !== selectedDate) {
      expandedPeriods.clear();
      expansionDate = selectedDate;
    }
    if (isToday && lastCurrentTime !== current) {
      expandedPeriods.delete(lastCurrentTime);
      lastCurrentTime = current;
    }
    const items = slots.flatMap(slot => slot.items);
    const checked = items.filter(item => item.checked).length;
    const showPlan = new Set(items.map(item => item.treatmentId)).size > 1;
    const dayLabel = '<p class="eyebrow">' + simpleDate(selectedDate) + ' · ' + weekday.format(new Date(selectedDate + 'T12:00:00')) + '</p>';
    const progress = items.length ? '<div class="day-progress"><span><span class="sr-only">已记录 </span>' +
      '<strong>' + checked + ' / ' + items.length + '</strong><span class="sr-only"> 项</span>' +
      '</span><progress class="progress-meter" max="' + items.length + '" value="' + checked + '" aria-hidden="true"></progress></div>' : '';
    const dateNav = isToday ? '<div class="heading-main">' + dayLabel + button('history', '', '用药记录', 'text', 'clock') +
      '</div><h2>今日用药计划</h2>' + progress :
      '<h2>用药记录</h2><div class="heading-main"><label class="form-field history-date"><span class="sr-only">记录日期</span>' +
      '<input type="date" id="history-date" value="' + escapeHtml(selectedDate) + '" max="' + today() + '"></label>' +
      button('today', '', '回到今天', 'text') + '</div>';
    const empty = '<div class="empty"><span class="med-empty-icon">' + icon('today') + '</span><h3>' +
      (isToday ? '今天暂无用药安排' : '当天没有用药安排') + '</h3>' +
      (isToday ? button('new-plan', '', '新建用药计划', 'text') : '') + '</div>';
    const currentSlot = slots.find(slot => slot.time === current);
    const slotState = slot => slot.items.every(item => item.checked) ? 'complete' : doseTiming(slot.time, current, isToday);
    const currentCard = currentSlot ? doseCard(currentSlot, slotState(currentSlot), showPlan, isToday, current) : '';
    const agenda = slots.map(slot => doseCard(slot, slotState(slot), showPlan, isToday, current, slot === currentSlot)).join('');
    const timeline = isToday
      ? '<h3 class="day-timeline-title" id="day-timeline-title">用药时间轴</h3><section class="day-agenda today-timeline" aria-labelledby="day-timeline-title">' + agenda + '</section>'
      : '<section class="day-agenda" aria-label="用药时段">' + agenda + '</section>';
    const receipts = isToday ? renderSigned(signed) : '';
    return '<header class="page-head day-heading' + (isToday ? ' med-today-summary' : '') + '">' + dateNav + '</header>' +
      (agenda ? currentCard + timeline + receipts : receipts || empty);
  }

  function syncModuleNavigation() {
    if (!miniapp || !embedded) return;
    const ownsNavigation = view === 'setup' || view === 'upload' || (dialog.open && dialog.dataset.kind === 'reminder');
    if (showingModuleNavigation === ownsNavigation) return;
    showingModuleNavigation = ownsNavigation;
    window.parent.postMessage({type:'patient-miniapp:medication-navigation', editing:ownsNavigation},
      location.protocol === 'file:' ? '*' : location.origin);
  }

  function visiblePeriodControl(control, time = control?.closest('.dose-card')?.dataset.time) {
    if (control?.isConnected && !control.closest('[hidden]')) return control;
    if (!time) return;
    return document.getElementById('slot-' + time)?.querySelector('.period-toggle') ||
      document.getElementById('timeline-slot-' + time)?.querySelector('.period-toggle');
  }

  function render() {
    const editing = view === 'setup' || view === 'upload';
    syncModuleNavigation();
    medHead.hidden = embedded || editing;
    if (editing) {
      addPlanFooter.hidden = true;
      tabs.hidden = true;
      content.innerHTML = view === 'upload' ? renderUpload() : renderSetup();
      return;
    }
    tabs.hidden = false;
    const previous = document.activeElement;
    const previousTime = previous.closest('[data-time]')?.dataset.time;
    const patient = api.get(pid);
    const receipts = unconfirmed(patient);
    const treatments = !miniapp && view === 'plans' ? readTreatments(patient) : null;
    addPlanFooter.hidden = !treatments || (!treatments.length && receipts.count > 0);
    tabs.querySelectorAll('[data-view]').forEach(tab => {
      if (tab.dataset.view === view) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    if (view !== 'plans') content.innerHTML = renderDaily(daySlots(selectedDate), receipts);
    else if (miniapp) content.innerHTML = renderMiniappPlans(patient.plans, receipts);
    else content.innerHTML = renderPlans(treatments, receipts);
    if (previous.dataset.action) {
      const isDoseControl = previous.classList.contains('dose-check-trigger');
      const replacement = Array.from(content.querySelectorAll('button[data-action]')).find(candidate =>
        candidate.dataset.id === previous.dataset.id &&
        (candidate.dataset.action === previous.dataset.action || (isDoseControl && candidate.classList.contains('dose-check-trigger'))) &&
        candidate.closest('[data-time]')?.dataset.time === previousTime);
      visiblePeriodControl(replacement, previousTime)?.focus({preventScroll: true});
    }
    if (reminderSlot && dialog.open) showReminder(reminderSlot.time, reminderSlot.date);
  }

  function refreshClock() {
    if (dialog.open) return;
    const now = new Date();
    const date = dateKey(now);
    const previous = lastClock;
    lastClock = now;
    if (view !== 'daily') return;
    const previousDate = dateKey(previous);
    if (date !== previousDate && selectedDate === previousDate) selectedDate = date;
    const currentMinute = localTime(now);
    if (selectedDate !== date || (date === previousDate && currentMinute === localTime(previous))) return;
    const arriving = daySlots(date).findLast(slot => slot.time <= currentMinute &&
      (date !== previousDate || slot.time > localTime(previous)) && slot.items.some(item => !item.checked && item.remindersEnabled));
    render();
    if (arriving) {
      reminder.textContent = arriving.time + ' 用药提醒';
      if (!document.hidden) showReminder(arriving.time, date, true);
    }
  }

  function openDialog(html, kind = '') {
    const keepPosition = kind === 'reminder' && dialog.open && dialog.dataset.kind === kind;
    const scrollTop = keepPosition ? dialog.scrollTop : 0;
    if (!dialog.open) {
      dialogOrigin = document.activeElement;
      captureSequence += 1;
    }
    if (kind !== 'reminder') reminderSlot = undefined;
    dialog.dataset.kind = kind;
    dialog.innerHTML = html;
    if (!dialog.open) dialog.showModal();
    else dialog.querySelector('h2')?.focus({preventScroll: keepPosition});
    dialog.scrollTop = scrollTop;
    syncModuleNavigation();
  }

  function closeSheetButton(label) {
    return '<button type="button" class="med-btn text sheet-close" data-action="dismiss" aria-label="' + label + '">' + icon('close') + '</button>';
  }

  function showReminder(time, date = selectedDate, scheduled = reminderSlot?.scheduled || false) {
    const slots = daySlots(date);
    let slot = slots.find(entry => entry.time === time);
    if (scheduled && slot) slot = {...slot, items: slot.items.filter(item => item.remindersEnabled)};
    const pending = slot?.items.filter(item => !item.checked).length;
    if (!pending) {
      if (dialog.open && reminderSlot) dialog.close();
      reminderSlot = undefined;
      return;
    }
    reminderSlot = {time, date, scheduled};
    const showPlan = new Set(slot.items.map(item => item.treatmentId)).size > 1;
    const timing = doseTiming(time, currentDoseTime(slots), date === today());
    const header = '<header class="reminder-screen-head">' +
      button('dismiss', '', '返回', 'text reminder-back', 'next') +
      '<h2 id="dialog-title" tabindex="-1">用药提醒</h2></header>';
    const period = '<div class="reminder-period"><time datetime="' + time + '">' + time + '</time><span>' +
      pendingDoseLabel(pending, timing) + '</span></div>';
    openDialog('<section class="reminder-sheet" data-date="' + date + '">' + header +
      '<div class="dose-card is-due">' + period +
      slot.items.map(item => checkRow(item, time, timing, showPlan, 'reminder')).join('') + batchAction(slot, pending) + '</div></section>', 'reminder');
  }

  function timeControl(name, time) {
    return '<span class="time-chip"><input type="time" name="' + name + '" value="' + escapeHtml(time) + '" required>' +
      '<span class="time-chip-face" aria-hidden="true"><span class="time-chip-value">' + escapeHtml(time || '选择时间') + '</span>' +
      icon('clock') + '</span></span>';
  }

  function timeField(time, index) {
    return '<div class="time-row"><label class="form-field"><span class="sr-only">第 ' + (index + 1) +
      ' 次提醒</span>' + timeControl('doseTime', time) + '</label></div>';
  }

  function frequencyLabel(frequency) {
    return frequency.id ? frequency.label + '（' + frequency.id + '）' : frequency.count ? frequency.label : '请选择频次';
  }

  function fillReminderTimes(frequency, draftTimes) {
    const times = draftTimes.slice(0, frequency.count);
    const defaults = defaultDailyTimes[frequency.id];
    if (!defaults) return times;
    const filled = times.filter(entry => entry.time);
    for (const time of defaults) {
      if (filled.length === frequency.count) break;
      if (!filled.some(entry => entry.time === time)) filled.push({time, preset: true});
    }
    return filled.sort((first, second) => first.time.localeCompare(second.time));
  }

  function intervalPreview(frequency, firstTime) {
    const times = api.intervalTimes(frequency.id, firstTime);
    const timeTags = entries => entries.map(time => '<time datetime="' + time + '">' + time + '</time>').join('');
    const followingDay = times.filter(time => time < firstTime);
    return timeTags(times.filter(time => time >= firstTime)) +
      (followingDay.length ? '<span class="interval-following"><span class="interval-day-label">次日</span>' + timeTags(followingDay) + '</span>' : '');
  }

  function updateReminderFields() {
    const {frequency, dailyTimes, firstTime} = editor;
    const fields = dialog.querySelector('.time-fields');
    dialog.querySelector('#med-frequency-value').textContent = frequencyLabel(frequency);
    dialog.querySelector('.time-title').hidden = !frequency.count;
    fields.hidden = !frequency.count;
    dialog.querySelector('.time-count').textContent = frequency.intervalHours ? '完整一天 ' + frequency.count + ' 次'
      : frequency.count ? frequency.label : '';
    if (frequency.intervalHours) {
      fields.innerHTML = '<div class="interval-reminders"><label class="form-field interval-anchor">首个提醒时间' +
        timeControl('firstTime', firstTime) + '</label><div class="plan-times interval-preview" aria-live="polite">' +
        intervalPreview(frequency, firstTime) + '</div></div>';
      return;
    }
    fields.innerHTML = '<div class="daily-time-list"' + (frequency.count > 3 ? ' data-many' : '') + '>' +
      Array.from({length: frequency.count}, (_, index) => timeField(dailyTimes[index]?.time || '', index)).join('') + '</div>';
  }

  function openFrequencyPicker() {
    const {frequency, legacyFrequency} = editor;
    const choices = legacyFrequency ? [...api.frequencies, legacyFrequency] : api.frequencies;
    frequencyOptions.innerHTML = choices.map(choice => '<label class="frequency-option"><input type="radio" name="frequency-choice" value="' +
      escapeHtml(choice.id || 'legacy') + '"' + (choice.id === frequency.id ? ' checked' : '') + '><span>' +
      escapeHtml(frequencyLabel(choice)) + '</span>' + icon('check') + '</label>').join('');
    const selected = frequencyOptions.querySelector(':checked');
    confirmFrequency.disabled = !selected;
    frequencyDialog.showModal();
    dialog.querySelector('.frequency-trigger').setAttribute('aria-expanded', 'true');
    frequencyOptions.scrollTop = 0;
    if (selected) {
      selected.closest('label').scrollIntoView({block: 'nearest'});
      selected.focus({preventScroll: true});
    }
  }

  function formActions(label) {
    return '<div class="dialog-foot"><p id="med-error" role="alert"></p>' +
      '<button type="submit" class="med-btn strong">' + label + '</button></div>';
  }

  function openUnitPicker() {
    const current = dialog.querySelector('[name="unit"]').value;
    unitOptions.innerHTML = doseUnits.map(unit => '<button type="button" class="med-btn" data-unit="' + unit +
      '" aria-pressed="' + (unit === current) + '">' + unit + '</button>').join('');
    customUnitInput.value = doseUnits.includes(current) ? '' : current;
    dialog.querySelector('.unit-trigger').setAttribute('aria-expanded', 'true');
    unitDialog.showModal();
    (unitOptions.querySelector('[aria-pressed="true"]') || unitDialog.querySelector('[data-unit-cancel]'))
      .focus({preventScroll: true});
  }

  function chooseUnit(unit) {
    dialog.querySelector('[name="unit"]').value = unit;
    dialog.querySelector('#med-unit-value').textContent = unit;
    dialog.querySelector('#med-error').textContent = '';
    unitDialog.close();
  }

  function showMedEditor(med, target, note = '') {
    captureSequence += 1;
    const frequency = api.frequencyFor(med);
    editor = {med, target, frequency, dailyTimes: frequency.intervalHours ? [] : (med.times || []).map(time => ({time, preset: false})),
      dailyTimesByCount: new Map(),
      legacyFrequency: !frequency.id && frequency.count ? frequency : undefined,
      firstTime: frequency.intervalHours ? med.firstTime : null};
    const doseInfo = sourceName(med.source);
    const service = serviceById.get(target?.activeId ? serviceOf(med) : builder?.serviceId);
    const meals = ['', '餐前', '随餐', '餐后', '与用餐无关'];
    const unit = escapeHtml(med.unit);
    const unitField = '<input type="hidden" name="unit" value="' + unit + '">' +
      '<button type="button" class="med-btn unit-trigger" data-action="choose-unit" aria-label="选择用量单位" aria-describedby="med-unit-value" ' +
      'aria-haspopup="dialog" aria-expanded="false" aria-controls="med-unit-dialog"><span id="med-unit-value">' +
      (unit || '单位') + '</span>' + icon('next') + '</button>';
    openDialog('<form id="med-form"><header class="sheet-head editor-sheet-head"><h2 id="dialog-title" tabindex="-1">' +
      (miniapp && target?.activeId ? '修改用药' : target ? '编辑用法' : '核对药品信息') + '</h2>' + closeSheetButton('取消') +
      '</header><div class="editor-fields">' +
      '<div class="editor-identity">' + thumbnail(med) + '<div class="editor-identity-copy">' +
      '<label class="editor-name"><span class="sr-only">药品名称</span><input name="drugName" placeholder="填写药品名称" value="' +
      escapeHtml(med.name) + '" maxlength="60" required></label>' +
      (doseInfo || service ? '<div class="med-editor-source">' + (doseInfo ? '<span>' + doseInfo + '</span>' : '') +
        (service ? '<span class="med-service-tag"><span class="sr-only">所属服务</span>' + escapeHtml(service.name) + '</span>' : '') + '</div>' : '') + '</div>' +
      '<label class="med-btn text file-action editor-image-action">' + (medImage(med) ? '更换药品图' : '添加药品图') +
      '<input type="file" accept="image/*" data-photo="attach" aria-label="添加药品图"></label></div>' +
      (note ? '<p class="capture-note">' + escapeHtml(note) + '</p>' : '') +
      (miniapp && target?.activeId ? '<label class="med-reminder-toggle"><span>开启服药提醒<small>关闭提醒不等于停药</small></span>' +
      '<input type="checkbox" role="switch" aria-label="开启服药提醒" name="enabled"' + (med.remindersEnabled === false ? '' : ' checked') + '></label>' : '') +
      '<div class="frequency-field"><span id="med-frequency-label">用药频次</span>' +
      '<button type="button" class="frequency-trigger" data-action="choose-frequency" aria-haspopup="dialog" aria-expanded="false" aria-controls="med-frequency-dialog" ' +
      'aria-labelledby="med-frequency-label med-frequency-value"><span id="med-frequency-value"></span>' + icon('next') + '</button></div>' +
      '<div class="time-title" hidden><h3>提醒时间</h3><span class="time-count"></span></div><div class="time-fields"></div>' +
      '<div class="editor-row dose-fields"><h3>每次用量</h3><label class="form-field"><span class="sr-only">每次用量</span>' +
      '<input name="dose" type="number" inputmode="decimal" step="any" placeholder="用量" value="' + escapeHtml(med.dose) +
      '" required></label>' + unitField + '</div>' +
      '<div class="editor-row date-fields" role="group" aria-labelledby="med-course-label"><h3 id="med-course-label"' + (miniapp ? ' class="sr-only"' : '') +
      '>服用周期</h3><label class="form-field editor-start"><span' + (miniapp ? '' : ' class="sr-only"') + '>开始日期</span>' +
      '<input name="start" type="date" value="' + escapeHtml(med.startDate || today()) + '" required></label>' +
      (miniapp ? '<label class="form-field editor-start"><span>结束日期（选填）</span><input name="end" type="date" value="' +
      escapeHtml(med.endDate) + '"></label>' : '<label class="form-field editor-days"><span class="sr-only">用药天数</span><span class="editor-days-input">' +
      '<input name="days" type="number" inputmode="numeric" placeholder="持续" min="1" step="1" value="' +
      escapeHtml(courseDays(med.startDate, med.endDate)) + '"><span class="editor-days-unit" aria-hidden="true">天</span></span></label>') + '</div>' +
      (miniapp ? '<label class="med-editor-row">服用与用餐关系<select name="meal">' + meals.map(meal =>
      '<option value="' + meal + '"' + (meal === (med.meal || '') ? ' selected' : '') + '>' + (meal || '未设置') + '</option>').join('') +
      '</select></label><label class="med-editor-row">药品规格<input name="specification" placeholder="选填" maxlength="40" value="' +
      escapeHtml(med.specification) + '"></label>' : '') +
      (miniapp && target?.activeId ? button('request-delete-med', target.activeId, '删除该条用药', 'med-delete') : '') +
      '</div>' + formActions(miniapp && target?.activeId ? '保存' : target ? '保存调整' : '加入计划') + '</form>', 'editor');
    updateReminderFields();
  }

  function showAddOptions() {
    const option = (glyph, title, detail = '') => '<span class="capture-icon">' + icon(glyph) +
      '</span><span class="capture-copy"><strong>' + title + '</strong>' + (detail ? '<small>' + detail + '</small>' : '') +
      '</span><span class="capture-arrow">' + icon('next') + '</span>';
    openDialog('<header class="sheet-head"><h2 id="dialog-title" tabindex="-1">添加药品</h2>' +
      button('dismiss', '', '取消', 'text') + '</header><div class="capture-options">' +
      '<label class="capture-option file-action">' + option('camera', '拍照识别', '拍摄处方或药盒') +
      '<input type="file" accept="image/*" capture="environment" data-photo="scan" aria-label="拍照识别"></label>' +
      '<label class="capture-option file-action">' + option('photo', '从相册选择') +
      '<input type="file" accept="image/*" data-photo="scan" aria-label="从相册选择"></label>' +
      '<button class="capture-option" type="button" data-action="add-manual">' + option('edit', '手动填写') +
      '</button></div><div id="capture-progress" role="status"></div><div class="capture-recovery" hidden></div>' +
      '<div class="capture-tools">' + button('capture-example', 'prescription', '试用示例处方', 'text') +
      button('capture-example', 'example-a', '试用示例药盒', 'text') + '</div>', 'capture');
  }

  async function recognize(file) {
    const status = dialog.querySelector('#capture-progress');
    const run = ++captureSequence;
    status.classList.remove('capture-error');
    status.textContent = '正在识别药品照片…';
    try {
      const found = await photos.recognize(file);
      if (!dialog.open || run !== captureSequence) return;
      const startDate = today();
      if (found.kind === 'prescription') {
        if (builder.sourcePhoto === found.image && builder.items.some(item => item.source === 'ocr')) {
          status.textContent = '这张处方已带入，可以返回核对用法。';
          return;
        }
        builder.sourcePhoto = found.image;
        builder.title ||= '本次处方用药';
        builder.items.push(...found.items.map(item => ({...item, startDate,
          endDate: item.days ? shiftDate(startDate, item.days - 1) : ''})));
        dialog.close();
        render();
        toast('已带入 ' + found.items.length + ' 种药，请核对');
        return;
      }
      const med = medicationFromPackage(found);
      showMedEditor(med, null, med.dose ? '已从药品资料带入每次用量，请核对。' : '已按剂型带入单位，请补充每次用量。');
    } catch (error) {
      if (!dialog.open || run !== captureSequence) return;
      status.classList.add('capture-error');
      status.innerHTML = '<strong>这张照片没能识别</strong><p>' + escapeHtml(error.image
        ? '可以换一张清楚的处方或药盒照片。' : error.message || '可以换张照片，或手动填写。') + '</p>';
      const options = dialog.querySelector('.capture-options');
      const recovery = dialog.querySelector('.capture-recovery');
      options.hidden = true;
      dialog.querySelector('.capture-tools').hidden = true;
      recovery.innerHTML = button('capture-reset', '', '换张照片', 'strong') +
        (error.image ? button('capture-fill', '', '保留照片并手动填写', 'text') : button('add-manual', '', '手动填写', 'text'));
      recovery.hidden = false;
      const usePhoto = recovery.querySelector('[data-action="capture-fill"]');
      if (usePhoto) usePhoto.photo = error.image;
      recovery.querySelector('[data-action="capture-reset"]').focus({preventScroll: true});
    }
  }

  function medicationFromPackage(found) {
    const drug = api.catalog().find(item => item.id === found.drugId && item.name === found.name);
    const labelUnit = drug?.unit?.trim();
    const hasLabelDose = labelUnit && Number.isFinite(drug.dose) && drug.dose > 0;
    const {formUnit, ...med} = found;
    return {...med, startDate: today(), dose: hasLabelDose ? drug.dose : '', unit: hasLabelDose ? labelUnit : formUnit};
  }

  function handleDoseCheck(planId, time, direct) {
    const slots = daySlots(selectedDate);
    const item = slots.find(slot => slot.time === time)?.items.find(row => row.planId === planId);
    if (!item) return;
    const compact = selectedDate === today();
    const timing = doseTiming(time, currentDoseTime(slots), compact);
    if (direct && item.checked) {
      render();
      return;
    }
    if (direct && timing === 'due') {
      api.check(pid, planId, selectedDate, time, 'taken');
      render();
      toast('已打卡');
      return;
    }
    const title = item.outcome ? '修改用药记录' : checkinCopy[timing].title;
    openDialog('<section data-time="' + escapeHtml(time) + '" data-date="' + escapeHtml(selectedDate) + '">' +
      '<header class="sheet-head"><h2 id="dialog-title">' + title + '</h2>' + (compact ? closeSheetButton('取消记录') : '') +
      '</header><div class="plan-source"><strong>' + escapeHtml(item.name) + '</strong><p>' +
      escapeHtml(simpleDate(selectedDate) + ' · ' + time + ' · ' + item.dose + ' ' + item.unit) + '</p></div>' +
      '<div class="check-options">' + button('take', planId, '已服用', 'strong') +
      button('skip', planId, '未服用') + (compact ? '' : button('dismiss', '', '取消', 'text')) +
      '</div></section>', compact ? 'dose-check' : '');
  }

  function showImage(id, time) {
    const med = id.startsWith('draft:') ? builder.items[Number(id.slice(6))]
      : (time && daySlots(selectedDate).find(slot => slot.time === time)?.items.find(item => item.planId === id)) ||
        api.get(pid).plans.find(item => item.id === id && inScope(item));
    if (!med || !medImage(med)) return;
    showFullImage(med.name + '药品图', medImage(med));
  }

  function showFullImage(title, image) {
    openDialog('<h2 id="dialog-title">' + escapeHtml(title) + '</h2><img class="full-med-image" src="' +
      escapeHtml(image) + '" alt="' + escapeHtml(title) + '"><div class="dialog-foot">' +
      button('dismiss', '', '关闭') + '</div>');
  }

  function addUploadFiles(files, example = false) {
    for (const file of files) {
      if ((!example && !/\.(jpe?g|png|pdf)$/i.test(file.name)) || builder.files.length >= 10) continue;
      if (builder.files.some(entry => entry.file.name === file.name && entry.file.size === file.size && entry.file.lastModified === file.lastModified)) continue;
      builder.files.push({file, image: file.type.startsWith('image/') ? URL.createObjectURL(file) : ''});
    }
    render();
  }

  function releaseUploads() {
    builder.files.forEach(entry => { if (entry.image) URL.revokeObjectURL(entry.image); });
    builder.files = [];
  }

  function reviewUpload() {
    builder.fromUpload = true;
    switchView('setup');
    content.querySelector('.setup-heading h2').focus();
  }

  async function recognizeUploads() {
    const current = builder;
    const status = content.querySelector('#med-upload-status');
    const recognizeButton = content.querySelector('[data-action="recognize-upload"]');
    if (!current.files.length || current.recognizing) return;
    current.recognizing = true;
    recognizeButton.disabled = true;
    status.textContent = '正在识别处方…';
    const results = await Promise.allSettled(current.files.map(({file}) => photos.recognize(file)));
    current.recognizing = false;
    if (builder !== current || view !== 'upload') return;
    const recognized = results.flatMap(result => result.status === 'fulfilled' ? [result.value] : []);
    if (!recognized.length) {
      content.querySelector('[data-action="recognize-upload"]').disabled = false;
      content.querySelector('#med-upload-status').textContent = '未识别到用药信息，请换一份材料或手动填写。';
      return;
    }
    const startDate = today();
    const prescription = recognized.find(item => item.kind === 'prescription');
    builder.sourcePhoto = prescription?.image;
    builder.title ||= prescription ? '本次处方用药' : '';
    builder.items.push(...recognized.flatMap(found => found.kind === 'prescription' ? found.items.map(item => ({...item, startDate,
      endDate: item.days ? shiftDate(startDate, item.days - 1) : ''})) : [medicationFromPackage(found)]));
    releaseUploads();
    reviewUpload();
    if (recognized.length < results.length) toast('部分材料未识别，可补充录入');
  }

  function saveBuilder() {
    try {
      const items = builder.items.map(item => ({...item, serviceId: item.serviceId || builder.serviceId}));
      api.confirmTreatment(pid, {id: builder.id, name: builder.title.trim() || '我的用药计划', items});
      releaseUploads();
      switchView(miniapp || builder.id ? 'plans' : 'daily');
      toast('用药计划已保存');
    } catch (error) { content.querySelector('#setup-error').textContent = error.message; }
  }

  function confirmDuplicates() {
    openDialog('<h2 id="dialog-title">确认同名用药</h2><p class="dialog-desc">当前服务已有同名用药，请核对是否重复添加。</p>' +
      '<div class="dialog-foot">' + button('remove-duplicates', '', '移除重复项') +
      button('keep-duplicates', '', '仍需保留添加', 'strong') + '</div>');
  }

  function restoreEdit() {
    if (!editBeforeDelete) { dialog.close(); return; }
    const {form, scrollTop} = editBeforeDelete;
    editBeforeDelete = undefined;
    dialog.dataset.kind = 'editor';
    dialog.replaceChildren(form);
    form.querySelector('.editor-fields').scrollTop = scrollTop;
    form.querySelector('[data-action="request-delete-med"]').focus({preventScroll: true});
  }

  document.addEventListener('click', async event => {
    const tab = event.target.closest('[data-view]');
    if (tab) { switchView(tab.dataset.view); return; }
    const control = event.target.closest('button[data-action]');
    if (!control) return;
    const {action, id} = control.dataset;
    try {
      switch (action) {
        case 'new-plan': beginMedicationPlan(); return;
        case 'append-medication': openBuilder('manual', id); showAddOptions(); return;
        case 'new-from-receipt': openBuilder('receipt'); return;
        case 'cancel-setup': releaseUploads(); switchView(builder.returnView); return;
        case 'sample-upload': if (!builder.recognizing) addUploadFiles([photos.demoFile(id)], true); return;
        case 'remove-upload': {
          if (builder.recognizing) return;
          const [removed] = builder.files.splice(Number(id), 1);
          if (removed?.image) URL.revokeObjectURL(removed.image);
          render();
          return;
        }
        case 'manual-upload':
          if (builder.recognizing) return;
          releaseUploads(); reviewUpload(); showMedEditor({source: 'manual'}, null); return;
        case 'recognize-upload': await recognizeUploads(); return;
        case 'remove-duplicates': {
          const duplicates = duplicateIndexes();
          builder.items = builder.items.filter((med, index) => !duplicates.has(index));
          dialog.close(); render(); return;
        }
        case 'keep-duplicates': dialog.close(); saveBuilder(); return;
        case 'dismiss': dialog.close(); return;
        case 'add-medication':
        case 'capture-reset': showAddOptions(); return;
        case 'add-manual': showMedEditor({source: 'manual'}, null); return;
        case 'capture-example': await recognize(photos.demoFile(id)); return;
        case 'capture-fill': showMedEditor({source: 'manual', image: control.photo}, null); return;
        case 'view-prescription':
          showFullImage('处方照片', builder.sourcePhoto);
          return;
        case 'edit-draft': showMedEditor(builder.items[Number(id)], {index: Number(id)}); return;
        case 'remove-draft': builder.items.splice(Number(id), 1); render(); return;
        case 'edit-med': {
          const med = api.get(pid).plans.find(item => item.id === id && inScope(item));
          if (med) showMedEditor(med, {activeId: id});
          return;
        }
        case 'request-delete-med': {
          const form = dialog.querySelector('#med-form');
          editBeforeDelete = {form, scrollTop: form.querySelector('.editor-fields').scrollTop};
          openDialog('<h2 id="dialog-title" tabindex="-1">删除该条用药？</h2><p class="dialog-desc">删除后会停止这条用药的后续提醒。</p>' +
            '<div class="dialog-foot">' + button('return-to-edit', id, '取消') + button('delete-med', id, '删除', 'strong med-delete-confirm') + '</div>');
          return;
        }
        case 'return-to-edit': restoreEdit(); return;
        case 'delete-med':
          api.deleteMedication(pid, id); editBeforeDelete = undefined; dialog.close(); render(); toast('已删除用药'); return;
        case 'image': showImage(id, control.closest('[data-time]')?.dataset.time); return;
        case 'choose-frequency': openFrequencyPicker(); return;
        case 'choose-unit': openUnitPicker(); return;
        case 'toggle-period':
          if (expandedPeriods.has(id)) expandedPeriods.delete(id);
          else expandedPeriods.add(id);
          break;
        case 'open-reminder': showReminder(id); return;
        case 'check-current':
        case 'check':
          handleDoseCheck(id, control.closest('[data-time]').dataset.time, action === 'check-current');
          return;
        case 'take':
        case 'skip': {
          const outcome = action === 'take' ? 'taken' : 'skipped';
          const time = control.closest('[data-time]').dataset.time;
          const date = control.closest('[data-date]')?.dataset.date || selectedDate;
          api.check(pid, id, date, time, outcome);
        const compact = dialog.open && dialog.dataset.kind === 'dose-check';
          if (dialog.open && !reminderSlot) dialog.close();
          render();
        if (compact) {
          dialogOrigin = document.getElementById('slot-' + time)
            ?.querySelector('.dose-check-trigger[data-id="' + CSS.escape(id) + '"]');
        }
          toast('已记录为' + outcomeName(outcome));
          return;
        }
        case 'take-group': {
          const date = control.closest('[data-date]')?.dataset.date || selectedDate;
          const slot = daySlots(date).find(group => group.time === id);
          if (!slot) return;
          const scheduled = dialog.contains(control) && reminderSlot?.scheduled;
          const recorded = api.checkGroup(pid, date, id, slot.items.filter(item => !scheduled || item.remindersEnabled).map(item => item.planId));
          render();
          if (recorded.length) toast('已记录 ' + recorded.length + ' 种药');
          return;
        }
        case 'history': selectedDate = shiftDate(today(), -1); break;
        case 'today': selectedDate = today(); break;
        default: return;
      }
      render();
    } catch (error) { toast(error.message); }
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    syncModuleNavigation();
    if (frequencyDialog.open) frequencyDialog.close();
    if (unitDialog.open) unitDialog.close();
    captureSequence += 1;
    editBeforeDelete = undefined;
    reminderSlot = undefined;
    (visiblePeriodControl(dialogOrigin) || content).focus({preventScroll: true});
  });
  dialog.addEventListener('cancel', event => {
    if (!editBeforeDelete) return;
    event.preventDefault();
    restoreEdit();
  });
  unitDialog.querySelector('[data-unit-cancel]').addEventListener('click', () => unitDialog.close());
  unitDialog.addEventListener('close', () => {
    if (!dialog.open || unitDialog.open) return;
    const trigger = dialog.querySelector('.unit-trigger');
    trigger?.setAttribute('aria-expanded', 'false');
    trigger?.focus({preventScroll: true});
  });
  unitOptions.addEventListener('click', event => {
    const option = event.target.closest('[data-unit]');
    if (option) chooseUnit(option.dataset.unit);
  });
  customUnitForm.addEventListener('submit', event => {
    event.preventDefault();
    const unit = customUnitInput.value.trim();
    if (unit) chooseUnit(unit);
    else {
      customUnitInput.value = '';
      customUnitInput.reportValidity();
    }
  });
  frequencyDialog.querySelector('[data-frequency-cancel]').addEventListener('click', () => frequencyDialog.close());
  frequencyDialog.addEventListener('close', () => {
    if (!dialog.open || frequencyDialog.open) return;
    const trigger = dialog.querySelector('.frequency-trigger');
    trigger?.setAttribute('aria-expanded', 'false');
    trigger?.focus({preventScroll: true});
  });
  frequencyForm.addEventListener('change', () => { confirmFrequency.disabled = !frequencyOptions.querySelector(':checked'); });
  frequencyForm.addEventListener('submit', event => {
    event.preventDefault();
    const selected = new FormData(frequencyForm).get('frequency-choice');
    const next = selected === 'legacy' ? editor.legacyFrequency : api.frequencies.find(choice => choice.id === selected);
    if (!next) return;
    const fields = new FormData(dialog.querySelector('#med-form'));
    if (editor.frequency.intervalHours) {
      editor.firstTime = fields.get('firstTime') || '';
    } else {
      editor.dailyTimes = fields.getAll('doseTime').map((time, index) => {
        const previous = editor.dailyTimes[index];
        return {time, preset: previous?.preset && previous.time === time};
      });
      if (editor.frequency.count) editor.dailyTimesByCount.set(editor.frequency.count, editor.dailyTimes);
    }
    const enteredTimes = editor.dailyTimes.filter(entry => entry.time && !entry.preset);
    if (next.intervalHours) {
      editor.firstTime ||= enteredTimes.map(entry => entry.time).sort()[0] || defaultFirstTime;
    } else {
      const previous = editor.dailyTimesByCount.get(next.count) ??
        (enteredTimes.length ? enteredTimes : editor.firstTime ? [{time: editor.firstTime, preset: false}] : []);
      editor.dailyTimes = fillReminderTimes(next, previous);
    }
    editor.frequency = next;
    updateReminderFields();
    dialog.querySelector('#med-error').textContent = '';
    frequencyDialog.close();
  });
  dialog.addEventListener('input', event => {
    const {name, value} = event.target;
    if (name === 'firstTime' || name === 'doseTime') {
      event.target.closest('.time-chip').querySelector('.time-chip-value').textContent = value || '选择时间';
    }
    if (name === 'firstTime') {
      const preview = dialog.querySelector('.interval-preview');
      preview.innerHTML = intervalPreview(editor.frequency, value);
    }
  });
  dialog.addEventListener('change', async event => {
    const input = event.target;
    const file = input.files?.[0];
    if (!file || !input.dataset.photo) return;
    input.value = '';
    if (input.dataset.photo === 'scan') { await recognize(file); return; }
    const current = editor;
    try {
      const image = await photos.thumbnail(file);
      if (editor !== current || !dialog.open) return;
      current.med = {...current.med, image};
      dialog.querySelector('.editor-identity > .med-photo').outerHTML = thumbnail(current.med);
      dialog.querySelector('.editor-image-action').firstChild.textContent = '更换药品图';
    } catch (error) {
      if (editor === current && dialog.open) dialog.querySelector('#med-error').textContent = error.message;
    }
  });
  dialog.addEventListener('submit', event => {
    if (event.target.id === 'med-service-form') {
      event.preventDefault();
      const serviceId = new FormData(event.target).get('service');
      if (serviceById.has(serviceId)) { dialog.close(); openUpload(serviceId); }
      return;
    }
    if (event.target.id !== 'med-form') return;
    event.preventDefault();
    const fields = new FormData(event.target);
    const startDate = fields.get('start');
    const days = Number(fields.get('days'));
    const {frequency} = editor;
    const firstTime = fields.get('firstTime') || '';
    const times = frequency.intervalHours ? api.intervalTimes(frequency.id, firstTime) : fields.getAll('doseTime').sort();
    const next = {...editor.med, name: fields.get('drugName').trim(), dose: Number(fields.get('dose')),
      unit: fields.get('unit').trim(), frequency: frequency.id, firstTime, times, startDate,
      endDate: miniapp ? fields.get('end') : days ? shiftDate(startDate, days - 1) : ''};
    if (miniapp) {
      next.meal = fields.get('meal');
      next.specification = fields.get('specification');
      if (editor.target?.activeId) next.remindersEnabled = fields.has('enabled');
    }
    try {
      if (!next.unit) {
        dialog.querySelector('.unit-trigger').focus();
        throw Error('请选择或填写用量单位。');
      }
      if (!next.name || next.dose <= 0) throw Error('请填写药品名称和有效的用量。');
      if (!frequency.count) {
        dialog.querySelector('.frequency-trigger').focus();
        throw Error('请选择用药频次。');
      }
      if (days && !/^\d{4}-\d\d-\d\d$/.test(next.endDate)) throw Error('请填写有效的用药天数。');
      if (next.endDate && next.endDate < startDate) throw Error('结束日期不能早于开始日期。');
      if (new Set(times).size !== times.length) throw Error('同一种药的提醒时间不能重复。');
      if (editor.target?.activeId) {
        const saved = api.updateMedication(pid, editor.target.activeId, next);
        toast(saved.remindersEnabled === false ? '已关闭服药提醒' :
          saved.effectiveDate > today() ? simpleDate(saved.effectiveDate) + ' 起按新计划提醒' : '已保存用药计划');
      } else if (editor.target) builder.items[editor.target.index] = next;
      else builder.items.push(next);
      dialog.close();
      render();
    } catch (error) { dialog.querySelector('#med-error').textContent = error.message; }
  });

  content.addEventListener('input', event => {
    if (event.target.name === 'treatmentName') builder.title = event.target.value;
  });
  content.addEventListener('change', event => {
    const field = event.target;
    if (field.id === 'med-upload' && !builder.recognizing) addUploadFiles(field.files);
    if (field.id === 'history-date' && field.value && field.checkValidity()) {
      selectedDate = field.value;
      render();
      content.querySelector('#history-date, [data-action="history"]')?.focus({preventScroll: true});
    }
  });
  content.addEventListener('submit', event => {
    if (event.target.id !== 'receipt-form') return;
    event.preventDefault();
    if (miniapp && duplicateIndexes().size) confirmDuplicates();
    else saveBuilder();
  });

  const gesture = window.MobileSwipeBack;
  gesture?.install({
    surface: document.querySelector('.med-app'),
    back() {
      if (unitDialog.open) return gesture.click(unitDialog, '[data-unit-cancel]');
      if (frequencyDialog.open) return gesture.click(frequencyDialog, '[data-frequency-cancel]');
      if (dialog.open) {
        if (editBeforeDelete) return gesture.click(dialog, '[data-action="return-to-edit"]');
        if (!gesture.click(dialog, '[data-action="dismiss"]')) dialog.close();
        return true;
      }
      if (gesture.click(content, '[data-action="cancel-setup"], [data-action="today"]')) return true;
      if (!embedded) return gesture.click(medHead, '.med-back');
      if (!miniapp) return false;
      window.parent.postMessage({type: 'patient-miniapp:medication-back'},
        location.protocol === 'file:' ? '*' : location.origin);
      return true;
    }
  });

  window.addEventListener('pageshow', () => { if (!dialog.open && !['setup', 'upload'].includes(view)) render(); refreshClock(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshClock(); });
  window.addEventListener('storage', () => { if ((!dialog.open || reminderSlot) && !['setup', 'upload'].includes(view)) render(); });
  window.setInterval(refreshClock, 15000);
  if (previewScene === 'active') {
    const items = api.get(pid).orders.map(order => {
      const draft = api.receive(pid, order.id);
      return {...draft, planId: draft.id};
    });
    api.confirmTreatment(pid, {name: '本次用药计划', items});
  }
  render();
})();
