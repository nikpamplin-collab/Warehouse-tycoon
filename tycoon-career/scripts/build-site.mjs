import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {join,resolve,basename} from 'node:path';
const source=resolve(process.env.WT_BUILD_DIR||new URL('../solo/',import.meta.url).pathname);
const htmlPath=join(source,'index.html'), raw=readFileSync(htmlPath,'utf8');
const release=raw.match(/<title>Warehouse Tycoon DOTv([\d.]+)<\/title>/)?.[1];
if(!release||!raw.includes('DOTv'+release+' · Saved on this device'))throw Error('Expected a matching solo version title and footer');
const out=new URL('../generated/site/',import.meta.url);
mkdirSync(out,{recursive:true});
const filenames=new Set([...raw.matchAll(/(?:src|href)="([\w.-]+)(?:\?[^"]*)?"/g)].map(m=>m[1]));
for(const name of [...filenames,'dotv32-fields.webp'])copyFileSync(join(source,name),new URL(name,out));
const at=raw.indexOf('try{const previous=localStorage.getItem(key);');
if(at<0)throw Error('Expected solo startup hook');
let html=raw.slice(0,at)+'</script><script src="career-client.js?ui='+release+'"></script></body></html>';
const lobby='<section id="career-lobby" class="panel"><p class="career-kicker">WAREHOUSE TYCOON · MULTIPLAYER</p><h1>Warehouse Tycoon Duel</h1><p>The full Free Play game for two players. Run separate businesses and compete for the same work.</p><label for="career-mode">How do you want to play?</label><select id="career-mode"><option value="sandbox">Free Play · 30-year career</option><option value="cash">Cash Squeeze · 8 months</option><option value="peak">Peak Contract · 6 months</option><option value="region">Win Back the Region · 10 months</option></select><label class="d22-choice"><input type="checkbox" id="career-guide"> Play the optional First Contract guide</label><p id="career-error" role="alert"></p><button class="d27-button advance" id="career-create">Create Duel</button><a href="/classic/">Open a Classic Duel</a></section>';
const bar='<section id="career-bar" aria-label="Online match"><p id="career-status" role="status"></p><div class="career-links"><button class="d27-button" id="career-invite" hidden>Copy invite</button><details id="career-links"><summary>Match links</summary><button class="d27-button quiet" id="career-recover">Copy my private recovery link</button></details></div><input id="career-link" aria-label="Link to copy" readonly hidden></section><p id="career-action-error" role="alert" hidden></p>';
html=html.replace(/<title>Warehouse Tycoon DOTv[\d.]+<\/title>/,'<title>Warehouse Tycoon | Duel</title>')
 .replace('</head>','<link rel="stylesheet" href="career-shell.css?ui=4"></head>')
 .replace('<body>','<body class="career-page" data-career-lobby>'+lobby)
 .replace('<main>','<main>'+bar)
 .replace('DOTv'+release+' · Saved on this device','Duel v'+release+' · Progress saved online');
writeFileSync(new URL('index.html',out),html);
const hall=new URL('dotv45-hall.js',out);
writeFileSync(hall,readFileSync(hall,'utf8')
 .replace("'https://warehouse-tycoon-duel.nik-pamplin.workers.dev/api/hall-of-fame'","location.origin+'/api/hall-of-fame'")
 .replace('if(id)url.searchParams',"url.searchParams.set('formats','full'); if(id)url.searchParams")
 .replace('Duel (12 months)','Duel (30 years) and Classic Duel (12 months)')
 .replace('<option value="duel">Duel</option>','<option value="duel-career">Duel</option><option value="duel">Classic Duel</option>')
 .replace("e.mode==='duel'?'Duel':'Free Play'","e.mode==='duel-career'?'Duel':e.mode==='duel'?'Classic Duel':'Free Play'")
 .replace('Your score is saved on this device.','Your score is saved online.'));
for(const asset of ['career-client.js','career-shell.css'])copyFileSync(new URL('../public/'+asset,import.meta.url),new URL(asset,out));
writeFileSync(new URL('_headers',out),'/*\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n');
