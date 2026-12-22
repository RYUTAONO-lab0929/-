// 依存なしの静的サーバー。`node tools/play.mjs [--port 5173] [--no-open]`
import http from 'node:http'; import {readFile} from 'node:fs/promises'; import path from 'node:path';
import {fileURLToPath} from 'node:url'; import {spawn} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const i=process.argv.indexOf('--port'); const port=i>0?Number(process.argv[i+1]):5173;
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml'};
const server=http.createServer(async(q,r)=>{
  try{
    if(q.url==='/favicon.ico'){r.writeHead(204).end();return;}
    let p=decodeURIComponent(new URL(q.url,'http://x').pathname); if(p.endsWith('/'))p+='index.html';
    const f=path.resolve(root,'.'+p); if(f!==root&&!f.startsWith(root+path.sep)){r.writeHead(403).end();return;}
    const b=await readFile(f); r.writeHead(200,{'content-type':types[path.extname(f)]??'application/octet-stream','cache-control':'no-store'}); r.end(b);
  }catch{r.writeHead(404).end('not found');}
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?`ポート${port}は使用中。--port で別の番号を指定して`:e.message);process.exit(1);});
server.listen(port,'127.0.0.1',()=>{const u=`http://127.0.0.1:${port}/`;console.log('みんなのアトリエじま: '+u);
  if(!process.argv.includes('--no-open')&&process.platform==='darwin')spawn('open',[u],{stdio:'ignore',detached:true}).unref();});
