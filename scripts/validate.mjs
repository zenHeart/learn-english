export function validate(d){
 const fail=m=>{throw Error(m)};
 const object=(v,keys,label)=>{if(!v||typeof v!=="object"||Array.isArray(v)||Object.keys(v).sort().join(",")!==keys.split(" ").sort().join(","))fail("Invalid fields: "+label)};
 const str=(v,label)=>{if(typeof v!=="string"||!v.trim()||v.length>8000)fail("Invalid text: "+label);if(/[<>]/.test(v)||/(?:[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|(?:sk|ghp|github_pat|xoxb)[_-][A-Za-z0-9_-]{12,}|Bearer\s+[A-Za-z0-9._-]{20,}|BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY|https?:\/\/(?:localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+|192\.168\.\d+\.\d+|[^/\s]+\.local)(?:[/:]|$)|(?:\/Users\/|[A-Z]:\\\\Users\\\\)|\b\d{3}[- ]\d{3}[- ]\d{4}\b|\b1[3-9]\d{9}\b)/i.test(v))fail("Possible sensitive text: "+label)};
 const arr=(v,label,min=1)=>{if(!Array.isArray(v)||v.length<min)fail("Invalid list: "+label)};
 const ids=(v,label)=>{arr(v,label);const seen=new Set();for(const item of v){str(item.id,label);if(!/^[a-z][a-z0-9-]*$/.test(item.id)||seen.has(item.id))fail("Invalid or duplicate id: "+label);seen.add(item.id)}return seen};
 const refs=(v,set,label,min=1)=>{arr(v,label,min);if(new Set(v).size!==v.length||v.some(x=>!set.has(x)))fail("Broken/duplicate reference: "+label)};
 const textFields=(o,fields,label)=>fields.split(" ").forEach(k=>str(o[k],label+"."+k));
 const exercise=(e,label)=>{object(e,"prompt options answer explanation",label);textFields(e,"prompt explanation",label);arr(e.options,label,2);e.options.forEach(x=>str(x,label));if(new Set(e.options.map(x=>x.trim().toLowerCase())).size!==e.options.length)fail("Duplicate options: "+label);if(!Number.isInteger(e.answer)||e.answer<0||e.answer>=e.options.length||new Set(e.options).size!==e.options.length)fail("Invalid answer: "+label)};
 object(d,"version domains sources nodes cases","root");if(d.version!==1)fail("Unsupported version");
 const ds=ids(d.domains,"domains"),ss=ids(d.sources,"sources"),ns=ids(d.nodes,"nodes");const cases=ids(d.cases,"cases");
 const uniqueTitles=(items,label)=>{const seen=new Set();for(const item of items){const key=item.title.trim().toLowerCase();if(seen.has(key))fail("Duplicate title: "+label);seen.add(key)}};
 uniqueTitles(d.domains,"domains");uniqueTitles(d.nodes,"nodes");uniqueTitles(d.cases,"cases");
 for(const x of d.domains){object(x,"id title en description","domain");textFields(x,"title en description",x.id)}
 for(const s of d.sources){object(s,"id title url","source");textFields(s,"title url",s.id);if(!["https://x.com/addyosmani/status/2130198795678015606","https://threadnavigator.com/thread/2130198795678015606/"].includes(s.url)&&!/^https:\/\/(?:dictionary\.cambridge\.org|doi\.org|book\.coe\.int|liamrosen\.com)\/[A-Za-z0-9._~:/-]+$/.test(s.url))fail("Unapproved source URL: "+s.id)}
 for(const n of d.nodes){object(n,"id domain title form meaning explanation constraint contrast examples related refs exercise visibility parent","node");if(n.visibility!=="public"||!ds.has(n.domain))fail("Nonpublic or invalid domain");textFields(n,"title form meaning explanation constraint contrast",n.id);arr(n.examples,n.id,2);const exampleTexts=new Set();for(const e of n.examples){object(e,"en zh","example");textFields(e,"en zh",n.id);const key=e.en.trim().toLowerCase();if(exampleTexts.has(key))fail("Duplicate example: "+n.id);exampleTexts.add(key)}refs(n.related,ns,n.id,0);if(n.related.includes(n.id))fail("Self relation");if(n.parent!==null&&(!ns.has(n.parent)||n.parent===n.id))fail("Invalid parent: "+n.id);refs(n.refs,ss,n.id);exercise(n.exercise,n.id)}
 for(const n of d.nodes){const seen=new Set([n.id]);let parent=n.parent;while(parent!==null){if(seen.has(parent))fail("Parent cycle: "+n.id);seen.add(parent);parent=d.nodes.find(x=>x.id===parent).parent}}
 for(const c of d.cases){object(c,"id title sentence meaning context diagnostics exercise origin visibility refs annotations structure exampleOf focus"+(c.exampleOf===null?" tags addedAt":""),"case");
  if(c.exampleOf===null){
   if(!c.focus)fail("Missing reading focus: "+c.id);
   str(c.addedAt,"addedAt");
   if(!/^\d{4}-\d{2}-\d{2}T.*(Z|[+-]\d{2}:\d{2})$/.test(c.addedAt)||!Number.isFinite(Date.parse(c.addedAt)))fail("Invalid timestamp");
   arr(c.tags,"tags");
   c.tags.forEach(t=>str(t,"tag"));
   if(c.tags.some(t=>t.trim()!==t)||new Set(c.tags).size!==c.tags.length)fail("Invalid tags");
  }
  const parent=d.cases.find(x=>x.id===c.exampleOf);
  if(c.exampleOf!==null&&(!cases.has(c.exampleOf)||parent.exampleOf!==null||c.origin!=="original-example"||c.focus!==null))fail("Invalid example parent: "+c.id);
  let segment=c.sentence;
  if(c.focus!==null){
   object(c.focus,"start end restored notes","focus");
   const {start,end,restored,notes}=c.focus;
   if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>c.sentence.length)fail("Invalid focus: "+c.id);
   segment=c.sentence.slice(start,end);
   str(segment,c.id);
   if(restored!==null)str(restored,"restored");
   arr(notes,"notes");
   for(const note of notes){object(note,"node text","note");str(note.text,"note")}
   if(notes.length!==c.diagnostics.length)fail("Missing diagnostic explanation");
   refs(notes.map(n=>n.node),new Set(c.diagnostics.map(d=>d.node)),c.id);
  }
  if(c.visibility!=="public"||!new Set(["original-example","attributed-quotation"]).has(c.origin))fail("Unapproved case origin/visibility");textFields(c,"title sentence meaning context",c.id);if(!Array.isArray(c.annotations))fail("Invalid annotations: "+c.id);let last=0;for(const a of c.annotations){object(a,"start end label node","annotation");str(a.label,c.id);if(!Number.isInteger(a.start)||!Number.isInteger(a.end)||a.start<last||a.end<=a.start||a.end>segment.length)fail("Invalid span: "+c.id);if(a.node!==null&&!ns.has(a.node))fail("Invalid annotation node: "+c.id);last=a.end}if(!Array.isArray(c.structure))fail("Invalid structure: "+c.id);let prior=0;for(const part of c.structure){object(part,"start end label","structure");str(part.label,c.id);if(!Number.isInteger(part.start)||!Number.isInteger(part.end)||part.start<prior||part.end<=part.start||part.end>segment.length)fail("Invalid structure span: "+c.id);prior=part.end}arr(c.diagnostics,c.id);for(const x of c.diagnostics){object(x,"node question","diagnostic");str(x.question,c.id)}refs(c.diagnostics.map(x=>x.node),ns,c.id);if(c.annotations.some(a=>a.node!==null&&!c.diagnostics.some(x=>x.node===a.node)))fail("Annotation outside gaps: "+c.id);refs(c.refs,ss,c.id,0);if(c.origin==="attributed-quotation"&&c.refs.length===0)fail("Quotation needs source: "+c.id);exercise(c.exercise,c.id)}
 const byId=new Map(d.nodes.map(n=>[n.id,n]));
 const used=new Set();
 for(const c of d.cases.filter(c=>!c.exampleOf)){
  for(const {node} of c.diagnostics){
   let n=byId.get(node);
   while(n){
    used.add(n.id);
    const parent=byId.get(n.parent);
    if(parent&&parent.domain!==n.domain)fail("Parent outside domain: "+n.id);
    n=parent;
   }
  }
 }
 if(used.size!==ns.size)fail("Knowledge point without a reading");
 return {domains:ds.size,nodes:ns.size,cases:d.cases.length,sources:ss.size}
}
