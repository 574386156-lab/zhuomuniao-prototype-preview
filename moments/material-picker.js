(function (root) {
  'use strict';

  const pageSize = 10;
  const scopeOrder = ['平台素材', '租户素材', '个人素材'];
  const contentTypes = { '纯文本': '文本', '图文': '图片' };
  const types = ['全部', '文本', '图片', '网页', '视频'];

  function open(state, h) {
    const items = h.materialOptions();
    const publishedScopes = [...new Set(state.listMaterials().map(item => item.scope).filter(Boolean))];
    const scopes = [...scopeOrder.filter(scope => publishedScopes.includes(scope)),
      ...publishedScopes.filter(scope => !scopeOrder.includes(scope))];
    const format = state.draft.contentType || state.draft.media?.type || '文本';
    const preferred = contentTypes[format] || format;
    const type = types.includes(preferred) ? preferred : '全部';
    const scope = scopes.find(value => items.some(item => item.scope === value)) || scopes[0] || '';
    state.picker = { items, scopes, scope, type, group: '', titleQuery: '', page: 1, selected: '' };
    h.render('[name="pickerTitleQuery"]');
  }

  function match(value, query) {
    return String(value || '').toLowerCase().includes(query.trim().toLowerCase());
  }

  function choice(action, value, label, active, escape) {
    return '<button type="button" class="mom-library-choice" data-moments-action="picker-' + action + '" data-value="' +
      escape(value) + '" aria-pressed="' + active + '">' + escape(label) + '</button>';
  }

  function groups(picker, escape) {
    const names = [...new Set(picker.items.filter(item => item.scope === picker.scope)
      .map(item => item.group).filter(Boolean))];
    return choice('group', '', '全部分组', !picker.group, escape) +
      names.map(name => choice('group', name, name, picker.group === name, escape)).join('');
  }

  function typeCount(picker, type) {
    return picker.items.filter(item => item.scope === picker.scope && (!picker.group || item.group === picker.group) &&
      (type === '全部' || item.type === type)).length;
  }

  function results(picker, h) {
    const list = picker.items.filter(item => item.scope === picker.scope &&
      (picker.type === '全部' || item.type === picker.type) &&
      (!picker.group || item.group === picker.group) && match(item.name, picker.titleQuery));
    const pages = Math.max(1, Math.ceil(list.length / pageSize));
    const page = Math.min(picker.page, pages);
    const rows = list.slice((page - 1) * pageSize, page * pageSize).map(item => {
      const id = String(item.id);
      const selected = picker.selected === id;
      const summary = item.summary || (item.type === '文本' ? item.content : item.webTitle) || '—';
      return '<tr data-moments-action="picker-select" data-id="' + h.escape(id) + '" class="' + (selected ? 'is-selected' : '') + '">' +
        '<td><input type="radio" name="pickerSelection" value="' + h.escape(id) + '" aria-label="' + h.escape(item.name) + '"' +
        (selected ? ' checked' : '') + '></td><td>' + h.escape(item.name) + '</td><td><span class="mom-library-excerpt" title="' +
        h.escape(summary) + '">' + h.escape(summary) + '</span></td><td><span class="mom-library-kind">' + h.escape(item.type) + '</span></td></tr>';
    }).join('');
    return '<div class="mom-library-scroll"><table aria-label="可引用素材"><colgroup><col class="mom-check-col"><col class="mom-title-col"><col><col class="mom-kind-col"></colgroup>' +
      '<thead><tr><th scope="col" aria-label="选择"></th><th scope="col">素材标题</th><th scope="col">素材摘要</th><th scope="col">类型</th></tr></thead>' +
      '<tbody>' + (rows || '<tr><td colspan="4" class="mom-library-empty">没有符合条件的素材</td></tr>') + '</tbody></table></div>' +
      '<div class="mom-library-pages"><span>共 ' + list.length + ' 条</span>' + (pages > 1 ?
        h.button('上一页', 'picker-prev', '', page === 1 ? 'disabled' : '') + '<span>' + page + ' / ' + pages + '</span>' +
        h.button('下一页', 'picker-next', '', page >= pages ? 'disabled' : '') : '') + '</div>';
  }

  function html(state, h) {
    const picker = state.picker;
    if (!picker) return '';
    return '<div class="mom-library-overlay"><section class="mom-library-dialog" role="dialog" aria-modal="true" aria-labelledby="mom-library-title" data-moments-picker>' +
      '<div class="mom-library-heading"><h2 id="mom-library-title">选择素材</h2>' + h.button('×', 'picker-cancel', 'text', 'aria-label="关闭素材选择"') + '</div>' +
      '<div class="mom-library-layout"><aside class="mom-library-side"><nav aria-label="素材范围" class="mom-library-tabs">' +
      picker.scopes.map(scope => choice('scope', scope, scope, scope === picker.scope, h.escape)).join('') + '</nav>' +
      '<div class="mom-library-groups" data-picker-groups>' + groups(picker, h.escape) + '</div></aside>' +
      '<div class="mom-library-main"><div class="mom-library-tools"><div class="mom-library-tabs mom-library-types" aria-label="素材类型">' +
      types.map(type => '<button type="button" class="mom-library-choice" data-moments-action="picker-type" data-value="' +
        h.escape(type) + '" aria-pressed="' + (type === picker.type) + '">' + h.escape(type) +
        '<span class="mom-library-count">' + typeCount(picker, type) + '</span></button>').join('') + '</div></div>' +
      '<div class="mom-library-search"><input type="search" name="pickerTitleQuery" placeholder="搜索素材标题" aria-label="搜索素材标题" value="' +
      h.escape(picker.titleQuery) + '"></div>' +
      '<div class="mom-library-results" data-picker-results>' + results(picker, h) + '</div></div></div>' +
      '<footer class="mom-library-footer"><span data-picker-count aria-live="polite">已选 ' + (picker.selected ? 1 : 0) + ' 个素材</span>' +
      '<span class="mom-library-error" data-picker-error role="alert"></span>' + h.button('取消', 'picker-cancel') +
      h.button('确定', 'picker-confirm', 'ops-button-primary', picker.selected ? '' : 'disabled') + '</footer></section></div>';
  }

  function refresh(state, h) {
    const picker = state.picker;
    const dialog = state.host.querySelector('[data-moments-picker]');
    if (!dialog) return;
    dialog.querySelector('[data-picker-groups]').innerHTML = groups(picker, h.escape);
    dialog.querySelector('[data-picker-results]').innerHTML = results(picker, h);
    dialog.querySelector('[data-picker-error]').textContent = '';
  }

  function setSelected(state, selection) {
    const picker = state.picker;
    const dialog = state.host.querySelector('[data-moments-picker]');
    picker.selected = selection;
    dialog.querySelector('[data-picker-count]').textContent = '已选 ' + (selection ? 1 : 0) + ' 个素材';
    dialog.querySelector('[data-moments-action="picker-confirm"]').disabled = !selection;
    dialog.querySelector('[data-picker-error]').textContent = '';
    dialog.querySelectorAll('[data-moments-action="picker-select"]').forEach(row => {
      const selected = row.dataset.id === selection;
      row.classList.toggle('is-selected', selected);
      row.querySelector('input').checked = selected;
    });
  }

  function close(state, h) {
    state.picker = false;
    h.render('[data-moments-action="materials"]');
  }

  function click(action, target, state, h) {
    const p = state.picker;
    if (!p || !action.startsWith('picker-')) return false;
    const { value, id } = target.dataset;
    switch (action) {
      case 'picker-cancel': close(state, h); return true;
      case 'picker-select': setSelected(state, id); return true;
      case 'picker-confirm': {
        if (p.selected) {
          h.chooseMaterial(p.items.find(item => String(item.id) === p.selected)?.id);
          if (state.picker) {
            const error = state.host.querySelector('[data-moments-error]');
            state.host.querySelector('[data-picker-error]').textContent = error?.textContent || '素材已更新，请重新选择。';
          }
        }
        return true;
      }
      case 'picker-prev': case 'picker-next': {
        p.page = Math.max(1, p.page + (action === 'picker-next' ? 1 : -1));
        refresh(state, h);
        const pageButton = state.host.querySelector('[data-moments-action="' + action + '"]:not(:disabled)') ||
          state.host.querySelector('.mom-library-pages button:not(:disabled)');
        pageButton?.focus();
        return true;
      }
      case 'picker-group': p.group = value; break;
      case 'picker-scope': p.scope = value; p.group = ''; break;
      case 'picker-type': p.type = value; break;
      default: return false;
    }
    p.page = 1;
    p.selected = '';
    h.render('[data-moments-action="' + action + '"][aria-pressed="true"]');
    return true;
  }

  function input(event, state, h) {
    if (!state.picker) return false;
    if (event.target.name === 'pickerSelection') { setSelected(state, event.target.value); return true; }
    if (event.target.name !== 'pickerTitleQuery') return false;
    state.picker.titleQuery = event.target.value;
    state.picker.page = 1;
    setSelected(state, '');
    refresh(state, h);
    return true;
  }

  function keydown(event, state, h) {
    if (!state.picker || event.isComposing) return false;
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation(); close(state, h); return true;
    }
    if (event.key !== 'Tab') return false;
    const dialog = state.host.querySelector('[data-moments-picker]');
    const targets = [...dialog.querySelectorAll('input,button:not([disabled])')];
    const first = targets[0], last = targets[targets.length - 1];
    if (event.shiftKey && event.target === first || !event.shiftKey && event.target === last) {
      event.preventDefault(); (event.shiftKey ? last : first).focus();
    }
    return true;
  }

  root.MomentsMaterialPicker = { open, html, click, input, keydown };
})(window);
