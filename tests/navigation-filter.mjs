import {chromium} from '@playwright/test';
import serverChromium from '@sparticuz/chromium';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {resolve,extname} from 'node:path';
const root = resolve('dist');
const data=JSON.parse(readFileSync('src/data/subjects/financial-management.json','utf8'));
const server=createServer((req,res)=>{
 try {const path=resolve(root,new URL(req.url,'http://localhost').pathname.replace(/^\/finance-practice\//,'')||'index.html');
 if(!path.startsWith(root+'/')){res.writeHead(403).end();return;}
 res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json'})[extname(path)]||'application/octet-stream');res.end(readFileSync(path));}catch{res.writeHead(404).end();}
});
await new Promise(r=>server.listen(4337,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:await serverChromium.executablePath(),headless:true,args:serverChromium.args});
try{
 for(const width of [320,390,1440]){
  const context=await browser.newContext({viewport:{width,height:900}});
  const page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.TEST_URL||'http://127.0.0.1:4337/finance-practice/');
  await page.locator('.exam-card',{hasText:'選擇題庫'}).click();
  await page.locator('[data-option]').first().click();
  await page.locator('.unit-tab').nth(1).click();
  assert.equal(await page.locator('.option-chosen').count(),0,'staged answer must not transfer to new unit');
  assert.equal(await page.getByRole('button',{name:'送出答案'}).isDisabled(),true);
  await page.locator('.unit-tab').first().click();
  await page.getByRole('combobox',{name:'篩選題目'}).selectOption('todo');
  const initial=await page.locator('#question-title').innerText();
  const answer=data.questions.find(q=>q.question===initial);
  assert.ok(answer);
  await page.locator('[data-option="'+answer.correctIndex+'"]').click();
  await page.getByRole('button',{name:'送出答案'}).click();
  assert.equal(await page.locator('#question-title').innerText(),initial,'answer feedback must remain on screen');
  assert.equal(await page.locator('.answer-correct').count(),1);
  await page.locator('.skip-link').evaluate(el=>el.click());
  assert.equal(await page.locator('#question-title').innerText(),initial);
  assert.match(page.url(),/#exam=/);
  await page.getByRole('button',{name:'全部重刷'}).click();
  assert.match(await page.locator('.confirm-text').innerText(),/未作答.*97 題/);
  await page.getByRole('button',{name:'取消',exact:true}).click();
  assert.equal(await page.locator('.answer-correct').count(),1);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  assert.deepEqual(errors,[]);
  await context.close();console.log('PASS navigation/filter/skip/reset '+width);
 }
}finally{await browser.close();server.close();}
