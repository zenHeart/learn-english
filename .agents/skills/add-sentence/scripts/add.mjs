import {readFileSync, writeFileSync} from 'node:fs';
import {validate} from '../../../../scripts/validate.mjs';

const file = new URL('../../../../knowledge/public.json', import.meta.url);

function locate(text, {text: fragment, start = text.indexOf(fragment), ...fields}) {
  if (!fragment?.trim() || start < 0 || !text.startsWith(fragment, start)) {
    throw Error('选段或标注未匹配原文');
  }
  return {...fields, start, end: start + fragment.length};
}

function spans(text, items) {
  let cursor = 0;
  return items.map(item => {
    const span = locate(text, {start: text.indexOf(item.text, cursor), ...item});
    cursor = span.end;
    return span;
  });
}

export function addReading({reading, nodes = [], sources = []}) {
  const original = readFileSync(file, 'utf8');
  const data = JSON.parse(original);
  const {sentence, focus, annotations, structure} = reading;
  if (!focus?.notes?.length) throw Error('请为疑问提供语境解释');
  const text = focus.text ?? sentence;
  if (focus.start === undefined && sentence.indexOf(text) !== sentence.lastIndexOf(text)) {
    throw Error('片段重复，请指定 focus.start');
  }
  const match = locate(sentence, {restored: null, ...focus, text});
  const normalize = s => s.trim().replace(/\s+/g, ' ').replace(/’/g, "'").toLowerCase();
  const prior = data.cases.find(c => !c.exampleOf && normalize(c.sentence) === normalize(sentence)
    && normalize(c.focus ? c.sentence.slice(c.focus.start,c.focus.end) : c.sentence) === normalize(text));
  if (prior) throw Error('已收录，请更新 ' + prior.id);
  if (!annotations.length || !structure.length) throw Error('请补充表达和结构标注');
  data.sources.push(...sources);
  data.nodes.push(...nodes);
  data.cases.push({...reading, addedAt: new Date().toISOString(), focus: match, exampleOf: null, visibility: 'public',
    annotations: spans(text, annotations), structure: spans(text, structure)});
  validate(data);
  if (readFileSync(file, 'utf8') !== original) throw Error('内容已更改，请重新读取');
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
  return reading.id;
}
