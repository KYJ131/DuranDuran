// 두란이의 기억. 일기를 휴대폰 안에서만 읽는다: 글을 숫자 묶음(벡터)으로 바꿔 비슷했던 날을 찾고, 기분을 헤아리고, 편지를 쓴다.
// 이 파일은 인터넷으로 아무것도 보내지 않는다.
(root => {
  const TOPIC = { 친구:/친구|동기|팀원|약속/, 가족:/엄마|아빠|가족|할머니|할아버지|동생|언니|오빠|누나|부모/, 공부:/공부|시험|과제|발표|수업|학교|교수|성적|강의|숙제/, 일:/회사|출근|퇴근|업무|마감|회의|알바|취업|면접|공모전|야근/, 사랑:/데이트|애인|남친|여친|고백|헤어지기|썸|좋아하는 사람|한 바퀴 더/, 음식:/먹었|먹고|밥|카페|커피|요리|맛있|저녁을|점심|간식|달고나/, 날씨:/날씨|눈이 (?:오|왔|내)|하늘|바람|더웠|추웠|햇살|(?:^|\s)비(?:가|를|까지|도)?\s/, 잠:/잠|잤|졸리|피곤|밤을 새|늦잠|꿈/, 몸:/아프|아팠|병원|감기|두통|운동|산책|걸었|헬스/, 놀이:/영화|게임|노래|공연|여행|전시|책을|놀러|드라마/, 길:/버스|지하철|길에서|놓치|지각/ };
  const MOOD = { joy:'bright', flutter:'bright', surprise:'calm', plain:'calm', envy:'tense', worry:'tense', annoy:'tense', angry:'tense', gross:'tense', fear:'tense', tired:'tired', pity:'low', sad:'low' };
  const UP = { joy:2, flutter:2, surprise:1, plain:1, envy:0, pity:-1, tired:-1, worry:-1, annoy:-1.5, gross:-1.5, sad:-2, angry:-2, fear:-2 };
  const STOP = new Set('오늘 내일 어제 하루 하루종일 종일 그냥 정말 너무 진짜 조금 그래도 그런데 그리고 그래서 같이 많이 다시 아직 아직도 계속 제일 가장 내가 나는 나도 내일도 있는 있다 있었 없는 없다 없었 했다 했는 것이 것도 같다 같은 것을 때문 생각'.split(' '));
  const words = t => [...new Set((t.match(/[가-힣]{2,}/g) || []).map(w => w.replace(/(에서는|에서|으로|에게|이랑|까지|부터|처럼|보다|이라|이는|은|는|이|가|을|를|에|도|와|과|랑|로|의|만|요)$/, '')).filter(w => w.length > 1).map(w => w.slice(0, 3)).filter(w => !STOP.has(w) && !STOP.has(w.slice(0, 2))))];
  const topics = t => Object.keys(TOPIC).filter(k => TOPIC[k].test(t));
  const feats = e => { const f = new Map(); words(e.text).forEach(w => f.set('w' + w, 1)); topics(e.text).forEach(k => f.set('t' + k, 1.7)); e.emos.slice(0, 3).forEach((m, i) => f.set('e' + m, i ? .7 : 1.4)); return f; };
  const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  // list에서 now와 가장 비슷한 지난 날. 드문 낱말일수록 크게 보고, 충분히 비슷하지 않으면 떠올리지 않는다
  function similar(list, now, skip = /$^/) {
    const past = list.filter(e => e.date < now.date && e.text && !skip.test(e.text)); if (!past.length || !now.text || skip.test(now.text)) return null;
    const all = [...past, now].map(feats), n = all.length, df = new Map(); all.forEach(f => f.forEach((v, k) => df.set(k, (df.get(k) || 0) + 1)));
    const vec = f => new Map([...f].map(([k, v]) => [k, v * Math.log(1 + (n + 1) / df.get(k))])), len = v => Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0)) || 1;
    const q = vec(all[n - 1]), ql = len(q); let best = null;
    past.forEach((e, i) => { const v = vec(all[i]); let d = 0; const same = []; q.forEach((x, k) => { if (v.has(k)) { d += x * v.get(k); same.push(k); } }); const s = d / ql / len(v); if (same.some(k => k[0] !== 'e') && (!best || s > best.score)) best = { e, score:s, same }; });
    if (!best || best.score < .2) return null;
    const pick = c => best.same.filter(k => k[0] === c).map(k => k.slice(1));
    const after = list.filter(e => e.date > best.e.date && e.date < now.date && gap(best.e.date, e.date) <= 3).sort((a, b) => a.date < b.date ? -1 : 1).find(e => UP[e.emos[0]] > 0);
    return { entry:best.e, score:best.score, topics:pick('t'), words:pick('w'), emos:pick('e'), after:after && { entry:after, days:gap(best.e.date, after.date) } };
  }
  // 최근 닷새 일기의 첫 감정으로 지금 기분을 헤아린다
  function mood(list, date) { const c = {}; list.filter(e => { const d = gap(e.date, date); return d >= 0 && d <= 5; }).sort((a, b) => a.date < b.date ? 1 : -1).slice(0, 3).forEach((e, i) => { const m = MOOD[e.emos[0]] || 'calm'; c[m] = (c[m] || 0) + 3 - i; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || 'calm'; }
  function month(list, skip = /$^/) { // 편지에 쓸 한 달의 모습
    const c = {}, t = {}, up = l => l.reduce((s, e) => s + (UP[e.emos[0]] || 0), 0) / (l.length || 1), h = Math.ceil(list.length / 2);
    list.forEach(e => { e.emos.forEach(i => c[i] = (c[i] || 0) + 1); topics(e.text).forEach(k => t[k] = (t[k] || 0) + 1); });
    const safe = list.filter(e => !skip.test(e.text)), bright = safe.filter(e => UP[e.emos[0]] === 2).sort((a, b) => b.text.length - a.text.length)[0];
    return { emos:Object.entries(c).sort((a, b) => b[1] - a[1]), topic:Object.entries(t).sort((a, b) => b[1] - a[1])[0], trend:list.length < 4 ? 0 : up(list.slice(h)) - up(list.slice(0, h)), bright, did:list.filter(e => e.did).length };
  }
  // '나쁘지 않았다', '안 무서웠다'처럼 뒤집힌 말은 감정을 헤아릴 때 뺀다
  const plainText = t => t.replace(/[가-힣]+지\s?(?:않|못|는 않)[가-힣]*/g, ' ').replace(/(?:^|\s)안\s[가-힣]+/g, ' ');
  // 일기 대화: 할 말이 없는 짧은 대답이 두 번 이어졌는지, 한 말을 그대로 모으기, 초안에서 바뀐 비율
  const DULL = /^(?:몰라|모르겠|글쎄|그냥|딱히|별로|없어|없었|없음|아니|기억 ?안|생각 ?안|패스|됐어|그만|음+|응+|어+|ㅇㅇ|ㄴㄴ|ㅁㄹ|\.+)/, dull = t => { t = t.trim(); return t.length <= 9 && DULL.test(t); };
  const stuck = l => l.length > 1 && l.slice(-2).every(dull);
  const gather = l => { const k = l.filter(t => !dull(t)); return (k.length ? k : l).map(t => /[.!?~ㅋㅎㅠㅜ]$/.test(t.trim()) ? t.trim() : t.trim() + '.').join(' '); };
  function changed(a, b) { // 0은 그대로, 1은 모두 바뀜 (글자 단위 편집 거리)
    a = [...a.trim()]; b = [...b.trim()]; const n = Math.max(a.length, b.length); if (!n) return 0; let row = b.map((_, i) => i + 1); row.unshift(0);
    for (let i = 1; i <= a.length; i++) { let old = row[0]; row[0] = i; for (let j = 1; j <= b.length; j++) { const t = row[j]; row[j] = Math.min(row[j] + 1, row[j-1] + 1, old + (a[i-1] === b[j-1] ? 0 : 1)); old = t; } }
    return row[b.length] / n;
  }
  const api = { similar, mood, month, topics, plainText, UP, stuck, gather, changed };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.Memory = api;
})(typeof self === 'object' ? self : globalThis);
