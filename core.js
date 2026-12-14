/* Shared, dependency-free financial rules. */
(function(root){
'use strict';
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
function nonnegative(value,label){
 const n=Number(value??0);
 if(!Number.isFinite(n)||n<0||n>1e9) throw Error(label+' must be a number between 0 and 1 billion.');
 return n;
}
function calculate(job){
 const q=nonnegative(job.quantity,'Quantity');
 if(q<=0) throw Error('Quantity must be greater than zero.');
 const pages=job.printing?nonnegative(job.pages??1,'Pages'):1;
 if(job.printing&&(!Number.isInteger(q)||!Number.isInteger(pages)||pages<1)) throw Error('Printing copies and pages must be positive whole numbers.');
 const sides=job.printing?q*pages:0;
 const sheets=job.printing?q*Math.ceil(pages/(job.duplex?2:1)):0;
 const breakdown={
  materials:round((job.printing?sheets:q)*nonnegative(job.material,'Material cost')),
  ink:round(sides*nonnegative(job.ink,'Ink cost')),
  otherMaterials:round(q*nonnegative(job.otherUnit,'Other materials')),
  labor:round(nonnegative(job.minutes,'Minutes')/60*nonnegative(job.hourly,'Hourly rate')),
  machine:round(nonnegative(job.machine,'Machine cost')),
  expenses:round(nonnegative(job.expenses,'Job expenses'))
 };
 const cost=round(Object.values(breakdown).reduce((a,b)=>a+b,0));
 const percent=nonnegative(job.percent,'Pricing percentage');
 if(job.mode==='margin'&&percent>=100) throw Error('Target margin must be below 100%.');
 const price=job.mode==='manual'?round(nonnegative(job.selling,'Selling price')):round(job.mode==='margin'?cost/(1-percent/100):cost*(1+percent/100));
 const discount=round(nonnegative(job.discount,'Discount'));
 if(discount>price) throw Error('Discount cannot exceed the selling price.');
 const final=round(price-discount),profit=round(final-cost);
 if(!Number.isFinite(cost)||cost>1e12||price>1e12) throw Error('Job amount is too large.');
 return {sheets,sides,breakdown,cost,price,discount,final,profit,margin:final?profit/final*100:0};
}
function makeSale(job,meta){
 return {...meta,job:JSON.parse(JSON.stringify(job)),result:calculate(job)};
}
function summarize(sales,expenses,start,end){
 const within=x=>x.date>=start&&x.date<=end;
 const rows=sales.filter(within),overhead=round(expenses.filter(within).reduce((a,x)=>a+x.amount,0));
 const revenue=round(rows.reduce((a,x)=>a+x.result.final,0)),cost=round(rows.reduce((a,x)=>a+x.result.cost,0));
 const byService=new Map();
 for(const x of rows) byService.set(x.service,round((byService.get(x.service)||0)+x.result.final));
 return {sales:revenue,cost,gross:round(revenue-cost),overhead,net:round(revenue-cost-overhead),count:rows.length,services:[...byService].map(([name,revenue])=>({name,revenue})).sort((a,b)=>b.revenue-a.revenue)};
}
function validDate(s){
 return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
}
function validateData(data){
 if(!data||data.version!==1) throw Error('Unsupported backup version.');
 if(typeof data.currency!=='string'||!/^[A-Z]{3}$/.test(data.currency)) throw Error('Currency must be a three-letter code.');
 try{new Intl.NumberFormat('en',{style:'currency',currency:data.currency});}catch{throw Error('Invalid currency.');}
 const text=(s,max=5000)=>typeof s==='string'&&s.length<=max;
 for(const key of ['services','sales','expenses']){
  if(!Array.isArray(data[key])||data[key].length>50000) throw Error('Invalid '+key+' list.');
  const ids=new Set();
  for(const row of data[key]){
   if(!row||!text(row.id,100)||!row.id||ids.has(row.id)) throw Error('Invalid or duplicate ID.');
   ids.add(row.id);
   if(key==='services'){
    if(!text(row.name,100)||!row.name.trim()) throw Error('Service name is required.');
    calculate(row.defaults||{});
   }else{
    if(!validDate(row.date)) throw Error('Invalid record date.');
    if(!text(row.notes)) throw Error('Invalid notes.');
    if(key==='sales'){
     if(!text(row.service,100)||!row.service.trim()||!text(row.customer,200)) throw Error('Invalid sale details.');
     const result=calculate(row.job||{});
     if(!row.result||Object.keys(result).some(k=>k==='breakdown'?Object.keys(result.breakdown).some(b=>result.breakdown[b]!==row.result.breakdown?.[b]):result[k]!==row.result[k])) throw Error('Sale totals do not match stored costs.');
    }else{
     if(!text(row.category,100)||!row.category.trim()||typeof row.amount!=='number') throw Error('Invalid Expense.');
     nonnegative(row.amount,'Expense');
     if(round(row.amount)!==row.amount) throw Error('Expense must have at most two decimals.');
    }
   }
  }
 }
 return JSON.parse(JSON.stringify(data));
}
const api={round,calculate,makeSale,summarize,validDate,validateData};
if(typeof module!=='undefined') module.exports=api; else root.Ledger=api;
})(typeof window!=='undefined'?window:globalThis);
