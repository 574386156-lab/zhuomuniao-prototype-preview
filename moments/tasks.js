(function (root) {
  'use strict';

  const storagePrefix = 'zmn.prototype.moments.v1:';
  const states = {
    scheduled: '待下发', processing: '发表中', published: '已发表',
    partial: '部分已发表', failed: '发表失败', canceled: '已取消'
  };
  const taskStates = { scheduled: '待处理', processing: '处理中', published: '已完成', failed: '异常' };
  const simulatedPublishMs = 3000;
  const chinaTime = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  });
  const timeLabel = value => chinaTime.format(value);
  const inputTime = value => timeLabel(value).replace(' ', 'T');
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  const button = (label, action, style = '', attributes = '') =>
    '<button type="button" class="' + (style === 'text' ? 'ops-link' : 'ops-button ' + style) +
    '" data-moments-action="' + action + '" ' + attributes + '>' + escape(label) + '</button>';
  const status = task => task.status;
  const taskStatus = task => task.status === 'partial' ? 'failed' : task.status;
  const taskStatusLabel = task => taskStates[taskStatus(task)] ?? states[task.status];
  const badge = (key, label = states[key]) => '<span class="moments-state is-' + key + '">' + escape(label) + '</span>';
  const taskBadge = task => badge(taskStatus(task), taskStatusLabel(task));
  const empty = (title, action = '') => '<div class="moments-empty"><strong>' + escape(title) + '</strong>' + action + '</div>';
  const newDraft = () => ({ title: '', doctor: '', text: '', when: 'now', scheduledAt: '', sources: [], media: null,
    linkUrl: '', linkTitle: '', linkDescription: '', linkCover: null });
  const sessionMedia = new Set();
  const mediaCacheName = 'zmn.prototype.moments-media.v1';
  const localMediaUrl = key => new URL('./moments/local-media/' + encodeURIComponent(key), root.location.href).href;
  let state = null;
  let timer;

  const demoDoctors = [
    ['d1', '张医生'], ['d2', '李医生'], ['d3', '陈医生'], ['d4', '赵医生'], ['d5', '王医生'],
    ['d6', '刘医生'], ['d7', '杨医生'], ['d8', '黄医生'], ['d9', '周医生'], ['d10', '吴医生'],
    ['d11', '徐医生'], ['d12', '孙医生'], ['d13', '马医生'], ['d14', '朱医生'], ['d15', '胡医生'],
    ['d16', '郭医生'], ['d17', '何医生'], ['d18', '高医生'], ['d19', '林医生'], ['d20', '罗医生']
  ];

  function demoTask() {
    const now = Date.now();
    const base = now - 2 * 3600000;
    const likes = [
      ['d1', '王女士'], ['d3', '刘先生'], ['d5', '杨女士'], ['d7', '黄先生'],
      ['d9', '周女士'], ['d11', '徐先生'], ['d13', '马女士'], ['d15', '胡先生']
    ].map(([accountId, name], index) => ({ accountId, name, time: base + (index + 1) * 600000 }));
    const comments = [
      ['d1', '王女士', '收到，谢谢医生提醒。'],
      ['d3', '刘先生', '请问复诊需要空腹吗？'],
      ['d5', '杨女士', '已经预约了周三上午。'],
      ['d7', '黄先生', '最近血糖记录已整理好。'],
      ['d9', '周女士', '饮食方面还需要注意什么？']
    ].map(([accountId, name, text], index) => ({ accountId, name, text, time: base + (index + 2) * 700000 }));
    return {
      id: 'sample-multi-doctor', title: '糖友复诊关怀提醒', doctor: 'd1', creator: '管理员',
      text: '近期复诊安排已更新，请留意预约时间，携带近期血糖记录和用药清单到院复查。如有不适请及时联系您的家庭医生。',
      status: 'partial', dispatchAt: base, createdAt: now - 3 * 3600000, publishedAt: base + 17 * 60000,
      audience: { mode: 'all', conditions: [], patientIds: Array.from({ length: 168 }, (_, index) => 'demo-patient-' + index) },
      deliveries: demoDoctors.map(([doctor, doctorName], index) => index === 18
        ? { doctor, doctorName, status: 'failed', reason: '微信离线，请检查托管账号连接。' }
        : index === 19
          ? { doctor, doctorName, status: 'failed', reason: '接口调用超时，请稍后重试。' }
          : { doctor, doctorName, status: 'published', publishedAt: base + index * 60000 }),
      advanced: {
        like: { enabled: true, hours: 0, minutes: 30 },
        comments: { enabled: true, rows: [
          { hours: 1, minutes: 0, text: '您好，这条提醒里的复诊安排请留意，有疑问随时联系我。' },
          { hours: 2, minutes: 30, text: '本周随访安排已更新，请按预约时间到院复查。' }
        ] },
        replies: { enabled: true, rows: [
          { keywords: ['复诊', '预约'], text: '收到，稍后我把复诊时间和注意事项发给您。' },
          { keywords: ['饮食', '忌口'], text: '饮食建议已私信发您，注意少油少盐、规律作息。' }
        ] },
        expiry: { enabled: true, days: 7 }
      },
      likes, comments
    };
  }

  function seed() {
    const now = Date.now();
    const yesterday = now - 86400000;
    return [
      { id: 'sample-scheduled', title: '下周健康课堂预告', doctor: 'd1', creator: '管理员',
        text: '下周健康课堂将介绍如何记录日常健康指标，欢迎关注。', status: 'scheduled',
        dispatchAt: now + 86400000, createdAt: now - 3600000 },
      { id: 'sample-waiting', title: '复诊资料准备提醒', doctor: 'd2', creator: '管理员',
        text: '复诊前请整理近期检查报告和用药记录，方便就诊时查阅。', status: 'published',
        publishedAt: now - 3600000, dispatchAt: now - 3600000, createdAt: now - 7200000 },
      { id: 'sample-published', title: '周末健康课堂回顾', doctor: 'd1', creator: '管理员',
        text: '感谢大家参加本周健康课堂。想回看活动资料，可以在服务入口查看本期记录。', status: 'published',
        dispatchAt: yesterday, createdAt: yesterday - 3600000, publishedAt: yesterday + 1800000,
        likes: [{ name: '微信客户 A', time: yesterday + 7200000 }, { name: '微信客户 B', time: yesterday + 3600000 }],
        comments: [
          { name: '微信客户 A', time: yesterday + 7500000 },
          { name: '微信客户 C', time: yesterday + 7200000 }
        ] },
      demoTask()
    ].map(task => ({
      ...task,
      audience: task.audience || root.MomentsEditor.fields({ doctor: task.doctor }, state).audience
    }));
  }

  function publishWhenDue(task, now) {
    if (!['scheduled', 'waiting', 'processing'].includes(task.status)) return task;
    const dispatchAt = task.dispatchAt ?? task.createdAt ?? now;
    if (dispatchAt > now) return task;
    const finishAt = dispatchAt + simulatedPublishMs;
    if (now < finishAt) {
      return task.status === 'processing' ? task : { ...task, dispatchAt, status: 'processing' };
    }
    // Older tasks may already have individual account results.
    const recipients = task.deliveries?.length ? task.deliveries : [{
      doctor: task.doctor, doctorName: doctorName(task), status: task.status
    }];
    const rows = recipients.map(row => ['scheduled', 'waiting', 'processing'].includes(row.status)
      ? { ...row, status: 'published', publishedAt: finishAt } : row);
    const published = rows.filter(row => row.status === 'published');
    const result = published.length === rows.length ? 'published' : published.length ? 'partial' : 'failed';
    return { ...task, deliveries: rows, status: result,
      publishedAt: published.length ? Math.max(...published.map(row => row.publishedAt ?? dispatchAt)) : null };
  }

  function read() {
    const raw = root.localStorage.getItem(state.key);
    let tasks;
    let migrated = raw === null;
    if (raw !== null) {
      const record = JSON.parse(raw);
      if (![1, 2, 3].includes(record.version) || !Array.isArray(record.tasks)) throw Error('Invalid moments store');
      tasks = record.tasks;
      if (record.version === 1) {
        migrated = true;
        if (state.tenantId === 'guangde' && !tasks.some(task => task.id === 'sample-multi-doctor')) {
          tasks = tasks.concat([demoTask()]);
        }
      } else if (record.version === 2) {
        migrated = true;
        tasks = tasks.map(task => {
          if (task.id !== 'sample-multi-doctor' || !Array.isArray(task.deliveries) || task.deliveries.length < 20) return task;
          return { ...task, status: 'partial', deliveries: task.deliveries.map((row, index) => index === 18
            ? { ...row, status: 'failed', reason: '微信离线，请检查托管账号连接。' }
            : index === 19
              ? { ...row, status: 'failed', reason: '接口调用超时，请稍后重试。' }
              : row) };
        });
      }
    } else {
      tasks = state.tenantId === 'guangde' ? seed() : [];
    }
    const now = Date.now();
    const settled = tasks.map(task => publishWhenDue(task, now));
    if (migrated || settled.some((task, index) => task !== tasks[index])) persist(settled);
    return settled;
  }

  function persist(tasks) {
    root.localStorage.setItem(state.key, JSON.stringify({ version: 3, tasks }));
  }

  function refresh() {
    try {
      state.tasks = read();
      state.readError = false;
    } catch {
      state.readError = true;
    }
  }

  function updateTasks(update) {
    try {
      const tasks = read();
      const next = update(tasks);
      if (!next) {
        state.tasks = tasks;
        render();
        setError('任务状态已变化，请重新查看后再操作。');
        return false;
      }
      persist(next);
      state.tasks = next;
      return true;
    } catch {
      setError('保存失败，请检查浏览器存储后重试。');
      return false;
    }
  }

  function scheduleRefresh() {
    clearTimeout(timer);
    if (state.readError) return;
    const future = state.tasks.filter(task => task.status === 'scheduled' || task.status === 'processing')
      .map(task => task.status === 'processing' ? task.dispatchAt + simulatedPublishMs : task.dispatchAt);
    if (!future.length) return;
    timer = setTimeout(refreshCurrentView, Math.min(2147483647, Math.max(1, Math.min(...future) - Date.now())));
  }

  function refreshCurrentView() {
    if (!state?.host.isConnected) return;
    refresh();
    if (state.view === 'form') scheduleRefresh();
    else render();
  }

  function doctorName(task) {
    return state.doctors.find(doctor => doctor.id === task.doctor)?.name || task.doctorName || '—';
  }

  function deliveries(task) {
    const overall = status(task);
    const saved = task.deliveries || [{ doctor: task.doctor, doctorName: doctorName(task),
      status: overall, reason: task.reason, publishedAt: task.publishedAt }];
    return saved.map(row => {
      if (['scheduled', 'canceled'].includes(overall)) return { ...row, status: overall };
      if (overall === 'processing' && ['scheduled', 'waiting'].includes(row.status)) return { ...row, status: overall };
      return row;
    });
  }

  function people(task, kind) {
    const latest = new Map();
    for (const row of task[kind] || []) {
      const key = row.external_userid || row.userid || row.name;
      if (!latest.has(key) || latest.get(key).time < row.time) latest.set(key, row);
    }
    return [...latest.values()].sort((a, b) => b.time - a.time);
  }

  function draftFrom(task, copy) {
    const draft = { ...newDraft(), title: task.title, text: task.text, doctor: task.doctor,
      doctors: deliveries(task).map(row => row.doctor), contentType: task.contentType,
      audience: task.audience && structuredClone(task.audience), sources: [...(task.sources || [])],
      advanced: task.advanced && structuredClone(task.advanced),
      media: task.media && { ...task.media },
      linkUrl: task.media?.type === '网页' ? task.media.url : '',
      linkTitle: task.media?.type === '网页' ? task.media.name : '',
      linkDescription: task.media?.type === '网页' ? task.media.description || '' : '',
      linkCover: task.media?.cover ? { dataUrl: task.media.cover, name: task.media.coverName || '网页封面' } : null,
      images: root.MomentsEditor.postImages(task).map(image => ({ ...image })) };
    if (!copy) Object.assign(draft, { id: task.id, createdAt: task.createdAt, creator: task.creator,
      when: 'scheduled', scheduledAt: inputTime(task.dispatchAt) });
    return draft;
  }

  function safeUrl(value, attachment) {
    if (!value) return '';
    try {
      const url = new URL(value, root.location.href);
      if (url.protocol === 'blob:' && attachment) return sessionMedia.has(url.href) ? url.href : '';
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return '';
      return url.href;
    } catch { return ''; }
  }

  function compatible(item) {
    if (item.type === '文本') return Boolean(item.content?.trim());
    if (item.type === '网页') return /^https?:\/\//i.test(item.content) && Boolean(safeUrl(item.content));
    if (!['图片', '视频'].includes(item.type)) return false;
    const media = item.uploadUrl || item.mediaUrl || (item.type === '图片' && item.thumbnail);
    if (!media) return false;
    if (item.type === '图片') {
      const filename = item.uploadName || item.content || '';
      const extension = filename.match(/\.([a-z0-9]+)$/i)?.[1] ||
        item.metadata?.match(/^([a-z0-9]+)\s*·/i)?.[1] || media.split(/[?#]/)[0].match(/\.([a-z0-9]+)$/i)?.[1];
      if ((extension && !/^jpe?g$/i.test(extension)) || Number(item.uploadSize) > 5 * 1024 * 1024) return false;
    }
    if (media.startsWith('blob:')) sessionMedia.add(media);
    return Boolean(safeUrl(media, true));
  }

  function materialOptions() {
    return state.listMaterials().filter(compatible);
  }

  function mediaPreview(media) {
    if (!media) return '';
    if (media.localKey) return '<div data-moments-local-media="' + escape(media.localKey) + '" class="moments-reference">' + escape(media.name) + '</div>';
    const url = safeUrl(media.url, media.type !== '网页');
    if (media.type === '图片' && url) return '<img class="moments-image" src="' + escape(url) + '" alt="' + escape(media.name) + '">';
    if (media.type === '视频' && url) return '<video class="moments-image" src="' + escape(url) + '" controls preload="metadata" aria-label="' + escape(media.name) + '"></video>';
    if (media.type === '网页' && url) return '<a class="moments-reference" href="' + escape(url) + '" target="_blank" rel="noopener noreferrer">' +
      (media.cover ? '<img class="moments-reference-cover" src="' + escape(media.cover) + '" alt="">' : '') +
      '<span>' + escape(media.name) + '</span>' + (media.description ? '<small>' + escape(media.description) + '</small>' : '') + '</a>';
    return '<span class="moments-reference">' + escape(media.name) + '</span>';
  }

  const mediaObjectUrls = new Map();
  async function restoreAttachment(host, media) {
    if (!media?.localKey) return;
    const previews = Array.from(host.querySelectorAll('[data-moments-local-media]'))
      .filter(node => node.dataset.momentsLocalMedia === media.localKey);
    if (!previews.length) return;
    try {
      let url = mediaObjectUrls.get(media.localKey);
      if (!url) {
        const cache = await root.caches.open(mediaCacheName);
        const response = await cache.match(localMediaUrl(media.localKey));
        if (!response || !previews.some(node => node.isConnected)) return;
        const blob = await response.blob();
        if (!previews.some(node => node.isConnected)) return;
        url = mediaObjectUrls.get(media.localKey);
        if (!url) {
          url = URL.createObjectURL(blob);
          sessionMedia.add(url);
          mediaObjectUrls.set(media.localKey, url);
        }
      }
      const markup = mediaPreview({ ...media, localKey: undefined, url });
      for (const preview of previews) if (preview.isConnected) preview.outerHTML = markup;
    } catch {
      // Retain the material name if the browser's local media store is unavailable.
    }
  }

  function attachments(record) {
    if (!record) return [];
    if (record.contentType === '图文' || record.media?.type === '图片') return root.MomentsEditor.postImages(record);
    return record.media ? [record.media] : [];
  }

  function restoreMedia(host, record) {
    for (const item of attachments(record)) restoreAttachment(host, item);
  }

  function content(draft) {
    const media = attachments(draft);
    const markup = media.map(mediaPreview).join('');
    return '<p class="moments-post-text">' + escape(draft.text) + '</p>' +
      (media.length > 1 ? '<div class="moments-photo-grid">' + markup + '</div>' : markup);
  }

  const helpers = {
    escape, button, render, setError, empty, badge, status, timeLabel, inputTime, doctorName, content,
    states, taskStates, taskStatus, taskStatusLabel, taskBadge, deliveries, people, materialOptions, chooseMaterial, updateTasks, safeUrl, sessionMedia, mediaPreview, restoreMedia,
    materialPicker: () => root.MomentsMaterialPicker.html(state, helpers)
  };

  function syncDrawer(task) {
    root.document.querySelectorAll('[data-moment-drawer-root]').forEach(node => node.remove());
    if (state.view !== 'detail' || !task || !state.detailDrawer) return;
    const drawer = root.document.createElement('div');
    drawer.dataset.momentDrawerRoot = '';
    drawer.innerHTML = root.MomentsOverview.drawerPage(task, state, helpers);
    root.document.body.appendChild(drawer);
    const backdrop = drawer.firstElementChild;
    backdrop?.addEventListener('click', event => {
      if (event.target !== backdrop) return;
      state.detailDrawer = '';
      state.detailReply = null;
      render();
    });
    drawer.addEventListener('click', click);
    drawer.addEventListener('input', input);
    drawer.addEventListener('change', input);
    drawer.addEventListener('submit', submit);
    drawer.addEventListener('keydown', keydown);
  }

  function syncFormDialog() {
    if (state.view !== 'form' || !state.confirmDiscard) return;
    const dialog = root.document.createElement('div');
    dialog.dataset.momentDialogRoot = '';
    dialog.innerHTML = '<div class="ops-modal-backdrop"><section class="ops-modal is-sm" role="dialog" aria-modal="true" aria-labelledby="moment-discard-title">' +
      '<header class="ops-modal-header"><h2 id="moment-discard-title">取消创建</h2>' +
      '<button class="ops-icon-button" type="button" data-moments-action="form-keep" aria-label="关闭">' +
      '<i class="fa-solid fa-xmark ops-icon" aria-hidden="true"></i></button></header>' +
      '<div class="ops-modal-body"><p>当前编辑的内容未保存，确认放弃创建？</p></div>' +
      '<footer class="ops-modal-footer">' + button('继续编辑', 'form-keep') +
      button('确认放弃', 'form-discard', 'ops-button-danger') + '</footer></section></div>';
    root.document.body.appendChild(dialog);
    const backdrop = dialog.firstElementChild;
    backdrop.addEventListener('click', event => {
      if (event.target !== backdrop) return;
      state.confirmDiscard = false;
      render();
    });
    dialog.addEventListener('click', click);
    dialog.addEventListener('keydown', keydown);
  }

  function render(focus) {
    if (!state?.host.isConnected) return;
    root.document.querySelectorAll('[data-moment-dialog-root]').forEach(node => node.remove());
    const task = state.tasks.find(item => item.id === state.selected);
    state.host.innerHTML =
      (state.readError ? '<section class="ops-card moments-card"><h1>朋友圈触达</h1><p role="alert">无法读取任务，请检查浏览器存储。</p></section>' :
        state.view === 'form' ? root.MomentsEditor.formPage(state, helpers) :
          state.view === 'detail' && task ? root.MomentsOverview.detailPage(task, state, helpers) :
          root.MomentsOverview.listPage(state, helpers));
    root.PrototypeSelect?.enhance(state.host);
    root.PrototypeDateTime?.enhance(state.host);
    syncDrawer(task);
    syncFormDialog();
    restoreMedia(state.host, state.view === 'form' ? state.draft : state.view === 'detail' ? task : null);
    scheduleRefresh();
    if (focus) state.host.querySelector(focus)?.focus();
  }

  function setError(message) {
    const node = state.host.querySelector('[data-moments-error]');
    if (!node) return;
    node.textContent = message;
    node.hidden = false;
  }

  async function saveDraft(form) {
    const draft = state.draft;
    if (draft.saving) return;
    const title = draft.title.trim();
    const text = draft.text.trim();
    const validation = root.MomentsEditor.validate(draft, state);
    if (validation) return setError(validation);
    const fields = root.MomentsEditor.fields(draft, state);
    const recipients = fields.doctors.map(id => state.doctors.find(item => item.id === id));
    const doctor = recipients[0];
    const now = Date.now();
    const dispatchAt = draft.when === 'scheduled' ? Date.parse(draft.scheduledAt + ':00+08:00') : now;
    if (!text && !draft.media) return setError('请输入朋友圈正文或引用素材。');
    if (/\{\{[^{}]+\}\}/.test(text)) return setError('请将正文中的会话动参改为通用文案。');
    if (!Number.isFinite(dispatchAt) || (draft.when === 'scheduled' && dispatchAt <= now)) {
      return setError('请选择晚于当前时间的下发时间。');
    }
    const task = {
      id: draft.id || root.crypto.randomUUID(), title, text, doctor: doctor.id, doctorName: doctor.name,
      ...fields, creator: draft.id ? draft.creator : '管理员',
      deliveries: recipients.map(row => ({ doctor: row.id, doctorName: row.name, status: 'scheduled' })),
      media: draft.media, sources: draft.sources, createdAt: draft.createdAt || now,
      dispatchAt, status: 'scheduled'
    };
    const cacheEntries = [];
    const originals = attachments(draft);
    const saved = [];
    const submitter = form.querySelector('button[type="submit"]');
    draft.saving = true;
    form.inert = true;
    submitter.disabled = true;
    let committed = false;
    try {
      let cache;
      for (const item of originals) {
        if (!item.url?.startsWith('blob:')) {
          saved.push({ ...item });
          continue;
        }
        const url = safeUrl(item.url, true);
        if (!url) throw Error('Missing local media');
        const response = await root.fetch(url);
        if (!response.ok) throw Error('Cannot read local media');
        cache ||= await root.caches.open(mediaCacheName);
        const localKey = root.crypto.randomUUID();
        const entry = localMediaUrl(localKey);
        await cache.put(entry, response);
        cacheEntries.push({ cache, entry });
        saved.push({ ...item, url: undefined, localKey });
      }
      if (state?.draft !== draft || !form.isConnected) return;
      task.media = saved[0] || null;
      if (task.contentType === '图文') task.images = saved;
      committed = updateTasks(tasks => {
        const result = publishWhenDue(task, Date.now());
        if (!draft.id) return [result, ...tasks];
        if (!tasks.some(item => item.id === draft.id && status(item) === 'scheduled')) return null;
        return tasks.map(item => item.id === task.id ? result : item);
      });
    } catch {
      if (state?.draft === draft) setError('无法保存该素材，请重新上传或引用后再试。');
    } finally {
      if (!committed) await Promise.allSettled(cacheEntries.map(({cache, entry}) => cache.delete(entry)));
      draft.saving = false;
      form.inert = false;
      submitter.disabled = false;
    }
    if (!committed) return;
    state.view = 'detail';
    state.selected = task.id;
    state.draft = null;
    state.interactionTab = '';
    render();
  }

  function chooseMaterial(id) {
    const item = materialOptions().find(material => material.id === id);
    if (!item) return;
    const draft = state.draft;
    const source = { id: item.id, name: item.name, scope: item.scope };
    if (item.type === '文本') {
      if (draft.sources.some(ref => ref.id === id)) return setError('这条文字已引用。');
      const text = [draft.text.trim(), item.content.trim()].filter(Boolean).join('\n');
      if (text.length > 2000) return setError('引用后正文超过 2000 字，请先缩短正文。');
      draft.text = text;
      draft.sources.push(source);
    } else {
      const type = { 图片: '图文', 网页: '网页', 视频: '视频' }[item.type];
      root.MomentsEditor.setFormat(draft, type);
      const media = { ...source, type: item.type, name: item.webTitle || item.name,
        url: item.type === '网页' ? item.content : item.uploadUrl || item.mediaUrl || item.thumbnail };
      if (item.type === '图片') {
        const images = root.MomentsEditor.postImages(draft);
        if (images.some(image => image.id === id)) return setError('这张图片已引用。');
        if (images.length >= 9) return setError('每条朋友圈最多可添加 9 张图片。');
        draft.images = [...images, media];
        draft.media = draft.images[0];
      } else {
        draft.sources = draft.sources.filter(ref => ref.id !== draft.media?.id);
        draft.media = media;
        if (item.type === '网页') {
          draft.linkUrl = media.url;
          draft.linkTitle = media.name;
        }
      }
      draft.sources.push(source);
    }
    state.picker = false;
    render('#moments-post');
  }

  function click(event) {
    const target = event.target.closest('[data-moments-action]');
    if (!target) return;
    const { momentsAction: action, id, value } = target.dataset;
    if (state.picker) {
      root.MomentsMaterialPicker.click(action, target, state, helpers);
      return;
    }
    if (state.view === 'form' && root.MomentsEditor.click(action, target, state, helpers)) return;
    if (state.view === 'list' && root.MomentsOverview.click(action, target, state, helpers)) return;
    const task = state.tasks.find(item => item.id === (state.view === 'list' ? id : state.selected));
    switch (action) {
      case 'list':
        state.view = 'list'; state.draft = null; state.confirmDiscard = false;
        state.detailComment = null; state.detailDrawer = ''; state.detailReply = null;
        state.detailAccountPage = 1; state.detailFlash = '';
        break;
      case 'create':
        state.view = 'form'; state.draft = newDraft(); state.confirmDiscard = false;
        break;
      case 'detail':
        if (!task) return;
        state.view = 'detail'; state.selected = task.id;
        state.interactionTab = value || '';
        state.detailComment = null; state.detailDrawer = ''; state.detailReply = null;
        state.detailAccountPage = 1; state.detailFlash = '';
        break;
      case 'copy':
      case 'edit':
        if (!task || (action === 'edit' && status(task) !== 'scheduled')) return;
        state.view = 'form'; state.draft = draftFrom(task, action === 'copy');
        state.detailComment = null; state.confirmDiscard = false;
        break;
      case 'materials': root.MomentsMaterialPicker.open(state, helpers); return;
      case 'remove-media':
        state.draft.sources = state.draft.sources.filter(ref => ref.id !== state.draft.media?.id);
        state.draft.media = null;
        break;
      case 'cancel-schedule':
        if (!updateTask('scheduled', item => ({ ...item, status: 'canceled' }))) return;
        break;
      case 'interactions':
        state.interactionTab = value;
        render();
        state.host.querySelector('[data-interaction-panel]')?.scrollIntoView({block: 'nearest'});
        return;
      case 'hide-interactions': state.interactionTab = ''; break;
      case 'detail-refresh': refreshCurrentView(); return;
      case 'account-like':
        if (!toggleAccountLike(value)) return;
        break;
      case 'account-comment':
        if (state.detailComment?.accountId !== value) state.detailComment = { accountId: value, text: '' };
        render('[data-moments-comment] textarea');
        return;
      case 'form-cancel':
        state.confirmDiscard = true;
        break;
      case 'form-keep':
        state.confirmDiscard = false;
        break;
      case 'form-discard':
        state.confirmDiscard = false; state.picker = false;
        state.view = 'list'; state.draft = null; state.selected = '';
        break;
      case 'cancel-comment': state.detailComment = null; break;
      case 'account-drawer':
        state.detailDrawer = value || ''; state.detailReply = null;
        if (value) markCommentsRead(value);
        break;
      case 'drawer-close':
        state.detailDrawer = ''; state.detailReply = null;
        break;
      case 'drawer-reply':
        state.detailReply = { accountId: value, index: Number(target.dataset.index), text: '' };
        render('[data-moments-reply] textarea');
        return;
      case 'drawer-reply-cancel':
        state.detailReply = null;
        break;
      case 'accounts-prev':
        state.detailAccountPage = Math.max(1, (state.detailAccountPage || 1) - 1);
        break;
      case 'accounts-next':
        state.detailAccountPage = (state.detailAccountPage || 1) + 1;
        break;
      case 'account-retry':
        if (!retryDeliveries([value])) return;
        break;
      case 'retry-failed':
        if (!retryDeliveries()) return;
        break;
      default: return;
    }
    render(['create', 'edit', 'copy'].includes(action) ? 'input[name="title"]' : '');
    if (action === 'detail' && value) state.host.querySelector('[data-interaction-panel]')?.scrollIntoView({block:'nearest'});
  }

  function updateTask(expected, patch) {
    return updateTasks(tasks => {
      const current = tasks.find(task => task.id === state.selected);
      if (!current || status(current) !== expected) return null;
      return tasks.map(task => task.id === current.id ? patch(task) : task);
    });
  }

  function addAccountInteraction(accountId, kind, text) {
    if (!accountId || state.view !== 'detail') return false;
    return updateTasks(tasks => {
      const current = tasks.find(task => task.id === state.selected);
      const account = current && deliveries(current).find(row => row.doctor === accountId && row.status === 'published');
      if (!account) return null;
      const rows = current[kind] || [];
      if (kind === 'likes' && rows.some(row => row.accountId === accountId && row.byAccount)) return tasks;
      const entry = { accountId, byAccount: true, userid: 'moment-account:' + accountId,
        name: account.doctorName, time: Date.now() };
      if (kind === 'comments') entry.text = text;
      const changed = { ...current, [kind]: [...rows, entry] };
      return tasks.map(task => task.id === current.id ? changed : task);
    });
  }

  function toggleAccountLike(accountId) {
    return updateTasks(tasks => {
      const current = tasks.find(task => task.id === state.selected);
      const account = current && deliveries(current).find(row => row.doctor === accountId && row.status === 'published');
      if (!account) return null;
      const rows = current.likes || [];
      const linked = rows.some(row => row.accountId === accountId && row.byAccount);
      const changed = linked
        ? { ...current, likes: rows.filter(row => !(row.accountId === accountId && row.byAccount)) }
        : { ...current, likes: [...rows, { accountId, byAccount: true, userid: 'moment-account:' + accountId,
          name: account.doctorName, time: Date.now() }] };
      return tasks.map(task => task.id === current.id ? changed : task);
    });
  }

  function markCommentsRead(accountId) {
    return updateTasks(tasks => {
      const current = tasks.find(task => task.id === state.selected);
      if (!current) return null;
      const stamp = Date.now();
      const reads = { ...(current.commentReads || {}), [accountId]: stamp };
      return tasks.map(task => task.id === current.id ? { ...current, commentReads: reads } : task);
    });
  }

  function addAccountReply(accountId, replyTo, text) {
    return updateTasks(tasks => {
      const current = tasks.find(task => task.id === state.selected);
      const account = current && deliveries(current).find(row => row.doctor === accountId && row.status === 'published');
      if (!account) return null;
      const entry = { accountId, byAccount: true, userid: 'moment-account:' + accountId,
        name: account.doctorName, replyTo, text, time: Date.now() };
      const changed = { ...current, comments: [...(current.comments || []), entry] };
      return tasks.map(task => task.id === current.id ? changed : task);
    });
  }

  function retryDeliveries(accountIds) {
    const ok = updateTasks(tasks => {
      const current = tasks.find(task => task.id === state.selected);
      if (!current) return null;
      const rows = deliveries(current);
      const targets = rows.filter(row => row.status === 'failed' &&
        (!accountIds || accountIds.includes(row.doctor)));
      if (!targets.length) return null;
      const now = Date.now();
      const updated = rows.map(row => targets.includes(row) ? {
        ...row, status: 'published', reason: '', publishedAt: now
      } : row);
      const published = updated.filter(row => row.status === 'published').length;
      const overall = published === updated.length ? 'published' : published ? 'partial' : 'failed';
      state.detailFlash = '已重新下发 ' + targets.length + ' 个异常账号。';
      const changed = { ...current, deliveries: updated, status: overall,
        publishedAt: published ? now : current.publishedAt };
      return tasks.map(task => task.id === current.id ? changed : task);
    });
    if (ok) {
      const view = state.view;
      window.setTimeout(() => {
        if (state?.view === view) {
          state.detailFlash = '';
          render();
        }
      }, 3200);
    }
    return ok;
  }

  function input(event) {
    if (state.picker) root.MomentsMaterialPicker.input(event, state, helpers);
    else if (state.view === 'form') root.MomentsEditor.input(event, state, helpers);
    else if (state.view === 'list') root.MomentsOverview.input(event, state, helpers);
    else if (state.detailReply && event.target.matches('[data-moments-reply] textarea')) {
      state.detailReply.text = event.target.value;
      event.target.setCustomValidity('');
    }
    else if (state.detailComment && event.target.matches('[data-moments-comment] textarea')) {
      state.detailComment.text = event.target.value;
      event.target.setCustomValidity('');
    }
  }

  function keydown(event) {
    if (state.picker) root.MomentsMaterialPicker.keydown(event, state, helpers);
    else if (state.view === 'form' && state.confirmDiscard && event.key === 'Escape') {
      state.confirmDiscard = false;
      render();
    }
    else if (state.view === 'form') root.MomentsEditor.keydown(event, state, helpers);
    else if (event.key === 'Escape' && state.detailDrawer) {
      state.detailDrawer = '';
      state.detailReply = null;
      render();
    }
  }

  function submit(event) {
    event.preventDefault();
    const form = event.target;
    if (form.matches('[data-moments-form]')) return state.view === 'form' && saveDraft(form);
    if (form.matches('[data-moments-reply]')) {
      const reply = form.elements.reply;
      const text = reply.value.trim();
      if (!text) {
        reply.setCustomValidity('请输入回复内容。');
        reply.reportValidity();
        return;
      }
      if (text.length > reply.maxLength || !addAccountReply(form.dataset.account, form.dataset.patient, text)) return;
      state.detailReply = null;
      render();
      return;
    }
    if (!form.matches('[data-moments-comment]')) return;
    const input = form.elements.comment;
    const text = input.value.trim();
    if (!text) {
      input.setCustomValidity('请输入评论内容。');
      input.reportValidity();
      return;
    }
    if (text.length > input.maxLength || !addAccountInteraction(form.dataset.momentsComment, 'comments', text)) return;
    state.detailComment = null;
    render();
  }

  function mount(host, context) {
    if (!host) {
      clearTimeout(timer);
      state = null;
      return;
    }
    if (state?.host === host && state.tenantId === context.tenantId) return;
    if (!state || state.tenantId !== context.tenantId) {
      state = { key: storagePrefix + context.tenantId, tenantId: context.tenantId, tasks: [],
        view: 'list', filter: 'all', query: '', selected: '', draft: null, interactionTab: '', listFiltersOpen: false,
        detailAccountPage: 1, detailDrawer: '', detailReply: null, detailFlash: '', confirmDiscard: false };
    }
    Object.assign(state, { host, doctors: context.doctors, audiencePatients: context.audiencePatients,
      audienceSegments: context.audienceSegments, listMaterials: context.listMaterials });
    host.addEventListener('click', click);
    host.addEventListener('input', input);
    host.addEventListener('change', input);
    host.addEventListener('submit', submit);
    host.addEventListener('keydown', keydown);
    refresh();
    render();
  }

  root.addEventListener('storage', event => {
    if (!state?.host.isConnected || event.key !== state.key) return;
    refreshCurrentView();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshCurrentView();
  });
  root.PrototypeMoments = { mount };
})(window);
