// 採取点の小物と、きらっと光る目印。拾った日は消え、解放前の花畑の分は出さない。
import * as THREE from 'three';
import {flower, prize} from './flora.js';
import {active} from './layout.js';
import {mat4} from '../kit.js';
import {U} from '../shading.js';
export function createGather(island, height, mat) {
  const group=new THREE.Group(), spots=island.gather||[], hidden=new Set(), kinds=[...new Set(spots.map(s=>s.itemId))]; group.name='gather';
  const geos={}; for (const id of kinds) { let q=id.startsWith('flower-')?flower(id.slice(7)):prize(id); geos[id]=q.index?q.toNonIndexed():q; }
  // 描画を1回で済ませるため、見えている分を1つの網に詰める
  const count=s=>geos[s.itemId].attributes.position.count*(s.itemId.startsWith('flower-')?4:1), total=spots.reduce((a,s)=>a+count(s),0), big=new THREE.BufferGeometry(), buf={}; for (const [k,w] of [['position',3],['normal',3],['color',3],['sway',1]]) big.setAttribute(k,buf[k]=new THREE.BufferAttribute(new Float32Array(total*w),w));
  const mesh=new THREE.Mesh(big,mat); mesh.name='gather'; mesh.castShadow=false; mesh.receiveShadow=true; mesh.frustumCulled=false; mesh.matrixAutoUpdate=false; group.add(mesh); const V=new THREE.Vector3(), NM=new THREE.Matrix3();
  const n=spots.length, g=new THREE.BufferGeometry(), P=new Float32Array(n*3), uni={uTime:U.uTime,uH:{value:810}}; g.setAttribute('position',new THREE.BufferAttribute(P,3)); g.setAttribute('ph',new THREE.Float32BufferAttribute(spots.map((_,i)=>i*1.7),1));
  const glint=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:uni,transparent:true,depthWrite:false,vertexShader:'attribute float ph;uniform float uTime,uH;varying float vA;void main(){vec3 p=position;p.y+=.06*sin(uTime*1.3+ph);vec4 v=viewMatrix*vec4(p,1.);v.z+=.3;float t=fract(uTime*.42+ph*.37);vA=smoothstep(0.,.18,t)*smoothstep(.55,.2,t);gl_Position=projectionMatrix*v;gl_PointSize=uH*.42*projectionMatrix[1][1]*.5/gl_Position.w*(.6+.5*vA);}',fragmentShader:'varying float vA;void main(){vec2 p=abs(gl_PointCoord-.5)*2.;float a=max(0.,1.-pow(p.x,.55)-pow(p.y,.55)*.9);a=smoothstep(.0,.25,a)+.35*smoothstep(.5,.0,length(p));gl_FragColor=vec4(1.,.97,.82,a*vA);\n#include <colorspace_fragment>\n}'})); glint.frustumCulled=false; glint.renderOrder=8; group.add(glint);
  const M=new THREE.Matrix4();
  const refresh=on=>{ const shown=s=>active(s,on)&&!hidden.has(s.id); let c=0; for (const s of spots) if (shown(s)) { P[c*3]=s.x; P[c*3+1]=height(s.x,s.z)+(s.itemId.startsWith('flower')?.85:.45); P[c*3+2]=s.z; c++; } g.setDrawRange(0,c); g.attributes.position.needsUpdate=true; glint.visible=c>0;
    let o=0; for (const s of spots) { if (!shown(s)) continue; const isF=s.itemId.startsWith('flower-'), src=geos[s.itemId].attributes, cnt=src.position.count; for (let q=0;q<(isF?4:1);q++) { const a=q*2.1+s.x, R=isF&&q?.22:0, x=s.x+Math.cos(a)*R, z=s.z+Math.sin(a)*R; M.copy(mat4(x,height(x,z),z,0,isF?(q-1.5)*.35:s.x*2,0,isF?1.15-q*.09:1.25)); NM.getNormalMatrix(M); for (let i=0;i<cnt;i++,o++) { V.fromBufferAttribute(src.position,i).applyMatrix4(M); buf.position.setXYZ(o,V.x,V.y,V.z); V.fromBufferAttribute(src.normal,i).applyMatrix3(NM).normalize(); buf.normal.setXYZ(o,V.x,V.y,V.z); buf.color.setXYZ(o,src.color.getX(i),src.color.getY(i),src.color.getZ(i)); buf.sway.setX(o,src.sway.getX(i)*(isF?1:0)); } } } big.setDrawRange(0,o); for (const k in buf) buf[k].needsUpdate=true; mesh.visible=o>0; };
  return {group, refresh, setGathered(ids){ hidden.clear(); for (const id of ids||[]) hidden.add(String(id).split(':').pop()); }, size(h){ uni.uH.value=h; }};
}
