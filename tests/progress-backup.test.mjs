import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBackup,parseBackup,restoreBackup} from '../src/lib/progressBackup.ts';
const memory=(initial={})=>{
 const m=new Map(Object.entries(initial)); return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
};
test('local backup and restore preserves answer and settings keys, not unrelated storage',()=>{
 const source=memory({'quiz-hub-v1':JSON.stringify({answers:{q1:2}, meta:{q1:{note:'試題筆記'}}}), 'quiz-hub-settings-v1':JSON.stringify({dark:true,fontScale:1}), 'quiz-hub-term':'Y2S1 Final', other:'secret'});
 const target=memory({other:'keep'});const data=makeBackup(source);
 assert.equal(data.includes('secret'),false);restoreBackup(target,parseBackup(data));
 for(const k of ['quiz-hub-v1','quiz-hub-settings-v1','quiz-hub-term']) assert.equal(source.getItem(k),target.getItem(k));
 assert.equal(target.getItem('other'),'keep');
});
test('legacy restore removes empty newer format so existing migration can work',()=>{
 const target=memory({'quiz-hub-v1':'{"answers":{}}',other:'keep'});
 const source=memory({'finance-practice-v1':'{"answers":{"q":1}}'});
 restoreBackup(target,parseBackup(makeBackup(source)));
 assert.equal(target.getItem('quiz-hub-v1'),null);assert.equal(target.getItem('finance-practice-v1'),source.getItem('finance-practice-v1'));
});
test('rejects malformed, unrelated, prototype and invalid settings records',()=>{
 for(const entries of [{other:'secret'},{'quiz-hub-v1':'{"answers":[]}'},{'quiz-hub-v1':'{"answers":{"__proto__":{"x":1}}}'},{'quiz-hub-settings-v1':'{"dark":"yes"}'}]){
  assert.throws(()=>parseBackup(JSON.stringify({format:'FinQuiz-progress-v1',entries})));
 }
});
