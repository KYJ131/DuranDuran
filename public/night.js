// 밤하늘: 실제 별, 별자리 선, 은하수, 달, 행성을 고른 도시와 시각에 맞춰 그리고 사방을 둘러보게 한다. 위치 계산은 sky.js, 별 자료는 stars.js
const Night = (() => {
  const R = Math.PI/180, V3 = (lo,la) => [Math.cos(la*R)*Math.cos(lo*R), Math.cos(la*R)*Math.sin(lo*R), Math.sin(la*R)], HV = (az,al) => [Math.sin(az*R)*Math.cos(al*R), Math.cos(az*R)*Math.cos(al*R), Math.sin(al*R)], cl = (v,a=0,b=1) => Math.max(a,Math.min(b,v));
  const PC = { moon:'#fff3cf', mercury:'#cfc6bd', venus:'#fff0b8', mars:'#ff8f66', jupiter:'#f3c79a', saturn:'#ecd58c' }, SC = ['#bfd2ff','#f5f7ff','#ffeaca','#ffc9a0'], ALT = 34;
  let S0 = null; const data = () => S0 ||= (() => { const s = [], a = STARS.s; for (let i=0;i<a.length;i+=4) s.push({ v:V3(a[i]/20,a[i+1]/20), m:a[i+2]/10-1.5, c:a[i+3], p:i*1.7%6.28 }); STARS.n.forEach(([i,n]) => s[i].n = n);
    const m = []; for (let i=0;i<STARS.m.length;i+=3) m.push([V3(STARS.m[i],STARS.m[i+1]), STARS.m[i+2]]);
    return { s, m, c:STARS.c.map(([id,n,k,lo,la,l]) => ({ id, n:id==='UMa' ? '북두칠성' : n, k, v:id==='UMa' ? V3(187,55) : V3(lo,la), l:l.map(q => { const o = []; for (let i=0;i<q.length;i+=2) o.push(V3(q[i],q[i+1])); return o; }) })) }; })();
  const soft = (n, stops) => { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), g = x.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2); stops.forEach(([o,k]) => g.addColorStop(o,k)); x.fillStyle = g; x.fillRect(0,0,n,n); return c; };
  // 하늘색: 해 높이마다 위, 가운데, 아래 색
  const TONE = [[26,[44,104,190],[98,158,222],[176,212,240]],[9,[62,116,194],[134,172,216],[226,214,206]],[3,[74,112,182],[178,176,200],[255,206,156]],[-1,[52,74,140],[176,118,140],[255,168,112]],[-6,[27,34,88],[98,66,124],[232,124,104]],[-12,[13,14,42],[40,34,84],[104,72,122]],[-18,[7,7,24],[20,17,48],null]];
  const mixc = (a,b,k) => a.map((v,i) => v+(b[i]-v)*k), rgbs = (a,o=1) => `rgba(${a.map(v => v|0)},${o})`;
  function tone(sun, tint, th) { const T = TONE.map(t => { const n = cl((4-t[0])/20), q = [.12+.06*n,.2+.24*n,.16+.3*n]; return [t[0], ...[1,2,3].map(j => t[j] ? mixc(t[j], j===1 ? mixc(th,[8,7,26],.5*n) : th, q[j-1]) : tint)]; }); if (sun>=T[0][0]) return T[0].slice(1); for (let i=1;i<T.length;i++) if (sun>=T[i][0]) { const k = (T[i-1][0]-sun)/(T[i-1][0]-T[i][0]); return [1,2,3].map(j => mixc(T[i-1][j],T[i][j],k)); } return T.at(-1).slice(1); }

  // 휴대폰 방향 센서 값(도)을 바라보는 쪽, 화면 위, 화면 오른쪽 벡터로 바꾼다. 화면을 눕힌 각도(turn)와 자석 북극과 진짜 북극의 차이(fix)를 더한다
  function aim(al, be, ga, turn=0, fix=0) {
    const [a,b,g] = [al-fix,be,ga].map(v => v*R), sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b), sg = Math.sin(g), cg = Math.cos(g), X = [ca*cg-sa*sb*sg, cg*sa+ca*sb*sg, -cb*sg], Y = [-cb*sa, ca*cb, sb], Z = [cg*sa*sb+ca*sg, sa*sg-ca*cg*sb, cb*cg], t = turn*R, c = Math.cos(t), s = Math.sin(t);
    return { f:Z.map(v => -v), u:Y.map((v,i) => c*v+s*X[i]), r:X.map((v,i) => c*v-s*Y[i]) };
  }
  function open(cv, o) { // o: date, city, hour, az, me(내 별자리), diary(이번 달 일기의 날짜와 감정 색), shower, still, onPick, onTurn, onMeteor
    const x = cv.getContext('2d'), D = data(), glow = soft(128,[[0,'rgba(255,246,214,.85)'],[.22,'rgba(255,243,207,.34)'],[1,'rgba(255,243,207,0)']]), cloudy = [soft(128,[[0,'rgba(120,112,160,.85)'],[.6,'rgba(120,112,160,.38)'],[1,'rgba(120,112,160,0)']]), soft(128,[[0,'rgba(236,184,176,.85)'],[.6,'rgba(226,170,176,.38)'],[1,'rgba(226,170,176,0)']]), soft(128,[[0,'rgba(255,255,255,.9)'],[.6,'rgba(246,250,255,.42)'],[1,'rgba(246,250,255,0)']])];
    const nums = h => [1,3,5].map(i => parseInt(h.slice(i,i+2),16)), mn = nums(o.theme.mn), pt = o.theme.pt, bg = nums(o.theme.bg), lum = a => a[0]*.3+a[1]*.59+a[2]*.11, th = lum(bg)<60 ? mixc(bg,mn,.5) : bg, tint = mixc(th,[18,14,40],lum(th)>120 ? .5 : .28), pale = mixc(th,[255,255,255],.42).map(v => v|0).join();
    const blob = soft(64,[[0,`rgba(${pale},.52)`],[.5,`rgba(${pale},.2)`],[1,`rgba(${pale},0)`]]), line = rgbs(mixc(th,[255,255,255],.72)); const r = rng('clouds'), puffs = Array.from({length:30}, (_,i) => ({ az:i*12+r()*10, al:14+r()*50, s:.6+r()*.8, v:.25+r()*.3, a:.5+r()*.5 })), drops = Array.from({length:70}, () => [r(),r(),.6+r()*.7]);
    let w = 0, h = 0, B = 0, k = 1, az = o.az ?? 130, vel = 0, hour = o.hour, M = null, P = [], sun = null, wx = null, pick = null, hits = [], raf = 0, last = 0, time = 0, met = [], next = 3+Math.random()*4, goal = null, dead = false, bornI = -1, bornT = 0;
    // 별을 지평 좌표로 돌리는 값. LST(지방 항성시)와 위도로 정해진다
    const place = () => { const q = Sky.frame(o.date,o.city,hour), th = q.lst*R, ph = q.lat*R; M = { c:Math.cos(th), s:Math.sin(th), cp:Math.cos(ph), sp:Math.sin(ph) }; P = Sky.places(o.date,o.city,hour).filter(p => !p.sign).map(p => ({ ...p, v:HV(p.az,p.alt) })); sun = { ...q.sun, v:HV(q.sun.az,q.sun.alt) }; };
    const turn = v => { const ch = v[0]*M.c+v[1]*M.s, sh = v[0]*M.s-v[1]*M.c; return [-sh, M.cp*v[2]-M.sp*ch, M.sp*v[2]+M.cp*ch]; };
    const back = v => { const ch = M.cp*v[2]-M.sp*v[1], sh = -v[0], z = M.sp*v[2]+M.cp*v[1]; return [ch*M.c+sh*M.s, ch*M.s-sh*M.c, z]; };
    let F, Rr, U, cx, cy, Z, cam = null, want = null; const unit = v => { const l = Math.hypot(...v)||1; return v.map(i => i/l); }, cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; const look = () => { if (cam) { F = cam.f; U = cam.u; Rr = cross(F,U); cx = w/2; cy = h/2; Z = Math.max(w,h)*.54; return; } const a = az*R, b = ALT*R; F = [Math.sin(a)*Math.cos(b), Math.cos(a)*Math.cos(b), Math.sin(b)]; Rr = [Math.cos(a),-Math.sin(a),0]; U = [-Math.sin(a)*Math.sin(b), -Math.cos(a)*Math.sin(b), Math.cos(b)]; cx = w/2; Z = B*.56; cy = B*.56; };
    const pr = v => { const f = F[0]*v[0]+F[1]*v[1]+F[2]*v[2]; if (f<-.25) return null; const q = 2*Z/(1+f); return [cx+q*(Rr[0]*v[0]+Rr[1]*v[1]), cy-q*(U[0]*v[0]+U[1]*v[1]+U[2]*v[2]), f]; };
    const edge = (X,m) => cl((Math.min(X,w-X)-m+8)/26);
    // 이번 달 일기의 별을 하늘 곳곳에 흩어 놓는다. 1일부터 31일까지의 자리를 달마다 미리 정해 두어서 일기를 더 써도 자리가 바뀌지 않는다
    const spots = (() => {
      const q = Sky.frame(o.date.slice(0,8)+'15',o.city,21), c = Math.cos(q.lst*R), n = Math.sin(q.lst*R), cp = Math.cos(q.lat*R), sp = Math.sin(q.lat*R), r = rng('diary'+o.date.slice(0,7)), dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], named = D.s.filter(s => s.n).map(s => s.v), out = [];
      for (let d=0;d<31;d++) { let best = 9, pick = null; for (let t=0;t<40;t++) { const v = HV(r()*360, 13+r()*54), h = cp*v[2]-sp*v[1], g = -v[0], e = [h*c+g*n, h*n-g*c, sp*v[2]+cp*v[1]]; if (named.some(s => dot(s,e)>.996)) continue; const near = Math.max(-1,...out.map(s => dot(s,e))); if (near<best) { best = near; pick = e; } } out.push(pick); }
      return out;
    })(), G = (o.diary||[]).map(e => ({ c:e.c, p:e.d*1.9, v:spots[e.d-1] }));
    let tags = []; const text = (t,X,Y,a,c,f,pri) => { if (a>.02) tags.push([pri,t,X,Y,a,c||'#fff',f||'500 12px']); };
    const write = () => { const box = []; tags.sort((a,b) => a[0]-b[0]); for (const [,t,X,Y,a,c,f] of tags) { const W = t.length*6.4+3; if (box.some(b => Math.abs(b[0]-X)<b[2]+W && Math.abs(b[1]-Y)<15)) continue; box.push([X,Y,W]); put(t,X,Y,a,c,f); } tags = []; };
    const put = (t,X,Y,a,c,f) => { x.globalAlpha = a; x.font = `${f} "IBM Plex Sans KR", sans-serif`; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = 'rgba(10,8,25,.7)'; x.strokeText(t,X,Y); x.fillStyle = c; x.fillText(t,X,Y); };
    const spark = (X,Y,s,c) => { x.fillStyle = c; x.beginPath(); for (let i=0;i<8;i++) { const q = i%2 ? s*.3 : s, g = i*Math.PI/4; x.lineTo(X+q*Math.sin(g), Y-q*Math.cos(g)); } x.fill(); };
    function moon(p, X, Y, r) { // 밝은 쪽이 해가 있는 쪽을 향한다
      const e = Math.acos(cl(p.v[0]*sun.v[0]+p.v[1]*sun.v[1]+p.v[2]*sun.v[2],-1,1)), n = p.v.map((v,i) => v+.05*(sun.v[i]-v)), q = pr(n) || [X+1,Y]; x.save(); x.translate(X,Y); x.rotate(Math.atan2(q[1]-Y,q[0]-X)); x.fillStyle = '#4c4668'; x.beginPath(); x.arc(0,0,r,0,7); x.fill(); x.fillStyle = PC.moon; x.beginPath(); x.arc(0,0,r,-Math.PI/2,Math.PI/2); x.ellipse(0,0,Math.abs(Math.cos(e))*r,r,0,Math.PI/2,-Math.PI/2,e<Math.PI/2); x.fill(); x.fillStyle = 'rgba(200,178,126,.4)'; [[-.25,-.3,.17],[.3,.1,.22],[-.2,.42,.12]].forEach(([a,b,c]) => { x.beginPath(); x.arc(a*r,b*r,c*r,0,7); x.fill(); }); x.restore(); }
    // 어느 쪽으로 기울여도 맞는 땅: 화면을 칸으로 나눠 칸마다 산등성이보다 낮은 곳을 채운다
    const ground = (n,c) => {
      const st = 14, nx = Math.ceil(w/st)+1, ny = Math.ceil(h/st)+1, val = new Float32Array(nx*ny);
      for (let j=0;j<ny;j++) for (let i=0;i<nx;i++) { const a = (i*st-cx)/Z, b = (cy-j*st)/Z, q = a*a+b*b, m = (4-q)/(4+q), e = 4/(4+q), v = [0,1,2].map(k => F[k]*m+(Rr[k]*a+U[k]*b)*e); val[j*nx+i] = Math.asin(cl(v[2],-1,1))/R-ridge(Math.atan2(v[0],v[1])/R,n); }
      x.globalAlpha = 1; x.fillStyle = c; x.beginPath();
      for (let j=0;j<ny-1;j++) for (let i=0;i<nx-1;i++) { const P = [[i,j],[i+1,j],[i+1,j+1],[i,j+1]], V = P.map(([a,b]) => val[b*nx+a]); if (V.every(v => v>=0)) continue; let k = 0; const go = (a,b) => k++ ? x.lineTo(a*st,b*st) : x.moveTo(a*st,b*st); for (let q=0;q<4;q++) { const A = P[q], B2 = P[(q+1)%4], a = V[q], b = V[(q+1)%4]; if (a<0) go(A[0],A[1]); if ((a<0)!==(b<0)) { const t = a/(a-b); go(A[0]+(B2[0]-A[0])*t, A[1]+(B2[1]-A[1])*t); } } x.closePath(); }
      x.fill();
    };
    const ridge = (a,n) => n ? 3.2+2.4*Math.sin(a*R*3+1)+1.2*Math.sin(a*R*7) : 7+3*Math.sin(a*R*2+4)+1.6*Math.sin(a*R*5+2);
    function hill(n, c) { if (cam) return ground(n,c); x.globalAlpha = 1; x.fillStyle = c; x.beginPath(); x.moveTo(-9,h+9); let first = true; for (let d=-75;d<=75;d+=3) { const q = pr(HV(az+d,ridge(az+d,n))); if (q) { if (first) { x.lineTo(-9,q[1]); first = false; } x.lineTo(q[0],q[1]); } } x.lineTo(w+9,h+9); x.fill(); }
    function paint() {
      if (!w) return; look(); x.setTransform(k,0,0,k,0,0); const al = sun.alt, dark = cl((-al-4)/10), W = wx && wx(hour), cloud = W ? W.cloud/100 : 0, wet = W && W.mm>=.1, clear = 1-cloud*.38, day = 1-dark, [a,b,c] = tone(al,tint,th); hits = [];
      let g; { let p0 = [0,B*.92], p1 = [0,0]; if (cam) { const z = Math.atan2(F[0],F[1])/R, q0 = pr(HV(z,0)), q1 = pr(HV(z,72)); if (q0 && q1) { p0 = q0; p1 = q1; } } g = x.createLinearGradient(p1[0],p1[1],p0[0],p0[1]); } g.addColorStop(0,rgbs(a)); g.addColorStop(.55,rgbs(b)); g.addColorStop(1,rgbs(c)); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0,0,w,h);
      if (al>-16 && al<14) { const q = pr(HV(sun.az,Math.max(-3,al))); if (q) { const s = w*.95; g = x.createRadialGradient(q[0],q[1],0,q[0],q[1],s); const p = cl((al+16)/14)*cl((14-al)/12)*.75; g.addColorStop(0,`rgba(255,206,140,${p})`); g.addColorStop(.4,`rgba(255,150,120,${p*.4})`); g.addColorStop(1,'rgba(255,140,120,0)'); x.fillStyle = g; x.fillRect(0,0,w,h); } }
      if (al>-2) { const q = pr(sun.v); if (q && q[0]>-90 && q[0]<w+90) { const v = cl((al+2)/3)*(1-cloud*.45); x.globalAlpha = v; x.drawImage(glow,q[0]-95,q[1]-95,190,190); x.fillStyle = '#fff6da'; x.beginPath(); x.arc(q[0],q[1],15,0,7); x.fill(); text('해',q[0],q[1]+33,v*edge(q[0],14),'#fff',pick==='sun' ? '700 13.5px' : '600 13px',1); hits.push({ k:'sun', n:'해', x:q[0], y:q[1], r:32, w:0, t:sun.v }); } }
      {
        if (dark>.05) { x.globalCompositeOperation = 'lighter'; for (const [v,l] of D.m) { const t = turn(v); if (t[2]<.02) continue; const q = pr(t); if (!q || q[0]<-40 || q[0]>w+40 || q[1]<-40) continue; const s = 44+14/(q[2]+.6); x.globalAlpha = (.022+l*.026)*dark*clear*cl(t[2]*5); x.drawImage(blob,q[0]-s/2,q[1]-s/2,s,s); } x.globalCompositeOperation = 'source-over'; }
        // 구름은 별 뒤에 깔아서 흐린 날에도 별을 찾을 수 있게 한다
        if (cloud>.06) { x.globalAlpha = cloud*(dark>.5 ? .16 : .2); x.fillStyle = dark>.5 ? '#4a4668' : al>7 ? '#c9d2de' : '#b58f9c'; x.fillRect(0,0,w,h); const img = cloudy[dark>.5 ? 0 : al>7 ? 2 : 1]; for (const p of puffs) { const q = pr(HV(p.az+time*p.v,p.al)); if (!q || q[0]<-190 || q[0]>w+190) continue; const s = 210*p.s; x.globalAlpha = cl(cloud*(dark>.5 ? .5 : .62)*p.a); x.drawImage(img,q[0]-s*.75,q[1]-s*.2,s*1.5,s*.4); x.drawImage(img,q[0]-s*.36,q[1]-s*.32,s*.8,s*.44); } }
        for (const c of D.c) { const me = c.id===o.me, on = pick===c.id, Vis = Math.max(dark*clear, on ? .9 : c.k===1 ? .62 : 0), m = turn(c.v), q = m[2]>-.25 && pr(m); if (Vis<.02 || !q || q[0]<-160 || q[0]>w+160) continue; x.strokeStyle = me && dark>.4 ? pt : on||me ? '#fff' : line; x.lineWidth = on ? 1.7 : me ? 1.4 : 1; x.globalAlpha = (on ? .95 : me ? .85 : c.k===3 ? .16 : c.k===1 ? .42 : .3)*Vis; x.beginPath(); const seg = [];
          for (const l of c.l) { let prev = null; for (const v of l) { const t = turn(v), s = t[2]>-.05 ? pr(t) : null; if (s) prev ? x.lineTo(s[0],s[1]) : x.moveTo(s[0],s[1]); if (s && prev) seg.push([prev[0],prev[1],s[0],s[1]]); prev = s; } } x.stroke();
          if (seg.length) hits.push({ k:c.id, n:c.n, x:q[0], y:q[1], r:on||c.k===1 ? 26 : 0, w:3, seg }); if (on || me || c.k===1) { const e = edge(q[0],34)*cl(m[2]*9)*Math.max(Vis,.8), mc = me && dark>.4 ? pt : '#fff'; if (e>.02 && q[1]>8) { text(c.n,q[0],q[1],e*(on||me ? 1 : c.k===1 ? .85 : .62),mc,on||me ? '700 12.5px' : '500 12px', on ? 0 : me ? 2 : 4); } } }
        for (const s of D.s) { const t = turn(s.v); if (t[2]<.01) continue; const q = pr(t); if (!q || q[0]<-4 || q[0]>w+4 || q[1]<-4) continue; const see = Math.max(cl(dark*1.7-(s.m+1.5)*.11)*clear, s.n ? .72 : 0)*cl(t[2]*9+.2); if (see<.02) continue; const tw = s.m<3.2 && !o.still ? .8+.2*Math.sin(time*(1.6+s.p*.3)+s.p*9) : 1, rr = Math.max(.5,(5.3-s.m)*.43)*(cam ? 1.3 : 1); x.globalAlpha = cl((5.8-s.m)/3.1,.2,1)*see*tw; x.fillStyle = SC[s.c]; if (s.m<1.6) { spark(q[0],q[1],rr*2.7*tw,SC[s.c]); } x.beginPath(); x.arc(q[0],q[1],rr*.8,0,7); x.fill();
          if (s.n) { const e = edge(q[0],24)*see; text(s.n,q[0],q[1]+16,e*(pick===s.n ? 1 : .78),'#fff8e2',pick===s.n ? '700 12px' : '500 11px', pick===s.n ? 0 : 6); if (e>.3) hits.push({ k:s.n, n:s.n, star:true, x:q[0], y:q[1], r:20, w:1, t }); } }
      }
      G.forEach((e,i) => {
        const t = turn(e.v), q = t[2]>.03 && pr(t); if (!q || q[0]<-140 || q[0]>w+140 || q[1]<-60) return; const vis = Math.max(cl((-al+1)/7)*clear,.8)*cl(t[2]*8); let X = q[0], Y = q[1], z = 5.4*(cam ? 1.25 : 1); hits.push({ k:'diary', x:X, y:Y, r:18, w:2 });
        if (i===bornI) { const b = cl((time-bornT)/1.7); if (b<1) { const k = 1-(1-b)**3; for (let j=9;j>0;j--) { const p = Math.max(0,k-j*.028); x.globalAlpha = (1-b*.7)*.32*(1-j/10); spark(X+(1-p)*-120+Math.sin(p*3.1)*26, Y+(1-p)*-150, z*(2.6-1.6*p)*.8, e.c); } x.globalAlpha = cl(b*5); X += (1-k)*-120+Math.sin(k*3.1)*26; Y += (1-k)*-150; z *= 2.6-1.6*k; spark(X,Y,z,e.c); return; } const k = cl((time-bornT-1.7)/2.6); z *= 1+.5*(1-k); if (k>=1) bornI = -1; }
        x.globalCompositeOperation = 'lighter'; x.globalAlpha = .34*vis; x.drawImage(blob,X-17,Y-17,34,34); x.globalCompositeOperation = 'source-over'; x.globalAlpha = vis*(o.still ? 1 : .8+.2*Math.sin(time*1.7+e.p)); spark(X,Y,z,e.c);
      });
      const tag = []; for (const p of P) { if (p.alt<1) continue; const q = pr(p.v); if (!q || q[0]<-60 || q[0]>w+60) continue; const isM = p.k==='moon', vis = (isM ? cl((3-al)/6,.75,1) : cl((-al-1)/6,.75,1))*cl((p.alt-1)/4)*clear**.5; if (vis<.03) continue; x.globalAlpha = vis*(isM ? .35+.65*dark : .55); const s = isM ? 130 : 34, on = pick===p.k; if (!isM || dark>.02) x.drawImage(glow,q[0]-s/2,q[1]-s/2,s,s); x.globalAlpha = vis;
        if (isM) moon(p,q[0],q[1],14); else { x.fillStyle = PC[p.k]; x.beginPath(); x.arc(q[0],q[1],p.k==='venus'||p.k==='jupiter' ? 4.6 : 3.7,0,7); x.fill(); if (p.k==='saturn') { x.strokeStyle = PC.saturn; x.lineWidth = 1.3; x.beginPath(); x.ellipse(q[0],q[1],8.5,2.6,-.3,0,7); x.stroke(); } }
        let Y = q[1]-(isM ? 22 : 12); if (tag.some(t => Math.abs(t[0]-q[0])<34 && Math.abs(t[1]-Y)<15)) Y = q[1]+(isM ? 30 : 22); tag.push([q[0],Y]); text(p.n,q[0],Y,vis*edge(q[0],14),'#fff',on ? '700 13.5px' : '600 13px', 1); hits.push({ k:p.k, n:p.n, x:q[0], y:q[1], r:isM ? 30 : 22, w:0, t:p.v }); }
      write();
      for (const m of met) { const f = Math.sin(Math.PI*m.a/m.e), X = m.x+m.a*m.vx, Y = m.y+m.a*m.vy, L = Math.hypot(m.vx,m.vy); g = x.createLinearGradient(X,Y,X-m.vx/L*m.l,Y-m.vy/L*m.l); g.addColorStop(0,'#fff'); g.addColorStop(1,'rgba(255,255,255,0)'); x.globalAlpha = f; x.strokeStyle = g; x.lineWidth = 2; x.lineCap = 'round'; x.beginPath(); x.moveTo(X,Y); x.lineTo(X-m.vx/L*m.l,Y-m.vy/L*m.l); x.stroke(); spark(X,Y,5,'#fff'); }
      { const lit = cl((al+6)/22); hill(0, rgbs(mixc(mixc(mixc([21,17,43],th,.24),c,.22*(1-dark*.6)),mixc([92,112,160],th,.35),lit*.8))); hill(1, rgbs(mixc(mixc([10,8,25],th,.1),mixc([50,58,104],th,.32),lit))); }
      if (wet) { const snow = /눈/.test(W.sky); x.strokeStyle = x.fillStyle = '#dfe6ff'; x.lineWidth = 1; for (const [a,b,s] of drops) { const v = snow ? .07 : 1.1, X = ((a+(snow ? Math.sin(time*.8+b*9)*.02 : -time*.05))%1+1)%1*w, Y = ((b+time*v*s)%1)*h; x.globalAlpha = .28+s*.25; x.beginPath(); if (snow) { x.arc(X,Y,1.2+s,0,7); x.fill(); } else { x.moveTo(X,Y); x.lineTo(X-2,Y+13*s); x.stroke(); } } }
      x.globalAlpha = 1;
    }
    function frame(n) { if (dead || !cv.isConnected) { dead = true; return; } raf = requestAnimationFrame(frame); if (document.hidden) return; const dt = Math.min(.05,(n-last)/1000 || .016); if (n-last<22) return; last = n; time += dt;
      if (want) { if (!cam) cam = want; else { const m = 1-Math.exp(-dt*9), f = unit(cam.f.map((v,i) => v+(want.f[i]-v)*m)), u0 = cam.u.map((v,i) => v+(want.u[i]-v)*m), d = u0[0]*f[0]+u0[1]*f[1]+u0[2]*f[2]; cam = { f, u:unit(u0.map((v,i) => v-d*f[i])) }; } az = Math.atan2(cam.f[0],cam.f[1])/R; o.onAim?.(norm(), Math.asin(cl(cam.f[2],-1,1))/R); }
      else if (goal!==null) { const d = ((goal-az+540)%360)-180; az += d*(1-Math.exp(-dt*6)); if (Math.abs(d)<.2) { az = goal; goal = null; } o.onTurn(norm()); } else if (Math.abs(vel)>1) { az += vel*dt; vel *= Math.exp(-dt*3.2); o.onTurn(norm()); }
      const W = wx && wx(hour); if (time>next) { next = time+(o.shower ? 1.6+Math.random()*2.6 : 13+Math.random()*12); if (sun.alt<-10 && !(W && W.cloud>75)) { const s = Math.random()<.5 ? -1 : 1; met.push({ x:w*(.2+Math.random()*.6), y:h*(.05+Math.random()*.25), vx:s*(170+Math.random()*90), vy:90+Math.random()*50, l:90, a:0, e:1.05 }); o.onMeteor(); } }
      met = met.filter(m => (m.a += dt)<m.e); paint(); }
    const norm = () => ((az%360)+360)%360, size = () => { const b = cv.getBoundingClientRect(); w = b.width; h = b.height; B = o.full?.() ? h : h-44; k = Math.min(2,devicePixelRatio||1); cv.width = w*k; cv.height = h*k; paint(); };
    place(); const ro = new ResizeObserver(() => cv.isConnected ? size() : ro.disconnect()); ro.observe(cv); size(); if (!o.still) raf = requestAnimationFrame(frame);
    let d = null; const deg = () => 96/Math.max(w,1);
    cv.onpointerdown = e => { d = { x:e.clientX, y:e.clientY, az, t:performance.now(), lx:e.clientX, v:0, m:false }; goal = null; vel = 0; try { cv.setPointerCapture(e.pointerId); } catch {} };
    cv.onpointermove = e => { if (!d) return; if (Math.abs(e.clientX-d.x)>5) d.m = true; if (!d.m) return; if (want) { o.onNudge?.((e.clientX-d.lx)*.09); d.lx = e.clientX; return; } const n = performance.now(), dt = Math.max(8,n-d.t); d.v = d.v*.6-(e.clientX-d.lx)*deg()/dt*1000*.4; d.lx = e.clientX; d.t = n; az = d.az-(e.clientX-d.x)*deg(); o.onTurn(norm()); if (o.still) paint(); };
    cv.onpointercancel = () => d = null;
    cv.onpointerup = e => { if (!d) return; const q = d; d = null; if (q.m) { if (want) return; vel = performance.now()-q.t<80 && !o.still ? cl(q.v,-260,260) : 0; return; } const b = cv.getBoundingClientRect(), X = e.clientX-b.left, Y = e.clientY-b.top, near = q => Math.min(...q.map(([a,b,c,d]) => { const l = (c-a)**2+(d-b)**2 || 1, t = cl(((X-a)*(c-a)+(Y-b)*(d-b))/l); return Math.hypot(a+t*(c-a)-X,b+t*(d-b)-Y); })), z = hits.map(i => { const d = Math.hypot(i.x-X,i.y-Y), s = i.seg ? near(i.seg) : 99; return { ...i, d:s<20 ? s : d, ok:d<i.r || s<20 }; }).filter(i => i.ok).sort((a,b) => a.w-b.w || a.d-b.d)[0]; if (z?.k==='diary') o.onDiary?.(); else if (z) api.pick(z.k, true); };
    const where = v => ({ alt:Math.asin(cl(v[2],-1,1))/R, az:(Math.atan2(v[0],v[1])/R+360)%360 });
    const find = q => { if (q==='sun') return sun.v; const p = P.find(i => i.k===q); if (p) return p.v; const c = D.c.find(i => i.id===q); if (c) return turn(c.v); const s = D.s.find(i => i.n===q); return s && turn(s.v); };
    const api = {
      get az() { return norm(); }, get dark() { return cl((-sun.alt-4)/10); }, get sun() { return sun; }, get planets() { return P; }, paint,
      // 센서가 알려 준 방향으로 하늘을 맞춘다. null이면 손으로 돌리는 화면으로 돌아간다
      aim(v) { const on = !!want; want = v; if (!v) { cam = null; if (o.still) cancelAnimationFrame(raf); paint(); } else if (!on && o.still) { last = performance.now(); raf = requestAnimationFrame(frame); } },
      // 새 별이 조용히 날아와 앉는다. 하늘을 돌리지는 않는다
      birth(i) { if (!o.still) { bornI = i; bornT = time+.3; } },
      set(n) { hour = n; place(); if (o.still || !last) paint(); }, weather(f) { wx = f; paint(); }, turn(a) { vel = 0; if (o.still) { az = a; o.onTurn(norm()); paint(); } else goal = a; },
      // 고른 것을 화면에 들어오게 돌려 보고, 어디에 있는지 알려 준다
      pick(q, quiet) { const v = find(q); if (!v) return null; const a = where(v), name = q==='sun' ? '해' : P.find(i => i.k===q)?.n || (D.c.find(i => i.id===q)?.n || q); pick = q; const off = ((a.az-az+540)%360)-180, go = !quiet && a.alt>1 && Math.abs(off)>34; if (go) api.turn(a.az); const c = az; if (go) az = a.az; look(); const at = pr(v); az = c; o.onPick({ k:q, n:name, ...a, x:at ? at[0] : w/2, y:at ? at[1] : 0 }); if (o.still) paint(); return a; },
    };
    return api;
  }
  return { open, aim };
})();
