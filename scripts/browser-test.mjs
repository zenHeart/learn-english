import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {existsSync,readFileSync,writeFileSync,mkdtempSync,mkdirSync,rmSync} from 'node:fs';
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
  await heading('从一句话读懂');
  assert.deepEqual(await evaluate("[...document.querySelectorAll('nav a')].map(a=>a.textContent)"),['首页','句子','知识点','习题']);
  await click('nav a[href="#knowledge"]');await heading('知识点');
  const {cases,nodes}=JSON.parse(readFileSync(join(dist,'content.json'),'utf8'));
  const readings=cases.filter(c=>!c.exampleOf).sort((a,b)=>Date.parse(b.addedAt)-Date.parse(a.addedAt));
  const focus="don't quite land the way they ought to";
  const capture=async name=>{
    if(!process.env.SCREENSHOT_PATH)return;
    const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    writeFileSync(process.env.SCREENSHOT_PATH+'.'+name+'.png',Buffer.from(shot.data,'base64'));
  };
  const search=async q=>evaluate("document.querySelector('.search').value="+JSON.stringify(q)+";document.querySelector('.search').dispatchEvent(new Event('input'))");
  const cards=()=>evaluate("[...document.querySelectorAll('.card-sentence')].map(a=>a.hash)");
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:950,deviceScaleFactor:1,mobile:false});
  assert.equal(await evaluate("document.querySelectorAll('.tree-node').length"),nodes.length);
  await capture('tree');
  await click('.tree-row a[href="#node/syn-word-classes"]');await heading('词类');
  assert(await contains('.sentence-card','She is so happy'));
  await click('nav a[href="#practice"]');await heading('习题');
  assert.equal(await evaluate("document.querySelectorAll('.question').length"),nodes.length);
  await capture('practice');
  for(const [i,n] of nodes.entries()){
    const q='.practice-item:nth-child('+(i+1)+')';
    await click(q+' .choices button:nth-child('+(n.exercise.answer+1)+')');
    assert(await contains(q+' .feedback','正确。'+n.exercise.explanation));
  }
  await search('The printer doesn’t start as quickly as it used to.');
  assert.equal(await evaluate("document.querySelectorAll('.practice-item').length"),1);
  await click('nav a[href="#sentences"]');await heading('句子');
  assert.deepEqual(await cards(),readings.map(c=>'#case/'+c.id));
  await capture('list');
  for(const q of ['Osmani','full generation','don’t quite LAND','动词短语省略']){
    await search(q);
    assert((await cards()).includes('#case/case-expression-effect'),q);
  }
  await search('xyz-nomatch');assert.deepEqual(await cards(),[]);
  await click('.results button');
  await click('.modes button:last-child');
  await click('[data-tag="概括"]');
  assert.deepEqual(await cards(),readings.filter(c=>c.tags.includes('概括')).map(c=>'#case/'+c.id));
  await click('.modes button:first-child');
  await click('a[href="#case/case-expression-effect"]');await heading('读起来还差一点');
  assert.equal(await evaluate("document.querySelector('.reading mark').textContent"),focus);
  assert.equal(await evaluate("document.querySelectorAll('.reading mark').length"),1);
  assert(await evaluate("document.querySelector('.source-line a').hostname==='x.com'"));
  assert.equal(await evaluate("[...document.querySelectorAll('.word-layer .piece-text')].map(x=>x.textContent).join(' ')"),focus);
  assert.equal(await evaluate("document.querySelector('.comparisons').open"),false);
  await click('.comparisons summary');
  assert.equal(await evaluate("document.querySelectorAll('.comparisons details').length"),
    cases.filter(c=>c.exampleOf==='case-expression-effect').length);
  await click('.sentence-stage .toggle:nth-child(3)');
  assert(await contains('.restoration',focus+' [land]'));
  await click('.sentence-stage .toggle:nth-child(2)');
  assert.equal(await evaluate("[...document.querySelectorAll('.case-detail > .sentence-stage .structure-layer .piece-text')].map(x=>x.textContent).join(' ')"),focus);
  await click('.word-layer .piece-button:nth-child(2)');
  assert.equal(await evaluate('document.activeElement.id'),'gap-lex-land-effect');
  assert.equal(await evaluate("document.querySelectorAll('.gap-row input:checked').length"),0);
  await click('#gap-syn-vp-ellipsis');
  await click('nav a[href="#practice"]');await heading('习题');

  await click('.tools input[type=checkbox]');
  await click('.practice-item summary');
  await click('.practice-item a[href="#case/case-expression-effect"]');await heading('读起来还差一点');
  await click('.gap-action a[href="#node/syn-vp-ellipsis"]');await heading('省略');
  assert.deepEqual(await evaluate("[...document.querySelectorAll('.card-sentence')].map(a=>a.hash).sort()"),
    readings.filter(c=>c.diagnostics.some(d=>d.node==='syn-vp-ellipsis')).map(c=>'#case/'+c.id).sort());
  await click('.sentence-card a[href="#case/case-expression-effect"]');await heading('读起来还差一点');
  await click('#gap-syn-vp-ellipsis');
  await evaluate("location.hash='#case/case-ellipsis'");
  await waitFor(()=>evaluate("location.hash==='#case/case-expression-effect'"),'old example link');
  await click('nav a[href="#sentences"]');await heading('句子');

  await click('a[href="#case/case-word-classes"]');await heading('用两句辨认词类');
  assert(await contains('.plain-sentence','She is so happy'));
  await click('.toggle:nth-child(1)');
  assert.equal(await evaluate("document.querySelectorAll('.word-layer .marked-piece').length"),15);
  assert(await contains('.word-layer','代词'));
  await click('.toggle:nth-child(2)');
  assert.equal(await evaluate("document.querySelectorAll('.structure-layer .marked-piece').length"),6);
  assert(await contains('.structure-layer','主语'));
  await click('.word-layer .piece-button');
  assert.equal(await evaluate("document.activeElement.id"),'gap-syn-adjective-adverb');
  await click('#gap-syn-pronoun-role');
  assert(await contains('.gap-action a','代词'));
  await click('nav a[href="#knowledge"]');await heading('知识点');
  await click('.tools input[type=checkbox]');
  assert.equal(await evaluate("document.querySelectorAll('.tree-node.chosen').length"),1);
  assert.equal(await evaluate("document.querySelectorAll('.tree-node.context-node').length"),1);
  await click('.tree-node.chosen a');await heading('代词');
  assert(await contains('.sentence-card','She is so happy'));
  await click('nav a[href="#practice"]');await heading('习题');
  await click('.tools input[type=checkbox]');
  assert.equal(await evaluate("document.querySelectorAll('.question').length"),1);
  await click('.choices button:first-child');
  assert(await contains('.feedback','。'));
  assert.equal(await evaluate('localStorage.length+sessionStorage.length'),0);
  await send('Emulation.setDeviceMetricsOverride',{width:375,height:812,deviceScaleFactor:1,mobile:true});
  await click('nav a[href="#home"]');await heading('从一句话读懂');
  assert(await evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'),'mobile home overflow');
  await click('nav a[href="#sentences"]');await heading('句子');
  assert.equal(await evaluate("document.querySelector('.tag-menu').open"),false);
  await capture('mobile');
  await click('a[href="#case/case-expression-effect"]');await heading('读起来还差一点');
  await click('.toggle:nth-child(3)');
  assert(await evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'),'mobile annotation overflow');
  if(process.env.SCREENSHOT_PATH){const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});writeFileSync(process.env.SCREENSHOT_PATH,Buffer.from(shot.data,'base64'))}
  await send('Emulation.setDeviceMetricsOverride',{width:320,height:700,deviceScaleFactor:1,mobile:true});
  for(const [hash,name] of [['#home','从一句话读懂'],['#sentences','句子'],['#knowledge','知识点'],['#practice','习题'],['#case/case-word-classes','用两句辨认词类'],['#case/case-expression-effect','读起来还差一点']]){
    await evaluate('location.hash='+JSON.stringify(hash));
    await heading(name);
    assert(await evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'),'320px overflow '+hash);
  }
  for(const c of readings.filter(item=>item.focus)){
    await evaluate('location.hash='+JSON.stringify('#case/'+c.id));
    await heading(c.title);
    assert.equal(await evaluate("document.querySelectorAll('.gap-copy p').length"),c.diagnostics.length);
    if(c.focus.start===0&&c.focus.end===c.sentence.length){
      assert.equal(await evaluate("document.querySelectorAll('.case-detail > .source-link').length"),c.refs.length);
      continue;
    }
    assert.equal(await evaluate("document.querySelector('.reading mark').textContent"),c.sentence.slice(c.focus.start,c.focus.end));
    assert.equal(await evaluate("document.querySelector('.reading .passage').textContent"),c.sentence);
    assert.equal(await evaluate("document.querySelectorAll('.source-line a').length"),c.refs.length);
    assert(await evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'),'320px overflow '+c.id);
  }
  await evaluate("location.hash='#node/nonexistent'");await heading('未找到');
  assert.equal(exceptions.length,0,exceptions.join('; '));
  assert.deepEqual(requests.filter(u=>!u.startsWith(base)&&!u.startsWith('blob:')&&!u.startsWith('data:')&&!u.startsWith('about:')),[],'Unexpected external page requests');
  console.log('Browser smoke passed: four routes, explicit gaps, both visual layers, knowledge tree, practice, mobile, storage, missing route, no external page requests.');
}catch(e){console.error(stderr);throw e}
finally{
  if(ws)ws.close();
  if(child){child.kill();await Promise.race([new Promise(resolve=>child.once('exit',resolve)),delay(1500)])}
  server.close();
  try{rmSync(tmp,{recursive:true,force:true})}catch{}
}
