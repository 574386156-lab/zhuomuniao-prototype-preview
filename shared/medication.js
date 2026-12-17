(function (root) {
  'use strict';

  const prefix = 'zmn.prototype.medication.v1/';
  const previewParams = new URLSearchParams(root.location.search);
  const requestedScene = previewParams.get('medicationScene');
  const previewScene = root.location.pathname.endsWith('/medication-patient.html') &&
    previewParams.get('from') === 'patient-prototype' && ['empty', 'received', 'active'].includes(requestedScene)
    ? requestedScene : '';
  const previewRecords = previewScene ? new Map() : null;
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
  const dailyFrequencies = ['QD', 'BID', 'TID', 'QID'].map((id, index) => {
    const count = index + 1;
    return Object.freeze({id, label: '每日 ' + count + ' 次', count, intervalHours: 0});
  });
  const frequencies = Object.freeze(dailyFrequencies.concat([1, 2, 4, 6, 8, 12].map(intervalHours => Object.freeze({
    id: intervalHours === 1 ? 'QH' : 'Q' + intervalHours + 'h',
    label: (intervalHours === 1 ? '每小时' : '每 ' + intervalHours + ' 小时') + ' 1 次',
    count: 24 / intervalHours, intervalHours
  }))));
  const frequenciesById = new Map(frequencies.map(specification => [specification.id, specification]));
  const seeds = [
    {
      id: 'example-a', name: '示例药 A（虚构）', unit: '片',
      symptoms: ['打喷嚏', '鼻痒', '鼻子痒'],
      instructions: '示例适用症状为鼻痒、连续打喷嚏。已有处方时，按处方安排生成提醒。',
      faq: [{question: '签收后在哪里查看提醒？', answer: '在用药计划中确认提醒时间，之后可以在当日用药中查看。'}],
      dose: 1, times: ['08:00', '20:00']
    },
    {
      id: 'example-b', name: '示例药 B（虚构）', unit: '粒',
      symptoms: ['腹胀', '肚子胀'],
      instructions: '示例适用症状为饭后腹胀。用药计划可与其他药品按同一时间合并提醒。',
      faq: [{question: '两种药在同一时间怎么记录？', answer: '打开对应时间的用药卡片，可以逐项记录每种药是否服用。'}],
      dose: 1, times: ['08:00', '13:00', '20:00']
    }
  ];

  function id() {
    if (typeof root.crypto.randomUUID === 'function') return root.crypto.randomUUID();
    const bytes = root.crypto.getRandomValues(new Uint8Array(16));
    return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
  }
  function key(base, value) { return base + '/' + encodeURIComponent(value); }
  function read(k) {
    const raw = previewRecords ? previewRecords.get(k) : root.localStorage.getItem(k);
    return raw == null ? null : JSON.parse(raw);
  }
  function put(base, item) {
    const record = key(base, item.id);
    const value = JSON.stringify(item);
    if (previewRecords) previewRecords.set(record, value);
    else root.localStorage.setItem(record, value);
    return item;
  }
  function entries(base) {
    const keys = previewRecords ? [...previewRecords.keys()] :
      Array.from({length: root.localStorage.length}, (_, i) => root.localStorage.key(i));
    return keys.filter(k => k?.startsWith(base + '/')).map(read);
  }
  function patient(pid) {
    if (typeof pid !== 'string' || !pid.trim()) throw Error('请选择患者');
    return key(prefix + 'patients', pid);
  }
  function required(record) {
    if (!record) throw Error('记录不存在');
    return record;
  }
  function decimal(value, label) {
    const n = Number(value);
    if (!Number.isFinite(n) || n <= 0) throw Error('请填写有效的' + label);
    return n;
  }
  function normalizedTimes(values) {
    if (!Array.isArray(values) || !values.length ||
        values.some(t => typeof t !== 'string' || !timePattern.test(t)) ||
        new Set(values).size !== values.length) throw Error('请填写有效且不重复的用药时间');
    return values.slice().sort();
  }
  function regimen(value) {
    return {dose: decimal(value.dose, '每次用量'), times: normalizedTimes(value.times)};
  }
  function frequencyFor(plan) {
    const count = plan?.times?.length ?? 0;
    return frequenciesById.get(plan?.frequency) || dailyFrequencies[count - 1] ||
      {id: '', label: '每日 ' + count + ' 次', count, intervalHours: 0};
  }
  function intervalTimes(frequencyId, firstTime) {
    const specification = frequenciesById.get(frequencyId);
    if (!specification?.intervalHours || typeof firstTime !== 'string' || !timePattern.test(firstTime)) return [];
    const [hours, minutes] = firstTime.split(':').map(Number);
    return Array.from({length: specification.count}, (_, index) => {
      const hour = (hours + index * specification.intervalHours) % 24;
      return String(hour).padStart(2, '0') + ':' + String(minutes).padStart(2, '0');
    }).sort();
  }
  function reminderFields(input) {
    const {frequency, firstTime} = input;
    if (frequency == null || frequency === '') {
      return {times: normalizedTimes(input.times), frequency: undefined, firstTime: undefined};
    }
    const specification = frequenciesById.get(frequency);
    if (!specification) throw Error('请选择有效的用药频次');
    if (specification.intervalHours) {
      const times = intervalTimes(frequency, firstTime);
      if (!times.length) throw Error('请填写有效的首个提醒时间');
      return {times, frequency, firstTime};
    }
    const times = normalizedTimes(input.times);
    if (times.length !== specification.count) throw Error('提醒时间数量需与用药频次一致');
    return {times, frequency, firstTime: undefined};
  }
  function today() {
    const d = new Date();
    return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  }
  const dayLength = 86400000;
  function dayNumber(date) {
    const ms = Date.parse(date + 'T00:00:00Z');
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !Number.isFinite(ms) ||
        new Date(ms).toISOString().slice(0, 10) !== date) throw Error('请选择有效的日期');
    return ms / dayLength;
  }
  function shift(date, days) {
    return new Date((dayNumber(date) + days) * dayLength).toISOString().slice(0, 10);
  }
  function validatePlanDates(startDate, endDate) {
    const start = dayNumber(startDate);
    if (endDate && dayNumber(endDate) < start) throw Error('结束日期不能早于开始日期');
  }

  const drugsKey = prefix + 'drugs';
  function catalog() {
    const records = new Map(seeds.map(drug => [drug.id, JSON.parse(JSON.stringify(drug))]));
    entries(drugsKey).forEach(drug => records.set(drug.id, drug));
    return Array.from(records.values());
  }
  function saveDrug(drug) {
    const name = String(drug.name || '').trim();
    const unit = String(drug.unit || '').trim();
    const instructions = String(drug.instructions || '').trim();
    if (!name || !unit || !instructions) throw Error('请填写药品名称、单位和说明书');
    const symptoms = Array.from(new Set((drug.symptoms || []).map(s => String(s).trim()).filter(Boolean)));
    const faq = (drug.faq || []).map(item => {
      const question = String(item.question || '').trim(), answer = String(item.answer || '').trim();
      if (!question || !answer) throw Error('请填写完整的问题和回答');
      return {question, answer};
    });
    return put(drugsKey, Object.assign({id: drug.id || id(), name, unit, instructions, symptoms, faq, image: drug.image || ''}, regimen(drug)));
  }
  function match(text) {
    const input = String(text || '').trim().toLocaleLowerCase();
    if (!input) return [];
    return catalog().filter(drug => input.includes(drug.name.toLocaleLowerCase()) ||
      drug.symptoms.some(word => input.includes(word.toLocaleLowerCase())));
  }

  function ordersFor(pid) {
    const base = patient(pid);
    const saved = entries(base + '/orders');
    if (pid === 'patient-demo-1') {
      const samples = [
        {id: 'example-order-a', drugId: 'example-a', quantity: 6, durationDays: 3, prescription: {dose: 1, times: ['08:00', '20:00']}},
        {id: 'example-order-b', drugId: 'example-b', quantity: 21, durationDays: 7, prescription: null}
      ];
      saved.unshift(...samples.map(row => ({status: 'ordered', deliveryStatus: 'signed', createdAt: null, ...row})));
    }
    return saved;
  }
  function treatmentPlans(treatment) {
    return treatment.plans.map(plan => ({...plan, treatmentId: treatment.id, treatmentName: treatment.name}));
  }
  function findPlan(base, id) {
    const treatment = entries(base + '/treatments').find(group => group.plans.some(plan => plan.id === id));
    return treatment ? treatmentPlans(treatment).find(plan => plan.id === id) : read(key(base + '/plans', id));
  }
  function savePlan(base, plan) {
    if (!plan.treatmentId) return put(base + '/plans', plan);
    const treatment = required(read(key(base + '/treatments', plan.treatmentId)));
    treatment.plans = treatment.plans.map(entry => entry.id === plan.id ? plan : entry);
    put(base + '/treatments', treatment);
    return plan;
  }
  function get(pid, {includeDeleted = false} = {}) {
    const base = patient(pid);
    const treatments = entries(base + '/treatments').map(group => ({...group, plans: treatmentPlans(group)}));
    const groupedPlans = treatments.flatMap(group => group.plans);
    const groupedIds = new Set(groupedPlans.map(plan => plan.id));
    const plans = entries(base + '/plans').filter(plan => !groupedIds.has(plan.id)).concat(groupedPlans);
    const received = new Set(plans.map(plan => plan.orderId));
    const orders = ordersFor(pid).map(order => Object.assign(order, {status: received.has(order.id) ? 'received' : 'ordered'}));
    const visible = plan => includeDeleted || !plan.deletedDate;
    return {orders, plans: plans.filter(visible),
      treatments: treatments.map(group => ({...group, plans: group.plans.filter(visible)})).filter(group => group.plans.length),
      checks: entries(base + '/checks'), renewals: entries(base + '/renewals')};
  }
  function buy(pid, input) {
    const base = patient(pid);
    required(catalog().find(drug => drug.id === input.drugId));
    const quantity = decimal(input.quantity, '购药总量');
    const prescription = input.prescription ? regimen(input.prescription) : null;
    const serviceId = String(input.serviceId || '').trim() || undefined;
    return put(base + '/orders', {id: id(), drugId: input.drugId, quantity, prescription, status: 'ordered',
      createdAt: Date.now(), serviceId, deliveryStatus: input.signed ? 'signed' : undefined});
  }
  function receive(pid, orderId) {
    const base = patient(pid);
    const planId = 'plan-' + orderId;
    const existing = findPlan(base, planId);
    if (existing) return existing;
    const order = required(ordersFor(pid).find(row => row.id === orderId));
    const drug = required(catalog().find(row => row.id === order.drugId));
    const startDate = today();
    return put(base + '/plans', Object.assign({
      id: planId, orderId, drugId: drug.id, name: drug.name, unit: drug.unit, quantity: order.quantity,
      status: 'pending', source: order.prescription ? 'prescription' : 'instructions',
      startDate, endDate: order.durationDays ? shift(startDate, order.durationDays - 1) : '',
      image: drug.image || '', schedules: [], createdAt: Date.now(), serviceId: order.serviceId
    }, regimen(order.prescription || drug)));
  }
  function editablePlan(input) {
    const name = String(input.name || '').trim();
    const unit = String(input.unit || '').trim();
    if (!name || !unit) throw Error('请填写药品名称和用量单位');
    const {startDate, endDate = ''} = input;
    validatePlanDates(startDate, endDate);
    return {dose: decimal(input.dose, '每次用量'), ...reminderFields(input), name, unit, startDate, endDate,
      image: String(input.image || '').trim(), meal: String(input.meal || '').trim(),
      specification: String(input.specification || '').trim(), remindersEnabled: input.remindersEnabled !== false};
  }
  function scheduleSnapshot(plan, from) {
    const {name, unit, dose, times, startDate, endDate, image, meal, specification, scheduleOnly, frequency, firstTime} = plan;
    return {from, name, unit, dose, times, startDate, endDate, image, meal, specification, scheduleOnly, frequency, firstTime};
  }
  function readSchedule(plan, row) {
    // Legacy snapshots have fixed times even after the current plan switches to an interval.
    return {...scheduleSnapshot(plan, row.from), ...row, frequency: row.frequency, firstTime: row.firstTime};
  }
  function startMedication(input, draft) {
    const fields = editablePlan({...draft, ...input});
    const plan = {
      id: draft?.id || 'plan-manual-' + id(), source: input.source === 'ocr' ? 'ocr' : 'manual', createdAt: Date.now(),
      ...draft, ...fields, status: 'active', scheduleOnly: true, effectiveDate: fields.startDate,
      serviceId: draft?.serviceId || String(input.serviceId || '').trim() || undefined
    };
    plan.schedules = [scheduleSnapshot(plan, plan.effectiveDate)];
    return plan;
  }
  function createPlan(pid, input) {
    return put(patient(pid) + '/plans', startMedication(input));
  }
  function confirmTreatment(pid, input) {
    const base = patient(pid);
    const previous = input.id ? required(read(key(base + '/treatments', input.id))) : null;
    const name = String(input.name ?? previous?.name ?? '').trim();
    if (!name) throw Error('请填写计划名称');
    if (!Array.isArray(input.items) || !input.items.length) throw Error('请至少添加一种药品');
    const drafts = new Set();
    const added = input.items.map((item, index) => {
      try {
        if (!item.planId) return startMedication(item);
        const plan = required(findPlan(base, item.planId));
        if (plan.status !== 'pending') throw Error('该药品已开启提醒，请刷新计划');
        if (drafts.has(item.planId)) throw Error('该药品已在当前计划中');
        drafts.add(item.planId);
        return startMedication(item, plan);
      } catch (error) {
        error.itemIndex = index;
        throw error;
      }
    });
    if (!previous) {
      const activeIds = new Set(added.map(plan => plan.id));
      get(pid).plans
        .filter(plan => plan.status === 'active' && !plan.deletedDate && !activeIds.has(plan.id) && plan.remindersEnabled !== false)
        .forEach(plan => {
          const {treatmentId, treatmentName, ...rest} = plan;
          savePlan(base, {...rest, treatmentId, remindersEnabled: false});
        });
    }
    const treatment = {id: previous?.id || 'treatment-' + id(), name, plans: (previous?.plans || []).concat(added)};
    put(base + '/treatments', treatment);
    return {...treatment, plans: treatmentPlans(treatment)};
  }
  function nextEditableDate(base, planId, now) {
    const latest = entries(base + '/checks').reduce((date, check) =>
      check.planId === planId && check.date > date ? check.date : date, '');
    return latest >= now ? shift(latest, 1) : now;
  }
  function updateMedication(pid, planId, changes) {
    const base = patient(pid);
    const plan = required(findPlan(base, planId));
    if (plan.status !== 'active') throw Error('请先确认用药计划');
    if (plan.deletedDate) throw Error('这条用药记录已删除');
    const fields = editablePlan({...plan, ...changes});
    const {meal, specification, remindersEnabled, ...schedule} = fields;
    const hasScheduleChange = Object.entries(schedule).some(([name, value]) =>
      name === 'times' ? value.join() !== plan.times.join() : (value ?? '') !== (plan[name] ?? ''));
    if (!hasScheduleChange) {
      const hasDetailChange = meal !== (plan.meal || '') || specification !== (plan.specification || '') ||
        remindersEnabled !== (plan.remindersEnabled !== false);
      return hasDetailChange ? savePlan(base, {...plan, meal, specification, remindersEnabled}) : plan;
    }
    const effectiveDate = nextEditableDate(base, plan.id, today());
    const earlier = plan.schedules.filter(row => row.from < effectiveDate).map(row => readSchedule(plan, row));
    const updated = {...plan, ...fields, effectiveDate, scheduleOnly: true, schedules: earlier};
    updated.schedules.push(scheduleSnapshot(updated, effectiveDate));
    return savePlan(base, updated);
  }
  function deleteMedication(pid, planId) {
    const base = patient(pid);
    const plan = required(findPlan(base, planId));
    if (plan.deletedDate) return plan;
    return savePlan(base, {...plan, deletedDate: today(), remindersEnabled: false});
  }
  function prepareConfirmation(base, plan, changes) {
    const times = normalizedTimes(changes.times || plan.times);
    const now = today();
    let effectiveDate;
    if (plan.status === 'pending') {
      plan.dose = decimal(changes.dose === undefined ? plan.dose : changes.dose, '每次用量');
      plan.startDate = changes.startDate || plan.startDate;
      if (changes.endDate !== undefined) plan.endDate = changes.endDate;
      validatePlanDates(plan.startDate, plan.endDate);
      if (changes.scheduleOnly === true) plan.scheduleOnly = true;
      plan.status = 'active';
      effectiveDate = plan.startDate;
    } else {
      if (times.length !== plan.times.length || (changes.dose !== undefined && Number(changes.dose) !== plan.dose) ||
          (changes.startDate && changes.startDate !== plan.startDate) ||
          (changes.endDate !== undefined && (changes.endDate || '') !== (plan.endDate || ''))) {
        throw Error('已生效计划仅支持调整提醒时间');
      }
      if (times.join() === plan.times.join()) return null;
      if (plan.firstTime) throw Error('请在编辑用法中调整首个提醒时间');
      effectiveDate = nextEditableDate(base, plan.id, now);
      if (effectiveDate < plan.startDate) effectiveDate = plan.startDate;
      if (plan.endDate && effectiveDate > plan.endDate) throw Error('计划结束前已没有可调整的提醒');
    }
    plan.times = times;
    plan.effectiveDate = effectiveDate;
    plan.schedules = plan.schedules.filter(item => item.from < effectiveDate);
    plan.schedules.push(scheduleSnapshot(plan, effectiveDate));
    return plan;
  }
  function confirm(pid, planId, changes = {}) {
    const base = patient(pid), plan = required(findPlan(base, planId));
    const updated = prepareConfirmation(base, plan, changes);
    return updated ? savePlan(base, updated) : plan;
  }
  function confirmPlans(pid, requests) {
    const base = patient(pid);
    const planIds = requests.map(request => request.planId);
    if (!planIds.length || new Set(planIds).size !== planIds.length) throw Error('请选择需要开启提醒的药品');

    const pending = requests.map(({planId, changes = {}}) => {
      try {
        const plan = required(findPlan(base, planId));
        if (plan.status !== 'pending') throw Error('该药品已开启提醒，请刷新计划');
        return prepareConfirmation(base, plan, changes);
      } catch (error) {
        error.planId = planId;
        throw error;
      }
    });
    return pending.map(plan => put(base + '/plans', plan));
  }
  function estimate(plan, date) {
    const dailyDose = plan.dose * plan.times.length;
    const days = Math.floor(plan.quantity / dailyDose + 1e-9);
    const runoutDate = shift(plan.startDate, days);
    const elapsed = Math.max(0, dayNumber(date) - dayNumber(plan.startDate));
    const remainingDays = Math.max(0, days - elapsed);
    return {quantity: plan.quantity, dailyDose, days, runoutDate, remainingDays, reorderDue: remainingDays <= 3};
  }
  function supply(pid, planId, date = today()) {
    const plan = required(findPlan(patient(pid), planId));
    return plan.orderId ? estimate(plan, date) : null;
  }
  function scheduledMedication(plan, date) {
    if (plan.status !== 'active' || (plan.deletedDate && date >= plan.deletedDate)) return null;
    const row = plan.schedules.slice().reverse().find(schedule => schedule.from <= date);
    if (!row) return null;
    const schedule = readSchedule(plan, row);
    if (date < schedule.startDate || (schedule.endDate && date > schedule.endDate)) return null;
    if (schedule.scheduleOnly) {
      if (schedule.firstTime && date === schedule.startDate) {
        return {...schedule, times: schedule.times.filter(time => time >= schedule.firstTime)};
      }
      return schedule;
    }
    const elapsed = dayNumber(date) - dayNumber(schedule.startDate);
    const dosesLeft = Math.max(0, Math.floor(plan.quantity / schedule.dose + 1e-9) - elapsed * schedule.times.length);
    return {...schedule, times: schedule.times.slice(0, dosesLeft)};
  }
  function checkId(planId, date, time) { return [planId, date, time].join('|'); }
  function day(pid, date = today()) {
    dayNumber(date);
    const state = get(pid, {includeDeleted: true});
    const checks = new Map(state.checks.map(record => [record.id, record]));
    const groups = new Map();
    for (const plan of state.plans) {
      const schedule = scheduledMedication(plan, date);
      if (!schedule) continue;
      for (const time of schedule.times) {
        const record = checks.get(checkId(plan.id, date, time));
        if (!groups.has(time)) groups.set(time, []);
        const {name, dose, unit, image} = schedule;
        groups.get(time).push({planId: plan.id, drugId: plan.drugId, treatmentId: plan.treatmentId,
          treatmentName: plan.treatmentName, serviceId: plan.serviceId, remindersEnabled: plan.remindersEnabled !== false,
          name, unit, dose, image, checked: !!record, outcome: record ? record.outcome : ''});
      }
    }
    return Array.from(groups.keys()).sort().map(time => ({time, items: groups.get(time)}));
  }
  function check(pid, planId, date, time, outcome = 'taken') {
    dayNumber(date);
    const base = patient(pid);
    const plan = required(findPlan(base, planId));
    if (!['taken', 'skipped'].includes(outcome) || !scheduledMedication(plan, date)?.times.includes(time)) throw Error('此用药时段不可打卡');
    const id = checkId(planId, date, time);
    const old = read(key(base + '/checks', id));
    if (old && old.outcome === outcome) return old;
    return saveCheck(base, plan, date, time, outcome);
  }
  function saveCheck(base, plan, date, time, outcome) {
    const id = checkId(plan.id, date, time);
    return put(base + '/checks', {id, planId: plan.id, drugId: plan.drugId, date, time, outcome, updatedAt: Date.now()});
  }
  function checkGroup(pid, date, time, planIds) {
    dayNumber(date);
    const base = patient(pid);
    const plans = [...new Set(planIds)].map(planId => {
      const plan = required(findPlan(base, planId));
      if (!scheduledMedication(plan, date)?.times.includes(time)) throw Error('此用药时段不可打卡');
      return plan;
    });
    return plans.filter(plan => !read(key(base + '/checks', checkId(plan.id, date, time))))
      .map(plan => saveCheck(base, plan, date, time, 'taken'));
  }
  function renew(pid, planId) {
    const base = patient(pid);
    const plan = required(findPlan(base, planId));
    if (plan.status !== 'active') throw Error('请先确认用药计划');
    if (!plan.orderId) throw Error('该计划无关联订单');
    const id = 'renew-' + plan.id;
    return read(key(base + '/renewals', id)) ||
      put(base + '/renewals', {id, planId, drugId: plan.drugId, status: 'requested', createdAt: Date.now()});
  }
  root.Medication = {previewScene, catalog, saveDrug, match, get, buy, receive, createPlan, confirm, confirmPlans, confirmTreatment,
    updateMedication, deleteMedication, day, check, checkGroup, supply, renew, frequencies, frequencyFor, intervalTimes};
})(window);
