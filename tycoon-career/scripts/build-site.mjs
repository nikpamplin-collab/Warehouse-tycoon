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
let html=raw.slice(0,at)+'</script><script src="career-client.js?ui=2"></script></body></html>';
const lobby='<section id="career-lobby" class="panel"><p class="career-kicker">WAREHOUSE TYCOON · MULTIPLAYER</p><h1>Online Career</h1><p>Two companies. One market. Run your own warehouse and compete for the same work.</p><p id="career-error" role="alert"></p><button class="d27-button advance" id="career-create">Create career</button><a href="/">Play the short Duel instead</a></section>';
const bar='<section id="career-bar" aria-label="Online match"><p id="career-status" role="status"></p><div class="career-links"><button class="d27-button" id="career-invite" hidden>Copy invite</button><details id="career-links"><summary>Match links</summary><button class="d27-button quiet" id="career-recover">Copy my private recovery link</button></details></div><input id="career-link" aria-label="Link to copy" readonly hidden></section><p id="career-action-error" role="alert" hidden></p>';
html=html.replace('<title>Warehouse Tycoon DOTv44</title>','<title>Warehouse Tycoon | Online Career</title>')
 .replace('</head>','<link rel="stylesheet" href="career-shell.css?ui=3"></head>')
 .replace('<body>','<body class="career-page" data-career-lobby>'+lobby)
 .replace('<main>','<main>'+bar)
 .replace('DOTv43 · Saved on this device','Online Career · Progress saved online');
writeFileSync(new URL('index.html',out),html);
for(const asset of ['career-client.js','career-shell.css'])copyFileSync(new URL('../public/'+asset,import.meta.url),new URL(asset,out));
writeFileSync(new URL('_headers',out),'/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n');
