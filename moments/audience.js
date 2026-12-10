(function (root) {
  'use strict';

  const unique = values => [...new Set(values.filter(Boolean))];
  const supported = account => account.supportsMoments !== false &&
    !['workpro', 'workeasy'].includes(String(account.accountType || '').toLowerCase());

  function accounts(draft) {
    return draft.accountIds || draft.doctors || (draft.doctor ? [draft.doctor] : []);
  }

  function selection(draft, state) {
    const available = (state.doctors || []).filter(supported).map(account => account.id);
    const doctors = unique(accounts(draft).filter(id => available.includes(id)));
    const records = (state.audiencePatients || []).filter(patient =>
      available.includes(patient.doctorId) && doctors.includes(patient.doctorId));
    const patients = [...new Map(records.map(patient => [patient.id, patient])).values()];
    return { mode: 'all', doctors, patients, rows: [] };
  }

  function fields(draft, state) {
    const { mode, doctors, patients } = selection(draft, state);
    return { doctors, audience: { mode, segments: [], conditions: [], patientIds: patients.map(patient => patient.id) } };
  }

  function validate(draft, state) {
    const { doctors } = selection(draft, state);
    if (accounts(draft).some(id => !doctors.includes(id))) return '所选托管账号不可用，请重新选择。';
    return doctors.length ? '' : '请选择托管账号。';
  }

  function accountPicker(draft, state, h) {
    const selected = accounts(draft);
    const query = String(draft.scopeQuery || '').trim().toLowerCase();
    const items = (state.doctors || []).filter(account => !supported(account) || !query ||
      [account.name, account.hospital, account.department, account.title]
        .some(value => String(value || '').toLowerCase().includes(query)));
    const rows = items.map(account => {
      const disabled = !supported(account);
      const checked = selected.includes(account.id);
      const managed = (state.audiencePatients || []).filter(patient => patient.doctorId === account.id).length;
      const meta = [account.hospital, account.department, '已管理 ' + managed + ' 位患者'].filter(Boolean);
      return '<label class="mom-aud-doctor' + (checked ? ' is-selected' : '') + (disabled ? ' is-disabled' : '') + '">' +
        '<input type="checkbox" name="publishDoctor" value="' + h.escape(account.id) + '"' +
        (checked ? ' checked' : '') + (disabled ? ' disabled' : '') + '>' +
        '<span class="mom-aud-avatar" aria-hidden="true">' + h.escape(String(account.name || '医').slice(0, 1)) + '</span>' +
        '<span class="mom-aud-doctor-main"><span class="mom-aud-doctor-line"><strong>' + h.escape(account.name) + '</strong>' +
        (account.title ? '<em class="mom-aud-title-badge">' + h.escape(account.title) + '</em>' : '') + '</span>' +
        '<span class="mom-aud-doctor-meta">' + h.escape(meta.join(' · ')) + '</span></span></label>';
    }).join('');
    const chips = selected.map(id => {
      const account = (state.doctors || []).find(item => item.id === id);
      if (!account) return '';
      return '<span class="mom-aud-chip">' + h.escape(account.name) +
        '<button type="button" data-moments-action="scope-unselect" data-value="' + h.escape(id) +
        '" aria-label="移除 ' + h.escape(account.name) + '">×</button></span>';
    }).join('');
    const placeholder = selected.length ? '搜索医生' : '请选择托管账号';
    return '<div class="mom-aud-picker mom-aud-combo" id="moment-account">' +
      '<div class="mom-aud-combo-field" data-moments-action="scope-open">' + chips +
      '<input type="search" name="doctorQuery" placeholder="' + h.escape(placeholder) + '" aria-label="搜索并选择托管账号" value="' +
      h.escape(draft.scopeQuery || '') + '"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i></div>' +
      (draft.scopeOpen === 'moment-account' ? '<div class="mom-aud-panel"><div class="mom-aud-doctor-list">' +
        (rows || '<p class="mom-library-muted">没有匹配的医生</p>') + '</div></div>' : '') + '</div>';
  }

  function html(draft, state, h) {
    active = { state, h };
    const { patients } = selection(draft, state);
    return '<div class="mom-audience">' +
      accountPicker(draft, state, h) +
      '<p class="mom-ed-reach">预计可见客户数：<strong>' + patients.length + ' 位</strong></p></div>';
  }

  function update(event, state, h) {
    const target = event.target;
    if (target.name === 'doctorQuery') {
      if (event.type === 'change') return true;
      state.draft.scopeQuery = target.value;
      state.draft.scopeOpen = 'moment-account';
      h.render('[name="doctorQuery"]');
      return true;
    }
    if (target.name !== 'publishDoctor') return false;
    if (event.type !== 'change') return true;
    const draft = state.draft;
    const current = accounts(draft);
    draft.accountIds = target.checked ? unique([...current, target.value]) : current.filter(value => value !== target.value);
    draft.audience = { mode: 'all', segments: [], conditions: [], patientIds: [] };
    draft.scopeOpen = target.closest('.mom-aud-picker')?.id;
    const scoped = selection(draft, state);
    draft.doctors = scoped.doctors;
    draft.doctor = draft.doctors[0] || '';
    h.render();
    draft.scopeOpen = '';
    Array.from(state.host.querySelectorAll('[name="publishDoctor"]'))
      .find(peer => peer.value === target.value)?.focus({ preventScroll: true });
    return true;
  }

  function click(action, target, state, h) {
    const draft = state.draft;
    if (action === 'scope-unselect') {
      const id = target.dataset.value;
      draft.accountIds = accounts(draft).filter(value => value !== id);
      const scoped = selection(draft, state);
      draft.doctors = scoped.doctors;
      draft.doctor = draft.doctors[0] || '';
      draft.scopeOpen = 'moment-account';
      h.render('[name="doctorQuery"]');
      return true;
    }
    if (action !== 'scope-open') return false;
    if (draft.scopeOpen === 'moment-account') return true;
    draft.scopeOpen = 'moment-account';
    h.render('[name="doctorQuery"]');
    return true;
  }

  let active = null;

  root.document.addEventListener('pointerdown', event => {
    root.document.querySelectorAll('.mom-aud-picker[open]').forEach(picker => {
      if (!picker.contains(event.target)) picker.open = false;
    });
    const combo = root.document.querySelector('.mom-aud-combo');
    if (active && combo && !combo.contains(event.target) && active.state.draft.scopeOpen) {
      active.state.draft.scopeOpen = '';
      combo.querySelector('.mom-aud-panel')?.remove();
    }
  });

  root.MomentsAudience = { html, fields, validate, input: update, click };
})(window);
