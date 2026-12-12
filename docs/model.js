'use strict';
(() => {
  const start = '2027-01-01';
  const areas = ['Lavoro','Personale'];
  const collections = ['tasks','events','ideas','topics','movements','plans','shares','goals','notes','months','categoryColors','profiles'];
  const validColor = value => typeof value==='string' && /^#[0-9a-f]{6}$/i.test(value);
  const documentStates=['Da verificare','Da emettere','Documento disponibile','Non applicabile'];
  const maxAmount = 100000000000;
  const blank = () => Object.fromEntries(collections.map(name => [name,[]]));
  const storedDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Rome',year:'numeric',month:'2-digit',day:'2-digit'});
  const today = () => storedDate.format(new Date());
  const toDate = value => new Date(value+'T12:00:00Z');
  const iso = date => date.toISOString().slice(0,10);
  const validDay = value => typeof value === 'string' && /^(19|20|21)\d\d-\d\d-\d\d$/.test(value) && Number.isFinite(+toDate(value)) && iso(toDate(value))===value;
  const days = (value,count) => {const date=toDate(value); date.setUTCDate(date.getUTCDate()+count); return iso(date);};
  function month(value,count) {
    const date=toDate(value), anchor=date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth()+count);
    const end=new Date(date);
    end.setUTCMonth(end.getUTCMonth()+1,0);
    date.setUTCDate(Math.min(anchor,end.getUTCDate()));
    return iso(date);
  }
  const week = value => days(value,-((toDate(value).getUTCDay()+6)%7));
  const euroFmt = new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR',minimumFractionDigits:0,maximumFractionDigits:2,useGrouping:'always'});
  const money = cents => euroFmt.format(cents/100);
  function cents(input) {
    const number=String(input ?? '').trim().replace(',','.');
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(number)) return 0;
    const [whole,fraction='']=number.split('.');
    return Number(whole)*100+Number(fraction.padEnd(2,'0'));
  }
  const field = (value,limit=250) => typeof value==='string' && value.length<=limit;
  const optionalDay = value => value === '' || validDay(value);
  const inRange = (value,from,to) => value && value>=from && value<to;
  const isCents = value => Number.isSafeInteger(value) && value>0 && value<maxAmount;
  function readState(value) {
    if (!value || typeof value!=='object' || Array.isArray(value)) throw new Error('Dati del quaderno non validi.');
    const result=blank();
    for (const kind of collections) {
      const rows=value[kind] ?? [];
      if (!Array.isArray(rows) || rows.length>10000) throw new Error('Archivio non valido.');
      const ids=new Set();
      result[kind]=rows.map(row => {
        if (!row || typeof row!=='object' || !field(row.id,150) || !row.id || ids.has(row.id)) throw new Error('Identificativi dei dati non validi.');
        ids.add(row.id);
        if (kind==='notes' || kind==='months') {
          if (!validDay(row.id) || !row.id.endsWith('-01') || (kind==='notes' && !field(row.text,3000))) throw new Error('Periodo del report non valido.');
          return row;
        }
        if (kind==='profiles') {
          if (row.id!=='personal'||!field(row.name,64)||!areas.includes(row.area)||!['Tutte',...areas].includes(row.moneyArea)||!validColor(row.color)||
            !(row.remind===null||(Number.isInteger(row.remind)&&row.remind>=0&&row.remind<=30))) throw new Error('Preferenze del profilo non valide.');
          return row;
        }
        if (!field(row.title,140) || !row.title.trim() || !areas.includes(row.area)) throw new Error('Titolo o area non validi.');
        if (row.color!==undefined && !validColor(row.color)) throw new Error('Colore non valido.');
        if (kind==='categoryColors' && (!validColor(row.color) || !['in','out'].includes(row.direction))) throw new Error('Colore categoria non valido.');
        if (row.remind!==undefined && row.remind!==null && (!Number.isInteger(row.remind) || row.remind<0 || row.remind>30)) throw new Error('Promemoria non valido.');
        if (kind==='tasks' && (!optionalDay(row.workDate) || !optionalDay(row.due) || typeof row.done!=='boolean')) throw new Error('Attività non valida.');
        if (kind==='events' && !validDay(row.date)) throw new Error('Evento non valido.');
        if (kind==='ideas' && (!field(row.topic,80) || !row.topic.trim())) throw new Error('Argomento non valido.');
        if (kind==='topics' && (!field(row.title,80) || !field(row.original??'',80))) throw new Error('Cartella non valida.');
        if (kind==='shares' && (!isCents(row.cents) || !optionalDay(row.date) || !documentStates.includes(row.documentState))) throw new Error('Quota non valida.');
        if (kind==='movements' && (!isCents(row.cents) || !validDay(row.date) || !['in','out'].includes(row.direction) || !['actual','planned','skipped'].includes(row.status))) throw new Error('Movimento non valido.');
        if (kind==='movements' && row.allocations!==undefined) validateAllocation(row);
        if (kind==='plans' && (!isCents(row.cents) || !['in','out'].includes(row.direction) || !validDay(row.first) || !optionalDay(row.end) || (row.end && row.end<row.first) || ![0,1,3,12].includes(row.interval) || !Number.isInteger(row.count) || row.count<0 || row.count>1200 || (row.interval===0 && (!Array.isArray(row.custom) || !row.custom.length || row.custom.length>1200 || row.custom.some((item,index)=>!validDay(item.date) || !isCents(item.cents) || (index>0 && item.date<=row.custom[index-1].date)))))) throw new Error('Ricorrenza non valida.');
        if (kind==='goals' && (!validDay(row.start) || !validDay(row.end) || row.end<row.start || !['in','net','steps'].includes(row.metric) || (row.metric==='steps' ? !Array.isArray(row.steps) || row.steps.length>100 || row.steps.some(step=>!step || !field(step.title,140) || !step.title.trim() || typeof step.done!=='boolean') || (row.completed!==undefined && typeof row.completed!=='boolean') : !isCents(row.cents)))) throw new Error('Obiettivo non valido.');
        return row;
      });
    }
    return result;
  }
  const add = (data,kind,row) => {data[kind]=[...data[kind].filter(item=>item.id!==row.id),row];};
  function validateAllocation(row) {
    if (!Array.isArray(row.allocations) || row.allocations.length>50 || row.direction!=='in' || row.status!=='actual' || row.sellerId) throw new Error('Ripartizione non valida.');
    const ids=new Set();
    let total=0;
    for (const item of row.allocations) {
      if (!item || !field(item.shareId,150) || !item.shareId || ids.has(item.shareId) || !isCents(item.cents) || !field(item.project,140) || !field(item.title,140)) throw new Error('Dati della ripartizione non validi.');
      ids.add(item.shareId);
      total+=item.cents;
    }
    if (total>row.cents) throw new Error('La somma abbinata supera il versamento.');
    return row.cents-total;
  }
  function allocated(data,skipId='') {
    const amounts=new Map();
    const put=(id,value)=>amounts.set(id,(amounts.get(id)??0)+value);
    for (const row of data.movements) {
      if (row.id===skipId||row.status!=='actual'||row.direction!=='in') continue;
      if (row.sellerId) put(row.sellerId,row.cents);
      for (const item of row.allocations??[]) put(item.shareId,item.cents);
    }
    return amounts;
  }
  function openShares(data,external=[],skipId='') {
    const received=allocated(data,skipId);
    return [...(data.shares??[]),...external].map(row=>({...row,received:received.get(row.id)??0,remaining:Math.max(0,row.cents-(received.get(row.id)??0))}));
  }
  function saveTransfer(data,row,links,external=[]) {
    const options=new Map(openShares(data,external,row.id).map(item=>[item.id,item]));
    const previous=data.movements.find(item=>item.id===row.id);
    const shape=links.map(link=>{
      const share=options.get(link.shareId);
      const old=previous?.allocations?.find(item=>item.shareId===link.shareId);
      if (old && old.cents===link.cents) return old;
      if (!share || !isCents(link.cents) || link.cents>share.remaining) throw new Error('Controlla l’importo residuo delle quote abbinate.');
      return {shareId:share.id,cents:link.cents,project:share.project||share.client||share.title,title:share.title};
    });
    const movement={...row,area:'Lavoro',direction:'in',status:'actual',category:'Versamento collaboratore',allocations:shape};
    validateAllocation(movement);
    add(data,'movements',movement);
  }
  function breakdown(rows) {
    return rows.flatMap(row=>{
      if (!row.allocations) return [row];
      const remaining=validateAllocation(row);
      const result=row.allocations.map(item=>({...row,cents:item.cents,project:item.project,allocationTitle:item.title}));
      if (remaining) result.push({...row,cents:remaining,project:'Da abbinare'});
      return result;
    });
  }
  function planOccurrences(plan,to) {
    if (plan.interval===0) return plan.custom.filter(item=>item.date<to);
    const result=[];
    for (let index=0; index<(plan.count || 3600);index++) {
      const date=month(plan.first,index*plan.interval);
      if (date>=to || (plan.end && date>plan.end)) break;
      result.push({date,cents:plan.cents});
    }
    return result;
  }
  function occurrence(plan,item) {
    const {id,title,area,direction,category,project,payer,note,remind}=plan;
    const key=id+':'+item.date;
    return {id:key,title,area,direction,category,project,payer,note,remind,cents:item.cents,date:item.date,planId:id,occurrence:item.date,status:'planned',virtual:true};
  }
  function movements(data,to) {
    const invoices=new Set(data.movements.filter(m=>m.planId&&m.occurrence).map(m=>m.planId+':'+m.occurrence));
    const virtual=data.plans.flatMap(plan=>planOccurrences(plan,to).map(item=>occurrence(plan,item))).filter(row=>!invoices.has(row.id));
    return [...data.movements,...virtual];
  }
  function amountsPaid(data) {
    const totals=new Map();
    for (const row of data.movements) {
      if (row.parentId && row.status==='actual') totals.set(row.parentId,(totals.get(row.parentId)??0)+row.cents);
    }
    return totals;
  }
  function pending(data,to) {
    const paid=amountsPaid(data);
    return movements(data,to).filter(row=>row.status==='planned'&&!row.closed&&row.date<to)
      .map(row=>({...row,remaining:Math.max(0,row.cents-(paid.get(row.id)??0))})).filter(row=>row.remaining>0);
  }
  function settle(data,row,paid,date,close) {
    if (row.status!=='planned' || row.reconciled || !isCents(paid) || !validDay(date)) throw new Error('Controlla importo e data del pagamento.');
    const {virtual,remaining,...original}=row;
    const already=amountsPaid(data).get(row.id)??0;
    if (row.closed || already>=row.cents) throw new Error('Il movimento risulta già saldato.');
    if (paid+already>row.cents && !close) throw new Error('Conferma la chiusura per registrare un totale superiore al previsto.');
    add(data,'movements',{...original,closed:close || paid+already>=row.cents});
    const {planId,occurrence,closed,...payment}=original;
    add(data,'movements',{...payment,id:makeId(),parentId:row.id,status:'actual',cents:paid,date});
  }
  function summary(data,from,to,area='Tutte',sellers=[]) {
    const manual=data.movements.filter(row=>row.status==='actual');
    return [...manual,...sellers].filter(row=>row.status==='actual' && !row.reconciled && inRange(row.date,from,to) && row.date>=start && (area==='Tutte'||area===row.area)).reduce((total,row)=>{
      total[row.direction]+=row.cents;
      total.net=total.in-total.out;
      total.rows.push(row);
      return total;
    },{in:0,out:0,net:0,rows:[]});
  }
  function goalProgress(data,goal,sellers=[]) {
    if (goal.metric==='steps') {
      if (!goal.steps.length) return {current:goal.completed?1:0,target:1};
      return {current:goal.steps.filter(s=>s.done).length,target:goal.steps.length};
    }
    const values=summary(data,goal.start,days(goal.end,1),goal.area,sellers);
    return {current:values[goal.metric],target:goal.cents};
  }
  function goalHorizon(goal) {
    if (days(goal.end,1)>=month(goal.start,12)) return 'Lungo termine';
    if (goal.end>month(goal.start,3)) return 'Medio termine';
    return 'Breve termine';
  }
  const dayCount=(a,b)=>Math.round((toDate(b)-toDate(a))/86400000);
  const analysisModes={Mese:1,Trimestre:3,Semestre:6,Anno:12,Personalizzato:0};
  function analysisStart(mode,day) {
    const span=analysisModes[mode];
    return span?month(day.slice(0,7)+'-01',-((Number(day.slice(5,7))-1)%span)):day;
  }
  function analysisRange(mode,anchor,last,asOf=today()) {
    const span=analysisModes[mode];
    const from=analysisStart(mode,anchor), end=span?month(from,span):days(last,1);
    const cutoff=days(asOf,1), to=cutoff<from?from:cutoff<end?cutoff:end;
    const priorFrom=span?month(from,-span):days(from,-dayCount(from,end));
    const aligned=span?days(month(asOf,-span),1):days(priorFrom,dayCount(from,to));
    const priorTo=to===end?from:to===from?priorFrom:aligned>from?from:aligned;
    return {from,end,to,priorFrom,priorTo};
  }
  function analysisMonthComparison(range,baseline,asOf=today()) {
    const priorFrom=analysisStart('Mese',baseline), monthEnd=month(priorFrom,1);
    const matchingEnd=range.to===range.end?monthEnd:days(priorFrom,dayCount(range.from,range.to));
    const priorTo=[monthEnd,matchingEnd,days(asOf,1)].sort()[0];
    return {...range,priorFrom,priorTo:priorTo>priorFrom?priorTo:priorFrom};
  }
  function analysisBuckets(from,to) {
    if (to<=from) return [];
    const firstMonth=from.slice(0,7)+'-01', last=days(to,-1);
    const monthCount=(Number(last.slice(0,4))-Number(from.slice(0,4)))*12+Number(last.slice(5,7))-Number(from.slice(5,7))+1;
    const weeks=dayCount(from,to)<=35;
    const step=Math.ceil(monthCount/12), buckets=[];
    for (let cursor=from,index=1;cursor<to;index++) {
      const boundary=weeks?days(from,index*7):month(firstMonth,index*step);
      const end=boundary<to?boundary:to;
      buckets.push({from:cursor,to:end,kind:weeks?'week':step===1?'month':'months'});
      cursor=end;
    }
    return buckets;
  }
  function analysisMonths(from,end,rows) {
    const totals=new Map();
    for (const row of rows) {
      if (!inRange(row.date,from,end)) continue;
      const month=row.date.slice(0,7)+'-01';
      if (!totals.has(month)) totals.set(month,{in:0,out:0});
      totals.get(month)[row.direction]+=row.cents;
    }
    const months=[];
    for (let cursor=from.slice(0,7)+'-01';cursor<end;cursor=month(cursor,1)) {
      months.push({date:cursor,...(totals.get(cursor)??{in:0,out:0})});
    }
    return months;
  }
  function analysisGroups(current,previous,key,direction) {
    const groups=new Map();
    const label=name=>typeof name==='string'?name.trim():'';
    const add=(rows,side)=>{
      for (const row of breakdown(rows)) {
        if (row.direction!==direction) continue;
        const title=key==='payer'?(label(row.payer)||(row.external?'Landing Sellers':'Controparte assente')):
          key==='project'?(label(row.project)||label(row.category)||'Fonte non indicata'):label(row.category)||'Senza categoria';
        const id=title.toLocaleLowerCase('it');
        if (!groups.has(id)) groups.set(id,{id,title,current:0,previous:0,currentRows:[],previousRows:[]});
        const group=groups.get(id);
        group[side]+=row.cents;
        group[side+'Rows'].push(row);
      }
    };
    add(current,'current');
    add(previous,'previous');
    return [...groups.values()].sort((a,b)=>b.current-a.current||b.previous-a.previous||a.title.localeCompare(b.title,'it'));
  }
  function goalReview(data,goal,asOf=today(),sellers=[]) {
    const from=goal.start, end=days(goal.end,1);
    const limit=asOf<goal.end?days(asOf,1):end;
    const units=(Number(end.slice(0,4))-Number(from.slice(0,4)))*12+Number(end.slice(5,7))-Number(from.slice(5,7));
    const priorFrom=units>0&&month(from,units)===end?month(from,-units):days(from,-dayCount(from,end));
    const priorTo=limit===end?from:days(priorFrom,Math.max(0,Math.min(dayCount(priorFrom,from),dayCount(from,limit))));
    const previous=summary(data,priorFrom,priorTo,goal.area,sellers);
    const coverage=new Set(data.months.map(row=>row.id));
    let covered=true;
    for (let cursor=priorFrom.slice(0,7)+'-01';cursor<priorTo;cursor=month(cursor,1)) covered&&=coverage.has(cursor);
    const comparable=priorFrom>=start&&limit>from&&(previous.rows.length>0||covered);
    const months=[];
    for (let cursor=from.slice(0,7)+'-01';cursor<limit;cursor=month(cursor,1)) {
      const first=cursor<from?from:cursor, next=month(cursor,1);
      months.push({date:cursor,value:summary(data,first,next<limit?next:limit,goal.area,sellers)[goal.metric]});
    }
    return {previous:comparable?previous[goal.metric]:null,priorFrom,priorTo,covered,months,current:summary(data,from,limit,goal.area,sellers)[goal.metric]};
  }
  function projectSellers(data,rows) {
    return openShares({...data,shares:[]},rows).filter(row=>row.remaining>0).map(row=>({...row,cents:row.remaining}));
  }
  function readSellers(payload) {
    if (payload?.complete!==true || !Array.isArray(payload.items) || payload.items.length>10000) throw new Error('Sellers ha restituito un elenco incompleto.');
    const ids=new Set();
    return payload.items.map(item => {
      if (!field(item.id,100) || !item.id || ids.has(item.id) || !field(item.title,140) || !item.title || !['actual','planned'].includes(item.status) || !validDay(item.date) || !isCents(item.cents)) throw new Error('Dati Sellers non validi.');
      ids.add(item.id);
      return {id:'sellers:'+item.id,title:item.title,area:'Lavoro',category:'Siti web',project:field(item.project,140)?item.project:'',payer:'',direction:'in',status:item.status,date:item.date,cents:item.cents,external:true,note:''};
    });
  }
  const makeId = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  const csvEscape = value => '"'+String(value ?? '').replaceAll('"','""')+'"';
  function csv(rows) {
    const neutral = value => /^[=+@-]/.test(String(value ?? '').trim()) ? "'"+value : value;
    return '\ufeff'+[['Data','Tipo','Area','Categoria','Titolo','Progetto','Controparte','Importo EUR'],...rows.map(row=>[row.date,row.direction==='in'?'Entrata':'Uscita',row.area,neutral(row.category),neutral(row.title),neutral(row.project),neutral(row.payer),(row.cents/100).toFixed(2).replace('.',',')])].map(row=>row.map(csvEscape).join(';')).join('\r\n');
  }
  const api={start,areas,collections,documentStates,validColor,blank,today,toDate,iso,validDay,days,month,week,inRange,money,cents,readState,add,planOccurrences,occurrence,movements,amountsPaid,pending,settle,summary,analysisModes,analysisStart,analysisRange,analysisMonthComparison,analysisBuckets,analysisMonths,analysisGroups,goalProgress,goalHorizon,goalReview,openShares,saveTransfer,breakdown,projectSellers,readSellers,makeId,csv};
  if (typeof module!=='undefined') module.exports=api;
  else window.QModel=api;
})();
