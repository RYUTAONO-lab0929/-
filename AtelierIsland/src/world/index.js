// 島の世界の入口。光、空、海、天気、建物、室内、影、遮蔽物の透過を持つ。カメラと移動は統合側。
import * as THREE from 'three';
import {generateTerrain, heightAt as groundAt, tileAt, surfaceOf, smooth} from './terrain.js';
import {collideOutdoor, collideRoom} from './collision.js';
import {U} from './shading.js';
import {makeTextures} from './textures.js';
import {Kit, makeMaterials} from './kit.js';
import {createGround, createPaving, buildWaterfront, createWater, heightTexture} from './ground.js';
import {createSky, makeEnv} from './sky.js';
import {createFoliage} from './foliage.js';
import {createHarbour, createBoat, P, forgetAtlas} from './harbour.js';
import {createBuildings} from './buildings.js';
import {createWeather, createHalos} from './weather.js';
import {createInterior} from './interior.js';
export {generateTerrain, validateTerrain} from './terrain.js';

/** 統合側で一度だけ呼ぶ、おすすめの描画設定 */
export function recommendRenderer(renderer) { renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.NeutralToneMapping; renderer.toneMappingExposure=1; renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFShadowMap; }

export function createWorld({renderer, scene, camera, island, seed=1}) {
  const terrain=generateTerrain(seed), T=makeTextures(), envRT=makeEnv(renderer), env=envRT.texture, hTex=heightTexture(terrain);
  const out=new THREE.Group(); out.name='outdoor'; const lamps=[];
  const mats=makeMaterials(T,env), fadeMats=makeMaterials(T,env,{fade:true});
  const ground=createGround(terrain,T); out.add(ground, createPaving(terrain,mats));
  const wk=new Kit(2); buildWaterfront(wk,terrain,P); out.add(wk.build(mats));
  const water=createWater(terrain,hTex); out.add(water.group);
  const harbour=createHarbour(T,mats,fadeMats,island); lamps.push(...harbour.lamps); out.add(harbour.group);
  const boat=createBoat(T,fadeMats,lamps); out.add(boat); out.add(createBuildings(fadeMats,harbour.flowers,lamps));
  const plants=createFoliage(terrain,harbour); out.add(plants.group);
  const weather=createWeather(hTex,terrain); out.add(weather.group); const halos=createHalos(lamps); out.add(halos.mesh);
  scene.add(out);
  const sky=createSky(scene); sky.zenith=new THREE.Color();
  const room=createInterior(T,env,renderer); room.group.name='gallery'; scene.add(room.group);

  const sun=new THREE.DirectionalLight('#fff',3), hemi=new THREE.HemisphereLight('#fff','#888',1); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); sun.shadow.bias=-.0005; sun.shadow.normalBias=.045; sun.shadow.radius=2.4; out.add(sun,sun.target,hemi);
  const points=[0,1,2,3].map(()=>{const l=new THREE.PointLight('#ffc286',0,9,1.4);out.add(l);return l;});
  const fog=new THREE.Fog('#fff',40,150), roomBg=new THREE.Color(), prev={fog:scene.fog,bg:scene.background};
  let area='outdoor', hour=8, time=0, rain=0, snow=0, wantRain=0, wantSnow=0, fresh=true, shadowHalf=0, skyKey='', disposed=false;
  const focus=new THREE.Vector3(island.spots.spawn.x,1,island.spots.spawn.z), L=new THREE.Vector3(), X=new THREE.Vector3(), UPV=new THREE.Vector3(), rainL=new THREE.Color(), size=new THREE.Vector2();
  const pick=(k)=>island.interactables.filter(i=>i.area===k).map(({area:_,...i})=>i);
  const spots=structuredClone(island.spots), lists={outdoor:pick('outdoor'),gallery:pick('gallery')};
  const showArea=()=>{ out.visible=area==='outdoor'; room.group.visible=!out.visible; sky.dome.visible=out.visible; scene.fog=out.visible?fog:null; scene.background=out.visible?null:roomBg; };

  function applySky() { const cl=Math.max(rain,snow*.8), key=`${hour.toFixed(3)}|${cl.toFixed(3)}`; if(key===skyKey) return; skyKey=key; sky.apply(hour,cl,snow); sky.zenith.copy(U.uSky.value);
    sun.color.copy(sky.sunColor); sun.intensity=sky.sunI; hemi.color.copy(sky.hemiSky); hemi.groundColor.copy(sky.hemiGround); hemi.intensity=sky.hemiI*1.12; fog.color.copy(sky.fog);  U.uGlow.value=sky.lamp; roomBg.set('#3b2c2b').lerp(new THREE.Color('#d8c3a8'),(1-sky.night)*.5); }
  function placeSun() { const dist=camera.position.distanceTo(focus), half=Math.max(15,Math.min(64,Math.ceil(dist*.98/5)*5)); if(half!==shadowHalf){ shadowHalf=half; Object.assign(sun.shadow.camera,{left:-half,right:half,top:half,bottom:-half,near:1,far:140}); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias=.03+half*.0012; }
    // 影の格子に合わせて動かし、歩いた時の影のちらつきを防ぐ
    const c=L.set(focus.x,0,focus.z-half*.3), tx=half*2/2048; X.crossVectors(UPV.set(0,1,0),sky.sunDir).normalize(); UPV.crossVectors(sky.sunDir,X); const a=c.dot(X),b=c.dot(UPV); c.addScaledVector(X,Math.round(a/tx)*tx-a).addScaledVector(UPV,Math.round(b/tx)*tx-b); sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sky.sunDir,70); }
  function placeLamps() { const d=lamps.map((p,i)=>[Math.hypot(p.x-focus.x,p.z-(focus.z-3)),i]).sort((a,b)=>a[0]-b[0]), edge=Math.min(26,d[4]?.[0]??26); for(let i=0;i<4;i++){ const l=points[i],q=d[i]; if(!q){l.intensity=0;continue;} const p=lamps[q[1]]; l.position.set(p.x,p.y-.12,p.z+.05); l.intensity=sky.lamp*7.5*(1-smooth(edge*.72,edge,q[0]))*(p.small?.6:1); } }

  const world={
    spots, terrain,
    setArea(a) { area=a==='gallery'?'gallery':'outdoor'; showArea(); },
    setTime({hour:h=12,minute:m=0}) { hour=((h+m/60)%24+24)%24; },
    setWeather(w) { wantRain=w==='rain'?1:0; wantSnow=w==='snow'?1:0; if(fresh){rain=wantRain;snow=wantSnow;} },
    setExhibit:(ex,resolve)=>room.setExhibit(ex,resolve), setFurniture:list=>room.setFurniture(list||[]),
    collide:(a,x,z,r=.3)=>a==='gallery'?collideRoom([...island.roomSolids,...room.solids],x,z,r):collideOutdoor(terrain,island.solids,x,z,r),
    heightAt:(a,x,z)=>a==='gallery'?0:groundAt(terrain,x,z),
    interactables:a=>lists[a]||[],
    surfaceAt:(a,x,z)=>a==='gallery'?(room.marble?'marble':'wood'):surfaceOf(tileAt(terrain,x,z)),
    /** 鑑賞カメラ用：掛かっている絵の中心と大きさ（室内座標）。空ならnull */
    artworkRect:()=>room.artwork?{...room.artwork}:null,
    update(dt,{focus:f,reducedMotion=false}={}) { if(disposed) return; dt=Math.min(.1,dt||0); if(f) focus.set(f.x,f.y??0,f.z); const m=reducedMotion?.25:1; time+=dt*(reducedMotion?.5:1);
      const k=fresh?1:1-Math.exp(-dt*1.1); rain+=(wantRain-rain)*k; snow+=(wantSnow-snow)*k; if(Math.abs(rain-wantRain)<.004)rain=wantRain; if(Math.abs(snow-wantSnow)<.004)snow=wantSnow; fresh=false;
      U.uTime.value=time; U.uWind.value=m*(1+rain*.7); U.uWet.value+=(rain-U.uWet.value)*Math.min(1,Math.max(k,rain===wantRain&&!rain?dt*.25:k)); U.uRain.value=rain*(reducedMotion?.4:1); U.uSnow.value=snow; U.uFocus.value.copy(focus); applySky();
      { const cl=Math.max(rain,snow*.8), d=camera.position.distanceTo(focus); fog.near=d+(sky.haze?4:14)-cl*6; fog.far=d+130-cl*50-sky.haze*45; }
      if(area==='outdoor'){ sky.dome.position.copy(camera.position); const reach=Math.max(1,camera.position.distanceTo(focus)/17); plants.update(focus.x,focus.z,reach); placeSun(); placeLamps(); boat.userData.update(time,m); water.update(time); rainL.copy(sky.hemiSky).lerp(new THREE.Color(1,1,1),.35).multiplyScalar(.62+.38*(1-sky.night)); weather.set(rain,snow,focus,rainL,reducedMotion); renderer.getDrawingBufferSize(size); halos.set(sky.lamp*(1-.0*rain),size.y); }
      else room.light(sky,Math.max(rain,snow*.7),time,reducedMotion); },
    dispose() { disposed=true; scene.remove(out,room.group,sky.dome); const seen=new Set(); for(const root of [out,room.group,sky.dome]) root.traverse(o=>{ o.geometry?.dispose(); o.shadow?.map?.dispose?.(); if(o.isInstancedMesh) o.dispose(); for(const mt of [o.material].flat()) if(mt&&!seen.has(mt)){ seen.add(mt); for(const v of Object.values(mt)) if(v?.isTexture) v.dispose(); for(const v of Object.values(mt.userData?.uniforms||mt.uniforms||{})) if(v?.value?.isTexture) v.value.dispose(); mt.dispose(); } }); Object.values(T).forEach(t=>t.dispose()); hTex.dispose(); envRT.dispose(); forgetAtlas(); scene.fog=prev.fog; scene.background=prev.bg; },
  };
  room.setExhibit(null); const setEx=world.setExhibit; world.setExhibit=(ex,res)=>{room.marble=ex?.floor==='marble';setEx(ex,res);}; showArea(); world.setTime({hour:8,minute:0}); return world;
}
