(function (root) {
  'use strict';

  const formats = ['纯文本', '图文', '网页', '视频'];
  const mediaFormats = { 图片: '图文', 网页: '网页', 视频: '视频' };

  function format(draft) {
    return draft.contentType || mediaFormats[draft.media?.type] || '纯文本';
  }

  function postImages(draft) {
    return draft.images || (draft.media?.type === '图片' ? [draft.media] : []);
  }


  const maxAdvancedRows = 5;

  function newComment() {
    return { hours: 0, minutes: 1, text: '' };
  }

  function newReply() {
    return { keywords: [], text: '', keywordInput: '' };
  }

  function advancedDraft(draft) {
    if (!draft.advancedChanges) {
      const saved = draft.advanced || {};
      draft.advancedChanges = {
        like: { enabled: false, hours: 0, minutes: 1, ...saved.like },
        comments: { enabled: !!saved.comments?.enabled,
          rows: (saved.comments?.rows || [newComment()]).map(row => ({ ...row })) },
        replies: { enabled: !!saved.replies?.enabled,
          rows: (saved.replies?.rows || [newReply()]).map(row => ({ ...row, keywords: [...row.keywords], keywordInput: '' })) },
        expiry: { enabled: false, days: 6, ...saved.expiry }
      };
    }
    return draft.advancedChanges;
  }

  function keywords(row) {
    const pending = (row.keywordInput || '').trim();
    return [...new Set(pending ? [...row.keywords, pending] : row.keywords)];
  }

  function advancedFields(draft) {
    const { like, comments, replies, expiry } = advancedDraft(draft);
    return {
      like: { enabled: like.enabled, hours: Number(like.hours), minutes: Number(like.minutes) },
      comments: { enabled: comments.enabled, rows: comments.rows.map(row => ({
        hours: Number(row.hours), minutes: Number(row.minutes), text: row.text.trim()
      })) },
      replies: { enabled: replies.enabled, rows: replies.rows.map(row => ({ keywords: keywords(row), text: row.text.trim() })) },
      expiry: { enabled: expiry.enabled, days: Number(expiry.days) }
    };
  }

  function validDelay(row) {
    const hours = Number(row.hours), minutes = Number(row.minutes);
    return String(row.hours).trim() !== '' && String(row.minutes).trim() !== '' &&
      Number.isSafeInteger(hours) && hours >= 0 && Number.isInteger(minutes) &&
      minutes >= 0 && minutes < 60 && (hours > 0 || minutes > 0);
  }

  function validateAdvanced(draft) {
    const { like, comments, replies, expiry } = advancedDraft(draft);
    if (like.enabled && !validDelay(like)) return '请填写有效的延时点赞时间，最短为 1 分钟。';
    if (comments.enabled && !comments.rows.length) return '请添加延时评论。';
    if (comments.enabled && comments.rows.length > maxAdvancedRows) return '延时评论最多添加 ' + maxAdvancedRows + ' 条。';
    if (comments.enabled && comments.rows.some(row => !validDelay(row) || !row.text.trim())) return '请填写每条延时评论的时间和内容。';
    if (replies.enabled && !replies.rows.length) return '请添加自动回复规则。';
    if (replies.enabled && replies.rows.length > maxAdvancedRows) return '自动回复规则最多添加 ' + maxAdvancedRows + ' 条。';
    if (replies.enabled && replies.rows.some(row => !keywords(row).length || !row.text.trim())) return '请填写每条自动回复的关键词和回复内容。';
    if (expiry.enabled && (!Number.isSafeInteger(Number(expiry.days)) || Number(expiry.days) < 1)) return '失效时间至少为 1 天，请填写整数。';
    return '';
  }

  function fields(draft, state) {
    return { ...root.MomentsAudience.fields(draft, state), contentType: format(draft), advanced: advancedFields(draft) };
  }

  function validate(draft, state) {
    if (!draft.title.trim()) return '请输入任务名称。';
    const scopeError = root.MomentsAudience.validate(draft, state);
    if (scopeError) return scopeError;
    if (format(draft) === '纯文本' && !draft.text.trim()) return '请输入朋友圈正文或引用文本素材。';
    if (format(draft) === '网页' && (draft.media?.type !== '网页' || !/^https?:\/\//i.test(draft.media.url))) return '请输入有效的网页链接（http 或 https）。';
    if (format(draft) === '图文' && !postImages(draft).length) return '请上传图片或引用图片素材。';
    if (format(draft) === '图文' && postImages(draft).length > 9) return '每条朋友圈最多可添加 9 张图片。';
    if (format(draft) === '视频' && draft.media?.type !== '视频') return '请上传视频或引用视频素材。';
    return validateAdvanced(draft);
  }

  function field(title, contents, required) {
    return '<div class="mom-ed-field"><div class="mom-ed-label">' + title +
      (required ? ' <b aria-hidden="true">*</b>' : '') + '</div><div class="mom-ed-value">' + contents + '</div></div>';
  }

  function card(title, contents) {
    return '<section class="ops-card mom-ed-section"><h2>' + title + '</h2>' + contents + '</section>';
  }


  function radios(items, selected, name, h) {
    return '<div class="moments-radio">' + items.map(([value, label]) => '<label><input type="radio" name="' + name +
      '" value="' + h.escape(value) + '"' + (value === selected ? ' checked' : '') + '>' + h.escape(label) + '</label>').join('') + '</div>';
  }


  function basicSection(draft, state, h) {
    return card('基础设置',
      field('<label for="moment-title">任务名称</label>', '<input id="moment-title" name="title" maxlength="60" required value="' +
        h.escape(draft.title) + '" placeholder="输入任务名称">', true) +
      field('发送范围', root.MomentsAudience.html(draft, state, h, radios), true));
  }

  function attachmentEditor(draft, type, h) {
    if (type === '纯文本') return '';
    if (type === '网页') {
      const cover = draft.linkCover || (draft.media?.cover ? { dataUrl: draft.media.cover, name: draft.media.coverName } : null);
      const coverHtml = cover?.dataUrl
        ? '<div class="mom-ed-cover-preview"><img src="' + h.escape(cover.dataUrl) + '" alt="' + h.escape(cover.name || '网页封面') +
          '"><button type="button" data-moments-action="remove-cover" aria-label="移除网页封面">×</button></div>'
        : '<label class="mom-ed-file mom-ed-cover-add"><span aria-hidden="true">＋</span><input type="file" name="linkCover" ' +
          'accept="image/jpeg,image/png,.jpg,.jpeg,.png" aria-label="上传网页封面"></label>';
      return '<div class="mom-ed-web">' +
        '<label><span>链接地址</span><input type="url" name="postUrl" placeholder="请输入链接地址" value="' +
        h.escape(draft.linkUrl ?? draft.media?.url ?? '') + '"></label>' +
        '<label><span>网页标题</span><input name="linkTitle" maxlength="120" placeholder="请输入标题" value="' +
        h.escape(draft.linkTitle ?? draft.media?.name ?? '') + '"></label>' +
        '<label><span>网页描述</span><textarea name="linkDescription" rows="3" maxlength="200" placeholder="请输入网页描述">' +
        h.escape(draft.linkDescription ?? draft.media?.description ?? '') + '</textarea></label>' +
        '<div class="mom-ed-cover"><span>网页封面</span>' + coverHtml +
        '<p class="mom-ed-upload-hint">支持扩展名 jpg、jpeg、png 图片，大小不能超过 2MB</p>' +
        '<p class="mom-ed-upload-error" data-cover-error role="alert" hidden></p></div></div>';
    }
    if (type === '图文') {
      const images = postImages(draft);
      const thumbnails = images.map((image, index) => '<div class="mom-ed-thumbnail">' + h.mediaPreview(image) +
        '<button type="button" class="mom-ed-remove-image" data-moments-action="remove-image" data-index="' + index +
        '" aria-label="移除图片 ' + h.escape(image.name || String(index + 1)) + '">×</button></div>').join('');
      const add = images.length >= 9 ? '' : '<label class="mom-ed-file mom-ed-add-image" title="添加图片">' +
        '<span aria-hidden="true">＋</span><input type="file" name="postFile" accept="image/jpeg,.jpg,.jpeg" multiple ' +
        'aria-label="添加图片" aria-describedby="moments-image-guidance"></label>';
      return '<div class="mom-ed-photos">' + thumbnails + add + '</div><p id="moments-image-guidance" class="mom-ed-upload-hint">' +
        '建议图片宽高比为 4:3。支持 JPG 格式，每张不超过 5 MB，最多可批量上传 9 张。</p>' +
        '<p class="mom-ed-upload-error" data-upload-error role="alert" hidden></p>';
    }
    const hasFile = draft.media?.type === '视频';
    return '<div class="mom-ed-attachment"><label class="mom-ed-file">' +
      '<span aria-hidden="true">＋</span> ' + (hasFile ? '更换视频' : '上传视频') +
      '<input type="file" name="postFile" accept="video/*" aria-label="' + (hasFile ? '更换视频' : '上传视频') +
      '"></label>' + (hasFile ? '<span>' + h.escape(draft.media.name) + '</span>' + h.button('移除', 'remove-media', 'text') : '') +
      '</div><p class="mom-ed-upload-error" data-upload-error role="alert" hidden></p>';
  }

  function contentSection(draft, h) {
    const type = format(draft);
    const buttons = formats.map(label => '<button type="button" data-moments-action="post-format" data-value="' + label +
      '" aria-pressed="' + (label === type) + '">' + label + '</button>').join('');
    const composer = '<div class="mom-ed-composer"><div class="mom-ed-content-bar"><nav aria-label="内容类型">' +
      buttons + '</nav>' + h.button('引用素材', 'materials', 'text', 'aria-haspopup="dialog"') + '</div>' +
      '<div class="mom-ed-content-body"><div class="moment-emoji-field"><textarea id="moments-post" name="text" aria-label="朋友圈正文" rows="4" maxlength="2000" placeholder="请输入正文内容"' +
      (type === '纯文本' ? ' required' : '') + '>' +
      h.escape(draft.text) + '</textarea>' +
      (root.MomentsEmoji ? root.MomentsEmoji.picker('moments-post') : '') + '</div>' +
      attachmentEditor(draft, type, h) + '</div></div>' +
      '<p class="mom-ed-content-notice"><span aria-hidden="true">ⓘ</span> 请勿使用涉黄、暴力等敏感词</p>' +
      (draft.sources?.length ? '<p class="mom-ed-source">已引用 · ' + h.escape(draft.sources.map(item => item.name).join('、')) + '</p>' : '');
    return card('朋友圈内容', field('<label for="moments-post">发送内容</label>', composer, true));
  }

  function advancedSection(draft, h) {
    const settings = advancedDraft(draft);
    const toggle = (key, title, inputs) => {
      const enabled = settings[key].enabled;
      return '<div class="mom-ed-rule"><label class="mom-ed-rule-label"><span>' + title +
        '</span><input class="mom-ed-switch" type="checkbox" role="switch" name="advancedToggle" data-group="' + key +
        '" aria-expanded="' + enabled + '"' + (enabled ? ' checked' : '') + '></label>' +
        (enabled ? '<div class="mom-ed-rule-inputs">' + inputs() + '</div>' : '') + '</div>';
    };
    function number(group, index, key, value, title) {
      const min = key === 'days' ? 1 : 0;
      return '<input type="number" name="advancedValue" aria-label="' + title + '" data-group="' + group +
        '" data-row="' + index + '" data-key="' + key + '" min="' + min + '"' +
        (key === 'minutes' ? ' max="59"' : '') + ' step="1" value="' + h.escape(value) + '">';
    }
    function delay(group, row, index) {
      return '<div class="mom-ed-delay"><span>发表后</span>' + number(group, index, 'hours', row.hours, '延时小时') +
        '<span>小时</span>' + number(group, index, 'minutes', row.minutes, '延时分钟') + '<span>分钟</span></div>';
    }
    function removeRow(group, index, label) {
      return h.button('删除', 'remove-rule', 'text', 'data-group="' + group +
        '" data-row="' + index + '" aria-label="删除' + label + '"');
    }
    function body(group, row, index, title) {
      const id = 'moment-' + group + '-text-' + index;
      const textarea = '<textarea id="' + id + '" name="advancedValue" data-group="' + group +
        '" data-row="' + index + '" data-key="text" rows="2" placeholder="请输入内容">' + h.escape(row.text) + '</textarea>';
      const contents = root.MomentsEmoji
        ? '<div class="moment-emoji-field">' + textarea + root.MomentsEmoji.picker(id) + '</div>'
        : textarea;
      return '<label class="mom-ed-rule-body"><span>' + title + '</span>' + contents + '</label>';
    }
    function replyRow(row, index) {
      const tags = row.keywords.map((word, i) => '<button type="button" class="mom-ed-keyword" data-moments-action="remove-keyword" data-row="' +
        index + '" data-index="' + i + '" aria-label="' + h.escape('移除关键词 ' + word) + '">' + h.escape(word) + '<span aria-hidden="true"> ×</span></button>').join('');
      return '<div class="mom-ed-rule-row"><div class="mom-ed-rule-top"><label for="moment-keyword-' + index + '">客户触发条件</label>' +
        removeRow('replies', index, '回复规则') + '</div><div class="mom-ed-keyword-entry"><input id="moment-keyword-' + index +
        '" name="advancedValue" data-group="replies" data-row="' + index + '" data-key="keywordInput" value="' + h.escape(row.keywordInput) +
        '" placeholder="输入关键词，按回车添加">' + h.button('确认', 'add-keyword', 'text', 'data-row="' + index + '"') + '</div>' +
        (tags ? '<div class="mom-ed-keywords">' + tags + '</div>' : '') + body('replies', row, index, '自动回复内容') + '</div>';
    }
    return card('高级设置',
      toggle('like', '延时点赞', () => delay('like', settings.like, 0)) +
      toggle('comments', '延时评论', () => settings.comments.rows.map((row, index) =>
        '<div class="mom-ed-rule-row"><div class="mom-ed-rule-top">' + delay('comments', row, index) +
        removeRow('comments', index, '延时评论') + '</div>' + body('comments', row, index, '发送评论') + '</div>').join('') +
        (settings.comments.rows.length < maxAdvancedRows
          ? h.button('＋ 新增延时评论内容', 'add-rule', '', 'data-group="comments"')
          : '<p class="mom-ed-rule-limit">最多添加 ' + maxAdvancedRows + ' 条延时评论</p>')) +
      toggle('replies', '自动回复', () => settings.replies.rows.map(replyRow).join('') +
        (settings.replies.rows.length < maxAdvancedRows
          ? h.button('＋ 新增自动回复规则', 'add-rule', '', 'data-group="replies"')
          : '<p class="mom-ed-rule-limit">最多添加 ' + maxAdvancedRows + ' 条自动回复规则</p>')) +
      toggle('expiry', '失效时间', () => '<div class="mom-ed-delay"><span>任务开始</span>' + number('expiry', 0, 'days', settings.expiry.days, '失效天数') +
        '<span>天后，高级设置失效</span></div>'));
  }

  function deliverySection(draft, h) {
    return card('发送设置',
      field('下发方式', radios([['now', '立即下发'], ['scheduled', '定时下发']], draft.when, 'when', h)) +
      (draft.when === 'scheduled' ? field('<label for="moment-schedule">下发时间</label>',
        '<input type="datetime-local" name="scheduledAt" id="moment-schedule" aria-label="下发时间（北京时间）" required min="' +
        h.inputTime(Date.now()) + '" value="' + h.escape(draft.scheduledAt) + '"><span class="mom-ed-timezone">北京时间</span>', true) : ''));
  }

  function preview(draft, state, h, time = '刚刚') {
    const publisher = state.doctors.find(doctor => doctor.id === draft.doctor)?.name || draft.doctorName || '发布医生';
    return '<aside class="mom-ed-phone" aria-label="朋友圈手机预览"><div class="mom-ed-phone-status" aria-hidden="true">' +
      '<span>9:41</span><i class="mom-ed-phone-signal"></i></div><header><i aria-hidden="true">‹</i><strong>详情</strong><i aria-hidden="true">···</i></header>' +
      '<div class="mom-ed-phone-screen"><article><span class="mom-ed-avatar" aria-hidden="true">' +
      h.escape(draft.doctor ? publisher.slice(0, 1) : '医') + '</span><div><strong class="mom-ed-publisher">' + h.escape(publisher) + '</strong>' +
      '<div data-moments-preview>' + h.content(draft) + '</div>' + (time ? '<time>' + h.escape(time) + '</time>' : '') +
      '</div></article></div><div class="mom-ed-phone-bottom" aria-hidden="true"></div></aside>';
  }

  function formPage(state, h) {
    const draft = state.draft;
    return '<div class="moments-heading moments-back-heading">' + h.button('‹ 返回', 'list', 'text') +
      '<h1>' + (draft.id ? '编辑任务' : '新建朋友圈任务') + '</h1></div><form data-moments-form novalidate>' +
      '<div class="mom-ed-layout"><div class="mom-ed-sections">' + basicSection(draft, state, h) +
      contentSection(draft, h) + advancedSection(draft, h) + deliverySection(draft, h) +
      '<p class="moments-error" data-moments-error role="alert" hidden></p><footer class="mom-ed-footer">' +
      '<button class="ops-button ops-button-primary" type="submit">' + (draft.id ? '保存任务' : '创建任务') +
      '</button>' + h.button('取消', 'form-cancel') + '</footer></div>' + preview(draft, state, h) +
      '</div></form>' + (state.picker ? h.materialPicker() : '');
  }

  function dropAttachment(draft) {
    if (draft.media?.id) draft.sources = (draft.sources || []).filter(source => source.id !== draft.media.id);
    draft.media = null;
  }

  function changeAttachmentFormat(draft, type) {
    const previous = format(draft);
    if (!formats.includes(type) || previous === type) return;
    const images = previous === '图文' ? postImages(draft) : [];
    const refs = new Set((previous === '图文' ? images : [draft.media]).map(media => media?.id).filter(Boolean));
    const sources = draft.sources || [];
    draft.attachmentsByFormat ||= {};
    draft.attachmentsByFormat[previous] = { media: draft.media, images, sources: sources.filter(item => refs.has(item.id)) };
    const saved = draft.attachmentsByFormat[type];
    draft.media = saved?.media || null;
    draft.images = type === '图文' ? saved?.images || [] : [];
    draft.sources = sources.filter(item => !refs.has(item.id)).concat(saved?.sources || []);
    draft.contentType = type;
  }

  function click(action, target, state, h) {
    if (root.MomentsAudience.click(action, target, state, h)) return true;
    if (['add-rule', 'remove-rule', 'add-keyword', 'remove-keyword'].includes(action)) {
      const settings = advancedDraft(state.draft);
      const index = Number(target.dataset.row);
      if (action === 'add-rule' || action === 'remove-rule') {
        const group = target.dataset.group;
        const rows = settings[group].rows;
        if (action === 'add-rule') {
          if (rows.length >= maxAdvancedRows) return true;
          rows.push(group === 'comments' ? newComment() : newReply());
          h.render('[name="advancedValue"][data-group="' + group + '"][data-row="' + (rows.length - 1) + '"]');
        } else {
          rows.splice(index, 1);
          h.render('[data-moments-action="add-rule"][data-group="' + group + '"]');
        }
      } else {
        const row = settings.replies.rows[index];
        if (action === 'add-keyword') {
          row.keywords = keywords(row);
          row.keywordInput = '';
        } else {
          row.keywords.splice(Number(target.dataset.index), 1);
        }
        h.render('#moment-keyword-' + index);
      }
      return true;
    }
    const draft = state.draft;
    if (action === 'post-format') {
      const type = target.dataset.value;
      changeAttachmentFormat(draft, type);
      h.render('[data-moments-action="post-format"][data-value="' + type + '"]');
      return true;
    }
    if (action === 'remove-cover' && format(draft) === '网页') {
      draft.linkCover = null;
      setLink(draft, h);
      updatePreview(state, h);
      h.render();
      return true;
    }
    if (action === 'remove-image' && format(draft) === '图文') {
      const index = Number(target.dataset.index);
      const images = postImages(draft);
      if (!Number.isInteger(index) || !images[index]) return true;
      const removed = images[index];
      draft.images = images.filter((_, i) => i !== index);
      draft.media = draft.images[0] || null;
      if (removed.id && !draft.images.some(image => image.id === removed.id)) {
        draft.sources = (draft.sources || []).filter(source => source.id !== removed.id);
      }
      h.render('[name="postFile"]');
      return true;
    }
    return false;
  }

  function addFiles(input, draft, state, h) {
    const files = Array.from(input.files || []);
    if (!files.length) return;
    const imageMode = format(draft) === '图文';
    const images = imageMode ? postImages(draft) : [];
    let error = '';
    if (imageMode && images.length + files.length > 9) error = '每条朋友圈最多可添加 9 张图片。';
    else if (imageMode && files.some(file => file.type ? file.type !== 'image/jpeg' : !/\.jpe?g$/i.test(file.name))) {
      error = '请选择 JPG 格式的图片。';
    } else if (imageMode && files.some(file => file.size > 5 * 1024 * 1024)) {
      error = '每张图片不能超过 5 MB。';
    } else if (!imageMode && !files[0].type.startsWith('video/')) error = '请选择视频文件。';
    if (error) {
      input.value = '';
      const node = state.host.querySelector('[data-upload-error]');
      if (node) { node.textContent = error; node.hidden = false; }
      return;
    }
    const media = files.map(file => {
      const url = URL.createObjectURL(file);
      h.sessionMedia.add(url);
      return { url, name: file.name, type: imageMode ? '图片' : '视频' };
    });
    if (imageMode) {
      draft.images = images.concat(media);
      draft.media = draft.images[0];
    } else {
      dropAttachment(draft);
      draft.media = media[0];
    }
    h.render('[name="postFile"]');
  }

  function updatePreview(state, h) {
    const preview = state.host.querySelector('[data-moments-preview]');
    const draft = state.draft;
    if (!preview) return;
    const body = preview.querySelector('.moments-post-text');
    if (body && format(draft) !== '网页') {
      body.textContent = draft.text;
      return;
    }
    preview.innerHTML = h.content(draft);
    h.restoreMedia(preview, draft);
  }

  function setLink(draft, h) {
    const value = (draft.linkUrl ?? draft.media?.url ?? '').trim();
    const title = (draft.linkTitle ?? (draft.media?.id ? draft.media.name : '') ?? '').trim();
    const description = (draft.linkDescription ?? draft.media?.description ?? '').trim();
    const cover = draft.linkCover || (draft.media?.cover ? { dataUrl: draft.media.cover, name: draft.media.coverName } : null);
    const url = /^https?:\/\//i.test(value) && h.safeUrl(value);
    if (url && draft.media?.url === url) {
      draft.media = { ...draft.media, name: title || new URL(url).hostname, description,
        cover: cover?.dataUrl || '', coverName: cover?.name || '' };
    } else {
      dropAttachment(draft);
      if (url) draft.media = { type: '网页', url, name: title || new URL(url).hostname, description,
        cover: cover?.dataUrl || '', coverName: cover?.name || '' };
    }
  }

  function uploadCover(input, draft, state, h) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const node = state.host.querySelector('[data-cover-error]');
    const fail = message => {
      if (node) { node.textContent = message; node.hidden = false; }
    };
    if (!/\.(jpe?g|png)$/i.test(file.name) || !/(image\/(jpeg|png))/.test(file.type)) {
      return fail('请上传 jpg、jpeg 或 png 格式的图片。');
    }
    if (file.size > 2 * 1024 * 1024) return fail('网页封面不能超过 2MB。');
    const reader = new FileReader();
    reader.onload = () => {
      draft.linkCover = { dataUrl: String(reader.result), name: file.name };
      setLink(draft, h);
      h.render();
    };
    reader.readAsDataURL(file);
  }


  function input(event, state, h) {
    const input = event.target;
    const draft = state.draft;
    if (!draft) return false;
    if (root.MomentsAudience.input(event, state, h)) return true;
    const name = input.name;
    if (name === 'advancedToggle' || name === 'advancedValue') {
      const group = input.dataset.group;
      const setting = advancedDraft(draft)[group];
      if (name === 'advancedToggle') {
        if (event.type === 'change') {
          setting.enabled = input.checked;
          h.render('[name="advancedToggle"][data-group="' + group + '"]');
        }
      } else {
        const row = setting.rows ? setting.rows[Number(input.dataset.row)] : setting;
        row[input.dataset.key] = input.value;
      }
      return true;
    }
    if (['when', 'postFile'].includes(name) && event.type !== 'change') return true;
    switch (name) {
      case 'when':
        draft.when = input.value;
        break;
      case 'title':
      case 'scheduledAt':
        draft[name] = input.value;
        return true;
      case 'text':
        draft.text = input.value;
        updatePreview(state, h);
        return true;
      case 'linkTitle':
      case 'postUrl':
      case 'linkDescription':
        draft[name === 'postUrl' ? 'linkUrl' : name === 'linkTitle' ? 'linkTitle' : 'linkDescription'] = input.value;
        setLink(draft, h);
        updatePreview(state, h);
        return true;
      case 'linkCover':
        uploadCover(input, draft, state, h);
        return true;
      case 'postFile':
        addFiles(input, draft, state, h);
        return true;
      default: return false;
    }
    h.render();
    Array.from(state.host.querySelectorAll('[name="' + name + '"]'))
      .find(option => option.value === input.value)?.focus({ preventScroll: true });
    return true;
  }

  function keydown(event, state, h) {
    if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229 || event.target.dataset.key !== 'keywordInput') return;
    event.preventDefault();
    click('add-keyword', event.target, state, h);
  }

  root.MomentsEditor = { formPage, click, input, fields, validate, keydown, postImages, preview, setFormat: changeAttachmentFormat };
})(window);
