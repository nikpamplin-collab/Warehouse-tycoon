import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {join,resolve,basename} from 'node:path';
const source=resolve(process.env.WT_BUILD_DIR||new URL('../solo/',import.meta.url).pathname);
const htmlPath=join(source,'index.html'), raw=readFileSync(htmlPath,'utf8');
const out=new URL('../generated/site/',import.meta.url);
mkdirSync(out,{recursive:true});
const filenames=new Set([...raw.matchAll(/(?:src|href)="([\w.-]+)(?:\?[^"]*)?"/g)].map(m=>m[1]));
for(const name of [...filenames,'dotv32-fields.webp'])copyFileSync(join(source,name),new URL(name,out));
const at=raw.indexOf('try{const previous=localStorage.getItem(key);');
if(at<0)throw Error('Expected v44 startup hook');
let html=raw.slice(0,at)+'</script><script src="career-client.js"></script></body></html>';
html=html.replace('<title>Warehouse Tycoon DOTv44</title>','<title>Warehouse Tycoon | Online Career</title>')
 .replace('<body>','<body><section id="career-lobby" class="panel" style="max-width:680px;margin:1rem auto;padding:1rem"><h1>Online Career</h1><p>Two companies. One market. Play the full warehouse career together.</p><p id="career-error" role="alert"></p><button class="btn" id="career-create">Create career</button></section><div id="career-game" hidden><div id="career-bar" class="panel" style="margin:0 auto;max-width:1180px;padding:.35rem .6rem"><p id="career-status" role="status" style="margin:.15rem"></p><button class="btn secondary" id="career-invite" hidden>Copy invite</button> <button class="btn secondary" id="career-recover">Copy my private recovery link</button><input id="career-link" aria-label="Link to copy" readonly hidden></div>')
 .replace('</body>','</div></body>');
writeFileSync(new URL('index.html',out),html);
copyFileSync(new URL('../public/career-client.js',import.meta.url),new URL('career-client.js',out));
writeFileSync(new URL('_headers',out),'/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n');
