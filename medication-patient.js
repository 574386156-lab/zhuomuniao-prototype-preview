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
  const routineDialog = document.getElementById('med-routine-dialog');
  const routineForm = routineDialog.querySelector('form');
  const dosageDialog = document.getElementById('med-dosage-dialog');
  const dosageFormElement = dosageDialog.querySelector('form');
  const dosageOptions = dosageDialog.querySelector('.dosage-options');
  const confirmDosage = dosageFormElement.querySelector('[type="submit"]');
  const mealDialog = document.getElementById('med-meal-dialog');
  const mealForm = mealDialog.querySelector('form');
  const mealOptions = mealDialog.querySelector('.meal-options');
  const confirmMeal = mealForm.querySelector('[type="submit"]');
  const timeDialog = document.getElementById('med-time-dialog');
  const timeForm = timeDialog.querySelector('form');
  const timeHours = timeDialog.querySelector('[data-time-hours]');
  const timeMinutes = timeDialog.querySelector('[data-time-minutes]');
  const timePreview = timeDialog.querySelector('[data-time-preview]');
  let timePickerCallback = null;
  let timePickerHour = '08';
  let timePickerMinute = '00';
  const dateDialog = document.getElementById('med-date-dialog');
  const dateForm = dateDialog.querySelector('form');
  const dateYears = dateDialog.querySelector('[data-date-years]');
  const dateMonths = dateDialog.querySelector('[data-date-months]');
  const dateDays = dateDialog.querySelector('[data-date-days]');
  const datePreview = dateDialog.querySelector('[data-date-preview]');
  let datePickerCallback = null;
  let datePickerValue = {year: 2026, month: 1, day: 1};
  const notice = document.getElementById('med-notice');
  const reminder = document.getElementById('dose-notification');
  const tabs = document.querySelector('.med-tabs');
  const medHead = document.querySelector('.med-head');
  const addPlanFooter = document.getElementById('med-add-plan-footer');
  const miniapp = params.get('from') === 'patient-miniapp';
  const v2Embed = params.get('embed') === 'v2';
  if (v2Embed) document.body.classList.add('v2-med-embed');
  const patientHome = miniapp || params.get('from') === 'patient-prototype';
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
  } else if (patientHome) {
    services = [
      {id: 'weight', name: '糖脂减重', joinedAt: '2026-11-12'},
      {id: 'lung', name: '肺癌随访', joinedAt: '2026-11-20'},
      {id: 'general', name: '慢病管理', joinedAt: '2026-11-25'}
    ];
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
  const sourceName = source => ({prescription: '处方带入', instructions: '处方带入', manual: '手动添加', ocr: '拍照录入'})[source] || '';
  const formatAmount = value => Number.isInteger(value) ? String(value) : String(Math.round(value * 10) / 10);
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
  const routineStorageKey = 'zmn.prototype.medication.routine.v1';
  const mealChoices = ['餐前', '餐后'];
  const dosageForms = [
    {label: '液体剂型', unit: '瓶'},
    {label: '注射剂型', unit: '支'},
    {label: '输液剂', unit: '瓶'},
    {label: '眼用剂型', unit: '支'},
    {label: '散剂', unit: '袋'},
    {label: '浸出剂型', unit: '瓶'},
    {label: '片剂', unit: '片'},
    {label: '胶囊剂', unit: '粒'},
    {label: '丸剂剂型', unit: '丸'},
    {label: '软膏剂型', unit: '支'},
    {label: '硬膏剂型', unit: '贴'},
    {label: '栓剂', unit: '枚'},
    {label: '气雾剂', unit: '瓶'},
    {label: '长效制剂', unit: '支'},
    {label: '膜剂', unit: '张'},
    {label: '海绵剂', unit: '块'},
    {label: '其它剂型', unit: '个'}
  ];
  function dosageFormFor(med) {
    const matched = dosageForms.find(form => form.unit === med.unit);
    return matched || (med.unit ? {label: '其他', unit: med.unit} : dosageForms[0]);
  }
  const routineSlots = [['morning', '早晨'], ['noon', '午间'], ['evening', '晚间'], ['night', '睡前']];
  const defaultRoutine = {morning: '08:00', noon: '13:00', evening: '20:00', night: '22:00'};
  function loadRoutine() {
    try {
      const stored = JSON.parse(window.localStorage.getItem(routineStorageKey) || 'null');
      if (stored && routineSlots.every(([key]) => /^\d{2}:\d{2}$/.test(stored[key] || ''))) return stored;
    } catch {}
    return {...defaultRoutine};
  }
  let globalRoutine = loadRoutine();
  function routineTimes(frequency) {
    const count = frequency?.count || 0;
    const keys = [['morning'], ['morning', 'evening'], ['morning', 'noon', 'evening'], ['morning', 'noon', 'evening', 'night']][count - 1];
    return keys ? keys.map(key => globalRoutine[key]).sort() : [];
  }
  const doseUnits = ['片', '克', '毫克', '毫升', 'IU', '杯', '揿', '粒', '颗', '袋',
    '支', '瓶', '滴', '匙', '喷', '吸', '包', '微克'];

  let view = 'daily';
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
  let calendarExpanded = false;
  let calendarMonth = selectedDate.slice(0, 7);
  let productPlanId;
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
    if (next === 'daily') {
      selectedDate = today();
      calendarExpanded = false;
    }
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

  function renderQuickCreate(receipts) {
    if (!receipts.count) return '';
    const catalog = new Map(api.catalog().map(drug => [drug.id, drug]));
    const items = receipts.drafts.concat(receipts.orders.map(order => {
      const drug = catalog.get(order.drugId);
      return {...drug, drugId: order.drugId, quantity: order.quantity,
        source: order.prescription ? 'prescription' : 'instructions'};
    }));
    return '<section class="quick-create"><header class="quick-create-head"><h2>快速创建今日用药计划</h2>' +
      '<p>您有 ' + receipts.count + ' 种新签收的药品，可直接加入计划</p></header>' +
      '<div class="quick-create-list">' + items.map(item => '<article class="quick-create-item">' + thumbnail(item) +
        '<div class="quick-create-copy"><h3>' + escapeHtml(item.name) + '</h3>' +
        (item.quantity && item.unit ? '<p>' + escapeHtml(item.quantity + ' ' + item.unit) + '</p>' : '') +
        '</div></article>').join('') + '</div>' +
      button('new-from-receipt', '', '一键生成用药计划', 'strong quick-create-cta') + '</section>';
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
        '<div class="flex-copy"><h3>' + escapeHtml(item.name) + '</h3>' +
        (item.quantity && item.unit ? '<p>' + escapeHtml(item.quantity + ' ' + item.unit) + '</p>' : '') +
        '</div></article>').join('') + '</div>' +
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
    if (!patientHome || !services.length) { openBuilder('manual'); return; }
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
    return api.day(pid, date).map(slot => ({...slot,
      items: slot.items.filter(item => inScope(item) && item.remindersEnabled !== false)})).filter(slot => slot.items.length);
  }

  function scheduleSummary(med, compact = false) {
    const frequency = api.frequencyFor(med);
    if (!frequency.count || !med.dose || !med.unit) return '<p class="unverified-medication">待核对用量和提醒时间</p>';
    const dose = '每次 ' + med.dose + ' ' + med.unit;
    const course = med.endDate ? courseDays(med.startDate, med.endDate) + ' 天' : '持续提醒';
    const summary = compact ? '<div class="med-regimen">' + [dose, frequency.label, med.meal].filter(Boolean)
      .map(value => '<span>' + escapeHtml(value) + '</span>').join(' · ') + '</div>'
      : '<p>' + escapeHtml([dose, frequency.label, med.meal, course].filter(Boolean).join(' · ')) + '</p>';
    if (compact) {
      const times = frequency.intervalHours
        ? intervalTimeEntries(frequency, med.firstTime).map(entry => (entry.nextDay ? '次日 ' : '') + entry.time)
        : med.times;
      return summary + '<div class="plan-times plan-times-inline"><span class="plan-times-label">提醒</span>' +
        '<span class="plan-times-labels">' + times.map(time => '<span>' + escapeHtml(time) + '</span>').join('<i>/</i>') +
        '</span></div>';
    }
    return summary + (frequency.intervalHours
      ? '<div class="plan-times">' + intervalPreview(frequency, med.firstTime) + '</div>'
      : '<div class="plan-times">' + med.times.map(time => '<time>' + escapeHtml(time) + '</time>').join('') + '</div>');
  }

  function medicationSteps(step) {
    return '<ol class="med-steps" aria-label="添加用药步骤"><li' + (step === 1 ? ' aria-current="step"' : '') +
      '><span class="med-step-number" aria-hidden="true">' + (step === 2 ? icon('check') : '1') + '</span>上传处方</li><li' +
      (step === 2 ? ' aria-current="step"' : '') + '><span class="med-step-number" aria-hidden="true">2</span>确认药品</li></ol>';
  }

  function renderUpload() {
    return '<div class="setup-heading"><div class="heading-main">' + button('cancel-setup', '', '‹ 返回', 'text') +
      '</div><h2>添加用药</h2></div>' + medicationSteps(1) +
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
    const editing = builder.id ? '向计划添加药品' : (builder.returnView === 'cabinet' ? '添加药品' : '新建用药计划');
    const backButton = button('cancel-setup', '', '‹ 返回', 'text');
    const duplicates = miniapp ? duplicateIndexes() : new Set();
    const items = builder.items.map((med, index) => '<article class="card setup-plan"><header>' +
      thumbnail(med, 'draft:' + index) + '<div class="flex-copy"><h3>' + escapeHtml(med.name) + '</h3></div>' +
      button('edit-draft', index, '编辑用法', 'text') + '</header>' +
      (duplicates.has(index) ? '<p class="unverified-medication">当前服务已有同名用药</p>' : '') + scheduleSummary(med) +
      '<div class="plan-item-foot"><span>' + simpleDate(med.startDate) + ' 开始' +
      (med.endDate ? ' · ' + simpleDate(med.endDate) + ' 结束' : '') + '</span>' +
      button('remove-draft', index, '移除', 'quiet') + '</div></article>').join('');
    return '<div class="setup-heading">' + (miniapp ? '<div class="heading-main">' + backButton + '</div>' : backButton) +
      '<h2 tabindex="-1">' + (miniapp && builder.fromUpload ? '确认药品与提醒' : editing) +
      '</h2></div>' + (miniapp && builder.fromUpload ? medicationSteps(2) : '') + '<form id="receipt-form">' +
      '<label class="form-field plan-name">计划名称<input name="treatmentName" maxlength="40" value="' +
      escapeHtml(builder.title) + '" placeholder="例如：本周用药"></label>' +
      (builder.sourcePhoto ? '<div class="capture-review"><p>已带入处方信息，请逐项核对用法。</p>' +
        button('view-prescription', '', '查看处方', 'text') + '</div>' : '') +
      '<div class="section-title builder-tools"><h3>计划药品</h3>' + button('add-medication', '', '＋ 添加药品', 'text') + '</div>' +
      '<div class="group setup-items">' + items + '</div>' +
      '<div class="setup-actions"><p id="setup-error" role="alert"></p><button type="submit" class="med-btn strong"' +
      (!builder.items.length ? ' disabled' : '') + '>' + (builder.id ? '保存到计划' : builder.returnView === 'cabinet' ? '保存并开启提醒' : '保存计划并开启提醒') + '</button></div></form>';
  }

  function renderPlans(treatments, signed) {
    if (!patientHome) {
      const groups = treatments.map(group => '<section class="card treatment-card"><header class="treatment-head">' +
        '<div class="flex-copy"><h3>' + escapeHtml(group.name) + '</h3><p>' + group.plans.length + ' 种药</p></div>' +
        (group.id ? button('append-medication', group.id, '添加药品', 'text') : '') + '</header>' +
        group.plans.map(med => '<article class="treatment-med"><header>' + thumbnail(med, med.id) +
          '<div class="flex-copy"><h3>' + escapeHtml(med.name) + '</h3></div>' +
          (med.endDate && med.endDate < today() ? '<span class="status">已结束</span>'
            : med.remindersEnabled === false ? '<span class="status">已停止</span>'
            : button('edit-med', med.id, '编辑用法', 'text')) +
          '</header>' + scheduleSummary(med) + '<p>' + simpleDate(med.startDate) + ' 开始' +
          (med.endDate ? ' · ' + simpleDate(med.endDate) + ' 结束' : '') +
          (med.effectiveDate > today() && med.effectiveDate > med.startDate ? ' · ' + simpleDate(med.effectiveDate) + ' 起按新计划提醒' : '') +
          '</p></article>').join('') + '</section>').join('');
      return '<header class="page-head heading-main"><h2>用药计划</h2></header>' +
        (groups || renderSigned(signed) ||
          '<div class="empty"><span class="med-empty-icon">' + icon('pill') + '</span><h3>还没有用药计划</h3></div>');
    }
    const plans = treatments.flatMap(group => group.plans);
    return '<header class="page-head heading-main"><h2>用药计划</h2></header>' + renderStockFloor(api.get(pid)) +
      planSectionsHtml(plans, signed);
  }

  function planSectionsHtml(plans, signed, emptyHeading = '还没有用药计划', emptyClass = '') {
    const [active, finished] = [[], []];
    plans.forEach(plan => {
      (plan.remindersEnabled === false || (plan.endDate && plan.endDate < today()) ? finished : active).push(plan);
    });
    const card = med => miniPlanCard(med, '提醒已结束');
    const activeGroupId = active.find(plan => plan.treatmentId)?.treatmentId;
    const activeAction = activeGroupId ? button('append-medication', activeGroupId, '添加用药', 'text') : '';
    const section = (heading, items, className = '', action = '') => items.length
      ? '<section class="miniapp-med-list ' + className + '"><header class="plan-section-head"><h2>' + heading +
        '</h2>' + action + '</header>' + items.map(card).join('') + '</section>' : '';
    const empty = !active.length && !finished.length
      ? '<div class="empty' + emptyClass + '"><span class="med-empty-icon">' + icon('pill') +
        '</span><h3>' + emptyHeading + '</h3></div>' : '';
    return section('提醒进行中（' + active.length + '）', active, '', activeAction) +
      section('提醒已结束（' + finished.length + '）', finished, 'finished') +
      renderSigned(signed) + empty;
  }

  function miniPlanCard(med, stoppedLabel = '已停止提醒') {
    const frequency = api.frequencyFor(med);
    const complete = frequency.count && med.dose && med.unit;
    const tags = complete
      ? ['每次 ' + formatAmount(Number(med.dose)) + ' ' + med.unit, frequency.label, med.meal, med.specification].filter(Boolean)
      : ['用法待核对'];
    const times = complete ? (frequency.intervalHours
      ? intervalPreview(frequency, med.firstTime)
      : med.times.map(time => '<time>' + escapeHtml(time) + '</time>').join('')) : '';
    return '<article class="miniapp-med-card plan-list-card"><header><h3>' + escapeHtml(med.name) + '</h3>' +
      button('edit-med', med.id, '修改', 'text med-plan-edit', 'next') + '</header>' +
      '<div class="plan-tags">' + tags.map(tag => '<span>' + escapeHtml(tag) + '</span>').join('') + '</div>' +
      (times ? '<div class="plan-time-block"><span class="plan-time-label">提醒时间</span>' +
        '<div class="plan-times">' + times + '</div></div>' : '') +
      '<footer><div class="med-plan-period">' + icon('today') + '<span>' + simpleDate(med.startDate) +
      (med.endDate ? ' 至 ' + simpleDate(med.endDate) : ' 起') + '</span>' +
      (med.remindersEnabled === false ? '<span class="med-plan-stopped">' + stoppedLabel + '</span>' : '') +
      '</div></footer></article>';
  }

  function renderMiniappPlans(plans, signed) {
    const scoped = plans.filter(plan => plan.status === 'active' && inScope(plan));
    return '<header class="page-head heading-main"><h2>用药计划</h2></header>' + renderStockFloor(api.get(pid)) +
      planSectionsHtml(scoped, signed, '暂无用药记录', signed.count ? ' with-receipts' : '') +
      (services.length ? '<div class="miniapp-med-footer">' + button('new-plan', '', '＋ 新建用药计划', 'strong') + '</div>' : '');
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

  function timeDistance(target) {
    const minutes = Math.max(0, Math.round((target - Date.now()) / 60000));
    if (minutes < 1) return '马上到点';
    if (minutes < 60) return '还有 ' + minutes + ' 分钟';
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    return '还有 ' + hours + ' 小时' + (rest ? ' ' + rest + ' 分' : '');
  }

  function overdueLabel(time) {
    const [hours, minutes] = time.split(':').map(Number);
    const target = new Date();
    target.setHours(hours, minutes, 0, 0);
    const elapsed = Math.max(0, Math.round((Date.now() - target) / 60000));
    if (elapsed < 1) return '刚刚到点';
    if (elapsed < 60) return '超时 ' + elapsed + ' 分钟';
    const rest = elapsed % 60;
    return '超时 ' + Math.floor(elapsed / 60) + ' 小时' + (rest ? ' ' + rest + ' 分钟' : '');
  }

  function weekStartOf(date) {
    const day = new Date(date + 'T12:00:00');
    day.setDate(day.getDate() - day.getDay());
    return dateKey(day);
  }

  function miniMonthPanel() {
    const [year, month] = calendarMonth.split('-').map(Number);
    const first = new Date(year, month - 1, 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    const todayKey = today();
    const weekdays = ['日', '一', '二', '三', '四', '五', '六']
      .map(label => '<span class="mv-month-weekday" aria-hidden="true">' + label + '</span>').join('');
    let cells = '';
    for (let index = 0; index < 42; index++) {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      const date = dateKey(day);
      const classes = ['mv-month-day'];
      if (day.getMonth() !== month - 1) classes.push('is-outside');
      if (date === selectedDate) classes.push('is-selected');
      if (date === todayKey) classes.push('is-today');
      cells += '<button type="button" class="' + classes.join(' ') + '" data-action="pick-date" data-id="' + date + '"' +
        (date === selectedDate ? ' aria-current="date"' : '') + (date > todayKey ? ' disabled' : '') +
        ' aria-label="' + escapeHtml(simpleDate(date)) + '">' + Number(date.slice(8)) + '</button>';
    }
    return '<div class="mv-month-panel" id="mv-month-panel"><div class="mv-month-grid" role="group" aria-label="选择日期">' +
      weekdays + cells + '</div></div>';
  }

  function miniCalendar() {
    const todayKey = today();
    const currentMonth = todayKey.slice(0, 7);
    const start = weekStartOf(selectedDate);
    const currentStart = weekStartOf(todayKey);
    const monthAnchor = calendarExpanded ? calendarMonth + '-01' : selectedDate;
    const monthLabel = new Intl.DateTimeFormat('zh-CN', {year: 'numeric', month: 'long'})
      .format(new Date(monthAnchor + 'T12:00:00'));
    const weekCells = Array.from({length: 7}, (_, index) => shiftDate(start, index)).map(date => {
      const future = date > todayKey;
      const classes = ['mv-day'];
      if (date === selectedDate) classes.push('is-selected');
      if (date === todayKey) classes.push('is-today');
      if (future) classes.push('is-future');
      const weekdayLabel = weekday.format(new Date(date + 'T12:00:00'));
      const label = weekdayLabel.replace('周', '') || '日';
      return '<button type="button" class="' + classes.join(' ') + '" data-action="pick-date" data-id="' + date + '"' +
        (date === selectedDate ? ' aria-current="date"' : '') + (future ? ' disabled' : '') +
        ' aria-label="' + escapeHtml(simpleDate(date) + ' ' + weekdayLabel) + '"><span>' + escapeHtml(label) +
        '</span><strong>' + Number(date.slice(8)) + '</strong></button>';
    }).join('');
    const navigation = calendarExpanded
      ? '<button type="button" class="mv-cal-arrow mv-cal-prev" data-action="calendar-month" data-id="-1" aria-label="上个月">' +
        icon('next') + '</button><button type="button" class="mv-cal-arrow" data-action="calendar-month" data-id="1" aria-label="下个月"' +
        (calendarMonth >= currentMonth ? ' disabled' : '') + '>' + icon('next') + '</button>'
      : '<button type="button" class="mv-cal-arrow mv-cal-prev" data-action="pick-week" data-id="-7" aria-label="上一周">' +
        icon('next') + '</button><button type="button" class="mv-cal-arrow mv-cal-next" data-action="pick-week" data-id="7" aria-label="下一周"' +
        (start >= currentStart ? ' disabled' : '') + '>' + icon('next') + '</button>';
    return '<section class="mv-calendar"><div class="mv-cal-head"><button type="button" class="mv-cal-month" data-action="toggle-calendar" aria-expanded="' +
      calendarExpanded + '"><span>' + escapeHtml(monthLabel) + '</span>' + icon('down') +
      '</button><div class="mv-cal-actions">' + button('today', '', '今天', 'mv-today-btn') + navigation +
      '</div></div>' + (calendarExpanded ? miniMonthPanel()
        : '<div class="mv-week" role="group" aria-label="按日期查看用药">' + weekCells + '</div>') + '</section>';
  }

  function miniNextReminder() {
    const todayKey = today();
    const clock = localTime(new Date());
    let targetDate = todayKey;
    let targetSlot = daySlots(todayKey).find(slot => slot.time >= clock) || null;
    let tomorrow = false;
    if (!targetSlot) {
      const nextDate = shiftDate(todayKey, 1);
      const later = daySlots(nextDate);
      if (later.length) {
        targetDate = nextDate;
        targetSlot = later[0];
        tomorrow = true;
      }
    }
    if (!targetSlot) {
      return '<section class="hero is-empty"><div class="hero-eyebrow"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="8" cy="8" r="6.2"/><path d="M8 4.6V8l2.3 1.5"/></svg>下次用药提醒</div>' +
        '<h2>暂无用药提醒</h2><p class="hero-empty">创建用药计划后，会按设定时间提醒您。</p></section>';
    }
    const count = targetSlot.items.length;
    const names = targetSlot.items.map(item => item.name);
    const drugLine = count === 1 ? escapeHtml(names[0])
      : escapeHtml((count === 2 ? names : names.slice(0, 2)).join(' · ')) + (count > 2 ? ' 等 ' + count + ' 种药' : '');
    const countdown = tomorrow ? '明天' : timeDistance(new Date(targetDate + 'T' + targetSlot.time + ':00'));
    return '<button type="button" class="hero" data-action="open-v2-reminder-sheet" data-id="' + escapeHtml(targetSlot.time) +
      '" data-date="' + escapeHtml(targetDate) + '"><div class="hero-eyebrow"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="8" cy="8" r="6.2"/><path d="M8 4.6V8l2.3 1.5"/></svg>下次用药提醒</div>' +
      '<div class="hero-main"><div class="hero-time">' + escapeHtml(targetSlot.time) + '</div><div class="hero-rest">' + escapeHtml(countdown) + '</div></div>' +
      '<div class="hero-sub">' + drugLine + '</div>' +
      '<div class="hero-art" aria-hidden="true"><span class="spark s1"></span><span class="spark s2"></span><span class="spark s3"></span>' +
      '<div class="cap capsule"></div><div class="pill-yellow"></div></div></button>';
  }

  function miniDateSwitch() {
    const todayKey = today();
    const tomorrowKey = shiftDate(todayKey, 1);
    return '<div class="mv-date-switch" role="group" aria-label="查看用药日期">' +
      '<button type="button" class="' + (selectedDate === todayKey ? 'is-active' : '') + '" data-action="pick-date" data-id="' + todayKey + '">今天</button>' +
      '<button type="button" class="' + (selectedDate === tomorrowKey ? 'is-active' : '') + '" data-action="pick-date" data-id="' + tomorrowKey + '">明天</button>' +
      '</div>';
  }

  function miniPlanEntry() {
    const active = api.get(pid).plans.filter(plan => plan.status === 'active' && plan.remindersEnabled !== false && inScope(plan)).length;
    return '<button type="button" class="mv-plan-entry" data-action="v2-open-plan-tab"><span class="mv-plan-entry-icon">' +
      icon('plan') + '</span><span class="mv-plan-entry-copy"><strong>我的用药计划</strong><small>' + active +
      ' 个进行中的提醒计划 · 修改时间或新增药品</small></span><span class="mv-next-link">管理 ›</span></button>';
  }

  function mvDrugTone(name, index) {
    if (name.includes('奥利司他')) return '';
    if (name.includes('二甲双胍')) return ' blue';
    if (name.includes('氨溴索')) return ' yellow';
    if (name.includes('阿托伐')) return ' blue';
    return ['', ' blue', ' yellow'][index % 3];
  }

  function mvTimeline(slots) {
    if (!slots.length) return '';
    const plans = new Map(api.get(pid).plans.map(plan => [plan.id, plan]));
    let itemIndex = 0;
    return slots.slice().sort((first, second) => first.time.localeCompare(second.time)).map(slot => {
      const cards = slot.items.map(item => {
        const plan = plans.get(item.planId);
        const frequency = plan ? api.frequencyFor(plan) : null;
        const meal = plan?.meal || '';
        const scene = v2SceneCodeForDrug(item.name);
        const tone = mvDrugTone(item.name, itemIndex++);
        const toneClass = tone === ' blue' ? ' blue-bg' : tone === ' yellow' ? ' yellow-bg' : '';
        const desc = '每次 ' + escapeHtml(item.dose + ' ' + item.unit) +
          (frequency?.label ? ' · ' + escapeHtml(frequency.label) : '') +
          (meal ? ' · ' + escapeHtml(meal) : '');
        return '<div class="rec-card"><div class="rec-ico' + toneClass + '"><div class="capsule' + tone + '"></div></div>' +
          '<div class="rec-info"><div class="rec-name-row"><span class="rec-name">' + escapeHtml(item.name) + '</span>' +
          (scene ? '<span class="chip">' + escapeHtml(scene) + '</span>' : '') + '</div>' +
          '<div class="rec-desc">' + desc + '</div></div></div>';
      }).join('');
      return '<div class="rec" id="slot-' + escapeHtml(slot.time) + '" data-time="' + escapeHtml(slot.time) + '">' +
        '<div class="rec-time">' + escapeHtml(slot.time) + '</div>' +
        '<div class="rec-track"><span class="rec-dot"></span></div>' +
        '<div class="rec-cards">' + cards + '</div></div>';
    }).join('');
  }

  function mvRefFooter() {
    return '<div class="footer-card"><div class="check"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3.4 8.4 6.6 11.4 12.6 4.8"/></svg></div>' +
      '<div class="footer-text">按时用药，守护健康<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="#FFC94D" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 15.2s-5.6-3.3-5.6-7.2A3.1 3.1 0 0 1 9 5.6a3.1 3.1 0 0 1 5.6 2.4c0 3.9-5.6 7.2-5.6 7.2Z"/></svg></div>' +
      '<svg class="cat" viewBox="0 0 120 110" aria-hidden="true"><defs><linearGradient id="mvCatCream" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFDF8"/><stop offset="1" stop-color="#F4E9D6"/></linearGradient>' +
      '<linearGradient id="mvCatOrange" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFC98C"/><stop offset="1" stop-color="#F2A65C"/></linearGradient>' +
      '<linearGradient id="mvCatBody" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF6E6"/><stop offset="1" stop-color="#F6DFC0"/></linearGradient></defs>' +
      '<ellipse cx="68" cy="80" rx="42" ry="26" fill="url(#mvCatBody)"/><path d="M38 96c-8 0-14-4-14-9s6-8 14-8h60c8 0 14 3 14 8s-6 9-14 9H38Z" fill="#F3E3CB" opacity=".8"/>' +
      '<path d="M104 84c8 2 12 8 11 14-3-5-8-8-14-9" fill="url(#mvCatOrange)"/><ellipse cx="42" cy="96" rx="11" ry="7" fill="#FFFDF8"/><ellipse cx="96" cy="96" rx="11" ry="7" fill="#FFFDF8"/>' +
      '<path d="M39 96v4M45 96v4M93 96v4M99 96v4" stroke="#E4D2BA" stroke-width="1.4" stroke-linecap="round"/><path d="M40 36 34 12c-.5-2 2-3 3.5-1.5L52 24Z" fill="url(#mvCatOrange)"/>' +
      '<path d="M80 36 86 12c.5-2-2-3-3.5-1.5L68 24Z" fill="url(#mvCatOrange)"/><path d="M42 31 39 17l10 9Z" fill="#FFD9C0"/><path d="M78 31 81 17 71 26Z" fill="#FFD9C0"/>' +
      '<ellipse cx="60" cy="52" rx="30" ry="26" fill="url(#mvCatCream)"/><path d="M34 44c2-12 12-20 26-20s24 8 26 20c-10-6-16-10-26-10s-16 4-26 10Z" fill="url(#mvCatOrange)"/>' +
      '<path d="M52 27c1 5 0 9-1 12M60 24c1 5 1 9 0 13M68 27c-1 5 0 9 1 12" stroke="#E09346" stroke-width="2" stroke-linecap="round" opacity=".7"/>' +
      '<ellipse cx="41" cy="60" rx="5.5" ry="3.6" fill="#FFC4AE" opacity=".7"/><ellipse cx="79" cy="60" rx="5.5" ry="3.6" fill="#FFC4AE" opacity=".7"/>' +
      '<path d="M43 52c3-4 8-4 11 0" fill="none" stroke="#5C4632" stroke-width="2.4" stroke-linecap="round"/><path d="M66 52c3-4 8-4 11 0" fill="none" stroke="#5C4632" stroke-width="2.4" stroke-linecap="round"/>' +
      '<path d="M57 57c1 2 2 3 3 3s2-1 3-3" fill="none" stroke="#B98A62" stroke-width="1.6" stroke-linecap="round"/><path d="M60 60v3" stroke="#B98A62" stroke-width="1.6" stroke-linecap="round"/>' +
      '<path d="M56 63c0-1 8-1 8 0s-1 6-4 6-4-5-4-6Z" fill="#FF9FA6"/><path d="M60 63v6" stroke="#F07E88" stroke-width="1.2" stroke-linecap="round"/>' +
      '<path d="M30 57h9M30 63h9M81 57h9M81 63h9" stroke="#E7D5BC" stroke-width="1.4" stroke-linecap="round"/></svg></div>';
  }

  function renderMiniappDaily(slots, signed) {
    const isToday = selectedDate === today();
    const agenda = mvTimeline(slots);
    const dateObj = new Date(selectedDate + 'T12:00:00');
    const dateLabel = (dateObj.getMonth() + 1) + '月' + dateObj.getDate() + '日 ' + weekday.format(dateObj).replace('周', '');
    const empty = '<div class="empty mv-empty"><span class="med-empty-icon">' + icon('today') + '</span><h3>' +
      (isToday ? '今天暂无用药安排' : '当天没有用药安排') + '</h3>' +
      (isToday ? button('new-plan', '', '新建用药计划', 'text') : '') + '</div>';
    const top = miniNextReminder() + miniCalendar();
    if (isToday && !agenda && signed.count > 0) {
      return '<div class="mv-home mv-ref-home">' + top + renderQuickCreate(signed) + mvRefFooter() + '</div>';
    }
    return '<div class="mv-home mv-ref-home">' + top +
      '<section class="mv-records-section"><div class="section-head"><div class="section-title">' +
      (isToday ? '今日服药记录' : '当日服药记录') + '</div><div class="date-pill">' +
      '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="12" height="11" rx="2.4"/><path d="M2 6.8h12M5.2 1.8v2.4M10.8 1.8v2.4"/></svg>' +
      escapeHtml(dateLabel) + '<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.6 4.2 6 7.8l3.4-3.6"/></svg></div></div>' +
      (agenda ? '<div class="records">' + agenda + '</div>' : empty) + '</section>' + mvRefFooter() + '</div>';
  }

  function cabinetItems(patient) {
    const renewals = new Set(patient.renewals.map(record => record.planId));
    const items = patient.plans.filter(inScope).map(plan => {
      let supply = null;
      try {
        supply = plan.orderId ? api.supply(pid, plan.id) : null;
      } catch {
        supply = null;
      }
      const elapsed = supply
        ? Math.max(0, Math.floor((Date.parse(today()) - Date.parse(plan.startDate)) / 86400000)) : 0;
      const remaining = supply
        ? Math.max(0, Math.round((plan.quantity - supply.dailyDose * elapsed) * 10) / 10) : null;
      const remainingDays = supply ? supply.remainingDays : null;
      const ended = !!plan.endDate && plan.endDate < today();
      const stopped = plan.remindersEnabled === false;
      let group = 'active';
      if (supply && remainingDays <= 0) group = 'finished';
      else if (ended || stopped) group = 'finished';
      else if (plan.status === 'active' && remainingDays !== null && remainingDays <= 3) group = 'low';
      return {plan, supply, remaining, remainingDays, ended, stopped, group, renewed: renewals.has(plan.id)};
    });
    const rank = {low: 0, active: 1, finished: 2};
    return items.sort((first, second) => rank[first.group] - rank[second.group] ||
      (first.remainingDays ?? 999) - (second.remainingDays ?? 999) ||
      first.plan.name.localeCompare(second.plan.name, 'zh-CN'));
  }

  function cabinetStockCard(item) {
    const {plan} = item;
    const image = medImage(plan);
    return '<button type="button" class="cabinet-stock-card" data-action="view-product" data-id="' +
      escapeHtml(plan.id) + '"><span class="cabinet-stock-thumb">' +
      (image ? '<img src="' + escapeHtml(image) + '" alt="">' : icon('pill')) + '</span>' +
      '<span class="cabinet-stock-copy"><strong>' + escapeHtml(plan.name) + '</strong><small>约剩 ' + item.remainingDays +
      ' 天 · 余量 ' + formatAmount(item.remaining) + ' ' + escapeHtml(plan.unit) + '</small></span>' +
      '<span class="cabinet-stock-btn">续方复购</span></button>';
  }

  function renderStockFloor(patient) {
    const low = cabinetItems(patient).filter(item => item.group === 'low');
    if (!low.length) return '';
    return '<section class="cabinet-stock mv-todo-floor"><header><h3>待办</h3><span>' + low.length +
      ' 种药即将用完</span></header><div class="cabinet-stock-track">' + low.map(cabinetStockCard).join('') +
      '</div></section>';
  }

  const drugProductInfo = {
    'example-a': {price: 28, pack: '6 片 / 盒', quantity: 6},
    'example-b': {price: 36, pack: '21 粒 / 盒', quantity: 21}
  };

  function productInfo(plan) {
    const preset = drugProductInfo[plan.drugId] || {};
    const quantity = preset.quantity || plan.quantity || 0;
    return {
      price: preset.price ?? null,
      pack: preset.pack || plan.specification || (quantity ? quantity + ' ' + plan.unit : ''),
      quantity
    };
  }

  function renderProduct(patient) {
    const plan = patient.plans.find(item => item.id === productPlanId && inScope(item));
    const head = '<div class="setup-heading product-heading"><div class="heading-main">' +
      button('product-back', '', '‹ 返回', 'text') + '</div><h2>商品详情</h2></div>';
    if (!plan) return head + '<div class="empty"><h3>商品不存在</h3></div>';
    const drug = api.catalog().find(item => item.id === plan.drugId) || null;
    const info = productInfo(plan);
    const image = medImage(plan) || drug?.image || '';
    const frequency = api.frequencyFor(plan);
    const usage = [plan.dose && plan.unit ? '每次 ' + plan.dose + ' ' + plan.unit : '', frequency.label, plan.meal]
      .filter(Boolean).map(escapeHtml).join(' · ');
    const canBuy = !!drug;
    return '<div class="product-page">' + head +
      '<section class="product-card"><div class="product-photo">' +
      (image ? '<img src="' + escapeHtml(image) + '" alt="">' : icon('pill')) + '</div>' +
      '<div class="product-copy"><h3>' + escapeHtml(plan.name) + '</h3><p>' + escapeHtml(info.pack) + '</p>' +
      '<p class="product-price">' + (info.price !== null ? '¥' + info.price : '价格待定') + '</p></div></section>' +
      '<section class="product-block"><h3>用法用量</h3><p>' + (usage || '待核对') + '</p></section>' +
      (drug?.instructions ? '<section class="product-block"><h3>药品说明</h3><p>' + escapeHtml(drug.instructions) + '</p></section>' : '') +
      '<section class="product-block"><h3>购买须知</h3><p>下单后订单自动签收，可在「计划药品 - 从订单引入」中带入用法并生成新的用药计划。</p></section>' +
      '<div class="product-bar"><div><small>价格</small><strong>' + (info.price !== null ? '¥' + info.price : '—') +
      '</strong></div><button type="button" class="med-btn strong" data-action="buy-product" data-id="' +
      escapeHtml(plan.id) + '"' + (canBuy ? '' : ' disabled') + '>' + (canBuy ? '立即购买' : '暂不支持在线购买') +
      '</button></div></div>';
  }

  function openProduct(id) {
    productPlanId = id;
    switchView('product');
  }

  function buyProduct(planId) {
    const plan = api.get(pid).plans.find(item => item.id === planId && inScope(item));
    if (!plan) return;
    const drug = api.catalog().find(item => item.id === plan.drugId);
    if (!drug) { toast('该药品暂不支持在线购买'); return; }
    const info = productInfo(plan);
    try {
      api.buy(pid, {
        drugId: plan.drugId,
        quantity: info.quantity || plan.quantity || drug.dose || 1,
        prescription: plan.dose && plan.times?.length ? {dose: plan.dose, times: plan.times} : null,
        serviceId: plan.serviceId,
        signed: true
      });
      toast('下单成功，订单已签收，可从「从订单引入」添加');
      switchView('plans');
    } catch (error) {
      toast(error.message);
    }
  }

  function miniCabinetAlert(patient) {
    const low = cabinetItems(patient).filter(item => item.group === 'low');
    if (!low.length) return '';
    const copy = low.length === 1 ? low[0].plan.name + ' 约剩 ' + low[0].remainingDays + ' 天'
      : low.length + ' 种药即将用完';
    return '<button type="button" class="mv-stock-alert" data-action="open-plans"><span class="mv-stock-icon">' +
      icon('pill') + '</span><span class="mv-stock-copy"><strong>' + escapeHtml(copy) + '</strong>' +
      '<small>查看待办，提前备药</small></span><span class="mv-stock-link" aria-hidden="true">去处理 ›</span></button>';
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
    if (!miniapp || !embedded || v2Embed) return;
    const ownsNavigation = view === 'setup' || view === 'upload' || (dialog.open && dialog.dataset.kind === 'reminder');
    if (showingModuleNavigation === ownsNavigation) return;
    showingModuleNavigation = ownsNavigation;
    window.parent.postMessage({type:'patient-miniapp:medication-navigation', editing:ownsNavigation},
      location.protocol === 'file:' ? '*' : location.origin);
  }

  function visiblePeriodControl(control, time = control?.closest('.dose-card, .mv-dose')?.dataset.time) {
    if (control?.isConnected && !control.closest('[hidden]')) return control;
    if (!time) return;
    return document.getElementById('slot-' + time)?.querySelector('.period-toggle') ||
      document.getElementById('slot-' + time)?.querySelector('.mv-bell') ||
      document.getElementById('timeline-slot-' + time)?.querySelector('.period-toggle');
  }

  function render() {
    const editing = view === 'setup' || view === 'upload';
    const product = view === 'product';
    syncModuleNavigation();
    medHead.hidden = embedded || editing || product || v2Embed;
    if (product) {
      addPlanFooter.hidden = true;
      tabs.hidden = true;
      content.innerHTML = renderProduct(api.get(pid));
      return;
    }
    if (editing) {
      addPlanFooter.hidden = true;
      tabs.hidden = true;
      content.innerHTML = view === 'upload' ? renderUpload() : renderSetup();
      return;
    }
    tabs.hidden = v2Embed;
    const previous = document.activeElement;
    const previousTime = previous.closest('[data-time]')?.dataset.time;
    const patient = api.get(pid);
    const receipts = unconfirmed(patient);
    const treatments = !miniapp && view === 'plans' ? readTreatments(patient) : null;
    addPlanFooter.hidden = v2Embed || !treatments || (!treatments.length && receipts.count > 0);
    tabs.querySelectorAll('[data-view]').forEach(tab => {
      if (tab.dataset.view === view) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    if (view !== 'plans') {
      const slots = daySlots(selectedDate);
      content.innerHTML = patientHome ? renderMiniappDaily(slots, receipts) : renderDaily(slots, receipts);
    }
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
    if (arriving && !v2Embed && !patientHome) {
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
    delete dialog.dataset.sheet;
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

  const v2ChannelDrugNames = {
    'S-TZ': ['奥利司他胶囊', '盐酸二甲双胍片 0.5g'],
    'S-FA': ['盐酸氨溴索片 30mg'],
    'S-YD': ['阿托伐他汀钙片 20mg']
  };
  function v2SceneCodeForDrug(name) {
    const entry = Object.entries(v2ChannelDrugNames).find(([, names]) => names.includes(name));
    return entry ? entry[0] : '';
  }
  function filterV2ChannelItems(items, channel) {
    const names = v2ChannelDrugNames[channel];
    return names ? items.filter(item => names.includes(item.name)) : items;
  }

  function showV2ReminderSheet(time, date = today(), channel = '') {
    const fullSlot = daySlots(date).find(entry => entry.time === time);
    if (!fullSlot) return;
    const slot = channel ? {...fullSlot, items: filterV2ChannelItems(fullSlot.items, channel)} : fullSlot;
    if (!slot.items.length) {
      toast('该时段暂无用药提醒');
      return;
    }
    const plans = new Map(api.get(pid).plans.map(plan => [plan.id, plan]));
    const hour = Number(String(time).slice(0, 2));
    const periodLabel = hour < 12 ? '上午' : hour < 18 ? '下午' : '晚上';
    const drugs = slot.items.map(item => {
      const plan = plans.get(item.planId);
      const meal = plan?.meal || '';
      const image = item.image || plan?.image || '';
      const scene = channel || v2SceneCodeForDrug(item.name);
      return '<article class="v2-dose-sheet-drug">' +
        '<span class="v2-dose-sheet-thumb">' + (image ? '<img src="' + escapeHtml(image) + '" alt="">' : '药盒') + '</span>' +
        '<span class="v2-dose-sheet-copy"><strong>' + escapeHtml(item.name) + '</strong>' +
        '<span class="v2-dose-sheet-meta"><em>每次 ' + escapeHtml(String(item.dose)) + ' ' + escapeHtml(item.unit) + '</em>' +
        (meal ? '<small>' + escapeHtml(meal) + '</small>' : '') + '</span></span>' +
        '<span class="v2-dose-sheet-side">' +
        (scene ? '<span class="v2-dose-sheet-scene">场景码 ' + escapeHtml(scene) + '</span>' : '') +
        '</span>' +
        '</article>';
    }).join('');
    openDialog('<section class="v2-dose-sheet" data-time="' + escapeHtml(time) + '" data-date="' + escapeHtml(date) + '">' +
      '<span class="v2-dose-sheet-handle" aria-hidden="true"></span>' +
      '<header class="v2-dose-sheet-head"><div>' +
      '<h2 id="dialog-title" tabindex="-1"><span class="v2-dose-sheet-moon" aria-hidden="true"></span>' + periodLabel + ' ' + escapeHtml(time) + ' 用药提醒</h2>' +
      '<p>共 ' + slot.items.length + ' 种药物 · 请按医嘱服用</p></div>' +
      '<button type="button" class="v2-dose-sheet-close" data-action="dismiss" aria-label="关闭">' + icon('close') + '</button></header>' +
      '<div class="v2-dose-sheet-list">' + drugs + '</div>' +
      '<p class="v2-dose-sheet-note">本提醒按用药计划时间推送，具体用量请遵医嘱。</p>' +
      '</section>', 'v2-reminder');
  }

  function timeControl(name, time) {
    const value = /^\d{2}:\d{2}$/.test(time || '') ? time : '';
    return '<span class="time-chip"><input class="time-chip-native" type="time" name="' + name + '" value="' + escapeHtml(value) +
      '" required tabindex="-1" aria-hidden="true"><button type="button" class="time-chip-face" data-action="pick-time" aria-label="选择时间">' +
      '<span class="time-chip-value">' + escapeHtml(value || '选择时间') + '</span>' + icon('clock') + '</button></span>';
  }

  function renderTimePicker() {
    const list = (values, part, selected) => values.map(value => '<button type="button" class="time-pick-item' +
      (value === selected ? ' is-selected' : '') + '" data-time-part="' + part + '" data-id="' + value +
      '" role="option" aria-selected="' + (value === selected) + '">' + value + '</button>').join('');
    timeHours.innerHTML = list(Array.from({length: 24}, (_, index) => twoDigits(index)), 'hour', timePickerHour);
    timeMinutes.innerHTML = list(Array.from({length: 60}, (_, index) => twoDigits(index)), 'minute', timePickerMinute);
    timePreview.textContent = timePickerHour + ':' + timePickerMinute;
    window.setTimeout(() => {
      timeDialog.querySelectorAll('.time-pick-item.is-selected').forEach(item => item.scrollIntoView({block: 'center'}));
    }, 0);
  }

  function openTimePicker(value, callback) {
    timePickerCallback = callback;
    const [hour, minute] = /^\d{2}:\d{2}$/.test(value || '') ? value.split(':') : defaultFirstTime.split(':');
    timePickerHour = hour;
    timePickerMinute = minute;
    renderTimePicker();
    timeDialog.showModal();
    timeDialog.querySelector('.time-pick-item.is-selected')?.focus({preventScroll: true});
  }

  function setTimeInputValue(input, value) {
    if (!input) return;
    input.value = value;
    const chip = input.closest('.time-chip');
    const label = chip?.querySelector('.time-chip-value');
    if (label) label.textContent = value;
    if (input.name === 'firstTime' && editor) {
      const preview = dialog.querySelector('.interval-preview');
      if (preview) preview.innerHTML = intervalPreview(editor.frequency, value);
    }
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

  function intervalTimeEntries(frequency, firstTime) {
    const times = api.intervalTimes(frequency.id, firstTime);
    return times.filter(time => time >= firstTime).map(time => ({time, nextDay: false}))
      .concat(times.filter(time => time < firstTime).map(time => ({time, nextDay: true})));
  }

  function intervalPreview(frequency, firstTime) {
    return intervalTimeEntries(frequency, firstTime).map(({time, nextDay}) =>
      '<time datetime="' + time + '">' + (nextDay ? '次日 ' : '') + time + '</time>').join('');
  }

  function updateReminderFields() {
    const {frequency, dailyTimes, firstTime, specialTimes} = editor;
    const fields = dialog.querySelector('.time-fields');
    dialog.querySelector('#med-frequency-value').textContent = frequencyLabel(frequency);
    fields.hidden = !frequency.count;
    if (!frequency.count) { fields.innerHTML = ''; return; }
    if (frequency.intervalHours) {
      const anchor = firstTime || defaultFirstTime;
      fields.innerHTML = '<div class="interval-reminders">' +
        '<div class="editor-detail-row interval-row"><span>首次服药时间</span><label class="form-field interval-anchor">' +
        timeControl('firstTime', anchor) + '</label></div>' +
        '<div class="interval-timeline"><span class="interval-timeline-label">系统严格推算提醒时刻：</span>' +
        '<div class="plan-times interval-preview" aria-live="polite">' + intervalPreview(frequency, anchor) + '</div></div></div>';
      return;
    }
    const routine = routineTimes(frequency);
    const chips = routine.length
      ? routine.map((time, index) => '<span class="routine-time-chip"><small>第 ' + (index + 1) + ' 次</small><time>' +
        escapeHtml(time) + '</time></span>').join('')
      : '<span>—</span>';
    fields.innerHTML = '<div class="routine-times"><div class="routine-times-head"><span>按我的全局作息时间</span>' +
      '<button type="button" class="text-button routine-edit" data-action="edit-routine">修改我的全局作息</button></div>' +
      '<div class="routine-time-chips">' + chips + '</div></div>' +
      '<label class="editor-switch-row special-order"><span><strong>特殊医嘱</strong><small>单独设置每一次服药时间</small></span>' +
      '<input type="checkbox" role="switch" name="specialTimes" aria-label="特殊医嘱"' + (specialTimes ? ' checked' : '') + '></label>' +
      (specialTimes ? '<div class="special-time-fields"><div class="daily-time-list"' + (frequency.count > 3 ? ' data-many' : '') + '>' +
        Array.from({length: frequency.count}, (_, index) => timeField(dailyTimes[index]?.time || routine[index] || defaultFirstTime, index)).join('') +
        '</div></div>' : '');
  }

  function openRoutineDialog() {
    routineSlots.forEach(([key]) => {
      const input = routineForm.elements[key];
      if (input) input.value = globalRoutine[key];
      const button = routineForm.querySelector('[data-action="pick-routine-time"][data-name="' + key + '"]');
      if (button) button.textContent = globalRoutine[key];
    });
    routineDialog.showModal();
    routineForm.querySelector('button')?.focus({preventScroll: true});
  }

  function openDosagePicker() {
    dosageOptions.innerHTML = dosageForms.map(form => '<label class="dosage-option"><input type="radio" name="dosage-choice" value="' +
      escapeHtml(form.label) + '"' + (form.label === editor.dosageForm.label ? ' checked' : '') +
      '><span class="dosage-option-copy"><strong>' + escapeHtml(form.label) + '</strong><small>单次用量 · ' +
      escapeHtml(form.unit) + '</small></span><span class="dosage-option-check">' + icon('check') + '</span></label>').join('');
    const selected = dosageOptions.querySelector(':checked');
    confirmDosage.disabled = !selected;
    dosageDialog.showModal();
    dialog.querySelector('.dosage-trigger')?.setAttribute('aria-expanded', 'true');
    dosageOptions.closest('.dosage-sheet-body').scrollTop = 0;
    if (selected) {
      selected.closest('.dosage-option').scrollIntoView({block: 'nearest'});
      selected.focus({preventScroll: true});
    } else dosageOptions.querySelector('input')?.focus({preventScroll: true});
  }

  function openMealPicker() {
    mealOptions.innerHTML = mealChoices.map(choice => '<label class="frequency-option"><input type="radio" name="meal-choice" value="' +
      choice + '"' + (choice === editor.meal ? ' checked' : '') + '><span>' + choice + '</span>' + icon('check') + '</label>').join('');
    const selected = mealOptions.querySelector(':checked');
    confirmMeal.disabled = !selected;
    mealDialog.showModal();
    dialog.querySelector('.meal-trigger')?.setAttribute('aria-expanded', 'true');
    (selected || mealOptions.querySelector('input'))?.focus({preventScroll: true});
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

  function openCabinetAdd(serviceId) {
    if (miniapp && !serviceById.has(serviceId)) return;
    builder = {title: '', returnView: 'cabinet', items: [], serviceId: miniapp ? serviceId : undefined, files: []};
    showAddOptions();
  }

  function beginCabinetAdd() {
    if (!miniapp) { openCabinetAdd(); return; }
    if (!services.length) return;
    if (services.length === 1) { openCabinetAdd(services[0].id); return; }
    openDialog('<form id="cabinet-service-form"><header class="sheet-head"><h2 id="dialog-title" tabindex="-1">选择用药所属服务</h2>' +
      closeSheetButton('取消') + '</header><div class="med-service-options">' + services.slice().reverse().map((service, index) =>
      '<label><input type="radio" name="service" value="' + escapeHtml(service.id) + '"' + (index === 0 ? ' checked' : '') +
      '><span>' + escapeHtml(service.name) + '</span></label>').join('') + '</div>' + formActions('确定') + '</form>', 'med-service');
  }

  function renderDatePicker() {
    const {year, month, day} = datePickerValue;
    const currentYear = new Date().getFullYear();
    const years = Array.from({length: 7}, (_, index) => currentYear - 3 + index);
    const item = (value, part, selected, label) => '<button type="button" class="time-pick-item' +
      (value === selected ? ' is-selected' : '') + '" data-date-part="' + part + '" data-id="' + value +
      '" role="option" aria-selected="' + (value === selected) + '">' + label + '</button>';
    dateYears.innerHTML = years.map(y => item(y, 'year', year, y + '年')).join('');
    dateMonths.innerHTML = Array.from({length: 12}, (_, index) => index + 1)
      .map(m => item(m, 'month', month, twoDigits(m) + '月')).join('');
    const dayCount = new Date(year, month, 0).getDate();
    dateDays.innerHTML = Array.from({length: dayCount}, (_, index) => index + 1)
      .map(d => item(d, 'day', day, twoDigits(d) + '日')).join('');
    datePreview.textContent = year + '年' + twoDigits(month) + '月' + twoDigits(day) + '日';
    window.setTimeout(() => {
      dateDialog.querySelectorAll('.time-pick-item.is-selected').forEach(node => node.scrollIntoView({block: 'center'}));
    }, 0);
  }

  function openDatePicker(value, callback) {
    datePickerCallback = callback;
    const [year, month, day] = /^\d{4}-\d\d-\d\d$/.test(value || '') ? value.split('-').map(Number) : today().split('-').map(Number);
    datePickerValue = {year, month, day};
    renderDatePicker();
    dateDialog.showModal();
    dateDialog.querySelector('.time-pick-item.is-selected')?.focus({preventScroll: true});
  }

  function syncEditorDateDisplay() {
    const input = dialog.querySelector('#med-form [name="start"]');
    const label = dialog.querySelector('[data-editor-date-text]');
    if (input && label) label.textContent = (input.value || today()).replace(/-/g, '/');
  }

  function editorCourseHint() {
    const startInput = dialog.querySelector('#med-form [name="start"]');
    const daysInput = dialog.querySelector('#med-form [name="days"]');
    const hint = dialog.querySelector('[data-days-hint]');
    if (!startInput || !daysInput || !hint) return;
    const days = Number(daysInput.value);
    const start = startInput.value;
    hint.textContent = /^\d{4}-\d\d-\d\d$/.test(start) && days > 0
      ? '预期 ' + simpleDate(shiftDate(start, days - 1)) + ' 结束用药' : '';
  }

  function initEditor(med, target, note = '', options = {}) {
    captureSequence += 1;
    const frequency = api.frequencyFor(med);
    const medTimes = (med.times || []).slice().sort();
    const routine = frequency.intervalHours ? [] : routineTimes(frequency);
    const customTimes = !frequency.intervalHours && frequency.count > 0 && medTimes.length === frequency.count &&
      medTimes.join('|') !== routine.join('|');
    const dosageForm = dosageFormFor(med);
    editor = {med, target, note, frequency, specialTimes: customTimes,
      meal: med.meal || '餐后',
      dosageForm,
      longTerm: !med.endDate,
      dailyTimes: frequency.intervalHours ? [] : (customTimes ? medTimes : routine).map(time => ({time, preset: !customTimes})),
      dailyTimesByCount: new Map(),
      legacyFrequency: !frequency.id && frequency.count ? frequency : undefined,
      firstTime: frequency.intervalHours ? med.firstTime : null,
      sheetMode: !!options.sheetMode,
      context: options.context || (options.sheetMode ? 'overview' : '')};
    return editor;
  }

  function editorFormHtml(med, target, note = '', sheetMode = false) {
    const {dosageForm} = editor;
    const unit = escapeHtml(dosageForm.unit);
    const unitField = '<input type="hidden" name="unit" value="' + unit + '">';
    const draftIndex = builder && Number.isInteger(target?.index) ? target.index : -1;
    const draftCount = draftIndex >= 0 ? builder.items.length : 0;
    const countBadge = sheetMode && draftCount > 1
      ? '<span class="editor-title-count">' + (draftIndex + 1) + ' / ' + draftCount + '</span>' : '';
    const title = miniapp && target?.activeId ? '修改用药' : '编辑用法';
    const headingId = sheetMode ? 'focus-editor-title' : 'dialog-title';
    const closeButton = sheetMode
      ? '<button type="button" class="med-btn text sheet-close" data-action="close-focus-editor" aria-label="关闭">' + icon('close') + '</button>'
      : closeSheetButton('关闭');
    return '<form id="med-form" class="editor-form' + (sheetMode ? ' focus-form' : '') + '">' +
      '<header class="sheet-head editor-sheet-head"><h2 id="' + headingId + '" tabindex="-1">' + title + countBadge + '</h2>' +
      closeButton + '</header><div class="editor-fields">' +
      '<div class="editor-identity">' +
      '<div class="editor-identity-row editor-image-row"><span class="editor-identity-label">药品图片<em class="editor-required" aria-hidden="true">*</em></span>' +
      '<label class="editor-image-pick file-action"><span class="editor-image-preview">' + thumbnail(med) + '</span>' +
      '<input type="file" accept="image/*" data-photo="attach" aria-label="选择药品图片"></label></div>' +
      '<label class="editor-identity-row editor-name editor-name-row"><span class="editor-identity-label">药品名称<em class="editor-required" aria-hidden="true">*</em></span>' +
      '<span class="editor-name-control"><input name="drugName" placeholder="输入药品名称" value="' +
      escapeHtml(med.name) + '" maxlength="60" required>' + icon('edit') + '</span></label></div>' +
      (note ? '<p class="capture-note">' + escapeHtml(note) + '</p>' : '') +
      '<section class="editor-section"><h3 class="editor-section-title">用药明细</h3><div class="editor-detail-list">' +
      '<div class="editor-detail-row editor-dosage-row"><span id="med-dosage-label">药品剂型</span>' +
      '<button type="button" class="frequency-trigger dosage-trigger" data-action="choose-dosage" aria-haspopup="dialog" aria-expanded="false" ' +
      'aria-controls="med-dosage-dialog" aria-labelledby="med-dosage-label med-dosage-value"><span id="med-dosage-value">' +
      escapeHtml(dosageForm.label) + '</span>' + icon('next') + '</button></div>' +
      '<div class="editor-detail-row editor-dose-row"><h3>单次用量</h3><div class="editor-dose-control">' +
      '<label class="editor-dose-input"><span class="sr-only">单次用量</span><input name="dose" type="number" inputmode="decimal" step="any" placeholder="用量" value="' +
      escapeHtml(med.dose) + '" required></label>' +
      '<span class="editor-dose-unit" id="med-dose-unit">' + unit + '</span>' + unitField + '</div></div>' +
      '<label class="editor-detail-row editor-switch-row"><span>长期用药</span><input type="checkbox" role="switch" name="longTerm" aria-label="长期用药"' +
      (editor.longTerm ? ' checked' : '') + '></label>' +
      '<div class="editor-detail-row editor-date-row"><span>开始时间</span>' +
      '<input type="hidden" name="start" value="' + escapeHtml(med.startDate || today()) + '">' +
      '<button type="button" class="editor-date-trigger" data-action="editor-toggle-date" data-editor-date-trigger aria-expanded="false" aria-haspopup="dialog">' +
      '<span data-editor-date-text>' + escapeHtml((med.startDate || today()).replace(/-/g, '/')) + '</span>' + icon('next') + '</button></div>' +
      '<div class="editor-days-wrap"' + (editor.longTerm ? ' hidden' : '') + '>' +
      '<label class="editor-detail-row"><span>服药天数</span><span class="editor-days-control">' +
      '<input name="days" type="number" inputmode="numeric" placeholder="持续" min="1" step="1" value="' +
      escapeHtml(courseDays(med.startDate, med.endDate)) + '"><span>天</span></span></label>' +
      '<p class="editor-days-hint" data-days-hint></p></div>' +
      '<div class="editor-detail-row editor-meal-row"><span id="med-meal-label">服用要求</span>' +
      '<button type="button" class="frequency-trigger meal-trigger" data-action="choose-meal" aria-haspopup="dialog" aria-expanded="false" ' +
      'aria-controls="med-meal-dialog" aria-labelledby="med-meal-label med-meal-value"><span id="med-meal-value">' +
      escapeHtml(editor.meal) + '</span>' + icon('next') + '</button></div>' +
      (miniapp ? '<label class="editor-detail-row editor-spec-row"><span>药品规格</span><input name="specification" placeholder="选填" maxlength="40" value="' +
      escapeHtml(med.specification) + '"></label>' : '') +
      '</div></section>' +
      '<section class="editor-section"><h3 class="editor-section-title">提醒规律</h3>' +
      (miniapp && target?.activeId ? '<label class="editor-switch-row med-reminder-toggle"><span>开启服药提醒<small>关闭提醒不等于停药</small></span>' +
      '<input type="checkbox" role="switch" aria-label="开启服药提醒" name="enabled"' + (med.remindersEnabled === false ? '' : ' checked') + '></label>' : '') +
      '<div class="frequency-field"><span id="med-frequency-label">用药频次</span>' +
      '<button type="button" class="frequency-trigger" data-action="choose-frequency" aria-haspopup="dialog" aria-expanded="false" aria-controls="med-frequency-dialog" ' +
      'aria-labelledby="med-frequency-label med-frequency-value"><span id="med-frequency-value"></span>' + icon('next') + '</button></div>' +
      '<div class="time-fields"></div></section>' +
      (miniapp && target?.activeId ? button('request-delete-med', target.activeId, '删除该条用药', 'med-delete') : '') +
      '</div><footer class="editor-foot' + (sheetMode ? ' focus-foot' : '') + '"><p id="med-error" role="alert"></p><button type="submit" class="med-btn strong">' +
      (sheetMode ? '确认' : target ? '保存调整' : '加入计划') + '</button></footer></form>';
  }

  function showMedEditor(med, target, note = '') {
    const context = target?.activeId ? 'active' : target?.index != null ? 'draft' : 'new';
    initEditor(med, target, note, {sheetMode: true, context});
    openDialog('<div class="editor-overview-shell"><div class="focus-sheet-layer" hidden>' +
      '<button type="button" class="focus-sheet-backdrop" data-action="close-focus-editor" aria-label="关闭编辑"></button>' +
      '<div class="focus-sheet" role="dialog" aria-modal="true" aria-label="编辑药品用法">' +
      editorFormHtml(med, target, note, true) + '</div></div></div>', 'editor');
    dialog.dataset.sheet = 'true';
    updateReminderFields();
    editorCourseHint();
    const layer = dialog.querySelector('.focus-sheet-layer');
    layer.hidden = false;
    requestAnimationFrame(() => {
      layer.classList.add('is-open');
      layer.querySelector('h2')?.focus({preventScroll: true});
    });
  }

  function medIsComplete(med) {
    if (!med) return false;
    const frequency = api.frequencyFor(med);
    const dose = Number(med.dose);
    return !!String(med.name || '').trim() &&
      Number.isFinite(dose) && dose > 0 &&
      !!String(med.unit || '').trim() &&
      frequency.count > 0 &&
      Array.isArray(med.times) && med.times.length === frequency.count &&
      !!med.startDate &&
      (!med.endDate || med.endDate >= med.startDate);
  }

  function overviewSummary(med) {
    const frequency = api.frequencyFor(med);
    if (!medIsComplete(med)) {
      const missing = [];
      if (!(Number(med?.dose) > 0) || !String(med?.unit || '').trim()) missing.push('单次用量');
      if (!frequency.count) missing.push('用药频次');
      if (!med?.startDate) missing.push('开始时间');
      else if (med?.endDate && med.endDate < med.startDate) missing.push('用药周期');
      return {complete: false, text: '缺少' + (missing.join('、') || '用法信息')};
    }
    const course = med.endDate ? courseDays(med.startDate, med.endDate) + ' 天' : '长期用药';
    return {complete: true, text: ['每次 ' + formatAmount(Number(med.dose)) + ' ' + med.unit,
      frequency.label, med.meal, course].filter(Boolean).join(' · ')};
  }

  function overviewFormHtml(note = '') {
    const meds = builder?.items || [];
    const completeCount = meds.filter(medIsComplete).length;
    const pending = meds.length - completeCount;
    const cards = meds.map((med, index) => {
      const info = overviewSummary(med);
      return '<div class="overview-card ' + (info.complete ? 'is-complete' : 'is-incomplete') + '">' +
        '<button type="button" class="overview-card-main" data-action="overview-edit-item" data-id="' + index +
        '" aria-label="' + escapeHtml('编辑' + (med.name || '药品') + '用法') + '">' + thumbnail(med) +
        '<span class="overview-card-copy"><strong>' + escapeHtml(med.name || '未命名药品') + '</strong>' +
        '<span class="overview-card-summary">' + escapeHtml(info.text) + '</span></span></button>' +
        '<span class="overview-card-side"><span class="overview-card-status">' + (info.complete
          ? icon('check') + '已完善'
          : '<span class="overview-status-dot" aria-hidden="true"></span>去完善') + '</span>' +
        '<button type="button" class="overview-card-remove" data-action="overview-remove-item" data-id="' +
        index + '">移除</button></span></div>';
    }).join('');
    return '<form id="overview-form" class="editor-form editor-overview">' +
      '<header class="sheet-head editor-sheet-head"><h2 id="dialog-title" tabindex="-1">编辑用法</h2>' +
      closeSheetButton('关闭') + '</header>' +
      '<div class="editor-overview-body">' +
      '<section class="overview-hero"><div><h3>本次计划共 ' + meds.length + ' 种药</h3>' +
      '<p>' + (meds.length ? '点击药品卡片逐项完善用法，全部完善后保存计划' : '返回后可继续添加药品') + '</p></div>' +
      '<span class="overview-progress-pill ' + (pending ? 'is-pending' : 'is-complete') + '">' +
      (meds.length ? pending ? pending + ' 种待完善' : '全部已完善' : '暂无药品') + '</span></section>' +
      (note ? '<p class="capture-note">' + escapeHtml(note) + '</p>' : '') +
      '<div class="overview-list">' + (cards || '<div class="overview-empty"><p>暂无可编辑的药品</p><span>返回后可继续添加药品</span></div>') + '</div></div>' +
      '<footer class="overview-foot"><p id="overview-error" role="alert"></p>' +
      '<button type="submit" class="med-btn strong"' + (meds.length ? '' : ' disabled') + '>保存全部计划</button></footer></form>';
  }

  let overviewNote = '';

  function showEditorOverview(note = '') {
    overviewNote = note;
    openDialog('<div class="editor-overview-shell">' + overviewFormHtml(note) +
      '<div class="focus-sheet-layer" hidden><button type="button" class="focus-sheet-backdrop" data-action="close-focus-editor" aria-label="关闭编辑"></button>' +
      '<div class="focus-sheet" role="dialog" aria-modal="true" aria-label="编辑药品用法"></div></div></div>', 'editor');
  }

  function refreshOverviewForm() {
    const old = dialog.querySelector('#overview-form');
    if (!old) return;
    overviewNote = '';
    const scrollTop = old.querySelector('.editor-overview-body')?.scrollTop || 0;
    const temp = document.createElement('div');
    temp.innerHTML = overviewFormHtml(overviewNote);
    const next = temp.querySelector('#overview-form');
    old.replaceWith(next);
    const body = next.querySelector('.editor-overview-body');
    if (body) body.scrollTop = scrollTop;
  }

  function focusSheetOpen() {
    const layer = dialog.querySelector('.focus-sheet-layer');
    return !!layer && !layer.hidden;
  }

  function openFocusEditor(index) {
    if (!builder?.items[index]) return;
    const layer = dialog.querySelector('.focus-sheet-layer');
    if (!layer) return;
    initEditor(builder.items[index], {index}, '', {sheetMode: true, context: 'overview'});
    const sheet = layer.querySelector('.focus-sheet');
    if (layer._closeTimer) clearTimeout(layer._closeTimer);
    sheet.innerHTML = editorFormHtml(builder.items[index], {index}, '', true);
    layer.hidden = false;
    const error = dialog.querySelector('#overview-error');
    if (error) error.textContent = '';
    updateReminderFields();
    editorCourseHint();
    requestAnimationFrame(() => {
      layer.classList.add('is-open');
      sheet.querySelector('h2')?.focus({preventScroll: true});
    });
  }

  function closeFocusEditor() {
    const layer = dialog.querySelector('.focus-sheet-layer');
    if (!layer || layer.hidden) return;
    const index = editor?.target?.index;
    const sheet = layer.querySelector('.focus-sheet');
    layer.classList.remove('is-open');
    if (layer._closeTimer) clearTimeout(layer._closeTimer);
    layer._closeTimer = setTimeout(() => {
      if (layer.classList.contains('is-open')) return;
      if (!dialog.querySelector('#overview-form')) {
        if (dialog.open) dialog.close();
        return;
      }
      layer.hidden = true;
      sheet.innerHTML = '';
      if (dialog.open) dialog.querySelector('.overview-card-main[data-id="' + index + '"]')?.focus({preventScroll: true});
    }, 260);
  }

  function saveOverviewAll() {
    try {
      const items = builder.items.map(item => ({...item, serviceId: item.serviceId || builder.serviceId}));
      api.confirmTreatment(pid, {id: builder.id, name: String(builder.title || '').trim() || '我的用药计划', items});
      releaseUploads();
      dialog.close();
      switchView(builder.returnView === 'plans' || miniapp || builder.id ? 'plans' : 'daily');
      toast('用药计划已保存');
    } catch (error) {
      const target = dialog.querySelector('#overview-error');
      if (target) target.textContent = error.message;
      else toast(error.message);
    }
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
      '<button class="capture-option" type="button" data-action="from-orders">' + option('parcel', '从订单引入', '选择已签收的药品订单') +
      '</button></div><div id="capture-progress" role="status"></div><div class="capture-recovery" hidden></div>' +
      '<div class="capture-tools">' + button('capture-example', 'prescription', '试用示例处方', 'text') +
      button('capture-example', 'example-a', '试用示例药盒', 'text') + '</div>', 'capture');
  }

  function showOrderPicker() {
    const patient = api.get(pid);
    const catalog = new Map(api.catalog().map(drug => [drug.id, drug]));
    const orders = patient.orders.filter(order => order.deliveryStatus === 'signed' && order.status !== 'received');
    const rows = orders.map(order => {
      const drug = catalog.get(order.drugId);
      if (!drug) return '';
      const image = drug.image || photos?.packageImage(order.drugId) || '';
      const dose = order.prescription?.dose || drug.dose;
      const times = order.prescription?.times?.length || drug.times?.length || 0;
      const usage = dose ? '每次 ' + dose + ' ' + drug.unit + (times ? ' · 每日 ' + times + ' 次' : '') : '用法待核对';
      return '<label class="order-option"><input type="checkbox" name="order" value="' + escapeHtml(order.id) + '">' +
        '<span class="order-check" aria-hidden="true"></span><span class="med-photo">' +
        (image ? '<img src="' + escapeHtml(image) + '" alt="">' : icon('pill')) + '</span>' +
        '<span class="order-copy"><strong>' + escapeHtml(drug.name) + '</strong><small>' +
        escapeHtml(order.quantity + ' ' + drug.unit) +
        '</small><em>' + escapeHtml(usage) + '</em></span></label>';
    }).join('');
    const body = orders.length
      ? '<p class="dialog-desc">选择已签收的药品订单，带入用法后加入用药计划。</p><div class="order-options">' + rows + '</div>' +
        '<div class="dialog-foot order-foot"><span class="order-count">已选 0 种</span>' +
        '<button type="submit" class="med-btn strong" disabled>引入并确认用法</button></div>'
      : '<div class="empty order-empty"><span class="med-empty-icon">' + icon('parcel') +
        '</span><h3>暂无待引入的签收药品</h3><p>药品订单签收后会出现在这里，也可以先拍照或手动添加。</p></div>';
    openDialog('<form id="order-form"><header class="sheet-head"><h2 id="dialog-title" tabindex="-1">从订单引入</h2>' +
      closeSheetButton('取消') + '</header>' + body + '</form>', 'order-pick');
  }

  function importOrders(orderIds) {
    if (!builder || !orderIds.length) return;
    const orders = api.get(pid).orders.filter(order =>
      orderIds.includes(order.id) && order.deliveryStatus === 'signed' && order.status !== 'received');
    const items = orders.map(order => {
      const draft = api.receive(pid, order.id);
      return {...draft, planId: draft.id, image: originalMedImage(draft),
        serviceId: miniapp ? serviceOf(draft) : draft.serviceId};
    });
    if (!items.length) return;
    builder.items.push(...items);
    builder.title ||= '本次用药计划';
    if (dialog.open) dialog.close();
    if (view === 'setup') render(); else switchView('setup');
    toast('已引入 ' + items.length + ' 种药，请核对用法');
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
        if (view === 'setup') render(); else switchView('setup');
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
    if (!item.checked) {
      const pastTime = !compact || time < localTime(new Date());
      api.check(pid, planId, selectedDate, time, 'taken');
      render();
      toast(timing === 'upcoming' ? '已提前记录' : pastTime ? '已补卡' : '已记录为已服用');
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
    const firstIndex = builder.items.length;
    builder.items.push(...recognized.flatMap(found => found.kind === 'prescription' ? found.items.map(item => ({...item, startDate,
      endDate: item.days ? shiftDate(startDate, item.days - 1) : ''})) : [medicationFromPackage(found)]));
    releaseUploads();
    reviewUpload();
    const addedCount = builder.items.length - firstIndex;
    if (addedCount > 1) showEditorOverview('已带入 ' + addedCount + ' 种药，请逐项核对用法。');
    else if (builder.items[firstIndex]) showMedEditor(builder.items[firstIndex], {index: firstIndex});
    if (recognized.length < results.length) toast('部分材料未识别，可补充录入');
  }

  function saveBuilder() {
    try {
      const items = builder.items.map(item => ({...item, serviceId: item.serviceId || builder.serviceId}));
      api.confirmTreatment(pid, {id: builder.id, name: builder.title.trim() || '我的用药计划', items});
      releaseUploads();
      switchView(builder.returnView === 'plans' || miniapp || builder.id ? 'plans' : 'daily');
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
    if (editor?.sheetMode && !dialog.querySelector('#overview-form')) {
      const shell = document.createElement('div');
      shell.className = 'editor-overview-shell';
      shell.innerHTML = '<div class="focus-sheet-layer is-open">' +
        '<button type="button" class="focus-sheet-backdrop" data-action="close-focus-editor" aria-label="关闭编辑"></button>' +
        '<div class="focus-sheet" role="dialog" aria-modal="true" aria-label="编辑药品用法"></div></div>';
      shell.querySelector('.focus-sheet').appendChild(form);
      dialog.replaceChildren(shell);
      dialog.dataset.sheet = 'true';
    } else {
      dialog.replaceChildren(form);
    }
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
        case 'edit-routine': openRoutineDialog(); return;
        case 'choose-meal': openMealPicker(); return;
        case 'pick-time': {
          const input = control.closest('.time-chip')?.querySelector('input');
          if (!input) return;
          openTimePicker(input.value, value => setTimeInputValue(input, value));
          return;
        }
        case 'pick-routine-time': {
          const name = control.dataset.name;
          const input = routineForm.elements[name];
          if (!input) return;
          openTimePicker(input.value, value => {
            input.value = value;
            control.textContent = value;
          });
          return;
        }
        case 'editor-toggle-date': {
          const input = dialog.querySelector('#med-form [name="start"]');
          if (!input) return;
          openDatePicker(input.value, value => {
            input.value = value;
            syncEditorDateDisplay();
            editorCourseHint();
          });
          return;
        }
        case 'open-cabinet':
        case 'open-plans': switchView('plans'); return;
        case 'view-product': openProduct(id); return;
        case 'product-back': switchView('plans'); return;
        case 'buy-product': buyProduct(id); return;
        case 'renew-plan':
          try {
            api.renew(pid, id);
            toast('已提交复购申请');
          } catch (error) {
            toast(error.message);
          }
          render();
          return;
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
        case 'from-orders': showOrderPicker(); return;
        case 'capture-example': await recognize(photos.demoFile(id)); return;
        case 'capture-fill': showMedEditor({source: 'manual', image: control.photo}, null); return;
        case 'view-prescription':
          showFullImage('处方照片', builder.sourcePhoto);
          return;
        case 'edit-draft':
          if (builder.items.length > 1) {
            showEditorOverview();
            openFocusEditor(Number(id));
          } else showMedEditor(builder.items[Number(id)], {index: Number(id)});
          return;
        case 'overview-edit-item': openFocusEditor(Number(id)); return;
        case 'overview-remove-item': {
          const index = Number(id);
          if (!builder?.items[index]) return;
          const [removed] = builder.items.splice(index, 1);
          refreshOverviewForm();
          toast('已移除 ' + removed.name);
          return;
        }
        case 'close-focus-editor': closeFocusEditor(); return;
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
        case 'choose-dosage': openDosagePicker(); return;
        case 'choose-unit': openUnitPicker(); return;
        case 'toggle-period':
          if (expandedPeriods.has(id)) expandedPeriods.delete(id);
          else expandedPeriods.add(id);
          break;
        case 'open-reminder': showReminder(id); return;
        case 'take-now': {
          const time = control.closest('[data-time]').dataset.time;
          api.check(pid, id, selectedDate, time, 'taken');
          toast('已记录为已服用');
          break;
        }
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
        case 'open-v2-reminder-sheet': {
          const date = control.dataset.date || selectedDate;
          showV2ReminderSheet(id, date, '');
          return;
        }
        case 'v2-open-plan-tab': {
          if (v2Embed) {
            window.parent.postMessage({type: 'patient-miniapp:v2-open-plan-tab'}, location.protocol === 'file:' ? '*' : location.origin);
          } else {
            switchView('plans');
          }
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
        case 'history': selectedDate = shiftDate(today(), -1); calendarExpanded = false; break;
        case 'today': selectedDate = today(); calendarExpanded = false; break;
        case 'pick-date':
          if (id && id <= today()) {
            selectedDate = id;
            calendarExpanded = false;
          }
          break;
        case 'pick-week': {
          const next = shiftDate(selectedDate, Number(id));
          if (next <= today()) selectedDate = next;
          break;
        }
        case 'toggle-calendar':
          calendarExpanded = !calendarExpanded;
          if (calendarExpanded) calendarMonth = selectedDate.slice(0, 7);
          break;
        case 'calendar-month': {
          const [year, month] = calendarMonth.split('-').map(Number);
          const next = new Date(year, month - 1 + Number(id), 1);
          const nextMonth = next.getFullYear() + '-' + twoDigits(next.getMonth() + 1);
          if (Number(id) < 0 || nextMonth <= today().slice(0, 7)) calendarMonth = nextMonth;
          break;
        }
        default: return;
      }
      render();
    } catch (error) { toast(error.message); }
  });

  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    syncModuleNavigation();
    if (routineDialog.open) routineDialog.close();
    if (dosageDialog.open) dosageDialog.close();
    if (mealDialog.open) mealDialog.close();
    if (timeDialog.open) timeDialog.close();
    if (dateDialog.open) dateDialog.close();
    if (frequencyDialog.open) frequencyDialog.close();
    if (unitDialog.open) unitDialog.close();
    captureSequence += 1;
    editBeforeDelete = undefined;
    reminderSlot = undefined;
    (visiblePeriodControl(dialogOrigin) || content).focus({preventScroll: true});
  });
  dialog.addEventListener('cancel', event => {
    if (focusSheetOpen()) {
      event.preventDefault();
      closeFocusEditor();
      return;
    }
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
    } else if (editor.specialTimes) {
      editor.dailyTimes = fields.getAll('doseTime').map((time, index) => {
        const previous = editor.dailyTimes[index];
        return {time, preset: previous?.preset && previous.time === time};
      });
      if (editor.frequency.count) editor.dailyTimesByCount.set(editor.frequency.count, editor.dailyTimes);
    }
    if (next.intervalHours) {
      if (!editor.firstTime) {
        const fallback = editor.specialTimes ? editor.dailyTimes.find(entry => entry.time)?.time : '';
        editor.firstTime = fallback || defaultFirstTime;
      }
    } else {
      if (editor.frequency.id !== next.id) editor.specialTimes = false;
      if (editor.specialTimes) {
        editor.dailyTimes = fillReminderTimes(next, editor.dailyTimesByCount.get(next.count) || editor.dailyTimes);
      } else {
        const routine = routineTimes(next);
        editor.dailyTimes = routine.length ? routine.map(time => ({time, preset: true}))
          : fillReminderTimes(next, editor.dailyTimesByCount.get(next.count) || []);
      }
    }
    editor.frequency = next;
    updateReminderFields();
    dialog.querySelector('#med-error').textContent = '';
    frequencyDialog.close();
  });
  dosageFormElement.addEventListener('change', () => { confirmDosage.disabled = !dosageOptions.querySelector(':checked'); });
  dosageFormElement.addEventListener('submit', event => {
    event.preventDefault();
    const selected = dosageFormElement.querySelector(':checked')?.value;
    const next = dosageForms.find(form => form.label === selected);
    if (!next) return;
    editor.dosageForm = next;
    const value = dialog.querySelector('#med-dosage-value');
    if (value) value.textContent = next.label;
    const unit = dialog.querySelector('#med-dose-unit');
    if (unit) unit.textContent = next.unit;
    const unitInput = dialog.querySelector('#med-form [name="unit"]');
    if (unitInput) unitInput.value = next.unit;
    dialog.querySelector('.dosage-trigger')?.setAttribute('aria-expanded', 'false');
    dialog.querySelector('#med-error').textContent = '';
    dosageDialog.close();
    dialog.querySelector('.dosage-trigger')?.focus({preventScroll: true});
  });
  dosageDialog.querySelector('[data-dosage-cancel]').addEventListener('click', () => dosageDialog.close());
  dosageDialog.addEventListener('close', () => {
    if (!dialog.open || dosageDialog.open) return;
    const trigger = dialog.querySelector('.dosage-trigger');
    trigger?.setAttribute('aria-expanded', 'false');
    trigger?.focus({preventScroll: true});
  });
  mealForm.addEventListener('change', () => { confirmMeal.disabled = !mealOptions.querySelector(':checked'); });
  mealForm.addEventListener('submit', event => {
    event.preventDefault();
    const selected = mealOptions.querySelector(':checked')?.value;
    if (!selected) return;
    editor.meal = selected;
    const value = dialog.querySelector('#med-meal-value');
    if (value) value.textContent = selected;
    dialog.querySelector('.meal-trigger')?.setAttribute('aria-expanded', 'false');
    dialog.querySelector('#med-error').textContent = '';
    mealDialog.close();
    dialog.querySelector('.meal-trigger')?.focus({preventScroll: true});
  });
  mealDialog.querySelector('[data-meal-cancel]').addEventListener('click', () => {
    dialog.querySelector('.meal-trigger')?.setAttribute('aria-expanded', 'false');
    mealDialog.close();
  });
  timeDialog.addEventListener('click', event => {
    const item = event.target.closest('[data-time-part]');
    if (!item) return;
    if (item.dataset.timePart === 'hour') timePickerHour = item.dataset.id;
    else timePickerMinute = item.dataset.id;
    renderTimePicker();
  });
  timeForm.addEventListener('submit', event => {
    event.preventDefault();
    const value = timePickerHour + ':' + timePickerMinute;
    const callback = timePickerCallback;
    timePickerCallback = null;
    timeDialog.close();
    callback?.(value);
  });
  timeDialog.querySelector('[data-time-cancel]').addEventListener('click', () => {
    timePickerCallback = null;
    timeDialog.close();
    dialog.querySelector('.time-chip-face:focus, .time-chip-face')?.focus({preventScroll: true});
  });
  dateDialog.addEventListener('click', event => {
    const item = event.target.closest('[data-date-part]');
    if (!item) return;
    const value = Number(item.dataset.id);
    if (item.dataset.datePart === 'year') datePickerValue.year = value;
    else if (item.dataset.datePart === 'month') datePickerValue.month = value;
    else datePickerValue.day = value;
    const maxDay = new Date(datePickerValue.year, datePickerValue.month, 0).getDate();
    if (datePickerValue.day > maxDay) datePickerValue.day = maxDay;
    renderDatePicker();
  });
  dateForm.addEventListener('submit', event => {
    event.preventDefault();
    const {year, month, day} = datePickerValue;
    const value = year + '-' + twoDigits(month) + '-' + twoDigits(day);
    const callback = datePickerCallback;
    datePickerCallback = null;
    dateDialog.close();
    callback?.(value);
    dialog.querySelector('.editor-date-trigger')?.focus({preventScroll: true});
  });
  dateDialog.querySelector('[data-date-cancel]').addEventListener('click', () => {
    datePickerCallback = null;
    dateDialog.close();
    dialog.querySelector('.editor-date-trigger')?.focus({preventScroll: true});
  });
  routineDialog.querySelector('[data-routine-cancel]').addEventListener('click', () => routineDialog.close());
  routineForm.addEventListener('submit', event => {
    event.preventDefault();
    const next = {...globalRoutine};
    routineSlots.forEach(([key]) => {
      const value = routineForm.elements[key].value;
      if (/^\d{2}:\d{2}$/.test(value)) next[key] = value;
    });
    globalRoutine = next;
    try { window.localStorage.setItem(routineStorageKey, JSON.stringify(next)); } catch {}
    if (editor && !editor.frequency.intervalHours && !editor.specialTimes) {
      editor.dailyTimes = routineTimes(editor.frequency).map(time => ({time, preset: true}));
    }
    routineDialog.close();
    if (dialog.open) {
      updateReminderFields();
      dialog.querySelector('#med-error').textContent = '';
    }
  });
  dialog.addEventListener('input', event => {
    const {name, value} = event.target;
    if (name === 'start' || name === 'days') editorCourseHint();
    if (name === 'firstTime' || name === 'doseTime') {
      event.target.closest('.time-chip')?.querySelector('.time-chip-value') && (event.target.closest('.time-chip').querySelector('.time-chip-value').textContent = value || '选择时间');
    }
    if (name === 'firstTime') {
      const preview = dialog.querySelector('.interval-preview');
      if (preview) preview.innerHTML = intervalPreview(editor.frequency, value || defaultFirstTime);
    }
  });
  dialog.addEventListener("change", async event => {
    const input = event.target;
    if (input.name === 'specialTimes') {
      editor.specialTimes = input.checked;
      if (editor.specialTimes) {
        const routine = routineTimes(editor.frequency);
        editor.dailyTimes = Array.from({length: editor.frequency.count}, (_, index) => ({
          time: editor.dailyTimes[index]?.time || routine[index] || '', preset: false}));
      } else {
        editor.dailyTimes = routineTimes(editor.frequency).map(time => ({time, preset: true}));
      }
      updateReminderFields();
      return;
    }
    if (input.name === 'longTerm') {
      editor.longTerm = input.checked;
      const wrap = dialog.querySelector('.editor-days-wrap');
      if (wrap) wrap.hidden = editor.longTerm;
      editorCourseHint();
      return;
    }
    if (input.name === 'start' || input.name === 'days') { editorCourseHint(); }
    if (input.name === 'order') {
      const form = input.closest('#order-form');
      if (!form) return;
      const count = form.querySelectorAll('input[name="order"]:checked').length;
      form.querySelector('.order-count').textContent = '已选 ' + count + ' 种';
      form.querySelector('[type="submit"]').disabled = !count;
      return;
    }
    const file = input.files?.[0];
    if (!file || !input.dataset.photo) return;
    input.value = '';
    if (input.dataset.photo === 'scan') { await recognize(file); return; }
    const current = editor;
    try {
      const image = await photos.thumbnail(file);
      if (editor !== current || !dialog.open) return;
      current.med = {...current.med, image};
      const preview = dialog.querySelector('.editor-image-preview');
      if (preview) preview.innerHTML = thumbnail(current.med);
    } catch (error) {
      if (editor === current && dialog.open) dialog.querySelector('#med-error').textContent = error.message;
    }
  });
  dialog.addEventListener('submit', event => {
    if (event.target.id === 'overview-form') {
      event.preventDefault();
      const pending = builder.items.map((med, index) => medIsComplete(med) ? null : index).filter(index => index !== null);
      const error = dialog.querySelector('#overview-error');
      if (pending.length) {
        if (error) error.textContent = '还有 ' + pending.length + ' 种药用法待完善，请先点击卡片补全。';
        const first = dialog.querySelector('.overview-card[data-id="' + pending[0] + '"]');
        first?.scrollIntoView({block: 'center'});
        first?.focus({preventScroll: true});
        return;
      }
      saveOverviewAll();
      return;
    }
    if (event.target.id === 'med-service-form') {
      event.preventDefault();
      const serviceId = new FormData(event.target).get('service');
      if (serviceById.has(serviceId)) { dialog.close(); openUpload(serviceId); }
      return;
    }
    if (event.target.id === 'order-form') {
      event.preventDefault();
      const ids = new FormData(event.target).getAll('order');
      if (ids.length) importOrders(ids);
      return;
    }
    if (event.target.id === 'cabinet-service-form') {
      event.preventDefault();
      const serviceId = new FormData(event.target).get('service');
      if (serviceById.has(serviceId)) {
        dialog.close();
        openCabinetAdd(serviceId);
      }
      return;
    }
    if (event.target.id !== 'med-form') return;
    event.preventDefault();
    const fields = new FormData(event.target);
    const startDate = fields.get('start');
    const days = Number(fields.get('days'));
    const {frequency} = editor;
    const firstTime = fields.get('firstTime') || defaultFirstTime;
    const times = frequency.intervalHours ? api.intervalTimes(frequency.id, firstTime)
      : editor.specialTimes ? fields.getAll('doseTime').sort() : routineTimes(frequency);
    const next = {...editor.med, name: fields.get('drugName').trim(), dose: Number(fields.get('dose')),
      unit: fields.get('unit').trim(), frequency: frequency.id, firstTime, times, startDate,
      endDate: editor.longTerm ? '' : days ? shiftDate(startDate, days - 1) : '',
      meal: editor.meal || ''};
    if (miniapp) {
      next.specification = fields.get('specification');
      if (editor.target?.activeId) next.remindersEnabled = fields.has('enabled');
    }
    try {
      if (!next.unit) {
        dialog.querySelector('.dosage-trigger')?.focus();
        throw Error('请选择药品剂型。');
      }
      if (!next.name || next.dose <= 0) throw Error('请填写药品名称和有效的用量。');
      if (!frequency.count) {
        dialog.querySelector('.frequency-trigger').focus();
        throw Error('请选择用药频次。');
      }
      if (days && !/^\d{4}-\d\d-\d\d$/.test(next.endDate)) throw Error('请填写有效的用药天数。');
      if (!editor.longTerm && (!days || days < 1)) throw Error('请填写服药天数。');
      if (next.endDate && next.endDate < startDate) throw Error('结束日期不能早于开始日期。');
      if (new Set(times).size !== times.length) throw Error('同一种药的提醒时间不能重复。');
      if (editor.sheetMode) {
        const context = editor.context;
        if (context === 'active') {
          const saved = api.updateMedication(pid, editor.target.activeId, next);
          closeFocusEditor();
          render();
          toast(saved.remindersEnabled === false ? '已关闭服药提醒' :
            saved.effectiveDate > today() ? simpleDate(saved.effectiveDate) + ' 起按新计划提醒' : '已保存用药计划');
          return;
        }
        if (context === 'overview' || context === 'draft') {
          builder.items[editor.target.index] = next;
          closeFocusEditor();
          if (context === 'overview') refreshOverviewForm();
          else render();
          toast(context === 'overview' ? '已完善 ' + next.name + ' 的用法' : '已保存用法');
          return;
        }
        builder.items.push(next);
        closeFocusEditor();
        render();
        toast('已加入计划');
        return;
      }
      if (editor.target?.activeId) {
        const saved = api.updateMedication(pid, editor.target.activeId, next);
        toast(saved.remindersEnabled === false ? '已关闭服药提醒' :
          saved.effectiveDate > today() ? simpleDate(saved.effectiveDate) + ' 起按新计划提醒' : '已保存用药计划');
      } else if (editor.target) builder.items[editor.target.index] = next;
      else builder.items.push(next);
      dialog.close();
      if (view === 'setup' || editor.target?.activeId) render(); else switchView('setup');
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
      if (dateDialog.open) return gesture.click(dateDialog, '[data-date-cancel]');
      if (timeDialog.open) return gesture.click(timeDialog, '[data-time-cancel]');
      if (dosageDialog.open) return gesture.click(dosageDialog, '[data-dosage-cancel]');
      if (mealDialog.open) return gesture.click(mealDialog, '[data-meal-cancel]');
      if (routineDialog.open) return gesture.click(routineDialog, '[data-routine-cancel]');
      if (unitDialog.open) return gesture.click(unitDialog, '[data-unit-cancel]');
      if (frequencyDialog.open) return gesture.click(frequencyDialog, '[data-frequency-cancel]');
      if (dialog.open) {
        if (focusSheetOpen()) { closeFocusEditor(); return true; }
        if (editBeforeDelete) return gesture.click(dialog, '[data-action="return-to-edit"]');
        if (!gesture.click(dialog, '[data-action="dismiss"]')) dialog.close();
        return true;
      }
      if (view === 'product') { switchView('plans'); return true; }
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
  let stockDrag = null;
  const finishStockDrag = () => {
    if (!stockDrag) return;
    const {track, moved} = stockDrag;
    stockDrag = null;
    track.classList.remove('is-dragging');
    if (moved) {
      track.dataset.justDragged = '1';
      window.setTimeout(() => { delete track.dataset.justDragged; }, 0);
    }
  };
  document.addEventListener('pointerdown', event => {
    const track = event.target.closest?.('.cabinet-stock-track');
    if (!track || event.pointerType !== 'mouse' || event.button !== 0) return;
    stockDrag = {track, startX: event.clientX, startLeft: track.scrollLeft, moved: false};
    track.classList.add('is-dragging');
  });
  window.addEventListener('pointermove', event => {
    if (!stockDrag) return;
    const dx = event.clientX - stockDrag.startX;
    if (Math.abs(dx) > 4) stockDrag.moved = true;
    if (!stockDrag.moved) return;
    event.preventDefault();
    stockDrag.track.scrollLeft = stockDrag.startLeft - dx;
  });
  window.addEventListener('pointerup', finishStockDrag);
  window.addEventListener('pointercancel', finishStockDrag);
  document.addEventListener('click', event => {
    const track = event.target.closest?.('.cabinet-stock-track');
    if (!track?.dataset.justDragged) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  if (previewScene === 'active') {
    const items = api.get(pid).orders.map(order => {
      const draft = api.receive(pid, order.id);
      return {...draft, planId: draft.id};
    });
    api.confirmTreatment(pid, {name: '本次用药计划', items});
  }
  function ensureV2DailyDemoData() {
    if (!v2Embed || pid !== 'patient-demo-1') return;
    try {
      const date = today();
      const start = shiftDate(date, -10);
      const basePlan = {startDate: start, endDate: '', remindersEnabled: true, serviceId: 'weight'};
      const demoSpecs = [
        {name: '奥利司他胶囊', unit: '粒', dose: 1, frequency: 'BID', times: ['08:00', '18:30'], meal: '餐后'},
        {name: '盐酸二甲双胍片 0.5g', unit: '片', dose: 1, frequency: 'BID', times: ['08:00', '18:30'], meal: '餐后'},
        {name: '盐酸氨溴索片 30mg', unit: '片', dose: 1, frequency: 'TID', times: ['08:00', '12:30', '18:30'], meal: '餐后'},
        {name: '阿托伐他汀钙片 20mg', unit: '片', dose: 1, frequency: 'QD', times: ['21:00'], meal: '睡前'}
      ];
      const state = api.get(pid);
      const demoPlans = () => {
        const current = api.get(pid).plans;
        return demoSpecs.map(spec => current.find(plan =>
          plan.name === spec.name && plan.status === 'active' && plan.remindersEnabled !== false));
      };
      let plans = demoPlans();
      if (plans.some(plan => !plan)) {
        const treatment = api.confirmTreatment(pid, {
          name: '日常用药计划',
          items: demoSpecs.map(spec => ({...basePlan, ...spec}))
        });
        plans = demoSpecs.map(spec => (treatment.plans || []).find(plan => plan.name === spec.name));
      }
      window.localStorage.setItem('zmn.prototype.medication.v2DailyDemo.v1', '1');
    } catch (error) {
      console.warn('v2 daily demo seed skipped', error);
    }
  }
  window.addEventListener('message', event => {
    if (!v2Embed || event.data?.type !== 'v2-open-reminder-sheet') return;
    const time = String(event.data.time || '');
    if (!/^\d{2}:\d{2}$/.test(time)) return;
    selectedDate = today();
    render(true);
    showV2ReminderSheet(time, selectedDate, String(event.data.channel || ''));
  });
  ensureV2DailyDemoData();
  render();
})();
