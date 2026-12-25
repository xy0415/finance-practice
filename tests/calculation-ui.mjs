import { chromium } from '@playwright/test';
import serverChromium from '@sparticuz/chromium';
import { readFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
const data=JSON.parse(readFileSync('src/data/subjects/financial-management-final-selected.json'));
assert.deepEqual(data.sets.map(s=>data.questions.filter(q=>q.setId===s.id).map(q=>q.number)),[[4,6,16,24],[12,13,15,19,25,33,34],[4,11,14,17,27],[8,10,11,14,19,21]]);
const root=resolve('dist');
const server=createServer((req,res)=>{try{const rel=decodeURIComponent(req.url.split('?')[0]).replace(/^\/finance-practice\//,'');const path=resolve(root,rel||'index.html');if(!path.startsWith(root+'/')&&path!==root+'/index.html'){res.writeHead(403).end();return;}res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css'})[extname(path)]||'application/octet-stream');res.end(readFileSync(path));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(4322,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:await serverChromium.executablePath(),headless:true,args:serverChromium.args});
mkdirSync('../tmp/website-check',{recursive:true});
try{
 for(const width of [1440,390,320]){
  const context=await browser.newContext({viewport:{width,height:900}});const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4322/finance-practice/');
  await page.locator('.exam-card').filter({hasText:'二上期末勾選計算題'}).click();
  for(const s of data.sets){
   if(width<=900)await page.locator('#unit-select').selectOption(s.id);else await page.locator('.set-button').nth(data.sets.indexOf(s)).click();
   const qs=data.questions.filter(q=>q.setId===s.id);
   for(let i=0;i<qs.length;i++){
    const q=qs[i];await page.locator('.question-number').nth(i).click();
    assert.equal(await page.locator('#question-title').innerText(),q.translation||q.question);
    if(q.translation){await page.locator('.original-question summary').click();assert.equal(await page.locator('.original-question p').innerText(),q.question);await page.locator('.original-question summary').click();}
    assert.equal(await page.locator('.explanation-body').count(),0);
    await page.getByRole('button',{name:'查看答案與詳解',exact:true}).click();
    assert.equal(await page.locator('.concept').innerText(),q.explanation.concept);
    assert.deepEqual(await page.locator('.steps li p').allTextContents(),q.explanation.steps);
    assert.equal(await page.locator('.unit-progress b').innerText(),String(i));
    await page.getByRole('button',{name:'需複習',exact:true}).click();
    assert.ok((await page.getByRole('status').innerText()).includes('需複習'));
    await page.getByRole('button',{name:'重做此題',exact:true}).click();
    assert.equal(await page.locator('.explanation-body').count(),0);
    await page.getByRole('button',{name:'查看答案與詳解',exact:true}).click();
    await page.getByRole('button',{name:'答對',exact:true}).click();
    assert.ok((await page.getByRole('status').innerText()).includes('答對'));
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${width} overflow ${q.id}`);
   }
  }
  await page.reload();await page.getByRole('button',{name:'重做此題'}).waitFor();
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('quiz-hub-v1')));
  assert.equal(Object.keys(saved.answers).length,22);
  await page.screenshot({path:`../tmp/website-check/calculation-${width}.png`,fullPage:true,animations:'disabled'});
  await page.getByRole('button',{name:'刷題網站首頁',exact:true}).click();
  assert.equal(await page.locator('.exam-card').count(),2);
  assert.ok((await page.locator('.total').innerText()).includes('119'));
  await page.locator('.exam-card').filter({hasText:'二上期末考'}).click();
  await page.locator('[data-option="0"]').click();
  assert.equal(await page.locator('.answer-correct').count(),1);
  assert.deepEqual(errors,[]);console.log(`${width}px: 22 calculation questions, reveal/self-review/retry/persistence, original quiz and overflow passed`);
  await context.close();
 }
}finally{await browser.close();await new Promise(r=>server.close(r));}
