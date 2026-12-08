(() => {
  'use strict';

  const statusLabels = {all: '全部', active: '进行中', upcoming: '未开始', done: '已完成', expired: '已失效'};
  const dateFormat = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Asia/Shanghai'});
  const timeFormat = new Intl.DateTimeFormat('en-GB', {timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit'});
  const answers = new Map();
  const views = new Map();
  const questionnaires = new Map();

  const dateKey = () => dateFormat.format(new Date());
  function relativeDate(days) {
    const date = new Date(dateKey() + 'T00:00:00Z');
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }
  const shortDate = date => date ? date.slice(5).replace('-', '月') + '日' : '';
  const stateKey = (state, serviceId, item = '') => JSON.stringify([state.pid, serviceId, item]);
  const answerKey = (state, serviceId, task) => 'zmn.patient-miniapp.followup:' + stateKey(state, serviceId, task.date + ':' + task.id);
  const serviceFor = state => state.services.find(service => service.id === state.serviceId) ||
    (state.services.length === 1 ? state.services[0] : undefined);
  const demo = state => state.pid === 'patient-demo-1';

  function responseFor(state, serviceId, task) {
    const key = answerKey(state, serviceId, task);
    try {
      return JSON.parse(localStorage.getItem(key)) || answers.get(key);
    } catch { return answers.get(key); }
  }

  function saveResponse(state, serviceId, task, response) {
    const key = answerKey(state, serviceId, task);
    try { localStorage.setItem(key, JSON.stringify(response)); }
    catch { answers.set(key, response); }
  }

  const taskSchemas = {
    habits: [
      {title: '饮食与运动', name: 'activity', label: '今天是否有运动？', options: ['有', '没有'],
        detail: '今天做了什么运动？'},
      {title: '健康记录', name: 'logged', label: '今天是否已记录健康数据？', options: ['已记录', '暂未记录']}
    ],
    symptoms: [
      {title: '近期情况', name: 'change', label: '最近身体情况有变化吗？', options: ['有变化', '无明显变化'],
        detail: '请描述变化，方便服务团队了解。'},
      {title: '复诊安排', name: 'appointment', label: '最近是否已复诊？', options: ['已复诊', '尚未复诊']}
    ],
    visit: [
      {title: '通用问卷', name: 'change', label: '本次随访是否有想反馈的情况？', options: ['有', '没有'],
        detail: '请补充希望反馈的情况。'},
      {title: '就诊记录', name: 'visit', label: '近期是否有新的就诊？', options: ['有', '没有'],
        detail: '请填写就诊时间或简单说明。'},
      {title: '近期安排', name: 'contact', label: '是否方便服务团队联系？', options: ['方便', '暂不方便']}
    ]
  };

  const taskFixtures = {
    weight: [
      ['habits-1',0,'18:00','饮食运动随访','habits'],
      ['check-1',0,'21:00','健康记录回顾','habits'],
      ['habits-2',1,'18:00','饮食运动随访','habits'],
      ['visit-2',4,'18:00','阶段随访问卷','visit'],
      ['visit-3',7,'18:00','周期健康回顾','visit'],
      ['visit-1',-1,'18:00','阶段随访问卷','visit'],
      ['care-1',-2,'09:00','睡眠关怀','notice'],
      ['habits-0',-3,'18:00','饮食运动随访','habits',true]
    ],
    lung: [
      ['symptoms-1',0,'20:00','近期情况反馈','symptoms'],
      ['visit-2',2,'18:00','复诊情况随访','visit'],
      ['visit-3',8,'18:00','阶段随访问卷','visit'],
      ['care-1',-1,'10:00','复诊关怀','notice'],
      ['visit-1',-4,'18:00','复诊情况随访','visit',true]
    ]
  };
  const selectedTask = (state, service) => tasksFor(state, service).find(task => task.id === state.item);

  function tasksFor(state, service) {
    if (!demo(state) || !service) return [];
    const fixtures = taskFixtures[service.id] || [];
    const date = dateKey();
    const now = date + 'T' + timeFormat.format(new Date());
    return fixtures.map(([id, offset, time, title, kind, completed]) => {
      const taskDate = relativeDate(offset);
      const opensAt = taskDate + (offset < 0 ? 'T09:00' : 'T00:00');
      const response = responseFor(state, service.id, {id, date:taskDate});
      const status = kind === 'notice' || completed || response ? 'done' :
        service.followupEnded ? 'expired' : now >= opensAt ? 'active' : 'upcoming';
      return {id, title, kind, time, date: taskDate, opensAt, response, status};
    });
  }

  function todayTasks(state) {
    const date = dateKey();
    return state.services.flatMap(service => tasksFor(state, service)
      .filter(task => task.date === date && task.status === 'active')
      .map(task => ({title: task.title, time: task.time, serviceId: service.id, id: task.id})))
      .sort((first, second) => first.time.localeCompare(second.time));
  }

  function viewFor(state, serviceId) {
    const key = stateKey(state, serviceId);
    if (!views.has(key)) views.set(key, { tab: 'plan', filter: 'all', expansion: new Map(), distant: false });
    return views.get(key);
  }

  const recordFixtures = {
    weight: [
      {id:'consult', day:-3, type:'门诊病历', title:'阶段复查门诊记录', summary:'记录本次复查情况及服务团队安排。'},
      {id:'labs', day:-11, type:'检验报告', title:'检验报告归档', summary:'本次检查材料已保存，可结合原始报告查看。'},
      {id:'initial', day:-18, type:'门诊病历', title:'首次门诊记录', summary:'已记录就诊经过及随访安排。'}
    ],
    lung: [
      {id:'imaging', day:-4, type:'影像报告', title:'复诊影像资料', summary:'记录本次复诊提交的影像资料。'},
      {id:'consult', day:-13, type:'门诊病历', title:'专科复诊记录', summary:'完成就诊情况记录及资料归档。'}
    ]
  };
  const recordStatuses = {processing:'总结中', completed:'已完成', failed:'处理失败'};
  function recordsFor(state, serviceId, api) {
    const fixtures = demo(state) ? recordFixtures[serviceId] || [] : [];
    const existing = api.getRecords?.(serviceId) || [];
    const examples = fixtures.map(record => ({...record, date: relativeDate(record.day), status:'已归档'}));
    return [...new Map([...examples, ...existing].map(record => [record.id, record])).values()]
      .sort((first, second) => String(second.date || '').localeCompare(String(first.date || '')));
  }

  function recordStatus(record) {
    return recordStatuses[record.status] || record.status || '已上传';
  }

  function recordSummary(record) {
    if (record.summary) return record.summary;
    return {processing:'正在整理病历内容。', failed:'病历小结生成失败。'}[record.status] || '暂无病历摘要';
  }

  function careButton(action, label, api, attrs = {}, className = 'pm-care-text') {
    const e = api.escape;
    const data = Object.entries(attrs).map(([name, value]) => ' data-' + name + '="' + e(value) + '"').join('');
    return '<button type="button" class="' + className + '" data-care-action="' + action + '"' + data + '>' + e(label) + '</button>';
  }

  function empty(kind, api, service) {
    const copy = {records:'暂无病历记录', followup:'暂无随访任务', reports:'暂无随访报告', profiles:'暂无健康档案'}[kind];
    const action = !service ? careButton('scan', '扫码加入服务', api, {}, 'pm-care-primary') :
      kind === 'records' ? careButton('upload', '上传病历', api, {service: service.id}, 'pm-care-primary') : '';
    return `<section class="pm-care-empty"><span class="pm-care-empty-icon is-${kind}" aria-hidden="true"></span>
      <h2>${copy}</h2>${action}${service && kind === 'records' ? '<p>支持 JPG、PNG、PDF 格式材料</p>' : ''}</section>`;
  }

  function serviceChoices(state, api, kind) {
    const e = api.escape;
    const profiles = kind === 'profiles';
    const title = profiles ? '我的健康档案' : '我的健康服务';
    const count = profiles ? '共 ' + state.services.length + ' 份档案' : '已加入 ' + state.services.length + ' 项服务';
    const targetPage = {profiles:'profile', records:'record-list', followup:'followup-service'}[kind];
    const entryLabel = {profiles:'查看档案', records:'查看病历', followup:'进入随访'}[kind];
    return `<section class="pm-care-service-list" aria-label="${title}"><div class="pm-care-heading">
        <h2>${title}</h2><span>${count}</span></div>
      ${state.services.map(service => {
        const records = kind === 'records' ? recordsFor(state, service.id, api) : [];
        const tasks = kind === 'followup' ? tasksFor(state, service) : [];
        const active = tasks.filter(task => task.status === 'active');
        const earliest = active.sort((first, second) => (first.date + first.time).localeCompare(second.date + second.time))[0];
        const updated = profiles ? service.profileDate || service.joinedAt : records[0]?.date;
        const badge = kind === 'records' ? (records.length ? records.length + ' 条记录' : '暂无记录') :
          kind === 'followup' && active.length ? active.length + ' 项进行中' : '';
        const detail = kind === 'followup' ? (service.joinedAt ? `<p>加入于 ${e(service.joinedAt)}</p>` : '') +
          (earliest ? `<p class="pm-care-next">${e(earliest.title)} <time>${shortDate(earliest.date)} ${e(earliest.time)}</time></p>` : '') +
          (tasks.length ? `<p>随访进度 ${tasks.filter(task => task.status === 'done').length} / ${tasks.length}</p>` : '') :
          `<p>${updated ? '最近更新 ' + e(String(updated).slice(0,10)) : '暂未添加病历记录'}</p>`;
        return `<button class="pm-care-service" type="button" data-care-action="go" data-page="${targetPage}" data-service="${e(service.id)}">
          <span class="pm-care-service-icon is-${kind}" aria-hidden="true"></span>
          <span class="pm-care-service-copy"><strong>${e(service.name)}</strong>${detail}</span>
          <span class="pm-care-service-meta">${badge ? `<span class="pm-care-pill">${badge}</span>` : ''}<span>${entryLabel} ›</span></span></button>`;
      }).join('')}</section>`;
  }

  function recordList(state, api, service) {
    const e = api.escape;
    const records = recordsFor(state, service.id, api);
    if (!records.length) return empty('records', api, service);
    const view = viewFor(state, service.id);
    const normalized = records.map(record => ({...record, type: record.type || '上传病历'}));
    const types = [...new Set(normalized.map(record => record.type))];
    const filter = types.includes(view.recordType) ? view.recordType : '';
    const visible = normalized.filter(record => !filter || record.type === filter);
    return `<section class="pm-care-records"><div class="pm-care-heading"><h2>病历时间轴</h2>
      ${careButton('upload', '上传病历', api, {service: service.id}, 'pm-care-secondary')}</div>
      <label class="pm-care-record-filter">病历类型<select data-care-select="record-type" data-service="${e(service.id)}">
      <option value="">全部病历</option>${types.map(type => `<option value="${e(type)}"${type === filter ? ' selected' : ''}>${e(type)}</option>`).join('')}</select></label>
      <ol class="pm-care-timeline" aria-label="病历记录">${visible.map(record => `<li><article class="pm-care-panel">
        <header><time>${e(String(record.date || '').slice(0,10))}</time><span class="pm-care-pill">${e(record.type)}</span></header>
        <h3>${e(record.title)}</h3><p>${e(recordSummary(record))}</p>
        <footer><span class="pm-care-record-status" data-status="${e(record.status)}">${e(recordStatus(record))}</span>
          ${careButton('go', '查看详情 ›', api, {page: 'record-detail', service:service.id, item:record.id})}</footer></article></li>`).join('')}</ol></section>`;
  }

  function recordDetail(state, api, service) {
    const e = api.escape;
    const record = recordsFor(state, service.id, api).find(item => item.id === state.item);
    if (!record) return empty('records', api, service);
    const files = record.files || [];
    return `<article class="pm-care-panel pm-care-detail"><p class="pm-care-eyebrow">${e(service.name)} · ${e(record.type || '上传病历')}</p>
      <h2>${e(record.title)}</h2><p>${e(record.date)} · <span class="pm-care-record-status" data-status="${e(record.status)}">${e(recordStatus(record))}</span></p>
      <div class="pm-care-rule"></div><h3>病历内容</h3><p class="pm-care-detail-text">${e(recordSummary(record))}</p>
      ${files.length ? `<div class="pm-care-rule"></div><h3>原始材料</h3><ul class="pm-care-files">${files.map(file =>
        `<li><span>${e(file.name)}</span>${file.id ? careButton('download-record', '下载原件', api,
          {service:service.id, item:record.id, file:file.id, filename:file.name}) : ''}</li>`).join('')}</ul>` : ''}</article>`;
  }

  const reportFixtures = {
    weight: [['week',-5,'阶段随访小结',5,3],['previous',-18,'上一周期随访小结',4,2]],
    lung: [['week',-7,'阶段随访小结',4,3]]
  };
  const reportsFor = (state, service) => (demo(state) ? reportFixtures[service.id] || [] : [])
    .map(([id, offset, title, total, completed]) =>
      ({id, date:relativeDate(offset), start:relativeDate(offset - 6), title, total, completed}));

  function reportList(state, api, service) {
    const e = api.escape;
    const reports = reportsFor(state, service);
    if (!reports.length) return empty('reports', api, service);
    return `<div class="pm-care-reports">${reports.map(report => `<button type="button" class="pm-care-service pm-care-report-card"
      data-care-action="go" data-page="followup-report" data-service="${e(service.id)}" data-item="${report.id}">
      <span class="pm-care-service-icon is-records" aria-hidden="true"></span><span class="pm-care-service-copy">
      <strong>${e(report.title)}</strong><time>${report.date}</time></span>
      <span class="pm-care-service-meta">查看报告 ›</span></button>`).join('')}</div>`;
  }

  function reportDetail(state, api, service) {
    const e = api.escape;
    const report = reportsFor(state, service).find(item => item.id === state.item);
    if (!report) return empty('reports', api, service);
    const percent = Math.round(report.completed / report.total * 100);
    const recordCount = recordsFor(state, service.id, api).filter(record => record.date >= report.start && record.date <= report.date).length;
    return `<article class="pm-care-panel pm-care-detail pm-care-report-print"><p class="pm-care-eyebrow">${e(service.name)}</p>
      <h2>${e(report.title)}</h2><p>${report.start} 至 ${report.date}</p>
      <div class="pm-care-rule"></div><h3>随访概况</h3><p>本周期已完成 ${report.completed} / ${report.total} 项</p>
      <progress value="${report.completed}" max="${report.total}" aria-label="本期随访完成率 ${percent}%"></progress>
      <div class="pm-care-rule"></div><h3>病历与随访记录</h3><p>本周期内归档 ${recordCount} 条病历。</p>
      <div class="pm-care-rule"></div><h3>用药及指标</h3><p>本周期暂无可汇总数据。</p>
      ${careButton('print', '打印 / 保存 PDF', api, {}, 'pm-care-secondary')}</article>`;
  }

  function taskRows(group, api, service) {
    const e = api.escape;
    return group.map(task => {
      const allowed = task.status !== 'upcoming';
      const copy = task.status === 'upcoming' ? '开放于 ' + shortDate(task.date) + ' 00:00' : '计划时间 ' + task.time;
      return `<li class="pm-care-task-row is-${task.status}">
        <div><time>${task.time}</time><h3>${e(task.title)}</h3><span>${copy}</span></div>
        <div><span class="pm-care-pill is-${task.status}">${statusLabels[task.status]}</span>
          ${allowed ? careButton('go', task.status === 'active' ? '去填写' : '查看 ›', api,
            {page:'followup-task', service:service.id, item:task.id},
            task.status === 'active' ? 'pm-care-secondary' : 'pm-care-text') : ''}</div></li>`;
    }).join('');
  }

  function dayGroup(date, group, service, api, expanded, activeCount) {
    const label = date === dateKey() ? '今天 · ' + shortDate(date) : date;
    const done = group.filter(task => task.status === 'done').length;
    return `<details class="pm-care-day" data-care-toggle="date" data-date="${date}"${expanded ? ' open' : ''}><summary>
      <span>${label}</span><span class="pm-care-day-count">${activeCount ? `<span>${activeCount} 项进行中</span>` : ''}
      <span>${done === group.length ? '已完成 ' : ''}${done} / ${group.length}</span></span></summary>
      <ol>${taskRows(group, api, service)}</ol></details>`;
  }

  function followupPlan(state, api, service, view) {
    const tasks = tasksFor(state, service);
    if (!tasks.length) return empty('followup', api, service);
    const completed = tasks.filter(task => task.status === 'done').length;
    const counts = Object.fromEntries(Object.keys(statusLabels).map(key => [key, key === 'all' ? tasks.length : tasks.filter(task => task.status === key).length]));
    const visible = tasks.filter(task => view.filter === 'all' || task.status === view.filter);
    const byDate = new Map();
    visible.forEach(task => {
      if (!byDate.has(task.date)) byDate.set(task.date, []);
      byDate.get(task.date).push(task);
    });
    const dates = [...byDate.keys()].sort((first, second) => second.localeCompare(first));
    const today = dateKey();
    const future = dates.filter(date => date > today);
    const distant = future.slice(0,-1);
    const nearestPast = dates.find(date => byDate.get(date).some(task => task.status === 'active'));
    const addDay = date => {
      const group = byDate.get(date).sort((first, second) => first.time.localeCompare(second.time));
      const active = group.filter(task => task.status === 'active').length;
      const expandDefault = view.filter === 'active' || (view.filter === 'all' && date === (byDate.has(today) ? today : nearestPast));
      return dayGroup(date, group, service, api, view.expansion.get(date) ?? expandDefault, active);
    };
    const rows = dates.filter(date => !distant.includes(date)).map(addDay).join('');
    return `<section class="pm-care-plan">
      <div class="pm-care-progress"><div><strong>已完成 ${completed} / ${tasks.length}</strong>
      ${careButton('expand', view.allExpanded ? '全部收起' : '全部展开', api)}</div>
      <progress value="${completed}" max="${tasks.length}" aria-label="随访完成进度"></progress></div>
      <div class="pm-care-filters" role="group" aria-label="随访任务状态">${Object.entries(statusLabels).map(([key,label]) =>
        `<button type="button" data-care-action="status" data-filter="${key}" aria-pressed="${key === view.filter}">${label} <span>${counts[key]}</span></button>`).join('')}</div>
      ${distant.length ? `<details class="pm-care-distant" data-care-toggle="distant"${view.distant ? ' open' : ''}><summary>
        <span>后续计划</span><span>${shortDate(distant.at(-1))} – ${shortDate(distant[0])} · ${distant.reduce((count,date) => count + byDate.get(date).length,0)} 项</span>
      </summary><div>${distant.map(addDay).join('')}</div></details>` : ''}
      ${rows || '<p class="pm-care-no-match">暂无该状态的随访任务</p>'}</section>`;
  }

  function followup(state, api, service) {
    const view = viewFor(state, service.id);
    return `<section class="pm-care-followup"><div class="pm-care-tabs" role="group" aria-label="随访分类">
      <button type="button" data-care-action="tab" data-tab="plan" aria-pressed="${view.tab === 'plan'}">随访计划</button>
      <button type="button" data-care-action="tab" data-tab="reports" aria-pressed="${view.tab === 'reports'}">随访报告</button>
      </div>${view.tab === 'reports' ? reportList(state, api, service) : followupPlan(state, api, service, view)}</section>`;
  }

  function taskDetail(state, api, service) {
    const task = selectedTask(state, service);
    if (!task) return empty('followup', api, service);
    const e = api.escape;
    if (task.status !== 'active') {
      const submitted = task.response?.submittedAt || (task.kind === 'notice' ? task.date + ' ' + task.time : task.date);
      const rows = task.response?.pages || (task.status === 'done' && task.kind !== 'notice' ?
        (taskSchemas[task.kind] || []).map(page => ({...page, answer:page.options[0]})) : []);
      return `<article class="pm-care-panel pm-care-detail"><p class="pm-care-eyebrow">${e(service.name)}</p>
        <h2>${e(task.title)}</h2><p>${submitted} · ${statusLabels[task.status]}</p>
        ${task.kind === 'notice' ? '<div class="pm-care-rule"></div><p>如需反馈这段时间的情况，可以在随访问卷中留言给服务团队。</p>' :
          rows.map(row => `<div class="pm-care-rule"></div><h3>${e(row.title)}</h3><dl class="pm-care-answer"><dt>${e(row.label)}</dt><dd>${e(row.answer)}</dd>
            ${row.note ? `<dt>补充说明</dt><dd>${e(row.note)}</dd>` : ''}</dl>`).join('')}</article>`;
    }
    const pages = taskSchemas[task.kind];
    const key = stateKey(state, service.id, task.id);
    if (!questionnaires.has(key)) questionnaires.set(key, {page:0, pages:[]});
    const draft = questionnaires.get(key);
    const step = draft.page;
    const page = pages[step];
    const existing = draft.pages[step];
    const showDetail = Boolean(page.detail && existing?.answer === page.options[0]);
    const last = step === pages.length - 1;
    return `<form class="pm-care-form pm-care-questionnaire" data-care-form="questionnaire"><section class="pm-care-panel">
        <p class="pm-care-eyebrow">${e(service.name)} · ${e(task.title)}</p><div class="pm-care-heading"><h2>${e(page.title)}</h2><span>${step + 1} / ${pages.length}</span></div>
        <progress max="${pages.length}" value="${step + 1}" aria-label="问卷进度"></progress>
        <fieldset><legend>${e(page.label)}</legend>${page.options.map(option =>
          `<label><input type="radio" name="answer" value="${e(option)}" required${existing?.answer === option ? ' checked' : ''}>${e(option)}</label>`).join('')}</fieldset>
        ${page.detail ? `<label class="pm-care-field" data-care-conditional data-when="${e(page.options[0])}"${showDetail ? '' : ' hidden'}>
          ${e(page.detail)}<textarea name="note" rows="3" maxlength="300">${e(existing?.note || '')}</textarea></label>` : ''}</section>
        <div class="pm-care-form-actions">
          ${step ? careButton('question-prev', '上一步', api, {}, 'pm-care-secondary') : ''}
          <button type="submit" class="pm-care-primary">${last ? '提交问卷' : '下一步'}</button>
        </div></form>`;
  }

  function profile(state, api, service) {
    const e = api.escape;
    const values = service.profile || {};
    return `<form class="pm-care-panel pm-care-form" data-care-form="profile" aria-label="健康档案">
      <p class="pm-care-eyebrow">${e(service.name)}</p><h2>专病健康档案</h2>
      <p>最近更新 ${e(service.profileDate || service.joinedAt)}</p>
      <div class="pm-care-rule"></div><label class="pm-care-field">姓名<input name="name" required maxlength="30" value="${e(state.patient || '')}"></label>
      <label class="pm-care-field">健康管理目标<textarea name="goal" rows="2" maxlength="200">${e(values.goal || '')}</textarea></label>
      <label class="pm-care-field">当前服务阶段<select name="stage"><option value="">请选择</option>
      ${['初次评估','治疗期','随访期'].map(stage => `<option${stage === values.stage ? ' selected' : ''}>${stage}</option>`).join('')}</select></label>
      <label class="pm-care-field">补充说明<textarea name="note" rows="3" maxlength="300">${e(values.note || '')}</textarea></label>
      <div class="pm-care-form-actions"><button class="pm-care-primary" type="submit">保存档案</button></div></form>`;
  }

  function render(state, api) {
    const service = serviceFor(state);
    switch (state.page) {
      case 'records':
        if (!state.services.length) return empty('records', api);
        return state.services.length === 1 ? recordList(state, api, service) : serviceChoices(state, api, 'records');
      case 'followup':
        if (!state.services.length) return empty('followup', api);
        return state.services.length === 1 ? followup(state, api, service) : serviceChoices(state, api, 'followup');
      case 'profiles':
        if (!state.services.length) return empty('profiles', api);
        return state.services.length === 1 ? profile(state, api, service) : serviceChoices(state, api, 'profiles');
      case 'record-list': return service ? recordList(state, api, service) : empty('records', api);
      case 'record-detail': return service ? recordDetail(state, api, service) : empty('records', api);
      case 'followup-service': return service ? followup(state, api, service) : empty('followup', api);
      case 'followup-task': return service ? taskDetail(state, api, service) : empty('followup', api);
      case 'followup-report': return service ? reportDetail(state, api, service) : empty('followup', api);
      case 'profile': return service ? profile(state, api, service) : empty('profiles', api);
      default: return '';
    }
  }

  function click(button, state, api) {
    const {careAction, page, service: id, item, tab, filter, file, filename} = button.dataset;
    const service = serviceFor(state);
    const view = service ? viewFor(state, service.id) : null;
    switch (careAction) {
      case 'scan': api.scan(); break;
      case 'upload': api.openExisting('upload', id); break;
      case 'download-record': api.downloadRecordFile(id, item, file, filename); break;
      case 'go': api.go(page, id, item); break;
      case 'print': window.print(); break;
      case 'tab':
        view.tab = tab;
        api.update();
        break;
      case 'status':
        view.filter = filter;
        view.expansion.clear();
        view.allExpanded = false;
        view.distant = filter === 'upcoming';
        api.update();
        break;
      case 'expand':
        view.allExpanded = !view.allExpanded;
        view.distant = view.allExpanded;
        tasksFor(state, service).forEach(task => view.expansion.set(task.date, view.allExpanded));
        api.update();
        break;
      case 'question-prev': {
        const draft = questionnaires.get(stateKey(state, service.id, state.item));
        rememberPage(button.form || button.closest('form'), draft);
        draft.page--;
        api.update(true);
        break;
      }
    }
  }

  function rememberPage(form, draft) {
    const fields = new FormData(form);
    const selected = fields.get('answer');
    const conditional = form.querySelector('[data-care-conditional]');
    draft.pages[draft.page] = {answer:selected || '', note:conditional && !conditional.hidden ? fields.get('note').trim() : ''};
  }

  function submit(event, state, api) {
    const form = event.target;
    const service = serviceFor(state);
    if (!service || !form.dataset.careForm) return;
    event.preventDefault();
    const key = stateKey(state, service.id, state.item);
    if (form.dataset.careForm === 'profile') {
      const fields = Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, value.trim()]));
      if (!fields.name) { api.toast?.('请填写姓名'); return; }
      if (api.saveServiceProfile(service.id, fields) === false) return;
      api.toast?.('档案已保存');
      api.update();
      return;
    }
    const task = selectedTask(state, service);
    const draft = questionnaires.get(key);
    if (!task || !draft || task.status !== 'active') return;
    rememberPage(form, draft);
    const pages = taskSchemas[task.kind];
    if (draft.page + 1 < pages.length) {
      draft.page++;
    } else {
      saveResponse(state, service.id, task, {pages:pages.map((page, index) => ({...page, ...draft.pages[index]})),
        submittedAt:dateKey() + ' ' + timeFormat.format(new Date())});
      questionnaires.delete(key);
      api.toast?.('随访问卷已提交');
    }
    api.update(true);
  }

  function change(event, state, api) {
    const target = event.target;
    if (target.dataset.careSelect === 'record-type') {
      viewFor(state, target.dataset.service).recordType = target.value;
      api.update();
    }
    if (target.name === 'answer' && target.form?.dataset.careForm === 'questionnaire') {
      const conditional = target.form.querySelector('[data-care-conditional]');
      if (conditional) conditional.hidden = target.value !== conditional.dataset.when;
    }
  }

  function toggle(event, state) {
    const target = event.target;
    const service = serviceFor(state);
    if (!service || !target.isConnected || !target.dataset?.careToggle) return;
    const view = viewFor(state, service.id);
    if (target.dataset.careToggle === 'distant') view.distant = target.open;
    else if (target.dataset.careToggle === 'date') view.expansion.set(target.dataset.date, target.open);
  }

  window.PatientMiniappCare = {render, click, submit, change, toggle, todayTasks};
})();
