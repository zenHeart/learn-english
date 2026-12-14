import { readFileSync } from 'node:fs';
import { validate } from './validate.mjs';
function testValidator(v,d){
 const clone=()=>JSON.parse(JSON.stringify(d));
const tests=[
 ["internal address",x=>x.nodes[0].explanation="See http://192.168.1.2"],
 ["private path",x=>x.nodes[0].meaning="/Users/example/notes"],
 ["private credential",x=>x.nodes[0].meaning="Bearer "+"x".repeat(30)],
 ["markup",x=>x.nodes[0].examples[0].zh="<img src=x>"],
 ["duplicate example",x=>x.nodes[0].examples[1]=x.nodes[0].examples[0]],
 ["duplicate concept",x=>x.nodes[1].title=" "+x.nodes[0].title],
 ["duplicate options",x=>x.nodes[0].exercise.options[1]=" "+x.nodes[0].exercise.options[0]],
 ["extra field with delimiter",x=>{delete x.nodes[0].constraint; delete x.nodes[0].contrast;x.nodes[0]["constraint,contrast"]="bad"}],
 ["quotation without source",x=>{const c=x.cases.find(c=>c.origin==="attributed-quotation");c.refs=[]}],
 ["unknown root field",x=>x.privateNotes="private"],
 ["unknown case field",x=>x.cases[0].author="someone"],
 ["private visibility",x=>x.cases[0].visibility="private"],
 ["unreviewed origin",x=>x.cases[0].origin="raw"],
 ["dangling reference",x=>x.cases[0].diagnostics[0].node="unknown"],
 ["duplicate id",x=>x.nodes[1].id=x.nodes[0].id],
 ["invalid answer",x=>x.nodes[0].exercise.answer=99],
 ["email",x=>x.cases[0].context="contact user@example.invalid"],
 ["private URL",x=>x.nodes[0].explanation="http://localhost:8080/"],
 ["unapproved source",x=>x.sources[0].url="https://example.com/secret"]
 ];
 for(const [name,mutate] of tests){const x=clone();mutate(x);let rejected=false;try{v(x)}catch{rejected=true}if(!rejected)throw Error("Failed negative test: "+name)}
 return {positive:v(d),negative:tests.length};
}
const data=JSON.parse(readFileSync(new URL('../knowledge/public.json',import.meta.url),'utf8'));
const expanded=structuredClone(data);

expanded.domains.push({id:'future-domain',title:'新增领域',en:'Additional domain',description:'用于验证增量扩展'});
validate(expanded);
console.log(JSON.stringify(testValidator(validate,data),null,2));
