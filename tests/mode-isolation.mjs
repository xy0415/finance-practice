import { chromium } from '@playwright/test';
import serverChromium from '@sparticuz/chromium';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve, extname } from 'node:path';
const finance=JSON.parse(readFileSync(new URL('/home/hatch/workspace/finance-practice-latest/src/data/subjects/financial-management.json',import.meta.url)));
const q0=finance.questions[0], q1=finance.questions[1];
const root='/home/hatch/workspace/finance-practice-latest/dist/';
const server=createServer((req,res)=>{try{const rel=decodeURIComponent(req.url.split('?')[0]).replace(/^\/finance-practice\//,'');const path=resolve(root,rel||'index.html');const body=readFileSync(path);res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml'})[extname(path)]||'application/octet-stream');res.end(body);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(4322,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:await serverChromium.executablePath(),headless:true,args:serverChromium.args});
const errors=[];
try{
 for(const width of [1440,390,320]){
  const ctx=await browser.newContext({viewport:{width,height:900}});
  const page=await ctx.newPage(); page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4322/finance-practice/');
  await page.locator('.exam-card',{hasText:'二上期末考'}).click();
  await page.locator('#question [data-option]').first().waitFor();
  // 練習：第1題答錯（進錯題）、第2題勾星號並答對
  const wrong0=(q0.correctIndex+1)%q0.options.length;
  await page.locator(`[data-option="${wrong0}"]`).click();
  await page.getByRole('button',{name:'送出答案'}).click();
  await page.getByRole('button',{name:'下一題'}).click();
  await page.getByRole('button',{name:'收藏此題'}).click();
  await page.locator(`[data-option="${q1.correctIndex}"]`).click();
  await page.getByRole('button',{name:'送出答案'}).click();
  // 模式列有星號題目（1）
  assert.equal(await page.getByRole('tab',{name:/星號題目（1）/}).count(),1,'starred tab');
  assert.equal(await page.getByRole('tab',{name:/錯題複習（1）/}).count(),1,'review tab');
  // 錯題複習：只有第1題、未作答狀態（與練習分開），答對後練習仍是答錯
  await page.getByRole('tab',{name:/錯題複習/}).click();
  await page.locator('#question-title').waitFor();
  assert.equal(await page.locator('#question-title').innerText(),q0.question);
  assert.equal(await page.locator('.answer-correct').count(),0,'review starts unanswered');
  assert.equal(await page.getByRole('button',{name:'全部重刷'}).count(),1,'review reset btn');
  await page.locator(`[data-option="${q0.correctIndex}"]`).click();
  await page.getByRole('button',{name:'送出答案'}).click();
  assert.match(await page.locator('[role=status]').innerText(),/答對/);
  // 星號題目：只有第2題、未作答，答錯不影響練習答對
  await page.getByRole('tab',{name:/星號題目/}).click();
  assert.equal(await page.locator('#question-title').innerText(),q1.question);
  assert.equal(await page.locator('.answer-correct').count(),0,'starred starts unanswered');
  const wrong1=(q1.correctIndex+1)%q1.options.length;
  await page.locator(`[data-option="${wrong1}"]`).click();
  await page.getByRole('button',{name:'送出答案'}).click();
  assert.match(await page.locator('[role=status]').innerText(),/答錯/);
  // 星號全部重刷：確認文字範圍、清除後回未作答，練習不受影響
  await page.getByRole('button',{name:'全部重刷'}).click();
  assert.match(await page.locator('.confirm-text').innerText(),/星號題目.*共 1 題/);
  await page.getByRole('button',{name:'確認全部重刷'}).click();
  assert.equal(await page.locator('.answer-wrong').count(),0,'starred reset clears');
  // 回練習：第1題仍答錯、第2題仍答對
  await page.getByRole('tab',{name:'練習'}).click();
  await page.locator('.question-number').nth(0).click();
  assert.equal(await page.locator('.answer-wrong').count(),1,'practice q0 still wrong');
  await page.locator('.question-number').nth(1).click();
  assert.equal(await page.locator('.answer-correct').count(),1,'practice q1 still right');
  assert.equal(await page.locator('.answer-wrong').count(),0);
  // 錯題全部重刷不影響練習
  await page.getByRole('tab',{name:/錯題複習/}).click();
  await page.getByRole('button',{name:'全部重刷'}).click();
  assert.match(await page.locator('.confirm-text').innerText(),/錯題複習.*共 1 題/);
  await page.getByRole('button',{name:'確認全部重刷'}).click();
  assert.equal(await page.locator('.answer-correct').count(),0,'review reset clears');
  await page.getByRole('tab',{name:'練習'}).click();
  await page.locator('.question-number').nth(0).click();
  assert.equal(await page.locator('.answer-wrong').count(),1,'practice unaffected by review reset');
  // localStorage 模型檢查
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('quiz-hub-v1')));
  assert.ok(saved.modeRecords?.review && saved.modeRecords?.starred,'modeRecords saved');
  assert.equal(saved.answers[q0.id],wrong0);
  assert.equal(saved.answers[q1.id],q1.correctIndex);
  // overflow
  const ov=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  assert.ok(ov<=0,`overflow ${width}: ${ov}`);
  await page.screenshot({path:`/tmp/finquiz-modes-${width}.png`,fullPage:true});
  await ctx.close();
  console.log('width',width,'ok');
 }
 assert.deepEqual(errors,[]);
 console.log('ISOLATION OK');
}finally{await browser.close();server.close();}
