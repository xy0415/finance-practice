import { chromium } from '@playwright/test';
import serverChromium from '@sparticuz/chromium';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve, extname } from 'node:path';
const finance=JSON.parse(readFileSync(new URL('../src/data/subjects/financial-management.json',import.meta.url)));
const questions=finance.questions;
const sets=finance.sets.map(s=>({...s,count:questions.filter(q=>q.setId===s.id).length}));
let server;
if(!process.env.TEST_URL){
 const root=new URL('../dist/',import.meta.url).pathname;
 server=createServer((req,res)=>{try{const rel=decodeURIComponent(req.url.split('?')[0]).replace(/^\/finance-practice\//,'');const path=resolve(root,rel||'index.html');if(!path.startsWith(root)){res.writeHead(403).end();return;}const body=readFileSync(path);res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json'})[extname(path)]||'application/octet-stream');res.end(body);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(4321,'127.0.0.1',r));
}
const target=process.env.TEST_URL||'http://127.0.0.1:4321/finance-practice/';
const browser=await chromium.launch({executablePath:await serverChromium.executablePath(),headless:true,args:serverChromium.args});
const errors=[];
try {
 for(const width of [1440,390,320]){
 const context=await browser.newContext({viewport:{width,height:900}});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(target+'#exam=financial-management-final-selected');await page.locator('.part-form').first().waitFor();
 const data=JSON.parse(readFileSync(new URL('../src/data/subjects/financial-management-final-selected.json',import.meta.url)));
 let count=0;
 for(const set of data.sets){
 await page.locator('.unit-tab').nth(data.sets.indexOf(set)).click();
 const qs=data.questions.filter(q=>q.setId===set.id);
 for(const [qi,q] of qs.entries()){
 await page.locator('.question-number').nth(qi).click();assert.equal(await page.locator('.part-block').count(),q.parts.length);
 assert.equal(await page.locator('.part-correct-answer').count(),0);
 assert.equal(await page.getByRole('button',{name:'送出整題'}).count(),1); // 一大題一個送出
 for(const [pi,p] of q.parts.entries()){
 const block=page.locator('.part-block').nth(pi);
 if(count===0&&pi===0){await page.getByRole('button',{name:'送出整題'}).click();assert.equal(await page.getByRole('alert').count(),1);await block.locator('input[type=text]').first().fill('80.001');await page.getByRole('button',{name:'送出整題'}).click();assert.equal(await page.getByRole('alert').count(),1);}
 for(const [fi,f] of p.fields.entries()){
 const field=block.locator('fieldset').nth(fi);
 if(f.kind==='number')await field.locator('input[type=text]').fill(f.answer);else await field.getByRole('radio',{name:f.answer,exact:true}).check();
 }
 count++;
 }
 await page.getByRole('button',{name:'送出整題'}).click();
 for(const [pi,p] of q.parts.entries()){
 const block=page.locator('.part-block').nth(pi);
 assert.match(await block.locator('[role=status]').innerText(),/本小題答對/);
 assert.equal(await block.locator('.part-correct-answer span').innerText(),p.correctAnswer);
 assert.equal(await block.locator('.part-explanation-body p').count(),p.explanation.length);
 }
 const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);assert.equal(overflow,false,`${width} ${q.id}`);
 assert.match(await page.locator('.question-number').nth(qi).getAttribute('class'),/is-correct/);
 }
 }
 assert.equal(count,58);
 await page.reload();await page.locator('.part-form').first().waitFor();assert.ok(await page.locator('.part-correct-answer').count());
 await page.getByRole('button',{name:'重做整題'}).click();
 for(const input of await page.locator('.part-block input[type=text]').all()) await input.fill('0');
 for(const radio of await page.locator('.part-choices input[type=radio]').all()) { if(await radio.evaluate(el=>el.closest('label')===el.closest('.part-choices').querySelector('label'))) await radio.check(); }
 await page.getByRole('button',{name:'送出整題'}).click();assert.match(await page.locator('.calc-submit-row').innerText(),/需複習/);
 await page.getByRole('button',{name:'FinQuiz 首頁'}).click();assert.match(await page.locator('.exam-card').filter({hasText:'期末勾選'}).innerText(),/已作答 22 題/);
 await page.goto(target+'#exam=financial-management-final-selected');await page.locator('.part-form').first().waitFor();await page.locator('.main-content').evaluate(el => el.getAnimations({subtree:true}).forEach(a => a.finish()));await page.screenshot({path:`../tmp/fill-${width}.png`,fullPage:true});
 console.log(`PASS ${width}px: 58 parts, correct/wrong, validation, reload, no overflow`);
 await context.close();
 }
 assert.deepEqual(errors,[]);
} finally {await browser.close();await new Promise(r=>server.close(r));}
