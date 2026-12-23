// タイトルの絵と題字を、Unity版のために書き出す。使い方: ATELIER_PW=… node tools/title/render.mjs <出力先>
import {launch} from '../../tests/e2e/pad.mjs'
import {mkdirSync} from 'node:fs'
const out=process.argv[2];mkdirSync(out,{recursive:true});const g=await launch({port:5355,out});await g.page.setViewportSize({width:2560,height:1440});await g.open('?dev=1');await g.wait(5000)
await g.page.addStyleTag({content:'.aj-title-in,.aj-title>.aj-guide{visibility:hidden!important}'});await g.page.screenshot({path:out+'/sea.png'})
await g.page.evaluate(()=>{const l=document.querySelector('.aj-logo').cloneNode(true);document.body.innerHTML='';document.documentElement.style.background='transparent';document.body.style.cssText='background:transparent;margin:0';const d=document.createElement('div');d.style.cssText='position:fixed;left:0;top:0;width:1420px;padding:20px;background:transparent';l.setAttribute('style','width:1380px;height:auto;display:block;filter:drop-shadow(0 16px 14px rgba(80,45,20,.24))');d.append(l);document.body.append(d);d.id='L'})
await g.wait(3500);await (await g.page.$('#L')).screenshot({path:out+'/logo.png',omitBackground:true});console.log(g.errors);await g.close()
