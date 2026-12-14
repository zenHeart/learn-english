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
 ["reading without focus",x=>x.cases[0].focus=null],
 ["missing explanation",x=>x.cases[0].focus.notes.pop()],
 ["duplicate tag",x=>x.cases[0].tags.push(x.cases[0].tags[0])],
 ["invalid timeline date",x=>x.cases[0].addedAt="yesterday"],
 ["cross domain parent",x=>x.nodes[0].parent="syn-word-classes"],
 ["orphan node",x=>x.nodes.push({...x.nodes[0],id:"unused",title:"未关联"})],
 ["focus outside passage",x=>x.cases[0].focus.start=-1],
 ["annotation leaks into context",x=>x.cases[0].annotations.at(-1).end=x.cases[0].sentence.length],
 ["structure outside focus",x=>x.cases[0].structure.at(-1).end=x.cases[0].sentence.length],
 ["example as its own parent",x=>x.cases[1].exampleOf=x.cases[1].id],
 ["example without parent record",x=>x.cases[1].exampleOf="missing"],
 ["analysis without diagnostic",x=>x.cases[0].focus.notes[0].node="lex-majority"],
 ["annotation outside sentence",x=>x.cases[0].annotations[0].end=9999],
 ["unknown annotation node",x=>x.cases[0].annotations[0].node="unknown"],
 ["parent cycle",x=>{x.nodes.find(n=>n.id==="syn-word-classes").parent="syn-pronoun-role"}],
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
const sample=data.cases.find(c=>c.id==='case-word-classes');
const expected=[['Wow','感叹词'],['The','限定词'],['beautiful','形容词'],['girl','名词'],['runs','动词'],['quickly','副词'],['in','介词'],['and','连词'],['She','代词'],['is','动词'],['so','副词'],['happy','形容词']];
for(const [word,label] of expected){if(!sample.annotations.some(a=>sample.sentence.slice(a.start,a.end)===word&&a.label===label))throw Error('Incorrect word class: '+word)}
if(new Set(sample.annotations.map(a=>a.label)).size!==9)throw Error('The sentence group must cover nine word classes');
for(const c of data.cases){if(!c.structure.length)throw Error('Missing sentence structure: '+c.id)}
console.log(JSON.stringify(testValidator(validate,data),null,2));
