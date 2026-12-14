const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const path=require('node:path');
test('local server serves app, restricts paths and sets safe headers',async()=>{
 const child=spawn(process.execPath,['server.cjs'],{cwd:path.resolve(__dirname,'..'),env:{...process.env,PORT:'18765'},stdio:['ignore','pipe','pipe']});
 try{
  await new Promise((resolve,reject)=>{let ready=false;const timer=setTimeout(()=>reject(Error('Server startup timeout')),5000);child.stdout.on('data',s=>{if(s.toString().includes('PrintLedger')){ready=true;clearTimeout(timer);resolve();}});child.on('exit',code=>{clearTimeout(timer);if(!ready)reject(Error('Server exited '+code));});});
  const page=await fetch('http://127.0.0.1:18765/');assert.equal(page.status,200);assert.match(await page.text(),/PrintLedger/);
  assert.match(page.headers.get('content-security-policy'),/connect-src 'self'/);
  assert.equal((await fetch('http://127.0.0.1:18765/README.md')).status,404);
  assert.equal((await fetch('http://127.0.0.1:18765/core.js')).status,200);
  assert.equal((await fetch('http://127.0.0.1:18765/',{method:'POST'})).status,405);
 }finally{child.kill();}
});
