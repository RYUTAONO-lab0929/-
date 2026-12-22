// node には importmap がないので、three という名前だけを同梱品へつなぐ
const base=new URL('../../vendor/three/',import.meta.url);
export async function resolve(name,ctx,next) {
  if (name==='three') return {url:new URL('three.module.js',base).href,shortCircuit:true};
  if (name.startsWith('three/addons/')) return {url:new URL('addons/'+name.slice(13),base).href,shortCircuit:true};
  return next(name,ctx);
}
