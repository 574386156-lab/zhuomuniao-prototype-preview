/* Shared worklist presentation for the web workbench and full worklist page. */
(function(){
 'use strict';
 var host=document.getElementById('my-todos-app'),model=window.MyTodos;
 if(!host||!model)return;
 var embedded=new URLSearchParams(location.search).get('embedded')==='1';if(embedded)document.body.classList.add('is-embedded');
 var entryParams=new URLSearchParams(location.search);
 var hubEntry=entryParams.get('from')==='doctor-hub';
 var entryPatientId=(entryParams.get(entryParams.has('pid')?'pid':'patientId')||'').trim();
 if(entryParams.getAll('pid').some(function(id){return id.trim()!==entryPatientId;}))entryPatientId='';
 var patientLocked=entryParams.has('pid')||hubEntry&&(entryParams.has('patientId')||entryParams.get('patientScoped')==='1');
 var actor=model.actor();
 var unavailableScope=(hubEntry||patientLocked)&&['doctorId','projectId'].some(function(key){return entryParams.has(key)&&actor[key]!==entryParams.get(key);});
 var validHubScope=hubEntry&&!unavailableScope&&entryParams.getAll('patientId').every(function(id){return id.trim()===entryPatientId;})&&isHubPatient(entryPatientId);
 var canViewAll=!unavailableScope&&(!patientLocked||validHubScope);
 var allPatients=validHubScope&&history.state&&history.state.myTodosAllPatients===entryPatientId;
 var state={help:false,filterOpen:false,filterDraft:null,filterError:'',statusByTab:{pending:'all',history:'all'},tab:'pending',query:'',type:'all',status:'all',period:'all',from:'',to:'',detail:'',phoneVisible:false,phoneContext:'',drafts:Object.create(null),error:'',notice:'',patientScoped:!allPatients&&(patientLocked||unavailableScope||entryParams.get('patientScoped')==='1'||!!entryPatientId),patientId:unavailableScope||allPatients?'':entryPatientId,patientName:patientLocked||unavailableScope?'':String(entryParams.get('patientName')||'').trim()};
 function isHubPatient(pid){
  if(/^patient-demo-[1-4]$/.test(pid))return true;
  if(!/^(pa|op)-\d+$/.test(pid))return false;
  try{
   var patient=JSON.parse(sessionStorage.getItem('doctor-hub.patient.'+pid));
   if(!patient||patient.id!==pid||!patient.name||!patient.detailHref)return false;
   var detail=new URL(patient.detailHref,location.href),platform=new URL('卓睦鸟患管平台-交互原型.html',location.href);
   var route=pid.startsWith('pa-')?'patient-archive-detail':'ops-patients',hash='#'+route+'?id='+pid;
   return detail.origin===platform.origin&&detail.pathname===platform.pathname&&(detail.hash===hash||detail.hash===hash+'&hubProfile=1')&&
     (!patient.doctorId||patient.doctorId===actor.doctorId)&&(!patient.projectId||patient.projectId===actor.projectId);
  }catch(error){return false;}
 }
 var searchComposing=false,composingInput=null,deferredRender=false;
 var draftKey='zmn.prototype.my-todos.web-drafts.'+[model.actor().tenantId,model.actor().projectId,model.actor().doctorId].join('|');
 try{var savedDrafts=JSON.parse(sessionStorage.getItem(draftKey)||'{}');if(savedDrafts&&typeof savedDrafts==='object'&&!Array.isArray(savedDrafts))Object.keys(savedDrafts).forEach(function(id){if(typeof savedDrafts[id]==='string')state.drafts[id]=savedDrafts[id].slice(0,1000);});}catch(error){}
 function saveDrafts(){try{sessionStorage.setItem(draftKey,JSON.stringify(state.drafts));}catch(error){}}
 var statuses=model.statuses||[{value:'pending',label:'待处理',description:'任务已生成，尚未开始处理。'},{value:'in_progress',label:'处理中',description:'已请求转交 AI，正在等待转交结果。'},{value:'completed',label:'已完成',description:'已确认接手，或已提交随访跟进备注。'},{value:'expired',label:'已过期',description:'超时未接手，已转回 AI。'}],types=model.types||[{value:'conversation',label:'转接待办'},{value:'followup',label:'随访跟进'}];
 var dayFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}),clockFormat=new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 function esc(value){return String(value==null?'':value).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
 function icon(type){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(type==='search'?'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4 4"/>':type==='conversation'?'<path d="M4 4h16v12H9l-5 4Z"/><path d="M8 8h8M8 12h5"/>':'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 11h6M9 15h4"/>')+'</svg>';}
 function day(at){var parts={};dayFormat.formatToParts(new Date(at)).forEach(function(p){parts[p.type]=p.value;});return parts.year+'-'+parts.month+'-'+parts.day;}
 function shift(value,n){var d=new Date(value+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
 function time(at){return Number.isFinite(at)?clockFormat.format(new Date(at)):'';}
 function validDay(value){return /^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;}
 function historyRange(filters){filters=filters||state;var today=day(Date.now());if(filters.period==='all')return {from:'0000-00-00',to:today};if(filters.period==='custom'){if(!validDay(filters.from)||!validDay(filters.to))return {error:'请选择开始和结束日期'};if(filters.from>filters.to)return {error:'开始日期不能晚于结束日期'};if(filters.to>today)return {error:'结束日期不能晚于今天'};return {from:filters.from,to:filters.to};}return {from:shift(today,filters.period==='yesterday'?-1:filters.period==='week'?-6:0),to:filters.period==='yesterday'?shift(today,-1):today};}
 function isPending(task){return task.type==='followup'?task.status!=='completed':task.status==='pending'||task.status==='in_progress';}
 function definitionsFor(type){return model.statusesFor?model.statusesFor(type):type==='followup'?(model.followupStatuses||[{value:'pending',label:'待处理',description:'尚未提交跟进备注，不设截止时间。'},{value:'completed',label:'已完成',description:'已提交本次跟进备注。'}]):statuses;}
 function statusLabel(task){var def=definitionsFor(task.type).find(function(s){return s.value===task.status;});return def?def.label:task.status;}
 function typeLabel(task){if(task.type==='conversation')return '转接待办';var def=types.find(function(t){return t.value===task.type;});return def?def.label:task.type;}
 function statusBadge(task){return '<span class="mt-status is-'+esc(task.status)+'">'+esc(statusLabel(task))+'</span>';}
 function selectableStatuses(filters){if(state.tab!=='history')return [];filters=filters||state;return definitionsFor(filters.type==='all'?'conversation':filters.type).filter(function(s){return s.value==='completed'||s.value==='expired';});}
 function statusMatches(task){return state.tab!=='history'||state.status==='all'||task.status===state.status;}
 function filterCount(){return (state.type!=='all'?1:0)+(state.tab==='history'&&state.status!=='all'?1:0)+(state.tab==='history'&&state.period!=='all'?1:0);}
 function filterValues(){return {type:state.type,status:state.tab==='history'?state.status:'all',period:state.period,from:state.from,to:state.to};}
 function normalizeFilter(filters){if(state.tab!=='history'||filters.status!=='all'&&!selectableStatuses(filters).some(function(s){return s.value===filters.status;}))filters.status='all';return filters;}
 function openFilters(){state.filterDraft=filterValues();state.filterError='';state.filterOpen=true;render();}
 function closeFilters(){state.filterOpen=false;state.filterDraft=null;state.filterError='';render();var trigger=host.querySelector('[data-mt-action="filter-open"]');if(trigger)trigger.focus({preventScroll:true});}
 function filterChoices(field,values,value){return '<div class="mt-filter-choices" role="radiogroup" aria-label="'+({type:'待办类型',status:'待办状态',period:'结束日期'}[field])+'">'+values.map(function(v){return '<button type="button" role="radio" tabindex="'+(value===v.value?'0':'-1')+'" aria-checked="'+(value===v.value)+'" data-mt-filter-field="'+field+'" data-mt-filter-choice="'+esc(v.value)+'" class="'+(value===v.value?'is-selected':'')+'">'+esc(v.label)+'</button>';}).join('')+'</div>';}
 function filterDialog(){
  if(!state.filterOpen)return '';var f=state.filterDraft,dates=[{value:'all',label:'全部日期'},{value:'today',label:'今天'},{value:'yesterday',label:'昨天'},{value:'week',label:'近7天'},{value:'custom',label:'自定义'}];
  return '<div class="mt-filter-backdrop"'+(state.help?' inert aria-hidden="true"':'')+'><section class="mt-filter-dialog" data-mt-filter-dialog role="dialog" aria-modal="true" aria-labelledby="mt-filter-title"><header><h2 id="mt-filter-title">筛选待办</h2><button type="button" data-mt-action="filter-close" aria-label="关闭筛选">×</button></header><div class="mt-filter-body"><section><h3>待办类型</h3>'+filterChoices('type',[{value:'all',label:'全部类型'}].concat(types),f.type)+'</section>'+(state.tab==='history'?'<section><div class="mt-filter-heading"><h3>状态</h3>'+help()+'</div>'+filterChoices('status',[{value:'all',label:'全部状态'}].concat(selectableStatuses(f)),f.status)+'</section>':'')+(state.tab==='history'?'<section><h3>结束日期</h3>'+filterChoices('period',dates,f.period)+(f.period==='custom'?'<div class="mt-date-range"><label>开始日期<input type="date" data-mt-field="from" aria-label="开始日期" max="'+day(Date.now())+'" value="'+esc(f.from)+'"></label><span>至</span><label>结束日期<input type="date" data-mt-field="to" aria-label="结束日期" max="'+day(Date.now())+'" value="'+esc(f.to)+'"></label></div>':'')+'</section>':'')+(state.filterError?'<p class="mt-filter-error" role="alert">'+esc(state.filterError)+'</p>':'')+'</div><footer><button type="button" class="mt-filter-reset" data-mt-action="filter-reset">重置</button><button type="button" class="mt-filter-apply" data-mt-action="filter-apply">查看结果</button></footer></section></div>';
 }
 function patientLabel(){var task=state.patientId&&model.list({patientId:state.patientId})[0];return task&&task.patient||state.patientName||'当前患者';}
 function clearPatientScope(){
  if(!state.patientScoped||!canViewAll)return;
  state.patientScoped=false;state.patientId='';state.patientName='';state.query='';state.type='all';state.status='all';
  state.statusByTab={pending:'all',history:'all'};state.period='all';state.from='';state.to='';state.notice='';
  if(validHubScope){
   // Keep the originating PID in the URL so the workbench return link keeps its context.
   history.replaceState(Object.assign({},history.state,{myTodosAllPatients:entryPatientId}),'');
  }else{
   var url=new URL(location.href);url.searchParams.delete('patientId');url.searchParams.delete('patientName');url.searchParams.delete('patientScoped');
   history.replaceState(null,'',url.href);
  }
  render();
 }
 function filterSummary(){var parts=[];if(state.patientScoped)parts.push({field:'patient',label:patientLabel()});if(state.type!=='all')parts.push({field:'type',label:types.find(function(t){return t.value===state.type;}).label});if(state.tab==='history'&&state.status!=='all')parts.push({field:'status',label:statusLabel({type:state.type,status:state.status})});if(state.tab==='history'&&state.period!=='all')parts.push({field:'period',label:state.period==='custom'?state.from+' 至 '+state.to:({today:'今天',yesterday:'昨天',week:'近7天'}[state.period])});return parts.length?'<div class="mt-filter-summary" aria-label="已选筛选条件">'+parts.map(function(p){return p.field==='patient'?'<span class="mt-patient-scope" aria-label="当前患者">'+esc(p.label)+'</span>':'<button type="button" data-mt-clear-filter="'+p.field+'" aria-label="清除'+esc(p.label)+'筛选">'+esc(p.label)+'<span aria-hidden="true">×</span></button>';}).join('')+'</div>':'';}
 function help(){return '<button type="button" class="mt-help-button" data-mt-action="status-help" aria-label="待办状态说明" aria-haspopup="dialog" aria-expanded="'+state.help+'" aria-controls="mt-status-dialog"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 10.5v6M12 7.5v.3" stroke-linecap="round"/></svg></button>';}
 function helpDialog(){return '<div class="mt-help-backdrop"><section id="mt-status-dialog" class="mt-help-dialog" data-mt-help-dialog role="dialog" aria-modal="true" aria-labelledby="mt-help-title"><header><h2 id="mt-help-title">待办状态</h2></header><div class="mt-help-body" tabindex="0" role="region" aria-label="状态定义">'+statuses.map(function(status){return '<section class="mt-help-definition"><h4>'+esc(status.label)+'</h4><p>'+esc(status.description)+'</p></section>';}).join('')+'</div><footer><button type="button" class="mt-help-close" data-mt-action="help-close">我知道了</button></footer></section></div>';}
 function closeHelp(){if(!state.help)return;state.help=false;render();var trigger=host.querySelector('[data-mt-action="status-help"]');if(trigger)trigger.focus({preventScroll:true});}
 function followupMeta(task){var follow=task.followup||{};return '<dl class="mt-card-meta">'+(follow.triggerDate?'<dt>触发日期</dt><dd>'+esc(follow.triggerDate)+'</dd>':'')+(follow.missingDates&&follow.missingDates.length?'<dt>缺记录日期</dt><dd>'+follow.missingDates.map(esc).join('、')+'</dd>':'')+'</dl>';}
 function countdown(deadline){var difference=deadline-Date.now(),seconds=Math.ceil(Math.abs(difference)/1000);return (difference<0?'超时 ':'剩余 ')+String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');}
 function refreshCountdowns(){if(document.hidden||state.detail)return;host.querySelectorAll('[data-mt-countdown]').forEach(function(node){var deadline=Number(node.getAttribute('data-mt-countdown'));node.textContent=countdown(deadline);node.classList.toggle('is-overdue',deadline<Date.now());});}
 function card(task){
  var pending=isPending(task),transfer=task.type==='conversation',detailAction=transfer?'conversation':'followup',action=pending?'去处理':(transfer?'查看对话':'查看记录');
  var actionButton='<button type="button" class="'+(pending?'mt-primary':'mt-secondary')+'" data-mt-action="'+detailAction+'" data-id="'+esc(task.id)+'">'+action+'</button>';
  var summary=transfer?[task.reason,task.reasonDetail||task.excerpt].filter(Boolean).join('：'):[task.title,task.description&&task.description!==task.title?task.description:''].filter(Boolean).join('\n');
  var body='<p class="mt-task-summary">'+esc(summary)+'</p>';
  var meta=(pending&&Number.isFinite(task.deadline)?'<time class="mt-response-deadline'+(task.deadline<Date.now()?' is-overdue':'')+'" data-mt-countdown="'+task.deadline+'">'+countdown(task.deadline)+'</time>':'')+'<span class="mt-created-at">生成时间 <time datetime="'+new Date(task.createdAt).toISOString()+'">'+esc(time(task.createdAt))+'</time></span>';
  return '<article class="mt-card" data-my-todo-id="'+esc(task.id)+'" data-my-todo-type="'+esc(task.type)+'"><header class="mt-card-header"><span class="mt-patient-group"><strong class="mt-patient">'+esc(task.patient)+'</strong><span class="mt-task-type is-'+esc(task.type)+'">'+icon(task.type)+'<span>'+esc(typeLabel(task))+'</span></span></span>'+statusBadge(task)+'</header>'+body+(task.error?'<p class="mt-error">'+esc(task.error)+'</p>':'')+'<footer class="mt-card-footer"><span class="mt-time">'+meta+'</span>'+actionButton+'</footer></article>';
 }
 function matchesQuery(task,query){return window.TodoSearch&&typeof window.TodoSearch.matches==='function'?window.TodoSearch.matches(task,query):[task.patient,task.title,task.description,task.resultLabel].join(' ').toLowerCase().indexOf(String(query).trim().toLowerCase())>=0;}
 function list(){
  var query=state.query.trim().toLowerCase(),range=historyRange(),scoped=state.patientScoped&&!state.patientId?[]:model.list(state.patientId?{patientId:state.patientId}:{}),scopeTab=scoped.filter(function(t){return state.tab==='pending'?isPending(t):t.status==='completed'||t.status==='expired';}),all=scoped.filter(function(t){return (state.type==='all'||t.type===state.type)&&(!query||matchesQuery(t,state.query));});
  var pending=all.filter(isPending),history=all.filter(function(t){if(t.status!=='completed'&&t.status!=='expired'||!Number.isFinite(t.finishedAt)||range.error)return false;var d=day(t.finishedAt);return d>=range.from&&d<=range.to;}),items=(state.tab==='pending'?pending:history).filter(statusMatches);
  if(state.tab==='history')items.sort(function(a,b){return b.finishedAt-a.finishedAt;});
  var previousDay='',rows=items.map(function(task){var heading='';if(state.tab==='history'){var date=day(task.finishedAt);if(date!==previousDay){previousDay=date;heading='<h2 class="mt-day-title">'+(date===day(Date.now())?'今天 · ':date===shift(day(Date.now()),-1)?'昨天 · ':'')+date+'</h2>';}}return heading+card(task);}).join('');if(!items.length){
   var filtered=!!(state.query||state.type!=='all'||state.status!=='all'||state.tab==='history'&&state.period!=='all'),transferRecords=state.tab==='pending'&&state.type==='conversation'&&!state.query&&state.status==='all'?scoped.filter(function(task){return task.type==='conversation'&&(task.status==='completed'||task.status==='expired');}).length:0;
   if(state.patientScoped&&!scopeTab.length)rows='<div class="mt-empty mt-patient-empty"><p>'+(!state.patientId?'暂无法获取当前患者的待办':state.tab==='pending'?'当前患者暂无待办':'当前患者暂无历史记录')+'</p>'+(canViewAll?'<button type="button" data-mt-action="patient-all">查看全部待办</button>':'')+'</div>';
   else rows=transferRecords?'<div class="mt-empty"><p>当前没有待处理的转接待办</p><button type="button" data-mt-action="transfer-history">查看转接记录（'+transferRecords+'）</button></div>':'<div class="mt-empty">'+(range.error&&state.tab==='history'?'':filtered?'没有符合筛选条件的待办':state.tab==='pending'?'暂无待办':'暂无处理记录')+(filtered?'<button type="button" data-mt-action="reset">清除筛选</button>':'')+'</div>';
  }
  var count=filterCount(),toolbar='<section class="mt-toolbar"><nav class="mt-tabs" aria-label="待办与历史"><button type="button" data-mt-tab="pending" class="'+(state.tab==='pending'?'is-active':'')+'">待办 <b>'+pending.length+'</b></button><button type="button" data-mt-tab="history" class="'+(state.tab==='history'?'is-active':'')+'">历史 <b>'+history.length+'</b></button></nav><div class="mt-search-row"><label class="mt-search">'+icon('search')+'<input type="search" data-mt-field="query" aria-label="搜索患者或待办" placeholder="搜索患者或待办" value="'+esc(state.query)+'"></label><button type="button" class="mt-filter-trigger'+(count?' is-active':'')+'" data-mt-action="filter-open" aria-haspopup="dialog" aria-expanded="'+state.filterOpen+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4"/></svg><span>筛选</span>'+(count?'<b>'+count+'</b>':'')+'</button></div>'+filterSummary()+'</section>';
  return '<header class="mt-page-header"><h1>我的待办</h1><span class="mt-actor">'+esc(model.actor().name||'')+'</span></header>'+toolbar+(state.notice?'<div class="mt-notice" role="status">'+esc(state.notice)+'</div>':'')+(range.error&&state.tab==='history'?'<p class="mt-list-error" role="alert">'+esc(range.error)+'</p>':'')+'<section class="mt-list" aria-label="'+(state.tab==='pending'?'我的待办列表':'处理历史')+'">'+rows+'</section>';
 }
 function followupContext(task){
  var phone=typeof task.phone==='string'?task.phone.trim():'',canReveal=/^\d{11}$/.test(phone),display=phone||'未填写';
  if(canReveal&&!state.phoneVisible)display=phone.slice(0,3)+'****'+phone.slice(-4);
  return '<section class="mt-followup-context" aria-label="跟进患者信息"><header><strong>'+esc(task.patient)+'</strong>'+(task.scene?'<span> · '+esc(task.scene)+'</span>':'')+'</header><dl><dt>场景码</dt><dd data-mt-context="scene-code">'+esc(task.sceneCode||'未填写')+'</dd><dt>手机号</dt><dd><span data-mt-context="phone">'+esc(display)+'</span>'+(canReveal?'<button type="button" data-mt-action="phone-toggle" aria-label="'+(state.phoneVisible?'隐藏手机号':'查看手机号')+'" aria-pressed="'+state.phoneVisible+'">'+(state.phoneVisible?'收起':'查看')+'</button>':'')+'</dd></dl></section>';
 }
 function scopedTask(id){
  var task=model.get(id);
  return task&&(!state.patientScoped||state.patientId&&task.patientId===state.patientId)?task:null;
 }
 function detail(task){var pending=isPending(task),notes=(task.notes||[]).filter(function(note){return note.kind==='followup';}),draft=state.drafts[task.id]||'';return '<header class="mt-detail-header"><button type="button" class="mt-back" data-mt-action="back" aria-label="返回我的待办">‹</button><h1>'+(pending?'填写跟进':'跟进记录')+'</h1>'+statusBadge(task)+'</header><section class="mt-detail-body">'+followupContext(task)+'<article class="mt-detail-card"><h2>'+esc(task.title)+'</h2><div class="mt-detail-meta">'+followupMeta(task)+'</div></article>'+(pending?'<form id="mt-followup-form"><label class="mt-note-label" for="mt-note">跟进备注 <b>*</b></label><textarea id="mt-note" class="mt-note-input" data-mt-field="note" maxlength="1000" required placeholder="记录本次联系情况或核实结果">'+esc(draft)+'</textarea></form>':'')+notes.map(function(note){return '<article class="mt-note-record"><header><strong>'+esc(note.author||note.operator||model.actor().name||'')+'</strong><time>'+esc(time(note.createdAt||note.at||task.finishedAt))+'</time></header><p>'+esc(note.text||note.content||note.note||'')+'</p></article>';}).join('')+(state.error?'<p class="mt-error" role="alert">'+esc(state.error)+'</p>':'')+'</section>'+(pending?'<footer class="mt-detail-footer"><button type="button" class="mt-secondary" data-mt-action="back">返回</button><button type="submit" form="mt-followup-form" class="mt-primary" data-mt-submit'+(!draft.trim()?' disabled':'')+'>确认跟进</button></footer>':'');}
 function render(){
  if(searchComposing&&composingInput&&composingInput.isConnected){deferredRender=true;return;}deferredRender=false;
  var focused=document.activeElement,field=focused&&focused.getAttribute('data-mt-field'),caret=field==='query'?focused.selectionStart:null,listNode=host.querySelector('.mt-list'),scroll=listNode?listNode.scrollTop:0,helpBody=host.querySelector('.mt-help-body'),helpScroll=helpBody?helpBody.scrollTop:0,helpBodyFocused=helpBody&&focused===helpBody,task=state.detail?scopedTask(state.detail):null;
  var phoneContext=task?task.id+'|'+task.status:'';if(phoneContext!==state.phoneContext){state.phoneVisible=false;state.phoneContext=phoneContext;}
  if(state.detail&&!task){state.detail='';state.error='';state.notice='此待办已更新';}
  host.innerHTML='<div class="mt-surface"'+(state.help||state.filterOpen?' inert aria-hidden="true"':'')+'>'+(task?detail(task):list())+'</div>'+filterDialog()+(state.help?helpDialog():'');
  if(!task){var nextList=host.querySelector('.mt-list');if(nextList)nextList.scrollTop=scroll;}
  if(state.help){var body=host.querySelector('.mt-help-body');body.scrollTop=helpScroll;var modalFocus=helpBodyFocused?body:host.querySelector('[data-mt-action="help-close"]');if(modalFocus)modalFocus.focus({preventScroll:true});return;}
  if(state.filterOpen&&!field){var filterClose=host.querySelector('[data-mt-action="filter-close"]');if(filterClose)filterClose.focus({preventScroll:true});return;}
  if(field){var next=host.querySelector('[data-mt-field="'+field+'"]');if(next){next.focus({preventScroll:true});if(caret!==null)try{next.setSelectionRange(caret,caret);}catch(error){}}}
 }
 function openConversation(id){var task=scopedTask(id);if(!task||task.type!=='conversation')return;
  if(patientLocked||hubEntry){
   var chat=new URL('wecom-plugin.html',location.href);
   chat.hash='chat/'+encodeURIComponent(task.person||'')+'?pid='+encodeURIComponent(task.patientId);
   location.href=chat.href;
   return;
  }
  if(embedded&&window.parent!==window){window.parent.postMessage({type:'my-todos-open-conversation',taskId:task.id},location.origin);return;}var target=new URL('卓睦鸟患管平台-交互原型.html',location.href);target.searchParams.set('standalone','aggregate-chat');target.searchParams.set('patient',task.patient);target.searchParams.set('doctor',task.doctor||model.actor().name);if(task.scene)target.searchParams.set('scene',task.scene);target.hash='aggregate-chat';location.href=target.href;}
 host.addEventListener('click',function(event){
  if(state.help){if(event.target.classList.contains('mt-help-backdrop')||event.target.closest('[data-mt-action="help-close"]'))closeHelp();return;}
  var choice=event.target.closest('[data-mt-filter-choice]'),clear=event.target.closest('[data-mt-clear-filter]'),tab=event.target.closest('[data-mt-tab]'),button=event.target.closest('[data-mt-action]');
  if(state.filterOpen){
   if(choice){var filterField=choice.getAttribute('data-mt-filter-field'),value=choice.getAttribute('data-mt-filter-choice');state.filterDraft[filterField]=value;normalizeFilter(state.filterDraft);if(filterField==='period'&&value==='custom'){state.filterDraft.from=state.filterDraft.from||day(Date.now());state.filterDraft.to=state.filterDraft.to||day(Date.now());}state.filterError='';render();var selected=host.querySelector('[data-mt-filter-field="'+filterField+'"][data-mt-filter-choice="'+value+'"]');if(selected)selected.focus({preventScroll:true});return;}
   var filterAction=button&&button.getAttribute('data-mt-action');
   if(filterAction==='status-help'){state.help=true;render();return;}
   if(filterAction==='filter-close'||event.target.classList.contains('mt-filter-backdrop')){closeFilters();return;}
   if(filterAction==='filter-reset'){state.filterDraft=Object.assign(filterValues(),{type:'all',status:'all'},state.tab==='history'?{period:'all',from:'',to:''}:{});state.filterError='';render();return;}
   if(filterAction==='filter-apply'){var range=historyRange(state.filterDraft);if(state.tab==='history'&&range.error){state.filterError=range.error;render();return;}if(state.tab==='history')Object.assign(state,normalizeFilter(state.filterDraft));else{state.type=state.filterDraft.type;state.status='all';}state.statusByTab[state.tab]=state.status;state.notice='';closeFilters();return;}
   return;
  }
  if(clear){var clearField=clear.getAttribute('data-mt-clear-filter');state[clearField]='all';state.statusByTab[state.tab]=state.status;render();return;}
  if(tab){state.statusByTab[state.tab]=state.status;state.tab=tab.getAttribute('data-mt-tab');state.status=state.statusByTab[state.tab];normalizeFilter(state);state.notice='';render();return;}
  if(!button)return;var action=button.getAttribute('data-mt-action'),id=button.getAttribute('data-id');if(action==='filter-open'){openFilters();return;}if(action==='patient-all'){clearPatientScope();return;}
  if(action==='conversation'){openConversation(id);return;}if(action==='phone-toggle'){var phoneTask=state.detail&&scopedTask(state.detail);if(!phoneTask||!/^\d{11}$/.test(String(phoneTask.phone||'').trim()))return;state.phoneVisible=!state.phoneVisible;render();var phoneButton=host.querySelector('[data-mt-action="phone-toggle"]');if(phoneButton)phoneButton.focus({preventScroll:true});return;}if(action==='followup'){var task=scopedTask(id);if(!task||task.type!=='followup')return;state.detail=id;state.phoneVisible=false;state.error='';state.notice='';render();return;}if(action==='transfer-history'){state.tab='history';state.period='all';state.status='all';state.statusByTab.history='all';state.notice='';render();return;}if(action==='back'){state.detail='';state.error='';render();return;}if(action==='reset'){state.query='';state.type='all';state.status='all';state.statusByTab[state.tab]='all';state.period='all';render();}});
 host.addEventListener('input',function(event){if(state.help||state.filterOpen)return;var field=event.target.getAttribute('data-mt-field');if(field==='query'){if(searchComposing||event.isComposing){searchComposing=true;composingInput=event.target;return;}state.query=event.target.value;state.notice='';render();}if(field==='note'){state.drafts[state.detail]=event.target.value;saveDrafts();var count=host.querySelector('[data-mt-note-count]'),submit=host.querySelector('[data-mt-submit]');if(count)count.textContent=Array.from(event.target.value).length;if(submit)submit.disabled=!event.target.value.trim();}});
 host.addEventListener('compositionstart',function(event){if(event.target.getAttribute('data-mt-field')!=='query'||state.help||state.filterOpen)return;searchComposing=true;composingInput=event.target;});
 host.addEventListener('compositionend',function(event){if(event.target.getAttribute('data-mt-field')!=='query')return;var value=event.target.value,refresh=deferredRender||state.query!==value||!!state.notice;searchComposing=false;composingInput=null;state.query=value;state.notice='';if(refresh)render();});
 host.addEventListener('change',function(event){if(state.help||!state.filterOpen)return;var field=event.target.getAttribute('data-mt-field');if(field!=='from'&&field!=='to')return;state.filterDraft[field]=event.target.value;state.filterError='';render();});
 host.addEventListener('submit',function(event){if(state.help||state.filterOpen){event.preventDefault();return;}if(event.target.id!=='mt-followup-form')return;event.preventDefault();var id=state.detail;if(!scopedTask(id))return;var note=String(state.drafts[id]||'').trim(),result=model.completeFollowup(id,note);if(!result.ok){state.error=result.error||'提交失败，请重试';render();return;}delete state.drafts[id];saveDrafts();state.detail='';state.error='';state.tab='pending';state.status=state.statusByTab.pending;normalizeFilter(state);state.statusByTab.pending=state.status;state.notice='跟进已完成';render();});
 host.addEventListener('keydown',function(event){
  if(!state.help&&!state.filterOpen)return;
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();if(state.help)closeHelp();else closeFilters();return;}
  if(!state.help&&event.target.matches('[data-mt-filter-choice]')&&['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].indexOf(event.key)>=0){var siblings=Array.prototype.slice.call(event.target.parentNode.querySelectorAll('[data-mt-filter-choice]')),index=siblings.indexOf(event.target),offset=event.key==='ArrowRight'||event.key==='ArrowDown'?1:-1;event.preventDefault();siblings[(index+offset+siblings.length)%siblings.length].click();return;}
  if(event.key==='Tab'){var modal=host.querySelector(state.help?'[data-mt-help-dialog]':'[data-mt-filter-dialog]'),nodes=Array.prototype.slice.call(modal.querySelectorAll('button:not(:disabled):not([tabindex="-1"]),input:not(:disabled),[tabindex="0"]')),first=nodes[0],last=nodes[nodes.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}
 });
 var unsubscribe=model.subscribe(function(){render();}),countdownTimer=window.setInterval(refreshCountdowns,1000);window.addEventListener('pagehide',function(){window.clearInterval(countdownTimer);unsubscribe();model.dispose();window.DoctorReception.dispose();});render();
})();
