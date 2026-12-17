(function () {
  "use strict";

  if (window.ZMStoreMall) return;

  const tenants = [
    { id: "T-HD", name: "华东糖脂健康项目" },
    { id: "T-RH", name: "仁和肺癌患者关爱项目" },
    { id: "T-SY", name: "省医慢病管理项目" },
    { id: "T-ZM", name: "卓睦鸟示范租户" }
  ];
  const scenes = [
    { id: "S-TZ-01", tenantId: "T-HD", name: "糖尿病首诊随访", project: "糖尿病管理项目", enabled: true },
    { id: "S-JZ-02", tenantId: "T-HD", name: "糖脂减重体验", project: "糖脂减重项目", enabled: true },
    { id: "S-FA-01", tenantId: "T-RH", name: "肺癌术后随访", project: "肺癌患者关爱项目", enabled: true },
    { id: "S-MB-01", tenantId: "T-SY", name: "慢病复诊提醒", project: "慢病复诊项目", enabled: true },
    { id: "S-ZM-01", tenantId: "T-ZM", name: "示范项目随访", project: "示范患者管理项目", enabled: true },
    { id: "S-ZM-02", tenantId: "T-ZM", name: "示范项目患者注册", project: "示范患者管理项目", enabled: true }
  ];
  const patients = [
    { id: "SP-01", name: "陈女士", phone: "18612344430", tenantId: "T-HD" },
    { id: "SP-02", name: "赵女士", phone: "13882588258", tenantId: "T-HD" },
    { id: "SP-03", name: "李先生", phone: "13572261357", tenantId: "T-RH" },
    { id: "SP-04", name: "郑女士", phone: "13619790000", tenantId: "T-HD" },
    { id: "SP-05", name: "王女士", phone: "15966891234", tenantId: "T-ZM" },
    { id: "SP-06", name: "孙女士", phone: "13866320000", tenantId: "T-SY" },
    { id: "SP-07", name: "周女士", phone: "15614730000", tenantId: "T-RH" }
  ];
  const productSeed = [
    { id: "YZ-884210", name: "糖脂减重管理服务包", source: "有赞", platform: "youzan", shopName: "卓睦健康服务旗舰店", shopId: "YZ-SHOP-01", externalId: "YZ-884210", code: "PSP-TZ-001", price: 1680, stock: 128, status: "onsale", tenantId: "T-HD", sceneIds: ["S-TZ-01", "S-JZ-02"], createdAt: "2026-11-28 10:12:00", type: "服务商品", group: "慢病管理", category: "医疗服务", displayOrder: 1, sales: 128, visitors: 1860, views: 3960, syncedAt: "2026-12-08 08:30:00" },
    { id: "YZ-699301", name: "糖尿病年度随访卡", source: "有赞", platform: "youzan", shopName: "卓睦健康服务旗舰店", shopId: "YZ-SHOP-01", externalId: "YZ-699301", code: "PSP-TZ-002", price: 699, stock: 86, status: "onsale", tenantId: "T-HD", sceneIds: ["S-TZ-01"], createdAt: "2026-11-26 16:03:12", type: "服务商品", group: "慢病管理", category: "医疗服务", displayOrder: 2, sales: 76, visitors: 980, views: 2120, syncedAt: "2026-12-08 08:30:00" },
    { id: "YZ-FA-1280", name: "肺癌术后康复随访包", source: "有赞", platform: "youzan", shopName: "卓睦陪诊服务店", shopId: "YZ-SHOP-02", externalId: "YZ-FA-1280", code: "PSP-FA-001", price: 1280, stock: 45, status: "onsale", tenantId: "T-RH", sceneIds: ["S-FA-01"], createdAt: "2026-11-24 09:18:37", type: "服务商品", group: "肿瘤随访", category: "医疗服务", displayOrder: 1, sales: 42, visitors: 620, views: 1180, syncedAt: "2026-12-08 08:30:00" },
    { id: "YZ-ESCORT-DEMO", name: "陪诊服务体验卡", source: "有赞", platform: "youzan", shopName: "卓睦陪诊服务店", shopId: "YZ-SHOP-02", externalId: "YZ-ESCORT-DEMO", code: "PSP-PZ-001", price: 199, stock: 200, status: "warehouse", tenantId: "", sceneIds: [], createdAt: "2026-11-23 16:20:54", type: "服务商品", group: "陪诊服务", category: "医疗服务", displayOrder: 0, sales: 0, visitors: 0, views: 0, syncedAt: "2026-12-08 08:30:00" },
    { id: "YZ-NUT-399", name: "营养评估套餐", source: "有赞", platform: "youzan", shopName: "卓睦健康管理中心", shopId: "YZ-SHOP-03", externalId: "YZ-NUT-399", code: "PSP-YY-001", price: 399, stock: 0, status: "soldout", tenantId: "T-ZM", sceneIds: ["S-ZM-01"], createdAt: "2026-11-21 11:36:08", type: "服务商品", group: "营养管理", category: "医疗服务", displayOrder: 1, sales: 96, visitors: 760, views: 1450, syncedAt: "2026-12-08 08:30:00" },
    { id: "YZ-CONSULT-59", name: "医生图文咨询（单次）", source: "有赞", platform: "youzan", shopName: "卓睦健康管理中心", shopId: "YZ-SHOP-03", externalId: "YZ-CONSULT-59", code: "PSP-ZX-001", price: 59, stock: 999, status: "onsale", tenantId: "T-SY", sceneIds: ["S-MB-01"], createdAt: "2026-11-19 14:08:22", type: "服务商品", group: "在线咨询", category: "医疗服务", displayOrder: 2, sales: 318, visitors: 2140, views: 4420, syncedAt: "2026-12-08 08:30:00" },
    { id: "YZ-WEB-001", name: "健康宣教资料包", source: "有赞", platform: "youzan", shopName: "卓睦健康服务旗舰店", shopId: "YZ-SHOP-01", externalId: "YZ-WEB-001", code: "PSP-JY-001", price: 1, stock: 500, status: "warehouse", tenantId: "", sceneIds: [], createdAt: "2026-11-18 10:26:41", type: "虚拟商品", group: "健康宣教", category: "内容服务", displayOrder: 0, sales: 0, visitors: 0, views: 0, syncedAt: "2026-12-08 08:30:00" }
  ];
  const orderSeed = [
    { key: "order-1", tid: "E202612080012", oid: "M1001", itemId: "YZ-884210", paidAt: "2026-12-08 10:12:32", buyerPhone: "18612344430", buyerAccountId: "YZ-U-1038", tenantId: "T-HD", patientId: "SP-01", sceneId: "S-TZ-01", promotionSceneId: "S-TZ-01", paid: 1680, refund: 0, afterSales: [], activationRequired: true, archiveStatus: "已提交待核对" },
    { key: "order-2", tid: "E202612080009", oid: "M1002", itemId: "YZ-699301", paidAt: "2026-12-08 09:46:18", buyerPhone: "13882588258", buyerAccountId: "YZ-U-2210", tenantId: "T-HD", patientId: "SP-02", sceneId: "S-TZ-01", promotionSceneId: "S-TZ-01", paid: 699, refund: 199, afterSales: [{ id: "AS1002-02", status: "WAIT_SELLER_AGREE", updatedAt: "2026-12-09 09:32:00" }, { id: "AS1002-01", status: "SUCCESS", updatedAt: "2026-12-09 09:16:00" }] },
    { key: "order-3", tid: "E202612070021", oid: "M1003", itemId: "YZ-FA-1280", paidAt: "2026-12-07 16:22:05", buyerPhone: "13572261357", buyerAccountId: "YZ-U-5512", tenantId: "T-RH", patientId: "SP-03", sceneId: "S-FA-01", promotionSceneId: "S-FA-01", paid: 1280, refund: 0, afterSales: [], activationRequired: true },
    { key: "order-4", tid: "E202612070008", oid: "M1004", itemId: "YZ-ESCORT-DEMO", paidAt: "2026-12-07 09:05:44", buyerPhone: "15866891234", buyerAccountId: "YZ-U-7781", tenantId: "", patientId: "", sceneId: "", promotionSceneId: "", paid: 199, refund: 0, afterSales: [] },
    { key: "order-5", tid: "E202612060045", oid: "M1005", itemId: "YZ-NUT-399", paidAt: "2026-12-06 15:18:26", buyerPhone: "15966891234", buyerAccountId: "YZ-U-3305", tenantId: "T-ZM", patientId: "SP-05", sceneId: "S-ZM-01", promotionSceneId: "S-ZM-01", paid: 399, refund: 399, afterSales: [{ id: "AS1005-01", status: "SUCCESS", updatedAt: "2026-12-07 10:18:00" }], archiveStatus: "已暂停建档" },
    { key: "order-6", tid: "E202612060033", oid: "M1006", itemId: "YZ-CONSULT-59", paidAt: "2026-12-06 11:02:16", buyerPhone: "13866320000", buyerAccountId: "YZ-U-9981", tenantId: "T-SY", patientId: "SP-06", sceneId: "S-MB-01", promotionSceneId: "S-MB-01", paid: 59, refund: 0, afterSales: [] },
    { key: "order-7", tid: "E202612050019", oid: "M1007", itemId: "YZ-884210", paidAt: "2026-12-05 14:20:00", buyerPhone: "13619790000", buyerAccountId: "YZ-U-4410", tenantId: "T-HD", patientId: "", sceneId: "", promotionSceneId: "S-JZ-02", paid: 1680, refund: 0, afterSales: [], identityConflict: true, identityEvidence: { bindingPatient: "陈女士", bindingPhone: "18612344430", phonePatient: "郑女士", phonePhone: "13619790000" } },
    { key: "order-8", tid: "E202612040011", oid: "M1008", itemId: "YZ-699301", paidAt: "2026-12-04 10:36:52", buyerPhone: "13619790000", buyerAccountId: "YZ-U-4410", tenantId: "T-HD", patientId: "SP-04", sceneId: "S-JZ-02", promotionSceneId: "S-JZ-02", paid: 699, refund: 0, afterSales: [] },
    { key: "order-9", tid: "E202612030006", oid: "M1009", itemId: "YZ-FA-1280", paidAt: "2026-12-03 08:42:09", buyerPhone: "15611112222", buyerAccountId: "YZ-U-UNLINKED", tenantId: "T-RH", patientId: "", sceneId: "", promotionSceneId: "S-FA-01", paid: 1280, refund: 0, afterSales: [] }
  ];

  const goodsStatuses = [["", "全部"], ["onsale", "销售中"], ["soldout", "已售罄"], ["warehouse", "仓库中"]];
  const bindStates = [["", "全部"], ["unbound", "未绑定"], ["tenant", "待绑定场景码"], ["bound", "已绑定"]];

  const state = {
    route: "goods",
    products: productSeed.map(item => ({ ...item, sceneIds: [...item.sceneIds] })),
    orders: orderSeed.map(item => ({ ...item, afterSales: item.afterSales.map(record => ({ ...record })) })),
    syncedAt: "2026-12-08 08:30:00",
    goods: { query: "", platform: "", shop: "", status: "", binding: "", tenant: "", target: "" },
    order: { query: "", item: "", tenant: "", status: "", scene: "", patientBinding: "", refund: "", from: "", to: "" },
    sales: { item: "", tenant: "", from: "", to: "" },
    modal: "",
    modalProductId: "",
    bindProductId: "",
    bindScenes: new Set(),
    detailOrderKey: "",
    associationOrderKey: "",
    identityOrderKey: ""
  };

  let host = null;
  let toastTimer = 0;

  function esc(value) {
    return String(value === null || value === undefined ? "" : value).replace(/[&<>'"]/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[character]);
  }
  function fmt(value) {
    return Number(value || 0).toLocaleString("zh-CN");
  }
  function money(value) {
    return "¥" + Number(value || 0).toFixed(2);
  }
  function now() {
    const date = new Date();
    const pad = value => String(value).padStart(2, "0");
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + " " + pad(date.getHours()) + ":" + pad(date.getMinutes()) + ":" + pad(date.getSeconds());
  }
  function icon(name, extra) {
    return '<i class="fa-solid fa-' + name + (extra ? " " + extra : "") + '" aria-hidden="true"></i>';
  }

  function productById(id) {
    return state.products.find(item => item.id === id);
  }
  function sceneById(id) {
    return scenes.find(scene => scene.id === id);
  }
  function patientById(id) {
    return patients.find(patient => patient.id === id);
  }
  function tenantName(id) {
    const tenant = tenants.find(item => item.id === id);
    return tenant ? tenant.name : "—";
  }
  function bindingOf(item) {
    if (!item.tenantId) return "unbound";
    if (!item.sceneIds || !item.sceneIds.length) return "tenant";
    return "bound";
  }
  function bindingTag(item) {
    const meta = { unbound: ["未绑定", "muted"], tenant: ["待绑定场景码", "warn"], bound: ["已绑定", "ok"] }[bindingOf(item)];
    return '<span class="zm-tag zm-tag--' + meta[1] + '">' + meta[0] + "</span>";
  }
  function sceneChips(item, limit) {
    const max = limit || 2;
    const list = (item.sceneIds || []).map(sceneById).filter(Boolean);
    if (!list.length) return '<span class="zm-muted">—</span>';
    const visible = list.slice(0, max).map(scene => '<span class="zm-chip">' + esc(scene.name) + "</span>").join("");
    return '<span class="zm-chip-list">' + visible + (list.length > max ? '<span class="zm-chip zm-chip--more">+' + (list.length - max) + "</span>" : "") + "</span>";
  }
  function orderItem(row) {
    return productById(row.itemId);
  }
  function orderScene(row) {
    return sceneById(row.sceneId);
  }
  function orderPatient(row) {
    return patientById(row.patientId);
  }
  function patientBinding(row) {
    if (row.patientId) return "linked";
    return row.identityConflict ? "review" : "unlinked";
  }
  function patientTag(row) {
    const meta = { linked: ["已关联患者", "ok"], unlinked: ["未关联患者", "warn"], review: ["待平台复核", "warn"] }[patientBinding(row)];
    return '<span class="zm-tag zm-tag--' + meta[1] + '">' + meta[0] + "</span>";
  }
  function maskPhone(phone) {
    return phone ? phone.slice(0, 3) + "****" + phone.slice(-4) : "—";
  }
  function phoneControl(phone) {
    if (!phone) return "—";
    return '<span class="zm-phone"><span class="zm-phone-number" data-zm-phone="' + esc(phone) + '">' + esc(maskPhone(phone)) + '</span><button class="zm-link" type="button" data-zm-action="reveal-phone" data-phone="' + esc(phone) + '" aria-pressed="false">查看</button></span>';
  }
  function refundLabel(row) {
    if (row.refund >= row.paid && row.paid > 0) return "全额退款";
    if (row.refund > 0) return "部分退款";
    return "未退款";
  }
  function statusTag(status) {
    const meta = { onsale: ["销售中", "ok"], soldout: ["已售罄", "warn"], warehouse: ["仓库中", "muted"] }[status] || ["—", "muted"];
    return '<span class="zm-tag zm-tag--' + meta[1] + '">' + meta[0] + "</span>";
  }

  function filteredProducts() {
    const query = state.goods.query.trim().toLowerCase();
    return state.products.filter(item => {
      const haystack = (item.name + " " + item.externalId + " " + (item.code || "")).toLowerCase();
      return (!query || haystack.indexOf(query) >= 0) &&
        (!state.goods.platform || item.platform === state.goods.platform) &&
        (!state.goods.shop || item.shopId === state.goods.shop) &&
        (!state.goods.status || item.status === state.goods.status) &&
        (!state.goods.tenant || item.tenantId === state.goods.tenant) &&
        (!state.goods.binding || bindingOf(item) === state.goods.binding) &&
        (!state.goods.target || item.id === state.goods.target);
    });
  }

  function filteredOrders() {
    const query = state.order.query.trim().toLowerCase();
    return state.orders.filter(row => {
      const item = orderItem(row);
      const patient = orderPatient(row);
      const scene = orderScene(row);
      const haystack = (row.tid + " " + row.oid + " " + (item ? item.name : "") + " " + (item ? item.externalId : "") + " " + (patient ? patient.name : "")).toLowerCase();
      return (!query || haystack.indexOf(query) >= 0) &&
        (!state.order.item || row.itemId === state.order.item) &&
        (!state.order.tenant || (state.order.tenant === "unassigned" ? !row.tenantId : row.tenantId === state.order.tenant)) &&
        (!state.order.status || state.order.status === (row.tenantId ? "confirmed" : "pending")) &&
        (!state.order.scene || (state.order.scene === "__none__" ? !scene : scene && scene.id === state.order.scene)) &&
        (!state.order.patientBinding || patientBinding(row) === state.order.patientBinding) &&
        (!state.order.refund || (row.refund >= row.paid ? state.order.refund === "全额退款" : row.refund > 0 ? state.order.refund === "部分退款" : state.order.refund === "未退款")) &&
        (!state.order.from || row.paidAt.slice(0, 10) >= state.order.from) &&
        (!state.order.to || row.paidAt.slice(0, 10) <= state.order.to);
    }).sort((left, right) => right.paidAt.localeCompare(left.paidAt));
  }

  function selectField(label, name, options) {
    return '<label class="zm-field"><span>' + label + '</span><select class="zm-control" name="' + name + '">' + options + "</select></label>";
  }
  function option(value, label, selected) {
    return '<option value="' + esc(value) + '"' + (selected ? " selected" : "") + ">" + esc(label) + "</option>";
  }

  function goodsFilter() {
    const shops = [];
    state.products.forEach(item => {
      if (!shops.some(entry => entry[0] === item.shopId)) shops.push([item.shopId, item.shopName]);
    });
    return '<form class="zm-filter" data-zm-form="goods" aria-label="商品筛选">' +
      '<label class="zm-field"><span>商品名称</span><input class="zm-control" name="query" value="' + esc(state.goods.query) + '" placeholder="请输入商品名称或原商品 ID" /></label>' +
      selectField("商品来源", "platform", option("", "全部来源", !state.goods.platform) + option("youzan", "有赞", state.goods.platform === "youzan")) +
      selectField("店铺名称", "shop", option("", "全部店铺", !state.goods.shop) + shops.map(entry => option(entry[0], entry[1], state.goods.shop === entry[0])).join("")) +
      selectField("商品状态", "status", goodsStatuses.map(entry => option(entry[0], entry[1], state.goods.status === entry[0])).join("")) +
      selectField("绑定状态", "binding", bindStates.map(entry => option(entry[0], entry[1], state.goods.binding === entry[0])).join("")) +
      selectField("绑定租户", "tenant", option("", "全部租户", !state.goods.tenant) + tenants.map(tenant => option(tenant.id, tenant.name, state.goods.tenant === tenant.id)).join("")) +
      '<div class="zm-filter-actions"><button class="zm-btn" type="button" data-zm-action="reset-goods">重置</button><button class="zm-btn zm-btn--primary" type="submit">查询</button></div>' +
      "</form>";
  }

  function orderFilter() {
    const products = [];
    state.orders.forEach(row => {
      const item = orderItem(row);
      const name = item ? item.name : row.itemId;
      if (!products.some(entry => entry[0] === row.itemId)) products.push([row.itemId, name]);
    });
    return '<form class="zm-filter" data-zm-form="orders" aria-label="订单筛选">' +
      '<label class="zm-field"><span>订单号 / 明细号</span><input class="zm-control" name="query" value="' + esc(state.order.query) + '" placeholder="订单号、明细号或商品名称" /></label>' +
      selectField("商品", "item", option("", "全部商品", !state.order.item) + products.map(entry => option(entry[0], entry[1], state.order.item === entry[0])).join("")) +
      selectField("归属租户", "tenant", option("", "全部租户", !state.order.tenant) + option("unassigned", "未确定租户", state.order.tenant === "unassigned") + tenants.map(tenant => option(tenant.id, tenant.name, state.order.tenant === tenant.id)).join("")) +
      selectField("归属状态", "status", option("", "全部", !state.order.status) + option("confirmed", "已归属", state.order.status === "confirmed") + option("pending", "待确认", state.order.status === "pending")) +
      selectField("归属场景码", "scene", option("", "全部场景", !state.order.scene) + option("__none__", "无场景码", state.order.scene === "__none__") + scenes.map(scene => option(scene.id, scene.name + " · " + scene.id, state.order.scene === scene.id)).join("")) +
      selectField("患者关联状态", "patientBinding", option("", "全部", !state.order.patientBinding) + option("linked", "已关联患者", state.order.patientBinding === "linked") + option("unlinked", "未关联患者", state.order.patientBinding === "unlinked") + option("review", "待平台复核", state.order.patientBinding === "review")) +
      selectField("退款结果", "refund", option("", "全部", !state.order.refund) + option("未退款", "未退款", state.order.refund === "未退款") + option("部分退款", "部分退款", state.order.refund === "部分退款") + option("全额退款", "全额退款", state.order.refund === "全额退款")) +
      '<label class="zm-field zm-field--range"><span>支付日期</span><span class="zm-range"><input class="zm-control" type="date" name="from" aria-label="支付起日" value="' + esc(state.order.from) + '" /><span>至</span><input class="zm-control" type="date" name="to" aria-label="支付止日" value="' + esc(state.order.to) + '" /></span></label>' +
      '<div class="zm-filter-actions"><button class="zm-btn" type="button" data-zm-action="reset-orders">重置</button><button class="zm-btn zm-btn--primary" type="submit">查询</button></div>' +
      "</form>";
  }

  function goodsPage() {
    const products = filteredProducts();
    const target = state.goods.target ? productById(state.goods.target) : null;
    const headers = ["商品名称", "商品来源", "店铺名称", "原商品 ID", "商家编码", "销售价", "库存", "商品状态", "绑定租户", "绑定场景码", "绑定状态", "商品创建时间", "操作"];
    const rows = products.map(item => {
      const actions = item.tenantId
        ? '<button class="zm-link" type="button" data-zm-action="bind-scenes" data-product="' + esc(item.id) + '">绑定场景码</button>'
        : '<button class="zm-link" type="button" data-zm-action="bind-tenant" data-product="' + esc(item.id) + '">绑定租户</button><button class="zm-link" type="button" disabled title="请先绑定租户">绑定场景码</button>';
      return "<tr>" +
        '<td><button class="zm-name" type="button" data-zm-action="product-detail" data-product="' + esc(item.id) + '">' + esc(item.name) + "</button></td>" +
        "<td>" + esc(item.source) + "</td><td>" + esc(item.shopName) + "</td>" +
        '<td class="zm-code">' + esc(item.externalId) + '</td><td class="zm-code">' + esc(item.code || "—") + "</td>" +
        '<td class="zm-money">' + money(item.price) + "</td><td>" + fmt(item.stock) + "</td>" +
        "<td>" + statusTag(item.status) + "</td><td>" + esc(tenantName(item.tenantId)) + "</td><td>" + sceneChips(item) + "</td><td>" + bindingTag(item) + "</td>" +
        '<td class="zm-time">' + esc(item.createdAt) + "</td>" +
        '<td><div class="zm-row-actions"><button class="zm-link" type="button" data-zm-action="product-detail" data-product="' + esc(item.id) + '">查看</button>' + actions + "</div></td></tr>";
    }).join("");
    return '<section class="page zm-store-page" data-zm-page="goods">' +
      '<div class="zm-toolbar"><div><h1>商品归属管理</h1><p>维护商城商品与租户、场景码的归属关系。</p></div><div class="zm-toolbar-actions"><button class="zm-btn zm-btn--primary" type="button" data-zm-action="sync-dialog">' + icon("rotate") + "同步商品</button></div></div>" +
      goodsFilter() +
      '<div class="zm-panel"><div class="zm-panel-head"><span class="zm-sync-time">最近同步时间 ' + esc(state.syncedAt) + "</span><span>共 " + products.length + " 件商品</span></div>" +
      (target ? '<div class="zm-target-bar"><span>已定位商品 <strong>' + esc(target.name) + '</strong></span><button class="zm-link" type="button" data-zm-action="clear-target">查看全部商品</button></div>' : "") +
      '<div class="zm-table-scroll"><table class="zm-table zm-table--goods"><thead><tr>' + headers.map(label => "<th>" + label + "</th>").join("") + "</tr></thead><tbody>" +
      (rows || '<tr><td colspan="' + headers.length + '" class="zm-empty">暂无符合条件的数据</td></tr>') +
      "</tbody></table></div></div>" +
      pager(products.length, "商品") +
      "</section>";
  }

  function orderActions(row) {
    if (!row.tenantId) return '<button class="zm-link" type="button" data-zm-action="order-bind-product" data-order="' + esc(row.key) + '">去绑定商品</button>';
    if (row.identityConflict) return '<button class="zm-link" type="button" data-zm-action="identity-review" data-order="' + esc(row.key) + '">复核身份冲突</button>';
    if (!row.patientId) return '<button class="zm-link" type="button" data-zm-action="associate" data-order="' + esc(row.key) + '">关联患者</button>';
    return "";
  }

  function ordersPage() {
    const orders = filteredOrders();
    const headers = ["订单号", "明细号", "归属状态", "归属租户", "商品名称", "患者姓名", "患者关联状态", "买家授权手机号", "支付时间", "实付金额", "退款金额", "净额", "退款结果", "归属项目", "场景码 ID", "操作"];
    const rows = orders.map(row => {
      const item = orderItem(row);
      const patient = orderPatient(row);
      const scene = orderScene(row);
      const refund = refundLabel(row);
      return "<tr>" +
        '<td class="zm-code">' + esc(row.tid) + '</td><td class="zm-code">' + esc(row.oid) + "</td>" +
        '<td><span class="zm-tag zm-tag--' + (row.tenantId ? "ok" : "warn") + '">' + (row.tenantId ? "已归属" : "待确认") + "</span></td>" +
        "<td>" + esc(tenantName(row.tenantId)) + "</td><td>" + esc(item ? item.name : "—") + "</td><td>" + esc(patient ? patient.name : "—") + "</td><td>" + patientTag(row) + "</td>" +
        "<td>" + phoneControl(row.buyerPhone) + '</td><td class="zm-time">' + esc(row.paidAt) + '</td><td class="zm-money">' + money(row.paid) + '</td><td class="zm-money">' + money(row.refund) + '</td><td class="zm-money zm-net">' + money(row.paid - row.refund) + "</td>" +
        "<td>" + (refund === "未退款" ? refund : '<span class="zm-tag zm-tag--warn">' + refund + "</span>") + "</td>" +
        "<td>" + esc(scene ? scene.project : "—") + '</td><td class="zm-code">' + esc(scene ? scene.id : "—") + "</td>" +
        '<td><div class="zm-row-actions"><button class="zm-link" type="button" data-zm-action="order-detail" data-order="' + esc(row.key) + '">查看</button>' + orderActions(row) + "</div></td></tr>";
    }).join("");
    return '<section class="page zm-store-page" data-zm-page="orders">' +
      '<div class="zm-toolbar"><div><h1>商品订单明细</h1><p>查看商城订单归属、退款和患者关联情况。</p></div></div>' +
      orderFilter() +
      '<div class="zm-panel"><div class="zm-panel-head"><span>商品订单明细</span><span>共 ' + orders.length + " 条</span></div>" +
      '<div class="zm-table-scroll"><table class="zm-table zm-table--orders"><thead><tr>' + headers.map(label => "<th>" + label + "</th>").join("") + "</tr></thead><tbody>" +
      (rows || '<tr><td colspan="' + headers.length + '" class="zm-empty">暂无符合条件的数据</td></tr>') +
      "</tbody></table></div></div>" +
      pager(orders.length, "条") +
      "</section>";
  }

  function pager(total, unit) {
    return '<div class="zm-pager"><span>共 ' + total + " " + unit + '数据</span><div class="zm-pages"><button class="zm-page" type="button" disabled aria-label="上一页">‹</button><button class="zm-page zm-page--active" type="button">1</button><button class="zm-page" type="button" disabled aria-label="下一页">›</button></div></div>';
  }

  function salesFilter() {
    const products = [];
    state.orders.forEach(row => {
      const item = orderItem(row);
      const name = item ? item.name : row.itemId;
      if (!products.some(entry => entry[0] === row.itemId)) products.push([row.itemId, name]);
    });
    return '<form class="zm-filter zm-filter--sales" data-zm-form="sales" aria-label="销售统计筛选">' +
      selectField("商品", "item", option("", "全部商品", !state.sales.item) + products.map(entry => option(entry[0], entry[1], state.sales.item === entry[0])).join("")) +
      selectField("归属租户", "tenant", option("", "全部租户", !state.sales.tenant) + tenants.map(tenant => option(tenant.id, tenant.name, state.sales.tenant === tenant.id)).join("")) +
      '<label class="zm-field zm-field--range"><span>支付日期</span><span class="zm-range"><input class="zm-control" type="date" name="from" aria-label="支付起日" value="' + esc(state.sales.from) + '" /><span>至</span><input class="zm-control" type="date" name="to" aria-label="支付止日" value="' + esc(state.sales.to) + '" /></span></label>' +
      '<div class="zm-filter-actions"><button class="zm-btn" type="button" data-zm-action="reset-sales">重置</button><button class="zm-btn zm-btn--primary" type="submit">查询</button></div>' +
      "</form>";
  }

  function filteredSalesOrders() {
    return state.orders.filter(row => {
      return (!state.sales.item || row.itemId === state.sales.item) &&
        (!state.sales.tenant || row.tenantId === state.sales.tenant) &&
        (!state.sales.from || row.paidAt.slice(0, 10) >= state.sales.from) &&
        (!state.sales.to || row.paidAt.slice(0, 10) <= state.sales.to);
    });
  }

  function salesPage() {
    const rows = filteredSalesOrders();
    const paid = rows.reduce((sum, row) => sum + Number(row.paid || 0), 0);
    const refund = rows.reduce((sum, row) => sum + Number(row.refund || 0), 0);
    const net = paid - refund;
    const count = rows.length;
    const average = count ? net / count : 0;
    const kpi = (label, value, note) => '<article class="zm-kpi"><span>' + label + "</span><strong>" + value + "</strong>" + (note ? "<small>" + note + "</small>" : "") + "</article>";

    const byDate = new Map();
    rows.forEach(row => {
      const day = row.paidAt.slice(0, 10);
      byDate.set(day, (byDate.get(day) || 0) + Number(row.paid || 0) - Number(row.refund || 0));
    });
    const series = [...byDate.entries()].sort((left, right) => left[0].localeCompare(right[0])).slice(-14);
    const peak = Math.max(1, ...series.map(entry => entry[1]));
    const bars = series.length
      ? series.map(([day, value]) => '<div class="zm-bar" title="' + esc(day) + " 净额 ¥" + value.toFixed(2) + '"><span class="zm-bar-value">¥' + Math.round(value) + '</span><span class="zm-bar-fill" style="height:' + Math.max(4, Math.round(value / peak * 100)) + '%"></span><small>' + esc(day.slice(5)) + "</small></div>").join("")
      : '<p class="zm-empty">暂无支付数据</p>';

    const byProduct = new Map();
    rows.forEach(row => {
      if (!byProduct.has(row.itemId)) byProduct.set(row.itemId, { item: orderItem(row), count: 0, paid: 0, refund: 0 });
      const entry = byProduct.get(row.itemId);
      entry.count += 1;
      entry.paid += Number(row.paid || 0);
      entry.refund += Number(row.refund || 0);
    });
    const ranking = [...byProduct.values()].map(entry => ({ ...entry, net: entry.paid - entry.refund })).sort((left, right) => right.net - left.net);
    const rankingRows = ranking.map(entry => '<tr><td>' + esc(entry.item ? entry.item.name : "—") + "</td><td>" + entry.count + '</td><td class="zm-money">' + money(entry.paid) + '</td><td class="zm-money">' + money(entry.refund) + '</td><td class="zm-money zm-net">' + money(entry.net) + "</td><td>" + (net > 0 ? (entry.net / net * 100).toFixed(1) : "0.0") + "%</td></tr>").join("");

    return '<section class="page zm-store-page" data-zm-page="sales">' +
      '<div class="zm-toolbar"><div><h1>商品销售统计</h1><p>按支付日期统计商城订单的实付、退款与净额。</p></div></div>' +
      salesFilter() +
      '<div class="zm-sales-body">' +
      '<div class="zm-sales-kpis">' + kpi("实付金额", money(paid)) + kpi("退款金额", money(refund)) + kpi("净额", money(net), "实付 − 退款") + kpi("订单数", count + " 笔") + kpi("客单价", money(average), "按净额计算") + "</div>" +
      '<div class="zm-panel zm-chart-panel"><div class="zm-panel-head"><span>按支付日期净额</span><span>最近 ' + series.length + " 天</span></div><div class=\"zm-chart\">" + bars + "</div></div>" +
      '<div class="zm-panel"><div class="zm-panel-head"><span>商品销售排行</span><span>共 ' + ranking.length + ' 件商品</span></div><div class="zm-table-scroll"><table class="zm-table zm-table--sales"><thead><tr><th>商品名称</th><th>订单数</th><th>实付金额</th><th>退款金额</th><th>净额</th><th>净额占比</th></tr></thead><tbody>' + (rankingRows || '<tr><td colspan="6" class="zm-empty">暂无符合条件的数据</td></tr>') + "</tbody></table></div></div>" +
      "</div></section>";
  }

  function field(label, value, extra) {
    return '<div class="zm-detail-field"><span>' + label + (extra || "") + "</span><strong>" + (value || "—") + "</strong></div>";
  }

  function productDetailModal() {
    const item = productById(state.modalProductId);
    if (!item) return "";
    const list = (item.sceneIds || []).map(sceneById).filter(Boolean);
    const bindButton = !item.tenantId
      ? '<button class="zm-btn zm-btn--primary" type="button" data-zm-action="bind-tenant" data-product="' + esc(item.id) + '">绑定租户</button>'
      : '<button class="zm-btn zm-btn--primary" type="button" data-zm-action="bind-scenes" data-product="' + esc(item.id) + '">绑定场景码</button>';
    return modalShell("商品详情",
      '<div class="zm-detail-head"><span class="zm-tile">购</span><div><h3>' + esc(item.name) + "</h3><p>" + esc(item.source) + " · " + esc(item.shopName) + "</p></div>" + bindingTag(item) + "</div>" +
      '<section class="zm-dialog-section"><h3>基础信息</h3><div class="zm-detail-grid">' +
      field("原商品 ID", esc(item.externalId)) + field("商家编码", esc(item.code)) + field("销售价", money(item.price)) +
      field("库存", fmt(item.stock)) + field("商品状态", statusTag(item.status)) + field("商品创建时间", esc(item.createdAt)) +
      field("商品类型", esc(item.type)) + field("商品分组", esc(item.group)) + field("商品类目", esc(item.category)) +
      field("商城销量", fmt(item.sales)) + field("商品访客数", fmt(item.visitors)) + field("商品浏览量", fmt(item.views)) +
      "</div></section>" +
      '<section class="zm-dialog-section"><h3>归属信息</h3><div class="zm-detail-grid">' +
      field("绑定租户", esc(tenantName(item.tenantId))) + field("绑定状态", bindingTag(item)) + field("最近同步时间", esc(item.syncedAt)) +
      '</div><div class="zm-detail-scenes"><span>绑定场景码</span>' + (list.length ? '<span class="zm-chip-list">' + list.map(scene => '<span class="zm-chip">' + esc(scene.name) + " · " + esc(scene.id) + "</span>").join("") + "</span>" : '<span class="zm-muted">暂未绑定场景码</span>') + "</div>" +
      (bindingOf(item) === "tenant" ? '<p class="zm-note">该商品已绑定租户，还需绑定场景码后才会生成推广链接。</p>' : "") + "</section>",
      bindButton);
  }

  function bindTenantModal() {
    const item = productById(state.bindProductId);
    if (!item) return "";
    const pending = state.orders.filter(row => row.itemId === item.id && !row.tenantId).length;
    return modalShell("绑定租户",
      '<form id="zm-bind-tenant-form" class="zm-dialog-form"><input type="hidden" name="productId" value="' + esc(item.id) + '" /><h3 class="zm-dialog-product">' + esc(item.name) + "</h3>" +
      '<label class="zm-field"><span><b class="zm-required">*</b>绑定租户</span><select class="zm-control" name="tenantId" required><option value="">请选择租户</option>' + tenants.map(tenant => '<option value="' + esc(tenant.id) + '">' + esc(tenant.name) + "</option>").join("") + "</select></label>" +
      '<p class="zm-warning">' + icon("shield-halved") + "租户绑定后不可更改或解绑，请核对商品与租户后再确认。</p>" +
      '<p class="zm-backfill" data-zm-backfill hidden>' + (pending ? "保存后，" + pending + " 笔历史待确认明细将计入所选租户，保留原支付时间。" : "") + "</p></form>",
      '<button class="zm-btn" type="button" data-zm-action="close">取消</button><button class="zm-btn zm-btn--primary" type="submit" form="zm-bind-tenant-form">确认绑定</button>');
  }

  function bindScenesModal() {
    const item = productById(state.bindProductId);
    if (!item) return "";
    const candidates = scenes.filter(scene => scene.tenantId === item.tenantId && scene.enabled);
    const selected = candidates.filter(scene => state.bindScenes.has(scene.id));
    return modalShell("绑定场景码",
      '<form id="zm-bind-scenes-form" class="zm-dialog-form"><input type="hidden" name="productId" value="' + esc(item.id) + '" /><h3 class="zm-dialog-product">' + esc(item.name) + "</h3>" +
      '<p class="zm-tenant-line">绑定租户　<strong>' + esc(tenantName(item.tenantId)) + "</strong></p>" +
      '<div class="zm-scene-picker"><span class="zm-scene-label">启用场景码（可多选）</span>' +
      '<div class="zm-selected-chips" data-zm-selected>' + selected.map(scene => '<span class="zm-chip">' + esc(scene.name) + '<button type="button" data-zm-action="remove-scene" data-scene="' + esc(scene.id) + '" aria-label="移除' + esc(scene.name) + '">×</button></span>').join("") + "</div>" +
      '<div class="zm-scene-search">' + icon("magnifying-glass") + '<input type="search" placeholder="搜索场景名称或场景码 ID" autocomplete="off" data-zm-scene-search />' + "</div>" +
      '<div class="zm-scene-options" role="group" aria-label="启用场景码">' + (candidates.map(scene => '<label class="zm-scene-option" data-zm-scene-text="' + esc(scene.name + " " + scene.id) + '"><input type="checkbox" value="' + esc(scene.id) + '" data-zm-scene-option' + (state.bindScenes.has(scene.id) ? " checked" : "") + ' /><span><strong>' + esc(scene.name) + "</strong><small>" + esc(scene.id) + " · " + esc(scene.project) + "</small></span></label>").join("") || '<p class="zm-empty">该租户暂无启用的场景码。</p>') + "</div></div>" +
      '<p class="zm-scene-count" data-zm-scene-count>已选 ' + selected.length + " 个场景</p>" +
      '<p class="zm-note">保存后为所选场景生成商品推广链接。</p></form>',
      '<button class="zm-btn" type="button" data-zm-action="close">取消</button><button class="zm-btn zm-btn--primary" type="submit" form="zm-bind-scenes-form"' + (selected.length ? "" : " disabled") + ">保存场景码</button>");
  }

  function syncModal() {
    const shops = [];
    state.products.forEach(item => {
      if (!shops.some(entry => entry[0] === item.shopId)) shops.push([item.shopId, item.shopName]);
    });
    return modalShell("同步商品",
      '<form id="zm-sync-form" class="zm-dialog-form"><label class="zm-field"><span>同步范围</span><select class="zm-control" name="shop"><option value="">全部已接入店铺</option>' + shops.map(entry => '<option value="' + esc(entry[0]) + '">' + esc(entry[1]) + "</option>").join("") + "</select></label>" +
      '<p class="zm-note">' + icon("rotate") + "按商品来源、店铺 ID 和原商品 ID 更新商品资料，保留后台已配置的租户和场景码绑定。</p></form>",
      '<button class="zm-btn" type="button" data-zm-action="close">取消</button><button class="zm-btn zm-btn--primary" type="submit" form="zm-sync-form">开始同步</button>');
  }

  function orderDetailModal() {
    const row = state.orders.find(item => item.key === state.detailOrderKey);
    if (!row) return "";
    const item = orderItem(row);
    const patient = orderPatient(row);
    const scene = orderScene(row);
    const refund = refundLabel(row);
    const afterSales = (row.afterSales || []).length
      ? '<section class="zm-dialog-section"><h3>售后记录</h3><ul class="zm-after-sales">' + row.afterSales.map(record => '<li><span>售后单号 <strong>' + esc(record.id) + '</strong></span><span class="zm-tag zm-tag--' + (record.status === "SUCCESS" ? "ok" : "warn") + '">' + esc({ WAIT_SELLER_AGREE: "待商家处理", WAIT_BUYER_RETURN_GOODS: "待买家退货", WAIT_SELLER_CONFIRM_GOODS: "待商家确认收货", SUCCESS: "退款成功" }[record.status] || record.status) + "</span><small>更新时间 " + esc(record.updatedAt) + "</small></li>").join("") + "</ul></section>"
      : '<section class="zm-dialog-section"><h3>售后记录</h3><p class="zm-muted">暂无售后记录</p></section>';
    const control = !row.patientId && row.tenantId && !row.identityConflict
      ? '<button class="zm-btn zm-btn--primary" type="button" data-zm-action="associate" data-order="' + esc(row.key) + '">关联患者</button>'
      : row.identityConflict
        ? '<button class="zm-btn zm-btn--primary" type="button" data-zm-action="identity-review" data-order="' + esc(row.key) + '">复核身份冲突</button>'
        : "";
    return modalShell("商品订单明细",
      '<div class="zm-detail-head"><span class="zm-tile">单</span><div><h3>' + esc(item ? item.name : "未知商品") + "</h3><p>" + esc(row.tid) + " · " + esc(row.oid) + '</p></div><span class="zm-tag zm-tag--' + (row.tenantId ? "ok" : "warn") + '">' + (row.tenantId ? "已归属" : "待确认") + "</span></div>" +
      '<section class="zm-dialog-section"><h3>交易信息</h3><div class="zm-detail-grid">' +
      field("订单号", esc(row.tid)) + field("明细号", esc(row.oid)) + field("原商品 ID", esc(item ? item.externalId : "—")) +
      field("商品来源", esc(item ? item.source : "—")) + field("店铺名称", esc(item ? item.shopName : "—")) + field("支付时间", esc(row.paidAt)) +
      field("买家授权手机号", phoneControl(row.buyerPhone)) + field("关联患者", esc(patient ? patient.name : "—")) + field("患者手机号", patient ? phoneControl(patient.phone) : "—") +
      field("患者关联状态", patientTag(row)) + field("实付金额", money(row.paid)) + field("退款金额", money(row.refund)) +
      field("净额", "<strong>" + money(row.paid - row.refund) + "</strong>") + field("退款结果", refund) + field("注册激活", row.activationRequired ? (row.refund >= row.paid ? "未激活，订单已退款" : "待注册激活") : "无需激活") +
      "</div></section>" +
      '<section class="zm-dialog-section"><h3>归属信息</h3><div class="zm-detail-grid">' +
      field("归属租户", esc(tenantName(row.tenantId))) + field("场景归属规则", row.tenantId ? "首次注册场景码" : "下单时商品未绑定租户", row.tenantId ? "<small>场景取付款时该患者在租户内的首次注册场景码。</small>" : "<small>绑定商品租户后可补归属。</small>") +
      field("归属项目", esc(scene ? scene.project : "—")) + field("归属场景名称", esc(scene ? scene.name : "—")) + field("场景码 ID", esc(scene ? scene.id : "—")) + field("推广场景码 ID", esc(row.promotionSceneId || "—")) +
      "</div>" + (row.manualAssociation ? '<p class="zm-note">关联操作人 ' + esc(row.manualAssociation.operator) + " · " + esc(row.manualAssociation.operatedAt) + " · " + esc(row.manualAssociation.note) + "</p>" : "") + "</section>" +
      (row.identityConflict ? '<section class="zm-dialog-section"><h3>身份冲突</h3><p>支付时有赞账号绑定的患者与买家授权手机号对应的患者不一致，请由平台管理员核实实际服务对象。</p><button class="zm-link" type="button" data-zm-action="identity-review" data-order="' + esc(row.key) + '">查看复核依据</button></section>' : "") +
      afterSales,
      '<button class="zm-btn" type="button" data-zm-action="close">关闭</button>' + control);
  }

  function associateModal() {
    const row = state.orders.find(item => item.key === state.associationOrderKey);
    if (!row) return "";
    const candidates = patients.filter(patient => patient.tenantId === row.tenantId);
    return modalShell("关联患者",
      '<form id="zm-associate-form" class="zm-dialog-form"><input type="hidden" name="orderKey" value="' + esc(row.key) + '" />' +
      '<div class="zm-association-summary"><span>订单 ' + esc(row.tid) + " · " + esc(row.oid) + "</span><strong>" + esc(orderItem(row) ? orderItem(row).name : "") + "</strong><small>归属租户 " + esc(tenantName(row.tenantId)) + "</small></div>" +
      '<label class="zm-field"><span><b class="zm-required">*</b>关联患者</span><select class="zm-control" name="patientId" required><option value="">请选择本租户患者</option>' + candidates.map(patient => '<option value="' + esc(patient.id) + '">' + esc(patient.name) + " · " + esc(maskPhone(patient.phone)) + "</option>").join("") + "</select></label>" +
      '<label class="zm-field"><span><b class="zm-required">*</b>关联依据</span><input class="zm-control" name="note" required maxlength="120" placeholder="例如已核对为家属代购" /></label></form>',
      '<button class="zm-btn" type="button" data-zm-action="close">取消</button><button class="zm-btn zm-btn--primary" type="submit" form="zm-associate-form">保存关联</button>');
  }

  function identityModal() {
    const row = state.orders.find(item => item.key === state.identityOrderKey);
    if (!row || !row.identityEvidence) return "";
    const evidence = row.identityEvidence;
    return modalShell("复核身份冲突",
      '<p class="zm-identity-intro">有赞账号 <strong>' + esc(row.buyerAccountId) + "</strong> 下出现两条不同的患者身份，请确认本单实际服务对象。</p>" +
      '<div class="zm-identity-compare"><article><span>支付时绑定的患者</span><strong>' + esc(evidence.bindingPatient) + "</strong><small>" + esc(maskPhone(evidence.bindingPhone)) + '</small></article><span class="zm-vs">VS</span><article><span>买家手机号匹配的患者</span><strong>' + esc(evidence.phonePatient) + "</strong><small>" + esc(maskPhone(evidence.phonePhone)) + "</small></article></div>" +
      '<p class="zm-note">确认后将本单关联至手机号匹配患者，并保留本次复核记录。</p>',
      '<button class="zm-btn" type="button" data-zm-action="close">暂不处理</button><button class="zm-btn zm-btn--primary" type="button" data-zm-action="resolve-identity" data-order="' + esc(row.key) + '">以手机号匹配患者为准</button>');
  }

  function modalShell(title, body, footer) {
    return '<div class="zm-modal" data-zm-modal><section class="zm-dialog" role="dialog" aria-modal="true" aria-label="' + esc(title) + '">' +
      '<header class="zm-dialog-header"><h2>' + esc(title) + '</h2><button class="zm-dialog-close" type="button" data-zm-action="close" aria-label="关闭">×</button></header>' +
      '<div class="zm-dialog-body">' + body + "</div>" +
      '<footer class="zm-dialog-footer">' + footer + "</footer></section></div>";
  }

  function modalHTML() {
    switch (state.modal) {
      case "product": return productDetailModal();
      case "bind-tenant": return bindTenantModal();
      case "bind-scenes": return bindScenesModal();
      case "sync": return syncModal();
      case "order": return orderDetailModal();
      case "associate": return associateModal();
      case "identity": return identityModal();
      default: return "";
    }
  }

  function render() {
    if (!host) return;
    host.innerHTML = (state.route === "orders" ? ordersPage() : state.route === "sales" ? salesPage() : goodsPage()) + modalHTML() + '<div class="zm-toast-host" aria-live="polite"></div>';
    if (state.modal) {
      const focusTarget = host.querySelector(".zm-dialog input, .zm-dialog select, .zm-dialog button");
      if (focusTarget) window.setTimeout(() => focusTarget.focus(), 0);
    }
  }

  function notify(message) {
    const stack = host ? host.querySelector(".zm-toast-host") : null;
    if (!stack) return;
    const toast = document.createElement("div");
    toast.className = "zm-toast";
    toast.textContent = message;
    stack.appendChild(toast);
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 2400);
  }

  function closeModal() {
    state.modal = "";
    render();
  }

  function syncSceneUI() {
    const selected = scenes.filter(scene => state.bindScenes.has(scene.id));
    const chipHost = host.querySelector("[data-zm-selected]");
    if (chipHost) chipHost.innerHTML = selected.map(scene => '<span class="zm-chip">' + esc(scene.name) + '<button type="button" data-zm-action="remove-scene" data-scene="' + esc(scene.id) + '" aria-label="移除' + esc(scene.name) + '">×</button></span>').join("");
    const count = host.querySelector("[data-zm-scene-count]");
    if (count) count.textContent = "已选 " + selected.length + " 个场景";
    const save = host.querySelector('[type="submit"][form="zm-bind-scenes-form"]');
    if (save) save.disabled = !selected.length;
  }

  function onClick(event) {
    const actionTarget = event.target.closest("[data-zm-action]");
    const backdrop = event.target.closest("[data-zm-modal]");
    if (backdrop && event.target === backdrop) { closeModal(); return; }
    if (!actionTarget) return;
    const action = actionTarget.dataset.zmAction;
    switch (action) {
      case "close": closeModal(); break;
      case "sync-dialog": state.modal = "sync"; render(); break;
      case "reset-goods":
        Object.assign(state.goods, { query: "", platform: "", shop: "", status: "", binding: "", tenant: "", target: "" });
        render();
        break;
      case "reset-orders":
        Object.assign(state.order, { query: "", item: "", tenant: "", status: "", scene: "", patientBinding: "", refund: "", from: "", to: "" });
        render();
        break;
      case "reset-sales":
        Object.assign(state.sales, { item: "", tenant: "", from: "", to: "" });
        render();
        break;
      case "clear-target": state.goods.target = ""; render(); break;
      case "product-detail": state.modalProductId = actionTarget.dataset.product; state.modal = "product"; render(); break;
      case "bind-tenant": {
        const item = productById(actionTarget.dataset.product);
        if (!item || item.tenantId) break;
        state.bindProductId = item.id;
        state.modal = "bind-tenant";
        render();
        break;
      }
      case "bind-scenes": {
        const item = productById(actionTarget.dataset.product);
        if (!item || !item.tenantId) break;
        state.bindProductId = item.id;
        state.bindScenes = new Set(item.sceneIds || []);
        state.modal = "bind-scenes";
        render();
        break;
      }
      case "remove-scene":
        state.bindScenes.delete(actionTarget.dataset.scene);
        syncSceneUI();
        break;
      case "order-detail": state.detailOrderKey = actionTarget.dataset.order; state.modal = "order"; render(); break;
      case "order-bind-product": {
        const row = state.orders.find(item => item.key === actionTarget.dataset.order);
        if (!row) break;
        state.goods.target = row.itemId;
        Object.assign(state.goods, { query: "", platform: "", shop: "", status: "", binding: "", tenant: "" });
        state.modal = "";
        navigateTo("goods");
        break;
      }
      case "associate": state.associationOrderKey = actionTarget.dataset.order; state.modal = "associate"; render(); break;
      case "identity-review": state.identityOrderKey = actionTarget.dataset.order; state.modal = "identity"; render(); break;
      case "resolve-identity": {
        const row = state.orders.find(item => item.key === actionTarget.dataset.order);
        if (!row || !row.identityEvidence) break;
        const patient = patients.find(item => item.phone === row.identityEvidence.phonePhone);
        if (patient) row.patientId = patient.id;
        row.identityConflict = false;
        row.manualAssociation = { operator: "管理员", operatedAt: now(), note: "身份冲突复核：以买家授权手机号匹配患者为准" };
        state.modal = "";
        notify("身份冲突已复核，订单患者已更新");
        render();
        break;
      }
      case "reveal-phone": {
        const show = actionTarget.getAttribute("aria-pressed") === "false";
        const number = actionTarget.closest(".zm-phone").querySelector(".zm-phone-number");
        number.textContent = show ? actionTarget.dataset.phone : maskPhone(actionTarget.dataset.phone);
        actionTarget.setAttribute("aria-pressed", String(show));
        actionTarget.textContent = show ? "隐藏" : "查看";
        break;
      }
      default: break;
    }
  }

  function onSubmit(event) {
    const form = event.target;
    if (!form.matches("form")) return;
    event.preventDefault();
    const data = new FormData(form);
    if (form.dataset.zmForm === "goods") {
      Object.assign(state.goods, {
        query: String(data.get("query") || ""),
        platform: String(data.get("platform") || ""),
        shop: String(data.get("shop") || ""),
        status: String(data.get("status") || ""),
        binding: String(data.get("binding") || ""),
        tenant: String(data.get("tenant") || ""),
        target: ""
      });
      render();
      return;
    }
    if (form.dataset.zmForm === "sales") {
      Object.assign(state.sales, {
        item: String(data.get("item") || ""),
        tenant: String(data.get("tenant") || ""),
        from: String(data.get("from") || ""),
        to: String(data.get("to") || "")
      });
      render();
      return;
    }
    if (form.dataset.zmForm === "orders") {      Object.assign(state.order, {
        query: String(data.get("query") || ""),
        item: String(data.get("item") || ""),
        tenant: String(data.get("tenant") || ""),
        status: String(data.get("status") || ""),
        scene: String(data.get("scene") || ""),
        patientBinding: String(data.get("patientBinding") || ""),
        refund: String(data.get("refund") || ""),
        from: String(data.get("from") || ""),
        to: String(data.get("to") || "")
      });
      render();
      return;
    }
    if (form.id === "zm-bind-tenant-form") {
      const item = productById(String(data.get("productId") || ""));
      const tenantId = String(data.get("tenantId") || "");
      if (!item || item.tenantId || !tenants.some(tenant => tenant.id === tenantId)) return;
      item.tenantId = tenantId;
      const pending = state.orders.filter(row => row.itemId === item.id && !row.tenantId);
      pending.forEach(row => { row.tenantId = tenantId; });
      state.modal = "";
      notify("租户绑定已保存" + (pending.length ? "，并补归属 " + pending.length + " 笔订单明细" : ""));
      render();
      return;
    }
    if (form.id === "zm-bind-scenes-form") {
      const item = productById(String(data.get("productId") || ""));
      if (!item || !item.tenantId) return;
      const candidates = scenes.filter(scene => scene.tenantId === item.tenantId && scene.enabled);
      const sceneIds = candidates.map(scene => scene.id).filter(id => state.bindScenes.has(id));
      if (!sceneIds.length) { notify("请选择当前租户下已启用的场景码"); return; }
      item.sceneIds = sceneIds;
      state.modal = "";
      notify("场景码已保存，已生成 " + sceneIds.length + " 个推广链接");
      render();
      return;
    }
    if (form.id === "zm-sync-form") {
      const shopId = String(data.get("shop") || "");
      const syncedAt = now();
      const matches = state.products.filter(item => !shopId || item.shopId === shopId);
      matches.forEach(item => { item.syncedAt = syncedAt; });
      const knownUpgrade = state.products.some(item => item.id === "YZ-UPGRADE-299");
      if (!knownUpgrade) {
        state.products.unshift({ id: "YZ-UPGRADE-299", name: "陪诊服务升级包", source: "有赞", platform: "youzan", shopName: "卓睦陪诊服务店", shopId: "YZ-SHOP-02", externalId: "YZ-UPGRADE-299", code: "PSP-PZ-002", price: 299, stock: 120, status: "warehouse", tenantId: "", sceneIds: [], createdAt: syncedAt, type: "服务商品", group: "陪诊服务", category: "医疗服务", displayOrder: 3, sales: 0, visitors: 0, views: 0, syncedAt });
      }
      state.syncedAt = syncedAt;
      state.modal = "";
      notify("同步完成，新增 " + (knownUpgrade ? 0 : 1) + " 件，更新 " + matches.length + " 件");
      render();
      return;
    }
    if (form.id === "zm-associate-form") {
      const row = state.orders.find(item => item.key === String(data.get("orderKey") || ""));
      const patient = patients.find(item => item.id === String(data.get("patientId") || "") && row && item.tenantId === row.tenantId);
      const note = String(data.get("note") || "").trim();
      if (!row || !patient || !note) { notify("请选择患者并填写关联依据"); return; }
      row.patientId = patient.id;
      row.identityConflict = false;
      row.manualAssociation = { operator: "管理员", operatedAt: now(), note };
      state.modal = "";
      notify("患者已关联");
      render();
    }
  }

  function onChange(event) {
    if (event.target.matches("[data-zm-scene-option]")) {
      if (event.target.checked) state.bindScenes.add(event.target.value);
      else state.bindScenes.delete(event.target.value);
      syncSceneUI();
      return;
    }
    if (event.target.name === "tenantId") {
      const form = event.target.form;
      const item = productById(form && form.elements.productId ? form.elements.productId.value : "");
      const preview = form ? form.querySelector("[data-zm-backfill]") : null;
      const tenant = tenants.find(entry => entry.id === event.target.value);
      const pending = state.orders.filter(row => row.itemId === (item ? item.id : "") && !row.tenantId).length;
      if (preview) {
        preview.hidden = !tenant || !pending;
        preview.textContent = tenant && pending ? "保存后，" + pending + " 笔历史待确认明细将计入「" + tenant.name + "」，保留原支付时间。" : "";
      }
    }
  }

  function onInput(event) {
    if (event.target.matches("[data-zm-scene-search]")) {
      const query = event.target.value.trim().toLowerCase();
      host.querySelectorAll("[data-zm-scene-text]").forEach(option => {
        option.hidden = Boolean(query) && option.dataset.zmSceneText.toLowerCase().indexOf(query) < 0;
      });
    }
  }

  function bindEvents(node) {
    if (node.dataset.zmBound === "true") return;
    node.dataset.zmBound = "true";
    node.addEventListener("click", onClick);
    node.addEventListener("submit", onSubmit);
    node.addEventListener("change", onChange);
    node.addEventListener("input", onInput);
  }

  function navigateTo(route) {
    const hash = "#" + route;
    if (window.location.hash === hash) {
      render();
      return;
    }
    window.location.hash = route;
    render();
  }

  function mount(node, route) {
    host = node;
    state.route = route === "mall-orders" || route === "orders" ? "orders" : route === "mall-sales" || route === "sales" ? "sales" : "goods";
    node.dataset.zmMounted = "true";
    node.dataset.zmRoute = state.route;
    bindEvents(node);
    render();
  }

  function findHost() {
    const node = document.getElementById("store-mall-host");
    if (!node) return null;
    const mode = node.dataset.storeMode === "orders" ? "orders" : node.dataset.storeMode === "sales" ? "sales" : "goods";
    if (node.dataset.zmMounted !== "true" || node.dataset.zmRoute !== mode) mount(node, mode);
    return node;
  }

  let scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(function () {
      scheduled = false;
      findHost();
    });
  }

  window.ZMStoreMall = { mount: mount, render: render, state: state };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", schedule);
  } else {
    schedule();
  }
  if (window.MutationObserver) {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  }
  window.addEventListener("hashchange", schedule);
})();
