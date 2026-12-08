'use strict';
let financeReady=false,financeData=null,financeDay='',financeBusy=false,auditRows=null,expenseDraftId=null;
const cents=n=>Math.round(n*100),rub=n=>n/100;
const methodName=m=>Number(m)===2?'Карты':'Граница';
function withExpenses(t,expenses){const salary=expenses.filter(x=>x.kind==='salary').reduce((a,x)=>a+Number(x.amount_cents),0),other=expenses.filter(x=>x.kind==='other').reduce((a,x)=>a+Number(x.amount_cents),0),net=t.pc-salary-other,base=Math.floor(net/4),rem=net-base*4;return {...t,gross:t.p,salary:rub(salary),other:rub(other),p:rub(net),net,shares:people.map((_,i)=>base+(i<rem?1:0))}}
function dayTotals(day){return withExpenses(aggregate(deals.filter(d=>d.date===day)),(financeData?.expenses||[]).filter(x=>x.day===day))}
function daysInPeriod(){return [...new Set([...deals.map(x=>x.date),...(financeData?.expenses||[]).map(x=>x.day),...(financeData?.payouts||[]).map(x=>x.day),...(financeData?.returns||[]).map(x=>x.day),...(financeData?.closed||[]).map(x=>x.day)])].filter(inPeriod).sort().reverse()}
function periodNet(rows){if(scope!=='team')return aggregate(rows);const t=withExpenses(aggregate(rows),(financeData?.expenses||[]).filter(x=>inPeriod(x.day)));t.shares=people.map((_,i)=>daysInPeriod().reduce((sum,d)=>sum+dayTotals(d).shares[i],0));return t}
function financeMissing(){return scope==='team'&&(!financeReady||!financeData)}
function financialBreakdown(t){return scope==='team'?'<div class="card">'+pair('Прибыль от обмена',money(t.gross-t.k))+pair('Кикбек',money(t.k))+pair('Зарплаты',money(t.salary))+pair('Прочие расходы',money(t.other))+'</div>':''}
function dayLinks(days){return days.map(d=>{const t=dayTotals(d);return '<button class="full row" data-fin-day="'+escapeHtml(d)+'"><span>'+dateLabel(d)+'</span><b class="'+cls(t.p)+'">'+money(t.p)+'</b></button>'}).join('')||'<p class="muted">Нет рабочих дней за период</p>'}
function auditHtml(rows){const labels={deal_insert:'Добавлена сделка',deal_update:'Изменена сделка',deal_delete:'Удалена сделка',expense_add:'Добавлен расход',expense_delete:'Удалён расход',expense_status:'Статус расхода',expense_update:'Изменён расход',payout_status:'Статус выплаты',payout_return_status:'Статус возврата кассиру',close:'День закрыт',reopen:'День открыт'};return rows.length?rows.map(r=>'<details class="stat"><summary>'+escapeHtml(labels[r.action]||r.action)+' · '+escapeHtml(new Date(r.at).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'}))+'</summary><small>'+escapeHtml(r.actor)+'</small><p style="white-space:pre-wrap;overflow-wrap:anywhere" class="fine">'+escapeHtml(JSON.stringify(r.details,null,2))+'</p></details>').join(''):'<p class="muted">Нет изменений</p>'}
function payoutBlock(day,t,payouts,returned,tracked,admin){
 const raul=people.indexOf('Рауль'),cutoff=financeData.payoutKickbackFrom,withKickback=Boolean(cutoff&&day>=cutoff);
 const signedRaul=Math.max(0,t.shares[raul])-t.kc;
 const raulPaid=payouts.find(x=>x.person===raul)?.amount_cents||0;
 const refund=withKickback?Math.max(0,raulPaid-signedRaul):0;
 const rows=people.map((name,i)=>{
  const paid=payouts.find(x=>x.person===i)?.amount_cents||0;
  const target=i===raul&&withKickback?Math.max(0,signedRaul+returned):Math.max(0,t.shares[i]);
  const due=Math.max(0,target-paid),excess=i===raul&&withKickback?0:Math.max(0,paid-target);
  if(i===raul&&refund>0&&!target&&!paid)return {html:'',paid,due,excess};
  let status=paid?(due?'Частично выплачено '+money(rub(paid))+' · Осталось '+money(rub(due)):'✓ Выплачено'):
   target?(tracked?'Не выплачено':'Статус неизвестен'):'Перевод не требуется';
  if(excess)status+=' · Переплата '+money(rub(excess));
  const controls=admin?'<div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">'+
   (due?'<button data-payout="'+i+'" data-expected="'+target+'" data-paid="true">'+(paid?'Отметить доплату':'Отметить выплату')+'</button>':'')+
   (paid?'<button data-payout="'+i+'" data-paid="false">Снять отметку</button>':'')+'</div>':'';
  return {html:'<div class="row stat"><div><b>'+name+'</b><br>'+money(rub(target))+'<br><small>'+status+'</small></div>'+controls+'</div>',paid,due,excess};
 });
 const refundDue=Math.max(0,refund-returned);
 let refundHtml='';
 if(refund||returned){
  const status=returned?(refundDue?'Вернул частично '+money(rub(returned))+' · Осталось '+money(rub(refundDue)):'✓ Вернул'):'Не вернул';
  const controls=admin?'<div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">'+
   (refundDue?'<button data-return="true" data-expected="'+refund+'">Кассир получил</button>':'')+
   (returned?'<button data-return="false">Снять отметку</button>':'')+'</div>':'';
  refundHtml='<div class="row stat"><div><b>Рауль должен вернуть кассиру</b><br>'+money(rub(refund))+'<br><small>'+status+'</small></div>'+controls+'</div>';
 }
 const sum=key=>rows.reduce((total,row)=>total+row[key],0);
 return '<h2>Выплаты</h2><div class="card">'+(withKickback?pair('Кикбэк у Рауля',money(t.k)):'')+
  rows.map(row=>row.html).join('')+refundHtml+'<hr>'+pair('Выплачено участникам',money(rub(sum('paid'))))+
  pair('К выдаче',tracked?money(rub(sum('due'))):'История неизвестна')+(sum('excess')?pair('Переплата',money(rub(sum('excess')))):'')+'</div>';
}
function salaryPage(){
 if(scope!=='team')return '<h1>Зарплаты</h1><p>Только в командном режиме.</p>';
 if(financeMissing())return '<h1>Зарплаты</h1><p class="error">Финансовые данные недоступны.</p><button id="reloadFinance" class="full">Обновить</button>';
 const day=financeDay||today(),t=dayTotals(day),expenses=financeData.expenses.filter(x=>x.day===day),payouts=financeData.payouts.filter(x=>x.day===day),closed=financeData.closed.some(x=>x.day===day),admin=role==='admin',days=daysInPeriod(),range=periodNet(selected());
 const returned=(financeData.returns||[]).find(x=>x.day===day)?.amount_cents||0;
 const tracked=!financeData.startedDay||day>=financeData.startedDay||expenses.length>0||payouts.length>0||returned>0||closed;
 const unpaidExp=expenses.filter(x=>!x.paid).reduce((s,x)=>s+x.amount_cents,0);
 const list=kind=>expenses.filter(x=>x.kind===kind).map(x=>'<div class="row stat"><div style="min-width:0;overflow-wrap:anywhere"><b>'+escapeHtml(x.name)+'</b><br><small>'+money(rub(x.amount_cents))+(x.note?' · '+escapeHtml(x.note):'')+'</small></div><div style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">'+(admin?'<button data-exp-status="'+escapeHtml(x.id)+'" data-paid="'+(!x.paid)+'" class="'+(x.paid?'positive':'')+'">'+(x.paid?'✓ Выдано':'Не выдано')+'</button>'+(!closed&&!x.paid?'<button data-exp-edit="'+escapeHtml(x.id)+'">✎</button><button data-exp-delete="'+escapeHtml(x.id)+'" class="danger">×</button>':''):'<small>'+ (x.paid?'Выдано':'Не выдано')+'</small>')+'</div></div>').join('')||'<p class="muted">Нет записей</p>';
 return '<div class="row"><h1>Зарплаты</h1><button id="reloadFinance">↻</button></div>'+periods()+'<div class="card"><small>ИТОГ ЗА ПЕРИОД</small><div class="big '+cls(range.p)+'">'+signed(range.p)+'</div>'+pair('Зарплаты',money(range.salary))+pair('Прочие расходы',money(range.other))+'<details><summary>Рабочие дни · '+days.length+'</summary><label>Порядок<select id="financeSort"><option value="desc">Сначала новые</option><option value="asc">Сначала старые</option></select></label><div id="financeDays">'+dayLinks(days)+'</div></details></div>'+
 '<label>Рабочий день<input id="financeDate" type="date" value="'+escapeHtml(day)+'"></label><div class="row"><span class="tag">'+(closed?'🔒 Закрыт':'Открыт')+'</span>'+(admin?'<button id="closeDay">'+ (closed?'Открыть заново':'Закрыть день')+'</button>':'')+'</div>'+
 '<div class="card"><small>ЧИСТАЯ ПРИБЫЛЬ ДНЯ</small><div class="big '+cls(t.p)+'">'+signed(t.p)+'</div>'+pair('Обмен',money(t.gross-t.k))+pair('Кикбек',money(t.k))+pair('Зарплаты',money(t.salary))+pair('Прочие расходы',money(t.other))+'</div>'+
 '<h2>Доли после расходов</h2><div class="card">'+people.map((name,i)=>pair(name,money(rub(t.shares[i])))).join('')+'</div>'+
 (tracked?'':'<p class="fine">День до начала учёта выплат. Исторические статусы неизвестны; можно внести их вручную.</p>')+
 payoutBlock(day,t,payouts,returned,tracked,admin)+
 '<h2>Зарплаты сотрудников</h2><div class="card">'+list('salary')+'</div><h2>Прочие расходы</h2><div class="card">'+list('other')+pair('Не оплачено расходов',money(rub(unpaidExp)))+'</div>'+
 (admin&&!closed?'<div class="card"><h3 id="expenseTitle">Добавить расход</h3><label>Тип<select id="expKind"><option value="salary">Зарплата</option><option value="other">Прочее</option></select></label><label>Имя / назначение<input id="expName" maxlength="100"></label><label>Сумма, ₽<input id="expAmount" type="number" inputmode="decimal" min="0.01" step="0.01"></label><label>Комментарий<input id="expNote" maxlength="300"></label><button class="primary full" id="addExpense">Добавить</button><button id="cancelExpenseEdit" class="full" hidden>Отмена</button></div>':'')+
 '<div class="card"><h3>История изменений</h3><button id="showAudit" class="full">Показать</button><div id="auditList">'+(auditRows?auditHtml(auditRows):'')+'</div></div><p class="fine">Отметки выплат — только учёт, деньги не переводятся. Расходы вычитаются независимо от статуса оплаты.</p>';
}
let editingExpense=null;
async function financeWrite(path,body,method='POST'){if(financeBusy||role!=='admin'||scope!=='team')return;financeBusy=true;document.querySelectorAll('#view button').forEach(b=>b.disabled=true);let saved=false;try{await api(path,{method,body:JSON.stringify(body)});saved=true;expenseDraftId=null;editingExpense=null;auditRows=null;await load();if(sync==='Подключено')notify('Сохранено')}catch(e){notify(e.message)}finally{financeBusy=false;if(page==='salary'&&saved)render();else document.querySelectorAll('#view button').forEach(b=>b.disabled=false)}}
function financeReset(){auditRows=null;expenseDraftId=null;editingExpense=null}
async function financeClick(b){const d=b.dataset,day=financeDay||today();
 if(financeBusy)return true;
 if(d.finDay){financeDay=d.finDay;financeReset();render();return true}
 if(b.id==='reloadFinance'){financeReset();await load();return true}
 if(b.id==='showAudit'){try{const rows=await api('/api/finance/audit?day='+encodeURIComponent(day));if(page==='salary'&&(financeDay||today())===day){auditRows=rows;el('auditList').innerHTML=auditHtml(rows)}}catch(e){notify(e.message)}return true}
 if(d.expStatus){if(confirm('Изменить статус выплаты?'))await financeWrite('/api/finance/expense/'+encodeURIComponent(d.expStatus)+'/status',{day,paid:d.paid==='true'});return true}
 if(d.expDelete){if(confirm('Удалить неоплаченный расход?'))await financeWrite('/api/finance/expense/'+encodeURIComponent(d.expDelete),{day},'DELETE');return true}
 if(d.expEdit){const x=financeData.expenses.find(x=>x.id===d.expEdit&&x.day===day);if(x&&el('expName')){editingExpense=x.id;el('expKind').value=x.kind;el('expName').value=x.name;el('expAmount').value=rub(x.amount_cents);el('expNote').value=x.note;el('expenseTitle').textContent='Редактировать расход';el('addExpense').textContent='Сохранить';el('cancelExpenseEdit').hidden=false;el('expenseTitle').scrollIntoView({block:'center'})}return true}
 if(b.id==='cancelExpenseEdit'){financeReset();render();return true}
 if(d.payout!==undefined){const paid=d.paid==='true';if(confirm(paid?'Подтвердить фактическую выдачу денег?':'Снять отметку о выдаче?'))await financeWrite('/api/finance/payout',{day,person:Number(d.payout),paid,expected:Number(d.expected||0)});return true}
 if(d.return!==undefined){const received=d.return==='true';if(confirm(received?'Подтвердить получение денег кассиром?':'Снять отметку о возврате?'))await financeWrite('/api/finance/payout-return',{day,received,expected:Number(d.expected||0)});return true}
 if(b.id==='closeDay'){const reopen=financeData.closed.some(x=>x.day===day);if(confirm(reopen?'Открыть рабочий день заново?':'Зафиксировать итог и закрыть рабочий день?'))await financeWrite('/api/finance/close',{day,confirm:true,reopen});return true}
 if(b.id==='addExpense'){const name=el('expName').value.trim(),amount=Number(el('expAmount').value);if(!name||!Number.isFinite(amount)||amount<=0){notify('Введите название и сумму');return true}expenseDraftId=expenseDraftId||crypto.randomUUID();await financeWrite('/api/finance/expense'+(editingExpense?'/'+encodeURIComponent(editingExpense):''),{id:expenseDraftId,day,kind:el('expKind').value,name,amount,note:el('expNote').value},editingExpense?'PUT':'POST');return true}
 return false;
}
