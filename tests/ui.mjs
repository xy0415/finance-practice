import { fileURLToPath } from 'node:url';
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
 const root=fileURLToPath(new URL('../dist/',import.meta.url));
 server=createServer((req,res)=>{try{const rel=decodeURIComponent(req.url.split('?')[0]).replace(/^\/finance-practice\//,'');const path=resolve(root,rel||'index.html');if(!path.startsWith(root)){res.writeHead(403).end();return;}const body=readFileSync(path);res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json'})[extname(path)]||'application/octet-stream');res.end(body);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(4321,'127.0.0.1',r));
}
const target=process.env.TEST_URL||'http://127.0.0.1:4321/finance-practice/';
const browser=await chromium.launch(process.platform==='win32'?{channel:'msedge'}:{executablePath:await serverChromium.executablePath(),headless:true,args:serverChromium.args});
const results=[];const errors=[];
const output=fileURLToPath(new URL('../docs/screenshots/',import.meta.url));mkdirSync(output,{recursive:true});
try{
 for(const viewport of [{width:1920,height:1080},{width:1440,height:1000},{width:390,height:844},{width:320,height:740}].filter(v=>!process.env.TEST_WIDTHS||process.env.TEST_WIDTHS.split(',').includes(String(v.width)))){
  console.log('Testing viewport',viewport.width);const context=await browser.newContext({viewport,deviceScaleFactor:1});const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(target);
  // Home: subject category + exam card, then enter the exam.
  await page.getByRole('heading',{name:'財務管理',exact:true}).waitFor();
  await page.locator('.exam-card',{hasText:'選擇題庫'}).click();
  await page.locator('#question [data-option]').first().waitFor();
  // Wait for hydration, then verify real UI actions and answers.
  await page.locator('#question [data-option]').last().click();
  // 誤觸改選：選取只高亮不判分，可改選，送出才判分
  assert.equal(await page.locator('.option-chosen').count(),1);
  assert.equal(await page.locator('.answer-correct').count(),0);
  await page.locator('#question [data-option]').first().click();
  assert.equal(await page.locator('.option-chosen').getAttribute('data-option'),'0');
  await page.getByRole('button',{name:'送出答案'}).click();
  await page.getByRole('button',{name:'重做此題'}).click();
  assert.equal(await page.locator('.mode-tabs').isVisible(),viewport.width>1100);
  assert.ok(await page.locator('.unit-tab').first().isVisible());
  assert.ok(await page.locator('.question-number').first().isVisible());
  if(viewport.width<=1100){
   const toggle=page.locator('[aria-controls="study-menu"]');
   await toggle.click();assert.ok(await page.locator('.mode-tabs').isVisible());
   await toggle.click();assert.ok(await page.locator('.unit-tab').first().isVisible());
  }
  const centers=await page.locator('.practice-tools > *').evaluateAll(items=>items.map(el=>el.offsetTop+el.offsetHeight/2));
  assert.equal(centers.length,3);assert.ok(Math.max(...centers)-Math.min(...centers)<2);
  const selectSet=async id=>{
   const idx=sets.findIndex(s=>s.id===id);await page.locator('.unit-tab').nth(idx).click();
  };
  assert.equal(await page.locator('input[type=search],.home-search,.weakness').count(),0); // 搜尋與單元正確率已刪除
  assert.equal(await page.getByRole('button',{name:'全部重刷'}).count(),1);
  let count=0;
  for(const s of sets){
   console.log('Testing set',s.id);await selectSet(s.id);await page.locator('#explanation-title').waitFor({state:'attached'});
   for(const q of questions.filter(q=>q.setId===s.id)){
    await page.locator('.question-number').nth(q.number-1).click();
    assert.equal(await page.locator('#question-title').innerText(),q.question);
    if(await page.getByRole('button',{name:'重做此題'}).count())await page.getByRole('button',{name:'重做此題'}).click();
    const buttons=page.locator('[data-option]');assert.equal(await buttons.count(),q.options.length);
    for(let i=0;i<q.options.length;i++)assert.equal(await buttons.nth(i).locator('.option-text').innerText(),q.options[i]);
    const wrong=(q.correctIndex+1)%q.options.length;
    await buttons.nth(wrong).click();
    assert.equal(await page.locator('.answer-wrong').count(),0); // 未送出不判分
    await page.getByRole('button',{name:'送出答案'}).click();
    assert.equal(await page.locator('.answer-wrong').count(),1);assert.equal(await page.locator('.answer-correct').count(),1);
    assert.equal(await page.locator('.answer-correct').getAttribute('data-option'),String(q.correctIndex));
    assert.equal(await page.locator('.answer-wrong').getAttribute('data-option'),String(wrong));
    assert.equal(await page.locator('.steps li').count(),q.explanation.steps.length);
    const colors=await page.evaluate(()=>({correct:getComputedStyle(document.querySelector('.answer-correct')).color,wrong:getComputedStyle(document.querySelector('.answer-wrong')).color}));
    assert.equal(colors.correct,'rgb(11, 110, 74)');assert.equal(colors.wrong,'rgb(198, 47, 34)');
    const overflow=await page.evaluate(()=>({doc:document.documentElement.scrollWidth,width:innerWidth,bad:[...document.querySelectorAll('.option-text,.steps p,#question-title,.question-note p')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent.slice(0,40))}));
    assert.ok(overflow.doc<=overflow.width,JSON.stringify({viewport,q:q.id,overflow}));assert.deepEqual(overflow.bad,[],q.id);
    await page.getByRole('button',{name:'重做此題'}).click();await buttons.nth(q.correctIndex).click();await page.getByRole('button',{name:'送出答案'}).click();
    assert.equal(await page.locator('.answer-wrong').count(),0);assert.equal(await page.locator('.answer-correct').count(),1);
    assert.match(await page.locator('[role=status]').innerText(),/答對/);count++;
   }
   assert.equal(await page.locator('[role=progressbar]').getAttribute('aria-valuenow'),String(s.count));
   assert.equal(await page.getByRole('button',{name:'下一題'}).isDisabled(),true);
  }
  // Select a calculation question for review screenshots, and test persistence.
  await selectSet('ch10-1');await page.locator('.question-number').nth(11).click();
  await page.reload();await page.locator('.steps li').first().waitFor();assert.match(await page.locator('#question-title').innerText(),/稅率20%/);
  await page.screenshot({path:`${output}${viewport.width===1920?'wide':viewport.width>=900?'desktop':`mobile-${viewport.width}`}.png`,fullPage:true});
  results.push({viewport,questions:count,checks:'all correct/wrong choices, color, explanations, unit switching, boundary navigation, overflow and persistence passed'});
  writeFileSync(new URL(`../docs/ui-${viewport.width}.json`,import.meta.url),JSON.stringify({target,result:results.at(-1),errors},null,2));await context.close();
 }
 assert.deepEqual(errors,[]);
 writeFileSync(new URL('../docs/ui-results.json',import.meta.url),JSON.stringify({target,results,errors},null,2));console.log(JSON.stringify({results,errors},null,2));
}finally{await browser.close();if(server)server.close();}
