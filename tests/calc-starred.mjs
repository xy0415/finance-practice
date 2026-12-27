import { chromium } from '@playwright/test';
import serverChromium from '@sparticuz/chromium';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve, extname } from 'node:path';
const calc=JSON.parse(readFileSync(new URL('../src/data/subjects/financial-management-final-selected.json',import.meta.url)));
const q=calc.questions[0];
const root=new URL('../dist/',import.meta.url).pathname;
const server=createServer((req,res)=>{try{const rel=decodeURIComponent(req.url.split('?')[0]).replace(/^\/finance-practice\//,'');const path=resolve(root,rel||'index.html');const body=readFileSync(path);res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml'})[extname(path)]||'application/octet-stream');res.end(body);}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(4323,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:await serverChromium.executablePath(),headless:true,args:serverChromium.args});
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844}});
 const page=await ctx.newPage();
 await page.goto('http://127.0.0.1:4323/finance-practice/');
 await page.evaluate((id)=>{localStorage.setItem('quiz-hub-v1',JSON.stringify({answers:{},meta:{[id]:{wrong:0,attempts:0,streak:0,inReview:false,favorite:true}}}));},q.id);
 await page.reload();
 await page.locator('.exam-card',{hasText:'二上期末勾選計算題'}).click();
 await page.getByRole('tab',{name:/星號題目（1）/}).click();
 await page.getByRole('button',{name:'送出整題'}).waitFor();
 assert.equal(await page.getByRole('button',{name:'全部重刷'}).count(),1);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('quiz-hub-v1')));
 assert.deepEqual(saved.partAnswers??{},{}); // 練習計算紀錄未被星號模式污染
 console.log('CALC STARRED OK',q.id);
}finally{await browser.close();server.close();}
