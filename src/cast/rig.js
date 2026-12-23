// 姿勢の数値を骨へ写す。手足は「先端をどこに置くか」から肘と膝の曲がりを逆算する。
import * as THREE from 'three';
import {CH as C} from './motion.js';

const v=()=>new THREE.Vector3(),qn=()=>new THREE.Quaternion();
const A=v(),B=v(),D=v(),T=v(),P=v(),N=v(),Q=qn(),Q1=qn(),Q2=qn(),Q3=qn(),E=new THREE.Euler(),ONE=v().set(1,1,1);

export function buildSkeleton(defs){
  const bones={},list=[];
  for(const n in defs){const d=defs[n],b=new THREE.Bone();b.name=n;b.position.fromArray(d.pos);if(d.parent){const p=defs[d.parent].pos;b.position.set(d.pos[0]-p[0],d.pos[1]-p[1],d.pos[2]-p[2]);bones[d.parent].add(b);}b.userData.rest=b.position.clone();bones[n]=b;list.push(b);}
  const inv=list.map(b=>new THREE.Matrix4().makeTranslation(-defs[b.name].pos[0],-defs[b.name].pos[1],-defs[b.name].pos[2]));
  return {bones,skeleton:new THREE.Skeleton(list,inv)};
}

// 2本の骨で目標へ届かせる。posは親座標、out: 上の骨と下の骨の向き
function limb(up,lo,end,target,pole,endQ,parentQ){
  const r1=lo.userData.rest,r2=end.userData.rest,l1=r1.length(),l2=r2.length();
  D.subVectors(target,up.position);let d=D.length();if(d<1e-5){D.set(0,-1,0);d=1e-5;}
  const max=(l1+l2)*.998,st=d>max?Math.min(d/max,1.14):1;d=Math.min(Math.max(d,Math.abs(l1-l2)+.01),max);D.normalize();
  const a=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-a*a));
  N.copy(pole).addScaledVector(D,-pole.dot(D));if(N.lengthSq()<1e-6)N.set(0,0,1).addScaledVector(D,-D.z);N.normalize();
  P.copy(D).multiplyScalar(a).addScaledVector(N,h); // 肘・膝の位置
  A.copy(r1).normalize();B.copy(P).normalize();up.quaternion.setFromUnitVectors(A,B);
  A.copy(r2).normalize();B.copy(D).multiplyScalar(d).sub(P).normalize();Q1.setFromUnitVectors(A,B);
  lo.quaternion.copy(Q2.copy(up.quaternion).invert()).multiply(Q1);
  lo.position.copy(r1).multiplyScalar(st);end.position.copy(r2).multiplyScalar(st);
  // endQは親座標での向き（parentQがあれば、さらにその外の座標での向き）
  Q3.copy(endQ);if(parentQ)Q3.premultiply(Q2.copy(parentQ).invert());
  end.quaternion.copy(Q2.copy(Q1).invert()).multiply(Q3);
}

export function createRig(spec,bones){
  const b=bones,has=(n)=>b[n]||null,rest=(n)=>b[n].userData.rest;
  const ears=['L','R'].map(s=>[0,1,2].map(i=>has('ear'+s+i)).filter(Boolean)),tails=[0,1,2,3,4,5].map(i=>has('tail'+i)).filter(Boolean);
  const sides=[['L',1],['R',-1]].map(([s,g])=>({s,g,arm:b['arm'+s],fore:b['fore'+s],hand:b['hand'+s],leg:b['leg'+s],shin:b['shin'+s],foot:b['foot'+s],eye:has('eye'+s),arc:has('arc'+s),lid:has('lid'+s),brow:has('brow'+s),mc:has('mc'+s),prop:has('prop'+s),
    h:C['h'+s+'x'],e:C['e'+s+'x'],f:C['f'+s+'x'],p:C['p'+s+'x'],browA:C['brow'+s],lidA:C['lid'+s],ea:C['ear'+s+'a'],ec:C['ear'+s+'c']}));
  const earK=spec.earK||[.55,.35,.3],tailK=spec.tailK||[.5,.35,.3,.25,.2,.2],blade=spec.lidAxis?[v().fromArray(spec.lidAxis),v().set(spec.lidAxis[0],-spec.lidAxis[1],-spec.lidAxis[2])]:null;
  const rq=(o,x,y,z,ord)=>o.quaternion.setFromEuler(E.set(x,y,z,ord||'XYZ'));
  // 翼: 根元は手首、向きは胸の座標で決める。畳むと指の骨が寄り、少し縮む
  const wings=sides.filter(o=>has('wing'+o.s+'0')).map(o=>({...o,w:[0,1,2].map(i=>b['wing'+o.s+i]),ch:C['w'+o.s+'a']})),sway=(spec.sway||[]).map(q=>({...q,b:b[q.bone]}));
  return function apply(p){
    const hips=b.hips,chest=b.chest,head=b.head;
    hips.position.copy(rest('hips'));hips.position.x+=p[C.hx];hips.position.y+=p[C.hy];hips.position.z+=p[C.hz];rq(hips,p[C.ha],p[C.hb],p[C.hc]);
    rq(chest,p[C.ca],p[C.cb],p[C.cc]);
    head.position.copy(rest('head'));head.position.y+=p[C.ny];rq(head,p[C.na],p[C.nb],p[C.nc],'YXZ');head.scale.setScalar(spec.headScale||1);
    if(b.breath){const s=p[C.breath]*(spec.breathAmp??.012);b.breath.scale.set(1+s,1+s*.4,1+s*1.3);}
    for(let si=0;si<2;si++){const o=sides[si];
      const h=o.h,f=o.f;
      T.set(p[h],p[h+1],p[h+2]);P.set(p[o.e],p[o.e+1],p[o.e+2]);N.copy(P);Q.setFromEuler(E.set(p[h+3],p[h+4],p[h+5],'XYZ'));D.copy(P);
      pole.copy(D);limb(o.arm,o.fore,o.hand,T,pole,Q,null);
      // 足は床の座標なので腰の動きを打ち消す
      T.set(p[f],p[f+1],p[f+2]).sub(hips.position).applyQuaternion(Qi.copy(hips.quaternion).invert());
      pole.set(o.g*(spec.kneeOut??.25),0,1);Q.setFromEuler(E.set(p[f+3],p[f+4]*o.g,0,'YXZ'));limb(o.leg,o.shin,o.foot,T,pole,Q,hips.quaternion);
      if(o.prop){const q=o.p;o.prop.position.set(p[q],p[q+1],p[q+2]);rq(o.prop,p[q+3],p[q+4],p[q+5]);o.prop.scale.setScalar(Math.max(.001,p[q+6]));}
      const arc=p[C.arc],eo=p[C.eye]*(1-Math.min(1,arc*1.6));
      if(o.eye){if(spec.eyeball){rq(o.eye,-p[C.gy]*.28,p[C.gx]*.42,0);}
        else{o.eye.position.copy(rest('eye'+o.s));o.eye.position.x+=p[C.gx]*.008;o.eye.position.y+=p[C.gy]*.007;o.eye.scale.set(1+(1-Math.min(eo,1))*.12,Math.max(eo,.05),eo<.06?.05:1);if(arc>.62)o.eye.scale.setScalar(.001);}}
      if(o.arc)o.arc.scale.setScalar(Math.max(.001,Math.min(1,(arc-.4)*2.2)));
      if(o.lid)o.lid.quaternion.setFromAxisAngle(blade[o.g>0?0:1],p[o.lidA]);
      if(o.brow){o.brow.position.copy(rest('brow'+o.s));o.brow.position.y+=p[C.brow];rq(o.brow,0,0,o.g*p[o.browA]);o.brow.scale.setScalar(spec.browAlways?1:Math.max(.001,p[C.browV]));}
      if(o.mc){o.mc.position.copy(rest('mc'+o.s));o.mc.position.y+=p[C.mc]*(spec.mcAmp??.017);if(spec.mcIn&&p[C.mc]<0)o.mc.position.x+=o.g*p[C.mc]*spec.mcIn;}
      const e=o.g>0?ears[0]:ears[1];for(let i=0;i<e.length;i++)rq(e[i],p[o.ea]*earK[i],0,p[o.ec]*earK[i]);
    }
    for(const o of wings){const q=o.ch,g=o.g,f=p[q+3],fl=p[C.sa];Q1.copy(o.arm.quaternion).multiply(o.fore.quaternion).invert();
      o.w[0].quaternion.copy(Q1).multiply(Q2.setFromEuler(E.set(p[q]+fl*.35,g*p[q+1],g*p[q+2]+g*fl*.3,'XYZ')));o.w[0].scale.setScalar(1-.22*f);
      rq(o.w[1],fl*.3,g*p[C.sb]*.4,-g*(f*1.15-fl*.5));rq(o.w[2],fl*.2,g*p[C.sb]*.3,-g*(f*.42-fl*.25));}
    for(const q of sway)rq(q.b,p[C.sa]*(q.a??0),0,p[C.sb]*(q.c??0)+(q.flap??0)*p[C.sa]);
    if(b.mouth){const m=p[C.mo];b.mouth.scale.set(m<.03?.001:(1+p[C.mw])*(.75+.25*Math.min(1,m)),m<.03?.001:m,m<.03?.001:1);}
    for(let i=0;i<tails.length;i++)rq(tails[i],p[C.ta]*tailK[i],p[C.tb]*tailK[i]*(spec.tailSpin??1),(spec.curlSign??0)*p[C.curl]*tailK[i]*.6);
    if(b.bookCover)rq(b.bookCover,0,-p[C.book]*2.55,0);
    if(b.lens){b.lens.position.copy(rest('lens'));b.lens.position.z+=p[C.lens]*.02;rq(b.lens,-p[C.lens]*.22,0,p[C.lens]*.12);}
    // 裾は脚に押されて開く
    if(b.skF){const zl=p[C.fLz]-spec.foot[2],zr=p[C.fRz]-spec.foot[2],g=spec.skirtFollow??1,f=Math.max(zl,zr,0),k=Math.max(-zl,-zr,0),up=p[C.sit],s=p[C.skF];
      const fs=1-Math.min(1,up*2);rq(b.skF,-f*1.5*g*fs-up-Math.abs(s)*.12,0,p[C.skS]*.12);rq(b.skB,k*1.5*g+Math.abs(s)*.15+up*.12,0,p[C.skS]*.12);
      rq(b.skL,-zl*.9*g*fs-up*.6,0,(s*.18+p[C.skS]*.15)+.05*up);rq(b.skR,-zr*.9*g*fs-up*.6,0,(-s*.18+p[C.skS]*.15)-.05*up);}
  };
}
const pole=v(),Qi=qn();
