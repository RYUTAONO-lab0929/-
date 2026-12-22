// 開発専用の撮影。ATELIER_PW に playwright-core の index.mjs の絶対パスを指定。
// node tools/shot.mjs <url> <out.png> [待ちms] [ページ内で実行するJS]  （JSのあとにもう一度待つ）
import {pathToFileURL} from 'node:url';
const {chromium}=await import(pathToFileURL(process.env.ATELIER_PW).href);
const [url,out,wait='3000',js]=process.argv.slice(2);
const b=await chromium.launch({channel:'chrome',headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage({viewport:{width:1440,height:810}}); let bad=0;
p.on('console',m=>{if(['error','warning'].includes(m.type())){console.log(m.type()+': '+m.text());if(m.type()==='error')bad++;}});
p.on('pageerror',e=>{console.log('pageerror: '+e.message);bad++;});
await p.goto(url); await p.waitForTimeout(+wait);
if(js){console.log(JSON.stringify(await p.evaluate(js)));await p.waitForTimeout(+wait);}
await p.screenshot({path:out}); await b.close(); process.exitCode=bad?1:0;
