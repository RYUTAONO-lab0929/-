// キャストの入口。契約: docs/CONTRACT.md「src/cast/index.js」
import * as THREE from 'three';
import {createMotion,MOTIONS,MOODS} from './motion.js';
import {buildSkeleton,createRig} from './rig.js';
import {createMaterial,blankTexture} from './material.js';
import {makeAtlas} from './paint.js';
import {hex} from './build.js';
import {build as perne} from './chars/perne.js';
import {build as sepio} from './chars/sepio.js';
import {build as ryumi} from './chars/ryumi.js';
import {build as mimosa} from './chars/mimosa.js';
import {build as grano} from './chars/grano.js';
import {build as nocta} from './chars/nocta.js';
import {build as polka} from './chars/polka.js';
import {build as fuki} from './chars/fuki.js';
import {build as loupe} from './chars/loupe.js';
import {build as marino} from './chars/marino.js';
import {build as coco} from './chars/coco.js';
import {build as oribe} from './chars/oribe.js';
import {build as player} from './chars/player.js';

const CAST={perne,sepio,ryumi,mimosa,grano,nocta,polka,fuki,loupe,marino,coco,oribe,player},SHELLS=3,cache=new Map();
export const CAST_IDS=Object.freeze(Object.keys(CAST));
export {MOTIONS,MOODS};

function geometryFrom(b,pick){
  const g=new THREE.BufferGeometry(),n=b.count;
  let map=null,list=null,idx=b.idx,layers=1;
  if(pick){ // 毛のある面だけを抜き出し、層の数だけ重ねる
    layers=pick;map=new Int32Array(n).fill(-1);list=[];const out=[];
    for(let t=0;t<idx.length;t+=3){const a=idx[t],c=idx[t+1],d=idx[t+2];if(!(b.ex[a*4]>0&&b.ex[c*4]>0&&b.ex[d*4]>0))continue;for(const v of [a,c,d]){if(map[v]<0){map[v]=list.length;list.push(v);}out.push(map[v]);}}
    idx=[];for(let k=0;k<layers;k++)for(const v of out)idx.push(v+k*list.length);
  }
  const N=list?list.length*layers:n;
  const put=(name,src,size,Arr,norm)=>{const a=new Arr(N*size);if(!list)a.set(norm?src.map(v=>Math.max(0,Math.min(255,Math.round(v*255)))):src);
    else for(let k=0;k<layers;k++)for(let i=0;i<list.length;i++)for(let j=0;j<size;j++){const v=src[list[i]*size+j];a[(k*list.length+i)*size+j]=norm?Math.max(0,Math.min(255,Math.round(v*255))):v;}
    g.setAttribute(name,new THREE.BufferAttribute(a,size,!!norm));};
  put('position',b.pos,3,Float32Array);put('normal',b.nor,3,Float32Array);put('color',b.col,3,Float32Array);put('aMat',b.mat,4,Uint8Array,true);put('aEx',b.ex,4,Float32Array);put('aUv',b.uv,2,Float32Array);put('skinIndex',b.si,4,Uint8Array);put('skinWeight',b.sw,4,Float32Array);
  if(list){const s=new Float32Array(N);for(let k=0;k<layers;k++)s.fill((k+1)/layers,k*list.length,(k+1)*list.length);g.setAttribute('aShell',new THREE.BufferAttribute(s,1));}
  g.setIndex(N>65535?new THREE.Uint32BufferAttribute(idx,1):new THREE.Uint16BufferAttribute(idx,1));
  g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,.7,0),1.15);g.boundingBox=new THREE.Box3(new THREE.Vector3(-.9,0,-.9),new THREE.Vector3(.9,1.7,.9));
  return g;
}

function assets(id,opts){
  let a=cache.get(id);if(a){a.refs++;return a;}
  const now=()=>globalThis.performance?.now?.()??0,t0=now(),{spec,builder}=CAST[id]();const t1=now();
  const geometry=geometryFrom(builder),shell=geometryFrom(builder,SHELLS),canvas=makeAtlas(spec,opts.createCanvas);
  let decal=blankTexture();
  if(canvas){decal=new THREE.CanvasTexture(canvas);decal.colorSpace=THREE.SRGBColorSpace;decal.premultiplyAlpha=true;decal.anisotropy=8;}
  a={id,spec,geometry,shell,decal,own:!!canvas,refs:1,stats:{mesh:+(t1-t0).toFixed(1),total:+(now()-t0).toFixed(1),triangles:geometry.index.count/3+shell.index.count/3,base:geometry.index.count/3,shells:shell.index.count/3,parts:builder.log,bones:Object.keys(spec.skeleton).length}};
  cache.set(id,a);return a;
}

// 契約外の補助: 形だけ先に作っておく（読み込み中に1人ずつ呼べば、登場の瞬間に止まらない）。返り値を呼ぶと手放す
export function preload(id,opts={}){
  if(!CAST[id])throw new Error('知らないキャスト: '+id);
  const a=assets(id,opts);let held=true;return ()=>{if(held){held=false;release(a);}};
}
function release(a){if(--a.refs<=0){a.geometry.dispose();a.shell.dispose();if(a.own)a.decal.dispose();cache.delete(a.id);}}

export function createCharacter(id,opts={}){
  if(!CAST[id])throw new Error('知らないキャスト: '+id);
  const t0=globalThis.performance?.now?.()??0,a=assets(id,opts),{spec}=a,{bones,skeleton}=buildSkeleton(spec.skeleton),lin=(s)=>new THREE.Color().fromArray(hex(s));
  const tint=new THREE.Color(1,1,1);if(opts.color!==undefined)tint.set(opts.color);else if(spec.tint)tint.set(spec.tint);
  const blush={value:0},uniforms={uTint:{value:tint},uBlush:blush,uCheek:{value:new THREE.Vector4(...spec.cheek)},uCheekCol:{value:lin(spec.cheekCol)},uMosA:{value:lin(spec.mosaic?.[0]||'#c49a4c')},uMosB:{value:lin(spec.mosaic?.[1]||'#e2bd6c')},uFine:{value:spec.furContrast??1}};
  const m1=createMaterial({decal:a.decal,uniforms}),m2=createMaterial({decal:a.decal,uniforms,shell:true});
  const group=new THREE.Group(),mesh=new THREE.SkinnedMesh(a.geometry,m1),fur=new THREE.SkinnedMesh(a.shell,m2),sphere=new THREE.Sphere(new THREE.Vector3(0,.7,0),1.3);
  group.name='cast:'+id;mesh.name=id;fur.name=id+':fur';mesh.add(bones.hips);mesh.bind(skeleton,new THREE.Matrix4());fur.bind(skeleton,new THREE.Matrix4());
  mesh.castShadow=true;mesh.receiveShadow=fur.receiveShadow=true;for(const m of [mesh,fur]){m.boundingSphere=sphere;m.frustumCulled=true;}
  fur.renderOrder=1;group.add(mesh,fur);group.userData.cast=id;
  const motion=createMotion(spec),rig=createRig(spec,bones),target=new THREE.Vector3(),local=new THREE.Vector3(),inv=new THREE.Matrix4();let looking=false,dead=false;
  const headY=spec.skeleton.head.pos[1]+.18;
  const update=(dt)=>{if(dead)return;
    if(looking){group.updateWorldMatrix(true,false);local.copy(target).applyMatrix4(inv.copy(group.matrixWorld).invert());const r=Math.hypot(local.x,local.z);
      if(r<.05)motion.look(0,0,false);else{let y=Math.atan2(local.x,local.z);const back=Math.abs(y)>2.5;motion.look(back?0:y,Math.atan2(local.y-headY,r),!back);}}
    else motion.look(0,0,false);
    const p=motion.update(dt);rig(p);blush.value=motion.pose[blushI];};
  if(opts.seatHeight!==undefined)motion.setSeat(opts.seatHeight);
  update(1/60);
  return {group,height:spec.height,setMotion:motion.setMotion,setMood:motion.setMood,setSpeed:motion.setSpeed,
    lookAt(v){if(v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.z)){target.set(v.x,v.y,v.z);looking=true;}else looking=false;},
    onFootstep:motion.onFootstep,
    // 契約外の補助: 座面の高さに合わせて座る（nullで自然な高さ）
    setSeatHeight:motion.setSeat,seatHeight:spec.sit.seat,update,bones,stats:{...a.stats,create:+((globalThis.performance?.now?.()??0)-t0).toFixed(1)},pose:motion.pose,motionState:motion.state,
    dispose(){if(dead)return;dead=true;group.removeFromParent();m1.dispose();m2.dispose();skeleton.dispose();motion.state.cb.length=0;release(a);}};
}
import {CH} from './motion.js';const blushI=CH.blush;
