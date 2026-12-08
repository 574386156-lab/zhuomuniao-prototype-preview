(() => {
  'use strict';

  const glucose = {fasting: '空腹', breakfast: '早餐后2小时', lunch: '午餐后2小时', dinner: '晚餐后2小时', bedtime: '睡前', random: '随机'};
  const lipidNames = {tc: '总胆固醇', tg: '甘油三酯', ld: '低密度脂蛋白', hd: '高密度脂蛋白'};
  const metrics = {
    pressure: {title:'血压', unit:'mmHg', mark:'♥', series:{sys:'收缩压', dia:'舒张压'}, sample:[122,78], refs:[140,90]},
    glucose: {title:'血糖', unit:'mmol/L', mark:'◇', series:glucose, sample:[5.6,7.2,6.9,7.1,6.6,6.2], refs:[3.9], multi:true},
    lipids: {title:'血脂', unit:'mmol/L', mark:'▤', series:{tc:'TC', tg:'TG', ld:'LDL-C', hd:'HDL-C'}, sample:[4.5,1.3,2.6,1.3], refs:[5.2,1.7,3.4,1], multi:true},
    urate: {title:'尿酸', unit:'μmol/L', mark:'◈', series:{value:'尿酸值'}, sample:[368]},
    temperature: {title:'体温', unit:'℃', mark:'♨', series:{value:'体温值'}, sample:[36.6], refs:[37.3]},
    respiration: {title:'呼吸', unit:'次/分', mark:'≈', series:{value:'呼吸频率'}, sample:[17], refs:[12,20], whole:true},
    pulse: {title:'脉搏', unit:'次/分', mark:'∿', series:{value:'脉搏'}, sample:[75], refs:[60,100], whole:true},
  };
  const metricKeys = Object.keys(metrics);
  const palette = ['#2a927c','#d0884e','#467fac','#875f9b','#8f6a38','#aa6377'];
  const meals = ['早餐','午餐','晚餐','早加餐','午加餐','晚加餐'];
  const nutrition = [['carbs','碳水',4],['protein','蛋白质',4],['fat','脂肪',9]];
  const dayLength = 86400000;
  const cache = new Map();
  const views = new Map();
  const dateOnly = value => new Date(value + 'T12:00:00');
  const localDate = (date = new Date()) =>
    date.getFullYear() + '-' + String(date.getMonth()+1).padStart(2,'0') + '-' + String(date.getDate()).padStart(2,'0');
  const shifted = (value, offset) => {
    const date = dateOnly(value);
    date.setDate(date.getDate()+offset);
    return localDate(date);
  };
  const shortDate = value => value.slice(5);
  const fullDate = value => value.split('-').map(Number).map((part,index)=>part+['年','月','日'][index]).join('');
  const patientKey = state => String(state.pid || 'guest');
  const keyFor = state => 'prototype-patient-miniapp-health-v1:' + patientKey(state);
  const number = value => String(Number(Number(value).toFixed(2)));
  const text = (api, value) => api.escape(String(value ?? ''));
  const measurementPatient = state => ({
    ...(state.pid === 'patient-demo-1' ? {height:169, weight:67, measuredAt:shifted(localDate(),-1)} : {}),
    ...state.profile,
  });

  function initialData(state) {
    const data = {order:metricKeys.slice(), readings:{}, energy:{}};
    if (!state.services.length || state.pid !== 'patient-demo-1') return data;
    const today = localDate();
    const glucoseSamples = [[5.4,6.8],[5.5,7],[5.6,7.2]];
    for (const [id, metric] of Object.entries(metrics)) {
      data.readings[id] = {};
      for (const [index, offset] of [-6,-3,-1].entries()) {
        const values = Object.keys(metric.series).map((key,field)=>[
          key, id === 'glucose' ? glucoseSamples[index][field] :
            Number((metric.sample[field] * (1 + (index-2)*.02)).toFixed(id === 'pressure' || metric.whole || id === 'urate' ? 0 : 1))
        ]).filter(([,value])=>value !== undefined);
        data.readings[id][shifted(today,offset)] = Object.fromEntries(values);
      }
    }
    data.energy[today] = {
      food:[
        {id:'demo-1', meal:'早餐', name:'全麦吐司', amount:'2 片', kcal:160, macros:{carbs:28,protein:6,fat:2.7}},
        {id:'demo-2', meal:'早餐', name:'牛奶', amount:'1 杯', kcal:112, macros:{carbs:9,protein:7.2,fat:5.2}},
        {id:'demo-3', meal:'午餐', name:'鸡肉蔬菜饭', amount:'1 份', kcal:425, macros:{carbs:62,protein:26,fat:8.1}},
      ],
      sports:[{name:'快走', minutes:30, kcal:120}],
    };
    return data;
  }

  function store(state) {
    const key = keyFor(state);
    if (cache.has(key)) return cache.get(key);
    let data;
    try { data = JSON.parse(localStorage.getItem(key)); } catch {}
    if (!data || !Array.isArray(data.order) || !data.readings || !data.energy) {
      data = initialData(state);
      if (!state.services.length) return data;
    }
    cache.set(key,data);
    return data;
  }

  function persist(state) {
    try { localStorage.setItem(keyFor(state),JSON.stringify(store(state))); } catch {}
  }

  function view(state) {
    const key = patientKey(state);
    if (!views.has(key)) views.set(key,{metric:'pressure',period:'week',offset:0,series:{},date:localDate(),month:localDate().slice(0,7)});
    return views.get(key);
  }

  function latest(data,id) {
    const records = data.readings[id] || {};
    const date = Object.keys(records).sort().at(-1);
    return date ? {date, values:records[date]} : null;
  }

  function dailyEnergy(data,date) {
    return data.energy[date] || {food:[],sports:[]};
  }

  function totals(data,date) {
    const {food,sports} = dailyEnergy(data,date);
    return [
      food.length ? food.reduce((sum,item)=>sum+item.kcal,0) : null,
      sports.length ? sports.reduce((sum,item)=>sum+item.kcal,0) : null,
    ];
  }

  function basal(state) {
    const patient = measurementPatient(state);
    const age = Number(patient.age);
    const height = Number(patient.height);
    const weight = Number(patient.weight);
    const gender = patient.sex || patient.gender;
    if (!(age>0 && height>0 && weight>0) || !['男','女','male','female'].includes(gender)) return null;
    return Math.round(10*weight + 6.25*height - 5*age + (['男','male'].includes(gender) ? 5 : -161));
  }

  function readingValue(id,row) {
    if (!row) return '--';
    const {values} = row;
    if (id === 'pressure') return values.sys + '/' + values.dia;
    if (id === 'lipids') {
      const checks = {tc:value=>value<5.2, tg:value=>value<1.7, ld:value=>value<3.4, hd:value=>value>=1};
      const entries = Object.entries(values);
      const high = entries.filter(([key,value])=>!checks[key](value)).length;
      return high ? high + ' 项异常' : entries.length + ' 项在参考范围';
    }
    return Object.values(values).at(-1);
  }

  function readingStatus(id,key,value,state) {
    const gender = measurementPatient(state).sex || measurementPatient(state).gender;
    const bounds = {
      pressure:key==='sys'?[0,140]:[0,90],
      glucose:[3.9,{fasting:6.1,bedtime:7.8,random:11.1}[key]||7.8],
      lipids:{tc:[0,5.2],tg:[0,1.7],ld:[0,3.4],hd:[1,Infinity]}[key],
      urate:['男','male'].includes(gender)?[0,420]:['女','female'].includes(gender)?[0,360]:null,
      temperature:[36,37.2],respiration:[12,20],pulse:[60,100],
    }[id];
    if (!bounds || !Number.isFinite(value)) return '';
    const upperExcluded = id==='pressure'||id==='lipids'||id==='urate';
    return value<bounds[0]?'偏低':(upperExcluded?value>=bounds[1]:value>bounds[1])?'偏高':'参考范围内';
  }

  function rowStatus(id,row,state) {
    if (!row || id === 'lipids') return '';
    const entries = Object.entries(row.values);
    if (id === 'pressure') return entries.some(([key,value])=>readingStatus(id,key,value,state)==='偏高')?'偏高':'参考范围内';
    return readingStatus(id,...entries.at(-1),state);
  }

  function badge(status) {
    return status ? '<span class="pm-health-status'+(status.startsWith('偏')?' is-outside':'')+'">'+status+'</span>' : '';
  }

  function glyph(value) {
    return '<span class="pm-health-glyph" aria-hidden="true">' + value + '</span>';
  }

  function button(action,label,value='',attrs='') {
    return '<button type="button" data-health-action="' + action + '" data-health-value="' + value + '" ' + attrs + '>' + label + '</button>';
  }

  function energyStrip(values,overview=false) {
    const names = overview ? ['摄入量','运动消耗量','基础代谢'] : ['饮食','运动','基础代谢'];
    return names.map((name,index)=>
      '<span><small>' + name + '</small><strong>' + (values[index] ?? (index === 2 ? '待完善' : '待记录')) +
      '</strong>' + (values[index] == null ? '' : '<small class="pm-health-unit"> 千卡</small>') + '</span>').join('');
  }

  let draggedMetric = '';
  function home(state,api) {
    const joined = state.services.length > 0;
    const data = store(state);
    const patient = joined ? measurementPatient(state) : {};
    const height = Number(patient.height) || null;
    const weight = Number(patient.weight) || null;
    const bmi = height && weight ? Number((weight / (height/100)**2).toFixed(1)) : null;
    const body = [[bmi,'kg/m²','BMI'],[height,'cm','身高'],[weight,'kg','体重']];
    const bodyStatus = bmi == null ? '暂无数据' : bmi < 18.5 ? '偏瘦' : bmi < 24 ? '正常' : bmi < 28 ? '超重' : '肥胖';
    const energy = joined ? [...totals(data,localDate()),basal(state)] : [null,null,null];
    const ordered = data.order.filter(id=>Object.hasOwn(metrics,id));
    return '<section class="pm-health-home"><header class="pm-health-heading"><h2>健康指标</h2>' +
      (joined ? button('toggle-order','调整顺序','','class="pm-health-link"') : '') +
      '</header><section class="pm-health-card pm-health-body"><div class="pm-health-between"><h3>身材管理</h3><small>' +
      (patient.measuredAt ? '更新于 '+text(api,shortDate(patient.measuredAt)) : '暂无数据') +
      '</small></div><div class="pm-health-body-values">' + body.map(([value,unit,label])=>'<div><small>' +
      label + '</small><strong>' + (value ?? '--') + '</strong><small> ' + unit + '</small>' +
      (label==='BMI'&&bmi!=null?'<small class="pm-health-body-status">'+bodyStatus+'</small>':'') + '</div>').join('') + '</div></section>' +
      button(joined ? 'energy' : 'locked',energyStrip(energy),'','class="pm-health-energy-strip" aria-label="饮食与运动"') +
      '<div class="pm-health-grid">' + ordered.map((id,index)=>{
        const item = metrics[id];
        const row = joined ? latest(data,id) : null;
        const glucoseLabel = id === 'glucose' && row ? ' · '+glucose[Object.keys(row.values).at(-1)] : '';
        return '<div class="pm-health-metric-card" data-health-metric="' + id + '"' +
          (joined ? ' draggable="true"' : '') + '>' + button(joined?'metric':'locked',
            '<span class="pm-health-metric-name">' + glyph(item.mark) + item.title + '</span><span class="pm-health-reading"><strong>' +
            readingValue(id,row) + '</strong> ' + (id === 'lipids' ? '' : '<small>' + item.unit + '</small>') + '</span><small>' +
            (row ? shortDate(row.date) + glucoseLabel : '暂无数据') + '</small>' +(row&&id==='glucose'?badge(rowStatus(id,row,state)):''),id) +
          (joined && view(state).ordering ?
          '<div class="pm-health-order">' +
          button('move','↑',id,'aria-label="上移' + item.title + '" data-direction="-1"' + (index === 0 ? ' disabled' : '')) +
          '<span class="pm-health-drag-handle" data-health-drag aria-hidden="true">≡</span>' +
          button('move','↓',id,'aria-label="下移' + item.title + '" data-direction="1"' + (index===ordered.length-1?' disabled':'')) + '</div>' : '') + '</div>';
      }).join('') + '</div></section>';
  }

  function dateRange(current) {
    const today = localDate();
    if (current.period === 'week') {
      const end = shifted(today,-current.offset*7);
      const start = shifted(end,-6);
      return {start,end,title:current.offset ? shortDate(start)+' 至 '+shortDate(end):'最近 7 天',ticks:[shortDate(start),shortDate(shifted(start,3)),shortDate(end)]};
    }
    const date = dateOnly(today);
    if (current.period === 'month') {
      const start = localDate(new Date(date.getFullYear(),date.getMonth()-current.offset,1));
      const end = localDate(new Date(date.getFullYear(),date.getMonth()-current.offset+1,0));
      return {start,end,title:fullDate(start).replace(/\d+日$/,''),ticks:['1 日','15 日',Number(end.slice(8))+' 日']};
    }
    const year = date.getFullYear()-current.offset;
    return {start:year+'-01-01',end:year+'-12-31',title:year+' 年',ticks:Array.from({length:12},(_,index)=>index+1+'月')};
  }

  function referenceLines(id,state,selected) {
    if (id === 'urate') {
      const patient = measurementPatient(state);
      const gender = patient.sex || patient.gender;
      return ['女','female'].includes(gender) ? [360] : ['男','male'].includes(gender) ? [420] : [];
    }
    if (id === 'lipids') return selected.length === 1 ? [metrics.lipids.refs[Object.keys(lipidNames).indexOf(selected[0])]] : [];
    return metrics[id].refs || [];
  }

  function trend(state,id,api) {
    const current = view(state);
    const range = dateRange(current);
    const allKeys = Object.keys(metrics[id].series);
    const selected = current.series[id]?.length ? current.series[id] : allKeys;
    const annual = current.period === 'year';
    const samples = {};
    const records = store(state).readings[id] || {};
    for (const [date,values] of Object.entries(records)) {
      if (date < range.start || date > range.end) continue;
      const bucket = annual ? date.slice(0,7) : date;
      const group = samples[bucket] ||= {};
      for (const key of selected) {
        if (Number.isFinite(values[key])) (group[key] ||= []).push(values[key]);
      }
    }
    const slots = Object.keys(samples).sort().filter(slot=>Object.keys(samples[slot]).length);
    const series = selected.map(key=>({
      key,color:palette[allKeys.indexOf(key)],points:slots.filter(slot=>samples[slot][key]).map(slot=>{
        const values = samples[slot][key];
        return {slot,value:id==='temperature' ? Math.max(...values) : values.reduce((sum,v)=>sum+v,0)/values.length};
      }),
    }));
    const refs = referenceLines(id,state,selected);
    const seen = series.flatMap(group=>group.points.map(point=>point.value)).concat(refs);
    const bottom = id === 'temperature' ? Math.min(35,...seen) : Math.min(...seen,0);
    const top = id === 'temperature' ? Math.max(41,...seen) : Math.max(1,...seen)*1.15;
    const left = slot => {
      if (annual) return 18+(Number(slot.slice(5))-1)*284/11;
      const offset = Math.round((dateOnly(slot)-dateOnly(range.start))/dayLength);
      const duration = Math.round((dateOnly(range.end)-dateOnly(range.start))/dayLength);
      return 18+offset*284/Math.max(1,duration);
    };
    const height = value => 131-(value-bottom)*114/(top-bottom);
    const format = date => annual ? Number(date.slice(5))+'月' : shortDate(date);
    const chartLines = series.map(group=>{
      let path = '';
      group.points.forEach((point,index)=>{
        const x=left(point.slot),y=height(point.value);
        if (!index) path='M'+x+','+y;
        else {
          const previous=group.points[index-1];
          const xStart=left(previous.slot), yStart=height(previous.value), midpoint=(x+xStart)/2;
          path+=' C'+midpoint+','+yStart+' '+midpoint+','+y+' '+x+','+y;
        }
      });
      return (group.points.length>1?'<path d="'+path+'" stroke="'+group.color+'" fill="none" stroke-width="2.5"/>':'') +
        group.points.map(({slot,value})=>'<circle cx="'+left(slot)+'" cy="'+height(value)+'" r="'+(group.points.length===1?4.5:3.5)+
          '" fill="white" stroke="'+group.color+'" stroke-width="2"/>').join('');
    }).join('');
    const selectedSlot = samples[current.point] && slots.includes(current.point) ? current.point : null;
    const details = selectedSlot ? '<div class="pm-health-point"><strong>'+
      (annual ? selectedSlot+' 月' : fullDate(selectedSlot)) + '</strong>' + Object.entries(samples[selectedSlot]).map(([key,values])=>{
        const mean=values.reduce((sum,n)=>sum+n,0)/values.length;
        const label=text(api,metrics[id].series[key]);
        if (!annual) return '<span>'+label+' '+number(values.at(-1))+' '+metrics[id].unit+'</span>';
        return '<span>'+label+' · '+values.length+' 天 · '+(id==='temperature'?'最高 '+number(Math.max(...values)):
          '均值 '+number(mean)+' · '+number(Math.min(...values))+'–'+number(Math.max(...values)))+' '+metrics[id].unit+'</span>';
      }).join('') + '</div>' : '';
    const latestDate = latest(store(state),id)?.date;
    const empty = '<div class="pm-health-chart-empty"><strong>所选区间暂无记录</strong>' +
      (latestDate ? '<small>最近记录于 '+latestDate+'</small>' : '') +
      (current.period!=='year'?button('period','查看年趋势','year','class="pm-health-link"'):'') + '</div>';
    return '<div class="pm-health-plot"><svg viewBox="0 0 320 150" preserveAspectRatio="none" role="img" aria-label="' + metrics[id].title + '趋势">' +
      [17,45,74,103,131].map(y=>'<path d="M18 '+y+'H302" class="pm-health-chart-grid"/>').join('') +
      refs.map(ref=>'<path d="M18 '+height(ref)+'H302" class="pm-health-reference"/><text x="18" y="'+(height(ref)-3)+'">'+ref+'</text>').join('') +
      chartLines + '</svg>' + (slots.length ? '' : empty) + '</div><div class="pm-health-axis" aria-hidden="true">' +
      range.ticks.map(label=>'<span>'+label+'</span>').join('') + '</div>' +
      (slots.length ? '<div class="pm-health-points" aria-label="查看记录明细">' +
        slots.map(slot=>button('point',format(slot),slot,'aria-pressed="'+(selectedSlot===slot)+'"')).join('') + '</div>' : '') + details;
  }

  function metricPage(state,api) {
    const current = view(state);
    const id = current.metric;
    const metric = metrics[id];
    const row = latest(store(state),id);
    const period = dateRange(current);
    const sub = Object.entries(metric.series);
    const selected = current.series[id] || [];
    const labels = metric.multi ? '<div class="pm-health-chip-row" aria-label="筛选指标系列">' +
      button('series','全部','','aria-pressed="'+(!selected.length)+'"') + sub.map(([key,label],index)=>
        button('series',text(api,label),key,'style="--pm-health-series:'+palette[index]+'" aria-pressed="'+selected.includes(key)+'"')).join('') + '</div>'
      : sub.length > 1 ? '<div class="pm-health-legend">'+sub.map(([,label],index)=>
        '<span style="--pm-health-series:'+palette[index]+'">' + text(api,label) + '</span>').join('') + '</div>' : '';
    const readings = id === 'lipids' ? '<div class="pm-health-lipids">'+sub.map(([key,label],index)=>'<div><small>'+label+
      '</small><strong>'+(row?.values[key] ?? '--')+'</strong><small> '+metric.unit+'</small><div class="pm-health-between"><small>'+
      (key==='hd'?'≥ ':'&lt; ')+metric.refs[index]+'</small>'+badge(readingStatus(id,key,row?.values[key],state))+'</div></div>').join('')+'</div>' :
      '<div class="pm-health-current"><strong>'+readingValue(id,row)+'</strong><span>'+metric.unit+
      (id==='glucose'&&row ? '<small>'+glucose[Object.keys(row.values).at(-1)]+'</small>' : '') + '</span>'+badge(rowStatus(id,row,state))+'</div>';
    return '<section class="pm-health-page"><div class="pm-health-period" aria-label="趋势周期">' +
      Object.entries({week:'周',month:'月',year:'年'}).map(([key,label])=>button('period',label,key,'aria-pressed="'+(key===current.period)+'"')).join('')+
      '</div><div class="pm-health-range">'+button('range','‹','1','aria-label="上一个区间"')+'<strong>'+period.title+'</strong>'+
      button('range','›','-1','aria-label="下一个区间"'+(current.offset?'':' disabled'))+'</div><section class="pm-health-card">'+
      '<div class="pm-health-between"><small>'+(row?'更新于 '+fullDate(row.date):'暂无记录')+'</small>'+
      button('reference','数据说明 ⓘ','','class="pm-health-link"')+'</div>'+readings+'</section><section class="pm-health-card pm-health-chart">'+
      '<h2>'+metric.title+'趋势</h2>'+labels+trend(state,id,api)+'</section><div class="pm-health-actions">'+
      button('record-options','＋ 记录指标','','class="pm-health-primary"')+'</div></section>';
  }

  function formMetricField(api,key,label,value,metric) {
    return '<label><span>'+text(api,label)+' <small>'+metric.unit+'</small></span><input type="number" inputmode="'+(metric.whole?'numeric':'decimal')+
      '" min="0" step="'+(metric.whole?'1':'any')+'" name="'+key+'" data-health-number value="'+text(api,value)+'" placeholder="输入数值"></label>';
  }

  function recordPage(state,api) {
    const current = view(state);
    if (!current.record) recordInput(current);
    const draft = current.record;
    const fields = draft.selected.map(id=>{
      const metric = metrics[id];
      const selections = draft.sub[id] || [];
      const slots = Object.entries(metric.series);
      const group = metric.multi ? '<div class="pm-health-chip-row" aria-label="测量项目">' + slots.map(([key,label])=>
        button('record-sub',text(api,label),id+'|'+key,'aria-pressed="'+selections.includes(key)+'"')).join('') + '</div>' : '';
      return '<section class="pm-health-card"><h2>'+metric.title+'</h2>'+group+'<div class="pm-health-form-fields">'+
        slots.filter(([key])=>!metric.multi||selections.includes(key)).map(([key,label])=>{
          const name=id+'|'+key;
          return formMetricField(api,name,id==='lipids'?lipidNames[key]+'（'+label+'）':label,draft.values[name],metric);
        }).join('')+'</div></section>';
    }).join('');
    return '<form class="pm-health-page" data-health-form="reading" novalidate><section class="pm-health-card pm-health-form-fields">'+
      '<label><span>测量日期</span><input type="date" name="date" max="'+localDate()+'" value="'+draft.date+'" required></label></section>'+
      '<section class="pm-health-card"><h2>本次记录的指标</h2><div class="pm-health-chip-row">' +
      metricKeys.map(id=>button('record-select',metrics[id].title,id,'aria-pressed="'+draft.selected.includes(id)+'"')).join('') +
      '</div></section>'+fields+'<p class="pm-health-error" role="alert" hidden></p><div class="pm-health-actions">'+
      '<small data-health-count>已填写 '+draft.selected.filter(id=>Object.keys(metrics[id].series).some(key=>
        (!metrics[id].multi || draft.sub[id]?.includes(key)) && Number(draft.values[id+'|'+key])>0)).length+
      ' 项指标</small><button type="submit" class="pm-health-primary">提交记录</button></div></form>';
  }

  function collect(form) {
    const data = new FormData(form);
    const readings = {};
    for (const [name,value] of data.entries()) {
      if (!name.includes('|') || value.trim()==='') continue;
      const [id,key]=name.split('|');
      const metric = metrics[id];
      const parsed = Number(value);
      if (!Number.isFinite(parsed) || parsed<=0 || metric.whole && !Number.isInteger(parsed) ||
        id==='temperature'&&(parsed<34||parsed>42.5)) return {error:'请检查'+metric.title+'的数值'};
      (readings[id] ||= {})[key] = parsed;
    }
    const pressure = readings.pressure;
    if (pressure && (!pressure.sys || !pressure.dia || pressure.sys<=pressure.dia)) {
      return {error:'请填写同一次测量的高压和低压，高压应大于低压。'};
    }
    return {date:String(data.get('date')||''),readings, count:Object.keys(readings).length};
  }

  function recordInput(current,options={}) {
    current.record = {
      date:options.date || localDate(), selected:options.selected || [current.metric],
      sub:options.sub || {[current.metric]:current.metric==='glucose'?['fasting']:[]},
      values:options.values || {},
    };
  }

  function saveReading(state,date,readings) {
    const saved = store(state).readings;
    for (const [id,values] of Object.entries(readings)) {
      const table = saved[id] ||= {};
      const previous = Object.entries(table[date] || {}).filter(([key])=>!Object.hasOwn(values,key));
      table[date] = {...Object.fromEntries(previous),...values};
    }
    persist(state);
  }

  function mealMacros(rows) {
    if (!rows.some(item=>item.macros&&Object.keys(item.macros).length)) return '';
    const totals=nutrition.map(([key,label,multiplier])=>{
      const known=rows.filter(item=>Number.isFinite(item.macros?.[key]));
      const grams=known.length?known.reduce((sum,item)=>sum+item.macros[key],0):null;
      return {label,grams,energy:(grams??0)*multiplier};
    });
    const energy=totals.reduce((sum,item)=>sum+item.energy,0);
    return '<div class="pm-health-macros"><div class="pm-health-macro-strip" aria-hidden="true">' +
      (energy?totals.map(item=>'<span style="width:'+item.energy/energy*100+'%"></span>').join(''):'')+
      '</div><div class="pm-health-macro-values">'+totals.map(item=>'<span>'+item.label+' '+(item.grams==null?'--':number(item.grams)+' g')+
      '</span>').join('')+'</div></div>';
  }

  function energyPage(state,api) {
    const current = view(state);
    const date = current.date;
    const data = store(state);
    const day = dailyEnergy(data,date);
    const usedMeals = meals.slice(0,3).filter(meal=>day.food.some(item=>item.meal===meal)).length;
    const food = meals.map(meal=>{
      const rows = day.food.filter(item=>item.meal===meal);
      return rows.length ? '<div class="pm-health-meal-group"><div class="pm-health-between"><h3>'+meal+
        '</h3><small>'+rows.reduce((sum,item)=>sum+item.kcal,0)+' 千卡</small></div>' + mealMacros(rows) + rows.map(item=>button('food-edit',
        '<strong>'+text(api,item.name)+'</strong><span>'+text(api,item.amount)+' · '+item.kcal+' 千卡 ›</span>',
        text(api,item.id),'class="pm-health-log-row"')).join('')+'</div>' : '';
    }).join('');
    return '<section class="pm-health-page"><div class="pm-health-between"><strong>'+fullDate(date)+'</strong>'+
      button('energy-calendar','打卡日历 ›','','class="pm-health-link"')+'</div><div class="pm-health-energy-strip">'+energyStrip([...totals(data,date),basal(state)],true)+
      '</div><section class="pm-health-card"><div class="pm-health-between"><h2>饮食记录</h2><small>正餐已记 '+usedMeals+' / 3</small></div>'+
      (food||'<p class="pm-health-muted">当天还没有饮食记录</p>')+'</section><section class="pm-health-card"><h2>运动记录</h2>'+
      (day.sports.length?day.sports.map(item=>'<div class="pm-health-log-row"><strong>'+text(api,item.name)+'</strong><span>'+item.minutes+
        ' 分钟 · 约 '+item.kcal+' 千卡</span></div>').join(''):'<p class="pm-health-muted">当天还没有运动记录</p>')+
      '</section><div class="pm-health-actions pm-health-actions-pair">'+button('energy-meal','记录食物','','class="pm-health-secondary"')+
      button('energy-sport','记录运动','','class="pm-health-primary"')+'</div></section>';
  }

  function calendarPage(state) {
    const current=view(state);
    const first=dateOnly(current.month+'-01');
    const days=new Date(first.getFullYear(),first.getMonth()+1,0).getDate();
    const head='<div class="pm-health-range">'+button('calendar-month','‹','-1','aria-label="上个月"')+
      '<strong>'+fullDate(current.month+'-01').replace(/\d+日$/,'')+'</strong>'+
      button('calendar-month','›','1','aria-label="下个月"'+(current.month>=localDate().slice(0,7)?' disabled':''))+'</div>';
    const data=store(state).energy;
    return '<section class="pm-health-page"><div class="pm-health-card">'+head+'<div class="pm-health-calendar">'+
      Array.from('一二三四五六日',day=>'<span class="pm-health-muted">'+day+'</span>').join('')+
      '<span aria-hidden="true"></span>'.repeat((first.getDay()+6)%7)+Array.from({length:days},(_,index)=>{
        const day=current.month+'-'+String(index+1).padStart(2,'0');
        const hasData=data[day]?.food.length||data[day]?.sports.length;
        return button('calendar-day',String(index+1)+(hasData?'<i></i>':''),day,
          'aria-label="'+fullDate(day)+(hasData?'，有记录':'')+'" aria-pressed="'+(day===current.date)+'"'+(day>localDate()?' disabled':''));
      }).join('')+'</div></div></section>';
  }

  function mealPage(state,api) {
    const draft = view(state).meal;
    const existing = dailyEnergy(store(state),draft.date).food.some(item=>item.meal===draft.meal);
    return '<section class="pm-health-page"><form class="pm-health-card pm-health-form-fields" data-health-meal-context><label><span>用餐日期</span>'+
      '<input name="date" type="date" max="'+localDate()+'" value="'+draft.date+'"></label><label><span>餐次</span><select name="meal">'+
      meals.map(meal=>'<option'+(draft.meal===meal?' selected':'')+'>'+meal+'</option>').join('')+'</select></label>'+
      (existing?'<p class="pm-health-muted">该餐次已有记录，本次只补充新食物。</p>':'')+'</form><section class="pm-health-card pm-health-form-fields">'+
      '<h2>这餐食物</h2><p class="pm-health-muted">拍照、选一张照片，或手动填写食物和份量。</p>'+
      '<label class="pm-health-primary pm-health-photo-input">拍照上传<input data-health-upload="food" type="file" accept="image/*" capture="environment"></label>'+
      '<div class="pm-health-actions-pair"><label class="pm-health-secondary pm-health-photo-input">相册上传<input data-health-upload="food" type="file" accept="image/*"></label>'+
      button('food-new','手动添加','','class="pm-health-secondary"')+'</div></section></section>';
  }

  function reportPage(state,api) {
    const current=view(state);
    if (current.report?.loading) return '<div class="pm-health-card pm-health-loading" role="status"><span></span><h2>识别报告中</h2><p>' +
      text(api,current.report.name) + '</p></div>';
    if (!current.report) return '';
    const report=current.report;
    const metric=metrics[report.metric];
    return '<section class="pm-health-page"><section class="pm-health-card pm-health-form-fields"><h2>核对识别结果</h2>'+
      '<p>测量日期 '+fullDate(report.date)+'</p><div class="pm-health-file">'+(report.preview?'<img src="'+text(api,report.preview)+
        '" alt="报告图片">':'<span>PDF</span>')+'<strong>'+text(api,report.name)+'</strong></div><p>原型演示 · 以下为示例值，请核对</p>'+
      Object.entries(report.readings[report.metric]).map(([key,value])=>'<div class="pm-health-between"><span>'+
        text(api,metric.series[key])+'</span><strong>'+value+' '+metric.unit+'</strong></div>').join('')+'</section>'+
      '<div class="pm-health-actions pm-health-actions-pair">'+button('report-edit','修改记录','','class="pm-health-secondary"')+
      button('report-save','确认保存','','class="pm-health-primary"')+'</div></section>';
  }

  function render(state,api) {
    switch (state.page) {
      case 'health-metric':return metricPage(state,api);
      case 'health-record':return recordPage(state,api);
      case 'health-report':return reportPage(state,api);
      case 'health-energy':return energyPage(state,api);
      case 'health-calendar':return calendarPage(state);
      case 'health-meal':return mealPage(state,api);
      default:return '';
    }
  }

  function title(state) {
    return {
      'health-metric':metrics[view(state).metric].title,'health-record':'记录健康指标','health-report':view(state).report?.loading?'识别报告':'确认记录',
      'health-energy':'饮食与运动','health-calendar':'打卡日历','health-meal':'餐食记录',
    }[state.page] || '';
  }

  function sheet(title,body,api) {
    document.querySelector('.pm-health-sheet')?.close();
    const node=document.createElement('dialog');
    node.className='pm-health-sheet';
    node.setAttribute('aria-label',title);
    node.innerHTML='<header class="pm-health-between"><h2>'+text(api,title)+'</h2>'+button('close','×','','aria-label="关闭"')+'</header>'+body;
    node.addEventListener('close',()=>node.remove(),{once:true});
    document.body.append(node);
    node.showModal();
    return node;
  }

  function foodForm(state,api,item,recognized=false) {
    sheet(item?.id ? '食物明细' : '添加食物','<form class="pm-health-form-fields" data-health-form="food" data-health-id="'+text(api,item?.id)+'">'+
      (recognized?'<p class="pm-health-muted">原型演示 · 请核对带入的食物信息</p>':'')+
      '<label><span>食物名称</span><input name="name" maxlength="40" required value="'+text(api,item?.name)+'"></label>'+
      '<label><span>份量</span><input name="amount" maxlength="30" placeholder="例如 1 碗" required value="'+text(api,item?.amount)+'"></label>'+
      '<label><span>热量（千卡）</span><input name="kcal" type="number" min="0" max="10000" required value="'+text(api,item?.kcal)+'"></label>'+
      '<div class="pm-health-macro-inputs">'+nutrition.map(([key,label])=>'<label><span>'+label+'（克）</span><input name="'+key+
        '" type="number" min="0" max="2000" step="any" inputmode="decimal" value="'+text(api,item?.macros?.[key])+'"></label>').join('')+'</div>'+
      '<p class="pm-health-error" role="alert" hidden></p><button type="submit" class="pm-health-primary">保存食物</button></form>',api);
  }

  function reorder(state,api,from,target) {
    const order=store(state).order;
    const index=order.indexOf(from);
    const next=typeof target==='string' ? order.indexOf(target) : index+target;
    if (index<0 || next<0 || next>=order.length || next===index) return;
    order.splice(next,0,order.splice(index,1)[0]);
    persist(state);
    api.update();
  }

  function captureDraft(control,current) {
    const form=control.closest('[data-health-form="reading"]');
    if (!form) return;
    const date=form.elements.namedItem('date');
    current.record.date=date.value;
    for (const field of form.querySelectorAll('[data-health-number]')) current.record.values[field.name]=field.value;
  }

  const access = new WeakMap();
  let active;
  function click(control,state,api) {
    active={state,api};
    const current=view(state);
    const value=control.dataset.healthValue;
    const go=(page,item='')=>api.go(page,state.serviceId,item);
    const refresh=()=>api.update();
    const close=()=>control.closest('dialog')?.close();
    switch (control.dataset.healthAction) {
      case 'locked':api.toast('扫码加入服务并完成建档后可记录健康数据');return api.scan();
      case 'toggle-order':current.ordering=!current.ordering;return refresh();
      case 'move':return reorder(state,api,value,Number(control.dataset.direction));
      case 'metric':
        Object.assign(current,{metric:value,period:'week',offset:0,point:''});
        return go('health-metric',value);
      case 'period':Object.assign(current,{period:value,offset:0,point:''});return refresh();
      case 'range':current.offset=Math.max(0,current.offset+Number(value));current.point='';return refresh();
      case 'point':current.point=current.point===value?'':value;return refresh();
      case 'series':{
        const selected=current.series[current.metric] || [];
        const updated=!value?[]:selected.includes(value)?selected.filter(key=>key!==value):[...selected,value];
        current.series[current.metric]=updated.length===Object.keys(metrics[current.metric].series).length?[]:updated;
        return refresh();
      }
      case 'reference':return sheet('数据说明','<p>记录来自患者手动录入或上传报告。参考范围供查看，具体控制目标请遵医嘱。</p>'+
        (current.metric==='urate' ? '<p>尿酸参考值 男性 &lt; 420，女性 &lt; 360 μmol/L</p>' : ''),api);
      case 'record-options':{
        const node=sheet('记录指标','<div class="pm-health-form-fields">'+button('record','手动添加','','class="pm-health-primary"')+
          '<label class="pm-health-secondary pm-health-photo-input">上传报告 <small>JPG、PNG 或 PDF</small>'+
          '<input type="file" data-health-upload="report" accept="image/jpeg,image/png,application/pdf"></label></div>',api);
        access.set(node,{state,api});
        return;
      }
      case 'record':close();recordInput(current);return go('health-record',current.metric);
      case 'record-select':
      case 'record-sub':{
        captureDraft(control,current);
        const [id,key]=value.split('|');
        const list=key?(current.record.sub[id] ||= []):current.record.selected;
        const item=key||id;
        if (list.includes(item)) list.splice(list.indexOf(item),1);
        else list.push(item);
        return refresh();
      }
      case 'report-edit':{
        const report=current.report;
        const values=report.readings[report.metric];
        recordInput(current,{
          date:report.date,selected:[report.metric],sub:{[report.metric]:Object.keys(values)},
          values:Object.fromEntries(Object.entries(values).map(([key,n])=>[report.metric+'|'+key,n])),
        });
        return go('health-record',current.metric);
      }
      case 'report-save':saveReading(state,current.report.date,current.report.readings);
        api.toast('记录已保存');return (api.returnTo || api.go)('health-metric',state.serviceId,current.metric);
      case 'energy':current.date=localDate();return go('health-energy');
      case 'energy-calendar':current.month=current.date.slice(0,7);return go('health-calendar');
      case 'calendar-month':{
        const month=dateOnly(current.month+'-01');
        month.setMonth(month.getMonth()+Number(value));
        current.month=localDate(month).slice(0,7);
        return refresh();
      }
      case 'calendar-day':current.date=value;return (api.returnTo || api.go)('health-energy',state.serviceId);
      case 'energy-meal':current.meal={date:current.date,meal:'早餐'};return go('health-meal');
      case 'energy-sport':
        return sheet('记录运动','<form class="pm-health-form-fields" data-health-form="sport"><p class="pm-health-muted">'+fullDate(current.date)+
          '</p><label><span>运动项目</span><input name="name" placeholder="例如：快走" maxlength="30" required></label>'+
          '<label><span>时长（分钟）</span><input name="minutes" type="number" inputmode="numeric" min="1" max="1440" step="1" required></label>'+
          '<p class="pm-health-error" role="alert" hidden></p><button type="submit" class="pm-health-primary">保存运动记录</button></form>',api);
      case 'food-new':return foodForm(state,api);
      case 'food-edit':return foodForm(state,api,dailyEnergy(store(state),current.date).food.find(item=>item.id===value));
      case 'close':return close();
    }
  }

  function formError(form,message) {
    const alert=form.querySelector('.pm-health-error');
    if (alert) {alert.hidden=false;alert.textContent=message;}
  }

  function submit(event,state,api) {
    const form=event.target;
    active={state,api};
    event.preventDefault();
    if (!state.services.length) return;
    const current=view(state);
    if (form.dataset.healthForm==='reading') {
      const {date,readings,count,error}=collect(form);
      if (error) return formError(form,error);
      if (!date || date>localDate() || !Number.isFinite(dateOnly(date).getTime())) return formError(form,'请选择有效的测量日期');
      if (!count) return formError(form,'请至少填写一项测量结果');
      saveReading(state,date,readings);
      api.toast('记录已保存');
      return (api.returnTo || api.go)('health-metric',state.serviceId,current.metric);
    }
    const values=new FormData(form);
    const name=String(values.get('name')||'').trim();
    if (!name) return formError(form,'请填写名称');
    const data=store(state);
    const editing=form.dataset.healthId;
    const isFood=form.dataset.healthForm==='food';
    const date=isFood&&!editing?current.meal.date:current.date;
    const entry=data.energy[date] ||= {food:[],sports:[]};
    if (isFood) {
      const amount=String(values.get('amount')||'').trim();
      if (!amount) return formError(form,'请填写份量');
      const kcal=Number(values.get('kcal'));
      const macros=Object.fromEntries(nutrition.filter(([key])=>values.get(key)!=='').map(([key])=>[key,Number(values.get(key))]));
      if (editing) Object.assign(entry.food.find(item=>item.id===editing),{name,amount,kcal,macros});
      else entry.food.push({id:String(Date.now())+Math.random().toString(36).slice(2,7),meal:current.meal.meal,name,amount,kcal,macros});
    } else {
      const minutes=Number(values.get('minutes'));
      const rate={快走:4,散步:3,跑步:8,骑行:6}[name]||4;
      entry.sports.push({name,minutes,kcal:Math.round(minutes*rate)});
    }
    persist(state);
    form.closest('dialog')?.close();
    api.toast('记录已保存');
    if (isFood&&!editing) {current.date=date;return (api.returnTo || api.go)('health-energy',state.serviceId);}
    return api.update();
  }

  document.addEventListener('input',event=>{
    const form=event.target.closest('[data-health-form="reading"]');
    if (!form) return;
    const count=form.querySelector('[data-health-count]');
    const result=collect(form);
    count.textContent='已填写 '+(result.count||0)+' 项指标';
    form.querySelector('.pm-health-error').hidden=true;
  });

  document.addEventListener('change',event=>{
    const control=event.target;
    const context=control.closest('[data-health-meal-context]');
    if (context && active) {
      const draft=view(active.state).meal;
      const date=context.elements.namedItem('date');
      if (date.value && date.value<=localDate()) draft.date=date.value;
      draft.meal=context.elements.namedItem('meal').value;
      active.api.update();
    }
    const upload=control.dataset.healthUpload;
    const file=control.files?.[0];
    const source=access.get(control.closest('dialog')) || active;
    if (!upload || !file || !source) return;
    const {state,api}=source;
    if (upload==='food') return foodForm(state,api,{name:'蔬菜饭',amount:'1 份',kcal:320,macros:{carbs:51,protein:8,fat:9.3}},true);
    const type=file.type || (/\.pdf$/i.test(file.name)?'application/pdf':/\.png$/i.test(file.name)?'image/png':/\.jpe?g$/i.test(file.name)?'image/jpeg':'');
    if (!['image/jpeg','image/png','application/pdf'].includes(type)) return api.toast('请选择 JPG、PNG 或 PDF 报告。');
    const current=view(state);
    const id=current.metric;
    const specification=metrics[id];
    if (current.report?.preview) URL.revokeObjectURL(current.report.preview);
    const keys=Object.keys(specification.series);
    const report={
      loading:true,name:file.name,date:localDate(),metric:id,
      preview:type.startsWith('image/')?URL.createObjectURL(file):'',
      readings:{[id]:Object.fromEntries((id==='glucose'?keys.slice(0,1):keys)
        .map((key,index)=>[key,specification.sample[index]]))},
    };
    current.report=report;
    control.closest('dialog')?.close();
    api.go('health-report',state.serviceId,id);
    setTimeout(()=>{
      if (current.report!==report) return;
      report.loading=false;
      api.update();
    },500);
  });

  document.addEventListener('dragstart',event=>{
    const card=event.target.closest('[data-health-metric][draggable="true"]');
    if (!card || !active) return;
    draggedMetric=card.dataset.healthMetric;
    event.dataTransfer.setData('text/plain',draggedMetric);
    event.dataTransfer.effectAllowed='move';
  });
  document.addEventListener('dragover',event=>{
    if (draggedMetric&&event.target.closest('[data-health-metric]')) event.preventDefault();
  });
  document.addEventListener('drop',event=>{
    const card=event.target.closest('[data-health-metric]');
    if (!card || !active || !draggedMetric) return;
    event.preventDefault();
    reorder(active.state,active.api,draggedMetric,card.dataset.healthMetric);
    draggedMetric='';
  });
  document.addEventListener('dragend',()=>{draggedMetric='';});
  let touchDrag;
  document.addEventListener('pointerdown',event=>{
    const handle=event.target.closest('[data-health-drag]');
    if (event.pointerType!=='touch' || !handle) return;
    const card=handle.closest('[data-health-metric]');
    touchDrag={pointer:event.pointerId,from:card.dataset.healthMetric,card};
    handle.setPointerCapture(event.pointerId);
    card.classList.add('is-dragging');
  });
  document.addEventListener('pointermove',event=>{
    if (touchDrag?.pointer!==event.pointerId) return;
    const target=document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-health-metric]');
    if (target===touchDrag.target) return;
    touchDrag.target?.classList.remove('is-drop-target');
    touchDrag.target=target;
    if (target!==touchDrag.card) target?.classList.add('is-drop-target');
  });
  function finishTouchDrag(event) {
    if (touchDrag?.pointer!==event.pointerId) return;
    const {from,card,target}=touchDrag;
    touchDrag=undefined;
    card.classList.remove('is-dragging');
    target?.classList.remove('is-drop-target');
    if (event.type==='pointerup'&&target&&active) reorder(active.state,active.api,from,target.dataset.healthMetric);
  }
  document.addEventListener('pointerup',finishTouchDrag);
  document.addEventListener('pointercancel',finishTouchDrag);

  window.PatientMiniappHealth={
    home(state,api){active={state,api};return home(state,api);},
    render(state,api){active={state,api};return render(state,api);},title,click,submit,
  };
})();
