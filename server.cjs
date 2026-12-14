/* Run with node server.cjs; built-in modules only. Local machine only. */
'use strict';
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const allowed=new Map([
 ['/index.html','text/html; charset=utf-8'],['/app.js','text/javascript; charset=utf-8'],
 ['/core.js','text/javascript; charset=utf-8'],['/styles.css','text/css; charset=utf-8'],
 ['/tests/browser.html','text/html; charset=utf-8']
]);
const port=Number(process.env.PORT||8765);
const server=http.createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Cache-Control','no-store');
 res.setHeader('Referrer-Policy','no-referrer');
 // The test harness uses inline JS and an app iframe; app assets are local only.
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'");
 if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,{'Allow':'GET, HEAD'});res.end('Method not allowed');return;}
 let pathname;
 try{pathname=new URL(req.url,'http://127.0.0.1').pathname;}catch{res.writeHead(400);res.end('Bad request');return;}
 if(pathname==='/')pathname='/index.html';
 if(!allowed.has(pathname)){res.writeHead(404);res.end('Not found');return;}
 try{const content=await fs.readFile(path.join(__dirname,pathname.slice(1)));res.writeHead(200,{'Content-Type':allowed.get(pathname)});res.end(req.method==='HEAD'?undefined:content);}
 catch{res.writeHead(500);res.end('Could not read app file');}
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?`Port ${port} is already in use. Stop the other local server first, or set PORT to another value. Browser data is separate for each port.`:e.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>console.log(`PrintLedger is ready: http://127.0.0.1:${port}\nKeep this window open. Press Ctrl+C to stop.`));
