// 動きの計算だけを受け持つ（DOM・three不使用）。姿勢は1本の数値配列で表し、全部をなめらかに混ぜる。
const list=[]; const six=(n)=>['x','y','z','a','b','c'].map(k=>n+k);
list.push('hx','hy','hz','ha','hb','hc','ca','cb','cc','na','nb','nc','ny');
for(const s of 'LR')list.push(...six('h'+s),'e'+s+'x','e'+s+'y','e'+s+'z');
for(const s of 'LR')list.push('f'+s+'x','f'+s+'y','f'+s+'z','f'+s+'p','f'+s+'w');
for(const s of 'LR')list.push(...six('p'+s),'p'+s+'s');
list.push('eye','arc','lidL','lidR','gx','gy','browV','browL','browR','brow','mo','mw','mc','blush','oL','oR',
  'earLa','earLc','earRa','earRc','ta','tb','curl','book','breath','skF','skB','skS','hop','wag','lens','sit');
// 翼（向きa,b,cと畳みf。左右は鏡）と、ぶら下がる小物・ショールの揺れ
for(const s of 'LR')list.push('w'+s+'a','w'+s+'b','w'+s+'c','w'+s+'f');
list.push('sa','sb');
export const CH=Object.freeze(Object.fromEntries(list.map((n,i)=>[n,i])));
export const NCH=list.length;
export const MOTIONS=['idle','walk','sit','talk','work'];
export const MOODS=['neutral','joy','anger','sad','happy','surprise','think'];

const finite=(v,d=0)=>Number.isFinite(v)?v:d, clamp=(v,a,b)=>v<a?a:v>b?b:v, sm=(t)=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const TAU=Math.PI*2;
export const pulse=(t,a,b,c,d)=>sm((t-a)/(b-a))*(1-sm((t-c)/(d-c))); // a→bで入り、c→dで抜ける

// 感情ごとの差分。キャラごとの上書きは spec.moods
const BASE_MOODS={
  neutral:{},
  joy:{arc:1,mo:.62,mc:.8,na:-.1,ca:-.05,earLa:-.12,earRa:-.12,blush:.55,hop:1,wag:1,brow:.012,ta:.12},
  anger:{browV:1,browL:.42,browR:.42,brow:-.012,mc:-1.5,mo:-1,na:.12,ca:.1,hz:.0,earLa:.4,earRa:.4,eye:-.22,blush:.25,wag:-.6,lidL:.18,lidR:.18,curl:.35},
  sad:{browV:1,browL:-.42,browR:-.42,brow:.006,mc:-1.7,mo:-1,na:.24,nc:.05,ca:.12,hy:-.012,eye:-.28,earLa:.5,earRa:.5,wag:-.9,gy:-.6,lidL:.2,lidR:.2,ta:-.18,curl:.15},
  happy:{mc:.7,mo:.28,nc:.09,blush:.9,wag:.6,eye:-.08,brow:.008,cc:.03,earLa:-.05,ta:.05},
  surprise:{eye:.2,mo:.85,mw:-.42,mc:-.2,brow:.03,browV:.7,na:-.08,ca:-.09,hz:-.015,earLa:-.3,earRa:-.3,hop:.25,lidL:-.4,lidR:-.4,curl:-.2,ta:.2},
  think:{eye:-.18,mc:-.15,mo:-1,mw:-.3,nc:.15,na:-.05,nb:.18,gx:.7,gy:.7,browV:.75,browL:-.12,browR:.22,brow:.006,oL:1,wag:-.5,ta:-.05,curl:.1},
};

// 毎フレーム配列を作らないよう、番号の組は先に用意しておく
const ARMS=[{z:CH.hLz,x:CH.hLa,y:CH.hLy,g:-1},{z:CH.hRz,x:CH.hRa,y:CH.hRy,g:1}],FEET=[{y:CH.fLy,p:CH.fLp},{y:CH.fRy,p:CH.fRp}];

export function createMotion(spec){
  const C=CH,base=new Float64Array(NCH),out=new Float64Array(NCH),tmp=new Float64Array(NCH),mood=new Float64Array(NCH),goal=new Float64Array(NCH),W=new Float64Array(5),dead=new Float64Array(NCH);
  base[C.eye]=1;base[C.pLs]=1;base[C.pRs]=1;
  const put=(a,o)=>{for(const k in o){const i=C[k];if(i===undefined)throw new Error('姿勢名がない: '+k);a[i]=o[k];}};
  put(base,{fLx:spec.foot[0],fLz:spec.foot[2],fLy:spec.foot[1],fRx:-spec.foot[0],fRz:spec.foot[2],fRy:spec.foot[1]});put(base,spec.base);
  const add=(a,o,k)=>{for(const n in o)a[C[n]]+=o[n]*k;};
  const moods={};for(const m of MOODS){const v=new Float64Array(NCH);put(v,BASE_MOODS[m]);if(spec.moods?.[m])put(v,spec.moods[m]);moods[m]=v;}
  const think=spec.thinkHand?new Float64Array(9):null;if(think)for(let i=0;i<9;i++)think[i]=spec.thinkHand[i];
  const S={motion:'idle',mood:'neutral',speed:spec.walk.v0,t:0,mts:new Float64Array(5),phase:0,fz:new Float64Array(2),lift:new Float64Array(2),up:new Float64Array(2),pit:new Float64Array(2),down:[true,true],blinkAt:1.4,blink:0,seed:spec.seed||7,wLand:0,cb:[],yaw:0,pitch:0,wantYaw:0,wantPitch:0,look:0,seat:null};
  W[0]=1;
  const rnd=()=>{S.seed=(Math.imul(S.seed,1664525)+1013904223)>>>0;return S.seed/4294967296;};
  // ばねで遅れて付いてくる耳・尾・裾
  const springs=['earLa','earLc','earRa','earRc','ta','tb','skF','skS','sa','sb'].map((n,i)=>({i:C[n],x:0,v:0,k:n[0]==='e'?[95,8]:n[0]==='t'?[42,6]:n==='sa'||n==='sb'?[50,5]:[70,9],n}));
  const last={hy:0,na:0,nb:0,nc:0,hb:0,init:false};
  const L=spec.walk;
  const K={C,pulse,sm,TAU,clamp};

  function gait(dt){
    const v=S.speed,A=L.stride,duty=L.duty-(L.dutyFast||.1)*clamp((v-L.v0)/2,0,1),f=v<.02?0:Math.max(L.f0*Math.pow(v/L.v0,.55),v*duty/A);
    S.freq=f;S.phase=(S.phase+f*dt)%1;const stance=f>0?v*duty/f:0;
    for(let s=0;s<2;s++){
      const p=(S.phase+(s?L.offset??.5:0))%1,on=p<duty;
      if(on){
        if(!S.down[s]){S.down[s]=true;S.fz[s]=stance/2-(p/Math.max(f,1e-6))*v;S.lift[s]=0;if(W[1]>.35&&v>.05){S.wLand=1;for(let i=0;i<S.cb.length;i++)S.cb[i](s?'R':'L');}}
        else S.fz[s]=clamp(S.fz[s]-v*dt,-A,A);
        S.up[s]=0;S.pit[s]=clamp(1-p/.12,0,1)*-(L.heel??.25)+sm((p/duty-.78)/.22)*(L.toe??.3);
      }else{
        if(S.down[s]){S.down[s]=false;S.lift[s]=S.fz[s];}
        const u=(p-duty)/(1-duty),T=f>0?(1-duty)/f:1,a=S.lift[s],b=stance/2,m=-v*T,u2=u*u,u3=u2*u; // 接地の瞬間に地面と同じ速さになる曲線
        S.fz[s]=(2*u3-3*u2+1)*a+(u3-2*u2+u)*m+(-2*u3+3*u2)*b+(u3-u2)*m;
        S.up[s]=Math.max(0,Math.sin(Math.PI*u))**1.3*L.lift*(.6+.4*clamp(v/L.v0,0,1.6));S.pit[s]=(L.toe??.3)*(1-sm(u*1.8))-(L.heel??.25)*sm((u-.55)/.45);
      }
    }
  }
  const FNS=[
    function idle(o,t){spec.idle?.(o,t,K);},
    function walk(o){const c=Math.cos,s=Math.sin,p=S.phase*TAU,q=clamp(S.speed/L.v0,0,2.2),k=Math.min(1,q)*(.75+.25*q);
      o[C.fLz]=spec.foot[2]+S.fz[0];o[C.fRz]=spec.foot[2]+S.fz[1];o[C.fLy]+=S.up[0];o[C.fRy]+=S.up[1];o[C.fLp]=S.pit[0];o[C.fRp]=S.pit[1];
      o[C.fLx]=base[C.fLx]*(L.narrow??.8);o[C.fRx]=base[C.fRx]*(L.narrow??.8);
      const d=L.duty*Math.PI; // 左足の接地中ほどに重心を左へ
      o[C.hy]+=-L.sink*k-L.bob*k*c(2*(p-d))+(L.air||0)*k;o[C.hx]+=L.sway*k*c(p-d);o[C.hc]+=-L.roll*k*c(p-d);o[C.hb]+=L.twist*k*s(p);o[C.cb]-=L.twist*1.5*k*s(p);o[C.cc]+=L.roll*.7*k*c(p-d);
      o[C.ca]+=(L.lean||.04)*q;o[C.na]-=(L.lean||.04)*q*.8;o[C.nc]+=L.roll*.35*k*c(p-d);o[C.nb]+=L.twist*.6*k*s(p);
      const a=L.arm*k*c(p);for(let i=0;i<2;i++){const r=ARMS[i],g=r.g,f=g<0?L.armL??1:L.armR??1;o[r.z]+=a*g*f;o[r.x]-=a*g*f*2;o[r.y]+=Math.abs(a)*f*.25;}
      spec.walkPose?.(o,p,k,K);
      const tl=L.toeLen??.16;for(let i=0;i<2;i++){const r=FEET[i],a=Math.sin(o[r.p]);o[r.y]+=a>0?a*tl:-a*.06;} /* つま先やかかとを床へ沈ませない */ },
    function sit(o,t){const u=spec.sit,up=S.seat===null?0:S.seat-u.seat;o[C.hy]=u.y+up;o[C.hz]=u.z??-.02;o[C.ha]=u.lean??-.06;
      const sw=Math.sin(t*1.7)*.05;o[C.fLz]=u.fz;o[C.fRz]=u.fz;{const y=u.fy+Math.max(0,up-.02);o[C.fLy]=y;o[C.fRy]=y;}o[C.fLx]=base[C.fLx]*(u.spread??1);o[C.fRx]=base[C.fRx]*(u.spread??1);
      o[C.fLp]=-(u.toe??.5)+sw;o[C.fRp]=-(u.toe??.5)-sw;o[C.fLy]+=Math.max(0,Math.sin(t*1.7))*.025;o[C.fRy]+=Math.max(0,-Math.sin(t*1.7))*.025;o[C.sit]=u.skirt??0;spec.sitPose?.(o,t,K);},
    function talk(o,t){const syl=Math.max(0,Math.sin(t*13.1)*.55+Math.sin(t*8.3+1)*.45),ph=sm(Math.sin(t*1.35)*2+1.4);o[C.mo]=.12+syl*.95*ph;o[C.mw]=Math.sin(t*5.7)*.16*ph;
      o[C.na]+=Math.sin(t*2.6)*.05*ph;o[C.nb]+=Math.sin(t*1.1)*.10;o[C.nc]+=Math.sin(t*1.7+.6)*.045;o[C.ca]+=Math.sin(t*1.35)*.02;spec.talk?.(o,t,K);},
    function work(o,t){spec.work?.(o,t,K);},
  ];

  function step(dt){
    S.t+=dt;const t=S.t,k=1-Math.exp(-dt*(S.motion==='walk'?14:9)),goalM=MOTIONS.indexOf(S.motion==='walk'&&S.speed<.02?'idle':S.motion);
    let sum=0;for(let i=0;i<5;i++){W[i]+=((i===goalM?1:0)-W[i])*k;if(W[i]<.0005)W[i]=0;sum+=W[i];}
    gait(dt);S.wLand*=Math.exp(-dt*9);
    out.fill(0);
    for(let m=0;m<5;m++){const w=W[m]/sum;if(!w)continue;tmp.set(base);S.mts[m]+=dt;FNS[m](tmp,m===0?t:S.mts[m]);for(let i=0;i<NCH;i++)out[i]+=tmp[i]*w;}
    // 共通の呼吸とゆっくりした重心移動
    const slow=Math.sin(t*.63),br=Math.sin(t*TAU/(spec.breath||3.6)),still=1-W[1];
    out[C.breath]+=br;out[C.hy]+=(br*.0025)*still;out[C.na]-=br*.012;out[C.hx]+=slow*.008*still;out[C.hc]-=slow*.012*still;out[C.cc]+=slow*.016*still;out[C.nb]+=Math.sin(t*.41+1)*.06*W[0];out[C.nc]+=Math.sin(t*.53)*.03*still;
    out[C.earLc]+=Math.sin(t*.9)*.02;out[C.earRc]-=Math.sin(t*.8+2)*.02;
    // 感情
    const mv=moods[S.mood],mk=1-Math.exp(-dt*7);for(let i=0;i<NCH;i++){mood[i]+=(mv[i]-mood[i])*mk;}
    for(let i=0;i<NCH;i++)out[i]+=mood[i];
    const hop=Math.max(0,mood[C.hop])*(1-W[1])*(1-W[2]);if(hop>.01){const j=Math.abs(Math.sin(t*6.2));out[C.hy]+=j*.035*hop;out[C.fLy]+=Math.max(0,j-.35)*.04*hop;out[C.fRy]+=Math.max(0,j-.35)*.04*hop;}
    const wag=1+mood[C.wag];out[C.tb]+=Math.sin(t*(1.3+2.2*Math.max(0,mood[C.wag])))*(spec.tailSway??.1)*wag;
    if(think){const w=clamp(out[C.oL],0,1)*(1-W[4]),i0=C.hLx;for(let i=0;i<9;i++)out[i0+i]+=(think[i]-out[i0+i])*w;}
    // 視線: 頭の可動域を守り、残りを胸へ
    const lk=1-Math.exp(-dt*6);S.yaw+=(S.wantYaw*S.look-S.yaw)*lk;S.pitch+=(S.wantPitch*S.look-S.pitch)*lk;
    out[C.nb]+=S.yaw*.78;out[C.cb]+=S.yaw*.22;out[C.na]-=S.pitch;out[C.gx]+=clamp(S.yaw,-.4,.4)*.8;
    out[C.nb]=clamp(out[C.nb],-1.05,1.05);out[C.na]=clamp(out[C.na],-.6,.6);
    // 瞬き。まれに2回続ける
    S.blinkAt-=dt;if(S.blinkAt<=0){S.blink=1;S.blinkAt=rnd()<.16?.24:2+rnd()*3.4;}
    S.blink=Math.max(0,S.blink-dt/.17);const b=Math.sin(Math.PI*S.blink)*(1-clamp(out[C.arc],0,1));out[C.eye]*=1-b*.94;{const q=spec.lidClose??0;out[C.lidL]+=(q-out[C.lidL])*b;out[C.lidR]+=(q-out[C.lidR])*b;}
    // 慣性
    if(!last.init){last.hy=out[C.hy];last.na=out[C.na];last.nb=out[C.nb]+out[C.cb]+out[C.hb];last.nc=out[C.nc]+out[C.cc]+out[C.hc];last.init=true;}
    const inv=dt>0?1/Math.max(dt,1/240):0,vy=clamp((out[C.hy]-last.hy)*inv,-2,2),va=clamp((out[C.na]-last.na)*inv,-6,6),vb=clamp((out[C.nb]+out[C.cb]+out[C.hb]-last.nb)*inv,-8,8),vc=clamp((out[C.nc]+out[C.cc]+out[C.hc]-last.nc)*inv,-6,6);
    last.hy=out[C.hy];last.na=out[C.na];last.nb=out[C.nb]+out[C.cb]+out[C.hb];last.nc=out[C.nc]+out[C.cc]+out[C.hc];
    const drag=W[1]*Math.min(S.speed,3);
    for(let i=0;i<springs.length;i++){const q=springs[i],n=q.n,ear=n[0]==='e';
      const f=n==='skF'?vy*9:n==='skS'?-vb*6:n==='sa'?vy*20+drag*3:n==='sb'?-vb*6-vc*4:n==='ta'?vy*14:n==='tb'?-vb*7:n.endsWith('a')?(-va*9+vy*26+drag*4):(-vc*9-vb*3);
      const m=Math.max(1,Math.ceil(dt*60)),h=dt/m;for(let j=0;j<m;j++){q.v+=(f*(ear?spec.earLoose??1:1)-q.x*q.k[0]-q.v*q.k[1])*h;q.x+=q.v*h;}
      q.x=clamp(q.x,-.7,.7);if(!Number.isFinite(q.x)||!Number.isFinite(q.v)){q.x=0;q.v=0;}out[q.i]+=q.x;}
    out[C.mo]=clamp(out[C.mo],0,1.3);out[C.eye]=clamp(out[C.eye],.05,1.3);out[C.arc]=clamp(out[C.arc],0,1);out[C.browV]=clamp(out[C.browV],0,1);out[C.blush]=clamp(out[C.blush],0,1);
    return out;
  }
  return {pose:out,base,state:S,weights:W,
    setMotion(m){if(!MOTIONS.includes(m))return false;if(m!==S.motion){const i=MOTIONS.indexOf(m);if(W[i]<.02)S.mts[i]=0;S.motion=m;}return true;},
    setMood(m){if(!MOODS.includes(m))return false;S.mood=m;return true;},
    setSpeed(v){S.speed=clamp(finite(v),0,8);},
    setSeat(h){S.seat=h===null||!Number.isFinite(h)?null:clamp(h,0,.8);},
    look(yaw,pitch,on){S.look=on?1:0;if(on){S.wantYaw=clamp(finite(yaw),-1.15,1.15);S.wantPitch=clamp(finite(pitch),-.45,.5);}},
    onFootstep(cb){if(typeof cb!=='function')return()=>{};S.cb.push(cb);return()=>{const i=S.cb.indexOf(cb);if(i>=0)S.cb.splice(i,1);};},
    update(dt){dt=clamp(finite(dt),0,.25);const n=Math.max(1,Math.ceil(dt/.034));for(let i=0;i<n;i++)step(dt/n);return out;}};
}
