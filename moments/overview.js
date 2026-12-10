(function (root) {
  'use strict';

  const pageSize = 10;
  const ended = new Set(['published', 'partial', 'failed', 'canceled']);
  const removable = new Set(['scheduled', 'published', 'partial', 'failed', 'canceled']);
  let flashTimer;
  const defaultFilters = () => ({ title: '', status: '', creator: '', from: '', to: '' });

  function viewState(state) {
    if (!state.overview) {
      state.overview = { filters: defaultFilters(), draft: defaultFilters(), page: 1, selection: new Set(), confirming: false };
    }
    return state.overview;
  }

  function audienceLabel(task) {
    const modes = { all: '按托管账号选择', segments: '按客户分层选择', tags: '按条件选择' };
    return modes[task.audience?.mode || 'all'] || '—';
  }

  function visiblePatients(task) {
    const ids = task.audience?.patientIds;
    return Array.isArray(ids) ? new Set(ids).size : null;
  }

  function canSeeInteractions(task, H) {
    return H.deliveries(task).some(row => row.status === 'published');
  }

  function filteredTasks(state, H) {
    const view = viewState(state);
    const { title, status, creator, from, to } = view.filters;
    const query = title.trim().toLowerCase();
    const rows = state.tasks.filter(task => {
      const day = H.timeLabel(task.dispatchAt).slice(0, 10);
      return (!query || [task.title, task.id].some(value => String(value).toLowerCase().includes(query))) &&
        (!status || H.taskStatus(task) === status) &&
        (!creator || task.creator === creator) &&
        (!from || day >= from) && (!to || day <= to);
    });
    if (!view.sort) return rows;
    const count = task => canSeeInteractions(task, H) ? H.people(task, view.sort).length : null;
    const counts = new Map(rows.map(task => [task, count(task)]));
    return rows.sort((left, right) => {
      const a = counts.get(left), b = counts.get(right);
      if (a === null || b === null) return Number(a === null) - Number(b === null);
      return view.ascending ? a - b : b - a;
    });
  }

  function pageData(state, H) {
    const view = viewState(state);
    const all = filteredTasks(state, H);
    const pages = Math.max(1, Math.ceil(all.length / pageSize));
    view.page = Math.min(Math.max(1, view.page), pages);
    return { all, pages, rows: all.slice((view.page - 1) * pageSize, view.page * pageSize) };
  }

  function idAttr(id, H) {
    return 'data-id="' + H.escape(id) + '"';
  }

  function selectOptions(placeholder, options, selected, H, hidePlaceholder = false) {
    const first = '<option value=""' + (hidePlaceholder ? ' hidden disabled' : '') +
      (!selected ? ' selected' : '') + '>' + H.escape(placeholder) + '</option>';
    return first + options.map(([key, label]) =>
      '<option value="' + H.escape(key) + '"' + (selected === key ? ' selected' : '') + '>' + H.escape(label) + '</option>').join('');
  }

  function checkbox(label, action, attrs, checked, disabled, H) {
    return '<input class="moment-row-check" type="checkbox" aria-label="' + H.escape(label) + '" data-moments-action="' + action + '" ' +
      attrs + (checked ? ' checked' : '') + (disabled ? ' disabled' : '') + '>';
  }

  function listRow(task, H, view) {
    const { escape, button } = H;
    const status = H.status(task);
    const selectable = removable.has(status);
    const id = idAttr(task.id, H);
    const canInspect = canSeeInteractions(task, H);
    const count = kind => canInspect ? button(String(H.people(task, kind).length), 'detail', 'text',
      id + ' data-value="' + kind + '" aria-label="查看' + (kind === 'likes' ? '点赞' : '评论') + '名单"') : '—';
    const audienceCount = visiblePatients(task);
    const title = escape(task.title);
    const audience = escape(audienceLabel(task));
    return '<tr><td>' + checkbox('选择' + task.title, 'overview-row', id, view.selection.has(task.id), !selectable, H) +
      '</td><td><strong class="moment-overview-title">' + title + '</strong><small class="moment-overview-secondary" title="' +
      escape(task.id) + '">' + escape(task.id) + '</small></td><td>' + H.taskBadge(task) +
      '</td><td>' + escape(task.creator || '—') + '</td><td class="moment-numeric">' + count('likes') + '</td><td class="moment-numeric">' + count('comments') +
      '</td><td class="moment-numeric">' + (audienceCount ?? '—') + '</td><td><span class="moment-overview-audience" title="' +
      audience + '">' + audience + '</span></td><td class="moment-time">' +
      (task.createdAt ? escape(H.timeLabel(task.createdAt)) : '—') + '</td><td class="moment-time">' +
      (task.publishedAt || task.dispatchAt ? escape(H.timeLabel(task.publishedAt || task.dispatchAt)) : '—') + '</td><td class="moment-row-actions">' + button('详情', 'detail', 'text', id) +
      (status === 'scheduled' ? button('编辑', 'edit', 'text', id) : '') + button('复制', 'copy', 'text', id) +
      (selectable ? button('删除', 'overview-row-remove', 'text', id) : '') + '</td></tr>';
  }

  function sortableHeading(label, key, view) {
    const dir = view.sort === key ? (view.ascending ? 'ascending' : 'descending') : 'none';
    return '<th scope="col" class="moment-numeric" aria-sort="' + dir + '"><button type="button" class="moment-count-sort" ' +
      'data-moments-action="overview-sort" data-value="' + key + '">' + label + '<i aria-hidden="true"></i></button></th>';
  }

  function listPage(state, H) {
    const { escape, button } = H;
    const view = viewState(state);
    const { all, pages, rows } = pageData(state, H);
    const available = new Set(all.filter(task => removable.has(H.status(task))).map(task => task.id));
    view.selection.forEach(id => { if (!available.has(id)) view.selection.delete(id); });
    const selectable = rows.filter(task => available.has(task.id));
    const selected = view.selection.size;
    const draft = view.draft;
    const states = Object.entries(H.taskStates);
    const creators = [...new Set(state.tasks.map(task => task.creator).filter(Boolean))].map(name => [name, name]);
    const blank = rows.length ? '' : '<tr><td colspan="11">' + H.empty(state.tasks.length ? '没有符合条件的任务' : '暂无朋友圈任务') + '</td></tr>';
    const iconButton = (name, label, action, pressed) =>
      '<button class="ops-icon-button" type="button" aria-label="' + label + '" title="' + label +
      '" data-moments-action="' + action + '"' + (pressed === undefined ? '' : ' aria-pressed="' + pressed + '"') +
      '><i class="fa-solid ' + name + ' ops-icon" aria-hidden="true"></i></button>';
    const selectedTasks = state.tasks.filter(task => view.selection.has(task.id));
    const recallTasks = selectedTasks.filter(task => H.status(task) === 'published' || H.status(task) === 'partial');
    const removalText = recallTasks.length
      ? '该任务已发布，删除后将同步撤回对应微信朋友圈，是否继续？'
      : selectedTasks.some(task => H.status(task) === 'scheduled')
        ? '删除后将不再下发该任务，是否继续？'
        : '删除后任务记录将移除，是否继续？';
    const confirm = view.confirming && selected ? '<div class="ops-modal-backdrop"><section class="ops-modal is-sm moment-remove-dialog" role="dialog" aria-modal="true" aria-labelledby="moment-remove-title">' +
      '<header class="ops-modal-header"><h2 id="moment-remove-title">删除任务</h2>' + iconButton('fa-xmark', '关闭', 'overview-keep') + '</header>' +
      '<div class="ops-modal-body"><p>' + removalText + '</p>' +
      (selected > 1 ? '<p>共选中 ' + selected + ' 条任务' + (recallTasks.length ? '，其中 ' + recallTasks.length + ' 条已发布，将同步撤回。' : '。') + '</p>' : '') +
      '</div><footer class="ops-modal-footer">' + button('取消', 'overview-keep') +
      button(recallTasks.length ? '删除并撤回' : '确认删除', 'overview-confirm-remove', 'ops-button-danger') + '</footer></section></div>' : '';
    return '<div class="moments-list-head"><div class="moments-list-head-row"><nav class="ops-breadcrumb" aria-label="面包屑">' +
      '<span><span>首页</span><b>/</b></span><span><span>运营管理</span><b>/</b></span><span><span>朋友圈触达</span></span></nav>' +
      '<div class="ops-page-actions">' + iconButton('fa-magnifying-glass', '搜索', 'overview-focus-search') +
      iconButton('fa-filter', '筛选', 'overview-toggle-filter', !!state.listFiltersOpen) +
      iconButton('fa-gear', '列表设置', 'overview-settings') +
      button(selected ? '批量删除（' + selected + '）' : '批量删除', 'overview-remove', 'ops-button-danger-outline', selected ? '' : 'disabled') +
      button('导出', 'overview-export', '', all.length ? '' : 'disabled') +
      button('新建任务', 'create', 'ops-button-primary') + '</div></div>' +
      (state.listFiltersOpen ? '<form class="moment-list-filters"><input type="search" name="overview-title" aria-label="任务名称或 ID" placeholder="任务名称或 ID" value="' +
      escape(draft.title) + '"><select name="overview-status" aria-label="任务状态">' + selectOptions('请选择任务状态', states, draft.status, H, true) +
      '</select><select name="overview-creator" aria-label="创建者">' + selectOptions('全部创建者', creators, draft.creator, H) + '</select>' +
      '<div class="moment-date-range" aria-label="计划发送时间范围"><input type="date" name="overview-from" aria-label="计划发送开始日期" value="' + escape(draft.from) +
      '"><span>至</span><input type="date" name="overview-to" aria-label="计划发送结束日期" value="' + escape(draft.to) +
      '"></div><div class="moment-filter-buttons"><button class="ops-button ops-button-primary-outline" type="submit" data-moments-action="overview-search">搜索</button>' +
      button('重置', 'overview-reset') + '</div></form>' : '') + '</div>' +
      (view.flash ? '<p class="moments-success" role="status">' + escape(view.flash) + '</p>' : '') +
      confirm + '<p class="moments-error" data-moments-error role="alert" hidden></p>' +
      '<section class="ops-card moment-list-panel"><div class="moments-table-scroll"><table class="ops-table moment-task-table" aria-label="朋友圈任务">' +
      '<thead><tr><th scope="col">' + checkbox('选择本页可删除的任务', 'overview-page-select', '',
        selectable.length > 0 && selectable.every(task => view.selection.has(task.id)), !selectable.length, H) +
      '</th><th scope="col">任务名称 / ID</th><th scope="col">任务状态</th><th scope="col">创建者</th>' +
      sortableHeading('点赞数', 'likes', view) + sortableHeading('评论数', 'comments', view) +
      '<th scope="col" class="moment-numeric">预计可见客户数</th><th scope="col">发送范围</th>' +
      '<th scope="col" class="moment-time">创建时间</th><th scope="col" class="moment-time">发送时间</th>' +
      '<th scope="col">操作</th></tr></thead><tbody>' + rows.map(task => listRow(task, H, view)).join('') + blank + '</tbody></table></div>' +
      '<footer class="moment-pagination"><span>共 ' + all.length + ' 条</span><span>10 条 / 页</span>' +
      button('‹', 'overview-prev', '', 'aria-label="上一页"' + (view.page <= 1 ? ' disabled' : '')) +
      '<span class="moment-page-current" aria-label="当前页">' + view.page + ' / ' + pages + '</span>' +
      button('›', 'overview-next', '', 'aria-label="下一页"' + (view.page >= pages ? ' disabled' : '')) + '</footer></section>';
  }

  function interactionPanel(task, state, H) {
    const comments = state.interactionTab === 'comments';
    const rows = H.people(task, comments ? 'comments' : 'likes');
    const label = comments ? '评论' : '点赞';
    const tab = (name, kind) => H.button(name + ' ' + H.people(task, kind).length + ' 人', 'interactions', 'text',
      'data-value="' + kind + '" aria-pressed="' + (comments === (kind === 'comments')) + '"');
    return '<section class="moment-detail-interactions" data-interaction-panel><header><h3>任务互动记录</h3>' +
      H.button('收起', 'hide-interactions', 'text') + '</header>' +
      '<nav class="moments-tabs" aria-label="互动类型">' + tab('点赞', 'likes') + tab('评论', 'comments') + '</nav>' +
      (rows.length ? '<table class="ops-table moment-detail-table"><thead><tr><th>互动人</th><th>最近' + label + '时间</th></tr></thead>' +
      '<tbody>' + rows.map(row => '<tr><td>' + H.escape(row.name) + '</td><td>' + H.escape(H.timeLabel(row.time)) + '</td></tr>').join('') +
      '</tbody></table>' : H.empty('暂无' + label + '记录')) + '</section>';
  }

  function detailField(label, value) {
    return '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>';
  }

  function advancedDetails(task, H) {
    const { like, comments, replies, expiry } = task.advanced || {};
    const elapsed = ({ hours, minutes }) => {
      const h = Number(hours) || 0;
      const m = Number(minutes) || 0;
      const parts = [];
      if (h) parts.push(h + '小时');
      if (m) parts.push(m + '分钟');
      return parts.length ? parts.join('') : '0分钟';
    };
    const entries = [];
    if (like?.enabled) {
      entries.push(detailField('延时点赞', H.escape('发朋友圈 ' + elapsed(like) + '后，自动进行点赞')));
    }
    if (comments?.enabled && comments.rows?.length) {
      entries.push(detailField('延时评论', comments.rows.map((row, index) =>
        '<p>' + H.escape((index + 1) + '、发朋友圈 ' + elapsed(row) + '后，发送评论：“' + row.text + '”') + '</p>').join('')));
    }
    if (replies?.enabled && replies.rows?.length) {
      entries.push(detailField('自动回复', replies.rows.map((row, index) =>
        '<p>' + H.escape((index + 1) + '、客户触发' + (row.keywords || []).map(word => '【' + word + '】').join('') +
          '后，自动回复：“' + row.text + '”') + '</p>').join('')));
    }
    if (expiry?.enabled) {
      entries.push(detailField('失效时间', H.escape('当超过任务开始时间 ' + expiry.days +
        '天后，以上高级设置内容将失效且停止执行')));
    }
    return '<section class="moment-detail-block"><header><h2>高级设置</h2></header>' +
      (entries.length ? '<dl class="moment-detail-fields">' + entries.join('') + '</dl>' :
        '<p class="moment-detail-empty">无</p>') + '</section>';
  }

  function sendData(task, deliveries, publishedCount, metrics, H) {
    const failedCount = deliveries.filter(row => row.status === 'failed').length;
    const headings = ['下发时间', '任务状态', '预计可见客户数', '托管账号数', '账号发表成功', '账号发表失败',
      '客户推送成功', '客户推送失败', '点赞数', '评论数'];
    const cells = [H.escape(H.timeLabel(task.dispatchAt)), H.taskBadge(task), metrics.estimate, deliveries.length,
      publishedCount, failedCount, '<span title="暂无客户推送结果">—</span>', '<span title="暂无客户推送结果">—</span>',
      metrics.likes, metrics.comments];
    return '<section class="moment-detail-block"><header><h2>发送数据</h2></header>' +
      '<div class="moments-table-scroll"><table class="ops-table moment-detail-table"><thead><tr>' +
      headings.map(label => '<th scope="col">' + label + '</th>').join('') + '</tr></thead><tbody><tr>' +
      cells.map(value => '<td>' + value + '</td>').join('') + '</tr></tbody></table></div></section>';
  }

  function accountCard(task, account, publishedCount, state, H) {
    const { escape, button } = H;
    const published = account.status === 'published';
    const { likes, comments } = accountInteractions(task, account, publishedCount);
    const attributes = 'data-value="' + escape(account.doctor) + '"';
    let body = '';
    if (published) {
      const liked = likes.some(row => row.accountId === account.doctor && row.byAccount);
      const seenAt = Number(task.commentReads?.[account.doctor]) || 0;
      const unread = comments.filter(row => !row.byAccount && row.time > seenAt).length;
      body = '<div class="moment-account-counts"><span>点赞 <strong>' + likes.length + '</strong></span><span>评论 <strong>' +
        comments.length + '</strong>' + (unread ? '<i class="moment-unread" aria-label="' + unread + ' 条未读评论">+' +
          unread + '</i>' : '') + '</span></div><div class="moment-account-actions">' +
        button(liked ? '已点赞' : '点赞', 'account-like', '',
          attributes + ' aria-pressed="' + liked + '" title="' + (liked ? '取消点赞' : '点赞') + '"') +
        button('评论详情', 'account-drawer', '', attributes) + '</div>';
    } else if (account.status === 'failed') {
      body = (account.reason ? '<p class="moment-account-reason">' + escape(account.reason) + '</p>' : '') +
        '<div class="moment-account-actions">' + button('重新下发', 'account-retry', '',
          'data-value="' + escape(account.doctor) + '"') + '</div>';
    }
    return '<article class="moment-account"><header><span class="moments-avatar" aria-hidden="true">' +
      escape(account.doctorName?.slice(0, 1)) + '</span><div><h3>' + escape(account.doctorName || '—') + '</h3>' +
      (account.publishedAt ? '<time>' + escape(H.timeLabel(account.publishedAt)) + '</time>' : '') +
      '</div>' + H.badge(account.status) + '</header><div class="moment-account-body">' + body + '</div></article>';
  }

  function scopeDetails(task, state, deliveries, H) {
    const { escape } = H;
    const entry = (name, value) => detailField(name, escape(value));
    const conditions = [entry('发表范围', audienceLabel(task))];
    const scope = task.audience || {};
    if (scope.mode === 'segments' && scope.segments?.length) conditions.push(entry('客户分层', scope.segments.join('、')));
    const accountName = id => deliveries.find(row => row.doctor === id)?.doctorName ||
      state.doctors.find(row => row.id === id)?.name || id;
    if (scope.mode === 'tags' && Array.isArray(scope.conditions)) {
      const fields = { doctor: '所属托管账号', project: '所属项目', tag: '患者标签' };
      for (const condition of scope.conditions) {
        const values = condition.field === 'doctor' ? condition.values.map(accountName) : condition.values;
        conditions.push(entry(fields[condition.field], (condition.operator === 'exclude' ? '不包含' : '包含') + ' ' + values.join('、')));
      }
    } else if (scope.mode === 'tags') {
      if (scope.projects?.length) conditions.push(entry('所属项目', scope.projects.join('、')));
      if (scope.tags?.length) conditions.push(entry('患者标签', scope.tags.join('、')));
      const doctorIds = scope.doctorIds || deliveries.map(row => row.doctor);
      if (doctorIds.length) conditions.push(entry('所属托管账号', doctorIds.map(accountName).join('、')));
    }
    if (scope.mode !== 'tags' && deliveries.length) conditions.push(entry('托管账号', deliveries.map(row => row.doctorName).join('、')));
    conditions.push(entry('计划下发时间', H.timeLabel(task.dispatchAt)));
    if (task.creator) conditions.push(entry('创建者', task.creator));
    return '<section class="ops-card moment-detail-section"><header><h2>朋友圈详情</h2></header>' +
      '<dl class="moment-detail-fields">' + conditions.join('') + '</dl></section>';
  }

  function accountInteractions(task, account, publishedCount) {
    const match = row => row.accountId === account.doctor || (!row.accountId && publishedCount === 1);
    return { likes: (task.likes || []).filter(match), comments: (task.comments || []).filter(match) };
  }

  function accountsSection(task, state, deliveries, publishedCount, H) {
    const { button } = H;
    const failed = deliveries.filter(row => row.status === 'failed').length;
    return '<section class="ops-card moment-detail-section moment-detail-accounts"><header><h2>托管账号朋友圈明细</h2>' +
      '<div class="moment-detail-account-actions">' +
      (failed ? button('一键重试异常节点', 'retry-failed', 'ops-button-danger-outline') : '') +
      button('刷新', 'detail-refresh', '', 'aria-label="刷新账号明细"') + '</div></header>' +
      '<div class="moment-account-list">' +
      (deliveries.length ? deliveries.map(row => accountCard(task, row, publishedCount, state, H)).join('') :
        '<p class="moment-detail-empty">暂无托管账号</p>') + '</div></section>';
  }

  function interactionDrawer(task, state, deliveries, publishedCount, H) {
    if (!state.detailDrawer) return '';
    const { escape, button } = H;
    const account = deliveries.find(row => row.doctor === state.detailDrawer && row.status === 'published');
    if (!account) return '';
    const comments = accountInteractions(task, account, publishedCount).comments;
    const reply = state.detailReply && state.detailReply.accountId === account.doctor ? state.detailReply : null;
    const ordered = comments.slice().sort((a, b) => a.time - b.time);
    const rows = ordered.length ? ordered.map((row, index) => {
      const composing = reply && reply.index === index;
      return '<article class="moment-drawer-comment' + (row.byAccount ? ' is-account' : '') + '"><header><strong>' +
        escape(row.name) + '</strong>' + (row.time ? '<time>' + escape(H.timeLabel(row.time)) + '</time>' : '') +
        '</header>' + (row.replyTo ? '<p class="moment-drawer-reply-to">回复 ' + escape(row.replyTo) + '</p>' : '') +
        (row.text ? '<p>' + escape(row.text) + '</p>' : '') +
        (!row.byAccount ? button(composing ? '收起回复' : '回复', 'drawer-reply', 'text',
          'data-value="' + escape(account.doctor) + '" data-index="' + index + '"') : '') +
        (composing ? '<form class="moment-drawer-reply" data-moments-reply data-account="' + escape(account.doctor) +
          '" data-patient="' + escape(row.name) + '"><div class="moment-emoji-field"><textarea id="moment-reply-' +
          escape(account.doctor) + '-' + index + '" name="reply" aria-label="回复内容" placeholder="输入回复内容" rows="2" maxlength="500" required>' +
          escape(reply.text) + '</textarea>' +
          (root.MomentsEmoji ? root.MomentsEmoji.picker('moment-reply-' + escape(account.doctor) + '-' + index) : '') +
          '</div><div class="moment-drawer-reply-actions">' + button('取消', 'drawer-reply-cancel') +
          '<button class="ops-button ops-button-primary" type="submit">发表回复</button></div></form>' : '') + '</article>';
    }).join('') : '<p class="moment-detail-empty">暂无评论</p>';
    return '<div class="moment-drawer-backdrop"><aside class="moment-drawer" role="dialog" aria-modal="true" aria-label="互动详情">' +
      '<header class="moment-drawer-head"><div><h2>互动详情</h2><p>' + escape(account.doctorName || '') + ' · ' +
      comments.length + ' 条评论</p></div><div class="moment-drawer-head-actions">' +
      '<button class="ops-icon-button" type="button" data-moments-action="drawer-close" aria-label="关闭互动详情">' +
      '<i class="fa-solid fa-xmark ops-icon" aria-hidden="true"></i></button></div></header>' +
      '<div class="moment-drawer-body">' + rows + '</div></aside></div>';
  }

  function detailPage(task, state, H) {
    const { escape, button } = H;
    const deliveries = H.deliveries(task);
    const publishedCount = deliveries.filter(row => row.status === 'published').length;
    const metrics = { estimate: visiblePatients(task) ?? '—', likes: publishedCount ? (task.likes || []).length : '—',
      comments: publishedCount ? (task.comments || []).length : '—' };
    const hasUnassigned = publishedCount > 1 && [...(task.likes || []), ...(task.comments || [])].some(row => !row.accountId);
    return '<div class="moments-heading moments-back-heading moment-overview-heading">' + button('‹ 返回列表', 'list', 'text') +
      '<h1>' + escape(task.title) + '</h1></div>' +
      '<div class="moment-detail-stack"><p class="moments-error moment-detail-alert" data-moments-error role="alert" hidden></p>' +
      (state.detailFlash ? '<p class="moments-success" role="status">' + escape(state.detailFlash) + '</p>' : '') +
      '<section class="ops-card moment-detail-section moment-detail-overview" aria-label="任务概览"><dl class="moment-detail-metrics">' +
      detailField('任务状态', H.taskBadge(task)) + detailField('预计可见客户数', metrics.estimate) +
      detailField('点赞数', metrics.likes) + detailField('评论数', metrics.comments) + '</dl></section>' +
      '<div class="ops-card moment-detail-data">' + advancedDetails(task, H) +
      sendData(task, deliveries, publishedCount, metrics, H) + '</div>' +
      accountsSection(task, state, deliveries, publishedCount, H) +
      (hasUnassigned ? '<p class="moment-detail-empty">部分历史互动仅计入任务汇总。</p>' : '') +
      '<div class="moment-detail-bottom">' + scopeDetails(task, state, deliveries, H) +
      '<section class="ops-card moment-detail-section moment-detail-preview"><header><h2>发送内容预览</h2></header>' +
      root.MomentsEditor.preview(task, state, H, task.publishedAt ? H.timeLabel(task.publishedAt) : '') +
      (task.sources?.length ? '<small class="moments-sources">引用素材 · ' +
        escape(task.sources.map(source => source.name).join('、')) + '</small>' : '') + '</section></div></div>';
  }

  function exportRows(rows, H) {
    const records = [['任务名称', '任务ID', '状态', '创建者', '点赞数', '评论数', '预计可见客户数', '发送范围']];
    rows.forEach(task => records.push([
      task.title, task.id, H.taskStatusLabel(task), task.creator || '—', canSeeInteractions(task, H) ? H.people(task, 'likes').length : '',
      canSeeInteractions(task, H) ? H.people(task, 'comments').length : '', visiblePatients(task) ?? '', audienceLabel(task)
    ]));
    const field = value => {
      let str = String(value ?? '');
      if (/^[\s]*[=+@\-]/.test(str)) str = "'" + str;
      return '"' + str.replaceAll('"', '""') + '"';
    };
    const data = records.map(row => row.map(field).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF' + data], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = '朋友圈任务-' + H.timeLabel(Date.now()).slice(0, 10) + '.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function click(action, target, state, H) {
    if (!action || !action.startsWith('overview-')) return false;
    const view = viewState(state);
    switch (action) {
      case 'overview-toggle-filter':
        state.listFiltersOpen = !state.listFiltersOpen;
        break;
      case 'overview-focus-search':
        state.listFiltersOpen = true;
        H.render('input[name="overview-title"]');
        return true;
      case 'overview-settings':
        break;
      case 'overview-search':
        view.filters = { ...view.draft };
        view.selection.clear();
        view.page = 1;
        break;
      case 'overview-reset':
        state.overview = null;
        break;
      case 'overview-sort':
        if (!['likes', 'comments'].includes(target.dataset.value)) return false;
        view.ascending = view.sort === target.dataset.value && !view.ascending;
        view.sort = target.dataset.value;
        view.page = 1;
        break;
      case 'overview-row':
        if (target.checked) view.selection.add(target.dataset.id);
        else view.selection.delete(target.dataset.id);
        break;
      case 'overview-page-select':
        for (const task of pageData(state, H).rows.filter(row => removable.has(H.status(row)))) {
          if (target.checked) view.selection.add(task.id);
          else view.selection.delete(task.id);
        }
        break;
      case 'overview-remove':
        view.confirming = !!view.selection.size;
        H.render('[data-moments-action="overview-keep"]');
        return true;
      case 'overview-row-remove':
        view.selection.clear();
        if (target.dataset.id) view.selection.add(target.dataset.id);
        view.confirming = view.selection.size > 0;
        H.render('[data-moments-action="overview-keep"]');
        return true;
      case 'overview-confirm-remove':
        if (!view.confirming || !view.selection.size) return true;
        const recall = state.tasks.some(task => view.selection.has(task.id) &&
          ['published', 'partial'].includes(H.status(task)));
        if (!H.updateTasks(tasks => {
          const selected = tasks.filter(row => view.selection.has(row.id));
          if (selected.length !== view.selection.size || selected.some(row => !removable.has(H.status(row)))) return null;
          return tasks.filter(row => !view.selection.has(row.id));
        })) return true;
        view.selection.clear();
        view.flash = recall ? '已删除任务，并已同步撤回对应微信朋友圈。' : '已删除任务记录。';
        if (flashTimer) clearTimeout(flashTimer);
        flashTimer = setTimeout(() => {
          if (state.overview !== view) return;
          view.flash = '';
          H.render();
        }, 3200);
        break;
      case 'overview-keep': break;
      case 'overview-prev': view.page--; break;
      case 'overview-next': view.page++; break;
      case 'overview-export':
        exportRows(filteredTasks(state, H), H);
        return true;
      default: return false;
    }
    view.confirming = false;
    H.render();
    return true;
  }

  function input(event, state) {
    const { name, value } = event.target;
    if (!name || !name.startsWith('overview-')) return false;
    const field = name.slice('overview-'.length);
    const draft = viewState(state).draft;
    if (!Object.hasOwn(draft, field)) return false;
    draft[field] = value;
    return true;
  }

  function drawerPage(task, state, H) {
    const rows = H.deliveries(task);
    return interactionDrawer(task, state, rows, rows.filter(row => row.status === 'published').length, H);
  }

  root.MomentsOverview = { listPage, detailPage, drawerPage, click, input };
})(window);
