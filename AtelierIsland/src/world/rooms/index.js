// 部屋の入口。museum と abroad は、初めて使われた時に作る。
import {createMuseum} from './museum.js';
import {createAbroad} from './abroad.js';
export {hangLayout, HANG, MUSEUM, ABROAD} from './layout.js';
/**
 * createRooms({renderer, textures?, env?}) -> {museum, abroad, has(id), dispose()}
 * textures は makeTextures() の結果、env は makeEnv(renderer).texture。渡せば共用し、こちらでは捨てない。
 */
export function createRooms({renderer, textures=null, env=null}) {
  const made={}, get=(id,make)=>made[id]??=make({renderer,textures,env});
  return {get museum(){return get('museum',createMuseum);}, get abroad(){return get('abroad',createAbroad);}, has:id=>!!made[id], dispose(){for (const id of Object.keys(made)) { made[id].dispose(); delete made[id]; }}};
}
