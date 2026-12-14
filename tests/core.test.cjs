const {test}=require('node:test');
const assert=require('node:assert/strict');
let core={}; try {core=require('../core.js');} catch {}
test('100 cost with 30% markup gives 130',()=>{
 assert.equal(typeof core.calculate,'function');
 assert.equal(core.calculate({quantity:1,material:100,mode:'markup',percent:30}).price,130);
});
test('duplex costs sheets separately from printed sides and whole-job charges',()=>{
 const r=core.calculate({quantity:3,printing:true,pages:5,duplex:true,material:2,ink:1,otherUnit:0.5,minutes:30,hourly:60,machine:5,expenses:10,mode:'manual',selling:100,discount:5});
 assert.equal(r.sheets,9); assert.equal(r.sides,15);
 assert.equal(r.cost,79.5); assert.equal(r.final,95); assert.equal(r.profit,15.5);
 assert.throws(()=>core.calculate({quantity:1.5,printing:true,pages:1}),/whole/);
 assert.throws(()=>core.calculate({quantity:0}),/Quantity/);
});
test('target margin differs from markup and invalid or zero sales are safe',()=>{
 assert.equal(core.calculate({quantity:1,material:100,mode:'margin',percent:30}).price,142.86);
 for(const percent of [100,101]) assert.throws(()=>core.calculate({quantity:1,mode:'margin',percent}),/100/);
 assert.equal(core.calculate({quantity:0.5,material:100,mode:'manual',selling:0}).margin,0);
 assert.throws(()=>core.calculate({quantity:1,mode:'manual',selling:10,discount:11}),/Discount/);
 assert.throws(()=>core.calculate({quantity:1,material:-1}),/Material/);
});
test('sales snapshot original job and date-filtered totals subtract overhead once',()=>{
 assert.equal(typeof core.makeSale,'function');
 const job={quantity:1,material:100,mode:'manual',selling:150};
 const sale=core.makeSale(job,{id:'sale1',date:'2026-11-12',service:'Printing',customer:'',notes:''});
 job.material=999;
 assert.equal(sale.job.material,100); assert.equal(sale.result.cost,100);
 const totals=core.summarize([sale,{...sale,id:'sale2',date:'2026-11-13'}],[{date:'2026-11-12',amount:20},{date:'2026-11-13',amount:999}],'2026-11-12','2026-11-12');
 assert.deepEqual({sales:totals.sales,cost:totals.cost,gross:totals.gross,overhead:totals.overhead,net:totals.net,count:totals.count},{sales:150,cost:100,gross:50,overhead:20,net:30,count:1});
 assert.deepEqual(totals.services,[{name:'Printing',revenue:150}]);
 assert.equal(core.summarize([],[],'2026-01-01','2026-01-01').net,0);
});
test('backup roundtrip validates shape, dates, unique IDs and recalculates financial results',()=>{
 assert.equal(typeof core.validateData,'function');
 const data={version:1,currency:'PHP',services:[{id:'s1',name:'Custom',defaults:{quantity:1,mode:'markup',percent:30}}],sales:[core.makeSale({quantity:1,material:100,mode:'markup',percent:30},{id:'x1',date:'2026-11-12',service:'Custom',customer:'',notes:''})],expenses:[{id:'e1',date:'2026-11-12',category:'Rent',amount:20,notes:''}]};
 assert.deepEqual(core.validateData(JSON.parse(JSON.stringify(data))),data);
 assert.throws(()=>core.validateData({...data,version:9}),/version/);
 assert.throws(()=>core.validateData({...data,sales:[{...data.sales[0],date:'2026-02-30'}]}),/date/);
 assert.throws(()=>core.validateData({...data,services:[data.services[0],data.services[0]]}),/ID/);
 assert.throws(()=>core.validateData({...data,sales:[{...data.sales[0],result:{...data.sales[0].result,cost:999}}]}),/match/);
 assert.throws(()=>core.validateData({...data,expenses:[{...data.expenses[0],amount:-1}]}),/Expense/);
});
