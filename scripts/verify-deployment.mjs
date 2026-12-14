import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {DOMAIN} from './check-pages.mjs';
const files=['index.html','styles.css','app.js','content.json'];
const hash=b=>createHash('sha256').update(b).digest('hex');
export async function verify({fetcher=fetch,readAsset=name=>readFile(new URL('../dist/'+name,import.meta.url)),revision=process.env.GITHUB_SHA||'local'}={}){
  const base='https://'+DOMAIN+'/';
  for(const file of files){
    const url=new URL(file==='index.html'?'':file,base);
    url.searchParams.set('release',revision);
    const r=await fetcher(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
    assert.equal(r.status,200,'Expected HTTP 200: '+file);
    assert.equal(hash(Buffer.from(await r.arrayBuffer())),hash(await readAsset(file)),'Published bytes differ: '+file);
    console.log('HTTPS and exact bytes verified:',file);
  }
  for(const path of ['_draft/difficult.md','_draft/expression.md','docs/ipa-guide.md','curriculum.json','knowledge/public.json','AGENTS.md','.git/config']){
    const r=await fetcher(new URL(path,base),{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
    assert([404,410].includes(r.status),'Nonpublic path reachable: '+path+' (HTTP '+r.status+')');
  }
  console.log('Public site matches all four reviewed artifacts; sampled nonpublic paths unavailable.');
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
  // Allow bounded propagation retries; failures must leave the production gate red.
  for(let i=0;i<12;i++){
    try{await verify();break}catch(e){if(i===11)throw e;console.warn('Online verification attempt '+(i+1)+' failed:',e.message);await delay(15000)}
  }
}
