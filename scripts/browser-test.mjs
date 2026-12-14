import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {existsSync,readFileSync,mkdtempSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';

const chrome=[process.env.CHROME_BIN,'/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/usr/bin/chromium','/usr/bin/chromium-browser'].find(p=>p&&existsSync(p));
assert(chrome,'Chrome/Chromium required (set CHROME_BIN)');
assert(typeof WebSocket==='function','Node.js 22+ required');
const dist=fileURLToPath(new URL('../dist/',import.meta.url));
const tmp=mkdtempSync(join(tmpdir(),'english-atlas-'));
const profile=join(tmp,'profile'),downloads=join(tmp,'downloads');
mkdirSync(profile);mkdirSync(downloads);
const types={'index.html':'text/html; charset=utf-8','app.js':'text/javascript; charset=utf-8','styles.css':'text/css; charset=utf-8','content.json':'application/json; charset=utf-8'};
const server=createServer((req,res)=>{
  const name=req.url==='/'?'index.html':req.url.slice(1);
  if(!Object.hasOwn(types,name)){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':types[name],'Cache-Control':'no-store'});
  res.end(readFileSync(join(dist,name)));
});
let child,ws,stderr='';
const requests=[],exceptions=[],pending=new Map();
let seq=0;
const waitFor=async(fn,label,timeout=15000)=>{
  const end=Date.now()+timeout;
  while(Date.now()<end){try{if(await fn())return}catch{}await delay(100)}
  throw Error('Timeout: '+label);
};
try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  const base='http://127.0.0.1:'+server.address().port+'/';
  child=spawn(chrome,['--headless=new','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-component-update','--disable-sync','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
  child.stderr.on('data',x=>{stderr=(stderr+x).slice(-4000)});
  const portfile=join(profile,'DevToolsActivePort');
  await waitFor(()=>existsSync(portfile)||child.exitCode!==null,'Chrome startup');
  assert(existsSync(portfile),'Chrome startup failed: '+stderr);
  const port=readFileSync(portfile,'utf8').split('\n')[0];
  let target;
  await waitFor(async()=>{const result=await fetch('http://127.0.0.1:'+port+'/json/list');target=(await result.json()).find(x=>x.type==='page');return Boolean(target)},'Chrome page');
  ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true})});
  ws.addEventListener('message',event=>{
    const m=JSON.parse(event.data);
    if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}
    if(m.method==='Network.requestWillBeSent')requests.push(m.params.request.url);
    if(m.method==='Runtime.exceptionThrown')exceptions.push(m.params.exceptionDetails.text);
  });
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++seq,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP timeout: '+method))},10000);
    pending.set(id,{resolve,reject,timer});ws.send(JSON.stringify({id,method,params}));
  });
  const evaluate=async expression=>{
    const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
    if(r.exceptionDetails)throw Error('Browser expression failed: '+expression);
    return r.result.value;
  };
  const contains=async(selector,text)=>Boolean(await evaluate('document.querySelector('+JSON.stringify(selector)+')?.textContent.includes('+JSON.stringify(text)+')'));
  const heading=text=>waitFor(()=>contains('h1',text),'heading '+text);
  const click=async selector=>{assert(await evaluate('Boolean(document.querySelector('+JSON.stringify(selector)+'))'),'missing '+selector);await evaluate('document.querySelector('+JSON.stringify(selector)+').click()')};
  await send('Network.enable');await send('Runtime.enable');await send('Page.enable');
  await send('Page.navigate',{url:base});
  await heading('从一句不理解的话');
  await click('nav a[href="#map"]');await heading('语言知识地图');
  await evaluate("document.querySelector('input[type=search]').value='lex-land-effect';document.querySelector('input[type=search]').dispatchEvent(new Event('input',{bubbles:true}))");
  assert.equal(await evaluate("document.querySelectorAll('.card').length"),1);
  assert(await contains('.card h3','land'));
  await evaluate("document.querySelector('input[type=search]').value='';document.querySelector('select').value='sound';document.querySelector('select').dispatchEvent(new Event('change',{bubbles:true}))");
  assert(await contains('.empty','没有匹配'));
  await click('nav a[href="#cases"]');await heading('理解案例');
  await click('a[href="#case/case-expression-effect"]');await heading('认识单词');
  assert.equal(await evaluate("document.querySelectorAll('.diagnostic').length"),6);
  await click('.diagnostic a[href="#node/lex-land-effect"]');await heading('land');
  await click('.choices button:nth-child(1)');assert(await contains('.feedback','再想一想'));
  await click('.choices button:nth-child(2)');assert(await contains('.feedback','正确'));
  await click('nav a[href="#practice"]');await heading('迁移练习');
  assert.equal(await evaluate("document.querySelectorAll('.question').length"),6);
  await click('nav a[href="#capture"]');await heading('记录一个知识缺口');
  await click('main button');assert(await contains('main p[aria-live]','请先填写'));
  await send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
  await evaluate("document.querySelector('#sentence').value='The ending did not land.'");
  await click('main button');
  const draft=join(downloads,'english-gap-draft.json');
  await waitFor(()=>existsSync(draft),'private draft download');
  const exported=JSON.parse(readFileSync(draft,'utf8'));
  assert.equal(exported.status,'private-draft');assert.equal(exported.visibility,'private');assert.equal(exported.sentence,'The ending did not land.');
  await click('main button.secondary');assert.equal(await evaluate("document.querySelector('#sentence').value"),'');
  assert.equal(await evaluate('localStorage.length+sessionStorage.length'),0);
  await send('Emulation.setDeviceMetricsOverride',{width:375,height:812,deviceScaleFactor:1,mobile:true});
  await click('nav a[href="#home"]');await heading('从一句不理解的话');
  assert(await evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'),'mobile horizontal overflow');
  await evaluate("location.hash='#node/nonexistent'");await heading('未找到');
  assert.equal(exceptions.length,0,exceptions.join('; '));
  assert.deepEqual(requests.filter(u=>!u.startsWith(base)&&!u.startsWith('blob:')&&!u.startsWith('data:')&&!u.startsWith('about:')),[],'Unexpected external page requests');
  console.log('Browser smoke passed: home, map, search, empty domain, case links, quiz feedback, practice, private download, storage, mobile, missing route, no external page requests.');
}catch(e){console.error(stderr);throw e}
finally{
  if(ws)ws.close();
  if(child){child.kill();await Promise.race([new Promise(resolve=>child.once('exit',resolve)),delay(1500)])}
  server.close();
  try{rmSync(tmp,{recursive:true,force:true})}catch{}
}
