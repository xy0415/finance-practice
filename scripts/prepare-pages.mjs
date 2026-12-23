import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
await mkdir('docs',{recursive:true});
for(const name of await readdir('docs'))if(name==='_astro')await rm(`docs/${name}`,{recursive:true});
await cp('dist','docs',{recursive:true});
await writeFile('docs/.nojekyll','');
console.log('GitHub Pages 發布檔案已更新至 docs/');
