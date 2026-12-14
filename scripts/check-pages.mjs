import {resolveCname,resolveNs} from 'node:dns/promises';
export const DOMAIN='english.zenheart.site';
export const DNS_TARGET='zenheart.github.io';
export async function inspect({token,repository,fetcher=fetch,cnameResolver=resolveCname,nsResolver=resolveNs}={}){
  if(repository!=='zenHeart/learn-english'&&repository!=='zenheart/learn-english')throw Error('Unexpected repository');
  if(!token)throw Error('Read-only Pages token required');
  const response=await fetcher('https://api.github.com/repos/'+repository+'/pages',{headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28'},redirect:'error',signal:AbortSignal.timeout(15000)});
  const config=response.ok?await response.json():null;
  let cname=[],ns=[],dnsError=null;
  try{cname=await cnameResolver(DOMAIN)}catch(e){dnsError=e.code||'DNS lookup failed'}
  try{ns=await nsResolver('zenheart.site')}catch{}
  const normalize=x=>String(x).toLowerCase().replace(/\.$/,'');
  return {httpStatus:response.status,workflow:config?.build_type==='workflow',domainBound:normalize(config?.cname)===DOMAIN,httpsEnforced:config?.https_enforced===true,cnameCorrect:cname.some(x=>normalize(x)===DNS_TARGET),dnsError,nameservers:ns};
}
export function assertReady(s,{requireHttps=false}={}){
  if(s.httpStatus!==200||!s.workflow||!s.domainBound||!s.cnameCorrect||(requireHttps&&!s.httpsEnforced))throw Error('Pages configuration is not ready; review the reported fields. Never publish from repository root/docs or create DNS before binding the custom domain.');
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]){
  const state=await inspect({token:process.env.GH_TOKEN,repository:process.env.GITHUB_REPOSITORY});
  console.log('Pages readiness:',JSON.stringify(state));
  if(process.argv.includes('--require-ready')||process.argv.includes('--require-https'))assertReady(state,{requireHttps:process.argv.includes('--require-https')});
}
