'use strict';
(() => {
  const M=window.QModel, store=window.QStore;
  const icons={...window.quadernoIcons,edit:'m4 20 4-1 11-11-3-3L5 16zm10-13 3 3',download:'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4'};
  const sections={oggi:'Oggi',agenda:'Agenda',attivita:'Attività',idee:'Idee',soldi:'Finanze',obiettivi:'Obiettivi'};
  const sectionOrder=Object.keys(sections);
  const mobileSlots=['oggi','agenda','quick','soldi','obiettivi'];
  const desktopPages=sectionOrder.filter(page=>page!=='idee');
  const agendaViews=[['agenda','Calendario'],['attivita',sections.attivita],['idee',sections.idee]];
  const mobileTarget=page=>['attivita','idee'].includes(page)?'agenda':page;
  const areas=['Tutte',...M.areas];
  const defaultTopics={Lavoro:['Post per clienti','Landing Evolution','Progetti clienti'],Personale:['Progetti personali','Vita quotidiana']};
  const palette=[['Salvia','#849668'],['Argilla','#c07862'],['Lilla','#9d8dbb'],['Sabbia','#c8a572'],['Petrolio','#60938b'],['Rosa','#c68491']];
  const defaultColors={ 'Landing Evolution':'#849668','Post per clienti':'#c07862','Progetti clienti':'#9d8dbb','Progetti personali':'#60938b','Vita quotidiana':'#c8a572' };
  const colorStyle=(color,fallback=palette[0][1])=>`--tint:${M.validColor(color)?color:fallback}`;
  const sectionColors={oggi:'#6f8cc4',agenda:'#6f8cc4',attivita:'#6f8cc4',soldi:'#6f8cc4',idee:'#6f8cc4',obiettivi:'#6f8cc4',profilo:'#6f8cc4'};
  const openingMonth=monthStart(M.today()<M.start?M.start:M.today());
  const state={page:'oggi',taskArea:'Tutte',ideaArea:'Lavoro',topic:'',project:'',calendar:'Mese',day:M.today(),money:'Analisi',moneyArea:'Tutte',period:openingMonth,reportPeriod:M.analysisStart('Trimestre',openingMonth),analysisMode:'Trimestre',analysisFlow:'Uscite',incomeGroup:'project',customRange:null,goalKind:'Tutti',goalHorizon:'Qualsiasi durata',sellers:[],ready:false,error:'',busy:false,sellerError:'',sellerTime:null};
  Object.assign(state,{homeArea:'Tutte',calendarArea:'Tutte',calendarKind:'Tutti',taskQuery:'',taskView:'Aperte',taskWhen:'Tutte',ideaQuery:'',profileReturn:'oggi',selItem:'',selGoal:''});
  const drill={month:'',compareMonth:'',focus:'',group:null}, analysisScroll=new Map();
  let data=M.blank(), timer, activeTrigger, loadingSellers=null, routeMotion;
  const profileDefaults={name:'',area:'Lavoro',moneyArea:'Tutte',remind:null,color:'#849668'};
  const profile=(records=data)=>records.profiles[0]??profileDefaults;
  const view=document.querySelector('#view'), sheet=document.querySelector('#sheet'), content=document.querySelector('#sheet-content'), toast=document.querySelector('#toast');
  const sideNav=document.querySelector('#side-nav'), rail=document.querySelector('#bottom-nav'), railTrack=rail.querySelector('.tabbar-track');
  const profileTrigger=document.querySelector('.profile-trigger');
  const wide=matchMedia('(min-width: 1100px)'), mobile=matchMedia('(max-width: 799px)'), reduced=matchMedia('(prefers-reduced-motion: reduce)'), scrollPositions=new Map();
  const enc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const dateFormat=new Intl.DateTimeFormat('it-IT',{timeZone:'UTC',day:'numeric',month:'long'});
  const monthFormat=new Intl.DateTimeFormat('it-IT',{timeZone:'UTC',month:'long',year:'numeric'});
  const fullFormat=new Intl.DateTimeFormat('it-IT',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const exactFormat=new Intl.DateTimeFormat('it-IT',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'});
  const shortMonth=new Intl.DateTimeFormat('it-IT',{timeZone:'UTC',month:'short'});
  const compactDay=new Intl.DateTimeFormat('it-IT',{timeZone:'UTC',day:'numeric',month:'short'});
  const dateLabel=value=>value?dateFormat.format(M.toDate(value)):'Senza data';
  const monthLabel=value=>monthFormat.format(M.toDate(value));
  const cap=value=>value.charAt(0).toUpperCase()+value.slice(1);
  function monthStart(value) {return value.slice(0,7)+'-01';}
  const defaultDate=()=>state.page==='agenda'&&state.calendar!=='Prossimi 30 giorni'?state.day:M.today();
  const financialDate=()=>defaultDate()<M.start?M.start:defaultDate();
  const defaultFinanceArea=()=>state.page==='soldi'&&M.areas.includes(state.moneyArea)?state.moneyArea:profile().area;
  const dayOrder=(a,b)=>a.date.localeCompare(b.date);
  const icon=key=>`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key]}"></path></svg>`;
  const button=(label,action,value='',style='text-button',iconName='')=>`<button class="${style}" type="button" data-action="${action}" data-value="${enc(value)}">${iconName?icon(iconName):''}${enc(label)}</button>`;
  const iconButton=(key,label,action,value='',disabled=false)=>`<button class="icon-button" type="button" data-action="${action}" data-value="${enc(value)}" aria-label="${enc(label)}" ${disabled?'disabled':''}>${icon(key)}</button>`;
  function navButton(id) {
    const {outline,solid}=window.quadernoNavigationIcons[id];
    return `<button class="nav-button" type="button" data-action="navigate" data-value="${id}"><span class="nav-symbol" aria-hidden="true">
      <svg class="ico nav-outline" viewBox="0 0 24 24"><path d="${outline}"></path></svg><svg class="nav-solid" viewBox="0 0 24 24" fill="currentColor" fill-rule="evenodd"><path d="${solid}"></path></svg></span><span class="nav-label">${sections[id]}</span></button>`;
  }
  const desktopNav=desktopPages.map(navButton).join('');
  const mobileNav=mobileSlots.map(id=>id==='quick'
    ?`<button class="nav-add" type="button" aria-label="Aggiungi" aria-haspopup="dialog" aria-controls="sheet" aria-expanded="false" data-action="quick">${icon('plus')}</button>`
    :navButton(id)).join('');
  const header=(title,sub='',actions='')=>`<header class="page-head"><div class="page-heading"><h1>${enc(title)}</h1>${sub?`<p class="${title==='Oggi'?'home-date':''}">${enc(sub)}</p>`:''}</div>${actions}</header>`;
  const block=(title,link='')=>`<div class="block-title"><h2>${enc(title)}</h2>${link}</div>`;
  const empty=value=>`<p class="empty">${enc(value)}</p>`;
  const list=(rows,fallback)=>`<div class="card list-card">${rows||empty(fallback)}</div>`;
  const stamp=(symbol,tone='')=>`<span class="stamp ${tone}" aria-hidden="true">${icon(symbol)}</span>`;
  const segment=(values,current,action,label)=>`<div class="segmented ${action==='money-mode'?'money-tabs':''}" role="group" aria-label="${enc(label)}">${values.map(value=>`<button type="button" data-action="${action}" data-value="${enc(value)}" aria-pressed="${value===current}">${enc(value)}</button>`).join('')}</div>`;
  const agendaTabs=()=>`<div class="segmented agenda-tabs" role="group" aria-label="Viste dell’agenda">${agendaViews.map(([page,label],index)=>`<button type="button" data-action="navigate" data-value="${page}" aria-pressed="${state.page===page}">${icon(['calendar','activity','idea'][index])}${label}</button>`).join('')}</div>`;
  const taskMeta=task=>[task.project,task.category||task.area].filter(Boolean).join(' · ');
  const searchKey=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('it');
  const matches=(query,...values)=>!query||searchKey(values.join(' ')).includes(searchKey(query));
  const inArea=(row,area)=>area==='Tutte'||row.area===area;
  const calendarKinds=['Tutti','Eventi','Attività','Finanze'];
  const search=(key,label)=>`<form class="search-bar" role="search" data-search="${key}"><input type="search" name="query" aria-label="${enc(label)}" placeholder="${enc(label)}" value="${enc(state[key])}" maxlength="140"><button class="search-submit icon-button" type="submit" aria-label="Cerca">${icon('search')}</button>${state[key]?iconButton('close','Azzera ricerca','clear-search',key):''}</form>`;
  const isTaskToday=(task,today)=>task.workDate===today||task.due===today;
  function taskRows(rows) {
    return rows.map(t=>`<div class="list-row ${t.done?'is-done':''}"><button type="button" class="check" data-action="toggle-task" data-value="${enc(t.id)}" aria-label="${enc(t.title)}" aria-pressed="${t.done}">${t.done?icon('check'):''}</button>
      <button class="row-copy plain-row" type="button" data-action="edit-task" data-value="${enc(t.id)}"><span class="row-title">${enc(t.title)}</span><span class="row-meta"><span class="task-area" data-area="${enc(t.area)}" title="${enc(t.area)}"></span>${enc(taskMeta(t))}</span></button>
      ${t.due?`<span class="date-chip ${!t.done&&t.due<M.today()?'overdue':''}">${enc(dateLabel(t.due))}</span>`:''}</div>`).join('');
  }
  function entry(day,title,meta,action,id,right='') {
    const d=M.toDate(day);
    return `<button class="list-row date-entry" type="button" data-action="${action}" data-value="${enc(id)}"><span class="day-dot"><b>${d.getUTCDate()}</b>${enc(shortMonth.format(d).replace('.',''))}</span><span class="row-copy"><span class="row-title">${enc(title)}</span><span class="row-meta">${enc(meta)}</span></span>${right?`<span class="row-end">${enc(right)}</span>`:''}</button>`;
  }
  function actDay(t,d,due) {
    return {date:d,title:t.title,meta:[due?'Consegna':'Attività',taskMeta(t)].filter(Boolean).join(' · '),action:'edit-task',id:t.id,area:t.area,kind:'Attività',remind:due?t.remind:null};
  }
  function sellers() {return M.projectSellers(data,state.sellers);}
  function pending(to) {
    return [...M.pending(data,to),...sellers().filter(row=>row.status==='planned'&&row.date<to).map(row=>({...row,remaining:row.cents})),
      ...M.openShares(data).filter(row=>row.date&&row.date<to&&row.remaining).map(row=>({...row,direction:'in',shareRecord:true}))];
  }
  function scheduled(from,to) {
    const pick=date=>M.inRange(date,from,to);
    const entries=[];
    for (const e of data.events.filter(row=>pick(row.date))) entries.push({date:e.date,title:e.title,meta:[e.time,e.project||e.area].filter(Boolean).join(' · '),action:'edit-event',id:e.id,area:e.area,kind:'Eventi',remind:e.remind});
    for (const t of data.tasks.filter(row=>!row.done)) {
      if (pick(t.workDate)&&t.workDate!==t.due) entries.push(actDay(t,t.workDate,false));
      if (pick(t.due)) entries.push(actDay(t,t.due,true));
    }
    for (const m of pending(to).filter(row=>pick(row.date))) entries.push({date:m.date,title:m.title,meta:[m.category,m.external?'Landing Sellers':m.direction==='in'?'Da ricevere':'Da pagare'].filter(Boolean).join(' · '),action:m.shareRecord?'share-detail':'movement-detail',id:m.id,right:M.money(m.remaining),area:m.area,kind:'Finanze',remind:m.remind});
    return entries.sort((a,b)=>a.date.localeCompare(b.date)||a.meta.localeCompare(b.meta));
  }
  const datedRows=items=>items.map(x=>entry(x.date,x.title,x.meta,x.action,x.id,x.right)).join('');
  const benefit=(name,cents,symbol,tone)=>`<div class="metric">${stamp(symbol,tone)}<div><p>${name}</p><strong>${M.money(cents)}</strong></div></div>`;
  function cashRatio(result) {
    const total=result.in+result.out;
    return total?`<div class="cash-ratio" aria-hidden="true">${result.in?`<span style="flex:${result.in}"></span>`:''}${result.out?`<span class="out" style="flex:${result.out}"></span>`:''}</div>`:'';
  }
  function hero(period,area='Tutte',hasLink=true) {
    const result=M.summary(data,period,M.month(period,1),area,sellers());
    return `<div class="card hero"><div class="hero-title"><span class="small-caps">${hasLink?enc(cap(monthLabel(period))):'Differenza del mese'}</span>${hasLink?button('Apri Finanze','home-money',period):stamp('chart')}</div>
      <strong class="hero-amount">${M.money(result.net)}</strong>${hasLink?'<p class="hero-caption">Differenza del mese</p>':''}
      ${cashRatio(result)}<div class="hero-metrics">${benefit('Entrate ricevute',result.in,'up','olive')}${benefit('Uscite pagate',result.out,'down','brick')}</div></div>`;
  }
  const goalKind=goal=>goal.metric==='steps'?'Non economico':'Economico';
  const goalDeadline=goal=>exactFormat.format(M.toDate(goal.end));
  const goalColor=goal=>goal.color??((goal.metric??'steps')==='steps'?palette[2][1]:palette[0][1]);
  function goalRing(pct,symbol,label) {
    return `<span class="goal-ring" style="--pct:${Math.max(0,Math.min(100,pct))}%" aria-hidden="true"><span>${label||icon(symbol)}</span></span>`;
  }
  function goalCard(goal,result=M.goalProgress(data,goal,sellers())) {
    const {current,target}=result;
    const pct=Math.floor(current/target*100);
    const single=goal.metric==='steps'&&!goal.steps.length;
    const completed=current>=target;
    const display=goal.metric==='steps'?`${current} / ${target}`:M.money(current);
    const targetLabel=goal.metric==='steps'?'tappe':`su ${M.money(target)}`;
    const next=goal.metric==='steps'?goal.steps.find(step=>!step.done):null;
    const status=completed?'Traguardo raggiunto':single?'Da completare':`${pct}% del traguardo`;
    return `<button class="card goal" type="button" data-action="goal-detail" data-value="${enc(goal.id)}" style="${colorStyle(goalColor(goal))}">
      <span class="goal-copy"><span class="goal-tag">${goalKind(goal)} · ${M.goalHorizon(goal)}</span><strong class="goal-name">${enc(goal.title)}</strong>
      ${single?'':`<span class="goal-line"><b>${display}</b><small>${targetLabel}</small></span>`}
      <span class="goal-meta">${icon('calendar')}${enc(goalDeadline(goal))}</span>
      ${next?`<span class="goal-next">Prossima tappa · ${enc(next.title)}</span>`:''}
      <span class="goal-status ${single||completed?'':'sr-only'}">${status}</span></span>${goalRing(pct,completed?'check':'flag',single||completed?'':pct+'%')}</button>`;
  }
  function goalsPage() {
    const today=M.today(), income=sellers();
    const groups=new Map(['In corso','In programma','Completati','Periodo concluso'].map(name=>[name,[]]));
    const goals=data.goals.filter(goal=>(state.goalKind==='Tutti'||goalKind(goal)===state.goalKind)&&(state.goalHorizon==='Qualsiasi durata'||M.goalHorizon(goal)===state.goalHorizon)).sort((a,b)=>a.end.localeCompare(b.end));
    for (const goal of goals) {
      const progress=M.goalProgress(data,goal,income);
      const group=progress.current>=progress.target?'Completati':goal.end<today?'Periodo concluso':goal.start>today?'In programma':'In corso';
      groups.get(group).push(goalCard(goal,progress));
    }
    const rendered=[...groups].filter(([,cards])=>cards.length).map(([label,cards])=>`<section>${block(label)}<div class="idea-grid">${cards.join('')}</div></section>`).join('');
    return header('Obiettivi','',iconButton('plus','Nuovo obiettivo','new','goal'))+`
      <div class="goal-filters">${selectField('Tipo','goal-kind',['Tutti','Economico','Non economico'],state.goalKind)}${selectField('Durata','goal-horizon',[['Qualsiasi durata','Tutte'],'Breve termine','Medio termine','Lungo termine'],state.goalHorizon)}</div><div class="stack">${rendered||`<div class="card">${empty(data.goals.length?'Nessun obiettivo con questi filtri.':'Aggiungi il tuo primo obiettivo.')}</div>`}</div>`;
  }
  function home() {
    const today=M.today(), period=monthStart(today<M.start?M.start:today);
    const tasks=data.tasks.filter(t=>inArea(t,state.homeArea)&&!t.done&&isTaskToday(t,today));
    const todayEntries=scheduled(today,M.days(today,1)).filter(item=>inArea(item,state.homeArea)&&item.kind!=='Attività');
    const alerts=scheduled(today,M.days(today,31)).filter(item=>inArea(item,state.homeArea)&&Number.isInteger(item.remind)&&M.days(item.date,-item.remind)<=today);
    const upcoming=scheduled(today,M.days(today,8)).filter(item=>inArea(item,state.homeArea)&&(item.date!==today||item.action!=='edit-task')&&!alerts.some(alert=>alert.id===item.id&&alert.date===item.date)).slice(0,4);
    const income=sellers();
    const openGoals=data.goals.filter(g=>{
      if (!inArea(g,state.homeArea)||g.end<today) return false;
      const progress=M.goalProgress(data,g,income);
      return progress.current<progress.target;
    }).sort((a,b)=>a.end.localeCompare(b.end));
    const goal=openGoals.find(g=>g.start<=today)??openGoals[0];
    const amounts=pending(M.days(today,31)).filter(row=>inArea(row,state.homeArea)).reduce((acc,row)=>{acc[row.direction]+=row.remaining;return acc;},{in:0,out:0});
    const snapshot=(action,symbol,count,label)=>`<button class="day-tile" type="button" data-action="${action}" data-value="Oggi">${stamp(symbol)}<span class="day-tile-number">${count}</span><span class="day-tile-label">${label}</span><span class="open-arrow">${icon('next')}</span></button>`;
    return header('Oggi',cap(fullFormat.format(M.toDate(today))))+segment(areas,state.homeArea,'home-area','Area riepilogo')+
      `<div class="day-snapshot">${snapshot('home-activities','activity',tasks.length,'Attività di oggi')}${snapshot('home-schedule','calendar',todayEntries.length,'Impegni di oggi')}</div><div class="home-flow">
      <section class="home-money" aria-label="Riepilogo finanziario del mese">${block('Finanze')}${hero(period,state.homeArea)}${amounts.in||amounts.out?`<p class="caption balance-preview">Entro 30 giorni · Da ricevere ${M.money(amounts.in)} · Da pagare ${M.money(amounts.out)}</p>`:''}</section>
      <section class="home-tasks">${block('Da fare oggi',button('Tutte','home-activities','Tutte','text-button','next'))}${list(taskRows(tasks.slice(0,3)),'Nessuna attività per oggi.')}</section>
      <section class="home-upcoming stack">${alerts.length?`<div>${block('Promemoria')}${list(datedRows(alerts),'')}</div>`:''}<div>${block('In arrivo',button('Prossimi 30 giorni','upcoming',''))}${list(datedRows(upcoming),'Nessuna altra scadenza nei prossimi sette giorni.')}</div></section>
      <section class="home-goal" aria-label="Obiettivi">${block('Obiettivi',button('Vedi tutti','navigate','obiettivi'))}${goal?goalCard(goal):`<div class="card panel">${button('Nuovo obiettivo','new','goal','primary','plus')}</div>`}</section></div>`;
  }
  function tasksPage() {
    const today=M.today(), tasks=data.tasks.filter(t=>inArea(t,state.taskArea)&&matches(state.taskQuery,t.title,t.category,t.project,t.note)&&
      (state.taskWhen==='Tutte'||(state.taskWhen==='Oggi'?isTaskToday(t,today):t.due&&t.due<today))).sort((a,b)=>(a.workDate||a.due||'9999').localeCompare(b.workDate||b.due||'9999'));
    const groups=new Map(['Scadute','Oggi','In programma','Senza data','Completate'].map(label=>[label,[]]));
    for (const task of tasks) {
      if (task.done!==(state.taskView==='Completate')) continue;
      const label=task.done?'Completate':task.due&&task.due<today?'Scadute':task.due===today||task.workDate===today?'Oggi':task.due||task.workDate?'In programma':'Senza data';
      groups.get(label).push(task);
    }
    const content=[...groups].filter(([,rows])=>rows.length).map(([label,rows])=>`<section>${block(label)}${list(taskRows(rows),'')}</section>`).join('');
    const count=tasks.filter(task=>task.done===(state.taskView==='Completate')).length;
    return header('Attività','',iconButton('plus','Nuova attività','new','task'))+agendaTabs()+`<div class="workspace-tools">${search('taskQuery','Cerca attività')}
      <div class="goal-filters">${selectField('Area','task-area',areas,state.taskArea)}${selectField('Scadenze','task-when',['Tutte','Oggi','Scadute'],state.taskWhen)}</div></div>
      <div class="task-status">${segment(['Aperte','Completate'],state.taskView,'task-view','Stato attività')}<span>${count} attività</span></div>
      <div class="stack">${content||list('','Nessuna attività con questi filtri.')}</div>`;
  }
  function calendarView() {
    const visible=(from,to)=>scheduled(from,to).filter(row=>inArea(row,state.calendarArea)&&(state.calendarKind==='Tutti'||row.kind===state.calendarKind));
    if (state.calendar==='Prossimi 30 giorni') {
      return block('Prossimi 30 giorni',button('Nuovo evento','new','event'))+list(datedRows(visible(M.today(),M.days(M.today(),31))),'Nessuna scadenza con questi filtri.');
    }
    const selected=state.day, first=state.calendar==='Settimana'?M.week(selected):monthStart(selected);
    const end=state.calendar==='Settimana'?M.days(first,7):M.month(first,1);
    const records=visible(first,end);
    const active=new Map();
    for (const record of records) {
      if (!active.has(record.date)) active.set(record.date,new Set());
      active.get(record.date).add(record.kind);
    }
    const length=state.calendar==='Settimana'?7:Math.round((M.toDate(end)-M.toDate(first))/86400000);
    const offset=state.calendar==='Settimana'?0:(M.toDate(first).getUTCDay()+6)%7;
    const days=Array.from({length},(_,index)=>{
      const date=M.days(first,index);
      const kinds=[...(active.get(date)??[])];
      return `<button class="calendar-day" type="button" data-action="calendar-day" data-value="${date}" aria-label="${enc([dateLabel(date),...kinds].join(' · '))}" ${date===M.today()?'aria-current="date"':''} aria-pressed="${date===selected}">${M.toDate(date).getUTCDate()}<span class="calendar-dots" aria-hidden="true">${kinds.map(kind=>`<i data-kind="${kind}"></i>`).join('')}</span></button>`;
    }).join('');
    const labels=['L','M','M','G','V','S','D'].map(d=>`<span class="weekday">${d}</span>`).join('');
    const selectedEntries=records.filter(row=>row.date===selected);
    return `<div class="columns"><section class="card calendar"><div class="calendar-heading"><h2>${enc(cap(monthLabel(first)))}</h2><div class="stepper">${iconButton('previous','Periodo precedente','calendar-shift','-1')}${iconButton('next','Periodo successivo','calendar-shift','1')}</div></div><div class="calendar-grid">${labels}${'<span></span>'.repeat(offset)}${days}</div><div class="calendar-key" aria-hidden="true">${calendarKinds.slice(1).map(kind=>`<span><i data-kind="${kind}"></i>${kind}</span>`).join('')}</div></section>
      <section class="calendar-detail">${block(cap(dateLabel(selected)),button('Nuovo evento','new','event','text-button','plus'))}${list(datedRows(selectedEntries),'Nessun impegno in questa giornata.')}</section></div>`;
  }
  function agenda() {
    const filters=[state.calendarArea==='Tutte'?'':state.calendarArea,state.calendarKind==='Tutti'?'':state.calendarKind].filter(Boolean);
    const modes=[['Mese','Mese'],['Settimana','Settimana'],['Prossimi 30 giorni','30 giorni']];
    return header('Agenda','',iconButton('plus','Nuovo evento','new','event'))+agendaTabs()+
      `<div class="calendar-toolbar"><div class="segmented" role="group" aria-label="Vista agenda">${modes.map(([value,label])=>`<button type="button" data-action="calendar-mode" data-value="${value}" aria-pressed="${state.calendar===value}">${label}</button>`).join('')}</div>
      ${button('Oggi','calendar-today','','secondary')}</div>
      <div class="calendar-filterbar">${button('Filtri','calendar-filters','','secondary','sliders')}${filters.length?`<span>${enc(filters.join(' · '))}</span>`:''}</div>`+calendarView();
  }
  function ideaRows(items) {
    return items.map(i=>`<button class="list-row idea-entry" type="button" data-action="idea-detail" data-value="${enc(i.id)}" style="${colorStyle(topicColor(i.area,i.topic))}">${stamp('idea')}<span class="row-copy"><span class="row-title">${enc(i.title)}</span><span class="row-meta">${enc(i.project||i.topic)}${i.taskId?' · Attività collegata':''}</span></span></button>`).join('');
  }
  function topicsFor(area,records=data) {
    const folders=records.topics.filter(row=>row.area===area);
    const defaults=defaultTopics[area].filter(label=>!folders.some(row=>row.original===label));
    return [...new Set([...defaults,...folders.map(row=>row.title),...records.ideas.filter(row=>row.area===area).map(row=>row.topic)])].sort((a,b)=>a.localeCompare(b,'it'));
  }
  function topicColor(area,topic) {
    const saved=data.topics.find(row=>row.area===area&&row.title===topic);
    const base=saved?.original||topic;
    return saved?.color??defaultColors[base]??palette[Array.from(base).reduce((sum,c)=>sum+c.codePointAt(0),0)%palette.length][1];
  }
  const folderArt=()=>`<span class="folder-art" aria-hidden="true"><i></i><i></i><i></i><b>${icon('idea')}</b></span>`;
  function colorField(label,color,art='') {
    return `<fieldset class="color-field" data-color-field style="${colorStyle(color)}"><legend>${enc(label)}</legend>
      ${art?`<div class="color-preview">${art}</div>`:''}
      <div class="swatches">${palette.map(([name,hex])=>`<button type="button" class="swatch" aria-label="${name}" title="${name}" aria-pressed="${hex===color}" style="${colorStyle(hex)}" data-action="set-color" data-value="${hex}">${icon('check')}</button>`).join('')}</div>
      <label class="custom-swatch"><span>Colore personalizzato</span><input type="color" name="color" value="${enc(color)}"></label></fieldset>`;
  }
  function topicForm(topic='') {
    const color=topic?topicColor(state.ideaArea,topic):palette[0][1];
    open(topic?'Personalizza cartella':'Nuova cartella',form('topic',topic,input('Nome cartella','title',topic,'required maxlength="80"')+colorField('Colore della cartella',color,folderArt())));
  }
  function ideas() {
    const source=data.ideas.filter(i=>i.area===state.ideaArea);
    const topics=topicsFor(state.ideaArea);
    const byTopic=source.filter(i=>!state.topic||i.topic===state.topic);
    const projects=[...new Set(byTopic.map(i=>i.project).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'it'));
    const filtered=byTopic.filter(i=>(!state.project||i.project===state.project)&&matches(state.ideaQuery,i.title,i.topic,i.project,i.note));
    const groups=state.topic?[state.topic]:topics.filter(t=>filtered.some(i=>i.topic===t));
    const folderCards=state.topic?'':topics.map(topic=>{
      const count=source.filter(i=>i.topic===topic).length;
      return `<article class="card folder-card" style="${colorStyle(topicColor(state.ideaArea,topic))}">
        <button class="folder-open" type="button" data-action="topic" data-value="${enc(topic)}">${folderArt()}<strong>${enc(topic)}</strong><small>${count} ${count===1?'idea':'idee'}</small><span class="open-arrow">${icon('next')}</span></button>
        ${iconButton('dots','Personalizza '+topic,'topic-form',topic)}</article>`;
    }).join('');
    const folderView=state.topic?`<div class="folder-path">${button('Tutte le cartelle','topic','','text-button','previous')}</div>
      <section class="card folder-banner" style="${colorStyle(topicColor(state.ideaArea,state.topic))}">${folderArt()}<h2 tabindex="-1">${enc(state.topic)}</h2>${iconButton('palette','Personalizza cartella','topic-form',state.topic)}</section>`:'';
    const showResults=state.topic||state.ideaQuery||state.project;
    return header('Idee','',iconButton('plus','Nuova idea','new','idea'))+agendaTabs()+segment(M.areas,state.ideaArea,'idea-area','Area idee')+folderView+`<div class="stack">
      <div class="workspace-tools idea-tools">${search('ideaQuery',state.topic?'Cerca nella cartella':'Cerca idee')}${projects.length?`<div class="idea-project-filter">${selectField('Cliente o progetto','idea-project',[['','Tutti i progetti'],...projects.map(p=>[p,p])],state.project)}</div>`:''}</div>
      ${state.topic||showResults?'':`<section>${block('Cartelle',button('Nuova cartella','topic-form','','text-button','plus'))}<div class="folder-grid">${folderCards}</div></section>`}
      ${showResults?(groups.length?groups.map(t=>`<section>${block(state.topic?'Idee nella cartella':t)}${list(ideaRows(filtered.filter(i=>i.topic===t)),'Nessuna idea con questi filtri.')}</section>`).join(''):list('','Nessuna idea con questi filtri.')):''}</div>`;
  }
  const amountText=(row,amount)=> (row.direction==='in'?'+':'−')+M.money(amount);
  const categorySetting=(area,direction,category,records=data)=>records.categoryColors.find(row=>row.area===area&&row.direction===direction&&searchKey(row.title)===searchKey(category));
  const cashColor=(area,direction,category)=>categorySetting(area,direction,category)?.color??(direction==='in'?palette[0][1]:palette[1][1]);
  function financeCategories(records=data) {
    const categories=new Map();
    const include=(area,direction,title)=>{
      if (typeof title!=='string'||!title.trim()||title.length>140) return;
      const key=JSON.stringify([area,direction,searchKey(title)]);
      if (!categories.has(key)) categories.set(key,{area,direction,title});
    };
    for (const row of records.categoryColors) include(row.area,row.direction,row.title);
    for (const row of [...records.movements,...records.plans,...sellers()]) include(row.area,row.direction,row.category);
    return [...categories.values()].sort((a,b)=>a.title.localeCompare(b.title,'it'));
  }
  function categoryOptions(area,direction) {
    return financeCategories().filter(row=>row.area===area&&row.direction===direction).map(row=>`<option value="${enc(row.title)}"></option>`).join('');
  }
  function categoryInput(value,area,direction) {
    return input('Categoria','category',value,required+' list="finance-categories"')+
      `<datalist id="finance-categories">${categoryOptions(area,direction)}</datalist>`;
  }
  function categoriesPanel() {
    const categories=financeCategories();
    const sections=M.areas.map(area=>{
      const rows=categories.filter(row=>row.area===area).map(row=>`<button class="list-row category-row cash-entry" data-action="finance-category-form" data-value="${enc(JSON.stringify(row))}" type="button" style="${colorStyle(cashColor(area,row.direction,row.title))}">
        ${stamp(row.direction==='in'?'up':'down')}<span class="row-copy"><span class="row-title">${enc(row.title)}</span><span class="row-meta">${row.direction==='in'?'Entrate':'Uscite'}</span></span>${icon('palette')}</button>`).join('');
      return `<section>${block(area)}${list(rows,'Nessuna categoria in quest’area.')}</section>`;
    }).join('');
    open('Categorie',`<div class="page-actions">${button('Nuova categoria','finance-category-form','','primary','plus')}</div><div class="stack">${sections}</div>`);
  }
  function financeCategoryForm(row) {
    const fields=row
      ?`<p class="description">${enc(row.title)} · ${enc(row.area)} · ${row.direction==='in'?'Entrate':'Uscite'}</p>`
      :input('Nome categoria','title','',required)+selectField('Area','area',M.areas,profile().area)+selectField('Tipo','direction',[['out','Uscita'],['in','Entrata']],'out');
    const color=row?cashColor(row.area,row.direction,row.title):palette[1][1];
    open(row?'Colore categoria':'Nuova categoria',form('finance-category',row?JSON.stringify(row):'',fields+colorField('Colore',color,stamp('palette'))));
  }
  function categoryForm(row) {
    if (!row?.category) return;
    open('Colore categoria',form('category-color',row.id,`<p class="description">${enc(row.category)} · ${enc(row.area)} · ${row.direction==='in'?'Entrate':'Uscite'}</p>`+
      colorField('Colore nei movimenti e nel trimestre',cashColor(row.area,row.direction,row.category),stamp(row.direction==='in'?'up':'down'))));
  }
  function movementRows(rows) {
    return rows.map(m=>{
      const tone=cashColor(m.area,m.direction,m.category);
      const amount=m.allocationTitle||m.allocations&&m.project==='Da abbinare'?m.cents:m.remaining??m.cents;
      return `<button class="list-row cash-entry" data-flow="${m.direction}" type="button" data-action="${m.shareRecord?'share-detail':'movement-detail'}" data-value="${enc(m.id)}" style="${colorStyle(tone)}">${stamp(m.direction==='in'?'up':'down')}<span class="row-copy"><span class="row-title">${enc(m.title)}</span><span class="row-meta">${enc([dateLabel(m.date),m.external?'Landing Sellers':m.project||m.category,m.allocationTitle].filter(Boolean).join(' · '))}</span></span><span class="row-end ${m.direction==='in'?'in':''}">${amountText(m,amount)}</span></button>`;
    }).join('');
  }
  function periodControl(analysis=false) {
    const mode=analysis?state.analysisMode:'Mese';
    const range=analysis?reportRange():null;
    const from=range?.from??state.period;
    const step=M.analysisModes[mode];
    const label=mode==='Personalizzato'?rangeLabel(from,range.end):mode==='Anno'?from.slice(0,4):
      step>1?`${cap(shortMonth.format(M.toDate(from)))} – ${monthLabel(M.month(from,step-1))}`:cap(monthLabel(from));
    const shifts=step?`<div class="stepper">${iconButton('previous','Periodo precedente','money-shift',-step,M.month(from,-step)<M.start)}${iconButton('next','Periodo successivo','money-shift',step,M.month(from,step)>='2200-01-01')}</div>`:'';
    return `<div class="period-control"><button class="period-picker" type="button" data-action="choose-period" data-value="${analysis?'reportPeriod':'period'}">${icon('calendar')}<span>${enc(label)}</span></button>${shifts}</div>`;
  }
  function movementsPage() {
    const from=state.period, to=M.month(from,1);
    const rows=M.summary(data,from,to,state.moneyArea,sellers()).rows.sort((a,b)=>dayOrder(b,a));
    return periodControl()+`<div class="columns"><div class="stack">${hero(from,state.moneyArea,false)}
      ${button('Analizza mese','analyse-month','','secondary month-analysis','chart')}
      <div class="cash-actions">${button('Entrata','new','income','cash-action cash-in','up')}${button('Uscita','new','expense','cash-action cash-out','down')}${state.moneyArea!=='Personale'?button('Quote e versamenti','shares','','cash-action cash-shares','money'):''}</div>
      ${pendingOverview()}</div>
      <section>${block('Movimenti effettivi',button('Esporta CSV','csv'))}${list(movementRows(rows),'Nessun movimento effettivo in questo mese.')}</section></div>`;
  }
  const pendingInArea=days=>pending(M.days(M.today(),days+1)).filter(row=>inArea(row,state.moneyArea)).sort(dayOrder);
  function pendingOverview() {
    const rows=pendingInArea(30);
    const sum=rows.reduce((totals,row)=>{
      totals[row.direction]+=row.remaining;
      return totals;
    },{in:0,out:0});
    return `<section class="card finance-pending">${block('In attesa',button('Vedi scadenze','finance-pending'))}
      <p class="caption">Scadute e prossimi 30 giorni</p>
      <div class="pending-totals"><div><span>Da ricevere</span><strong>${M.money(sum.in)}</strong></div><div><span>Da pagare</span><strong>${M.money(sum.out)}</strong></div></div></section>`;
  }
  function pendingPanel() {
    open('Scadenze in attesa',`<p class="description">Scadute e prossimi 90 giorni · ${state.moneyArea==='Tutte'?'Tutte le aree':enc(state.moneyArea)}</p>`+
      list(movementRows(pendingInArea(90)),'Nessuna somma in attesa.'));
  }
  function planStats(plan) {
    const today=M.today();
    const horizon=plan.end?M.days(plan.end,1):plan.count?M.days(M.month(plan.first,(plan.count-1)*Math.max(1,plan.interval)),1):plan.interval===0?M.days(plan.custom.at(-1).date,1):M.month(today>plan.first?today:plan.first,13);
    const items=M.planOccurrences(plan,horizon);
    const rows=M.movements({...data,plans:[plan]},horizon).filter(r=>r.planId===plan.id&&(r.status==='planned'||r.status==='skipped')).sort(dayOrder);
    const paid=M.amountsPaid(data);
    const open=rows.filter(row=>row.status==='planned'&&!row.closed&&(paid.get(row.id)??0)<row.cents);
    const done=rows.filter(row=>row.status==='planned'&&(row.closed||(paid.get(row.id)??0)>=row.cents));
    const fixed=Boolean(plan.end||plan.count||plan.interval===0);
    return {items,rows,open,done,fixed,remaining:open.reduce((n,row)=>n+Math.max(0,row.cents-(paid.get(row.id)??0)),0)};
  }
  function plansPage() {
    const plans=data.plans.filter(p=>state.moneyArea==='Tutte'||p.area===state.moneyArea);
    return block('Ricorrenze',button('Nuova ricorrenza','new','plan'))+list(plans.map(plan=>{
      const stats=planStats(plan);
      const sub=stats.open.length?'Prossima · '+dateLabel(stats.open[0].date):'Nessuna rata da saldare';
      return `<button class="list-row cash-entry" type="button" data-action="plan-detail" data-value="${enc(plan.id)}" style="${colorStyle(cashColor(plan.area,plan.direction,plan.category))}">${stamp('clock')}<span class="row-copy"><span class="row-title">${enc(plan.title)}</span><span class="row-meta">${enc(sub)}</span></span><span class="row-end">${amountText(plan,stats.open[0]?.cents??plan.cents)}</span></button>`;
    }).join(''),'Aggiungi un’entrata mensile o un piano con date e importi personalizzati.');
  }
  function reportRange() {
    const {analysisMode,reportPeriod,customRange}=state;
    return M.analysisRange(analysisMode,customRange&&analysisMode==='Personalizzato'?customRange.from:reportPeriod,customRange?.last,M.today());
  }
  function rangeLabel(from,end) {
    const last=M.days(end,-1);
    if (from===last) return exactFormat.format(M.toDate(from));
    if (from.slice(0,7)===last.slice(0,7)) return Number(from.slice(-2))+'–'+exactFormat.format(M.toDate(last));
    const format=from.slice(0,4)===last.slice(0,4)?dateLabel:day=>exactFormat.format(M.toDate(day));
    return format(from)+' – '+exactFormat.format(M.toDate(last));
  }
  function compactRangeLabel(from,end) {
    const last=M.days(end,-1);
    if (from.slice(0,7)===last.slice(0,7)||from.slice(0,4)!==last.slice(0,4)) return rangeLabel(from,end);
    return compactDay.format(M.toDate(from))+' – '+compactDay.format(M.toDate(last))+' '+last.slice(0,4);
  }
  function reportMonths(from,to) {
    if (to<=from) return [];
    const months=[];
    for (let cursor=monthStart(from);cursor<to;cursor=M.month(cursor,1)) months.push(cursor);
    return months;
  }
  function analysisData() {
    const today=M.today();
    const selected=drill.month?M.analysisRange('Mese',drill.month,null,today):reportRange();
    const range=drill.month&&drill.compareMonth?M.analysisMonthComparison(selected,drill.compareMonth,today):selected;
    const {from,to,priorFrom,priorTo}=range;
    const external=sellers(), area=state.moneyArea;
    const current=M.summary(data,from,to,area,external);
    const previous=M.summary(data,priorFrom,priorTo,area,external);
    const complete=new Set(data.months.map(row=>row.id));
    const clipped=drill.compareMonth&&selected.to===selected.end&&priorTo<M.month(priorFrom,1);
    const priorComplete=!clipped&&priorTo>priorFrom&&reportMonths(priorFrom,priorTo).every(day=>complete.has(day));
    const currentComplete=to>from&&reportMonths(from,to).every(day=>complete.has(day));
    const priorReady=to>from&&priorFrom>=M.start&&(priorComplete||previous.rows.length>0);
    return {...range,current,previous,complete,priorComplete,currentComplete,priorReady};
  }
  const signedMoney=cents=>(cents>0?'+':cents<0?'−':'')+M.money(Math.abs(cents));
  const comparisonLabel=()=>drill.compareMonth?'Confronto':'Prima';
  function percentChange(current,previous) {
    const change=Math.round((current-previous)/previous*100);
    return change>0?'+'+change+'%':change<0?'−'+Math.abs(change)+'%':'0%';
  }
  function analysisSummary(info) {
    const {from,to,end,current,previous,priorReady,priorFrom,priorTo,priorComplete,currentComplete}=info;
    const future=from===to;
    const metrics=[['net','Differenza','chart'],['in','Entrate','up'],['out','Uscite','down']];
    return `<section class="card analysis-overview" aria-label="Riepilogo del periodo">
      <div class="analysis-dates"><div><strong>${future?'Periodo futuro':enc(compactRangeLabel(from,to))}</strong>
      ${priorReady?`<span>Rispetto a ${enc(compactRangeLabel(priorFrom,priorTo))}</span>`:future?'':'<span>Storico precedente non disponibile</span>'}</div>
      ${selectField('Area','analysis-area',areas,state.moneyArea)}</div>
      <div class="analysis-totals">${metrics.map(([key,title,symbol])=>`<button type="button" class="analysis-metric" data-action="analysis-focus" data-value="${key}" data-metric="${key}" aria-pressed="${drill.focus===key}">
        <span class="analysis-metric-label">${icon(symbol)}${title}<span class="open-arrow">${icon('next')}</span></span><strong>${M.money(current[key])}</strong>
        ${priorReady?`<span class="metric-comparison"><small>${comparisonLabel()} ${M.money(previous[key])}</small><small class="analysis-delta">${signedMoney(current[key]-previous[key])}${previous[key]>0?` · ${percentChange(current[key],previous[key])}`:''}</small></span>`:''}</button>`).join('')}</div>
      ${future?'':`<p class="caption">${[to<end?'Periodo in corso':null,currentComplete?null:'Dati attuali parziali',priorReady&&!priorComplete?'Storico parziale':null].filter(Boolean).join(' · ')}</p>`}</section>`;
  }
  const incomeChoices=[['project','Progetto o fonte'],['category','Categoria'],['payer','Pagatore']];
  function analysisComposition(info) {
    const {current,previous,priorReady,priorComplete}=info;
    const direction=state.analysisFlow==='Entrate'?'in':'out';
    const key=direction==='in'?state.incomeGroup:'category';
    const groups=M.analysisGroups(current.rows,priorReady?previous.rows:[],key,direction);
    const label=direction==='in'?incomeChoices.find(([id])=>id===key)[1].toLocaleLowerCase('it'):'categoria';
    const rows=groups.map((group,index)=>{
      const share=current[direction]?group.current/current[direction]*100:0;
      const colored=[...group.currentRows,...group.previousRows].find(row=>categorySetting(row.area,direction,row.category));
      const tone=colored?cashColor(colored.area,direction,colored.category):palette[(index+(direction==='in'?0:1))%palette.length][1];
      const compared=priorReady&&(priorComplete||group.previous>0)
        ?`<span>${comparisonLabel()} ${M.money(group.previous)}</span><strong>${signedMoney(group.current-group.previous)}</strong>`:
        priorReady?`<span>${comparisonLabel()} · nessuna voce registrata</span>`:'';
      return `<button class="group-meter analysis-group" type="button" data-action="report-group" data-value="${enc(JSON.stringify({key,direction,id:group.id,title:group.title}))}" style="${colorStyle(tone)};--share:${share}%">
        <span class="row-title">${enc(group.title)}</span><span class="group-value"><span class="row-end">${M.money(group.current)}</span><span class="open-arrow">${icon('next')}</span></span>
        <span class="meter-track" aria-hidden="true"><i></i></span>
        <span class="analysis-share">${Math.round(share)}% del totale</span>
        ${compared?`<span class="group-compare">${compared}</span>`:''}</button>`;
    }).join('');
    return `<section>${block(state.analysisFlow+' per '+label)}
      <div class="analysis-breakdown-controls">${segment(['Uscite','Entrate'],state.analysisFlow,'analysis-flow','Voci da analizzare')}
      ${direction==='in'?`<div class="analysis-group-by">${selectField('Raggruppa per','income-group',incomeChoices,key)}</div>`:''}</div>
      ${list(rows,direction==='in'?'Nessuna entrata nel periodo.':'Nessuna uscita nel periodo.')}</section>`;
  }
  function analysisTimeLabel({from,to,kind}) {
    const last=M.days(to,-1);
    if (kind==='month') return shortMonth.format(M.toDate(from));
    if (kind==='months') return `${shortMonth.format(M.toDate(from))} ${from.slice(0,4)} – ${shortMonth.format(M.toDate(last))} ${last.slice(0,4)}`;
    const firstDay=Number(from.slice(-2)), lastDay=Number(last.slice(-2));
    return from===last?dateLabel(from):from.slice(0,7)===last.slice(0,7)?`${firstDay}–${lastDay}`:
      `${firstDay} ${shortMonth.format(M.toDate(from))} – ${lastDay} ${shortMonth.format(M.toDate(last))}`;
  }
  function analysisTrend(info) {
    const {from,to,end,current}=info;
    const monthly=M.analysisMonths(from,end,current.rows);
    const clickable=monthly.length>1&&monthly.length<=12;
    const buckets=clickable?monthly.map(row=>({...row,label:cap(shortMonth.format(M.toDate(row.date)))})):
      M.analysisBuckets(from,to).map(range=>{
        const sums=current.rows.filter(row=>M.inRange(row.date,range.from,range.to)).reduce((total,row)=>{
          total[row.direction]+=row.cents;
          return total;
        },{in:0,out:0});
        return {...sums,label:analysisTimeLabel(range)};
      });
    const maximum=Math.max(1,...buckets.flatMap(row=>[row.in,row.out]));
    const cells=row=>`<td>${M.money(row.in)}</td><td>${M.money(row.out)}</td><td>${M.money(row.in-row.out)}</td>`;
    return `<section class="card panel report-panel"><h2>Andamento nel periodo</h2>
      ${buckets.length?`<div class="report-chart analysis-chart" style="--buckets:${buckets.length}" ${clickable?'':'aria-hidden="true"'}>${buckets.map(row=>{
        const bars=`<span class="chart-bars" aria-hidden="true"><span style="height:${row.in/maximum*100}%"></span><span style="height:${row.out/maximum*100}%"></span></span>${enc(row.label)}`;
        return clickable?`<button class="chart-group chart-month" type="button" data-action="analysis-month" data-value="${row.date}" aria-label="Apri ${enc(monthLabel(row.date))}">${bars}</button>`:`<div class="chart-group">${bars}</div>`;
      }).join('')}</div>
      <div class="legend"><span><i></i>Entrate</span><span><i></i>Uscite</span></div>
      <table class="report-table"><thead><tr><th>Periodo</th><th>Entrate</th><th>Uscite</th><th>Diff.</th></tr></thead><tbody>${buckets.map(row=>`<tr><th scope="row">${clickable?button(row.label,'analysis-month',row.date,'text-button table-month'):enc(row.label)}</th>${cells(row)}</tr>`).join('')}<tr><th scope="row">Totale</th>${cells(current)}</tr></tbody></table>`:empty('Il periodo selezionato deve ancora iniziare.')}</section>`;
  }
  function analysisPath() {
    const parent=state.analysisMode==='Personalizzato'?'Periodo personalizzato':state.analysisMode;
    const crumbs=[button(parent,'analysis-root','','secondary analysis-crumb','previous')];
    if (drill.month&&(drill.focus||drill.group)) crumbs.push(button(cap(monthLabel(drill.month)),'analysis-back','','secondary analysis-crumb'));
    if (drill.group&&drill.focus) crumbs.push(button(drill.focus==='in'?'Entrate':'Uscite','analysis-focus',drill.focus,'secondary analysis-crumb'));
    return `<nav class="analysis-path" aria-label="Percorso dell’analisi">${crumbs.join('')}</nav>`;
  }
  function monthSelector(months,action,selected='') {
    if (months.length>6) {
      return selectField('Vai al mese',action,[['','Scegli un mese'],...months.map(day=>[day,cap(monthLabel(day))])],selected);
    }
    const showYear=months[0]?.slice(0,4)!==months.at(-1)?.slice(0,4);
    return `<div class="analysis-month-chips" role="group" aria-label="Altri mesi del periodo">${months.map(day=>
      `<button class="secondary" type="button" data-action="${action}" data-value="${day}" aria-pressed="${day===selected}">${enc(showYear?monthLabel(day):cap(shortMonth.format(M.toDate(day))))}</button>`).join('')}</div>`;
  }
  function monthSwitch(preserveGroup=false) {
    if (!drill.month) return '';
    const root=reportRange(), months=reportMonths(root.from,root.end);
    const baselineStart=M.month(drill.month,-12)>M.start?M.month(drill.month,-12):M.start;
    const currentMonth=monthStart(M.today());
    const comparisons=[...new Set([...months,...reportMonths(baselineStart,drill.month)])].filter(day=>day!==drill.month&&day<=currentMonth).sort().reverse();
    return `<div class="analysis-month-switch">${months.length>1?monthSelector(months,preserveGroup?'analysis-group-month':'analysis-month',drill.month):''}
      ${comparisons.length?selectField('Confronta con','analysis-compare-month',[['','Mese precedente'],...comparisons.map(day=>[day,cap(monthLabel(day))])],drill.compareMonth):''}</div>`;
  }
  function monthlyBreakdown(info,group=null) {
    const {from,end,current}=info;
    const months=M.analysisMonths(from,end,group?group.currentRows:current.rows);
    if (months.length<2) return '';
    const action=group?'analysis-group-month':'analysis-month';
    const title=group?'Questa voce mese per mese':'Mesi del periodo';
    if (months.length>12) return `<section class="card panel month-breakdown"><h2>${title}</h2>${monthSelector(months.map(row=>row.date),action)}</section>`;
    if (!group&&months.length<=3&&months.every(row=>row.date.slice(0,4)===months[0].date.slice(0,4))) {
      return `<section class="card panel month-breakdown"><h2>${title}</h2>
        <div class="month-tiles">${months.map(row=>`<button type="button" class="month-tile" data-action="${action}" data-value="${row.date}">
          <span class="month-tile-date">${enc(cap(shortMonth.format(M.toDate(row.date))))}<span class="open-arrow">${icon('next')}</span></span>
          <span class="month-tile-flow"><span>Entrate</span><strong>${M.money(row.in)}</strong></span>
          <span class="month-tile-flow"><span>Uscite</span><strong>${M.money(row.out)}</strong></span></button>`).join('')}</div></section>`;
    }
    return `<section class="card panel month-breakdown"><h2>${title}</h2>
      <div class="analysis-month-list ${group?'single-metric':''}">
      <div class="analysis-month-labels"><span>Mese</span>${group?'': '<span>Entrate</span>'}<span>${group?'Importo':'Uscite'}</span><span></span></div>
      ${months.map(row=>`<button type="button" class="analysis-month-row" data-action="${action}" data-value="${row.date}">
        <span>${enc(cap(monthLabel(row.date)))}</span>${group?'':`<span>${M.money(row.in)}</span>`}
        <strong>${M.money(group?row[drill.group.direction]:row.out)}</strong><span class="open-arrow">${icon('next')}</span></button>`).join('')}</div></section>`;
  }
  function drillHeading(title,subtitle='') {
    return `<header class="page-head analysis-drill-heading"><div class="page-heading"><h1 tabindex="-1">${enc(title)}</h1>${subtitle?`<p>${enc(subtitle)}</p>`:''}</div></header>`;
  }
  function report() {
    const info=analysisData();
    if (drill.group) return analysisGroupPage(info);
    if (drill.month||drill.focus) {
      const title=drill.focus==='net'?'Differenza':drill.focus==='in'?'Entrate':drill.focus==='out'?'Uscite':cap(monthLabel(drill.month));
      const place=drill.month?cap(monthLabel(drill.month)):state.analysisMode;
      return analysisPath()+drillHeading(title,drill.focus?place:'')+monthSwitch()+
        `<div class="columns analysis-layout"><div class="stack">${analysisSummary(info)}${drill.focus==='net'?analysisTrend(info):analysisComposition(info)}</div>
          <div class="stack">${monthlyBreakdown(info)}${drill.focus==='net'?'':analysisTrend(info)}
          ${drill.month?button('Movimenti del mese','money-mode','Movimenti','secondary','money'):''}
          ${button('Note e copertura','analysis-coverage','','secondary','activity')}</div></div>`;
    }
    const modes=`<div class="segmented analysis-modes" role="group" aria-label="Durata analisi">${Object.keys(M.analysisModes).map(mode=>`<button type="button" data-action="analysis-mode" data-value="${mode}" aria-label="${mode}" aria-pressed="${state.analysisMode===mode}">${mode==='Personalizzato'?'Date':mode}</button>`).join('')}</div>`;
    return modes+periodControl(true)+
      `<div class="columns analysis-layout"><div class="stack">${analysisSummary(info)}${monthlyBreakdown(info)}${analysisComposition(info)}</div>
        <div class="stack">${analysisTrend(info)}${button('Note e copertura','analysis-coverage','','secondary','activity')}</div></div>`;
  }
  function coveragePanel() {
    const {from,to,complete}=analysisData();
    open('Note e copertura',`<div class="settings-grid">${reportMonths(from,to).map(day=>`<section><p class="description">${enc(cap(monthLabel(day)))} · ${complete.has(day)?'Completo':'Parziale'}</p>
      ${data.notes.find(note=>note.id===day)?.text?`<p class="caption detail-text">${enc(data.notes.find(note=>note.id===day).text)}</p>`:''}
      ${button('Nota','note',day)}${button(complete.has(day)?'Segna parziale':'Segna completo','coverage',day)}</section>`).join('')||empty('Nessun mese trascorso nell’intervallo selezionato.')}</div>`);
  }
  function analysisGroupPage(info) {
    const {key,direction,id,title}=drill.group;
    const {current,previous,priorReady,priorComplete,from,to,priorFrom,priorTo}=info;
    const group=M.analysisGroups(current.rows,priorReady?previous.rows:[],key,direction).find(row=>row.id===id)??
      {title,current:0,previous:0,currentRows:[],previousRows:[]};
    const known=priorReady&&(priorComplete||group.previous>0);
    const max=Math.max(1,group.current,known?group.previous:0);
    const bar=value=>`<span class="meter-track" aria-hidden="true" style="--share:${value/max*100}%"><i></i></span>`;
    const details=(title,rows)=>`<section>${block(title)}${list(movementRows([...rows].sort((a,b)=>dayOrder(b,a))),'Nessuna voce registrata.')}</section>`;
    return analysisPath()+drillHeading(group.title,direction==='out'?'Categoria di spesa':'Voce di entrata')+monthSwitch(true)+
      `<div class="columns analysis-layout"><div class="stack"><section class="card panel group-detail-summary" data-flow="${direction}">
        <div class="group-detail-period"><span>Periodo selezionato</span><strong>${M.money(group.current)}</strong>
          <p class="caption">${enc(from===to?'Periodo futuro':rangeLabel(from,to))}</p>${bar(group.current)}</div>
        <div class="group-detail-period"><span>${drill.compareMonth?'Periodo di confronto':'Periodo precedente'}</span><strong>${known?M.money(group.previous):'—'}</strong>
          <p class="caption">${priorReady?enc(rangeLabel(priorFrom,priorTo)):'Storico non disponibile'}</p>${known?bar(group.previous):''}</div>
        ${known?`<p class="group-detail-change"><span>Variazione</span><strong>${signedMoney(group.current-group.previous)}${group.previous>0?' · '+percentChange(group.current,group.previous):''}</strong></p>`:''}
        ${!info.currentComplete&&info.to>info.from?'<p class="caption">Dati attuali parziali</p>':''}
        ${priorReady&&!priorComplete?'<p class="caption">Dati del confronto parziali</p>':''}
        <div class="group-detail-area">${selectField('Area','analysis-area',areas,state.moneyArea)}</div></section>${monthlyBreakdown(info,group)}</div>
      <div class="stack">${details('Movimenti del periodo',group.currentRows)}
      ${priorReady?details(drill.compareMonth?'Movimenti del confronto':'Movimenti precedenti',group.previousRows):''}</div></div>`;
  }
  function moneyPage() {
    if (state.money==='Analisi'&&(drill.month||drill.focus||drill.group)) return report();
    const actions=segment(['Movimenti','Ricorrenze','Analisi'],state.money,'money-mode','Vista Finanze');
    const sync=store.hasSellers?`<div class="sync-row"><span class="caption">Sellers · ${enc(state.sellerError|| (state.sellerTime?'Aggiornato alle '+state.sellerTime:'In attesa del primo aggiornamento'))}</span>${button('Aggiorna','sellers-refresh')}</div>`:'';
    const panels={'Movimenti':movementsPage,'Ricorrenze':plansPage,'Analisi':report};
    const area=state.money==='Analisi'?'':segment(areas,state.moneyArea,'money-area','Area movimenti');
    return header('Finanze','',button('Categorie','finance-categories','','secondary','palette'))+sync+actions+area+panels[state.money]();
  }
  function previewTab(page,position) {
    const target=mobileTarget(page??state.page);
    rail.classList.toggle('is-scrubbing',Boolean(page));
    railTrack.style.setProperty('--nav-index',position??Math.max(0,mobileSlots.indexOf(target)));
    railTrack.style.setProperty('--tab-tint',sectionColors[page??state.page]);
    for (const button of rail.querySelectorAll('.nav-button')) button.toggleAttribute('data-preview',Boolean(page)&&button.dataset.value===target);
  }
  function updateNavigation() {
    sideNav.hidden=!state.ready;
    rail.hidden=!state.ready;
    if (!state.ready) return;
    if (!sideNav.firstChild) {
      sideNav.innerHTML=desktopNav;
      railTrack.querySelector('.tabbar-buttons').innerHTML=mobileNav;
    }
    if (railTrack.dataset.active===state.page) return;
    railTrack.dataset.active=state.page;
    for (const menu of [sideNav,rail]) {
      const current=menu===rail?mobileTarget(state.page):state.page==='idee'?'agenda':state.page;
      for (const button of menu.querySelectorAll('.nav-button')) {
        if (button.dataset.value===current) button.setAttribute('aria-current','page');
        else button.removeAttribute('aria-current');
      }
    }
    previewTab(null);
  }
  const splitPages=['oggi','agenda','attivita','idee','soldi','obiettivi'];
  const pickRow=(selected,action,value,time,title,meta)=>`<button class="pick-row" type="button" data-action="${action}" data-value="${enc(value)}" aria-pressed="${selected}"><span class="pick-time">${enc(time)}</span><span class="row-copy"><b>${enc(title)}</b>${meta?`<i>${enc(meta)}</i>`:''}</span></button>`;
  function listColumn() {
    const today=M.today();
    if (state.page==='oggi') {
      const area=state.homeArea;
      const tasks=data.tasks.filter(t=>inArea(t,area)&&!t.done&&isTaskToday(t,today));
      const entries=scheduled(today,M.days(today,1)).filter(item=>inArea(item,area)&&item.kind!=='Attività');
      const rows=[...tasks.map(t=>pickRow(state.selItem===`task:${t.id}`,'select-item',`task:${t.id}`,'Attività',t.title,taskMeta(t))),
        ...entries.map(x=>pickRow(state.selItem===`event:${x.id}`,x.action==='edit-event'?'select-item':x.action,x.action==='edit-event'?`event:${x.id}`:x.id,x.kind==='Eventi'?'Evento':'Finanze',x.title,x.meta))].join('');
      return `<h2>${enc(cap(dateFormat.format(M.toDate(today))))}</h2>${rows||empty('Niente in programma oggi.')}`;
    }
    if (['agenda','attivita','idee'].includes(state.page)) {
      const rows=scheduled(today,M.days(today,31)).map(x=>pickRow(state.page==='agenda'&&state.day===x.date,'pick-day',x.date,compactDay.format(M.toDate(x.date)).replace('.',''),x.title,x.meta)).join('');
      return `<h2>Prossimi 30 giorni</h2>${rows||empty('Nessuna scadenza nei prossimi 30 giorni.')}`;
    }
    if (state.page==='soldi') {
      const rows=[];
      const first=monthStart(M.start), last=monthStart(today<M.start?M.start:today);
      for (let m=last;m>=first;m=M.month(m,-1)) {
        const result=M.summary(data,m,M.month(m,1),'Tutte',sellers());
        const active=monthStart(state.money==='Analisi'?drill.month||state.reportPeriod:state.period)===m;
        rows.push(pickRow(active,'pick-month',m,cap(shortMonth.format(M.toDate(m)).replace('.','')),M.money(result.net)+' di differenza',`Entrate ${M.money(result.in)} · uscite ${M.money(result.out)}`));
      }
      return `<h2>Mesi</h2>${rows.join('')}`;
    }
    const income=sellers();
    const rows=data.goals.slice().sort((a,b)=>a.end.localeCompare(b.end)).map(goal=>{
      const {current,target}=M.goalProgress(data,goal,income);
      const single=goal.metric==='steps'&&!goal.steps.length;
      return pickRow(goal.id===selectedGoal()?.id,'goal-detail',goal.id,single?(goal.completed?'Fatto':'Aperto'):Math.floor(current/target*100)+'%',goal.title,`${goalKind(goal)} · ${goalDeadline(goal)}`);
    }).join('');
    return `<h2>Obiettivi</h2>${rows||empty('Aggiungi il tuo primo obiettivo.')}`;
  }
  const selectedGoal=()=>data.goals.find(g=>g.id===state.selGoal)??data.goals.slice().sort((a,b)=>a.end.localeCompare(b.end))[0];
  function itemDetail() {
    const [kind,id]=state.selItem.split(':');
    const row=kind==='task'?find('tasks',id):kind==='event'?find('events',id):null;
    if (!row) return '';
    const line=(label,value)=>value?`<p>${label} <strong>${enc(value)}</strong></p>`:'';
    const task=kind==='task';
    const lines=task
      ?line('Scadenza',row.due&&dateLabel(row.due))+line('Giorno di lavoro',row.workDate&&dateLabel(row.workDate))+line('Area',row.area)+line('Categoria',row.category)+line('Progetto',row.project)
      :line('Data',dateLabel(row.date))+line('Ora',row.time)+line('Area',row.area)+line('Progetto',row.project);
    return `<section class="card panel item-detail"><p class="small-caps">${task?'Attività':'Evento'} · ${enc(row.area||'')}</p><h2>${enc(row.title)}</h2><div class="detail-grid">${lines}</div>${row.note?`<p class="description detail-text">${enc(row.note)}</p>`:''}
      <div class="sheet-actions">${task?button(row.done?'Riapri attività':'Segna completata','toggle-task',row.id,'primary'):''}${button('Modifica',task?'edit-task':'edit-event',row.id)}</div></section>`;
  }
  function paneContent(html) {
    if (state.page==='oggi') {const at=html.indexOf('</header>')+9;return html.slice(0,at)+itemDetail()+html.slice(at);}
    if (state.page==='obiettivi') {
      const goal=selectedGoal();
      return goal?header('Obiettivi','',iconButton('plus','Nuovo obiettivo','new','goal'))+`<section class="card panel goal-pane">${goalDetailHtml(goal)}</section>`:html;
    }
    return html;
  }
  function showGoal(id) {
    const goal=find('goals',id);
    if (wide.matches&&state.page==='obiettivi') {state.selGoal=id;render();}
    else goalDetail(goal);
  }
  function render() {
    document.documentElement.style.setProperty('--section-tint',sectionColors[state.page]);
    document.querySelector('#top-date').textContent=cap(fullFormat.format(M.toDate(M.today())));
    updateNavigation();
    profileTrigger.disabled=!state.ready;
    profileTrigger.innerHTML=avatar(profile().name);
    profileTrigger.style.setProperty('--tint',profile().color);
    if (state.page==='profilo') profileTrigger.setAttribute('aria-current','page');
    else profileTrigger.removeAttribute('aria-current');
    document.querySelector('.add-button').disabled=!state.ready;
    if (!state.ready) {
      view.innerHTML=header('quaderno')+(state.error?`<div class="card panel"><p class="description">${enc(state.error)}</p>${button('Riprova','reload','','primary')}</div>`:store.cloud&&!store.hasSession()?loginPanel():`<div aria-label="Caricamento" aria-busy="true"><div class="skeleton hero-loader"></div><div class="skeleton row-loader"></div><div class="skeleton row-loader"></div></div>`);
      return;
    }
    const html={oggi:home,attivita:tasksPage,agenda,idee:ideas,soldi:moneyPage,obiettivi:goalsPage,profilo:profilePage}[state.page]();
    const split=wide.matches&&splitPages.includes(state.page);
    view.classList.toggle('is-split',split);
    view.innerHTML=split?`<div class="split"><nav class="list-col" aria-label="Elenco ${enc(sections[state.page==='attivita'||state.page==='idee'?'agenda':state.page])}">${listColumn()}</nav><div class="detail-col">${paneContent(html)}</div></div>`:html;
  }
  function adjacentSection(step,page=state.page) {
    if (page==='profilo') return step<0?state.profileReturn:undefined;
    const index=sectionOrder.indexOf(page);
    return index<0?undefined:sectionOrder[index+step];
  }
  function navigate(page,{restore=false}={}) {
    if (!(page==='profilo'||Object.hasOwn(sections,page))||!state.ready) return;
    const previous=state.page;
    if (previous!==page) scrollPositions.set(previous,window.scrollY);
    else if (restore) {window.scrollTo({top:0,behavior:reduced.matches?'auto':'smooth'});return;}
    state.page=page;
    render();
    window.scrollTo(0,restore?(scrollPositions.get(page)??0):0);
    view.focus({preventScroll:true});
    routeMotion?.cancel();
    if (!reduced.matches && previous!==page && view.animate) {
      const offset=previous==='profilo'?-24:page==='profilo'||sectionOrder.indexOf(page)>sectionOrder.indexOf(previous)?24:-24;
      routeMotion=view.animate([{opacity:.44,transform:`translateX(${offset}px)`},{opacity:1,transform:'none'}],{duration:280,easing:'cubic-bezier(.22,.75,.22,1)'});
    }
    if (page==='soldi'||page==='obiettivi') refreshSellers();
  }
  function notify(message) {
    toast.textContent=message;
    toast.hidden=false;
    clearTimeout(timer);
    timer=setTimeout(()=>{toast.hidden=true;},3500);
  }
  function open(title,html,trigger=document.activeElement) {
    content.innerHTML=`<header class="sheet-title"><h2 id="sheet-title">${enc(title)}</h2>${iconButton('close','Chiudi','close')}</header>${html}`;
    if (!sheet.open) {
      activeTrigger=trigger;
      if (activeTrigger?.hasAttribute('aria-expanded')) activeTrigger.setAttribute('aria-expanded','true');
      sheet.showModal();
    }
    sheet.scrollTop=0;
  }
  document.addEventListener('touchmove',e=>{
    if (!sheet.open) return;
    if (sheet.contains(e.target)&&sheet.scrollHeight>sheet.clientHeight) return;
    e.preventDefault();
  },{passive:false});
  sheet.addEventListener('close',()=>{
    if (activeTrigger?.hasAttribute('aria-expanded')) activeTrigger.setAttribute('aria-expanded','false');
    if (activeTrigger?.isConnected) activeTrigger.focus({preventScroll:true});
  });
  function input(label,name,value='',attributes='') {
    return `<label>${enc(label)}<input name="${enc(name)}" value="${enc(value)}" ${attributes}></label>`;
  }
  function textArea(label,name,value='',limit=1200) {
    return `<label>${enc(label)}<textarea name="${enc(name)}" rows="3" maxlength="${limit}">${enc(value)}</textarea></label>`;
  }
  function selectField(label,name,options,selected) {
    return `<label>${enc(label)}<select name="${enc(name)}">${options.map(option=>{const [key,label]=Array.isArray(option)?option:[option,option];return `<option value="${enc(key)}" ${key===selected?'selected':''}>${enc(label)}</option>`;}).join('')}</select></label>`;
  }
  function form(type,id,fields,label='Salva') {
    return `<form class="form" data-form="${type}" data-id="${enc(id??'')}">${fields}<p class="form-error" role="alert" hidden></p><button class="primary" type="submit">${enc(label)}</button></form>`;
  }
  const compact='maxlength="140"', required='required maxlength="140"', date='type="date"', requiredDate='type="date" required';
  const euroInput='type="text" inputmode="decimal" required placeholder="0,00" maxlength="13"';
  const asEuro=value=>Number.isSafeInteger(value)?(value/100).toFixed(2).replace('.',','):'';
  const reminderOptions=[['','Nessuno'],['0','Il giorno stesso'],['1','1 giorno prima'],['3','3 giorni prima'],['7','7 giorni prima'],['30','30 giorni prima']];
  const reminderField=(record,useDefault=false)=>selectField('Promemoria in app','remind',reminderOptions,String((record.id||!useDefault?record.remind:profile().remind)??''));
  const find=(kind,id,records=data)=>records[kind].find(row=>row.id===id);
  function findMovement(id,records=data) {
    const saved=find('movements',id,records);
    if (saved) return saved;
    const external=sellers().find(row=>row.id===id);
    if (external) return external;
    const plan=find('plans',id.slice(0,-11),records), day=id.slice(-10);
    if (!plan||!M.validDay(day)) return undefined;
    const value=M.planOccurrences(plan,M.days(day,1)).find(entry=>entry.date===day);
    return value?M.occurrence(plan,value):undefined;
  }
  const del=(kind,id)=>button('Elimina','delete-request',JSON.stringify([kind,id]),'text-button destructive');
  function formRecord(type,record={},extra={}) {
    const id=record.id;
    const {title='',area=extra.area??profile().area,project='',category='',note=''}=record;
    const standard=input('Titolo','title',title,required)+selectField('Area','area',M.areas,area);
    let fields;
    switch (type) {
      case 'task':
        fields=standard+input('Categoria','category',category,compact)+input('Cliente o progetto','project',project,compact)+
          `<div class="form-columns">${input('Giorno di lavoro','workDate',record.workDate??extra.workDate??'',date)}${input('Scadenza','due',record.due??'',date)}</div>`+reminderField(record)+textArea('Nota','note',note);
        break;
      case 'event':
        fields=standard+input('Cliente o progetto','project',project,compact)+
          `<div class="form-columns">${input('Data','date',record.date??defaultDate(),requiredDate)}${input('Ora','time',record.time??'','type="time"')}</div>`+reminderField(record,true)+textArea('Nota','note',note);
        break;
      case 'idea':
        {
          const ideaArea=record.area??(state.page==='idee'?state.ideaArea:profile().area);
          fields=input('Titolo','title',title,required)+selectField('Area','area',M.areas,ideaArea)+
            input('Argomento','topic',record.topic??(state.page==='idee'?state.topic:''),'required maxlength="80" list="topics"')+
            `<datalist id="topics">${topicsFor(ideaArea).map(t=>`<option value="${enc(t)}"></option>`).join('')}</datalist>`+
            input('Cliente o progetto','project',record.project??(state.page==='idee'?state.project:''),compact)+textArea('Nota','note',note);
        }
        break;
      case 'goal':
        {
          const metric=record.metric??'steps', start=record.start??M.today();
          fields=standard+selectField('Tipo di obiettivo','metric',[['steps','Non economico'],['in','Economico · entrate ricevute'],['net','Economico · entrate meno uscite']],metric)+
            `<div class="form-columns">${input('Inizio','start',start,requiredDate)}${input('Scadenza','end',record.end??M.days(M.month(start,1),-1),requiredDate)}</div>
            <div class="goal-presets" role="group" aria-label="Durata rapida">${button('30 giorni','goal-preset','30','duration-button')}${button('3 mesi','goal-preset','3','duration-button')}${button('1 anno','goal-preset','12','duration-button')}</div>
            <div data-goal-fields="money" ${metric==='steps'?'hidden':''}>${input('Traguardo in euro','target',asEuro(record.cents),`${euroInput} ${metric==='steps'?'disabled':''}`)}</div>
            <div data-goal-fields="steps" ${metric==='steps'?'':'hidden'}>${textArea('Tappe facoltative, una per riga','steps',record.steps?.map(step=>step.title).join('\n'),3000)}</div>`+colorField('Colore obiettivo',goalColor(record),goalRing(68,'flag',''))+textArea('Nota','note',note);
        }
        break;
      default: return;
    }
    const label={task:'attività',event:'evento',idea:'idea',goal:'obiettivo'}[type];
    const findKind={task:'tasks',event:'events',idea:'ideas',goal:'goals'}[type];
    open((id?'Modifica ':['event','goal'].includes(type)?'Nuovo ':'Nuova ')+label,form(type,id,fields)+(id?del(findKind,id):''));
  }
  function movementForm(record={},direction='out') {
    const {id,title='',area=defaultFinanceArea(),category='',project='',payer='',note='',status='actual'}=record;
    const isIn=(record.direction??direction)==='in';
    const statuses=record.planId||record.parentId?[[status,status==='actual'?'Effettivo':'Previsto']]:[['actual','Effettivo'],['planned','Previsto']];
    const fields=input('Titolo','title',title,required)+selectField('Tipo','direction',[['in','Entrata'],['out','Uscita']],isIn?'in':'out')+
      selectField('Area','area',M.areas,area)+
      `<div class="form-columns">${input('Importo in euro','amount',asEuro(record.cents),euroInput)}${input('Data','date',record.date??financialDate(),requiredDate)}</div>`+
      selectField('Stato','status',statuses,status)+categoryInput(category,area,isIn?'in':'out')+
      input('Cliente o progetto','project',project,compact)+input('Controparte','payer',payer,compact)+
      input('Riferimento documento','document',record.document??'',compact)+reminderField(record,true)+textArea('Nota','note',note);
    open(id?'Modifica movimento':isIn?'Nuova entrata':'Nuova uscita',form('movement',id,fields));
  }
  function formPlan(seed={}) {
    const area=seed.area??defaultFinanceArea(), direction=seed.direction??'out';
    const fields=input('Titolo','title',seed.title??'',required)+selectField('Tipo','direction',[['out','Uscita'],['in','Entrata']],direction)+
      selectField('Area','area',M.areas,area)+categoryInput(seed.category??'',area,direction)+
      selectField('Frequenza','interval',[['1','Mensile'],['3','Trimestrale'],['12','Annuale'],['0','Date personalizzate']],'1')+
      '<div class="plan-regular">'+input('Importo di ogni rata','amount',asEuro(seed.cents),euroInput)+
      `<div class="form-columns">${input('Prima scadenza','first',defaultDate()<M.start?M.start:defaultDate(),requiredDate)}${input('Ultima data (facoltativa)','end','',date)}</div>`+
      input('Numero di rate (facoltativo)','count','','type="number" min="1" max="1200" step="1"')+'</div>'+
      '<div class="plan-custom" hidden>'+textArea('Date e importi, una riga per rata','custom','',12000)+'<p class="caption">Formato: 2027-01-16; 245,00</p></div>'+
      input('Cliente o progetto','project','',compact)+input('Controparte','payer','',compact)+reminderField({},true)+textArea('Nota','note');
    open('Nuova ricorrenza',form('plan','',fields));
  }
  function sharesPanel() {
    const quotas=M.openShares(data,state.sellers).sort((a,b)=>Number(!a.remaining)-Number(!b.remaining)||(a.date||'9999').localeCompare(b.date||'9999'));
    const quotaRows=quotas.map(row=>`<button class="list-row" type="button" data-action="share-detail" data-value="${enc(row.id)}">${stamp('up','olive')}<span class="row-copy"><span class="row-title">${enc(row.title)}</span><span class="row-meta">${enc([row.external?'Landing Sellers':row.payer,row.project||row.client,row.documentState].filter(Boolean).join(' · '))}</span></span><span class="row-end">${row.remaining?M.money(row.remaining):'Abbinata'}</span></button>`).join('');
    const transfers=data.movements.filter(row=>row.allocations).sort((a,b)=>dayOrder(b,a));
    open('Quote e versamenti',`<div class="page-actions">${button('Nuova quota','share-form','','secondary','plus')}${button('Registra versamento','transfer-edit','','primary','up')}</div>
      <div class="stack"><section>${block('Quote · residuo da abbinare')}${list(quotaRows,'Nessuna quota disponibile.')}</section>
      <section>${block('Versamenti registrati')}${list(movementRows(transfers),'Nessun versamento registrato.')}</section></div>`);
  }
  function shareForm(record={}) {
    const fields=input('Titolo della quota','title',record.title,required)+input('Collaboratore','payer',record.payer,required)+
      input('Cliente','client',record.client,compact)+input('Progetto','project',record.project,compact)+
      `<div class="form-columns">${input('Importo atteso in euro','amount',asEuro(record.cents),euroInput)}${input('Data prevista','date',record.date,date)}</div>`+
      input('Periodo di riferimento','reference',record.reference,compact)+selectField('Stato del documento','documentState',M.documentStates,record.documentState??M.documentStates[0])+
      input('Riferimento documento','document',record.document,compact)+reminderField(record)+textArea('Nota','note',record.note);
    open(record.id?'Modifica quota':'Nuova quota',form('share',record.id,fields)+(record.id?del('shares',record.id):''));
  }
  function shareDetail(id) {
    const row=M.openShares(data,state.sellers).find(item=>item.id===id);
    if (!row) return;
    const fields=[['Quota',M.money(row.cents)],['Abbinato',M.money(row.received)],['Residuo da abbinare',M.money(row.remaining)],['Data',dateLabel(row.date)],
      ['Collaboratore',row.payer],['Cliente',row.client],['Progetto',row.project],['Periodo',row.reference],['Stato documento',row.documentState],['Riferimento documento',row.document]];
    open(row.title,`<div class="detail-grid">${fields.filter(([,value])=>value).map(([label,value])=>`<p>${enc(label)} <strong>${enc(value)}</strong></p>`).join('')}</div>
      ${row.note?`<p class="description detail-text">${enc(row.note)}</p>`:''}<div class="sheet-actions">${row.remaining?button('Registra versamento','transfer-for',row.id,'primary'):''}${!row.external?button('Modifica quota','share-form',row.id):''}${button('Quote e versamenti','shares')}</div>`);
  }
  function allocationRow(index,record={},link={}) {
    const options=M.openShares(data,state.sellers,record.id).filter(row=>row.remaining||row.id===link.shareId)
      .map(row=>[row.id,[row.title,row.payer||row.project,M.money(row.remaining)].filter(Boolean).join(' · ')]);
    if (link.shareId&&!options.some(([id])=>id===link.shareId)) options.push([link.shareId,link.title||'Quota già abbinata']);
    return `<fieldset class="allocation"><legend>Quota abbinata</legend>${selectField('Quota','share-'+index,[['','Scegli una quota'],...options],link.shareId??'')}
      ${input('Importo abbinato in euro','allocation-'+index,asEuro(link.cents),euroInput.replace('required ',''))}${button('Rimuovi quota','remove-allocation')}</fieldset>`;
  }
  function transferForm(record={},prefill) {
    const rows=record.allocations??(prefill?[prefill]:[]);
    const fields=input('Titolo','title',record.title??'Versamento collaboratore',required)+input('Collaboratore','payer',record.payer,required)+
      `<div class="form-columns">${input('Totale ricevuto in euro','amount',asEuro(record.cents),euroInput)}${input('Data del versamento','date',record.date??(M.today()<M.start?M.start:M.today()),requiredDate+' min="'+M.start+'"')}</div>`+
      input('Riferimento versamento','document',record.document,compact)+textArea('Nota','note',record.note)+
      `<p class="caption">Puoi abbinare più quote. Il residuo rimane da abbinare nel trimestre.</p><div class="stack" data-allocations data-next="${rows.length}">${rows.map((row,index)=>allocationRow(index,record,row)).join('')}</div>${button('Aggiungi quota','add-allocation','','secondary','plus')}`;
    open(record.id?'Modifica versamento':'Registra versamento',form('transfer',record.id,fields));
  }
  function movementDetail(row) {
    if (!row) return;
    const amountPaid=M.amountsPaid(data).get(row.id)??0;
    const remaining=Math.max(0,row.cents-amountPaid);
    const openAmount=row.status==='planned'&&!row.closed&&remaining>0;
    const candidates=M.openShares(data,state.sellers,row.id).filter(item=>item.external&&item.status==='actual'&&item.cents===row.cents&&item.remaining===item.cents);
    const links=row.status==='actual'&&row.direction==='in'&&!row.external&&!row.allocations&&(candidates.length||row.sellerId)?
      form('link',row.id,selectField('Quota di Sellers','sellerId',[['','Nessun abbinamento'],...candidates.map(x=>[x.id,x.title+' · '+dateLabel(x.date)])],row.sellerId??''),'Salva abbinamento'):'';
    const actions=row.external?'':`<div class="sheet-actions">${openAmount?button(row.direction==='in'?'Registra incasso':'Registra pagamento','settle',row.id,'primary'):''}
      ${row.status==='skipped'?button('Ripristina scadenza','unskip',row.id):button('Modifica',row.allocations?'transfer-edit':'edit-movement',row.id)}
      ${openAmount&&row.planId?button('Salta questa scadenza','skip',row.id):''}
      ${!row.virtual&&!row.planId?del('movements',row.id):''}</div>`;
    const tone=cashColor(row.area,row.direction,row.category);
    open(row.title,`<div class="movement-amount" data-flow="${row.direction}" style="${colorStyle(tone)}">${stamp(row.direction==='in'?'up':'down')}<strong>${amountText(row,row.cents)}</strong></div><div class="detail-grid"><p>Data <strong>${enc(dateLabel(row.date))}</strong></p><p>Stato <strong>${row.status==='actual'?'Effettivo':row.status==='skipped'?'Saltato':openAmount?'In attesa':'Saldato'}</strong></p>
      ${row.status==='planned'&&amountPaid?`<p>Registrato <strong>${M.money(amountPaid)}</strong></p>`:''}${openAmount?`<p>Residuo <strong>${M.money(remaining)}</strong></p>`:''}
      <p>Fonte <strong>${row.external?'Landing Sellers':row.planId||row.parentId?'Ricorrenza o incasso previsto':'Manuale'}</strong></p>
      <p>Categoria <strong>${enc(row.category)}</strong></p>${row.project?`<p>Progetto <strong>${enc(row.project)}</strong></p>`:''}${row.payer?`<p>Controparte <strong>${enc(row.payer)}</strong></p>`:''}${row.document?`<p>Documento <strong>${enc(row.document)}</strong></p>`:''}</div>
      ${row.note?`<p class="description detail-text">${enc(row.note)}</p>`:''}
      ${row.allocations?`<section>${block('Ripartizione')}${list(M.breakdown([row]).map(item=>`<div class="list-row"><span class="row-copy"><span class="row-title">${enc(item.allocationTitle||item.project)}</span><span class="row-meta">${enc(item.allocationTitle?item.project:'')}</span></span><span class="row-end">${M.money(item.cents)}</span></div>`).join(''),'Nessuna quota abbinata.')}</section>`:''}
      ${actions}${row.category?button('Colore categoria','category-color',row.id,'secondary','palette'):''}${links}`);
  }
  function settlementForm(row) {
    const remainder=row.cents-(M.amountsPaid(data).get(row.id)??0);
    open(row.direction==='in'?'Registra incasso':'Registra pagamento',form('settle',row.id,input('Importo effettivo','amount',asEuro(remainder),euroInput)+input('Data effettiva','date',financialDate(),requiredDate)+
      '<label class="inline-check"><input type="checkbox" name="close"> Chiudi la voce anche se l’importo previsto è diverso</label>'));
  }
  function ideaDetail(row) {
    if (!row) return;
    open(row.title,`<p class="description">${enc([row.area,row.topic,row.project].filter(Boolean).join(' · '))}</p><p class="description detail-text">${enc(row.note)}</p>
      <div class="sheet-actions">${row.taskId&&find('tasks',row.taskId)?button('Apri attività collegata','edit-task',row.taskId):button('Crea attività','promote',row.id,'primary')}
      ${button('Modifica','edit-idea',row.id)}${del('ideas',row.id)}</div>`);
  }
  function planDetail(plan) {
    if (!plan) return;
    const stats=planStats(plan);
    const last=stats.items.at(-1)?.date;
    const rows=stats.rows.slice(-120).map(row=>entry(row.date,row.title,row.status==='skipped'?'Saltata':stats.open.some(item=>item.id===row.id)?'In attesa':'Saldata','movement-detail',row.id,M.money(row.cents))).join('');
    open(plan.title,`<div class="detail-grid"><p>Prossima scadenza <strong>${stats.open.length?enc(dateLabel(stats.open[0].date)):'Nessuna'}</strong></p>
      <p>Rate saldate <strong>${stats.done.length}</strong></p>${stats.fixed?`<p>Rate in attesa <strong>${stats.open.length}</strong></p><p>Residuo <strong>${M.money(stats.remaining)}</strong></p><p>Ultima scadenza <strong>${last?enc(dateLabel(last)):'—'}</strong></p>`:'<p>Durata <strong>Fino a disdetta</strong></p>'}
      </div>${list(rows,'Nessuna rata.')}${!stats.fixed||stats.open.length?button('Imposta fine del piano','end-plan',plan.id):''}`);
  }
  function goalDetail(goal) {
    if (goal) open(goal.title,goalDetailHtml(goal));
  }
  function goalDetailHtml(goal) {
    const {current,target}=M.goalProgress(data,goal,sellers());
    const from=goal.start;
    const review=goal.metric==='steps'?null:M.goalReview(data,goal,M.today(),sellers());
    const delta=review?.previous==null?null:review.current-review.previous;
    const signed=(n,format)=>`${n>0?'+':''}${format(n)}`;
    const percent=review?.previous>0?Math.round(delta/review.previous*100):null;
    const steps=goal.metric==='steps'?goal.steps.map((step,index)=>`<button class="sheet-option" type="button" data-action="goal-step" data-value="${enc(JSON.stringify([goal.id,index]))}" aria-pressed="${step.done}">${stamp(step.done?'check':'flag')} ${enc(step.title)}</button>`).join(''):'';
    const single=goal.metric==='steps'&&!goal.steps.length;
    const progress=single?(goal.completed?'Completato':'Da completare'):goal.metric==='steps'?`${current} su ${target} tappe`:`${M.money(current)} su ${M.money(target)}`;
    const pct=Math.floor(current/target*100);
    const scale=Math.max(1,...(review?.months??[]).map(row=>Math.abs(row.value)));
    return `<div class="goal-detail-hero" style="${colorStyle(goalColor(goal))}"><div><p class="description">${goalKind(goal)} · ${M.goalHorizon(goal)} · ${enc(goal.area)}</p><strong>${progress}</strong></div>${goalRing(pct,current>=target?'check':'flag',single?'':pct+'%')}</div>
      <div class="detail-grid"><p>Inizio <strong>${enc(exactFormat.format(M.toDate(from)))}</strong></p><p>Scadenza <strong>${enc(goalDeadline(goal))}</strong></p>
      ${review?`<p>Periodo precedente <strong>${review.previous===null?'Storico non disponibile':M.money(review.previous)}</strong></p>${delta===null?'':`<p>Variazione <strong>${signed(delta,M.money)}${percent===null?'':' · '+signed(percent,n=>n+'%')}</strong></p>`}`:''}</div>
      ${delta===null?'':`<p class="caption">Confronto con ${enc(exactFormat.format(M.toDate(review.priorFrom)))} – ${enc(exactFormat.format(M.toDate(M.days(review.priorTo,-1))))}${review.covered?'':' · storico parziale'}.</p>`}
      ${review?.months.length?`<section>${block('Percorso mensile')}${list(review.months.map(row=>`<div class="group-meter" style="${colorStyle(row.value<0?palette[1][1]:goalColor(goal))};--share:${Math.abs(row.value)/scale*100}%"><span class="row-title">${enc(cap(monthLabel(row.date)))}</span><span class="row-end">${M.money(row.value)}</span><span class="meter-track" aria-hidden="true"><i></i></span></div>`).join(''),'')}</section>`:''}
      ${goal.note?`<p class="description detail-text">${enc(goal.note)}</p>`:''}<div class="sheet-actions">${steps}${single?button(goal.completed?'Riapri obiettivo':'Segna completato','goal-complete',goal.id,'primary'):''}${button('Modifica','edit-goal',goal.id)}</div>`;
  }
  const quickKinds=[['task','activity','Attività'],['event','calendar','Evento'],['idea','idea','Idea'],['income','up','Entrata'],['expense','down','Uscita'],['plan','clock','Ricorrenza'],['goal','flag','Obiettivo']];
  const quickTiles=[['expense','big out'],['income','in'],['task',''],['event',''],['idea',''],['plan','wide'],['goal','wide']];
  const quickWords=[['out','Svago',/xbox|playstation|\bps5\b|nintendo|netflix|spotify|cinema|steam|videogioc/],['out','Spesa',/spesa|supermercato|esselunga|coop|conad|lidl/],['out','Casa',/affitto|bolletta|\bluce\b|\bgas\b|condominio|ikea/],['out','Trasporti',/benzina|autostrada|treno|taxi|\buber\b|biglietto|parcheggio/],['out','Ristoranti',/pizza|ristorante|\bbar\b|caffe|aperitivo|sushi|pranzo|\bcena\b/],['out','Salute',/farmacia|medico|dentista|visita/],['out','Strumenti',/dominio|hosting|software|adobe|figma|licenza/],['in','Stipendio',/stipendio|busta paga/],['in','Fatture',/fattura|acconto|saldo/],['in','Rimborsi',/rimborso/]];
  const quickWork=/dominio|hosting|software|adobe|figma|licenza|cliente|fattura|acconto|trasferta/;
  const quickDays=/\b(oggi|ieri|domani|dopodomani|luned[iì]|marted[iì]|mercoled[iì]|gioved[iì]|venerd[iì]|sabato|domenica)(?![a-zà-ù])/i;
  const weekdays=['domenica','lunedi','martedi','mercoledi','giovedi','venerdi','sabato'];
  let qk={};
  const quickName=kind=>quickKinds.find(row=>row[0]===kind)[2];
  const quickDone=kind=>quickName(kind)+(kind==='event'?' aggiunto':' aggiunta');
  function quickDay(word) {
    const key=searchKey(word), today=M.today();
    if (key==='oggi') return today;
    if (key==='ieri') return M.days(today,-1);
    if (key==='domani') return M.days(today,1);
    if (key==='dopodomani') return M.days(today,2);
    return M.days(today,(weekdays.indexOf(key)-M.toDate(today).getUTCDay()+7)%7||7);
  }
  function quickParse(raw) {
    const text=raw.trim(), low=searchKey(text), pattern=/(€\s*)?(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?(\s*(?:€|euro))?/gi;
    let rest=text, cents=0, found;
    const time=rest.match(/alle\s+(\d{1,2})(?::(\d{2}))?/i);
    if (time) rest=rest.replace(time[0],' ');
    const word=rest.match(quickDays);
    if (word) rest=rest.replace(word[0],' ');
    const every=rest.match(/ogni (mese|anno)|mensile/i);
    if (every) rest=rest.replace(every[0],' ');
    const base=rest.trim();
    for (let hit; (hit=pattern.exec(base));) {
      const before=searchKey(base.slice(0,hit.index)).trim(), edge=hit.index===0||hit.index+hit[0].length>=base.length;
      if (hit[1]||hit[4]||(edge&&!/(alle|ore|h|il|del|dal|al)$/.test(before))) {found=hit;break;}
    }
    if (found) {
      cents=M.cents(found[2].replace(/\./g,'')+(found[3]?','+found[3]:''));
      rest=base.slice(0,found.index)+' '+base.slice(found.index+found[0].length);
    }
    let kind;
    if (/obiettivo|traguardo/.test(low)) kind='goal';
    else if (/^idea\b/.test(low)) kind='idea';
    else if (cents&&(every||/abbonamento/.test(low))) kind='plan';
    else if (cents) kind=/fattura|incasso|stipendio|ricevut|entrata|acconto|saldo|rimborso/.test(low)||text.startsWith('+')?'income':'expense';
    else if (word||time||/riunione|appuntamento|pranzo|\bcena\b/.test(low)) kind='event';
    else kind='task';
    const title=cap(rest.replace(/^idea\s*:?\s*/i,'').replace(/^\+/,'').replace(/\s+/g,' ').replace(/^[\s,:;-]+|[\s,:;-]+$/g,''));
    return {low,cents,kind,title,day:word?quickDay(word[1]):'',time:time?time[1].padStart(2,'0')+':'+(time[2]||'00'):'',yearly:/anno/i.test(every?.[0]??'')};
  }
  function quickLearned() {
    const map=new Map();
    for (const row of [...data.movements,...data.plans]) {
      if (!row.category) continue;
      for (const word of searchKey(row.title).split(/\s+/)) if (word.length>2) map.set(word+'|'+row.direction,{category:row.category,area:row.area});
    }
    return map;
  }
  function quickRead() {
    const parsed=quickParse(qk.field?.value??''), kind=qk.kind??parsed.kind;
    const money=['expense','income','plan'].includes(kind), direction=kind==='income'?'in':'out', idea=kind==='idea';
    const memory=money?quickLearned():new Map(), learned=searchKey(parsed.title).split(/\s+/).map(word=>memory.get(word+'|'+direction)).find(Boolean);
    const area=qk.area??learned?.area??(quickWork.test(parsed.low)?'Lavoro':profile().area);
    let pick=qk.pick, auto=false;
    if (!pick&&money) {
      const existing=financeCategories().filter(row=>row.area===area&&row.direction===direction);
      const named=existing.find(row=>row.title.length>2&&parsed.low.includes(searchKey(row.title)));
      const guess=quickWords.find(([dir,,pattern])=>dir===direction&&pattern.test(parsed.low))?.[1];
      pick=(learned&&learned.area===area?learned.category:undefined)??named?.title??(guess&&(existing.find(row=>searchKey(row.title)===searchKey(guess))?.title??guess))??'';
      auto=Boolean(pick);
    } else if (!pick&&idea) {
      const topics=topicsFor(area);
      pick=topics.find(name=>parsed.low.includes(searchKey(name)))??(state.page==='idee'&&topics.includes(state.topic)?state.topic:'');
      auto=Boolean(pick);
    }
    const options=money?financeCategories().filter(row=>row.area===area&&row.direction===direction).map(row=>row.title):idea?topicsFor(area):[];
    if (pick&&!options.includes(pick)) options.push(pick);
    const needPick=(money||idea)&&!pick, ok=money?parsed.cents>0:Boolean(parsed.title);
    return {...parsed,kind,money,idea,direction,area,pick,auto,options,ok,needPick};
  }
  function quickDate(s) {
    if (s.kind==='plan') return s.yearly?'Ogni anno':'Ogni mese';
    if (s.kind==='event') return dateLabel(s.day||defaultDate())+(s.time?' · '+s.time:'');
    if (s.kind==='task') return s.day?dateLabel(s.day):'Nessuna scadenza';
    return s.money?dateLabel(s.day>=M.start?s.day:financialDate()):'';
  }
  function quickView(focus) {
    const field=qk.field, hasText=field.value.trim().length>0;
    qk.clear.hidden=!hasText&&!qk.kind;
    qk.tiles.hidden=hasText||Boolean(qk.kind);
    qk.card.hidden=qk.tiles.hidden===false;
    if (qk.card.hidden) return;
    const s=quickRead(), tone=s.direction==='in'?'in':'out', symbol=quickKinds.find(row=>row[0]===s.kind)[1];
    const pickLabel=s.idea?'Argomento':'Categoria';
    const menu=qk.menu;
    const kinds=menu==='kind'?`<div class="quick-pick">${quickKinds.map(([kind,sym,label])=>`<button class="quick-chip" type="button" data-action="quick-kind" data-value="${kind}" aria-pressed="${kind===s.kind}">${icon(sym)}${label}</button>`).join('')}</div>`:'';
    const picks=menu==='pick'?`<div class="quick-pick">${s.options.map(name=>`<button class="quick-chip" type="button" data-action="quick-choose" data-value="${enc(name)}" aria-pressed="${name===s.pick}">${enc(name)}</button>`).join('')}<button class="quick-chip" type="button" data-action="quick-new">${icon('plus')}${s.idea?'Nuovo argomento':'Nuova categoria'}</button></div>`:menu==='new'?`<div class="quick-pick"><input class="quick-new" maxlength="80" aria-label="${s.idea?'Nome argomento':'Nome categoria'}" placeholder="${s.idea?'Nome argomento':'Nome categoria'}"><button class="quick-chip" type="button" data-action="quick-choose-new">Conferma</button></div>`:'';
    const date=quickDate(s);
    qk.card.innerHTML=`<div class="quick-top">${s.money?`<div class="quick-amount ${tone}">${s.cents?M.money(s.cents):'<span class="quick-hint">Scrivi l’importo</span>'}</div>`:''}<div class="quick-title">${s.title?enc(s.title):`<span class="quick-hint">${s.money?'Aggiungi una descrizione':'Scrivi cosa vuoi annotare'}</span>`}</div></div>
      <div class="quick-meta"><button class="quick-chip" type="button" data-action="quick-menu" data-value="kind" aria-expanded="${menu==='kind'}">${icon(symbol)}${quickName(s.kind)}</button>
      ${s.money||s.idea?`<button class="quick-chip ${s.pick?'':'empty'}" type="button" data-action="quick-menu" data-value="pick" aria-expanded="${menu==='pick'||menu==='new'}">${s.money?`<i class="quick-dot ${tone}"></i>`:''}${s.pick?enc(s.pick):pickLabel}${s.auto&&!qk.pick?'<small>AUTO</small>':''}</button>`:''}
      <button class="quick-chip" type="button" data-action="quick-area">${enc(s.area)}</button>${date?`<span class="quick-date">${enc(date)}</span>`:''}</div>
      ${kinds}${picks}<p class="form-error" role="alert" hidden></p>
      <button class="primary" type="button" data-action="quick-go" ${s.ok?'':'disabled'}>${s.needPick&&s.ok?'Scegli '+(s.idea?'un argomento':'una categoria'):s.kind==='goal'?'Continua':'Aggiungi '+quickName(s.kind).toLowerCase()+(s.cents&&s.money?' · '+M.money(s.cents):'')}</button>
      <button class="text-button" type="button" data-action="quick-more">Più dettagli</button>`;
    if (focus) qk.card.querySelector(focus)?.focus({preventScroll:true});
  }
  function quick(trigger) {
    open('Aggiungi',`<div class="quick"><label class="quick-input"><input class="quick-field" maxlength="140" autocomplete="off" placeholder="Scrivi cosa vuoi aggiungere" aria-label="Cosa vuoi aggiungere"><button class="icon-button" type="button" data-action="quick-clear" aria-label="Svuota" hidden>${icon('close')}</button></label>
      <div class="quick-tiles">${quickTiles.map(([kind,style],index)=>`<button class="quick-tile ${style}" type="button" style="--i:${index}" data-action="quick-tile" data-value="${kind}">${icon(quickKinds.find(row=>row[0]===kind)[1])}<span>${quickName(kind)}</span></button>`).join('')}</div>
      <div class="quick-card" aria-live="polite" hidden></div></div>`,trigger);
    qk={kind:null,pick:'',menu:'',area:null,field:content.querySelector('.quick-field'),clear:content.querySelector('[data-action="quick-clear"]'),tiles:content.querySelector('.quick-tiles'),card:content.querySelector('.quick-card')};
    if (!mobile.matches) qk.field.focus({preventScroll:true});
  }
  function quickMore() {
    const s=quickRead(), seed={title:s.title,area:s.area};
    if (s.money) {
      const record={title:s.title,area:s.area,category:s.pick,cents:s.cents||undefined,direction:s.direction,date:s.day>=M.start?s.day:undefined};
      if (s.kind==='plan') formPlan({title:s.title,area:s.area,category:s.pick,cents:s.cents||undefined,direction:s.direction});
      else movementForm(record,s.direction);
    } else formRecord(s.kind,{...seed,...(s.kind==='task'?{due:s.day}:{}),...(s.kind==='event'?{date:s.day||defaultDate(),time:s.time}:{}),...(s.idea?{topic:s.pick}:{})});
  }
  async function quickSave() {
    const s=quickRead();
    if (!s.ok) return;
    if (s.needPick) {qk.menu='pick';quickView('.quick-pick button');return;}
    if (s.kind==='goal') {quickMore();return;}
    let dest=state.page;
    const remind=profile().remind??null, errorNode=qk.card.querySelector('.form-error'), submit=qk.card.querySelector('[data-action="quick-go"]');
    submit.disabled=true;
    try {
      if (s.money&&s.kind!=='plan') {
        const date=s.day>=M.start?s.day:financialDate();
        await commit(current=>M.add(current,'movements',{id:M.makeId(),title:s.title,area:s.area,project:'',category:s.pick,note:'',direction:s.direction,status:'actual',date,cents:s.cents,payer:'',document:'',sellerId:'',remind}));
        if (state.moneyArea!=='Tutte') state.moneyArea=s.area;
        state.period=monthStart(date);state.money='Movimenti';dest='soldi';
      } else if (s.kind==='plan') {
        await commit(current=>M.add(current,'plans',{id:M.makeId(),title:s.title,area:s.area,project:'',category:s.pick,note:'',direction:s.direction,payer:'',first:s.day>=M.start?s.day:financialDate(),end:'',interval:s.yearly?12:1,cents:s.cents,count:0,custom:[],remind}));
        if (state.moneyArea!=='Tutte') state.moneyArea=s.area;
        state.money='Ricorrenze';dest='soldi';
      } else if (s.kind==='task') {
        await commit(current=>M.add(current,'tasks',{id:M.makeId(),title:s.title,area:s.area,project:'',category:'',note:'',workDate:'',due:s.day,remind:null,done:false}));
        state.taskArea=s.area;state.taskView='Aperte';state.taskQuery='';state.taskWhen='Tutte';dest='attivita';
      } else if (s.kind==='event') {
        const date=s.day||defaultDate();
        await commit(current=>M.add(current,'events',{id:M.makeId(),title:s.title,area:s.area,project:'',category:'',note:'',date,time:s.time,remind}));
        if (state.calendarKind!=='Tutti') state.calendarKind='Eventi';
        if (state.calendarArea!=='Tutte') state.calendarArea=s.area;
        state.day=date;state.calendar='Mese';dest='agenda';
      } else {
        let topic;
        await commit(current=>{topic=topicsFor(s.area,current).find(name=>searchKey(name)===searchKey(s.pick))??s.pick;M.add(current,'ideas',{id:M.makeId(),title:s.title,area:s.area,project:'',category:'',note:'',topic,taskId:''});});
        state.ideaArea=s.area;state.topic=topic;state.project='';state.ideaQuery='';dest='idee';
      }
    } catch (error) {
      errorNode.textContent=error.message;errorNode.hidden=false;submit.disabled=false;return;
    }
    sheet.close();
    if (dest===state.page) render(); else navigate(dest);
    notify(quickDone(s.kind));
  }
  function quickAction(action,value) {
    if (action==='quick-tile') {qk.kind=value;qk.pick='';quickView();qk.field.focus();}
    else if (action==='quick-clear') {qk.kind=null;qk.pick='';qk.menu='';qk.area=null;qk.field.value='';quickView();qk.field.focus();}
    else if (action==='quick-menu') {qk.menu=qk.menu===value?'':value;quickView(`[data-value="${value}"]`);}
    else if (action==='quick-kind') {qk.kind=value;qk.pick='';qk.menu='';quickView('[data-value="kind"]');}
    else if (action==='quick-area') {const s=quickRead();qk.area=M.areas[(M.areas.indexOf(s.area)+1)%M.areas.length];qk.pick='';quickView('[data-action="quick-area"]');}
    else if (action==='quick-choose') {qk.pick=value;qk.menu='';quickView('[data-value="pick"]');}
    else if (action==='quick-new') {qk.menu='new';quickView('.quick-new');}
    else if (action==='quick-choose-new') {const name=qk.card.querySelector('.quick-new').value.trim();if (!name) return;qk.pick=name;qk.menu='';quickView('[data-value="pick"]');}
    else if (action==='quick-more') quickMore();
    else if (action==='quick-go') quickSave();
  }
  function loginPanel() {
    return `<section class="card panel"><h2>Accedi al tuo quaderno</h2>${form('login','',input('Email','email','','type="email" autocomplete="username" required')+input('Password','password','','type="password" autocomplete="current-password" required'),'Accedi')}</section>`;
  }
  function avatar(name) {
    const initials=name.split(/\s+/).filter(Boolean).slice(0,2).map(part=>Array.from(part)[0]).join('').toLocaleUpperCase('it');
    return initials?`<span aria-hidden="true">${enc(initials)}</span>`:icon('person');
  }
  const storageMode=()=>store.cloud?'Archivio sincronizzato':'Su questo dispositivo';
  const sellersStatus=()=>!store.hasSellers?'Da collegare':state.sellerError?'Aggiornamento da verificare':state.sellerTime?'Aggiornato alle '+state.sellerTime:'In attesa di aggiornamento';
  const settingsRow=(title,subtitle,symbol,action)=>`<button class="list-row settings-row" type="button" data-action="${action}">${stamp(symbol)}
    <span class="row-copy"><span class="row-title">${enc(title)}</span><span class="row-meta">${enc(subtitle)}</span></span></button>`;
  const themeChoices=[['system','Sistema'],['light','Chiaro'],['dark','Scuro']];
  const themeSwitch=()=>{const current=window.quadernoTheme.get();return `<div class="segmented theme-switch" role="group" aria-label="Aspetto dell’app">${themeChoices.map(([value,label])=>`<button type="button" data-action="theme" data-value="${value}" aria-pressed="${value===current}">${label}</button>`).join('')}</div>`;};
  function profilePage() {
    const {name,area,moneyArea,remind,color}=profile();
    const reminder=reminderOptions.find(([value])=>value===String(remind??''))?.[1]??'Personalizzato';
    const shortcuts=settingsRow('Categorie','Scegli area, tipo e colore','palette','finance-categories')+
      settingsRow('Ricorrenze','Entrate, uscite e rate','clock','finance-plans')+
      settingsRow('Obiettivi economici','Traguardi e progresso','flag','finance-goals');
    return header('Profilo','',iconButton('previous','Torna alla sezione precedente','close-profile'))+`<div class="columns profile-layout"><div class="stack">
      <section class="card profile-card" style="${colorStyle(color)}"><div class="profile-avatar">${avatar(name)}</div>
        <div class="profile-identity"><h2>${enc(name||'Il tuo profilo')}</h2>${button('Modifica profilo','edit-profile','','secondary','edit')}</div></section>
      <section class="card panel profile-settings"><h2>Preferenze</h2><dl>
        <div><dt>Area per le nuove voci</dt><dd>${enc(area)}</dd></div>
        <div><dt>Vista iniziale di Finanze</dt><dd>${moneyArea==='Tutte'?'Tutte le aree':enc(moneyArea)}</dd></div>
        <div><dt>Promemoria predefinito</dt><dd>${enc(reminder)}</dd></div>
        <div><dt>Inizio del registro</dt><dd>${enc(exactFormat.format(M.toDate(M.start)))}</dd></div>
        <div><dt>Valuta e fuso</dt><dd>EUR · Roma</dd></div>
      </dl></section>
      <section class="card panel"><h2>Aspetto</h2>${themeSwitch()}<p class="caption">Con “Sistema” l’app segue il chiaro o scuro del telefono.</p></section></div><div class="stack">
      <section>${block('Dati e collegamenti')}${list(settingsRow('Landing Sellers',sellersStatus(),'link','connection-settings')+
      settingsRow('Backup e archivio',storageMode(),'archive','backup-settings')+
      settingsRow('Aggiorna app','Scarica l’ultima versione e riavvia','download','update-app'),'')}</section>
      <section>${block('Configura Finanze')}${list(shortcuts,'')}</section></div></div>`;
  }
  function editProfile() {
    const {name,area,moneyArea,remind,color}=profile();
    open('Modifica profilo',form('profile','',input('Nome visualizzato','name',name,'maxlength="64" autocomplete="nickname"')+
      selectField('Area per le nuove voci','area',M.areas,area)+
      selectField('Vista iniziale di Finanze','moneyArea',[['Tutte','Tutte le aree'],...M.areas],moneyArea)+
      selectField('Promemoria predefinito','remind',reminderOptions,String(remind??''))+
      '<p class="caption">Per nuovi eventi, movimenti e ricorrenze. I promemoria si vedono in app.</p>'+
      colorField('Colore del profilo',color,`<div class="profile-avatar">${avatar(name)}</div>`)));
  }
  function backupSettings() {
    open('Backup e archivio',`<p class="description">${storageMode()}</p>
      <div class="sheet-actions">${button('Scarica backup JSON','export','','sheet-option','download')}
      ${button('Scarica movimenti CSV','export-csv','','sheet-option','download')}
      <label class="file-label">Carica e unisci un backup<input type="file" id="backup" accept="application/json,.json"></label>
      ${store.cloud?button('Aggiorna i dati','reload','','sheet-option','refresh')+button('Esci','logout','','sheet-option'):''}</div>`);
  }
  function connectionSettings() {
    open('Landing Sellers',`<p class="description">${enc(sellersStatus())}</p>`+
      (store.hasSellers?`<p class="description">${enc(state.sellerError||'Importazione in sola lettura delle tue quote.')}</p>
      <div class="sheet-actions">${button('Aggiorna ora','connection-refresh','','sheet-option','refresh')}</div>`:
      '<p class="description">La sincronizzazione richiede il collegamento al tuo account Landing Sellers tramite il backend di Quaderno.</p>'));
  }
  function parseCustom(value) {
    const lines=value.split('\n').map(s=>s.trim()).filter(Boolean);
    const dates=new Set();
    if (!lines.length) throw new Error('Inserisci almeno una rata.');
    return lines.map(line=>{
      const [date,amount,...rest]=line.split(';').map(s=>s.trim());
      const cents=M.cents(amount);
      if (rest.length||!M.validDay(date)||date<M.start||!cents||dates.has(date)) throw new Error('Usa una data dal 2027 e un importo per riga, con date univoche.');
      dates.add(date);
      return {date,cents};
    }).sort(dayOrder);
  }
  function finishForm(event) {
    const formNode=event.target;
    if (formNode.dataset.search) {
      event.preventDefault();
      state[formNode.dataset.search]=formNode.elements.query.value.trim();
      render();
      view.querySelector('input[type="search"]')?.focus({preventScroll:true});
      return;
    }
    if (!formNode.dataset.form) return;
    event.preventDefault();
    if (state.busy) return;
    const values=Object.fromEntries([...new FormData(formNode)].map(([key,val])=>[key,String(val).trim()]));
    const type=formNode.dataset.form,id=formNode.dataset.id;
    const errorNode=formNode.querySelector('.form-error');
    errorNode.hidden=true;
    const submit=formNode.querySelector('[type=submit]');
    submit.disabled=true;
    handleForm(type,id,values).catch(error=>{errorNode.textContent=error.message;errorNode.hidden=false;}).finally(()=>{submit.disabled=false;});
  }
  function editableValues(v) {
    return {title:v.title,area:v.area,project:v.project??'',category:v.category??'',note:v.note??''};
  }
  async function handleForm(type,id,v) {
    if (type==='login') {receiveData(await store.login(v.email,v.password));state.ready=true;render();refreshSellers();return;}
    if (type==='calendar-filters') {
      state.calendarArea=v.calendarScope;
      state.calendarKind=v.calendarType;
      sheet.close();
      render();
      view.querySelector('[data-action="calendar-filters"]')?.focus({preventScroll:true});
      return;
    }
    let dest=state.page, after, reopen;
    const remind=v.remind?Number(v.remind):null;
    if (type==='profile') {
      await commit(current=>M.add(current,'profiles',{id:'personal',name:v.name,area:v.area,moneyArea:v.moneyArea,color:v.color,remind}));
      after='Profilo aggiornato';
    } else if (type==='finance-category') {
      await commit(current=>{
        const {area,direction,title}=id?JSON.parse(id):v;
        if (!id&&financeCategories(current).some(row=>row.area===area&&row.direction===direction&&searchKey(row.title)===searchKey(title))) {
          throw new Error('Hai già una categoria con questo nome per l’area e il tipo selezionati.');
        }
        saveCategory(current,area,direction,title,v.color);
      });
      reopen=categoriesPanel;
    } else if (type==='task') {
      if (remind!==null&&!v.due) throw new Error('Aggiungi una scadenza per impostare il promemoria.');
      await commit(current=>{const prior=find('tasks',id,current);M.add(current,'tasks',{...editableValues(v),id:id||M.makeId(),workDate:v.workDate,due:v.due,remind,done:prior?.done??false});});
      if (!id) {state.taskArea=v.area;state.taskView='Aperte';state.taskQuery='';state.taskWhen='Tutte';dest='attivita';}
    } else if (type==='event') {
      await commit(current=>M.add(current,'events',{...editableValues(v),id:id||M.makeId(),date:v.date,time:v.time,remind}));
      if (state.calendarKind!=='Tutti') state.calendarKind='Eventi';
      if (state.calendarArea!=='Tutte') state.calendarArea=v.area;
      state.day=v.date;state.calendar='Mese';dest='agenda';
    } else if (type==='idea') {
      let topic;
      await commit(current=>{
        topic=topicsFor(v.area,current).find(name=>searchKey(name)===searchKey(v.topic))??v.topic;
        M.add(current,'ideas',{...editableValues(v),id:id||M.makeId(),topic,taskId:find('ideas',id,current)?.taskId??''});
      });
      state.ideaArea=v.area;state.topic=topic;state.project='';state.ideaQuery='';dest='idee';
    } else if (type==='topic') {
      const area=state.ideaArea;
      await commit(current=>{
        if (topicsFor(area,current).some(name=>name!==id&&searchKey(name)===searchKey(v.title))) throw new Error('Esiste già una cartella con questo nome.');
        const existing=current.topics.find(row=>row.area===area&&row.title===id);
        const original=existing?.original??(defaultTopics[area].includes(id)?id:'');
        M.add(current,'topics',{id:existing?.id??M.makeId(),title:v.title,area,original,color:v.color});
        for (const idea of current.ideas) if (idea.area===area&&idea.topic===id) idea.topic=v.title;
      });
      state.topic=v.title;state.project='';state.ideaQuery='';dest='idee';
    } else if (type==='category-color') {
      await commit(current=>{
        const row=findMovement(id,current);
        if (!row?.category) throw new Error('Categoria non disponibile.');
        saveCategory(current,row.area,row.direction,row.category,v.color);
      });
    } else if (type==='movement') {
      await commit(current=>{
        const prior=id?findMovement(id,current):{};
        if (!prior||prior.external||prior.allocations) throw new Error('Voce non modificabile.');
        if (v.date<M.start&&v.date!==prior.date) throw new Error('Il registro parte dal 1° gennaio 2027.');
        const cents=M.cents(v.amount), paid=M.amountsPaid(current).get(id)??0;
        if (paid&&(prior.direction!==v.direction||v.status!=='planned'||cents<paid)) throw new Error('La voce ha già pagamenti collegati. Controlla tipo, stato e importo.');
        const {virtual,remaining,...original}=prior;
        const sellerId=prior.cents===cents&&v.direction==='in'&&v.status==='actual'?prior.sellerId??'':'';
        M.add(current,'movements',{...original,...editableValues(v),id:id||M.makeId(),direction:v.direction,status:v.status,date:v.date,cents,payer:v.payer,document:v.document,sellerId,remind});
      });
      if (state.moneyArea!=='Tutte') state.moneyArea=v.area;
      state.period=monthStart(v.date<M.start?M.start:v.date);state.money='Movimenti';dest='soldi';
    } else if (type==='settle') {
      if (v.date<M.start) throw new Error('Il registro parte dal 1° gennaio 2027.');
      await commit(current=>{const row=findMovement(id,current);if (!row||row.external) throw new Error('Voce non disponibile.');M.settle(current,row,M.cents(v.amount),v.date,v.close==='on');});
      state.period=monthStart(v.date<M.start?M.start:v.date);state.money='Movimenti';dest='soldi';
    } else if (type==='link') {
      await commit(current=>{
        const row=find('movements',id,current);
        const seller=M.openShares(current,state.sellers,id).find(r=>r.id===v.sellerId&&r.status==='actual'&&r.cents===row?.cents&&r.remaining===r.cents);
        if (!row||row.allocations||row.status!=='actual'||row.direction!=='in'||(v.sellerId&&!seller)) throw new Error('Controlla la corrispondenza con l’incasso di Sellers.');
        M.add(current,'movements',{...row,sellerId:v.sellerId});
      });
    } else if (type==='share') {
      if (!v.date&&remind!==null) throw new Error('Aggiungi una data prevista per impostare il promemoria.');
      await commit(current=>{
        const cents=M.cents(v.amount);
        const before=M.openShares(current).find(row=>row.id===id);
        if (before&&cents<before.received) throw new Error('L’importo della quota è inferiore a quanto già abbinato.');
        M.add(current,'shares',{...editableValues({...v,area:'Lavoro'}),id:id||M.makeId(),cents,payer:v.payer,client:v.client,date:v.date,reference:v.reference,document:v.document,documentState:v.documentState,remind});
      });
      reopen=sharesPanel;
    } else if (type==='transfer') {
      if (v.date<M.start) throw new Error('Il registro parte dal 1° gennaio 2027.');
      const links=Object.keys(v).filter(key=>key.startsWith('share-')).map(key=>({shareId:v[key],amount:v['allocation-'+key.slice(6)]})).filter(row=>row.shareId||row.amount);
      if (links.some(row=>!row.shareId||!M.cents(row.amount))) throw new Error('Seleziona la quota e indica l’importo abbinato.');
      await commit(current=>M.saveTransfer(current,{...editableValues({...v,area:'Lavoro'}),id:id||M.makeId(),cents:M.cents(v.amount),date:v.date,payer:v.payer,document:v.document},links.map(row=>({shareId:row.shareId,cents:M.cents(row.amount)})),state.sellers));
      state.period=monthStart(v.date);state.money='Movimenti';state.moneyArea='Lavoro';dest='soldi';
    } else if (type==='plan') {
      const interval=Number(v.interval);
      const custom=interval===0?parseCustom(v.custom):[];
      const first=interval===0?custom[0].date:v.first;
      if (first<M.start) throw new Error('La prima scadenza può partire dal 1° gennaio 2027.');
      await commit(current=>M.add(current,'plans',{...editableValues(v),id:M.makeId(),direction:v.direction,payer:v.payer,first,end:interval===0?custom.at(-1).date:v.end,interval,cents:interval===0?custom[0].cents:M.cents(v.amount),count:interval===0?0:Number(v.count||0),custom,remind}));
      if (state.moneyArea!=='Tutte') state.moneyArea=v.area;
      state.money='Ricorrenze';dest='soldi';
    } else if (type==='end-plan') {
      await commit(current=>{
        const plan=find('plans',id,current);
        if (!plan||!M.validDay(v.end)||v.end<plan.first) throw new Error('Inserisci una data pari o successiva alla prima rata.');
        const end=plan.end&&plan.end<v.end?plan.end:v.end;
        M.add(current,'plans',{...plan,end,custom:plan.custom.filter(item=>item.date<=end)});
      });
      state.money='Ricorrenze';dest='soldi';
    } else if (type==='goal') {
      await commit(current=>{
        const prior=find('goals',id,current);
        const steps=v.metric==='steps'?(v.steps??'').split('\n').map(title=>title.trim()).filter(Boolean).map(title=>({title,done:prior?.steps?.find(s=>s.title===title)?.done??false})):[];
        const cents=M.cents(v.target);
        if (v.end<v.start) throw new Error('Scegli una scadenza pari o successiva all’inizio.');
        if (v.metric!=='steps'&&!cents) throw new Error('Indica un traguardo in euro maggiore di zero.');
        if (v.metric!=='steps'&&v.start<M.start&&v.start!==prior?.start) throw new Error('Per un obiettivo economico scegli un periodo dal 1° gennaio 2027.');
        M.add(current,'goals',{...editableValues(v),id:id||M.makeId(),metric:v.metric,start:v.start,end:v.end,cents,steps,color:v.color,completed:Boolean(prior?.completed&&v.metric==='steps'&&!steps.length)});
      });
      state.goalKind='Tutti';state.goalHorizon='Qualsiasi durata';dest='obiettivi';
    } else if (type==='period') {
      const month=id==='reportPeriod'&&state.analysisMode==='Anno'?'01':v.month;
      const period=`${v.year}-${month}-01`;
      if (!['period','reportPeriod'].includes(id)||!M.validDay(period)||period<M.start) throw new Error('Scegli un mese a partire da gennaio 2027.');
      state[id]=id==='reportPeriod'?M.analysisStart(state.analysisMode,period):period;
      if (id==='reportPeriod') clearAnalysisDrill();
      sheet.close();render();return;
    } else if (type==='analysis-range') {
      if (!M.validDay(v.from)||!M.validDay(v.last)||v.from<M.start||v.last<v.from) throw new Error('Scegli due date in ordine, a partire dal 1° gennaio 2027.');
      state.customRange={from:v.from,last:v.last};
      state.analysisMode='Personalizzato';
      clearAnalysisDrill();
      sheet.close();render();return;
    } else if (type==='note') {
      await commit(current=>M.add(current,'notes',{id,text:v.note}));
      if (state.money==='Analisi') reopen=coveragePanel;
    } else if (type==='delete') {
      const [kind,rowId]=JSON.parse(id);
      if (!M.collections.includes(kind)) return;
      await commit(current=>{
        const row=find(kind,rowId,current);
        if (!row) throw new Error('Voce non trovata.');
        if (kind==='movements'&&current.movements.some(item=>item.parentId===rowId)) throw new Error('La voce ha pagamenti collegati.');
        if (kind==='shares'&&M.openShares(current).some(item=>item.id===rowId&&item.received)) throw new Error('Rimuovi prima gli abbinamenti dai versamenti collegati.');
        current[kind]=current[kind].filter(item=>item.id!==rowId);
        if (kind==='movements'&&row.parentId) {
          const parent=find('movements',row.parentId,current);
          if (parent) M.add(current,'movements',{...parent,closed:false});
        }
      });
      after='Voce eliminata';
    } else return;
    if (sheet.open&&!reopen) sheet.close();
    if (dest===state.page) render(); else navigate(dest);
    if (reopen) reopen();
    notify(after??'Salvato');
  }
  async function commit(change) {
    if (state.busy) throw new Error('Attendi il salvataggio in corso.');
    state.busy=true;
    try {receiveData(await store.save(change,data));} finally {state.busy=false;}
  }
  function receiveData(next) {
    const saved=profile(next);
    if (!state.ready||profile().moneyArea!==saved.moneyArea) state.moneyArea=saved.moneyArea;
    data=next;
  }
  function saveCategory(records,area,direction,title,color) {
    const existing=categorySetting(area,direction,title,records);
    M.add(records,'categoryColors',{id:existing?.id??M.makeId(),title,area,direction,color});
  }
  async function refreshSellers() {
    if (!state.ready||!store.hasSellers||!navigator.onLine||loadingSellers) return;
    loadingSellers=store.sellers();
    try {state.sellers=await loadingSellers;state.sellerError='';state.sellerTime=new Intl.DateTimeFormat('it-IT',{timeZone:'Europe/Rome',hour:'2-digit',minute:'2-digit'}).format(new Date());}
    catch {state.sellerError='Aggiornamento non riuscito. Ultimi dati disponibili.';}
    finally {loadingSellers=null;if (!sheet.open&&(state.page==='soldi'||state.page==='oggi'||state.page==='obiettivi')) render();}
  }
  async function load() {
    if (state.busy) return;
    if (store.cloud&&!store.hasSession()) {state.ready=false;state.error='';render();return;}
    try {receiveData(await store.load());state.ready=true;state.error='';render();refreshSellers();}
    catch(error) {if (state.ready) notify(error.message);else {state.error=error.message;render();}}
  }
  async function download(name,text,type) {
    const file=new File([text],name,{type});
    if (navigator.canShare?.({files:[file]})) {
      try {await navigator.share({files:[file],title:name});return;}
      catch (error) {if (error.name==='AbortError') return;}
    }
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([text],{type}));link.download=name;
    link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  function setAction(action,value) {
    const setters={'home-area':'homeArea','task-area':'taskArea','task-view':'taskView','idea-area':'ideaArea','calendar-mode':'calendar','calendar-day':'day','money-mode':'money','money-area':'moneyArea','analysis-flow':'analysisFlow'};
    if (!Object.hasOwn(setters,action)) return false;
    if (action==='money-mode'&&state.money!==value) {
      if (value==='Movimenti'&&drill.month) state.period=drill.month;
      clearAnalysisDrill();
    }
    if (action==='analysis-flow'&&['out','in'].includes(drill.focus)) drill.focus=value==='Entrate'?'in':'out';
    state[setters[action]]=value;
    if (action==='idea-area') {state.topic='';state.project='';state.ideaQuery='';}
    render();
    return true;
  }
  function clearAnalysisDrill() {
    Object.assign(drill,{month:'',compareMonth:'',focus:'',group:null});
  }
  function analysisScrollKey() {
    return JSON.stringify([state.analysisMode,state.reportPeriod,state.customRange,drill.month,drill.compareMonth,drill.focus,drill.group]);
  }
  function navigateAnalysis(change,restore=false) {
    analysisScroll.set(analysisScrollKey(),window.scrollY);
    change();
    render();
    window.scrollTo(0,restore?(analysisScroll.get(analysisScrollKey())??0):0);
    (view.querySelector('.analysis-drill-heading h1')??view).focus({preventScroll:true});
  }
  function openAnalysisMonth(value,keepGroup=false) {
    const root=reportRange();
    if (!M.validDay(value)||value<monthStart(root.from)||value>=root.end) return;
    navigateAnalysis(()=>{
      drill.month=monthStart(value);
      if (drill.compareMonth===drill.month) drill.compareMonth='';
      if (!keepGroup) {drill.focus='';drill.group=null;}
    });
  }
  function showSelectedColor(input) {
    const field=input.closest('[data-color-field]');
    if (!field) return;
    field.style.setProperty('--tint',input.value);
    for (const swatch of field.querySelectorAll('.swatch')) swatch.setAttribute('aria-pressed',String(swatch.dataset.value===input.value));
  }
  function choosePeriod(kind) {
    const mode=kind==='reportPeriod'?state.analysisMode:'Mese';
    if (mode==='Personalizzato') return customPicker();
    const [year,month]=state[kind].split('-');
    const yearInput=input('Anno','year',year,'type="number" min="2027" max="2199" required inputmode="numeric"');
    const monthName=new Intl.DateTimeFormat('it-IT',{timeZone:'UTC',month:'long'});
    const months=Array.from({length:12},(_,i)=>M.month(M.start,i)).map(day=>[day.slice(5,7),cap(monthName.format(M.toDate(day)))]);
    const quarter=[['01','Gennaio – marzo'],['04','Aprile – giugno'],['07','Luglio – settembre'],['10','Ottobre – dicembre']];
    const semester=[['01','Gennaio – giugno'],['07','Luglio – dicembre']];
    const choices=mode==='Trimestre'?quarter:mode==='Semestre'?semester:months;
    const fields=mode==='Anno'?yearInput:selectField(mode,'month',choices,month)+yearInput;
    open('Scegli '+mode.toLocaleLowerCase('it'),form('period',kind,fields,'Mostra periodo'));
  }
  function customPicker() {
    const range=reportRange(), d=requiredDate+' min="'+M.start+'" max="2199-12-31"';
    open('Periodo personalizzato',form('analysis-range','',input('Dal','from',state.customRange?.from??range.from,d)+
      input('Al','last',state.customRange?.last??M.days(range.end,-1),d),'Mostra periodo'));
  }
  function switchAnalysisMode(mode) {
    if (!Object.hasOwn(M.analysisModes,mode)) return;
    if (mode==='Personalizzato') return customPicker();
    const {from,end}=reportRange(), today=M.today();
    const anchor=M.inRange(today,from,end)?today:from;
    state.analysisMode=mode;
    state.reportPeriod=M.analysisStart(mode,anchor);
    clearAnalysisDrill();
    render();
  }
  async function clicked(e) {
    const target=e.target.closest('button[data-action]');
    if (!target) return;
    const {action,value}=target.dataset;
    if (setAction(action,value)) return;
    if (action==='navigate') {
      if (value==='soldi'&&state.page==='soldi'&&state.money==='Analisi'&&(drill.month||drill.focus||drill.group)) navigateAnalysis(clearAnalysisDrill,true);
      else navigate(value,{restore:target.classList.contains('nav-button')});
    }
    if (action==='home-money') {state.money='Analisi';state.moneyArea=state.homeArea;clearAnalysisDrill();navigate('soldi');}
    if (action==='home-activities') {Object.assign(state,{taskArea:state.homeArea,taskView:'Aperte',taskQuery:'',taskWhen:value});navigate('attivita');}
    if (action==='home-schedule') {Object.assign(state,{day:M.today(),calendar:'Mese',calendarArea:state.homeArea,calendarKind:'Tutti'});navigate('agenda');}
    if (action==='clear-search') {state[value]='';render();}
    if (action==='open-profile'&&state.page!=='profilo') {state.profileReturn=state.page;navigate('profilo');}
    if (action==='close-profile') navigate(state.profileReturn,{restore:true});
    if (action==='theme') {try {window.quadernoTheme.set(value);render();} catch(error) {notify(error.message);}}
    if (action==='edit-profile') editProfile();
    if (action==='backup-settings') backupSettings();
    if (action==='connection-settings') connectionSettings();
    if (action==='connection-refresh') {await refreshSellers(); if(sheet.open) connectionSettings();}
    if (action==='finance-categories') categoriesPanel();
    if (action==='finance-category-form') financeCategoryForm(value?JSON.parse(value):null);
    if (action==='finance-pending') pendingPanel();
    if (action==='analyse-month') {state.analysisMode='Mese';state.reportPeriod=state.period;state.money='Analisi';navigateAnalysis(clearAnalysisDrill);}
    if (action==='analysis-mode') switchAnalysisMode(value);
    if (action==='analysis-coverage') coveragePanel();
    if (action==='analysis-root') navigateAnalysis(clearAnalysisDrill,true);
    if (action==='analysis-back') navigateAnalysis(()=>{drill.group=null;drill.focus='';},true);
    if (action==='analysis-month'||action==='analysis-group-month') openAnalysisMonth(value,action==='analysis-group-month');
    if (action==='analysis-focus') navigateAnalysis(()=>{
      drill.focus=value;
      drill.group=null;
      if (value!=='net') state.analysisFlow=value==='in'?'Entrate':'Uscite';
    });
    if (action==='finance-plans') {state.money='Ricorrenze';navigate('soldi');}
    if (action==='finance-goals') {state.goalKind='Economico';state.goalHorizon='Qualsiasi durata';navigate('obiettivi');}
    if (action==='quick') quick(target);
    if (action.startsWith('quick-')) quickAction(action,value);
    if (action==='close') sheet.close();
    if (action==='new') {
      if (value==='income'||value==='expense') movementForm({},value==='income'?'in':'out');
      else if (value==='plan') formPlan();
      else formRecord(value,{},state.page==='agenda'?{workDate:state.day,area:state.calendarArea==='Tutte'?profile().area:state.calendarArea}:state.page==='attivita'&&state.taskArea!=='Tutte'?{area:state.taskArea}:{});
    }
    if (action==='edit-task') {const row=find('tasks',value);if (row) formRecord('task',row);}
    if (action==='edit-event') {const row=find('events',value);if (row) formRecord('event',row);}
    if (action==='edit-idea') {const row=find('ideas',value);if (row) formRecord('idea',row);}
    if (action==='edit-goal') {const row=find('goals',value);if (row) formRecord('goal',row);}
    if (action==='toggle-task') {
      await commit(current=>{const task=find('tasks',value,current);if(task)M.add(current,'tasks',{...task,done:!task.done});});
      render();document.querySelector(`[data-action="toggle-task"][data-value="${CSS.escape(value)}"]`)?.focus({preventScroll:true});
    }
    if (action==='calendar-shift') {state.day=state.calendar==='Settimana'?M.days(state.day,Number(value)*7):M.month(state.day,Number(value));render();}
    if (action==='calendar-today') {state.day=M.today();if (state.calendar==='Prossimi 30 giorni') state.calendar='Mese';render();view.querySelector('[data-action="calendar-today"]').focus({preventScroll:true});}
    if (action==='calendar-filters') open('Filtri agenda',form('calendar-filters','',selectField('Area','calendarScope',areas,state.calendarArea)+selectField('Tipo','calendarType',calendarKinds,state.calendarKind),'Applica filtri'));
    if (action==='upcoming') {state.calendar='Prossimi 30 giorni';state.calendarArea=state.homeArea;state.calendarKind='Tutti';navigate('agenda');}
    if (action==='topic') {state.topic=value;state.project='';state.ideaQuery='';render();window.scrollTo(0,0);(view.querySelector('.folder-banner h2')??view.querySelector('.folder-open'))?.focus({preventScroll:true});}
    if (action==='topic-form') topicForm(value);
    if (action==='set-color') {
      const input=target.form.elements.color;
      input.value=value;
      showSelectedColor(input);
    }
    if (action==='idea-detail') ideaDetail(find('ideas',value));
    if (action==='promote') {
      await commit(current=>{
        const idea=find('ideas',value,current);if (!idea||find('tasks',idea.taskId,current)) throw new Error('L’idea ha già un’attività collegata.');
        const taskId=M.makeId();
        M.add(current,'tasks',{...editableValues(idea),id:taskId,category:idea.topic,workDate:'',due:'',done:false});
        M.add(current,'ideas',{...idea,taskId});
      });
      render();ideaDetail(find('ideas',value));notify('Attività collegata');
    }
    if (action==='money-shift') {
      const step=Number(value), kind=state.money==='Analisi'?'reportPeriod':'period';
      const next=M.month(state[kind],step);
      if (next>=M.start&&next<'2200-01-01') state[kind]=next;
      render();
    }
    if (action==='choose-period') choosePeriod(value);
    if (action==='shares') sharesPanel();
    if (action==='share-form') shareForm(value?find('shares',value):{});
    if (action==='share-detail') shareDetail(value);
    if (action==='transfer-edit') transferForm(value?find('movements',value):{});
    if (action==='transfer-for') {
      const quota=M.openShares(data,state.sellers).find(row=>row.id===value);
      if (quota?.remaining) transferForm({payer:quota.payer,cents:quota.remaining},{shareId:value,cents:quota.remaining,title:quota.title});
    }
    if (action==='add-allocation') {
      const container=target.form.querySelector('[data-allocations]');
      if (container.children.length>=50) return;
      const index=Number(container.dataset.next);
      container.insertAdjacentHTML('beforeend',allocationRow(index,{id:target.form.dataset.id}));
      container.dataset.next=String(index+1);
      container.lastElementChild.querySelector('select').focus();
    }
    if (action==='remove-allocation') {const parent=target.closest('fieldset');const form=target.form;parent.remove();form.querySelector('[data-action="add-allocation"]').focus();}
    if (action==='movement-detail') movementDetail(findMovement(value));
    if (action==='category-color') categoryForm(findMovement(value));
    if (action==='edit-movement') {const row=findMovement(value);if (row&&!row.external) movementForm(row);}
    if (action==='settle') {const row=findMovement(value);if (row&&!row.external) settlementForm(row);}
    if (action==='skip'||action==='unskip') {
      await commit(current=>{
        const row=findMovement(value,current);
        if (!row||!row.planId||row.external) return;
        const {virtual,remaining,...original}=row;
        M.add(current,'movements',{...original,status:action==='skip'?'skipped':'planned'});
      });
      render();movementDetail(findMovement(value));
    }
    if (action==='plan-detail') planDetail(find('plans',value));
    if (action==='end-plan') {
      const plan=find('plans',value);
      if (plan) open('Ultima data del piano',form('end-plan',value,input('Termina dopo il','end',plan.end||M.today(),requiredDate)));
    }
    if (action==='note') open('Nota del mese',form('note',value,textArea('Nota','note',find('notes',value)?.text??'',3000)));
    if (action==='coverage') {
      await commit(current=>{if(find('months',value,current))current.months=current.months.filter(row=>row.id!==value);else M.add(current,'months',{id:value});});
      render();
      if (sheet.open) coveragePanel();
    }
    if (action==='report-group') navigateAnalysis(()=>{drill.group=JSON.parse(value);});
    if (action==='goal-detail') {
      if (wide.matches) {state.selGoal=value;navigate('obiettivi');}
      else goalDetail(find('goals',value));
    }
    if (action==='pick-day') {state.day=value;if (state.calendar==='Prossimi 30 giorni') state.calendar='Mese';navigate('agenda');}
    if (action==='select-item') {state.selItem=state.selItem===value?'':value;render();}
    if (action==='pick-month') {
      state.period=value;
      state.reportPeriod=M.analysisStart(state.analysisMode,value);
      drill.month='';drill.compareMonth='';drill.focus='';drill.group=null;
      render();
    }
    if (action==='goal-preset') {
      const start=target.form.elements.start, end=target.form.elements.end;
      if (!M.validDay(start.value)) {start.reportValidity();start.focus();return;}
      end.value=value==='30'?M.days(start.value,29):M.days(M.month(start.value,Number(value)),-1);
    }
    if (action==='goal-complete') {
      await commit(current=>{
        const goal=find('goals',value,current);
        if (goal?.metric==='steps'&&!goal.steps.length) M.add(current,'goals',{...goal,completed:!goal.completed});
      });
      render();if (!(wide.matches&&state.page==='obiettivi')) goalDetail(find('goals',value));
    }
    if (action==='goal-step') {
      const [id,index]=JSON.parse(value);
      await commit(current=>{const g=find('goals',id,current);if(g?.steps?.[index])g.steps[index].done=!g.steps[index].done;});
      render();if (!(wide.matches&&state.page==='obiettivi')) goalDetail(find('goals',id));
    }
    if (action==='delete-request') {
      const [kind,id]=JSON.parse(value);
      const row=find(kind,id);
      if (row) open('Elimina voce',`<p class="description">${enc(row.title)}</p>`+form('delete',value,'','Elimina'));
    }
    if (action==='update-app') {
      notify('Aggiornamento in corso');
      try {
        if ('serviceWorker' in navigator) for (const worker of await navigator.serviceWorker.getRegistrations()) await worker.unregister();
        if ('caches' in window) for (const name of await caches.keys()) if (name.startsWith('quaderno-')) await caches.delete(name);
      } catch (error) {notify('Aggiornamento non riuscito: '+error.message);return;}
      location.reload();
    }
    if (action==='reload') {if(sheet.open)sheet.close();await load();notify(state.ready?'Dati aggiornati':'Verifica la connessione');}
    if (action==='logout') {await store.logout().catch(()=>{});data=M.blank();state.ready=false;state.sellers=[];sheet.close();render();}
    if (action==='sellers-refresh') await refreshSellers();
    if (action==='export-csv') {
      const cell=value=>{const text=String(value??'');const safe=/^[=+\-@\t\r]/.test(text)?"'"+text:text;return '"'+safe.replaceAll('"','""')+'"';};
      const rows=[['Data','Titolo','Categoria','Area','Tipo','Stato','Importo']];
      for (const m of [...data.movements].sort((a,b)=>a.date.localeCompare(b.date))) rows.push([m.date,m.title,m.category,m.area,m.direction==='in'?'Entrata':'Uscita',{actual:'Effettuato',planned:'Previsto',skipped:'Saltato'}[m.status],(m.cents/100).toFixed(2).replace('.',',')]);
      download('Quaderno-movimenti-'+M.today()+'.csv','\ufeff'+rows.map(r=>r.map(cell).join(';')).join('\r\n'),'text/csv');
      return;
    }
    if (action==='export') download('Quaderno-backup-'+M.today()+'.json',JSON.stringify({version:1,data},null,2),'application/json');
    if (action==='csv') {
      const end=M.month(state.period,1);
      const rows=M.summary(data,state.period,end,state.moneyArea,sellers()).rows.sort(dayOrder);
      download('Quaderno-'+state.period.slice(0,7)+'.csv',M.csv(rows),'text/csv;charset=utf-8');
    }
  }
  document.addEventListener('click',e=>clicked(e).catch(error=>notify(error.message)));
  document.addEventListener('submit',finishForm);
  document.addEventListener('input',event=>{if(event.target.type==='color')showSelectedColor(event.target);});
  wide.addEventListener('change',()=>{if (state.ready) render();});
  document.addEventListener('change',async event=>{
    const target=event.target;
    if (target.name==='analysis-month'||target.name==='analysis-group-month') openAnalysisMonth(target.value,target.name==='analysis-group-month');
    if (target.name==='analysis-compare-month'&&(!target.value||M.validDay(target.value)&&target.value>=M.start&&target.value<=M.today())) {
      drill.compareMonth=target.value;
      render();
      view.querySelector('[name="analysis-compare-month"]')?.focus({preventScroll:true});
    }
    if (target.name==='analysis-area'&&areas.includes(target.value)) {state.moneyArea=target.value;render();}
    if (target.name==='income-group'&&incomeChoices.some(([id])=>id===target.value)) {state.incomeGroup=target.value;render();}
    const categoryList=target.form?.querySelector('#finance-categories');
    if (categoryList&&['area','direction'].includes(target.name)) {
      const {area,direction}=target.form.elements;
      categoryList.innerHTML=categoryOptions(area.value,direction.value);
    }
    if (target.name==='idea-project') {state.project=target.value;render();}
    if (target.name==='task-area'||target.name==='task-when') {
      state[target.name==='task-area'?'taskArea':'taskWhen']=target.value;
      render();
      view.querySelector(`[name="${target.name}"]`)?.focus({preventScroll:true});
    }
    if (target.name==='area'&&target.form?.dataset.form==='idea') {
      const topics=topicsFor(target.value);
      const field=target.form.elements.topic;
      if (!topics.includes(field.value)) field.value='';
      target.form.querySelector('datalist').innerHTML=topics.map(topic=>`<option value="${enc(topic)}"></option>`).join('');
    }
    if (target.name==='goal-kind') {state.goalKind=target.value;render();}
    if (target.name==='goal-horizon') {state.goalHorizon=target.value;render();}
    if (target.name==='metric'&&target.form?.dataset.form==='goal') {
      const financial=target.value!=='steps';
      if (financial&&!target.form.dataset.id&&target.form.elements.start.value<M.start) {
        target.form.elements.start.value=M.start;
        target.form.elements.end.value=M.days(M.month(M.start,3),-1);
      }
      target.form.querySelector('[data-goal-fields="money"]').hidden=!financial;
      target.form.elements.target.disabled=!financial;
      target.form.querySelector('[data-goal-fields="steps"]').hidden=financial;
    }
    if (target.name==='interval'&&target.form?.dataset.form==='plan') {
      const custom=target.value==='0';
      for (const [selector,enabled] of [['.plan-regular',!custom],['.plan-custom',custom]]) {
        const container=target.form.querySelector(selector);container.hidden=!enabled;
        for (const input of container.querySelectorAll('input,textarea')) input.disabled=!enabled;
      }
    }
    if (target.id==='backup'&&target.files?.[0]) {
      try {
        const file=target.files[0];
        if (file.size>4000000) throw new Error('Backup troppo grande.');
        const backup=JSON.parse(await file.text());
        if (backup.version!==1||!backup.data) throw new Error('Formato del backup non riconosciuto.');
        const imported=M.readState(backup.data);
        await commit(current=>{for(const kind of M.collections){const ids=new Set(current[kind].map(row=>row.id));current[kind].push(...imported[kind].filter(row=>!ids.has(row.id)));}});
        if (sheet.open) sheet.close();
        render();notify('Backup unito ai dati presenti');
      } catch(error) {notify(error.message);}
    }
  });
  document.querySelector('.add-button').innerHTML=icon('plus');
  window.quadernoGestures.install({view,rail,sheet,adjacent:adjacentSection,navigate:page=>{if(page!==state.page)navigate(page,{restore:true});},preview:previewTab,canNavigate:()=>state.ready,edgeBack:()=>state.page==='profilo',mobile,reduced});
  sideNav.addEventListener('keydown',e=>{
    if (!['ArrowUp','ArrowDown'].includes(e.key) || !e.target.classList.contains('nav-button')) return;
    e.preventDefault();
    const index=desktopPages.indexOf(e.target.dataset.value);
    const next=desktopPages[index+(e.key==='ArrowUp'?-1:1)];
    if (!next) return;
    navigate(next,{restore:true});
    sideNav.querySelector('[aria-current="page"]')?.focus({preventScroll:true});
  });
  rail.addEventListener('keydown',e=>{
    if (!['ArrowLeft','ArrowRight'].includes(e.key) || !e.target.matches('button')) return;
    e.preventDefault();
    const items=[...rail.querySelectorAll('button')];
    const index=items.indexOf(e.target);
    items[index+(e.key==='ArrowLeft'?-1:1)]?.focus({preventScroll:true});
  });
  sheet.addEventListener('input',e=>{if (e.target.classList.contains('quick-field')) quickView();});
  sheet.addEventListener('keydown',e=>{
    if (e.key!=='Enter') return;
    if (e.target.classList.contains('quick-field')) {e.preventDefault();const go=qk.card.querySelector('[data-action="quick-go"]');if (go&&!go.disabled) go.click();}
    else if (e.target.classList.contains('quick-new')) {e.preventDefault();qk.card.querySelector('[data-action="quick-choose-new"]').click();}
  });
  if (window.visualViewport) {
    const keyboard=()=>document.documentElement.style.setProperty('--kb',Math.max(0,innerHeight-visualViewport.height-visualViewport.offsetTop)+'px');
    visualViewport.addEventListener('resize',keyboard);visualViewport.addEventListener('scroll',keyboard);
  }
  sheet.addEventListener('click',e=>{if(e.target===sheet){const bounds=sheet.getBoundingClientRect();if(e.clientX<bounds.left||e.clientX>bounds.right||e.clientY<bounds.top||e.clientY>bounds.bottom)sheet.close();}});
  window.addEventListener('storage',e=>{if(!store.cloud&&e.key===store.key&&state.ready)load();});
  window.addEventListener('online',refreshSellers);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(state.ready&&!sheet.open)render();refreshSellers();}});
  if (store.hasSellers) setInterval(()=>{if(!document.hidden&&(state.page==='soldi'||state.page==='oggi'||state.page==='obiettivi')) refreshSellers();},60000);
  if ('serviceWorker' in navigator&&location.protocol!=='file:') navigator.serviceWorker.register('./sw.js').then(worker=>{worker.update().catch(()=>{});document.addEventListener('visibilitychange',()=>{if (!document.hidden) worker.update().catch(()=>{});});}).catch(()=>{});
  render();load();
})();
