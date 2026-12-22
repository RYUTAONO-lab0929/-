// 読んで確かめるための抜き出し。node tools/lines/sample.mjs <住民> <件数> <種> [composed|written] [話題]
import path from 'node:path'; import {fileURLToPath} from 'node:url'; import {build,hash} from './build.mjs'
const [r,n=50,seed='1',kind='composed',topic]=process.argv.slice(2), root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..')
for(const e of build(root).entries.filter(e=>(r==='all'||e.resident===r)&&e.kind===kind&&(!topic||e.topic===topic)).map(e=>[hash(seed+e.id),e]).sort((a,b)=>a[0]-b[0]).slice(0,+n).map(x=>x[1]))
  console.log(e.id.replace(/^\w+\./,''),'|',e.lines.join(' / '),'|',JSON.stringify(e.when))
