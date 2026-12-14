/* PrintLedger: one local owner, no network services. */
'use strict';
const C=window.Ledger,$=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const id=()=>crypto.randomUUID();
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
const KEY=new URLSearchParams(location.search).get('test')==='1'?'printledger-test-v1':'printledger-v1';
const baseJob={quantity:1,printing:false,pages:1,duplex:false,material:0,ink:0,otherUnit:0,minutes:0,hourly:90,machine:0,expenses:0,mode:'manual',percent:30,selling:0,discount:0};
const service=(id,name,unit,defaults)=>({id,name,unit,defaults:{...baseJob,...defaults}});
function freshData(){return {version:1,currency:'PHP',services:[
 service('bw','Document printing · B&W','copy',{printing:true,material:0.5,ink:0.35,selling:3}),
 service('color','Document printing · Color','copy',{printing:true,material:0.5,ink:2,selling:10}),
 service('copy','Photocopying','copy',{printing:true,material:0.5,ink:0.25,selling:2}),
 service('photo','Photo printing · 4 × 6','photo',{material:3,otherUnit:2,selling:15}),
 service('laminate','Lamination · A4','piece',{material:8,machine:1,minutes:2,selling:25}),
 service('binding','Spiral binding','book',{material:12,otherUnit:3,minutes:5,selling:50}),
 service('design','Graphic design','hour',{hourly:120,minutes:60,selling:250}),
 service('editing','Document editing','page',{minutes:10,hourly:90,selling:35}),
 service('digital','Other digital service','unit',{minutes:5,selling:25})
],sales:[],expenses:[]};}
let data,raw=null,storageBroken=false;
try{raw=localStorage.getItem(KEY);data=raw?C.validateData(JSON.parse(raw)):freshData();}
catch(e){data=freshData();storageBroken=true;$('#storageWarning').hidden=false;$('#storageWarning').textContent='Storage could not be read: '+e.message+' Existing data has NOT been replaced. Export a recovery backup, then restore a valid backup in Settings.';}
let screen=['dashboard','calculator','sales','settings'].includes(location.hash.slice(1))?location.hash.slice(1):'dashboard';
let period='month',start='',end='',toastTimer,editingSale=null,priceEdited=false,currentService=null;
const currency=n=>new Intl.NumberFormat('en-PH',{style:'currency',currency:data.currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(n);
const formatDate=s=>new Date(s+'T12:00:00').toLocaleDateString('en-PH',{month:'short',day:'numeric',year:'numeric'});
function notify(text){$('#toast').textContent=text;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,4800);}
function warning(message){$('#storageWarning').textContent=message;$('#storageWarning').hidden=false;}
function persist(next,{restore=false}={}){
 if(storageBroken&&!restore) throw Error('Storage is locked. Export recovery data and restore a valid backup first.');
 next=C.validateData(next);
 if(!restore&&localStorage.getItem(KEY)!==raw) throw Error('Records changed in another tab. Reload before saving; your change was not saved.');
 const serialized=JSON.stringify(next);
 try{localStorage.setItem(KEY,serialized);}catch{throw Error('Could not save to browser storage. Existing records are unchanged. Export a backup and free browser space.');}
 data=next;raw=serialized;storageBroken=false;$('#storageWarning').hidden=true;
}
function changeData(fn){const next=JSON.parse(JSON.stringify(data));fn(next);persist(next);}
function guarded(fn){try{return fn();}catch(e){notify(e.message);return false;}}
window.addEventListener('storage',e=>{if(e.key===KEY)warning('Records changed in another tab. Reload before editing so you do not overwrite newer work.');});
function setRange(){
 const t=today(),d=new Date(t+'T12:00:00');end=t;
 if(period==='today')start=t;
 else if(period==='week'){d.setDate(d.getDate()-((d.getDay()+6)%7));start=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
 else if(period==='month'){start=t.slice(0,7)+'-01';end=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${new Date(d.getFullYear(),d.getMonth()+1,0).getDate()}`;}
}
setRange();
function header(eyebrow,title,sub,action=''){return `<div class="page-heading"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1><p class="sub">${sub}</p></div>${action}</div>`;}
function filters(){return `<div class="filters"><label>Reporting period<select id="period"><option value="today">Today</option><option value="week">This week</option><option value="month">This month</option><option value="custom">Custom dates</option></select></label><label>From<input type="date" id="rangeStart" value="${start}" required></label><label>Through<input type="date" id="rangeEnd" value="${end}" required></label><span class="range">${formatDate(start)} — ${formatDate(end)} · inclusive</span></div>`;}
function bindFilters(){
 $('#period').value=period;
 $('#period').onchange=e=>{period=e.target.value;if(period!=='custom')setRange();render();};
 for(const selector of ['#rangeStart','#rangeEnd'])$(selector).onchange=()=>{
  const a=$('#rangeStart').value,b=$('#rangeEnd').value;
  if(!C.validDate(a)||!C.validDate(b)||a>b){notify('Choose valid dates, with the start on or before the end.');return;}
  start=a;end=b;period='custom';render();
 };
}
function empty(title,text,button=''){return `<div class="empty"><strong>${title}</strong>${text}${button}</div>`;}
function breakdown(result){const names={materials:'Paper / materials',ink:'Ink / toner',otherMaterials:'Other materials',labor:'Labor',machine:'Machine operation',expenses:'Other direct expenses'};return Object.entries(result.breakdown).map(([k,v])=>`<div><dt>${names[k]}</dt><dd>${currency(v)}</dd></div>`).join('');}
function navigate(next){screen=next;location.hash=next;render();}
function render(){
 document.querySelectorAll('nav [data-nav]').forEach(b=>{const active=b.dataset.nav===screen;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false');});
 document.title=`${screen[0].toUpperCase()+screen.slice(1)} · PrintLedger`;
 ({dashboard:renderDashboard,calculator:renderCalculator,sales:renderSales,settings:renderSettings})[screen]();
}
function renderDashboard(){
 const t=C.summarize(data.sales,data.expenses,start,end);
 const stat=(key,label,amount,help,net=false)=>`<div class="stat ${net?'net':''}"><div class="label">${label}</div><div class="value ${amount<0?'negative':''}" data-metric="${key}">${key==='count'?amount:currency(amount)}</div><small>${help}</small></div>`;
 const expenses=data.expenses.filter(x=>x.date>=start&&x.date<=end).sort((a,b)=>b.date.localeCompare(a.date));
 $('#main').innerHTML=header('THE BUSINESS AT A GLANCE','Know where you stand.','Sales, costs, and what’s left — all in one place.','<button class="primary heading-action" data-nav="calculator">+ New job</button>')+
 (!data.sales.length?`<div class="demo-note"><p><strong>Your books start clean.</strong> Sample service rates are ready to customize. Want to explore first?</p><button id="demoData">Load sample transactions</button></div>`:'')+filters()+
 `<div class="stat-grid">${stat('sales','Total sales',t.sales,'After discounts')}${stat('cost','Direct job costs',t.cost,'Only costs tied to jobs')}${stat('gross','Gross profit',t.gross,'Sales − direct job costs')}${stat('overhead','Overhead expenses',t.overhead,'Kept separate from job costs')}${stat('net','Estimated net profit',t.net,'Gross profit − overhead',true)}${stat('count','Number of sales',t.count,'Saved transactions')}</div>
 <div class="dashboard-bottom"><section class="panel"><div class="panel-head"><h2>Best-selling services</h2><span class="pill">By revenue</span></div>${t.services.length?t.services.map((x,i)=>`<div class="bar-row"><div class="row between"><span>${String(i+1).padStart(2,'0')} &nbsp; ${esc(x.name)}</span><strong>${currency(x.revenue)}</strong></div><div class="bar-track"><i style="width:${t.services[0].revenue?x.revenue/t.services[0].revenue*100:0}%"></i></div></div>`).join(''):empty('No sales in this period','Save a job or choose a different date range.')}<p class="small muted">Revenue uses final sale amounts, after discounts.</p></section>
 <section class="panel"><div class="panel-head"><h2>Overhead expenses</h2><button id="addExpense">+ Add expense</button></div><p class="small muted">Rent, utilities, subscriptions, maintenance. Don’t enter materials or labor already included in a job.</p>${expenses.length?`<div class="table-wrap"><table><thead><tr><th>Expense / date</th><th class="amount">Amount</th><th>Actions</th></tr></thead><tbody>${expenses.map(x=>`<tr><td><strong>${esc(x.category)}</strong><small>${formatDate(x.date)}</small>${x.notes?`<small>${esc(x.notes)}</small>`:''}</td><td class="amount">${currency(x.amount)}</td><td class="actions"><button data-edit-expense="${esc(x.id)}">Edit</button> <button class="danger" data-delete-expense="${esc(x.id)}">Delete</button></td></tr>`).join('')}</tbody></table></div>`:empty('No overhead recorded','Add the running costs of your business here.')}</section></div>`;
 bindFilters();$('#addExpense').onclick=()=>expenseEditor();if($('#demoData'))$('#demoData').onclick=loadSamples;
}
function numeric(name,label,value=0,help='',attrs=''){return `<label>${label}<input type="number" name="${name}" min="0" max="1000000000" step="any" value="${esc(value)}" required ${attrs}>${help?`<small>${help}</small>`:''}</label>`;}
function costFields(j){return `${numeric('material','Paper / material · per sheet or unit',j.material,'Per sheet for printing; per quantity unit otherwise.')}${numeric('ink','Ink / toner · per printed side',j.ink,'Printing only; ignored for non-print services.')}${numeric('otherUnit','Other materials · per quantity unit',j.otherUnit,'Per copy/set for printing; per unit otherwise.')}${numeric('minutes','Labor time · whole-job minutes',j.minutes,'Total time for this job, not per unit.')}${numeric('hourly','Labor rate · per hour',j.hourly)}${numeric('machine','Machine operation · whole job',j.machine,'Direct wear / electricity allocated only to this job.')}${numeric('expenses','Outsourcing / other expenses · whole job',j.expenses,'Only direct expenses not entered above.')}`;}
function calculatorMarkup(j,saved,current,serviceId){
 // All user-entered strings interpolated into HTML go through esc().
 return header('PRICE WITH CONFIDENCE',saved?'Edit this sale.':'Every job. Priced right.',saved?'Original costs are loaded. Changes require confirmation.':'Build a quote, see your profit, and save the sale.')+
 `<div class="calc-grid"><form id="jobForm" class="calc-fields"><section class="panel"><div class="panel-head"><h2><span class="section-number">1</span>The job</h2><span class="pill">${saved?'Editing sale':'Live estimate'}</span></div><div class="form-grid">
 <label>Service<select id="serviceSelect">${data.services.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}${serviceId==='snapshot'?'<option value="snapshot">Saved service (removed from settings)</option>':''}<option value="custom">Custom service</option></select></label>
 <label>Service name<input id="serviceName" maxlength="100" value="${esc(saved?.service||current?.name||'Custom service')}" required></label>
 ${numeric('quantity','Quantity · copies / units',j.quantity,'Printing: number of complete copies. Other services: decimals allowed.')}
 <label>Sale date<input type="date" id="saleDate" value="${saved?.date||today()}" required></label>
 <label class="check"><input type="checkbox" name="printing" ${j.printing?'checked':''}>This is a print / photocopy job</label>
 <label class="check" id="duplexLabel"><input type="checkbox" name="duplex" ${j.duplex?'checked':''}>Double-sided printing</label>
 <div id="pagesField">${numeric('pages','Pages · printed sides per copy',j.pages,'An odd last page still needs a full sheet.')}</div><div id="printCount" class="print-count span-2"></div>
 </div></section><section class="panel"><div class="panel-head"><h2><span class="section-number">2</span>Direct costs</h2></div><div class="form-grid">${costFields(j)}</div><p class="info">Keep overhead out of this job. If machine costs include electricity, do not also record that same portion as utilities overhead.</p></section>
 <section class="panel"><div class="panel-head"><h2><span class="section-number">3</span>Price & sale details</h2></div><div class="form-grid">
 <label>Pricing method<select name="mode"><option value="manual">Enter selling price</option><option value="markup">Suggest using markup</option><option value="margin">Suggest using target margin</option></select></label>
 <div id="percentField">${numeric('percent','Markup / target margin · %',j.percent)}</div><div id="sellingField">${numeric('selling','Selling price · whole job',j.selling,'Before the discount. Not a per-unit price.')}</div>
 ${numeric('discount','Discount · whole job',j.discount,'Subtracted once from the selling price.')}
 <label>Customer (optional)<input id="customer" maxlength="200" value="${esc(saved?.customer||'')}" placeholder="Walk-in customer"></label>
 <label class="span-2">Notes (optional)<textarea id="saleNotes" maxlength="5000" placeholder="Job specifications, pickup details…">${esc(saved?.notes||'')}</textarea></label></div>
 <p class="info"><strong>Markup</strong> adds a percentage of your cost. <strong>Margin</strong> is profit as a percentage of your selling price. For a 100 cost: 30% markup → 130; 30% margin → 142.86. Discounts reduce your actual margin.</p>
 <p class="small muted" id="rateHelp"></p></section></form>
 <aside class="receipt" aria-label="Job cost summary"><p class="eyebrow">YOUR JOB, BY THE NUMBERS</p><h2>Cost & profit</h2><div id="quoteError" class="error" role="alert" hidden></div><div id="quoteContent"><dl id="costBreakdown"></dl><dl><div class="sum"><dt>Total direct cost</dt><dd id="directCost"></dd></div><div><dt>Selling price</dt><dd id="quotedPrice"></dd></div><div><dt>Discount</dt><dd id="quotedDiscount"></dd></div></dl><div class="receipt-total"><span>Final sale amount</span><strong id="finalAmount"></strong></div><div class="profit-box"><span>Estimated profit</span><strong id="jobProfit"></strong></div><div class="row between small muted"><span>Job profit margin</span><strong id="jobMargin"></strong></div><div id="belowCost" class="warning" hidden>Below cost. This sale will make a loss after direct job costs.</div></div>
 <button class="primary" type="submit" form="jobForm" id="saveSale">${saved?'Save changes':'Save as sale'} ↗</button><button class="quiet" id="newJob">${saved?'Cancel edit':'Start a new job'}</button><p class="note">Saved sales keep their actual costs and prices.<br>Overhead is shown separately on your dashboard.</p></aside></div>`;
}
function renderCalculator(sale){
 const saved=sale||(editingSale?data.sales.find(x=>x.id===editingSale):null);
 editingSale=saved?.id||null;
 currentService=saved?data.services.find(x=>x.id===saved.serviceId):data.services[0];
 const j={...baseJob,...(saved?saved.job:currentService?.defaults)};priceEdited=!!saved;
 const serviceId=saved?(currentService?.id||'snapshot'):(currentService?.id||'custom');
 $('#main').innerHTML=calculatorMarkup(j,saved,currentService,serviceId);
 $('#serviceSelect').value=serviceId;$('#jobForm [name="mode"]').value=j.mode;
 $('#serviceSelect').onchange=()=>{
  currentService=data.services.find(x=>x.id===$('#serviceSelect').value);priceEdited=false;
  const defaults={...baseJob,...currentService?.defaults};$('#serviceName').value=currentService?.name||'Custom service';
  for(const key of Object.keys(baseJob)){const el=$(`#jobForm [name="${key}"]`);if(el)el.type==='checkbox'?el.checked=defaults[key]:el.value=defaults[key];}
  updateQuote(true);
 };
 $('#jobForm').oninput=e=>{if(e.target.name==='selling')priceEdited=true;updateQuote(['quantity','pages','printing','duplex'].includes(e.target.name));};
 $('#jobForm').onchange=e=>updateQuote(['quantity','pages','printing','duplex'].includes(e.target.name));
 $('#jobForm').onsubmit=e=>{e.preventDefault();guarded(saveSale);};
 $('#newJob').onclick=()=>{editingSale=null;$('#main').innerHTML='';navigate(saved?'sales':'calculator');};
 updateQuote(!saved);
}
function readJob(){const form=$('#jobForm'),j={};for(const key of Object.keys(baseJob)){const el=form.elements[key];j[key]=el.type==='checkbox'?el.checked:key==='mode'?el.value:el.value===''?NaN:Number(el.value);}return j;}
function updateQuote(useRate=false){
 const j=readJob();
 $('#duplexLabel').hidden=!j.printing;$('#pagesField').hidden=!j.printing;$('#printCount').hidden=!j.printing;
 $('#jobForm [name="pages"]').disabled=!j.printing;$('#jobForm [name="ink"]').disabled=!j.printing;
 $('#percentField').hidden=j.mode==='manual';$('#percentField input').disabled=j.mode==='manual';
 $('#sellingField').hidden=j.mode!=='manual';$('#sellingField input').disabled=j.mode!=='manual';
 if(useRate&&!priceEdited&&currentService){j.selling=C.round(currentService.defaults.selling*(j.printing?j.quantity*j.pages:j.quantity));$('#jobForm [name="selling"]').value=Number.isFinite(j.selling)?j.selling:0;}
 $('#rateHelp').textContent=currentService?`Default selling rate: ${currency(currentService.defaults.selling)} per ${j.printing?'printed side':currentService.unit||'unit'}. In manual mode, the whole-job price follows quantity until you edit it. Labor and machine defaults are whole-job amounts; adjust them for each job.`:'Custom job: all costs and the selling price are yours to set.';
 try{
  const r=C.calculate(j);$('#quoteError').hidden=true;$('#quoteContent').hidden=false;
  // This markup contains only fixed labels and formatted numeric results.
  $('#costBreakdown').innerHTML=breakdown(r);$('#directCost').textContent=currency(r.cost);$('#quotedPrice').textContent=currency(r.price);$('#quotedDiscount').textContent=currency(r.discount);$('#finalAmount').textContent=currency(r.final);$('#jobProfit').textContent=currency(r.profit);$('#jobProfit').classList.toggle('negative',r.profit<0);$('#jobMargin').textContent=r.margin.toFixed(2)+'%';$('#belowCost').hidden=r.profit>=0;
  $('#printCount').textContent=`${r.sheets} sheets of paper · ${r.sides} printed sides · each copy starts on a new sheet`;
  $('#saveSale').disabled=storageBroken;
 }catch(e){$('#quoteError').textContent=e.message;$('#quoteError').hidden=false;$('#quoteContent').hidden=true;$('#saveSale').disabled=true;}
}
function saveSale(){
 const serviceName=$('#serviceName').value.trim(),date=$('#saleDate').value;
 if(!serviceName)throw Error('Enter a service name.');if(!C.validDate(date))throw Error('Choose a valid sale date.');
 const job=readJob(),result=C.calculate(job);
 if(editingSale&&!confirm('Save changes to this recorded sale? Its original values will be replaced.'))return;
 if(result.profit<0&&!confirm('This sale is below cost. Save it at a loss?'))return;
 const sale=C.makeSale(job,{id:editingSale||id(),date,service:serviceName,serviceId:currentService?.id||'custom',customer:$('#customer').value.trim(),notes:$('#saleNotes').value.trim()});
 changeData(next=>{const i=next.sales.findIndex(x=>x.id===sale.id);if(i<0)next.sales.push(sale);else next.sales[i]=sale;});
 editingSale=null;$('#main').innerHTML='';navigate('sales');notify('Sale saved. Actual costs and prices are locked into this record.');
}
function renderSales(){
 const rows=data.sales.filter(x=>x.date>=start&&x.date<=end).sort((a,b)=>b.date.localeCompare(a.date));
 const total=C.round(rows.reduce((s,x)=>s+x.result.final,0));
 $('#main').innerHTML=header('YOUR TRANSACTION BOOK','Sales, without the guesswork.','Every recorded job, with its original costs and price.','<button class="primary heading-action" data-nav="calculator">+ New sale</button>')+filters()+
 `<section class="panel table-panel"><div class="panel-head"><h2>Sales records <span class="pill">${rows.length}</span></h2><span class="view-total">${currency(total)} total</span></div>${rows.length?`<div class="table-wrap"><table><thead><tr><th>Date / customer</th><th>Service / breakdown</th><th class="amount">Qty</th><th class="amount">Sale</th><th class="amount">Cost</th><th class="amount">Profit</th><th>Actions</th></tr></thead><tbody>${rows.map(x=>`<tr><td class="nowrap">${formatDate(x.date)}<small>${esc(x.customer||'Walk-in')}</small></td><td><strong>${esc(x.service)}</strong><details><summary>Job details</summary><div class="summary-detail">${x.job.printing?`${x.result.sheets} sheets · ${x.result.sides} printed sides<br>`:''}${Object.entries(x.result.breakdown).map(([k,v])=>`${esc({materials:'Paper / materials',ink:'Ink / toner',otherMaterials:'Other materials',labor:'Labor',machine:'Machine costs',expenses:'Direct expenses'}[k])}: ${currency(v)}`).join('<br>')}<br>Selling price: ${currency(x.result.price)}<br>Discount: ${currency(x.result.discount)}<br>Margin: ${x.result.margin.toFixed(2)}%${x.notes?`<br>Notes: ${esc(x.notes)}`:''}</div></details></td><td class="amount">${x.job.quantity}</td><td class="amount"><strong>${currency(x.result.final)}</strong></td><td class="amount">${currency(x.result.cost)}</td><td class="amount ${x.result.profit<0?'negative':''}">${currency(x.result.profit)}</td><td class="actions"><button data-edit-sale="${esc(x.id)}">Edit</button> <button class="danger" data-delete-sale="${esc(x.id)}">Delete</button></td></tr>`).join('')}</tbody></table></div>`:empty('No sales recorded for these dates','Save your first job, or choose another reporting period.','<br><button class="primary" data-nav="calculator">Calculate a job ↗</button>')}</section>`;
 bindFilters();
}
function expenseEditor(existing){
 $('#dialogContent').innerHTML=`<h2>${existing?'Edit':'Add'} overhead expense</h2><p class="small muted">Only costs not already allocated to a job. Record just the unallocated portion of shared costs.</p><form id="expenseForm"><div class="form-grid"><label>Category<input name="category" value="${esc(existing?.category||'Rent')}" list="expenseCategories" maxlength="100" required><datalist id="expenseCategories"><option>Rent</option><option>Utilities</option><option>Subscriptions</option><option>Maintenance</option><option>Other overhead</option></datalist></label>${numeric('amount','Amount · whole expense',existing?.amount||0)}<label>Date<input name="date" type="date" value="${existing?.date||today()}" required></label><label class="span-2">Notes (optional)<textarea name="notes" maxlength="5000">${esc(existing?.notes||'')}</textarea></label></div><div class="error" id="dialogError" hidden role="alert"></div><div class="dialog-actions"><button type="button" data-close>Cancel</button><button type="submit" class="primary">Save expense</button></div></form>`;
 $('#editor').showModal();
 $('#expenseForm').onsubmit=e=>{e.preventDefault();try{
  const f=new FormData(e.target),amount=Number(f.get('amount')),date=f.get('date'),category=f.get('category').trim();
  if(!C.validDate(date)||!category)throw Error('Enter a category and valid date.');
  if(!Number.isFinite(amount)||amount<0||C.round(amount)!==amount)throw Error('Enter an amount of zero or more, with at most two decimals.');
  if(existing&&!confirm('Replace this overhead expense with the edited values?'))return;
  const expense={id:existing?.id||id(),category,date,amount,notes:f.get('notes').trim()};
  changeData(next=>{const i=next.expenses.findIndex(x=>x.id===expense.id);i<0?next.expenses.push(expense):next.expenses[i]=expense;});$('#editor').close();render();notify('Overhead expense saved.');
 }catch(e){$('#dialogError').textContent=e.message;$('#dialogError').hidden=false;}};
}
function renderSettings(){
 $('#main').innerHTML=header('MAKE IT YOUR OWN','A solid starting point.','Set your rates once. Adjust the details for each job.')+
 `<div class="settings-grid"><div class="settings-top"><section class="panel"><h2>Currency</h2><p class="small muted">Default: Philippine pesos (PHP). One currency per workspace — no exchange-rate conversion.</p><form id="currencyForm"><label>Three-letter currency code<input id="currencyCode" value="${esc(data.currency)}" pattern="[A-Za-z]{3}" maxlength="3" required></label><button style="margin-top:12px" type="submit" ${data.sales.length||data.expenses.length?'disabled':''}>Save currency</button></form>${data.sales.length||data.expenses.length?'<p class="small muted">Currency is locked while transactions exist, to prevent mixing amounts from different currencies.</p>':''}</section>
 <section class="panel"><h2>Your data, in your hands.</h2><p class="small muted">Records live only in this browser and this device. Clearing site data, private browsing, or switching browsers can remove access. Export regularly. Backups include customer names and notes; keep them private.</p><div class="row"><button class="primary" id="exportData">Export JSON backup ↗</button><button id="restoreData">Restore JSON backup</button><input id="importFile" type="file" accept=".json,application/json" hidden></div><p class="small muted">Restore replaces all current settings, sales, and overhead after validation and confirmation. A recovery copy downloads first.</p></section></div>
 <section class="panel"><div class="panel-head"><div><h2>Services & default costs</h2><p class="small muted">Sample rates are starting points, not market-price recommendations.</p></div><button class="primary" id="addService">+ Add service</button></div><div class="service-list">${data.services.length?data.services.map(s=>`<div class="service-row"><div><strong>${esc(s.name)}</strong><p>${currency(s.defaults.selling)} / ${s.defaults.printing?'printed side':esc(s.unit||'unit')} · ${s.defaults.printing?'printing':'digital / finishing'}</p></div><div class="row"><button data-edit-service="${esc(s.id)}">Edit</button><button class="quiet danger" data-delete-service="${esc(s.id)}">Remove</button></div></div>`).join(''):empty('No service presets','Add a preset, or use Custom service in the calculator.')}</div></section>
 <section class="panel"><div class="row between"><div><h2>Try a working example</h2><p class="small muted">Adds clearly labeled sample transactions dated today. Existing records are kept.</p></div><button id="demoData">Load sample transactions</button></div></section>
 <section class="panel"><h2>How the numbers work</h2><p class="small muted">Labor = minutes ÷ 60 × hourly rate. Direct cost = paper/materials + ink + other materials + labor + machine operation + other direct expenses. Each cost category is rounded to two decimals, then summed.</p><p class="small muted">Markup price = cost × (1 + markup ÷ 100). Target-margin price = cost ÷ (1 − margin ÷ 100); the target must be below 100%. Final sale = selling price − discount. Job profit = final sale − direct cost. Job margin = profit ÷ final sale × 100; displayed as 0% when the final sale is zero.</p><p class="small muted">For printing, quantity means copies of a document. Printed sides = copies × pages per copy. Sheets = copies × ceil(pages ÷ 2) for duplex, otherwise copies × pages. Each copy starts on a new sheet. Other materials are charged per copy, not per printed side.</p><p class="small muted">Gross profit = sales − direct job costs. Estimated net profit = gross profit − overhead expenses. These are internal estimates, not accounting, payroll, or tax filings. Record a cost either as direct job cost or as overhead, never both.</p></section></div>`;
 $('#addService').onclick=()=>serviceEditor();$('#demoData').onclick=loadSamples;
 $('#currencyForm').onsubmit=e=>{e.preventDefault();guarded(()=>{if(data.sales.length||data.expenses.length)throw Error('Currency cannot change while transactions exist.');changeData(n=>n.currency=$('#currencyCode').value.toUpperCase());render();notify('Currency saved.');});};
 $('#exportData').onclick=exportBackup;$('#restoreData').onclick=()=>$('#importFile').click();$('#importFile').onchange=restoreBackup;
}
function serviceEditor(existing){
 const j={...baseJob,...existing?.defaults};
 $('#dialogContent').innerHTML=`<h2>${existing?'Edit service defaults':'Add a service'}</h2><p class="small muted">Changing these defaults never updates previously saved sales. Labor, machine, and outsourcing amounts below are whole-job defaults.</p><form id="serviceForm"><div class="form-grid"><label>Service name<input name="name" value="${esc(existing?.name||'')}" maxlength="100" required></label><label>Billing unit<input name="unit" maxlength="30" value="${esc(existing?.unit||'unit')}" required></label><label class="check span-2"><input name="printing" type="checkbox" ${j.printing?'checked':''}>Printing / photocopy service</label>${costFields(j)}${numeric('selling','Default selling rate · per unit / printed side',j.selling,'Per printed side if printing is checked; otherwise per billing unit.')}<label>Default pricing method<select name="mode"><option value="manual">Use default selling rate</option><option value="markup">Markup</option><option value="margin">Target margin</option></select></label>${numeric('percent','Default markup / margin · %',j.percent)}</div><div class="error" id="dialogError" hidden role="alert"></div><div class="dialog-actions"><button type="button" data-close>Cancel</button><button type="submit" class="primary">Save service</button></div></form>`;
 $('#serviceForm [name="mode"]').value=j.mode;$('#editor').showModal();
 $('#serviceForm').onsubmit=e=>{e.preventDefault();try{
  const f=new FormData(e.target),name=f.get('name').trim(),unit=f.get('unit').trim();
  if(!name||!unit)throw Error('Enter a service name and billing unit.');
  const defaults={...baseJob,printing:f.has('printing'),mode:f.get('mode')};
  for(const key of ['material','ink','otherUnit','minutes','hourly','machine','expenses','selling','percent'])defaults[key]=Number(f.get(key));
  C.calculate(defaults);
  const s={id:existing?.id||id(),name,unit,defaults};
  changeData(next=>{const i=next.services.findIndex(x=>x.id===s.id);i<0?next.services.push(s):next.services[i]=s;});$('#editor').close();render();notify('Service defaults saved. Historical sales are unchanged.');
 }catch(e){$('#dialogError').textContent=e.message;$('#dialogError').hidden=false;}};
}
function download(text,name,type='application/json'){
 const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function exportBackup(){guarded(()=>{download(storageBroken?(localStorage.getItem(KEY)||'{}'):JSON.stringify(data,null,2),`printledger-${storageBroken?'recovery-':''}${today()}.json`);notify('Backup download requested. Keep the file somewhere safe.');});}
async function restoreBackup(e){
 const file=e.target.files[0];if(!file)return;
 try{
  if(file.size>10*1024*1024)throw Error('Backup exceeds the 10 MB import limit.');
  const restored=C.validateData(JSON.parse(await file.text()));
  if(!confirm(`Replace this workspace with ${restored.sales.length} sales, ${restored.expenses.length} expenses and ${restored.services.length} services? A recovery backup downloads first. This is not a merge.`))return;
  download(storageBroken?(localStorage.getItem(KEY)||'{}'):JSON.stringify(data,null,2),`printledger-before-restore-${today()}.json`);
  persist(restored,{restore:true});editingSale=null;render();notify('Backup restored. All records were validated.');
 }catch(error){notify('Restore rejected: '+error.message);}finally{if($('#importFile'))$('#importFile').value='';}
}
function loadSamples(){guarded(()=>{
 if(data.sales.some(x=>x.sample)){notify('Sample transactions are already present. Delete them individually in Sales to remove them.');return;}
 if(data.currency!=='PHP'){notify('Samples use PHP rates. Add examples in your selected currency using the calculator instead.');return;}
 if(!confirm('Add three labeled sample sales and one sample overhead expense dated today? These appear in your totals until deleted.'))return;
 const examples=[{service:'[Sample] Document printing · B&W',job:{...baseJob,printing:true,pages:5,duplex:true,quantity:10,material:0.5,ink:0.35,minutes:5,selling:150}},{service:'[Sample] Spiral binding',job:{...baseJob,quantity:3,material:12,otherUnit:3,minutes:10,selling:150}},{service:'[Sample] Graphic design',job:{...baseJob,quantity:1,minutes:60,hourly:120,selling:300}}];
 changeData(next=>{for(const example of examples)next.sales.push(C.makeSale(example.job,{id:id(),date:today(),service:example.service,serviceId:'custom',customer:'Sample walk-in',notes:'Demo only — delete before using live totals.',sample:true}));next.expenses.push({id:id(),date:today(),category:'[Sample] Subscription',amount:50,notes:'Demo overhead — delete before using live totals.',sample:true});});render();notify('Labeled sample records added. Delete them before using live totals.');
});}
// Delegated actions survive view changes. All interpolated record text is escaped.
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.nav){editingSale=null;$('#main').innerHTML='';navigate(b.dataset.nav);}
 if(b.hasAttribute('data-close'))$('#editor').close();
 if(b.dataset.editSale)guarded(()=>{editingSale=b.dataset.editSale;navigate('calculator');});
 if(b.dataset.deleteSale)guarded(()=>{if(confirm('Permanently delete this sale? Dashboard totals will change.')){changeData(n=>n.sales=n.sales.filter(x=>x.id!==b.dataset.deleteSale));render();notify('Sale deleted.');}});
 if(b.dataset.editExpense)expenseEditor(data.expenses.find(x=>x.id===b.dataset.editExpense));
 if(b.dataset.deleteExpense)guarded(()=>{if(confirm('Permanently delete this overhead expense?')){changeData(n=>n.expenses=n.expenses.filter(x=>x.id!==b.dataset.deleteExpense));render();notify('Expense deleted.');}});
 if(b.dataset.editService)serviceEditor(data.services.find(x=>x.id===b.dataset.editService));
 if(b.dataset.deleteService)guarded(()=>{if(confirm('Remove this service preset? Saved sales and their original costs will not change.')){changeData(n=>n.services=n.services.filter(x=>x.id!==b.dataset.deleteService));render();notify('Service preset removed.');}});
});
window.addEventListener('hashchange',()=>{const next=location.hash.slice(1);if(['dashboard','calculator','sales','settings'].includes(next)&&next!==screen){screen=next;editingSale=null;$('#main').innerHTML='';render();}});
$('#quickBackup').onclick=exportBackup;
render();
