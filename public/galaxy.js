// 감정 색으로 은하를 그리는 부분. 같은 일기는 항상 같은 은하가 나옵니다.
function hash(s){let h=2166136261;for(const c of s){h^=c.codePointAt(0);h=Math.imul(h,16777619)}return h>>>0}
function rng(s){let a=hash(s);return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const css=(c,a=1)=>`rgba(${c.map(Math.round)},${a})`;
// 어두운 감정 색은 우주에서 보이도록 밝힌다
const glow=h=>{const c=rgb(h),l=Math.max(...c);return l<170?mix(c,[190,170,255],.38):c};

function blob(x,cx,cy,r,c,a){const g=x.createRadialGradient(cx,cy,0,cx,cy,r);g.addColorStop(0,css(c,a));g.addColorStop(.45,css(c,a*.38));g.addColorStop(1,css(c,0));x.fillStyle=g;x.fillRect(cx-r,cy-r,r*2,r*2)}
function glint(x,cx,cy,r,c){x.strokeStyle=css(c,.75);x.lineWidth=Math.max(.6,r*.05);x.beginPath();x.moveTo(cx-r,cy);x.lineTo(cx+r,cy);x.moveTo(cx,cy-r);x.lineTo(cx,cy+r);x.stroke();blob(x,cx,cy,r*.6,[255,255,255],.95)}

// 은하 하나: 모양별로 입자의 위치를 정한다. 중심에서 바깥으로 자라나도록 조금씩 나눠 그린다
function* drawGalaxy(x,cx,cy,R,hexes,shape,r,n){
  const cs=hexes.map(glow),main=cs[0],subs=cs.length>1?cs.slice(1):[mix(main,[255,255,255],.35)];
  const N=()=>(r()+r()+r()-1.5)/1.5,hrt=shape==='heart',dir=r()<.5?-1:1,
    // 같은 감정이라도 날마다 다른 은하가 되도록 기울기, 팔, 감긴 정도, 두께, 크기를 바꾼다
    tilt=hrt?(r()-.5)*.6:(r()-.5)*Math.PI*(shape==='crescent'?1.7:1),sq=hrt?.86+r()*.18:.38+r()*.52,arms=2+(r()*r()*4|0),wind=2.6+r()*4.2,wide=.035+r()*.06,bar=r()<.4?.16+r()*.16:0,
    rad=.5+r()*.3,thick=.1+r()*.14,twin=r()<.45?.25+r()*.15:0,long=2.3+r()*2.2,rays=3+(r()*6|0),deep=.25+r()*.35,hollow=.15+r()*.5;
  R*=.86+r()*.18;
  const put=(px,py)=>{const c=Math.cos(tilt),s=Math.sin(tilt);py*=sq;return[cx+px*c-py*s,cy+px*s+py*c]};
  const at=t=>{ // t: 중심 0, 바깥 1
    if(shape==='spiral'){if(t<bar){const q=(r()*2-1)*bar;return[q,N()*.045]}const k=(r()*arms|0)*Math.PI*2/arms,a=k+dir*(t-bar)*wind,w=wide+.13*t;return[Math.cos(a)*t+N()*w,Math.sin(a)*t+N()*w]}
    if(shape==='heart'){const a=r()*Math.PI*2,q=hollow+Math.sqrt(t)*(1-hollow),w=.05;return[q*16*Math.sin(a)**3/17+N()*w,-q*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))/17+N()*w]}
    if(shape==='ring'){const a=r()*Math.PI*2,q=r()<.22?t*.24:twin&&r()<.35?twin+N()*.06:rad+N()*thick;return[Math.cos(a)*q,Math.sin(a)*q]}
    if(shape==='crescent'){const u=r()*2-1,a=dir*u*long/2,q=.72+dir*u*(rad-.65)+N()*(.12+thick)*(1-Math.abs(u)*.8);return[Math.cos(a)*q-.2+N()*.05,Math.sin(a)*q+N()*.05]}
    const a=r()*Math.PI*2,q=t**.8*(1-deep+deep*Math.abs(Math.sin(a*rays/2)));return[Math.cos(a)*q+N()*.06,(Math.sin(a)*q+N()*.06)*1.25]
  };
  const pick=t=>r()<.62-t*.25?main:subs[r()*subs.length|0];
  const FR=80; // 나눠 그리는 횟수
  x.globalCompositeOperation='lighter';blob(x,cx,cy,R*1.25,main,.16);
  const w=mix(main,[255,252,240],.7),core=shape!=='ring'&&shape!=='crescent',hs=shape==='heart';
  for(let f=0;f<FR;f++){
    x.globalCompositeOperation='lighter';
    if(core&&f<20&&f%7===0){blob(x,cx,cy,R*.42,w,(hs?.35:.75)/3);blob(x,cx,cy,R*.16,[255,255,250],(hs?.5:.95)/3)}
    for(let i=0;i<(f%8?1:2);i++){const t=Math.min(1,(f+r())/FR),[a,b]=at(t),[px,py]=put(a*R,b*R);blob(x,px,py,R*(.1+r()*.2),pick(t),.075)}
    for(let i=n*f/FR|0;i<(n*(f+1)/FR|0);i++){const t=Math.pow((i+r())/n,.75),[a,b]=at(t),[px,py]=put(a*R,b*R),c=mix(pick(t),[255,250,240],r()*.45+(1-t)*.25),z=(r()<.04?2.2:.55+r()*.7)*Math.max(.55,R/330);
      x.fillStyle=css(c,.25+r()*.6);x.beginPath();x.arc(px,py,z,0,7);x.fill()}
    if(R>150?f%9===8:f%40===39){const [a,b]=at(.3+r()*.7),[px,py]=put(a*R,b*R);glint(x,px,py,R*(.03+r()*.05),pick(1))}
    yield;
  }
}
// 한 프레임에 한 조각씩. 돌려주는 함수를 부르면 남은 것을 즉시 다 그린다
let painting=null;
function run(gens,instant,done){
  painting?.stop();let raf,live=true;
  const step=()=>{let any=false;for(const g of gens)if(!g.next().done)any=true;return any};
  const end=()=>{live=false;done&&done()};
  const job=painting={stop(){live=false;cancelAnimationFrame(raf)},finish(){if(!live)return;cancelAnimationFrame(raf);while(step());end()}};
  if(instant)job.finish();else{const f=()=>{if(!live)return;if(step())raf=requestAnimationFrame(f);else end()};raf=requestAnimationFrame(f)}
  return job;
}
function sky(x,w,h,hexes,r){
  x.globalCompositeOperation='source-over';x.fillStyle='#05050c';x.fillRect(0,0,w,h);x.globalCompositeOperation='lighter';
  for(let i=0;i<16;i++)blob(x,r()*w,r()*h,w*(.25+r()*.45),glow(hexes[r()*hexes.length|0]),.055);
  for(let i=0;i<w*h/1500;i++){x.fillStyle=`rgba(255,255,255,${.15+r()*.65})`;const z=.4+r()*r()*1.5;x.beginPath();x.arc(r()*w,r()*h,z,0,7);x.fill()}
  x.globalCompositeOperation='source-over';
}
const EM=id=>EMOS.find(e=>e.id===id);
// 아래쪽은 글과 버튼이 덮으므로, 비어 있는 자리의 가운데(위에서 40%)에 은하를 둔다. 하트는 아래가 길어 조금 더 올린다
const MID=.4;
function paintDay(cv,e,instant,done){
  const w=cv.width=720,h=cv.height=1280,x=cv.getContext('2d'),r=rng(e.date+e.emos.join()),cs=e.emos.map(i=>EM(i).c);
  sky(x,w,h,cs,r);return run([drawGalaxy(x,w*.5,h*MID-(EM(e.emos[0]).shape==='heart'?40:0),w*.46,cs,EM(e.emos[0]).shape,r,6500)],instant,done);
}
function paintMonth(cv,list,instant,done,k=1){
  cv.width=720*k;cv.height=1280*k;const w=720,h=1280,x=cv.getContext('2d'),r=rng(list.map(e=>e.date+e.emos).join()),n=list.length;
  x.scale(k,k);sky(x,w,h,list.map(e=>EM(e.emos[0]).c),r);
  const pts=[];
  for(const e of list){let best,bd=-1;for(let k=0;k<30;k++){const p=[w*(.1+r()*.8),h*(.07+r()*.86)],d=Math.min(1e9,...pts.map(q=>Math.hypot(p[0]-q[0],p[1]-q[1])));if(d>bd){bd=d;best=p}}pts.push(best)}
  const base=Math.min(290,Math.sqrt(w*h/n)*.78);
  return run(list.map((e,i)=>drawGalaxy(x,...pts[i],base*(i%6===0?1.45:.6+r()*.5),e.emos.map(k=>EM(k).c),EM(e.emos[0]).shape,rng(e.date+e.emos),Math.max(620,6500/n))),instant,done);
}
