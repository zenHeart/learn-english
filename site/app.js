'use strict';
const root=document.querySelector('#main');
document.querySelector('.skip').onclick=e=>{e.preventDefault();root.focus()};
const selected=new Set();
const layers={words:false,structure:false};

const wordKinds={'差一点':'adverb','产生效果':'verb','引出标准':'conjunction','用词和句式':'pronoun','本应':'state','感叹词':'interjection','限定词':'determiner','形容词':'adjective','名词':'noun','动词':'verb','副词':'adverb','介词':'preposition','连词':'conjunction','代词':'pronoun'};
const partKinds={'实际读感':'action','预期读感':'place','主语':'subject','动作与方式':'action','地点':'place','并列动作':'coordination','指代主语':'subject','状态':'state','动作与程度':'action','动作':'action','预期方式':'place','认知与程度':'action','原因从句':'place','场景限定':'place','观点框架':'action','核心比喻':'state','补充说明':'place','并列结果':'coordination','方式':'place'};
let data,readings,nodes,domains,sources;
const el=(tag,value,cls)=>{const x=document.createElement(tag);if(value!==undefined)x.textContent=value;if(cls)x.className=cls;return x};
const append=(p,...children)=>{p.append(...children);return p};
const link=(value,href,cls)=>{const x=el('a',value,cls);x.href=href;return x};
const heading=(name,intro)=>append(el('div',undefined,'page-heading'),el('h1',name),el('p',intro,'lead'));
const section=(name,intro)=>append(el('div',undefined,'section-heading'),el('h2',name),el('p',intro,'small'));
const nodeLink=n=>link(n.title,'#node/'+n.id);

function focusText(c) {
  return c.focus ? c.sentence.slice(c.focus.start, c.focus.end) : c.sentence;
}
function partial(c) {
  return c.focus && (c.focus.start > 0 || c.focus.end < c.sentence.length);
}
const library = {query:'', tag:'', mode:'时间轴'};
const normalize = s => s.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();
const dateFormat = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',year:'numeric',month:'long',day:'numeric'});
const timeFormat = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function button(label, handler, cls='filter') {
  const b=el('button',label,cls);
  b.type='button';
  b.addEventListener('click',handler);
  return b;
}
function search(placeholder, value, update) {
  const input=el('input',undefined,'search');
  input.type='search';
  input.placeholder=placeholder;
  input.setAttribute('aria-label',placeholder);
  input.value=value;
  input.addEventListener('input',()=>update(input.value));
  return input;
}
function tagsFor(c) {
  return append(el('div',undefined,'tags'),...c.tags.map(tag=>{
    const a=link(tag,'#sentences','tag-link');
    a.addEventListener('click',event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey)return;
      Object.assign(library,{query:'',mode:'时间轴',tag});
      if(location.hash==='#sentences') render();
    });
    return a;
  }));
}
function sentenceCard(c) {
  const card=el('article',undefined,'sentence-card');
  const title=link(focusText(c),'#case/'+c.id,'card-sentence');
  title.lang='en';
  const body=append(el('div',undefined,'entry'),title,el('p',c.title,'card-title'),tagsFor(c));
  if(c.refs.length)body.append(sourceLink(c.refs[0]));
  const stamp=el('time',timeFormat.format(new Date(c.addedAt)));
  stamp.dateTime=c.addedAt;
  stamp.title=dateFormat.format(new Date(c.addedAt));
  return append(card,stamp,body);
}
function matches(c,q) {
  const text=normalize([c.sentence,c.title,c.context,c.meaning,...c.tags,...c.refs.map(id=>sources.get(id).title),
    ...c.diagnostics.flatMap(d=>[d.question,nodes.get(d.node).title,nodes.get(d.node).form]),
    ...(c.focus?.notes.map(n=>n.text)??[])].join(' '));
  return normalize(q).split(' ').every(word=>text.includes(word));
}
function sentencesView() {
  const results=el('div',undefined,'results');
  const filters=el('div',undefined,'tag-filters');
  const count=el('p',undefined,'small');
  count.setAttribute('role','status');
  const input=search('搜索原文、作者、标签或知识点',library.query,value=>{library.query=value; refresh()});
  const modes=el('div',undefined,'modes');
  for(const name of ['时间轴','按标签'])modes.append(button(name,()=>{
    library.mode=name;library.tag='';refresh();
  }));
  function refresh(){
    for(const b of modes.children)b.setAttribute('aria-pressed',String(b.textContent===library.mode));
    const found=readings.filter(c=>matches(c,library.query));
    const list=found.filter(c=>!library.tag||c.tags.includes(library.tag));
    count.textContent=list.length+' 条阅读'+(library.tag?' · '+library.tag:'');
    results.replaceChildren();
    if(!list.length){
      results.append(el('p','没有匹配的阅读记录。'),button('清除筛选',()=>{
        library.query=input.value='';library.tag='';refresh();input.focus();
      }));
    }
    const clusters=new Map();
    for(const c of list){
      const keys=library.mode==='时间轴'?[dateFormat.format(new Date(c.addedAt))]:library.tag?[library.tag]:c.tags;
      for(const key of keys){
        if(!clusters.has(key))clusters.set(key,[]);
        clusters.get(key).push(c);
      }
    }
    for(const [key,items] of clusters){
      results.append(append(el('section',undefined,'cluster'),el('h2',key),
        library.mode==='时间轴'
          ? append(el('div',undefined,'timeline'),...items.map(sentenceCard))
          : append(el('ul',undefined,'compact-list'),...items.map(c=>append(el('li'),
            link(focusText(c),'#case/'+c.id,'card-sentence'),el('span',c.title,'small'))))));
    }
    for(const b of filters.children)b.setAttribute('aria-pressed',String(b.dataset.tag===library.tag));
  }
  const tags=[...new Set(readings.flatMap(c=>c.tags))];
  for(const tag of ['',...tags]){
    const size=readings.filter(c=>!tag||c.tags.includes(tag)).length;
    const b=button((tag||'全部')+'  '+size,()=>{library.tag=tag===library.tag?'':tag;refresh()});
    b.dataset.tag=tag;
    filters.append(b);
  }
  const menu=append(el('details',undefined,'tag-menu'),el('summary','筛选标签'),filters);
  menu.open=!matchMedia('(max-width:800px)').matches;
  root.append(append(el('div',undefined,'title-row'),el('h1','句子'),modes),
    append(el('div',undefined,'library'),input,menu,append(el('section',undefined,'stream'),count,results)));
  refresh();
}
function sourceLink(id) {
  const source = sources.get(id);
  const a = link(source.title, source.url, 'source-link');
  a.rel = 'noreferrer';
  a.target = '_blank';
  return a;
}
function passageView(c) {
  const reading = el('section', undefined, 'reading');
  const quote = el(c.origin === 'attributed-quotation' ? 'blockquote' : 'p', undefined, 'passage');
  quote.lang = 'en';
  if (c.origin === 'attributed-quotation') quote.cite = sources.get(c.refs[0]).url;
  const {start, end} = c.focus;
  quote.append(c.sentence.slice(0, start), el('mark', focusText(c)), c.sentence.slice(end));
  if (c.refs.length) reading.append(append(el('div', undefined, 'source-line'), ...c.refs.map(sourceLink)));
  const kind = c.origin === 'attributed-quotation' ? '原文' : '原创例句';
  reading.append(el('span', kind, 'group-label'), quote);
  return reading;
}
function annotationStage(c) {
  const stage = el('section', undefined, 'sentence-stage');
  const controls = el('div', undefined, 'layer-controls');
  const result = el('div', undefined, 'layer-result');
  const text = focusText(c);
  const options = [
    ['words', partial(c) ? '关键表达' : '词性与表达', c.annotations, 'word-layer'],
    ['structure', partial(c) ? '片段结构' : '句子成分', c.structure, 'structure-layer']
  ];
  const switches = partial(c) ? {words:true, structure:false, restore:false} : c.exampleOf ? {...layers} : layers;
  function refresh() {
    result.replaceChildren();
    if (!switches.words && !switches.structure) result.append(el('p', text, 'plain-sentence'));
    for (const [key, label, spans, cls] of options) {
      if (switches[key]) {
        const row = markedSentence({sentence:text}, spans, cls);
        result.append(append(el('div', undefined, 'annotation-layer'), el('h3', label), row));
      }
    }
    if (switches.restore) {
      result.append(append(el('p', undefined, 'restoration'), text + ' ',
        el('strong', '[' + c.focus.restored + ']')));
    }
  }
  function addToggle(key, label) {
    const button = el('button', label, 'toggle');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(switches[key]));
    button.addEventListener('click', () => {
      switches[key] = !switches[key];
      button.setAttribute('aria-pressed', String(switches[key]));
      refresh();
    });
    controls.append(button);
  }
  for (const [key, label] of options) addToggle(key, label);
  if (c.focus?.restored) addToggle('restore', '补全省略');
  stage.append(controls, result);
  if (c.focus && c.annotations.some(a=>a.node)) stage.append(el('p','点带下划线的词块，查看它在这句话里的作用。','small'));
  refresh();
  return stage;
}
function quiz(q){const wrap=el('section',undefined,'question'),choices=el('div',undefined,'choices'),feedback=el('p','先自己判断，再选择答案。','feedback');feedback.setAttribute('aria-live','polite');const buttons=q.options.map((option,i)=>{const b=el('button',option);b.type='button';b.setAttribute('aria-pressed','false');b.addEventListener('click',()=>{buttons.forEach((x,j)=>x.setAttribute('aria-pressed',String(i===j)));feedback.textContent=(i===q.answer?'正确。':'再想一想。')+q.explanation});choices.append(b);return b});return append(wrap,el('h3','试着迁移到新句子'),el('p',q.prompt),choices,feedback)}
function home(){
  const latest=readings[0];
  root.append(heading('从一句话读懂一个用法','读原文，找出卡住的地方，再用新句子检验理解。'),
    append(el('section',undefined,'featured'),el('span','最近收录','kicker'),
      link(focusText(latest),'#case/'+latest.id,'hero-sentence'),el('p',latest.title),tagsFor(latest)),
    append(el('div',undefined,'overview'),link(readings.length+' 条阅读','#sentences'),link(nodes.size+' 个知识点','#knowledge'),link(nodes.size+' 道专项练习','#practice')),
    section('继续阅读','按收录时间排列'),append(el('div',undefined,'timeline'),...readings.slice(1,4).map(sentenceCard)),
    link('浏览全部句子','#sentences','button'));
}
function markedSentence(c,spans,layer){const line=el('div',undefined,'marked-sentence '+layer);let cursor=0,lastPiece=null;const gap=text=>{if(!text)return;const mark=text.match(/^([.!?])(?:\s+|$)/);if(mark&&lastPiece){lastPiece.querySelector('.piece-text').textContent+=mark[1];const breakAfter=mark[0].length>1;text=text.slice(mark[1].length).trimStart();if(breakAfter)line.append(el('br'))}if(text)line.append(document.createTextNode(text))};for(const span of spans){if(span.start>cursor)gap(c.sentence.slice(cursor,span.start));const kind=(layer==='word-layer'?wordKinds:partKinds)[span.label]||'neutral';const piece=append(el('span',undefined,'marked-piece kind-'+kind),el('span',span.label,'piece-label'),el('span',c.sentence.slice(span.start,span.end),'piece-text'));if(span.node){const button=el('button',undefined,'piece-button');button.type='button';button.setAttribute('aria-label',`${c.sentence.slice(span.start,span.end)}，${span.label}，查看卡点 ${nodes.get(span.node).title}`);button.append(piece);button.addEventListener('click',()=>{const check=document.getElementById('gap-'+span.node);check?.closest('.gap-row').scrollIntoView({block:'center'});check?.focus({preventScroll:true})});line.append(button)}else line.append(piece);lastPiece=piece;cursor=span.end}if(cursor<c.sentence.length)gap(c.sentence.slice(cursor));return line}
function caseView(id) {
  const c = data.cases.find(x => x.id === id);
  if (!c) return missing();
  if (c.exampleOf) {
    location.replace('#case/' + c.exampleOf);
    return;
  }
  root.append(link('返回句子', '#sentences', 'back-link'), heading(c.title, c.context));
  const detail = el('div', undefined, 'case-detail');
  detail.append(tagsFor(c));
  if (partial(c)) detail.append(passageView(c), el('h2','只看高亮部分'));
  else detail.append(...c.refs.map(sourceLink));
  detail.append(annotationStage(c),
    append(el('div', undefined, 'meaning'), el('span', partial(c) ? '结合上下文理解' : '整句意思'), el('p', c.meaning)),
    section('读到哪里卡住了？', '点击知识点查看完整解释。勾选后可在知识点和习题页筛选复习。'));
  const rows = el('div', undefined, 'gap-list');
  for (const d of c.diagnostics) {
    const n = nodes.get(d.node);
    const row = el('div', undefined, 'gap-row');
    const check = el('input');
    check.type = 'checkbox';
    check.id = 'gap-' + n.id;
    check.checked = selected.has(n.id);
    const label = el('label', d.question);
    label.htmlFor = check.id;
    const note = c.focus.notes.find(x => x.node === n.id);
    const copy = append(el('div', undefined, 'gap-copy'), label);
    copy.append(el('p', note.text));
    const action = el('div', undefined, 'gap-action');
    function updateRow() {
      row.classList.toggle('is-selected', check.checked);
      action.replaceChildren(el('span', domains.get(n.domain).title),nodeLink(n));
    }
    check.addEventListener('change', () => {
      if (check.checked) selected.add(n.id);
      else selected.delete(n.id);
      updateRow();
    });
    row.append(check, copy, action);
    updateRow();
    rows.append(row);
  }
  detail.append(rows);
  const examples = data.cases.filter(x => x.exampleOf === id);
  if (examples.length) {
    const fold = append(el('details', undefined, 'comparisons'), el('summary', '对比例句 · ' + examples.length + ' 句'));
    for (const example of examples) {
      const item = append(el('details'), el('summary', example.sentence), el('p',example.meaning),
        annotationStage(example), quiz(example.exercise));
      fold.append(item);
    }
    detail.append(fold);
  }
  detail.append(quiz(c.exercise));
  root.append(detail);
}
const readingsByNode=new Map();
function indexReadings(){
  for(const c of readings){
    for(const d of c.diagnostics){
      for(let n=nodes.get(d.node);n;n=nodes.get(n.parent)){
        if(!readingsByNode.has(n.id))readingsByNode.set(n.id,new Set());
        readingsByNode.get(n.id).add(c);
      }
    }
  }
}
function browse(practice){
  const results=el('div',undefined,practice?'exercises':'forest');
  const count=el('p',undefined,'small');
  count.setAttribute('role','status');
  const input=search(practice?'搜索题目或知识点':'搜索知识点或原句','',refresh);
  const domain=el('select');
  domain.setAttribute('aria-label','知识领域');
  domain.append(new Option('全部领域',''));
  for(const d of data.domains){
    if(data.nodes.some(n=>n.domain===d.id))domain.append(new Option(d.title,d.id));
  }
  domain.onchange=refresh;
  const mine=el('input');mine.type='checkbox';mine.onchange=refresh;
  root.append(heading(practice?'习题':'知识点',practice?'每个知识点一道新题。作答后看解析，回到原句比较。':'沿着领域和分支找到知识点，查看它解释过的句子。'),
    append(el('div',undefined,'tools'),input,domain,append(el('label'),mine,'只看我的卡点')),count,results);
  function refresh(){
    const query=normalize(input.value);
    const list=data.nodes.filter(n=>(!domain.value||n.domain===domain.value)&&(!mine.checked||selected.has(n.id))
      &&normalize([n.title,n.form,n.meaning,practice?n.exercise.prompt:'',...[...readingsByNode.get(n.id)].map(c=>c.sentence)].join(' ')).includes(query));
    count.textContent=list.length+(practice?' 道题':' 个知识点');
    results.replaceChildren();
    if(!list.length){
      results.append(append(el('div',undefined,'empty-state'),
        el('p',mine.checked&&!selected.size?'还没有勾选卡点。打开句子，勾选想复习的地方。':'没有匹配的内容。'),
        button('显示全部',()=>{input.value=domain.value='';mine.checked=false;refresh()}),link('查看句子','#sentences','button')));
      return;
    }
    if(practice){
      for(const n of list){
        const refs=append(el('details',undefined,'review-links'),el('summary','回看原句与知识点'),nodeLink(n));
        for(const c of readingsByNode.get(n.id))refs.append(append(el('p',undefined,'small'),link(focusText(c),'#case/'+c.id)));
        results.append(append(el('article',undefined,'practice-item'),el('span',domains.get(n.domain).title,'group-label'),quiz(n.exercise),refs));
      }
      return;
    }
    const visible=new Set();
    for(const item of list)for(let n=item;n;n=nodes.get(n.parent))visible.add(n.id);
    function branches(domain,parent){
      const children=data.nodes.filter(n=>n.parent===parent&&n.domain===domain&&visible.has(n.id));
      const ul=el('ul',undefined,'tree-root');
      for(const n of children){
        const row=append(el('div',undefined,'tree-row'),nodeLink(n),
          el('span',(selected.has(n.id)?'已标记 · ':'')+readingsByNode.get(n.id).size+' 条阅读','small'));
        const item=append(el('li',undefined,'tree-node'+(selected.has(n.id)?' chosen':'')+(list.includes(n)?'':' context-node')),row);
        const nested=branches(domain,n.id);
        if(nested.children.length)item.append(nested);
        ul.append(item);
      }
      return ul;
    }
    for(const d of data.domains){
      const tree=branches(d.id,null);
      if(tree.children.length)results.append(append(el('section',undefined,'domain-tree'),el('h2',d.title),tree));
    }
  }
  refresh();
}
function nodeView(id){
  const n=nodes.get(id);
  if(!n)return missing();
  root.append(link('返回知识点','#knowledge','back-link'),heading(n.title,n.meaning));
  const detail=el('div',undefined,'node-detail');
  const path=append(el('div',undefined,'tags'),el('span',domains.get(n.domain).title,'group-label'));
  const parents=[];
  for(let p=nodes.get(n.parent);p;p=nodes.get(p.parent))parents.unshift(nodeLink(p));
  path.append(...parents);
  detail.append(append(el('div',undefined,'node-summary'),path,el('p',n.form)));
  for(const [label,value] of [['怎么理解',n.explanation],['使用边界',n.constraint],['和相近表达的区别',n.contrast]])
    detail.append(el('h2',label),el('p',value));
  detail.append(section('换个句子看','原创例句'));
  for(const x of n.examples)detail.append(append(el('div',undefined,'example'),el('strong',x.en),el('span',x.zh)));
  detail.append(quiz(n.exercise),el('h2','关联原句'),append(el('div',undefined,'timeline'),...[...readingsByNode.get(id)].map(sentenceCard)));
  const related=data.nodes.filter(x=>x.parent===id||n.related.includes(x.id)||x.related.includes(id));
  if(related.length)detail.append(el('h2','相关知识点'),append(el('ul'),...related.map(x=>append(el('li'),nodeLink(x)))));
  detail.append(el('h2','参考依据'));
  for(const ref of n.refs)detail.append(append(el('p'),sourceLink(ref)));
  root.append(detail);
}
function missing(){root.append(heading('未找到内容','链接可能已变化。'),link('返回首页','#home','button'))}
function render(){root.replaceChildren();const [view,id]=location.hash.slice(1).split('/'),active=view==='case'?'sentences':view==='node'?'knowledge':view||'home';document.querySelectorAll('nav a').forEach(a=>{if(a.getAttribute('href')==='#'+active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});if(!view||view==='home')home();else if(view==='sentences')sentencesView();else if(view==='case')caseView(id);else if(view==='knowledge')browse(false);else if(view==='node')nodeView(id);else if(view==='practice')browse(true);else missing();root.focus({preventScroll:true});window.scrollTo(0,0)}
fetch('./content.json',{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('load failed');return r.json()}).then(d=>{data=d;readings=d.cases.filter(c=>!c.exampleOf).sort((a,b)=>Date.parse(b.addedAt)-Date.parse(a.addedAt));nodes=new Map(d.nodes.map(n=>[n.id,n]));domains=new Map(d.domains.map(n=>[n.id,n]));sources=new Map(d.sources.map(s=>[s.id,s]));indexReadings();render();window.addEventListener('hashchange',render)}).catch(()=>root.replaceChildren(el('p','知识库加载失败。请通过 HTTP 静态服务打开站点，或稍后重试。','error')));
