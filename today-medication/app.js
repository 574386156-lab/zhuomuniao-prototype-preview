(() => {
  "use strict";
  if (new URLSearchParams(location.search).get("embed") === "v2") document.body.classList.add("embed-v2");
  const $ = id => document.getElementById(id), today = new Date(2026,11,18,12);
  const sameDay=(a,b)=>a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();
  const plusDays=(d,n)=>new Date(d.getFullYear(),d.getMonth(),d.getDate()+n,12);
  const startWeek=d=>plusDays(d,-d.getDay()), fmtDate=d=>`${d.getFullYear()}年${d.getMonth()+1}月`;
  const records=[
    {id:"a",time:"08:00",minutes:480,name:"奥利司他胶囊",icon:"green",code:"S-TZ",dose:"每次1粒",frequency:"每日1次",meal:"随餐",strength:""},
    {id:"b",time:"12:30",minutes:750,name:"盐酸二甲双胍片",icon:"blue",code:"S-TZ",dose:"每次0.5g",frequency:"每日2次",meal:"随餐",strength:"0.5g"},
    {id:"c",time:"18:30",minutes:1110,name:"盐酸氨溴索片",icon:"yellow",code:"S-FA",dose:"每次30mg",frequency:"每日3次",meal:"不限餐",strength:"30mg"}
  ];
  const reminderEvening=[
    {name:"奥利司他胶囊",icon:"green",strength:"",dose:"每次1粒",meal:"餐后",code:"S-RX"},
    {name:"盐酸二甲双胍片",icon:"blue",strength:"0.5g",dose:"每次1片",meal:"餐后",code:"S-RX"},
    {name:"盐酸氨溴索片",icon:"yellow",strength:"30mg",dose:"每次1片",meal:"餐后",code:"S-RX"}
  ];
  const originalTasks=[
    {id:1,name:"奥司他韦胶囊",icon:"green",desc:"还有 2 天 · 余量 2 粒"},
    {id:2,name:"盐酸氨溴索片",icon:"yellow",desc:"还有 3 天 · 余量 6 片"},
    {id:3,name:"盐酸二甲双胍片",icon:"blue",desc:"余量待确认"}
  ];
  let currentMinutes=660, selected=new Date(today), anchor=new Date(today), expanded=false, pickerYear=today.getFullYear(), empty=false, tab="today", tasks=originalTasks.slice(), active=0, toastTimer, lastDismissed=null, focusBefore=null;
  const SVG_ICONS={"clock":"<svg class=\"icon clock\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6l4 2\"/></svg>","calendar":"<svg class=\"icon calendar\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M8 2v4\"/><path d=\"M16 2v4\"/><rect width=\"18\" height=\"18\" x=\"3\" y=\"4\" rx=\"2\"/><path d=\"M3 10h18\"/><path d=\"m9 16 2 2 4-4\"/></svg>","chart":"<svg class=\"icon chart\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M5 21v-6\"/><path d=\"M12 21V3\"/><path d=\"M19 21V9\"/></svg>","left":"<svg class=\"icon left\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m15 18-6-6 6-6\"/></svg>","right":"<svg class=\"icon right\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m9 18 6-6-6-6\"/></svg>","down":"<svg class=\"icon down\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"m6 9 6 6 6-6\"/></svg>","dots":"<svg class=\"icon dots\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/></svg>","circle":"<svg class=\"icon circle\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"1\"/></svg>","shield":"<svg class=\"icon shield\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/></svg>","heart":"<svg class=\"icon heart\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5\"/></svg>","wifi":"<svg class=\"icon wifi\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 20h.01\"/><path d=\"M2 8.82a15 15 0 0 1 20 0\"/><path d=\"M5 12.859a10 10 0 0 1 14 0\"/><path d=\"M8.5 16.429a5 5 0 0 1 7 0\"/></svg>","signal":"<svg class=\"icon signal\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M2 20h.01\"/><path d=\"M7 20v-4\"/><path d=\"M12 20v-8\"/><path d=\"M17 20V8\"/><path d=\"M22 4v16\"/></svg>","battery":"<svg class=\"icon battery\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M10 10v4\"/><path d=\"M14 10v4\"/><path d=\"M22 14v-4\"/><path d=\"M6 10v4\"/><rect x=\"2\" y=\"6\" width=\"16\" height=\"12\" rx=\"2\"/></svg>","x":"<svg class=\"icon x\" aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/></svg>"};
  const icon=(name)=>SVG_ICONS[name]||"";
  const pill=(color)=>`<span class="pill-icon"><img src="assets/pill-${color}.png" alt="" draggable="false"></span>`;
  function toClock(m){return String(Math.floor(m/60)).padStart(2,'0')+":"+String(m%60).padStart(2,'0')}
  function timeDiff(m){return (m>=60?Math.floor(m/60)+" 小时 ":"")+(m%60?m%60+" 分":(m===0?"0 分":"")).trim()}
  function upcoming(){return empty?[]:records.filter(r=>r.minutes>=currentMinutes).sort((a,b)=>a.minutes-b.minutes)}
  function reminderMeds(r){return r.time==="18:30"?reminderEvening:records.filter(item=>item.minutes===r.minutes).map(item=>({...item,code:"S-RX"}))}
  function heroSummary(r){const meds=reminderMeds(r);
    if(meds.length>1){const names=meds.slice(0,2).map(item=>item.name).join(" · ");return `<div class="hero-drug multiple"><span class="hero-drug-name" title="${names}">${names}</span><span class="hero-med-count">等 ${meds.length} 种药 <span aria-hidden="true">›</span></span></div>`}
    const med=meds[0]||r;return `<div class="hero-drug single"><span class="hero-drug-name">${med.name}</span>${med.strength?`<span class="hero-strength">${med.strength}</span>`:""}</div>`;
  }
  function renderHero(){let r=upcoming()[0],hero=$("hero");$("statusTime").textContent=toClock(currentMinutes);hero.classList.toggle("empty",!r);hero.disabled=!r;
    if(!r){hero.innerHTML=`<img class="hero-art" src="assets/alarm-empty.png" alt=""><div class="hero-empty-title">暂无用药提醒</div><div class="hero-empty-text">今日暂无待提醒的用药</div>`;return}
    hero.innerHTML=`<div class="hero-label">${icon("clock")} 下次用药提醒</div><img class="hero-art" src="assets/hero-pills.png" alt=""><div class="hero-line"><span class="hero-time">${r.time}</span><span class="hero-countdown">${r.minutes===currentMinutes?"现在":"还有 "+timeDiff(r.minutes-currentMinutes)}</span></div>${heroSummary(r)}`;
  }
  function renderTasks(scrollToIndex=true){const car=$("carousel");car.innerHTML=tasks.length?tasks.map(t=>`<article class="todo-card ${tasks.length===1?"single":""}" data-task="${t.id}">${pill(t.icon)}<div class="todo-info"><div class="todo-name" title="${t.name}">${t.name}</div><div class="todo-sub">${t.desc}</div></div><button class="todo-close" data-dismiss="${t.id}" aria-label="关闭 ${t.name} 待办">关闭</button><button class="todo-primary" data-refill="${t.id}">续方复购</button></article>`).join(""):"";
    if(!tasks.length){car.innerHTML='<div class="todo-empty" style="flex:1">暂无待办</div>'; $("pagination").innerHTML="";return}
    active=Math.max(0,Math.min(active,tasks.length-1));drawDots();if(scrollToIndex)requestAnimationFrame(()=>goTask(active,false));
  }
  function drawDots(){ $("pagination").innerHTML=tasks.length>1?tasks.map((_,i)=>`<button class="dot ${i===active?"active":""}" data-index="${i}" aria-label="待办第 ${i+1} 条" aria-current="${i===active}"></button>`).join(""):""; }
  function taskStep(){const car=$("carousel"), card=car.querySelector(".todo-card");return card?card.offsetWidth+9:1;}
  function goTask(i,smooth=true){if(!tasks.length)return;active=Math.max(0,Math.min(i,tasks.length-1));$("carousel").scrollTo({left:active*taskStep(),behavior:smooth?"smooth":"auto"});drawDots();}
  function showToast(text,canUndo=false){clearTimeout(toastTimer);$("toastText").textContent=text;$("undo").hidden=!canUndo;$("toast").hidden=false;toastTimer=setTimeout(()=>$("toast").hidden=true,4500)}
  function dismissTask(id){const index=tasks.findIndex(t=>t.id===id);if(index<0)return;lastDismissed={task:tasks[index],index};tasks.splice(index,1);active=Math.min(index,tasks.length-1);renderTasks();showToast("已关闭本条待办",true)}
  function renderCalendar(){const month=$("monthText");month.textContent=fmtDate(anchor);
    $("calendarHandle").setAttribute("aria-expanded",String(expanded));
    $("calendarHandle").setAttribute("aria-label",expanded?"收起月历":"展开月历");
    $("calendarHandleText").textContent=expanded?"收起月历":"展开月历";
    $("calendarHandleArrow").textContent=expanded?"⌃":"⌄";
    $("prevLabel").textContent=expanded?"上月":"上周";
    $("nextLabel").textContent=expanded?"下月":"下周";
    $("prevDate").setAttribute("aria-label",expanded?"上一月":"上一周");
    $("nextDate").setAttribute("aria-label",expanded?"下一月":"下一周");
    $("prevDate").setAttribute("title",expanded?"上一月":"上一周");$("nextDate").setAttribute("title",expanded?"下一月":"下一周");
    let first=expanded?startWeek(new Date(anchor.getFullYear(),anchor.getMonth(),1,12)):startWeek(anchor);
    let count=7;if(expanded){let firstOf=new Date(anchor.getFullYear(),anchor.getMonth(),1,12),last=new Date(anchor.getFullYear(),anchor.getMonth()+1,0,12);count=Math.ceil((firstOf.getDay()+last.getDate())/7)*7}
    $("calendarDates").innerHTML=Array.from({length:count},(_,i)=>{const d=plusDays(first,i),sel=sameDay(d,selected),has=!empty&&sameDay(d,today),other=d.getMonth()!==anchor.getMonth();return `<button class="date-button ${sel?"selected":""} ${has?"has-record":""} ${other?"other":""}" data-date="${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}" aria-label="${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日" aria-pressed="${sel}">${d.getDate()}</button>`}).join("");
  }
  function changeCalendar(direction){closeMonthPicker();if(expanded){anchor=new Date(anchor.getFullYear(),anchor.getMonth()+direction,1,12)}else{anchor=plusDays(anchor,direction*7)}renderCalendar()}
  function closeMonthPicker(){$("monthPicker").hidden=true;$("monthSelect").setAttribute("aria-expanded","false")}
  function renderMonthPicker(){ $("pickerYear").textContent=pickerYear+"年";
    $("monthOptions").innerHTML=Array.from({length:12},(_,i)=>{const isActive=pickerYear===anchor.getFullYear()&&i===anchor.getMonth();return `<button class="month-option ${isActive?"active":""}" data-month="${i}" aria-label="${pickerYear}年${i+1}月" aria-pressed="${isActive}">${i+1}月</button>`}).join("");
  }
  function toggleMonthPicker(){if(!$("monthPicker").hidden){closeMonthPicker();return}pickerYear=anchor.getFullYear();renderMonthPicker();$("monthPicker").hidden=false;$("monthSelect").setAttribute("aria-expanded","true")}
  function toggleCalendar(){closeMonthPicker();expanded=!expanded;renderCalendar()}
  function recordRow(r,past){return `<div class="record-row ${past?"past":""}"><time class="record-time">${r.time}</time><button class="record-item" data-record="${r.id}" aria-label="查看 ${r.time} ${r.name} 提醒详情">${pill(r.icon)}<div class="record-copy"><div class="record-name-row"><span class="record-name">${r.name}</span><span class="tag">${r.code}</span></div><div class="record-description">${r.dose} · ${r.frequency} · ${r.meal}</div></div></button></div>`}
  function renderRecords(){let isToday=sameDay(selected,today);$("recordTitle").textContent=isToday?"今日服药记录":`${selected.getMonth()+1}月${selected.getDate()}日服药记录`;if(empty||!isToday){$("recordList").innerHTML=`<div class="empty-records"><img src="assets/records-empty.png" alt=""><strong>${isToday?"今日":"当日"}暂无服药记录</strong><p>服药记录将在这里显示</p></div>`;return}
    const future=records.filter(r=>r.minutes>=currentMinutes).sort((a,b)=>a.minutes-b.minutes),past=records.filter(r=>r.minutes<currentMinutes).sort((a,b)=>b.minutes-a.minutes);
    $("recordList").innerHTML=(future.length?`<div class="record-group">${future.map(r=>recordRow(r,false)).join("")}</div>`:"")+(future.length&&past.length?'<div class="divider"></div>':"")+(past.length?`<div class="record-group past">${past.map(r=>recordRow(r,true)).join("")}</div>`:"");
  }
  function renderPlans(){ $("plans").innerHTML=records.map(r=>`<article class="plan-card"><button class="plan-detail" data-record="${r.id}">查看 ›</button><h3>${r.name} ${r.strength}</h3><span class="tag">${r.dose}</span><span class="tag">${r.frequency}</span><span class="tag">${r.meal}</span><p>提醒 ${r.time}</p></article>`).join("")+`<p class="plan-tip">用药计划页面为演示摘要；今日用药页面及其交互是本原型的主要范围。</p>`; }
  function switchTab(next){tab=next;$("tabToday").classList.toggle("active",tab==="today");$("tabPlan").classList.toggle("active",tab==="plan");$("todayPage").hidden=tab!=="today";$("planPage").hidden=tab!=="plan";$("tabToday").setAttribute("aria-selected",String(tab==="today"));$("tabPlan").setAttribute("aria-selected",String(tab==="plan"));$("screenScroll").scrollTop=0;}
  function renderAll(){renderHero();renderTasks();renderCalendar();renderRecords();renderPlans()}
  function showSheet(title,subtitle,content,footnote=""){closeMenu();focusBefore=document.activeElement;$("sheetTitle").innerHTML=title;$("sheetSubtitle").textContent=subtitle;$("sheetContent").innerHTML=content;$("sheetFootnote").textContent=footnote;$("sheetFootnote").hidden=!footnote;$("overlay").hidden=false;requestAnimationFrame(()=>$("closeSheet").focus({preventScroll:true}));}
  const sheetMed=r=>`<article class="sheet-med">${pill(r.icon)}<div class="sheet-med-text"><div class="sheet-med-title">${r.name}</div>${r.strength?`<div class="strength">${r.strength}</div>`:""}<div class="sheet-med-sub"><span class="dose">${r.dose}</span><span>${r.meal}</span></div></div><span class="scenecode">场景码 ${r.code}</span></article>`;
  function openReminder(time,list){let hour=+time.slice(0,2),period=hour<12?"上午":hour<18?"下午":"晚上";showSheet(`${icon("clock")} ${period} ${time} 用药提醒`,`共 ${list.length} 种药物 · 请按医嘱服用`,list.map(sheetMed).join(""),"本提醒按用药计划时间推送，具体用量请遵医嘱。")}
  function openRecord(id){const r=records.find(x=>x.id===id);if(!r)return;openReminder(r.time,reminderMeds(r));}
  function openRefill(id){
    const t=tasks.find(x=>x.id===id);if(!t)return;
    if(document.body.classList.contains("embed-v2")&&window.parent!==window){
      window.parent.postMessage({type:"patient-miniapp:v2-open-refill-detail",task:{id:t.id,name:t.name,desc:t.desc,icon:t.icon}},"*");
      return;
    }
    showSheet("续方复购",t.name,`<div class="refill-info"><strong>${t.name}</strong><br>${t.desc}<br>此为续方复购入口演示，未连接实际购药服务，不会生成处方或订单。</div><button class="refill-action" id="returnFromRefill">返回</button>`)
  }
  function closeSheet(){if($("overlay").hidden)return;$("overlay").hidden=true;if(focusBefore&&document.contains(focusBefore))focusBefore.focus({preventScroll:true})}
  function closeMenu(){$("demoMenu").hidden=true;$("menuToggle").setAttribute("aria-expanded","false")}
  function reset(){closeMonthPicker();empty=false;currentMinutes=660;selected=new Date(today);anchor=new Date(today);expanded=false;tasks=originalTasks.slice();active=0;lastDismissed=null;$("timeSelect").value="660";switchTab("today");renderAll();closeMenu();closeSheet();showToast("已恢复演示初始状态")}
  $("hero").addEventListener("click",()=>{const r=upcoming()[0];if(r)openRecord(r.id)});
  $("tabToday").addEventListener("click",()=>switchTab("today"));$("tabPlan").addEventListener("click",()=>switchTab("plan"));
  $("back").addEventListener("click",()=>{if(tab==="plan")switchTab("today");else showToast("当前为今日用药原型")});
  $("menuToggle").addEventListener("click",()=>{const open=$("demoMenu").hidden;$("demoMenu").hidden=!open;$("menuToggle").setAttribute("aria-expanded",String(open))});$("resetDemo").addEventListener("click",reset);
  $("timeSelect").addEventListener("change",e=>{currentMinutes=+e.target.value;empty=false;renderHero();renderRecords();renderCalendar();closeMenu()});
  $("normalMode").addEventListener("click",()=>{empty=false;selected=new Date(today);anchor=new Date(today);renderAll();switchTab("today");closeMenu()});
  $("emptyMode").addEventListener("click",()=>{empty=true;selected=new Date(today);anchor=new Date(today);renderAll();switchTab("today");closeMenu()});
  $("restoreTasks").addEventListener("click",()=>{tasks=originalTasks.slice();active=0;renderTasks();closeMenu()});
  $("showEvening").addEventListener("click",()=>openReminder("18:30",reminderEvening));
  $("monthSelect").addEventListener("click",toggleMonthPicker);
  $("prevYear").addEventListener("click",()=>{pickerYear--;renderMonthPicker()});
  $("nextYear").addEventListener("click",()=>{pickerYear++;renderMonthPicker()});
  $("monthOptions").addEventListener("click",e=>{const b=e.target.closest("[data-month]");if(!b)return;anchor=new Date(pickerYear,+b.dataset.month,1,12);expanded=true;closeMonthPicker();renderCalendar()});
  $("calendarHandle").addEventListener("click",toggleCalendar);
  $("prevDate").addEventListener("click",()=>changeCalendar(-1));$("nextDate").addEventListener("click",()=>changeCalendar(1));
  $("todayButton").addEventListener("click",()=>{closeMonthPicker();selected=new Date(today);anchor=new Date(today);renderCalendar();renderRecords()});
  $("calendarDates").addEventListener("click",e=>{const b=e.target.closest("[data-date]");if(!b)return;const [y,m,d]=b.dataset.date.split("-").map(Number);selected=new Date(y,m-1,d,12);anchor=new Date(selected);renderCalendar();renderRecords()});
  $("pagination").addEventListener("click",e=>{const b=e.target.closest("[data-index]");if(b)goTask(+b.dataset.index)});
  const car=$("carousel");let dragStart=0,scrollStart=0,dragging=false,moved=false,suppressUntil=0;
  car.addEventListener("pointerdown",e=>{if(e.pointerType!=="mouse"||e.button!==0)return;dragging=true;moved=false;dragStart=e.clientX;scrollStart=car.scrollLeft});
  window.addEventListener("pointermove",e=>{if(!dragging)return;const dx=e.clientX-dragStart;if(Math.abs(dx)>6)moved=true;if(moved){car.classList.add("dragging");car.scrollLeft=scrollStart-dx;e.preventDefault()}});
  function finishDrag(){if(!dragging)return;dragging=false;car.classList.remove("dragging");if(moved){suppressUntil=performance.now()+300;goTask(Math.round(car.scrollLeft/taskStep()))}}
  window.addEventListener("pointerup",finishDrag);window.addEventListener("pointercancel",finishDrag);
  let scrollTimer;car.addEventListener("scroll",()=>{clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{if(!dragging){const i=Math.min(tasks.length-1,Math.max(0,Math.round(car.scrollLeft/taskStep())));if(i!==active){active=i;drawDots()}}},75)});
  car.addEventListener("click",e=>{if(performance.now()<suppressUntil){e.preventDefault();return}const d=e.target.closest("[data-dismiss]"),r=e.target.closest("[data-refill]");if(d)dismissTask(+d.dataset.dismiss);if(r)openRefill(+r.dataset.refill)});
  $("undo").addEventListener("click",()=>{if(lastDismissed){tasks.splice(lastDismissed.index,0,lastDismissed.task);active=lastDismissed.index;lastDismissed=null;renderTasks();showToast("已恢复待办")}});
  $("recordList").addEventListener("click",e=>{let r=e.target.closest("[data-record]");if(r)openRecord(r.dataset.record)});$("plans").addEventListener("click",e=>{let r=e.target.closest("[data-record]");if(r)openRecord(r.dataset.record)});
  $("closeSheet").addEventListener("click",closeSheet);$("scrim").addEventListener("click",closeSheet);$("sheetContent").addEventListener("click",e=>{if(e.target.id==="returnFromRefill")closeSheet()});
  let startY=null;$("sheetDrag").addEventListener("pointerdown",e=>{startY=e.clientY;$("sheetDrag").setPointerCapture(e.pointerId)});$("sheetDrag").addEventListener("pointerup",e=>{if(startY!==null&&e.clientY-startY>45)closeSheet();startY=null});
  document.addEventListener("click",e=>{if(!$("monthPicker").hidden&&!e.target.closest("#monthPicker")&&!e.target.closest("#monthSelect"))closeMonthPicker();if(!$("demoMenu").hidden&&!e.target.closest("#demoMenu")&&!e.target.closest("#menuToggle"))closeMenu()});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeSheet();closeMenu();closeMonthPicker()}if(e.key==="Tab"&&!$("overlay").hidden){let fs=[...$("overlay").querySelectorAll("button:not([hidden])")];let first=fs[0],last=fs.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
  const embedReminderCatalog = [
    {name:"奥利司他胶囊",icon:"green",strength:"",dose:"每次1粒",meal:"餐后",time:"18:30",codes:["S-RX","S-TZ"]},
    {name:"盐酸二甲双胍片",icon:"blue",strength:"0.5g",dose:"每次1片",meal:"餐后",time:"18:30",codes:["S-RX","S-TZ"]},
    {name:"盐酸氨溴索片",icon:"yellow",strength:"30mg",dose:"每次1片",meal:"餐后",time:"18:30",codes:["S-RX","S-FA"]},
    {name:"阿托伐他汀钙片",icon:"blue",strength:"20mg",dose:"每次1片",meal:"睡前",time:"21:00",codes:["S-YD"]}
  ];
  function embedReminderMeds(time, channel) {
    const meds = embedReminderCatalog.filter(m => m.time === time && m.codes.includes(channel));
    if (meds.length) return meds.map(m => ({...m, code: channel}));
    if (time === "18:30") return reminderEvening.map(m => ({...m, code: channel || "S-RX"}));
    return records.filter(r => r.time === time).map(r => ({...r, code: channel || "S-RX"}));
  }
  window.addEventListener("message", e => {
    const data = e.data;
    if (!data || data.type !== "v2-open-reminder-sheet") return;
    const time = String(data.time || "");
    if (!/^\d{2}:\d{2}$/.test(time)) return;
    const list = embedReminderMeds(time, String(data.channel || "S-RX"));
    if (list.length) openReminder(time, list);
  });
  renderAll();switchTab("today");
})();
