import { chromium } from '@playwright/test';
import serverChromium from '@sparticuz/chromium';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, extname } from 'node:path';
import assert from 'node:assert/strict';
const root=fileURLToPath(new URL('../dist/',import.meta.url));
const server=createServer((req,res)=>{
 try {
  const rel=new URL(req.url,'http://localhost').pathname.replace(/^\/finance-practice\//,'');
  const path=resolve(root,rel||'index.html');
  if(!path.startsWith(root)){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.webmanifest':'application/manifest+json','.png':'image/png'})[extname(path)]||'application/octet-stream');
  res.end(readFileSync(path));
 } catch { res.writeHead(404).end(); }
});
await new Promise(r=>server.listen(4326,'127.0.0.1',r));
const url='http://127.0.0.1:4326/finance-practice/';
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,headless:true,args:['--no-sandbox']}:
 process.platform==='win32'?{channel:'msedge'}:{executablePath:await serverChromium.executablePath(),headless:true,args:serverChromium.args});
try {
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
 const page=await context.newPage();
 const errors=[]; page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);
 const manifest=JSON.parse(await (await context.request.get(url+'manifest.webmanifest')).text());
 assert.equal(manifest.display,'standalone'); assert.equal(manifest.id,'/finance-practice/');
 for(const icon of manifest.icons) assert.equal((await context.request.get(url+icon.src)).status(),200);
 await page.evaluate(()=>navigator.serviceWorker.ready);
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 const cached=await page.evaluate(async()=> { const keys=await caches.keys();return (await (await caches.open(keys.find(x=>x.startsWith('finquiz-pwa-')))).keys()).map(x=>x.url); });
 assert.ok(cached.some(x=>x.includes('Practice.')));assert.ok(cached.includes(url));
 await page.locator('.exam-card',{hasText:'選擇題庫'}).click();
 await page.locator('[data-option]').first().click();
 await page.getByRole('button',{name:'送出答案'}).click();
 await page.getByRole('button',{name:'下一題'}).waitFor();
 const progress=await page.evaluate(()=>localStorage.getItem('quiz-hub-v1'));
 assert.ok(JSON.parse(progress).answers && Object.keys(JSON.parse(progress).answers).length===1);
 await context.setOffline(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'下一題'}).click();
 await page.locator('[data-option]').first().click();
 await page.getByRole('button',{name:'送出答案'}).click();
 const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('quiz-hub-v1')));
 assert.equal(Object.keys(stored.answers).length,2);
 await page.getByRole('button',{name:'設定',exact:true}).click();
 const ready=page.waitForEvent('download');
 await page.getByRole('button',{name:'備份',exact:true}).click();
 const download=await ready;
 const backup=await download.path();
 assert.ok(backup);
 assert.equal(download.suggestedFilename(),'FinQuiz-作答備份.json');
 const transferred=await browser.newContext({viewport:{width:390,height:844}});
 const migrated=await transferred.newPage(); await migrated.goto(url);
 await migrated.getByRole('button',{name:'設定',exact:true}).click();
 migrated.on('dialog',d=>d.accept());
 await migrated.locator('input[type=file]').setInputFiles(backup);
 await migrated.waitForFunction(()=>Object.keys(JSON.parse(localStorage.getItem('quiz-hub-v1')||'{}').answers||{}).length===2);
 await migrated.getByRole('heading',{name:'財務管理',exact:true}).waitFor();
 assert.equal(Object.keys(await migrated.evaluate(()=>JSON.parse(localStorage.getItem('quiz-hub-v1')).answers)).length,2);
 await page.goto(url,{waitUntil:'domcontentloaded'});
 await page.locator('.exam-card',{hasText:'計算題庫'}).click();
 const numberInputs=page.locator('#parts-answer input[inputmode=decimal]');
 await numberInputs.first().waitFor();
 assert.equal(await numberInputs.count(),3);
 for(const [i,value] of ['80','1065.15','1136.03'].entries()) await numberInputs.nth(i).fill(value);
 await page.locator('button[form=parts-answer]').click();
 await page.getByText('整題答對',{exact:true}).waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS manifest, icons, service-worker control, offline reload and both choice/calculation scoring, local backup/restore across isolated contexts.');
 await transferred.close();await context.close();
} finally {await browser.close();server.close();}
