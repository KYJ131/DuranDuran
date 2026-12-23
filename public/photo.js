// AI가 그린 은하. 감정 색만 보내 한 장 받고, 이 기기에 저장해 다음부터는 저장한 그림을 쓴다. 못 받으면 코드로 그린 은하가 그대로 남는다.
const Photo=(()=>{
  let on=false,ready=false,dbp=null;const mem=new Map(),wait=new Map(),tried=new Set();
  const cols=e=>e.emos.map(i=>EM(i).c),keyOf=e=>cols(e).join();
  const db=()=>dbp||=new Promise(ok=>{try{const r=indexedDB.open('duranduran-galaxy',1);r.onupgradeneeded=()=>r.result.createObjectStore('g');r.onsuccess=()=>ok(r.result);r.onerror=r.onblocked=()=>ok(null)}catch{ok(null)}});
  const tx=async(mode,f)=>{const d=await db();if(!d)return null;return new Promise(ok=>{try{const t=d.transaction('g',mode),q=f(t.objectStore('g'));t.oncomplete=()=>ok(q.result);t.onerror=t.onabort=()=>ok(null)}catch{ok(null)}})};
  async function saved(e){const v=mem.get(e.date)||await tx('readonly',s=>s.get(e.date));if(!v||v.k!==keyOf(e))return null;try{return await createImageBitmap(v.b)}catch{return null}}
  function ask(e){ // 같은 은하는 한 번만 부탁한다
    const k=e.date+keyOf(e);if(wait.has(k))return wait.get(k);if(!on||tried.has(k))return Promise.resolve(null);tried.add(k);
    const p=(async()=>{try{
      const r=await fetch('/api/galaxy',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({colors:cols(e),seed:hash(k)%2147483646+1}),signal:AbortSignal.timeout(55000)});
      if(!r.ok){if([403,429,503].includes(r.status))on=false;return null}
      const b=await r.blob(),img=await createImageBitmap(b);
      if(!S.entries[e.date]||keyOf(S.entries[e.date])!==keyOf(e))return null; // 그리는 사이 지우거나 감정을 바꿨다
      const v={k:keyOf(e),b};mem.set(e.date,v);tx('readwrite',s=>s.put(v,e.date));return img;
    }catch{return null}finally{wait.delete(k)}})();
    wait.set(k,p);return p;
  }
  // 코드로 그린 하늘 위에 그림의 가장자리를 녹여 얹는다. 첫 번째 감정 색을 살짝 더해 색이 어긋나지 않게 한다
  function layer(e,img){
    const c=document.createElement('canvas'),w=c.width=720,h=c.height=1280,x=c.getContext('2d'),z=1040,p=document.createElement('canvas');p.width=p.height=z;const y=p.getContext('2d');
    sky(x,w,h,cols(e),rng(e.date+e.emos.join()+e.text));
    y.drawImage(img,0,0,z,z);y.globalCompositeOperation='color';y.globalAlpha=.22;y.fillStyle=css(glow(cols(e)[0]));y.fillRect(0,0,z,z);
    y.globalAlpha=1;y.globalCompositeOperation='destination-in';const g=y.createRadialGradient(z/2,z/2,z*.3,z/2,z/2,z*.5);g.addColorStop(0,'#000');g.addColorStop(.5,'rgba(0,0,0,.6)');g.addColorStop(1,'rgba(0,0,0,0)');y.fillStyle=g;y.fillRect(0,0,z,z);
    x.globalCompositeOperation='screen';x.drawImage(p,(w-z)/2,(h-z)/2);return c;
  }
  function* fade(cv,to){const x=cv.getContext('2d'),from=document.createElement('canvas');from.width=cv.width;from.height=cv.height;from.getContext('2d').drawImage(cv,0,0);
    for(let i=1;i<=100;i++){const t=i/100;x.globalCompositeOperation='source-over';x.globalAlpha=1;x.drawImage(from,0,0);x.globalAlpha=t*t*(3-2*t);x.drawImage(to,0,0);x.globalAlpha=1;yield}}
  return{
    set on(v){on=ready=v},get on(){return on},get ready(){return ready},
    // live(): 아직 이 은하를 보고 있는지. may: 새로 부탁해도 되는지
    async show(cv,e,calm,may,live){
      const old=await saved(e);if(!live())return;
      if(old){painting?.stop();cv.width=720;cv.height=1280;cv.getContext('2d').drawImage(layer(e,old),0,0);return}
      const drawn=new Promise(ok=>paintDay(cv,e,calm,ok)),img=may?await ask(e):null;if(!img)return;await drawn;if(live())run([fade(cv,layer(e,img))],calm);
    },
    drop(d){mem.delete(d);return tx('readwrite',s=>s.delete(d))},
    clear(){mem.clear();return tx('readwrite',s=>s.clear())}
  };
})();
