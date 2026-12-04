(function (root) {
  'use strict';

  const modes = [['all', '按托管账号选择'], ['tags', '按条件选择']];
  const filters = {
    doctor: { title: '所属托管账号', placeholder: '请选择托管账号', oldKey: 'doctorIds' },
    project: { title: '所属项目', placeholder: '请选择项目', oldKey: 'projects' },
    tag: { title: '患者标签', placeholder: '请选择标签', oldKey: 'tags' }
  };
  const unique = values => [...new Set(values.filter(Boolean))];
  const blankRow = () => ({ field: 'doctor', operator: 'include', values: [] });
  const supported = account => account.supportsMoments !== false &&
    !['workpro', 'workeasy'].includes(String(account.accountType || '').toLowerCase());

  function accounts(draft) {
    return draft.accountIds || draft.doctors || (draft.doctor ? [draft.doctor] : []);
  }

  function audienceMode(draft) {
    return draft.audience?.mode === 'segments' ? 'tags' : draft.audience?.mode || 'all';
  }

  function conditions(draft) {
    const scope = draft.audience || {};
    // Legacy segments used any matching patient tag, just like one include row.
    if (scope.mode === 'segments') return [{ field: 'tag', operator: 'include', values: unique(scope.segments || []) }];
    if (Array.isArray(scope.conditions)) return scope.conditions;
    if (scope.mode === 'tags') {
      const rows = Object.entries(filters).flatMap(([field, spec]) => {
        const values = scope[spec.oldKey] || (field === 'doctor' ? accounts(draft) : []);
        return values.length ? [{ field, operator: 'include', values: [...values] }] : [];
      });
      if (rows.length) return rows;
    }
    return [blankRow()];
  }

  function valuesOf(patient, field) {
    if (field === 'doctor') return [patient.doctorId];
    if (field === 'project') return [patient.project];
    return patient.tags || [];
  }

  function matches(patient, rows) {
    return rows.length && rows.every(row => {
      if (!filters[row.field] || !['include', 'exclude'].includes(row.operator) || !row.values?.length) return false;
      const found = valuesOf(patient, row.field).some(value => row.values.includes(value));
      return row.operator === 'exclude' ? !found : found;
    });
  }

  function selection(draft, state) {
    const available = (state.doctors || []).filter(supported).map(account => account.id);
    const mode = audienceMode(draft);
    const rows = mode === 'tags' ? conditions(draft) : [];
    let doctors = accounts(draft).filter(id => available.includes(id));
    const records = (state.audiencePatients || []).filter(patient => {
      if (!available.includes(patient.doctorId)) return false;
      if (mode === 'tags') return matches(patient, rows);
      return doctors.includes(patient.doctorId);
    });
    if (mode !== 'all') doctors = unique(records.map(patient => patient.doctorId));
    const patients = [...new Map(records.map(patient => [patient.id, patient])).values()];
    return { mode, doctors: unique(doctors), patients, rows };
  }

  function fields(draft, state) {
    const { mode, doctors, patients, rows } = selection(draft, state);
    return { doctors, audience: { mode, segments: [], conditions: rows.map(row => ({ ...row, values: [...row.values] })),
      patientIds: patients.map(patient => patient.id) } };
  }

  function options(field, state) {
    if (field === 'doctor') return (state.doctors || []).map(account => ({ value: account.id, label: account.name, disabled: !supported(account) }));
    return unique((state.audiencePatients || []).flatMap(patient => valuesOf(patient, field))).map(value => ({ value, label: value }));
  }

  function validate(draft, state) {
    const { mode, patients, doctors, rows } = selection(draft, state);
    if (mode === 'all') {
      if (accounts(draft).some(id => !doctors.includes(id))) return '所选托管账号不可用，请重新选择。';
      return doctors.length ? '' : '请选择托管账号。';
    }
    if (mode === 'tags') {
      if (!rows.length) return '请添加筛选条件。';
      for (const row of rows) {
        const available = options(row.field, state).filter(option => !option.disabled).map(option => option.value);
        if (!row.values?.length || row.values.some(value => !available.includes(value))) return '请补全每一条筛选条件。';
      }
    }
    return patients.length && doctors.length ? '' : '当前范围没有可见客户，请调整发送范围。';
  }

  function multiselect(id, name, items, selected, placeholder, h, open, index) {
    const names = items.filter(item => selected.includes(item.value)).map(item => item.label);
    const labels = names.length ? names.join('、') : placeholder;
    return '<details class="mom-aud-picker" id="' + id + '"' + (open === id ? ' open' : '') +
      '><summary aria-label="' + placeholder + '"><span>' + h.escape(labels) +
      '</span><i aria-hidden="true">⌄</i></summary><div class="mom-aud-options">' +
      (items.map(item => '<label><input type="checkbox" name="' + name + '" data-row="' + index + '" value="' + h.escape(item.value) +
        '"' + (selected.includes(item.value) ? ' checked' : '') + (item.disabled ? ' disabled' : '') + '>' + h.escape(item.label) + '</label>').join('') || '<span>暂无选项</span>') +
      '</div></details>';
  }

  function conditionRow(row, index, state, h) {
    const choices = options(row.field, state);
    const unavailable = row.values.filter(value => !choices.some(choice => choice.value === value));
    choices.push(...unavailable.map(value => ({ value, label: value + '（已不可用）' })));
    const option = ([key, text], value) => '<option value="' + key + '"' + (key === value ? ' selected' : '') + '>' + text + '</option>';
    return (index ? '<div class="mom-aud-and">且</div>' : '') + '<div class="mom-aud-row"><select name="conditionField" data-row="' + index +
      '" aria-label="条件字段">' + Object.entries(filters).map(([key, item]) => option([key, item.title], row.field)).join('') +
      '</select><select name="conditionOperator" data-row="' + index + '" aria-label="匹配方式">' +
      [['include','包含'],['exclude','不包含']].map(item => option(item, row.operator)).join('') + '</select>' +
      multiselect('moment-condition-' + index, 'conditionValue', choices, row.values, filters[row.field].placeholder,
        h, state.draft.scopeOpen, index) + '<button type="button" class="mom-aud-remove" data-moments-action="scope-remove" data-row="' + index +
      '" aria-label="删除第 ' + (index + 1) + ' 条筛选条件"><i class="fa-regular fa-trash-can" aria-hidden="true"></i></button></div>';
  }

  function html(draft, state, h, radios) {
    const { mode, patients, rows } = selection(draft, state);
    let body;
    if (mode === 'tags') {
      body = '<div class="mom-aud-conditions">' + rows.map((row, index) => conditionRow(row, index, state, h)).join('') +
        '<button type="button" class="ops-button" data-moments-action="scope-add">＋ 添加筛选条件</button></div>';
    } else {
      body = multiselect('moment-account', 'publishDoctor', options('doctor', state), accounts(draft), '请选择托管账号', h, draft.scopeOpen);
    }
    return '<div class="mom-audience">' + radios(modes, mode, 'audienceMode', h) + body +
      '<details class="mom-ed-reach"><summary>预计可见客户数：<strong>' + patients.length + ' 位</strong><span class="mom-ed-see">查看</span><span class="mom-ed-hide">收起</span></summary>' +
      (patients.length ? '<ul>' + patients.map(patient => '<li>' + h.escape(patient.name) + '</li>').join('') + '</ul>' : '<p>暂无符合条件的客户</p>') +
      '</details>' + (mode !== 'all' ? '<p class="mom-aud-note">若发送范围涉及 WorkPro 或 WorkEasy 托管账号，预计可见客户数可能与实际人数有差异。</p>' : '') + '</div>';
  }

  function update(event, state, h) {
    const target = event.target;
    const name = target.name;
    if (!['audienceMode','conditionField','conditionOperator','conditionValue','publishDoctor'].includes(name)) return false;
    if (event.type !== 'change') return true;
    if (name === 'audienceMode' && !modes.some(([mode]) => mode === target.value)) return true;
    const draft = state.draft;
    const original = draft.audience || {};
    const rows = conditions(draft).map(row => ({ ...row, values: [...row.values] }));
    const row = rows[Number(target.dataset.row)];
    const toggle = list => target.checked ? unique([...list, target.value]) : list.filter(value => value !== target.value);
    draft.accountIds ??= [...accounts(draft)];
    draft.audience = { ...original, mode: audienceMode(draft), conditions: rows };
    draft.scopeOpen = target.closest('.mom-aud-picker')?.id;
    if (name === 'audienceMode') draft.audience.mode = target.value;
    if (name === 'conditionField') Object.assign(row, { field: target.value, values: [] });
    if (name === 'conditionOperator') row.operator = target.value;
    if (name === 'conditionValue') row.values = toggle(row.values);
    if (name === 'publishDoctor') draft.accountIds = toggle(draft.accountIds);
    draft.doctors = selection(draft, state).doctors;
    draft.doctor = draft.doctors[0] || '';
    h.render();
    draft.scopeOpen = '';
    const peers = state.host.querySelectorAll('[name="' + name + '"]');
    Array.from(peers).find(peer => peer.value === target.value && peer.dataset.row === target.dataset.row)?.focus({ preventScroll: true });
    return true;
  }

  function dismiss(event) {
    const open = root.document.querySelectorAll('.mom-aud-picker[open]');
    for (const picker of open) {
      if (event.type === 'keydown') {
        if (event.key !== 'Escape' || !picker.contains(event.target)) continue;
        picker.open = false;
        picker.querySelector('summary').focus();
        event.preventDefault();
      } else if (!picker.contains(event.target)) picker.open = false;
    }
  }

  root.document.addEventListener('pointerdown', dismiss);
  root.document.addEventListener('keydown', dismiss);

  function click(action, target, state, h) {
    if (!['scope-add', 'scope-remove'].includes(action)) return false;
    const draft = state.draft;
    const rows = [...conditions(draft)];
    if (action === 'scope-add') rows.push(blankRow());
    else rows.splice(Number(target.dataset.row), 1);
    draft.audience = { ...draft.audience, mode: audienceMode(draft), conditions: rows };
    draft.scopeOpen = '';
    draft.doctors = selection(draft, state).doctors;
    draft.doctor = draft.doctors[0] || '';
    h.render(action === 'scope-add' ? '[name="conditionField"][data-row="' + (rows.length - 1) + '"]' : '[data-moments-action="scope-add"]');
    return true;
  }

  root.MomentsAudience = { html, fields, validate, input: update, click };
})(window);
