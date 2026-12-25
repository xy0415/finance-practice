import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeNumber,fieldCorrect,partCorrect} from '../src/lib/grading.ts';
const data=JSON.parse(readFileSync(new URL('../src/data/subjects/financial-management-final-selected.json',import.meta.url)));
test('數字處理：補兩位、負值、全形、千分位，拒絕空白及不合法格式',()=>{
 for(const [raw,expected] of [['80','80.00'],['1.5','1.50'],['−3.80','-3.80'],['１，０００.００','1000.00'],['1,065.15','1065.15']])assert.equal(normalizeNumber(raw),expected);
 for(const raw of ['',' ','1.234','NaN','Infinity','1e3','12,34','0x10','-','1.2.3'])assert.equal(normalizeNumber(raw),null,raw);
});
test('22題58小題：資料完整，正負值、選項與教師近似值均可核對',()=>{
 assert.equal(data.questions.length,22);assert.equal(data.questions.reduce((s,q)=>s+q.parts.length,0),58);
 for(const q of data.questions){
  assert.ok(q.stem);const ids=new Set();
  for(const p of q.parts){
   assert.ok(!ids.has(p.id));ids.add(p.id);assert.ok(p.prompt&&p.explanation.length&&p.correctAnswer);
   const values={};for(const f of p.fields){
    values[f.id]=f.answer;assert.ok(fieldCorrect(f,f.answer));assert.ok(!fieldCorrect(f,''));
    if(f.kind==='number'){assert.match(f.answer,/^-?\d+\.\d{2}$/);assert.ok(f.unit);for(const a of f.acceptedAnswers)assert.ok(fieldCorrect(f,a));assert.ok(!fieldCorrect(f,String(Number(f.answer)+1)));}
    else {assert.ok(f.choices.length>=2);assert.equal(new Set(f.choices).size,f.choices.length);assert.ok(f.choices.includes(f.answer));for(const a of f.choices.filter(a=>a!==f.answer))assert.ok(!fieldCorrect(f,a));}
   }
   assert.ok(partCorrect(p,values));
  }
 }
});

test('只要求原題答案：債券c僅填價格，決策題不額外要求NPV，利潤增加不重複要求百分比',()=>{
 const q=id=>data.questions.find(q=>q.id===id);
 const c=q('fm-final-selected-ch6-q04').parts[2];assert.deepEqual(c.fields.map(f=>f.label),['新債券價格']);
 for(const p of q('fm-final-selected-ch8-q12').parts.slice(0,2)){assert.equal(p.fields.length,1);assert.equal(p.fields[0].kind,'choice');}
 assert.equal(q('fm-final-selected-ch8-q25').parts[2].fields.length,1);
 assert.deepEqual(q('fm-final-selected-ch10-q21').parts[0].fields.map(f=>f.label),['稅前利潤增加金額']);
});
