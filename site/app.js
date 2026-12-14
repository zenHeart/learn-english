'use strict';
const root=document.querySelector('#main');
const selected=new Set();
const layers={words:false,structure:false};
const groups=[['word-class','词与词性','从词在句中的作用开始。'],['phrase','词组与搭配','观察几个词组合后的意义。'],['sentence','句子结构','理清句内关系和省略。'],['discourse','语境与篇章','把表达放回上下文判断。']];
const wordKinds={'差一点':'adverb','产生效果':'verb','引出标准':'conjunction','用词和句式':'pronoun','本应':'state','感叹词':'interjection','限定词':'determiner','形容词':'adjective','名词':'noun','动词':'verb','副词':'adverb','介词':'preposition','连词':'conjunction','代词':'pronoun'};
const partKinds={'实际读感':'action','预期读感':'place','主语':'subject','动作与方式':'action','地点':'place','并列动作':'coordination','指代主语':'subject','状态':'state','动作与程度':'action','动作':'action','预期方式':'place','认知与程度':'action','原因从句':'place','场景限定':'place','观点框架':'action','核心比喻':'state','补充说明':'place','并列结果':'coordination','方式':'place'};
let data,readings,nodes,domains,sources;
const el=(tag,value,cls)=>{const x=document.createElement(tag);if(value!==undefined)x.textContent=value;if(cls)x.className=cls;return x};
const append=(p,...children)=>{p.append(...children);return p};
const link=(value,href,cls)=>{const x=el('a',value,cls);x.href=href;return x};
const heading=(name,intro)=>append(el('div',undefined,'page-heading'),el('h1',name),el('p',intro,'lead'));
const section=(name,intro)=>append(el('div',undefined,'section-heading'),el('h2',name),el('p',intro,'small'));
const nodeLink=n=>link(n.title,'#node/'+n.id);
const groupName=c=>groups.find(g=>g[0]===c.group)?.[1]||'句子';
function focusText(c) {
  return c.focus ? c.sentence.slice(c.focus.start, c.focus.end) : c.sentence;
}
function sentenceCard(c) {
  const count = c.diagnostics.filter(d => selected.has(d.node)).length;
  const card = el('article', undefined, 'sentence-card');
  const title = link(focusText(c), '#case/' + c.id, 'card-sentence');
  title.lang = 'en';
  card.append(el('span', c.focus ? '阅读卡点' : groupName(c), 'group-label'), title,
    el('p', c.title, 'card-title'));
  if (c.refs.length) card.append(sourceLink(c.refs[0]));
  if (count) card.append(el('span', '已标记 ' + count + ' 个卡点', 'card-meta'));
  return card;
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
  const kind = c.origin === 'attributed-quotation' ? '原文' : c.refs.length ? '教学改写' : '原创例句';
  reading.append(el('span', kind, 'group-label'), quote);
  return reading;
}
function annotationStage(c) {
  const stage = el('section', undefined, 'sentence-stage');
  const controls = el('div', undefined, 'layer-controls');
  const result = el('div', undefined, 'layer-result');
  const text = focusText(c);
  const options = [
    ['words', c.focus ? '关键表达' : '词性与表达', c.annotations, 'word-layer'],
    ['structure', c.focus ? '片段结构' : '句子成分', c.structure, 'structure-layer']
  ];
  const switches = c.focus ? {words:true, structure:false, restore:false} : c.exampleOf ? {...layers} : layers;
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
function home(){const c=readings.find(x=>x.id==='case-expression-effect')||readings[0];root.append(append(el('section',undefined,'hero'),append(el('div',undefined,'hero-copy'),el('p','从你卡住的句子出发','kicker'),el('h1','看清一句话，找到真正需要学的知识。'),el('p','先拆句子，再勾选不懂的地方。相同卡点会汇入同一个知识树。','lead'),append(el('div',undefined,'actions'),link('查看句子','#sentences','button'),link('查看我的知识点','#knowledge','button secondary'))),append(el('div',undefined,'hero-example'),el('p','先看一个拆解示例','kicker'),link(focusText(c),'#case/'+c.id,'hero-sentence'),el('p','读一遍上下文，再看高亮部分。','small'),link('查看上下文','#case/'+c.id,'text-link'))));root.append(section('学习路径','每次都从具体句子开始，知识点随你的勾选聚合。'));const path=el('ol',undefined,'path');for(const [name,detail] of [['句子','查看原句，切换词性和句子成分标注。'],['知识点','只勾选你确实不懂的部分，按领域进入知识树。'],['习题','用新句子检查能否迁移理解。']])path.append(append(el('li'),el('strong',name),el('span',detail)));root.append(path)}
function sentencesView(){root.append(heading('句子','按阅读时遇到的问题分组。点开句子，查看上下文。'));for(const [id,name,intro] of groups){const list=readings.filter(c=>c.group===id);if(list.length)root.append(section(name,intro),append(el('div',undefined,'sentence-list'),...list.map(sentenceCard)))}}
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
  if (c.focus) detail.append(passageView(c), el('h2','只看高亮部分'));
  else detail.append(el('span',groupName(c),'group-label'), ...c.refs.map(sourceLink));
  detail.append(annotationStage(c),
    append(el('div', undefined, 'meaning'), el('span', c.focus ? '结合上下文理解' : '整句意思'), el('p', c.meaning)),
    section(c.focus ? '读到哪里卡住了？' : '我卡在哪里', '勾选想再学的部分，知识点和习题会同步更新。'));
  const rows = el('div', undefined, 'gap-list');
  for (const d of c.diagnostics) {
    const n = nodes.get(d.node);
    const row = el('div', undefined, 'gap-row');
    const check = el('input');
    check.type = 'checkbox';
    check.id = 'gap-' + n.id;
    check.checked = selected.has(n.id);
    const label = el('label', c.focus ? d.question : n.title);
    label.htmlFor = check.id;
    const note = c.focus?.notes.find(x => x.node === n.id);
    const copy = append(el('div', undefined, 'gap-copy'), label, el('p', note?.text || d.question));
    const action = el('div', undefined, 'gap-action');
    function updateRow() {
      row.classList.toggle('is-selected', check.checked);
      action.replaceChildren(check.checked ? link('查看知识点', '#node/' + n.id) : el('span', domains.get(n.domain).title));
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
function knowledgeView(){root.append(heading('知识点','这里只汇集你在句子里明确勾选的卡点。领域和上层节点帮助你看清关系。'));if(!selected.size){root.append(append(el('div',undefined,'empty-state'),el('h2','还没有标记卡点'),el('p','到句子里勾选真正不懂的部分，知识树会从这些位置生长。'),link('去看句子','#sentences','button')));return}root.append(el('p',`本次已标记 ${selected.size} 个知识点`,'selection-count'));const visible=new Set(selected);for(const id of selected){let p=nodes.get(id)?.parent;while(p){visible.add(p);p=nodes.get(p)?.parent}}const branch=n=>{const item=el('li',undefined,'tree-node '+(selected.has(n.id)?'chosen':'context-node')),row=el('div',undefined,'tree-row');row.append(el('span',selected.has(n.id)?'已标记':'上层分类','tree-status'),selected.has(n.id)?nodeLink(n):el('span',n.title,'tree-context'));item.append(row);const children=data.nodes.filter(x=>x.parent===n.id&&visible.has(x.id));if(children.length)item.append(append(el('ul'),...children.map(branch)));return item};for(const d of data.domains){const roots=data.nodes.filter(n=>n.domain===d.id&&n.parent===null&&visible.has(n.id));if(roots.length)root.append(append(el('section',undefined,'domain-tree'),el('h2',d.title),append(el('ul',undefined,'tree-root'),...roots.map(branch))))}}
function nodeView(id){const n=nodes.get(id);if(!n)return missing();if(!selected.has(id)){root.append(heading('先确认卡点','这个知识点尚未被你标记。请从对应句子判断它是否真的不懂。'));const c=readings.find(x=>x.diagnostics.some(d=>d.node===id));if(c)root.append(link('到对应句子检查','#case/'+c.id,'button'));return}root.append(link('返回知识点','#knowledge','back-link'),heading(n.title,n.meaning));const detail=el('div',undefined,'node-detail');detail.append(append(el('div',undefined,'node-summary'),el('span',domains.get(n.domain).title,'group-label'),el('p',n.form)));for(const [label,value] of [['怎么理解',n.explanation],['使用边界',n.constraint],['和相近表达的区别',n.contrast]])detail.append(section(label,''),el('p',value));detail.append(section('换个句子看','以下是原创教学例句。'));for(const x of n.examples)detail.append(append(el('div',undefined,'example'),el('strong',x.en),el('span',x.zh)));detail.append(quiz(n.exercise),section('哪些句子用到它','相同知识点可以解释不同的句子。'),append(el('div',undefined,'sentence-list'),...readings.filter(c=>c.diagnostics.some(d=>d.node===id)).map(sentenceCard)));const related=n.related.map(id=>nodes.get(id)).filter(x=>selected.has(x.id));if(related.length)detail.append(section('你还标记了','相关卡点'),append(el('ul',undefined,'related-list'),...related.map(x=>append(el('li'),nodeLink(x)))));detail.append(section('参考依据','查看原始语法或词典说明。'));for(const id of n.refs){const s=sources.get(id),a=link(s.title,s.url);a.rel='noreferrer';detail.append(append(el('p'),a))}root.append(detail)}
function practiceView(){root.append(heading('习题','每个已标记知识点都有一道迁移题。先独立判断，再看反馈。答题记录不会保存。'));if(!selected.size){root.append(append(el('div',undefined,'empty-state'),el('h2','先选一个需要练习的卡点'),el('p','在句子里勾选不懂的知识点后，这里会出现对应习题。'),link('去看句子','#sentences','button')));return}for(const id of selected){const n=nodes.get(id),related=readings.filter(x=>x.diagnostics.some(d=>d.node===id));root.append(append(el('section',undefined,'practice-item'),append(el('div',undefined,'practice-source'),el('span',domains.get(n.domain).title,'group-label'),nodeLink(n)),...related.map(c=>append(el('p',undefined,'small'),document.createTextNode('查看上下文 '),link(focusText(c),'#case/'+c.id))),quiz(n.exercise)))}}
function missing(){root.append(heading('未找到内容','链接可能已变化。'),link('返回首页','#home','button'))}
function render(){root.replaceChildren();const [view,id]=location.hash.slice(1).split('/'),active=view==='case'?'sentences':view==='node'?'knowledge':view||'home';document.querySelectorAll('nav a').forEach(a=>{if(a.getAttribute('href')==='#'+active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});if(!view||view==='home')home();else if(view==='sentences')sentencesView();else if(view==='case')caseView(id);else if(view==='knowledge')knowledgeView();else if(view==='node')nodeView(id);else if(view==='practice')practiceView();else missing();root.focus({preventScroll:true});window.scrollTo(0,0)}
fetch('./content.json',{credentials:'same-origin'}).then(r=>{if(!r.ok)throw Error('load failed');return r.json()}).then(d=>{data=d;readings=d.cases.filter(c=>!c.exampleOf);nodes=new Map(d.nodes.map(n=>[n.id,n]));domains=new Map(d.domains.map(n=>[n.id,n]));sources=new Map(d.sources.map(s=>[s.id,s]));render();window.addEventListener('hashchange',render)}).catch(()=>root.replaceChildren(el('p','知识库加载失败。请通过 HTTP 静态服务打开站点，或稍后重试。','error')));
