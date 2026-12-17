(() => {
  'use strict';

  const context = new URLSearchParams(location.search);
  const pid = context.get('pid')?.trim() || 'patient-demo-1';
  const demo = pid === 'patient-demo-1';
  const scene = context.get('scene') || (demo ? 'single-service' : 'unlogged');
  const serviceCatalog = [
    {id: 'weight', name: '糖脂减重', doctor: '张医生', doctorId: 'doctor-zhang', sceneCode: 'scene-weight', botId: 'bot-weight', joinedAt: '2026-11-12', profileDate: '2026-11-20'},
    {id: 'lung', name: '肺癌随访', doctor: '李医生', doctorId: 'doctor-li', sceneCode: 'scene-lung', botId: 'bot-lung', joinedAt: '2026-11-20', profileDate: '2026-11-22'},
    {id: 'general', name: '慢病管理', doctor: '张医生', doctorId: 'doctor-zhang', sceneCode: 'scene-general', botId: 'bot-general', joinedAt: '2026-11-25', profileDate: '2026-11-25'},
  ];
  const seed = demo && scene === 'multi-service' ? serviceCatalog : demo && scene === 'single-service' ? serviceCatalog.slice(0, 1) : [];
  const mallCatalog = [
    {id: 'YZ-884210', name: '糖脂减重管理服务包', price: 1680, status: 'onsale', group: '慢病管理', scene: '糖脂减重体验', project: '糖脂减重项目', sales: 128, desc: '含 12 周体重与血糖管理计划、专属健康顾问随访和阶段评估报告。'},
    {id: 'YZ-699301', name: '糖尿病年度随访卡', price: 699, status: 'onsale', group: '慢病管理', scene: '糖尿病首诊随访', project: '糖尿病管理项目', sales: 76, desc: '一年内 4 次随访提醒、血糖记录解读和年度健康报告。'},
    {id: 'YZ-FA-1280', name: '肺癌术后康复随访包', price: 1280, status: 'onsale', group: '肿瘤随访', scene: '肺癌术后随访', project: '肺癌患者关爱项目', sales: 42, desc: '术后 6 个月康复随访、症状记录和复诊提醒。'},
    {id: 'YZ-ESCORT-DEMO', name: '陪诊服务体验卡', price: 199, status: 'warehouse', group: '陪诊服务', scene: '', project: '', sales: 0, desc: '陪诊服务体验一次，含挂号协助与院内陪同。'},
    {id: 'YZ-NUT-399', name: '营养评估套餐', price: 399, status: 'soldout', group: '营养管理', scene: '示范项目随访', project: '示范患者管理项目', sales: 96, desc: '营养师一对一评估，输出个性化饮食建议。'},
    {id: 'YZ-CONSULT-59', name: '医生图文咨询（单次）', price: 59, status: 'onsale', group: '在线咨询', scene: '慢病复诊提醒', project: '慢病复诊项目', sales: 318, desc: '与专属医生进行一次图文咨询，48 小时内回复。'},
    {id: 'YZ-WEB-001', name: '健康宣教资料包', price: 1, status: 'warehouse', group: '健康宣教', scene: '', project: '', sales: 0, desc: '常见慢病饮食、运动与用药宣教资料合集。'}
  ];
  const mallSeedOrders = [
    {id: 'E202612080009', oid: 'M1002', productId: 'YZ-699301', paidAt: '2026-12-08 09:46:18', paid: 699, refund: 199, status: '部分退款', scene: '糖尿病首诊随访', project: '糖尿病管理项目', afterSales: [{id: 'AS1002-02', status: '待商家处理', updatedAt: '2026-12-09 09:32:00'}, {id: 'AS1002-01', status: '退款成功', updatedAt: '2026-12-09 09:16:00'}]},
    {id: 'E202612060033', oid: 'M1006', productId: 'YZ-CONSULT-59', paidAt: '2026-12-06 11:02:16', paid: 59, refund: 0, status: '待使用', scene: '慢病复诊提醒', project: '慢病复诊项目', afterSales: []}
  ];
  const store = 'zmn.patient-miniapp.v2:' + encodeURIComponent(pid) + ':' + scene;
  const mallKey = 'zmn.patient-miniapp.mall:' + encodeURIComponent(pid);
  const archiveKey = 'zmn.patient-miniapp.records:' + encodeURIComponent(pid);
  const root = document.querySelector('#miniapp');
  const screen = document.querySelector('#mini-screen');
  const bar = document.querySelector('#mini-bar');
  const tabs = document.querySelector('#mini-tabs');
  const dialog = document.querySelector('#mini-dialog');
  const notice = document.querySelector('#mini-toast');
  const tabNames = {home: '首页', mall: '商城', records: '病历', followup: '随访', mine: '我的'};
  const titles = {...tabNames, profiles: '健康档案', profile: '健康档案', medications: '我的用药', settings: '设置', privacy: '隐私说明',
    'record-list': '病历', 'record-detail': '病历详情', 'record-upload': '上传病历', 'followup-service': '随访',
    'followup-task': '随访任务', 'followup-report': '随访报告', 'enrollment': '加入服务', 'enrolled': '建档成功', 'doctor': '专属医生',
    'health-energy': '饮食与运动', 'health-metric': '健康指标', 'health-record': '记录指标', 'health-meal': '餐食记录',
    'health-calendar': '打卡日历', 'health-report': '检验报告', 'mall-product': '商品详情', 'mall-orders': '我的订单', 'mall-order': '订单详情'};
  const picturePaths = {
    home: 'm3 10 9-7 9 7v10H3zm6 10v-6h6v6', records: 'M6 3h9l4 4v14H6zm8 0v5h5M9 12h7m-7 4h7',
    followup: 'M5 5h14v15H5zm0 4h14M9 3v4m6-4v4m-6 8 2 2 4-4', mine: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-7 8v-2a5 5 0 0 1 5-4h4a5 5 0 0 1 5 4v2',
    medications: 'M5 19a4.2 4.2 0 0 1 0-6L13 5a4.2 4.2 0 0 1 6 6l-8 8a4.2 4.2 0 0 1-6 0zm4-10 6 6',
    settings: 'M4 7h16M4 17h16M9 4v6m6 4v6', scan: 'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4M4 12h16',
    profiles: 'M4 6h16v14H4zm6-2h4v4h-4zm-2 8h8m-8 4h6',
    mall: 'M5 8h14l-1 12H6zm4 0V6a3 3 0 0 1 6 0v2m-6 6h6',
    'mall-orders': 'M5 8h14l-1 12H6zm4 0V6a3 3 0 0 1 6 0v2m-6 6h6',
  };

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
  }

  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  }

  const account = read(store, {
    loggedIn: scene !== 'unlogged' && (demo || scene === 'unjoined'),
    joined: seed,
    profile: {name: context.get('patient') || (demo ? '王德华' : ''), telephone: demo ? '13800005605' : '', gender: '男', age: demo ? 58 : ''},
    activeScenes: Object.fromEntries(seed.map(service => [service.doctorId, {sceneCode: service.sceneCode, botId: service.botId}])),
  });
  const mallState = read(mallKey, {orders: mallSeedOrders.map(order => ({...order, afterSales: order.afterSales.map(record => ({...record}))}))});
  let current = {page: 'home'};
  let activeTab = 'home';
  let previous = [];
  let pending;
  let enrollment;
  let toastTimer;

  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
  const glyph = name => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${picturePaths[name] || picturePaths.profiles}"/></svg>`;
  const getState = () => ({...current, page: current.page, pid, patient: account.profile.name, profile: account.profile,
    services: account.loggedIn ? account.joined : [], loggedIn: account.loggedIn, context});
  const care = window.PatientMiniappCare;
  const health = window.PatientMiniappHealth;

  function toast(text) {
    clearTimeout(toastTimer);
    notice.textContent = text;
    toastTimer = setTimeout(() => { notice.textContent = ''; }, 3200);
  }

  function dialogContent(title, content) {
    dialog.innerHTML = `<header><h2 id="mini-dialog-title">${escape(title)}</h2><button class="mini-x" data-mini-action="close" type="button" aria-label="关闭">×</button></header>${content}`;
    if (!dialog.open) dialog.showModal();
  }

  function closeDialog() {
    pending = null;
    if (dialog.open) dialog.close();
  }
  dialog.addEventListener('close', () => { pending = null; });

  function authorize(continuation) {
    if (account.loggedIn) { continuation(); return; }
    pending = continuation;
    dialogContent('手机号授权登录', '<p>登录后可查看你的健康档案、病历和随访。</p><div class="mini-dialog-actions"><button class="mini-button" data-mini-action="close">取消</button><button class="mini-button primary" data-mini-action="authorize">同意授权</button></div>');
  }

  function scan() {
    authorize(() => {
      dialogContent('扫描服务码', '<div class="mini-scan-mark">' + glyph('scan') + '</div><div class="mini-scan-list">' + serviceCatalog.map(service =>
        `<button class="mini-link-row" data-mini-action="scan-service" data-id="${service.id}"><strong>${escape(service.name)}</strong><small>${escape(service.doctor)}</small><span aria-hidden="true">›</span></button>`).join('') + '</div>');
    });
  }

  function tab(page) {
    const show = () => { previous = []; activeTab = page; current = {page}; update(true); };
    if (page === 'records' || page === 'followup') authorize(show);
    else show();
  }

  function go(page, serviceId, item) {
    if (page === 'scan') { scan(); return; }
    if (!Object.hasOwn(titles, page)) return;
    if (Object.hasOwn(tabNames, page)) { tab(page); return; }
    if (serviceId && !account.joined.some(service => service.id === serviceId) && page !== 'enrollment') return;
    const show = () => {
      previous.push({...current, scroll: screen.scrollTop});
      current = {page, serviceId, item};
      update(true);
    };
    if (page === 'profiles' || page === 'medications') authorize(show);
    else show();
  }

  function back() {
    current = previous.pop() || {page: activeTab};
    update(true);
    screen.scrollTop = current.scroll || 0;
  }

  function returnTo(page, serviceId, item) {
    const index = previous.findLastIndex(route => route.page === page && (!serviceId || route.serviceId === serviceId) && (!item || route.item === item));
    if (index < 0) { go(page, serviceId, item); return; }
    current = previous[index];
    previous = previous.slice(0, index);
    update(true);
    screen.scrollTop = current.scroll || 0;
  }

  function recordsFor(serviceId) {
    return read(archiveKey, {})[serviceId] || [];
  }

  function attachmentStore(mode, work) {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('zmn-patient-miniapp-files', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('originals');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const transaction = db.transaction('originals', mode);
        const result = work(transaction.objectStore('originals'));
        transaction.oncomplete = () => { db.close(); resolve(result?.result); };
        transaction.onabort = () => { db.close(); reject(transaction.error); };
      };
    });
  }

  const attachmentKey = (serviceId, recordId, fileId) => [pid, serviceId, recordId, fileId];
  async function downloadRecordFile(serviceId, recordId, fileId, name) {
    if (!account.loggedIn || !account.joined.some(service => service.id === serviceId)) return;
    try {
      const blob = await attachmentStore('readonly', files => files.get(attachmentKey(serviceId, recordId, fileId)));
      if (!blob) { toast('原件暂不可下载'); return; }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch { toast('原件暂不可下载'); }
  }

  function saveServiceProfile(serviceId, values) {
    const {name, ...fields} = values;
    const profileDate = new Date().toLocaleDateString('sv-SE');
    const next = {...account, profile:{...account.profile, name:name || account.profile.name},
      joined:account.joined.map(service => service.id === serviceId ? {...service, profileDate, profile:{...service.profile, ...fields}} : service)};
    if (!write(store, next)) { toast('保存失败，请重试'); return false; }
    Object.assign(account, next);
    return true;
  }

  const api = {escape, go, returnTo, update, toast, scan, getRecords: recordsFor, saveServiceProfile, downloadRecordFile,
    openExisting(kind, serviceId) { if (kind === 'upload') go('record-upload', serviceId); }};

  const mallProductById = id => mallCatalog.find(item => item.id === id);
  const mallStatusMeta = status => ({onsale: ['在售', 'ok'], soldout: ['已售罄', 'muted'], warehouse: ['暂未上架', 'muted']}[status] || ['—', 'muted']);
  const orderStatusMeta = status => ({待使用: 'ok', 已完成: 'muted', 部分退款: 'warn', 全额退款: 'warn'}[status] || 'muted');
  const mallOrders = () => [...mallState.orders].sort((left, right) => right.paidAt.localeCompare(left.paidAt));

  function saveMall() {
    write(mallKey, mallState);
  }

  function mallPage() {
    return `<section class="mini-mall"><div class="mini-mall-head"><h1>健康商城</h1><p>服务包、随访卡与在线咨询</p></div>
      <div class="mini-mall-list">${mallCatalog.map(item => {
        const meta = mallStatusMeta(item.status);
        return `<button class="mini-mall-card" data-mini-action="route" data-page="mall-product" data-item="${item.id}">
          <span class="mini-mall-thumb">${glyph('mall')}</span>
          <span class="mini-mall-copy"><strong>${escape(item.name)}</strong><small>${escape(item.group)} · 已售 ${item.sales}</small><em>¥${item.price}</em></span>
          <span class="mini-chip ${meta[1]}">${meta[0]}</span><span class="mini-mall-arrow" aria-hidden="true">›</span></button>`;
      }).join('')}</div></section>`;
  }

  function mallProductPage(state) {
    const item = mallProductById(state.item);
    if (!item) return empty('商品不存在', '请返回商城重新选择。', 'mall');
    const meta = mallStatusMeta(item.status);
    const canBuy = item.status === 'onsale';
    return `<section class="mini-mall-detail">
      <div class="mini-mall-hero">${glyph('mall')}<span class="mini-chip ${meta[1]}">${meta[0]}</span></div>
      <div class="mini-sheet"><h1>${escape(item.name)}</h1><p class="mini-price">¥${item.price}</p><p>${escape(item.desc)}</p>
        ${item.project ? `<dl class="mini-mall-facts"><div><dt>归属项目</dt><dd>${escape(item.project)}</dd></div><div><dt>使用场景</dt><dd>${escape(item.scene)}</dd></div></dl>` : ''}
        <button class="mini-button primary" data-mini-action="buy" data-id="${item.id}"${canBuy ? '' : ' disabled'}>${canBuy ? '立即购买' : '暂不可购买'}</button></div>
      <div class="mini-sheet"><h2>购买须知</h2><p>支付成功后可在「商城 - 我的订单」查看订单，服务包类商品需按提示完成建档激活。</p>
      <p>如需退款，可在订单详情查看售后进度，处理结果以商城记录为准。</p></div></section>`;
  }

  function mallOrdersPage(state) {
    if (!state.loggedIn) return `<section class="mini-empty"><div>${glyph('mall')}</div><h2>登录后查看订单</h2><p>登录后可查看已购买的服务与售后进度。</p><button class="mini-button primary" data-mini-action="login">立即登录</button></section>`;
    const list = mallOrders();
    if (!list.length) return `<section class="mini-empty"><div>${glyph('mall')}</div><h2>暂无订单</h2><p>购买服务后在这里查看订单。</p><button class="mini-button" data-mini-action="tab" data-page="mall">去看看</button></section>`;
    return `<section class="mini-mall-orders">${list.map(order => {
      const item = mallProductById(order.productId);
      return `<button class="mini-order-card" data-mini-action="route" data-page="mall-order" data-item="${escape(order.id)}">
        <span class="mini-order-head"><strong>${escape(item ? item.name : '商品订单')}</strong><span class="mini-chip ${orderStatusMeta(order.status)}">${escape(order.status)}</span></span>
        <span class="mini-order-meta">${escape(order.paidAt)} · 订单 ${escape(order.id)}</span>
        <span class="mini-order-amount">实付 ¥${order.paid}${order.refund ? ' · 已退 ¥' + order.refund : ''}</span>
        <span class="mini-order-arrow" aria-hidden="true">›</span></button>`;
    }).join('')}</section>`;
  }

  function mallOrderPage(state) {
    const order = mallState.orders.find(entry => entry.id === state.item);
    if (!order) return empty('订单不存在', '请返回订单列表重新选择。', 'mall');
    const item = mallProductById(order.productId);
    const afterSales = order.afterSales.length
      ? `<div class="mini-sheet"><h2>售后记录</h2>${order.afterSales.map(record => `<div class="mini-after-sale"><span>${escape(record.id)}</span><strong>${escape(record.status)}</strong><small>${escape(record.updatedAt)}</small></div>`).join('')}</div>`
      : '';
    return `<section class="mini-mall-detail">
      <div class="mini-sheet"><div class="mini-order-title"><h1>${escape(item ? item.name : '商品订单')}</h1><span class="mini-chip ${orderStatusMeta(order.status)}">${escape(order.status)}</span></div>
        <dl class="mini-mall-facts"><div><dt>订单号</dt><dd>${escape(order.id)}</dd></div><div><dt>明细号</dt><dd>${escape(order.oid)}</dd></div>
        <div><dt>支付时间</dt><dd>${escape(order.paidAt)}</dd></div><div><dt>归属项目</dt><dd>${escape(order.project || '—')}</dd></div>
        <div><dt>使用场景</dt><dd>${escape(order.scene || '—')}</dd></div><div><dt>净额</dt><dd>¥${order.paid - order.refund}</dd></div></dl></div>
      <div class="mini-sheet"><h2>支付信息</h2><p>实付 ¥${order.paid}，退款 ¥${order.refund}，净额 ¥${order.paid - order.refund}。</p>
        ${order.refund ? '<p>退款将原路退回，到账时间以支付渠道为准。</p>' : '<p>如需退款，可联系专属医生发起售后。</p>'}</div>
      ${afterSales}
      <div class="mini-sheet"><h2>服务归属</h2><p>本单由商城订单同步到患管平台，归属租户根据商品绑定关系确定，患者关联以手机号与档案核对为准。</p></div></section>`;
  }

  function openBuy(item) {
    if (!item) return;
    dialogContent('确认购买', `<div class="mini-mall-buy"><strong>${escape(item.name)}</strong><p>${escape(item.desc)}</p><p class="mini-price">¥${item.price}</p></div>
      <div class="mini-dialog-actions"><button class="mini-button" data-mini-action="close">取消</button><button class="mini-button primary" data-mini-action="confirm-buy" data-id="${item.id}">确认支付 ¥${item.price}</button></div>`);
  }

  function createMallOrder(item) {
    const stamp = new Date();
    const pad = value => String(value).padStart(2, '0');
    const paidAt = `${stamp.getFullYear()}-${pad(stamp.getMonth() + 1)}-${pad(stamp.getDate())} ${pad(stamp.getHours())}:${pad(stamp.getMinutes())}:${pad(stamp.getSeconds())}`;
    const serial = String(stamp.getTime()).slice(-6);
    mallState.orders.unshift({id: `E${stamp.getFullYear()}${pad(stamp.getMonth() + 1)}${pad(stamp.getDate())}${serial}`, oid: `M${serial}`, productId: item.id, paidAt, paid: item.price, refund: 0, status: '待使用', scene: item.scene, project: item.project, afterSales: []});
    saveMall();
  }

  function empty(title, detail, icon) {
    return `<section class="mini-empty"><div>${glyph(icon)}</div><h2>${escape(title)}</h2><p>${escape(detail)}</p><button class="mini-button primary" data-mini-action="scan">扫码加入服务</button></section>`;
  }

  function home(state) {
    const services = state.services;
    const tasks = care?.todayTasks(state) || [];
    const first = tasks[0];
    const fields = ['name', 'telephone', 'gender', 'age'].map(field => account.profile[field]);
    for (const service of services) fields.push(service.profile?.goal, service.profile?.stage);
    const progress = Math.round(fields.filter(value => value !== '' && value != null).length / fields.length * 100);
    const service = services.find(entry => entry.id === first?.serviceId);
    const date = new Intl.DateTimeFormat('zh-CN', {weekday:'short', month:'numeric', day:'numeric'}).format(new Date());
    return `<div class="mini-home"><section class="mini-hero ${services.length ? 'has-profile' : ''}">
      <div><p class="mini-hero-label">${services.length === 1 ? escape(services[0].name) : '卓睦鸟患管助手'}</p>
      <h1>${services.length ? '你好，' + escape(state.patient) : '健康记录，从这里开始'}</h1>
      ${services.length ? `<button class="mini-profile-progress" data-mini-action="route" data-page="profiles"><span class="mini-ring" style="--progress:${progress}%">${progress}%</span><span>健康档案<small>去完善 ›</small></span></button>` :
        '<p>扫码加入服务，创建健康档案。</p><button class="mini-button primary" data-mini-action="scan">扫码加入服务</button>'}</div>
      <img class="mini-hero-art" src="./patient-profile-assets/profile-avatar.png" alt=""></section>
      <button class="mini-mall-entry" data-mini-action="tab" data-page="mall"><span class="mini-tile-icon">${glyph('mall')}</span><span><strong>健康商城</strong><small>服务包、随访卡与在线咨询</small></span><span aria-hidden="true">›</span></button>
      ${first ? `<section class="mini-today"><header><h2>今日待办</h2><small>${escape(date)}</small></header>
      <button class="mini-task" data-mini-action="route" data-page="followup-task" data-service="${escape(first.serviceId)}" data-item="${escape(first.id)}"><span class="mini-tile-icon">${glyph('followup')}</span><span><strong>${escape(first.title)}</strong><small>${services.length > 1 && service ? escape(service.name) + ' · ' : ''}计划时间 ${escape(first.time)}</small></span><span aria-hidden="true">›</span></button>
      <button class="mini-all-tasks" data-mini-action="tab" data-page="followup"><span>今日还有 ${tasks.length} 项待办</span><strong>查看随访 ›</strong></button></section>` : ''}
      ${health?.home(state, api) || ''}</div>`;
  }

  function phoneMask(phone) { return phone ? phone.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2') : ''; }

  function mine(state) {
    const plans = window.Medication.get(pid).plans.filter(plan => plan.status === 'active' && (!plan.serviceId || state.services.some(service => service.id === plan.serviceId)));
    const entries = [['profiles','健康档案',state.services.length ? state.services.length + ' 份档案' : ''],
      ['medications','我的用药',state.services.length ? plans.length + ' 条记录' : ''],
      ['mall-orders','我的订单',state.loggedIn ? mallOrders().length + ' 笔' : ''], ['settings','设置','']];
    return `<section class="mini-mine"><div class="mini-account"><span class="mini-avatar">${state.loggedIn && state.patient ? escape(state.patient[0]) : glyph('mine')}</span><div><h1>${state.loggedIn ? escape(state.patient || '我的账号') : '欢迎使用'}</h1>${state.loggedIn && account.profile.telephone ? `<p>${escape(phoneMask(account.profile.telephone))}</p>` : ''}</div></div>
      <div class="mini-mine-menu">${entries.map(([page, name, count]) => `<button class="mini-link-row" data-mini-action="route" data-page="${page}"><span class="mini-tile-icon">${glyph(page)}</span><strong>${name}</strong>${count ? `<small>${count}</small>` : ''}<span aria-hidden="true">›</span></button>`).join('')}</div>
      ${state.loggedIn && state.services.length ? '<button class="mini-button mini-mine-secondary" data-mini-action="scan">加入其他服务</button>' : ''}
      <button class="mini-button mini-mine-secondary" data-mini-action="${state.loggedIn ? 'logout' : 'login'}">${state.loggedIn ? '退出登录' : '立即登录'}</button></section>`;
  }

  function medicationFrame(state) {
    if (!state.services.length) return empty('暂无用药记录', '加入服务后可设置用药提醒。', 'medications');
    const url = new URL('./medication-patient.html', location.href);
    const services = state.services.map(({id, name, joinedAt}) => ({id, name, joinedAt}));
    url.search = new URLSearchParams({from:'patient-miniapp', pid, patient:state.patient, services:JSON.stringify(services)});
    if (state.services.length === 1) url.searchParams.set('service', state.services[0].id);
    return `<iframe class="mini-module-frame" title="我的用药" src="${escape(url.href)}"></iframe>`;
  }

  function uploadFrame(state) {
    const url = new URL('./patient-miniapp-upload.html', location.href);
    url.search = new URLSearchParams({pid, service:state.serviceId});
    return `<iframe class="mini-module-frame" title="上传病历" src="${escape(url.href)}"></iframe>`;
  }

  function enrollmentForm() {
    const service = enrollment;
    if (!service) return '';
    const hasBasics = account.joined.length && account.profile.name && account.profile.age;
    return `<form class="mini-form" data-mini-form="enroll"><section class="mini-sheet"><h2>${escape(service.name)}</h2><p>${escape(service.doctor)}</p>${hasBasics ? '<p>将使用 ' + escape(account.profile.name) + ' 的基础档案</p>' : ''}</section>
      ${hasBasics ? '' : `<section class="mini-sheet"><h2>基础档案</h2><label>姓名<input name="name" required maxlength="30" value="${escape(account.profile.name)}"></label>
      <label>年龄<input name="age" type="number" min="1" max="120" inputmode="numeric" required value="${escape(account.profile.age)}"></label></section>`}
      <section class="mini-sheet"><h2>服务档案</h2><label>健康管理目标<textarea name="goal" required maxlength="200" placeholder="填写你的健康管理目标">${escape(account.joined.find(entry => entry.id === service.id)?.profile?.goal)}</textarea></label></section>
      <button class="mini-button primary" type="submit">保存并加入服务</button></form>`;
  }

  function contact(state) {
    const service = state.services.find(item => item.id === state.serviceId);
    const active = state.services.find(item => item.sceneCode === account.activeScenes[service?.doctorId]?.sceneCode);
    return `<section class="mini-empty"><div>${glyph('mine')}</div><h2>${escape(service?.doctor)}</h2>
      ${active ? `<p>当前服务 · ${escape(active.name)}</p>` : ''}<button class="mini-button" data-mini-action="tab" data-page="home">返回首页</button></section>`;
  }

  function render(state) {
    switch (state.page) {
      case 'home': return home(state);
      case 'mine': return mine(state);
      case 'medications': return medicationFrame(state);
      case 'record-upload': return uploadFrame(state);
      case 'settings': return '<div class="mini-mine-menu"><button class="mini-link-row" data-mini-action="route" data-page="privacy"><strong>隐私说明</strong><span aria-hidden="true">›</span></button></div>';
      case 'privacy': return '<section class="mini-sheet"><h2>隐私说明</h2><p>健康档案、病历与随访记录用于为你提供已加入的健康服务。</p></section>';
      case 'enrollment': return enrollmentForm();
      case 'enrolled': return '<section class="mini-empty"><div>✓</div><h2>建档成功</h2><button class="mini-button primary" data-mini-action="route" data-page="doctor" data-service="'+ escape(state.serviceId) +'">去添加专属医生</button><button class="mini-button" data-mini-action="tab" data-page="home">返回首页</button></section>';
      case 'doctor': return contact(state);
      case 'mall': return mallPage(state);
      case 'mall-product': return mallProductPage(state);
      case 'mall-orders': return mallOrdersPage(state);
      case 'mall-order': return mallOrderPage(state);
      default: return (state.page.startsWith('health-') ? health?.render(state, api) : care?.render(state, api)) || '';
    }
  }

  function update(navigate = false) {
    const state = getState();
    const primary = Object.hasOwn(tabNames, state.page);
    root.dataset.page = state.page;
    root.classList.remove('mini-medication-editor');
    bar.hidden = state.page === 'record-upload';
    const title = state.page === 'home' ? '患管助手' : health?.title?.(state) || titles[state.page];
    bar.innerHTML = `<div>${primary ? '' : '<button class="mini-back" data-mini-action="back" aria-label="返回上一页"><span aria-hidden="true">‹</span> 返回</button>'}</div><span>${escape(title)}</span><div></div>`;
    tabs.hidden = !primary;
    if (primary) tabs.innerHTML = Object.entries(tabNames).map(([page, label]) => `<button data-mini-action="tab" data-page="${page}"${activeTab === page ? ' aria-current="page"' : ''}>${glyph(page)}<span>${label}</span></button>`).join('');
    screen.innerHTML = render(state);
    if (navigate) {
      screen.scrollTop = 0;
      screen.focus({preventScroll:true});
    }
  }

  function miniClick(button) {
    const {miniAction: action, page, id, service, item} = button.dataset;
    switch (action) {
      case 'tab': tab(page); break;
      case 'route': go(page, service, item); break;
      case 'back': back(); break;
      case 'scan': scan(); break;
      case 'close': closeDialog(); break;
      case 'login': authorize(() => update(true)); break;
      case 'authorize': {
        const resume = pending;
        closeDialog();
        account.loggedIn = true;
        write(store, account);
        resume?.();
        break;
      }
      case 'logout': dialogContent('退出登录', '<div class="mini-dialog-actions"><button class="mini-button" data-mini-action="close">取消</button><button class="mini-button primary" data-mini-action="confirm-logout">确认退出</button></div>'); break;
      case 'confirm-logout': closeDialog(); account.loggedIn = false; write(store, account); tab('mine'); break;
      case 'scan-service': closeDialog(); enrollment = serviceCatalog.find(entry => entry.id === id); if (enrollment) go('enrollment', id); break;
      case 'buy': authorize(() => openBuy(mallProductById(id))); break;
      case 'confirm-buy': {
        const product = mallProductById(id);
        if (!product) break;
        createMallOrder(product);
        closeDialog();
        toast('支付成功，订单已生成');
        go('mall-orders');
        break;
      }
    }
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-mini-action], [data-care-action], [data-health-action]');
    if (!button || button.disabled) return;
    if (button.dataset.miniAction) miniClick(button);
    else if (button.dataset.careAction) care?.click(button, getState(), api);
    else if (button.dataset.healthAction) health?.click(button, getState(), api);
  });

  document.addEventListener('change', event => care?.change?.(event, getState(), api));
  document.addEventListener('input', event => care?.input?.(event, getState(), api));
  document.addEventListener('toggle', event => care?.toggle?.(event, getState()), true);
  document.addEventListener('submit', event => {
    const form = event.target;
    if (form.dataset.miniForm === 'enroll' && enrollment) {
      event.preventDefault();
      const fields = new FormData(form);
      const name = (fields.get('name') ?? account.profile.name).trim();
      const goal = fields.get('goal').trim();
      if (!name || !goal) { toast('请填写姓名和健康管理目标'); return; }
      const date = new Date().toLocaleDateString('sv-SE');
      const existing = account.joined.find(service => service.id === enrollment.id);
      const service = {...enrollment, joinedAt: existing?.joinedAt || date, profileDate: date, profile:{...existing?.profile, goal}};
      const joined = existing ? account.joined.map(entry => entry.id === service.id ? service : entry) : [...account.joined, service];
      const activeScenes = {...account.activeScenes, [service.doctorId]:{sceneCode:service.sceneCode, botId:service.botId}};
      const next = {...account, joined, activeScenes, profile:{...account.profile, name, age:fields.get('age') ?? account.profile.age}};
      if (!write(store, next)) { toast('保存失败，请重试'); return; }
      Object.assign(account, next);
      current = {page:'enrolled', serviceId:service.id};
      update(true);
    } else if (form.hasAttribute('data-health-form')) health?.submit(event, getState(), api);
    else care?.submit?.(event, getState(), api);
  });

  window.addEventListener('message', event => {
    const frame = screen.querySelector('iframe');
    if (!frame || event.source !== frame.contentWindow ||
      event.origin !== location.origin && !(location.protocol === 'file:' && event.origin === 'null')) return;
    const {type, editing, record, originals} = event.data || {};
    if (current.page === 'medications' && type === 'patient-miniapp:medication-navigation' && typeof editing === 'boolean') {
      root.classList.toggle('mini-medication-editor', editing);
      bar.hidden = editing;
      return;
    }
    if (current.page === 'medications' && type === 'patient-miniapp:medication-back') {
      if (!root.classList.contains('mini-medication-editor')) back();
      return;
    }
    if (current.page !== 'record-upload') return;
    if (type === 'patient-miniapp:record-back') { back(); return; }
    if (type !== 'patient-miniapp:record-saved' || record?.id == null) return;
    const key = current.serviceId;
    const sets = read(archiveKey, {});
    const existing = sets[key] || [];
    const date = String(record.submittedAt || '').match(/^\d{4}-\d{2}-\d{2}/)?.[0] || new Date().toLocaleDateString('sv-SE');
    const files = Array.isArray(record.files) ? record.files.map(file => ({id:String(file.id || ''), name:String(file.name || '')})) : [];
    const entry = {id:String(record.id), title:files[0]?.name || '上传病历', date, summary:String(record.content || record.interpretation || ''), status:record.summaryStatus, files};
    write(archiveKey, {...sets, [key]:[entry, ...existing.filter(item => item.id !== entry.id)]});
    if (Array.isArray(originals) && originals.length) {
      attachmentStore('readwrite', store => {
        for (const file of originals) store.put(file.blob, attachmentKey(key, entry.id, file.id));
      }).catch(() => toast('病历已登记，原件保存失败'));
    }
  });

  const gesture = window.MobileSwipeBack;
  gesture?.install({
    surface: root,
    back() {
      const activeSheet = Array.from(document.querySelectorAll('dialog[open]')).at(-1);
      if (activeSheet === dialog) {
        closeDialog();
        return true;
      }
      if (activeSheet) return gesture.click(activeSheet, '[data-health-action="close"]');
      return gesture.click(bar, '[data-mini-action="back"]');
    }
  });

  update();
  const requested = context.get('page');
  if (requested && Object.hasOwn(tabNames, requested)) tab(requested);
  else if (requested === 'medications' || requested === 'profiles') { tab('mine'); go(requested); }
})();
