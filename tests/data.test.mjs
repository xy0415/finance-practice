import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readdirSync } from 'node:fs';
const subjectDir=new URL('../src/data/subjects/',import.meta.url);
const exams=readdirSync(subjectDir).filter(f=>f.endsWith('.json')).map(f=>JSON.parse(readFileSync(new URL(f,subjectDir))));
const finance=exams.find(e=>e.exam.id==='financial-management-sophomore-fall-final');
const questions=finance.questions;
const sets=finance.sets.map(s=>({...s,count:questions.filter(q=>q.setId===s.id).length}));
test('科目架構：財務管理分類下有「二上期末考」，每份題庫格式完整',()=>{
 assert.equal(finance.subject.name,'財務管理');
 assert.equal(finance.exam.title,'二上期末考');
 const examIds=new Set();const questionIds=new Set();
 for(const e of exams){
  assert.ok(e.subject.id&&e.subject.name);assert.ok(e.exam.id&&e.exam.title);
  assert.ok(!examIds.has(e.exam.id),e.exam.id);examIds.add(e.exam.id);
  assert.ok(e.sets.length&&e.questions.length);
  for(const set of e.sets)assert.ok(e.questions.some(q=>q.setId===set.id),set.id);
  for(const q of e.questions){assert.ok(!questionIds.has(q.id),q.id);questionIds.add(q.id);assert.ok(e.sets.some(s=>s.id===q.setId),q.id);}
 }
});
test('97題按原始六份題庫完整分類，包含原始重複題',()=>{
 assert.equal(questions.length,97);
 assert.equal(new Set(questions.map(q=>q.id)).size,97);
 assert.deepEqual(sets.map(s=>s.count),[15,20,10,15,17,20]);
 for(const s of sets){ const qs=questions.filter(q=>q.setId===s.id);assert.equal(qs.length,s.count);assert.deepEqual(qs.map(q=>q.number),Array.from({length:s.count},(_,i)=>i+1)); }
});
test('每題都有唯一答案、完整選項及逐步詳解',()=>{
 for(const q of questions){assert.ok(q.question.length>8,q.id);assert.ok(q.options.length>=4,q.id);assert.ok(q.options.every(o=>o.trim().length),q.id);assert.ok(Number.isInteger(q.correctIndex)&&q.correctIndex>=0&&q.correctIndex<q.options.length,q.id);assert.ok(q.explanation.concept.length>=10,q.id);assert.ok(q.explanation.steps.length>=2,q.id);assert.ok((q.explanation.concept+q.explanation.steps.join('')).length>70,q.id);}
});
test('採正解回饋，避免將使用者原本答錯的選項當答案',()=>{
 assert.equal(questions.find(q=>q.id==='ch6-2-q14').correctIndex,2);
 assert.equal(questions.find(q=>q.id==='ch10-1-q20').correctIndex,3);
});
const close=(a,b,tolerance=0.0001)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`);
test('第六章半年付息債券精確值與選項差異',()=>close(3500*(1-1.04**-6)/.04+100000/1.04**6,97378.93157));
test('第八章現金流的NPV、IRR、MIRR與兩種還本期間',()=>{
 const cfs=[-300,120,150,90]; const npv=r=>cfs.reduce((a,c,t)=>a+c/(1+r)**t,0);
 close(npv(.08),11.15683585);let lo=0,hi=1;for(let i=0;i<100;i++){const r=(lo+hi)/2;if(npv(r)>0)lo=r;else hi=r;}close((lo+hi)/2,.101331049);
 close(((120*1.08**2+150*1.08+90)/300)**(1/3)-1,.093225583);
 close(2+(300-120-150)/90,2+1/3);
 close(2+(300-120/1.08-150/1.08**2)/(90/1.08**3),2.84384);
 close(((4000*1.07**2+4000*1.07+5000)/10000)**(1/3)-1,.114936754);
});
test('第十章財務損平點與稅後殘值、營運資金回收',()=>{
 close((9000+18000/((1-1.12**-4)/.12))/25,597.048794);
 const dep=90/3,ocf=10+dep,afterTax=15-(15-0)*.2;
 close(-100+ocf/1.12+ocf/1.12**2+(ocf+afterTax+10)/1.12**3,11.73241618);
});
test('原題限制明示：PI、租賃、定義不足、選項近似與銷量單位',()=>{
 for(const id of ['ch8-1-q07','ch9-1-q02','ch6-2-q02','ch6-1-q13','ch10-1-q10'])assert.ok(questions.find(q=>q.id===id).explanation.note,id);
});

test('新版期末勾選計算題22題、章節範圍及自行核對資料完整',()=>{
 const selected=exams.find(e=>e.exam.id==='financial-management-final-selected');
 assert.equal(selected.questions.length,22);
 assert.deepEqual(selected.sets.map(s=>selected.questions.filter(q=>q.setId===s.id).map(q=>q.number)),[[4,6,16,24],[12,13,15,19,25,33,34],[4,11,14,17,27],[8,10,11,14,19,21]]);
 for(const q of selected.questions){assert.equal(q.type,'calculation');assert.deepEqual(q.options,['答對','需複習']);assert.equal(q.correctIndex,0);assert.ok(q.question.length>60,q.id);assert.ok(q.explanation.concept.length>10,q.id);assert.ok(q.explanation.steps.length>=1,q.id);assert.ok(q.explanation.steps.every(s=>s.trim()),q.id);}
 assert.ok(selected.questions.find(q=>q.id==='fm-final-selected-ch9-q14').question.includes('What is project IRR?'));
 assert.ok(selected.questions.find(q=>q.id==='fm-final-selected-ch10-q19').question.includes('年折舊 $600'));
});

test('依教師參考解答：面額1000與原答案取位',()=>{
 const selected=exams.find(e=>e.exam.id==='financial-management-final-selected');
 for(const q of selected.questions.filter(q=>q.setId.endsWith('ch6')))assert.ok(q.explanation.concept.includes('依老師參考解答，以每張面額1,000美元計算'));
 const find=(ch,n)=>selected.questions.find(q=>q.id===`fm-final-selected-ch${ch}-q${String(n).padStart(2,'0')}`);
 assert.ok(find(8,33).explanation.steps[0].includes('98,038.38'));
 assert.ok(find(9,17).explanation.steps.some(s=>s.includes('276,320.92')));
 assert.ok(find(10,11).explanation.steps.some(s=>s.includes('約6,624顆')));
});

test('22題均具完整繁體翻譯、多步詳解與提醒',()=>{
 const data=exams.find(e=>e.exam.id==='financial-management-final-selected');
 for(const q of data.questions){
  assert.ok(q.translation.length>=60,q.id);assert.ok(q.explanation.steps.length>=5,q.id);
  assert.ok(q.explanation.note,q.id);
  const parts=[...q.question.matchAll(/(?:^|\n\n)([a-d])\./g)].map(m=>m[1]);
  for(const letter of parts)assert.ok(q.translation.includes(`${letter}.`),`${q.id} missing ${letter}`);
 }
});
