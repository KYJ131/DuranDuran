// AI가 그린 은하. 감정 색만 보내 한 장 받고, 이 기기에 저장해 다음부터는 저장한 그림을 쓴다. 못 받으면 코드로 그린 점 은하를 그대로 쓴다.
const Photo=(()=>{
  let on=false,ready=false,dbp=null;const mem=new Map(),wait=new Map(),tried=new Set();
  const cols=e=>e.emos.map(i=>EM(i).c),keyOf=e=>cols(e).join();
  const db=()=>dbp||=new Promise(ok=>{try{const r=indexedDB.open('duranduran-galaxy',1);r.onupgradeneeded=()=>r.result.createObjectStore('g');r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=()=>ok(null)}catch{ok(null)}});
  const tx=async(mode,f)=>{const d=await db();if(!d)return null;return new Promise(ok=>{try{const t=d.transaction('g',mode),q=f(t.objectStore('g'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>ok(null)}catch{ok(null)}})};
  async function saved(e){const v=mem.get(e.date)||await tx('readonly',s=>s.get(e.date));if(!v||v.k!==keyOf(e))return null;try{return{img:await createImageBitmap(v.b),dot:v.dot}}catch{return null}}
  function ask(e){ // 같은 은하는 한 번만 부탁한다
    const k=e.date+keyOf(e);if(wait.has(k))return wait.get(k);if(!on||tried.has(k))return Promise.resolve(null);tried.add(k);
    const p=(async()=>{try{
      const r=await fetch('/api/galaxy',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({colors:cols(e),seed:hash(k)%2147483646+1}),signal:AbortSignal.timeout(55000)});
      if(!r.ok){if([403,429,503].includes(r.status))on=false;return null}
      const b=await r.blob(),img=await createImageBitmap(b);
      if(!S.entries[e.date]||keyOf(S.entries[e.date])!==keyOf(e))return null; // 그리는 사이 지우거나 감정을 바꿨다
      // 저장까지 된 그림만 보여준다. 저장하지 못한 그림을 보여주면 다음에 열 때 은하가 바뀐다
      const v={k:keyOf(e),b,dot:1};if(await tx('readwrite',s=>s.put(v,e.date))==null)return null;mem.set(e.date,v);return{img,dot:1};
    }catch{return null}finally{wait.delete(k)}})();
    wait.set(k,p);return p;
  }
  // 코드로 그린 하늘 위에 그림의 가장자리를 녹여 얹는다. 첫 번째 감정 색을 살짝 더해 색이 어긋나지 않게 한다
  // 그림 속 은하의 가운데와 크기를 재서, 작게 그려졌으면 키우고 치우쳤으면 가운데로 옮긴다
  function frame(img){
    const n=64,c=document.createElement('canvas');c.width=c.height=n;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0,n,n);const d=x.getImageData(0,0,n,n).data,L=[];let s=0,X=0,Y=0;
    for(let i=0;i<n*n;i++){const l=Math.max(0,Math.max(d[i*4],d[i*4+1],d[i*4+2])-45);if(l){L.push([i%n+.5,(i/n|0)+.5,l]);s+=l;X+=(i%n+.5)*l;Y+=((i/n|0)+.5)*l}}
    if(!s)return[.5,.5,1];X/=s;Y/=s;L.forEach(p=>p[0]=Math.hypot(p[0]-X,p[1]-Y));L.sort((a,b)=>a[0]-b[0]);let q=0,r=n/2;for(const p of L){q+=p[2];if(q>s*.95){r=p[0];break}}
    return[X/n,Y/n,Math.min(1.75,Math.max(1,.33/(r/n)))];
  }
  function layer(e,img){
    const c=document.createElement('canvas'),w=c.width=720,h=c.height=1280,x=c.getContext('2d'),z=1040,p=document.createElement('canvas');p.width=p.height=z;const y=p.getContext('2d');
    sky(x,w,h,cols(e),rng(e.date+e.emos.join()));
    const[u,v,k]=frame(img);y.fillStyle='#000';y.fillRect(0,0,z,z);y.drawImage(img,z/2-u*z*k,z/2-v*z*k,z*k,z*k);y.globalCompositeOperation='color';y.globalAlpha=cols(e)[0]==='#FFFFFF'?.6:.22;y.fillStyle=css(glow(cols(e)[0]));y.fillRect(0,0,z,z);
    y.globalAlpha=1;y.globalCompositeOperation='destination-in';const g=y.createRadialGradient(z/2,z/2,z*.3,z/2,z/2,z*.5);g.addColorStop(0,'#000');g.addColorStop(.5,'rgba(0,0,0,.6)');g.addColorStop(1,'rgba(0,0,0,0)');y.fillStyle=g;y.fillRect(0,0,z,z);
    x.globalCompositeOperation='screen';x.drawImage(p,(w-z)/2,h*MID-z/2);return c;
  }
  // AI가 그린 은하의 밝은 곳을 따라 별가루를 찍어, 코드로 그린 점 은하와 같은 질감으로 옮긴다. 같은 일기는 늘 같은 점이 찍힌다
  function dots(e,img){
    const c=document.createElement('canvas'),w=c.width=720,h=c.height=1280,x=c.getContext('2d'),r=rng('dots'+e.date+e.emos.join()),n=300,m=document.createElement('canvas');m.width=m.height=n;
    sky(x,w,h,cols(e),rng(e.date+e.emos.join()));
    const y=m.getContext('2d',{willReadFrequently:true}),[u,v,k]=frame(img),D=810*k;y.fillStyle='#000';y.fillRect(0,0,n,n);y.drawImage(img,0,0,n,n);const d=y.getImageData(0,0,n,n).data,L=new Float32Array(n*n);
    for(let i=0;i<n*n;i++)L[i]=(d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11+Math.max(d[i*4],d[i*4+1],d[i*4+2]))/510;
    // 둘레보다 밝은 결(팔, 고리)만 골라 찍으려고 조금 흐린 밝기와 많이 흐린 밝기를 견준다
    const blur=(A,q)=>{const t=new Float32Array(n*n),o=new Float32Array(n*n);
      for(let j=0;j<n;j++){let s=0;for(let i=-q;i<n;i++){if(i+q<n)s+=A[j*n+i+q];if(i-q-1>=0)s-=A[j*n+i-q-1];if(i>=0)t[j*n+i]=s/(Math.min(n-1,i+q)-Math.max(0,i-q)+1)}}
      for(let i=0;i<n;i++){let s=0;for(let j=-q;j<n;j++){if(j+q<n)s+=t[(j+q)*n+i];if(j-q-1>=0)s-=t[(j-q-1)*n+i];if(j>=0)o[j*n+i]=s/(Math.min(n-1,j+q)-Math.max(0,j-q)+1)}}return o};
    const near=blur(blur(L,2),2),B=blur(blur(L,11),11),P=new Float32Array(n*n);let sum=0,top=0,ti=0;
    for(let i=0;i<n*n;i++){const gx=(i%n)/n-u,gy=(i/n|0)/n-v,edge=Math.max(0,1-Math.max(0,Math.hypot(gx,gy)*k-.42)/.12),line=(near[i]/(B[i]+.012))**7;
      sum+=Math.max(0,B[i]-.09)**.6*Math.min(5,Math.max(.018,line*line/(line+.6)))*edge;P[i]=sum;if(edge>.5&&B[i]>top){top=B[i];ti=i}}
    if(!(sum>0))return layer(e,img);
    const at=(a,p,q)=>[w/2+((a%n+p)/n-u)*D,h*MID+(((a/n|0)+q)/n-v)*D],spot=()=>{const g=r()*sum;let a=0,b=n*n-1;while(a<b){const o=a+b>>1;P[o]<g?a=o+1:b=o}return[...at(a,r(),r()),near[a]]};
    const cs=cols(e).map(glow),main=cs[0],subs=cs.length>1?cs.slice(1):[mix(main,[255,255,255],.35)],pick=()=>r()<.62?main:subs[r()*subs.length|0],W=[255,250,240];
    x.globalCompositeOperation='lighter';blob(x,w/2,h*MID,430,main,.14);
    for(let i=0;i<150;i++){const[a,b,l]=spot();blob(x,a,b,20+r()*48,pick(),.03+l*.05)}
    if(top>.42){const[a,b]=at(ti,.5,.5),q=Math.min(1,(top-.42)/.3);blob(x,a,b,150,mix(main,W,.6),.6*q);blob(x,a,b,58,[255,255,250],.9*q)}
    for(let i=0;i<15000;i++){const[a,b,l]=spot(),z=r()<.035?1.7+r()*.9:.5+r()*.75;x.fillStyle=css(mix(pick(),W,Math.min(.92,r()*.42+l*.5)),.25+r()*.6);x.beginPath();x.arc(a,b,z,0,7);x.fill()}
    for(let i=0;i<11;i++){const[a,b]=spot();glint(x,a,b,10+r()*17,subs[0])}
    return c;
  }
  const show1=(e,o)=>o.dot?dots(e,o.img):layer(e,o.img);
  function* fade(cv,to){const x=cv.getContext('2d'),from=document.createElement('canvas');from.width=cv.width;from.height=cv.height;from.getContext('2d').drawImage(cv,0,0);
    for(let i=1;i<=100;i++){const t=i/100;x.globalCompositeOperation='source-over';x.globalAlpha=1;x.drawImage(from,0,0);x.globalAlpha=t*t*(3-2*t);x.drawImage(to,0,0);x.globalAlpha=1;yield}}
  return{
    set on(v){on=ready=v},get on(){return on},get ready(){return ready},
    // 은하는 태어날 때 한 번만 정해진다. AI에게는 방금 만든 은하(born)만 부탁하고, 다시 열 때는 저장한 AI 그림이나 늘 똑같이 나오는 점 은하만 쓴다
    // live(): 아직 이 은하를 보고 있는지. may: AI를 써도 되는지. real: 예시가 아닌 내 일기인지. done(): 은하가 정해졌다
    async show(cv,e,calm,{may,born,real,done},live){
      const put=c=>{painting?.stop();cv.width=720;cv.height=1280;cv.getContext('2d').drawImage(c,0,0)},k=e.date+keyOf(e);
      const old=real&&!wait.has(k)?await saved(e):null;if(!live())return;if(old){done?.();return put(show1(e,old))}
      if(!born&&!wait.has(k))return paintDay(cv,e,calm);
      const drawn=new Promise(ok=>paintDay(cv,e,calm,ok)),img=may||wait.has(k)?await ask(e):null,to=img&&show1(e,img);await drawn;if(live()){done?.();if(to)run([fade(cv,to)],calm)}
    },
    drop(d){mem.delete(d);return tx('readwrite',s=>s.delete(d))},
    clear(){mem.clear();return tx('readwrite',s=>s.clear())}
  };
})();
