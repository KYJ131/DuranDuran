// 저장: 로그인한 사람마다 따로 보이는 개인 저장소를 쓰고, 안 되면 이 브라우저에만 저장한다.
const Store=(()=>{
  const KEY='duranduran.v1';let col=null,chain=Promise.resolve();
  const local=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{profile:null,entries:{},letters:{}}}catch{return{profile:null,entries:{},letters:{}}}};
  const keep=o=>{try{localStorage.setItem(KEY,JSON.stringify(o));return true}catch{return false}};
  const edit=f=>{const o=local();f(o);return keep(o)};
  const queue=f=>chain=chain.catch(()=>{}).then(f);
  const body=(id,v)=>id.startsWith('m-')?edit(o=>{(o.letters=o.letters||{})[v.ym]=v}):id==='profile'?edit(o=>{o.profile=v}):edit(o=>{v?o.entries[v.date]=v:delete o.entries[id.slice(2)]});
  async function put(id,v){ // 'cloud' | 'local' | 'fail'
    if(col)try{await queue(()=>col.doc(id).set(v));return'cloud'}catch(e){console.warn('save',e&&e.code)}
    return body(id,v)?'local':'fail';
  }
  return{
    get cloud(){return!!col},
    // onData({profile,entries}, confirmed)를 처음과 바뀔 때마다 부른다
    async open(onData){
      let done=false;const send=(d,c)=>{done=true;onData(d,c)};
      const t=setTimeout(()=>{if(!done)send(local(),false)},10000);
      let db=null,uid=null;
      try{if(self.claude&&claude.use){db=await claude.use('db');const u=db&&await claude.use('user');uid=u&&await u.id()}}catch{}
      if(!db||!uid){clearTimeout(t);if(!done)send(local(),false);return}
      const c=db.collection('data/users/'+uid);
      c.onSnapshot(async s=>{
        if(s.metadata.fromCache)return;clearTimeout(t);
        const first=!col;col=c;const out={profile:null,entries:{},letters:{}};
        for(const d of s.docs){const v=d.data();if(d.id==='profile')out.profile={...v};else if(d.id.startsWith('m-')&&v)out.letters[v.ym]={...v};else if(d.id.startsWith('d-')&&v&&v.date)out.entries[v.date]={...v,emos:[...(v.emos||[])]}}
        if(first){ // 연결 전에 이 브라우저에 적어 둔 것을 옮긴다
          const l=local(),jobs=[];
          if(l.profile&&!out.profile){out.profile=l.profile;jobs.push(['profile',l.profile])}
          for(const e of Object.values(l.entries))if(!out.entries[e.date]){out.entries[e.date]=e;jobs.push(['d-'+e.date,e])}
          for(const[k,v]of Object.entries(l.letters||{}))if(!out.letters[k]){out.letters[k]=v;jobs.push(['m-'+k,v])}
          if(jobs.length)(async()=>{try{for(const[i,v]of jobs)await queue(()=>c.doc(i).set(v));localStorage.removeItem(KEY)}catch{}})();
        }else{const l=local();if(l.profile&&!out.profile)out.profile=l.profile;out.entries={...l.entries,...out.entries}}
        send(out,true);
      },()=>{col=null;clearTimeout(t);if(!done)send(local(),false)});
    },
    profile:p=>put('profile',p), entry:e=>put('d-'+e.date,e),
    async remove(date){body('d-'+date,null);if(col)await queue(()=>col.doc('d-'+date).delete())},
    letter:l=>put('m-'+l.ym,l),
    async wipe(dates,months=[]){try{localStorage.removeItem(KEY)}catch{}if(col)for(const i of[...dates.map(d=>'d-'+d),...months.map(m=>'m-'+m),'profile'])await queue(()=>col.doc(i).delete())}
  };
})();
